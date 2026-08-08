import { Injectable, computed, effect, signal } from '@angular/core';
import {
  BusinessProfile,
  CapitalNeed,
  CreditBand,
  Eligibility,
  FinancialPosition,
  FundingProduct,
  ModeledOption,
  RoasterSizingInput,
  StackResult,
} from './models';
import { FUNDING_PRODUCTS } from './funding';
import { buildRoasterEstimate, contingencyAmount, totalFromLineItems } from './catalog';
import {
  amortizedPayment,
  borrowingHeadroom,
  clamp,
  dscr,
  impliedApr,
  irrApr,
  netOperatingIncome,
} from './finance';

const CREDIT_RANK: Record<CreditBand, number> = {
  under600: 0,
  unknown: 1,
  '600-659': 1,
  '660-719': 2,
  '720plus': 3,
};

/** Where in a product's quoted rate range this borrower realistically lands. */
const RATE_POSITION: Record<CreditBand, number> = {
  '720plus': 0,
  '660-719': 0.35,
  '600-659': 0.72,
  unknown: 0.6,
  under600: 1,
};

export const EMPTY_PROFILE: BusinessProfile = {
  businessName: '',
  ownerName: '',
  city: 'Long Beach, CA',
  neighborhood: '',
  industry: 'Coffee shop / café',
  yearsInBusiness: 3,
  employees: 4,
  entityType: 'llc',
  traits: [],
};

export const EMPTY_POSITION: FinancialPosition = {
  monthlyRevenue: 48_000,
  monthlyExpenses: 41_200,
  existingDebtPayment: 1_150,
  cashOnHand: 18_000,
  creditBand: '660-719',
  booksStatus: 'software',
  monthsOfRecords: 36,
};

@Injectable({ providedIn: 'root' })
export class SessionService {
  // ---------------------------------------------------------------- state
  readonly profile = signal<BusinessProfile>({ ...EMPTY_PROFILE });
  readonly position = signal<FinancialPosition>({ ...EMPTY_POSITION });
  readonly need = signal<CapitalNeed | null>(null);
  readonly sizing = signal<RoasterSizingInput>({
    poundsPerWeek: 220,
    sellsWholesale: true,
    condition: 'new',
    hasVentilation: 'unsure',
  });

  readonly selectedIds = signal<string[]>([]);
  readonly completedSteps = signal<Record<string, boolean>>({});
  /** Answer to the predict-before-reveal question, or null if unanswered. */
  readonly prediction = signal<string | null>(null);

  // ------------------------------------------------------- derived position
  readonly noi = computed(() =>
    netOperatingIncome(this.position().monthlyRevenue, this.position().monthlyExpenses),
  );

  readonly currentDscr = computed(() => dscr(this.noi(), this.position().existingDebtPayment));

  readonly headroom = computed(() => borrowingHeadroom(this.noi(), this.position().existingDebtPayment, 1.25));

  readonly margin = computed(() => {
    const rev = this.position().monthlyRevenue;
    return rev > 0 ? (this.noi() / rev) * 100 : 0;
  });

  readonly runwayMonths = computed(() => {
    const burn = this.noi();
    if (burn >= 0) return Infinity;
    return this.position().cashOnHand / Math.abs(burn);
  });

  // ------------------------------------------------------------- the need
  buildNeedFromSizing(situation: string, urgency: CapitalNeed['urgency'], cashDown: number) {
    const est = buildRoasterEstimate(this.sizing());
    this.need.set({
      category: 'Equipment',
      item: 'Coffee roaster',
      situation,
      urgency,
      cashDown,
      lineItems: est.lineItems,
      estimateLow: est.low,
      estimateHigh: est.high,
      askAmount: est.point,
      sizingSummary: est.summary,
    });
  }

  setAsk(amount: number) {
    const n = this.need();
    if (n) this.need.set({ ...n, askAmount: Math.round(amount) });
  }

  /**
   * Keep or drop a cost line. If the owner already has ventilation, or the
   * permit turns out not to apply, the whole model downstream should move —
   * the project total, the financing need, and every option's payment.
   */
  toggleLineItem(index: number) {
    const n = this.need();
    if (!n) return;
    const lineItems = n.lineItems.map((li, i) => (i === index ? { ...li, excluded: !li.excluded } : li));
    this.need.set({ ...n, lineItems, askAmount: totalFromLineItems(lineItems) });
  }

  readonly excludedLines = computed(() => this.need()?.lineItems.filter((l) => l.excluded) ?? []);

  readonly excludedTotal = computed(() =>
    this.excludedLines().reduce((s, l) => s + (l.contingency ? 0 : l.amount), 0),
  );

  /** Excluding a line that regulation usually requires deserves a word. */
  readonly excludedRegulatory = computed(() => this.excludedLines().filter((l) => l.regulatory));

  /** Contingency, re-derived from whatever lines are still included. */
  liveContingency(): number {
    const n = this.need();
    return n ? contingencyAmount(n.lineItems) : 0;
  }

  setCashDown(amount: number) {
    const n = this.need();
    if (n) this.need.set({ ...n, cashDown: Math.round(amount) });
  }

  readonly amountToFinance = computed(() => {
    const n = this.need();
    if (!n) return 0;
    return Math.max(0, n.askAmount - n.cashDown);
  });

  // ------------------------------------------------------------- modeling
  readonly options = computed<ModeledOption[]>(() => {
    const n = this.need();
    if (!n) return [];
    return FUNDING_PRODUCTS.map((p) => this.model(p, n.askAmount, this.amountToFinance())).sort(
      (a, b) => rankStatus(a.eligibility) - rankStatus(b.eligibility) || a.costOfCapital - b.costOfCapital,
    );
  });

  readonly eligibleOptions = computed(() => this.options().filter((o) => o.eligibility.status === 'likely'));
  readonly notYetOptions = computed(() => this.options().filter((o) => o.eligibility.status === 'notYet'));
  readonly unavailableOptions = computed(() => this.options().filter((o) => o.eligibility.status === 'unavailable'));

  /**
   * The single-lender baseline the stack gets compared against.
   *
   * This is what the owner would realistically have taken on their own: one
   * lender, whole amount, soonest close. Predatory products are excluded — the
   * comparison is meant to be honest, and beating a merchant cash advance
   * proves nothing.
   */
  readonly baseline = computed<ModeledOption | null>(() => {
    const full = this.eligibleOptions().filter(
      (o) =>
        o.product.kind === 'loan' &&
        o.product.cautionLevel !== 'cost' &&
        o.monthlyPayment > 0 &&
        o.principal >= this.amountToFinance() * 0.95,
    );
    if (!full.length) return null;
    return full.reduce((best, o) => (o.daysToFunding < best.daysToFunding ? o : best));
  });

  model(product: FundingProduct, projectCost: number, financingNeed: number): ModeledOption {
    const pos = this.position();
    const noi = this.noi();

    // How much of the project this product could realistically carry.
    const lenderCap = product.downPaymentPct > 0 ? projectCost * (1 - product.downPaymentPct / 100) : projectCost;
    let principal =
      product.maxAmount === 0 ? 0 : clamp(Math.min(financingNeed, lenderCap), 0, product.maxAmount);
    if (principal > 0 && principal < product.minAmount) principal = product.minAmount;

    const apr = product.aprLow + (product.aprHigh - product.aprLow) * RATE_POSITION[pos.creditBand];

    let monthlyPayment = 0;
    let termMonths = product.termMonths;
    let totalRepaid = 0;
    let effectiveApr = apr;

    switch (product.shape) {
      case 'amortizing': {
        const financed = principal * (1 + product.originationFeePct / 100);
        monthlyPayment = amortizedPayment(financed, apr, termMonths);
        totalRepaid = monthlyPayment * termMonths;
        effectiveApr = impliedApr(principal, monthlyPayment, termMonths);
        break;
      }
      case 'revenueShare': {
        monthlyPayment = (pos.monthlyRevenue * (product.revenueSharePct ?? 0)) / 100;
        totalRepaid = principal * (product.repaymentCap ?? 1);
        // Cap the term: at tiny revenues the share never repays the cap, and an
        // unbounded term would blow up the flows arrays downstream.
        termMonths = monthlyPayment > 0 ? Math.min(600, Math.ceil(totalRepaid / monthlyPayment)) : 0;
        effectiveApr = impliedApr(principal, monthlyPayment, termMonths);
        break;
      }
      case 'factorDaily': {
        totalRepaid = principal * (product.factorRate ?? 1);
        monthlyPayment = termMonths > 0 ? totalRepaid / termMonths : 0;
        effectiveApr = impliedApr(principal, monthlyPayment, termMonths);
        break;
      }
      case 'lumpSum': {
        // You receive the pot, then keep contributing. Net cost is zero.
        monthlyPayment = termMonths > 0 ? principal / termMonths : 0;
        totalRepaid = principal;
        effectiveApr = 0;
        break;
      }
      case 'nonRepayable': {
        monthlyPayment = 0;
        totalRepaid = 0;
        termMonths = 0;
        effectiveApr = 0;
        break;
      }
    }

    const debtService = pos.existingDebtPayment + monthlyPayment;

    return {
      product,
      principal: Math.round(principal),
      apr: effectiveApr,
      monthlyPayment,
      termMonths,
      totalRepaid,
      costOfCapital: Math.max(0, totalRepaid - principal),
      dscrAfter: dscr(noi, debtService),
      netAfterPayment: noi - debtService,
      // Where a fulfillment process exists, its steps are the source of truth,
      // so the date on the options page matches the date on the plan page.
      daysToFunding: product.process.length
        ? product.process.reduce((s, step) => s + step.days, 0)
        : product.speedDaysHigh,
      eligibility: this.assess(product),
    };
  }

  private assess(product: FundingProduct): Eligibility {
    const pos = this.position();
    const prof = this.profile();
    const reasons: string[] = [];

    if (product.realityCheck) {
      return {
        status: 'unavailable',
        reasons: ['This instrument does not structurally fit a business of this shape.'],
      };
    }

    if (pos.monthsOfRecords < product.minMonthsRecords) {
      const gap = product.minMonthsRecords - pos.monthsOfRecords;
      return {
        status: 'notYet',
        reasons: [
          `Requires ${product.minMonthsRecords} months of recorded revenue. You have ${pos.monthsOfRecords}.`,
        ],
        unlock: `${gap} more month${gap === 1 ? '' : 's'} of recorded revenue. Start the clock today and this opens up.`,
        unlockDays: gap * 30,
      };
    }

    if (CREDIT_RANK[pos.creditBand] < CREDIT_RANK[product.minCreditBand]) {
      return {
        status: 'notYet',
        reasons: [`This lender's typical floor sits above your stated credit band.`],
        unlock:
          'Pull your report and dispute anything wrong before applying. A single corrected error moves most files a band.',
        unlockDays: 45,
      };
    }

    if (prof.yearsInBusiness * 12 < product.minMonthsRecords) {
      return {
        status: 'notYet',
        reasons: [`Requires roughly ${Math.round(product.minMonthsRecords / 12)} year(s) of operating history.`],
        unlock: 'Time in business. Nothing else on your file is the blocker.',
        unlockDays: 180,
      };
    }

    // Stated as evidence, never as a verdict.
    if (this.noi() > 0) reasons.push(`Your business clears $${Math.round(this.noi()).toLocaleString()} a month before debt.`);
    if (pos.monthsOfRecords >= 12) reasons.push(`${pos.monthsOfRecords} months of recorded revenue meets the history requirement.`);
    if (product.kind === 'loan' && product.downPaymentPct > 0) {
      reasons.push(`You have cash on hand to cover the ${product.downPaymentPct}% owner injection.`);
    }
    if (product.id === 'city-grant') reasons.push('Your business address is inside the program service area.');
    if (product.id === 'tong-tin') reasons.push('Informal circles operate actively in your neighborhood.');

    return { status: 'likely', reasons };
  }

  // ---------------------------------------------------------------- stack
  toggleSelected(id: string) {
    this.selectedIds.update((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));
  }

  isSelected(id: string) {
    return this.selectedIds().includes(id);
  }

  readonly selectedOptions = computed(() =>
    this.options().filter((o) => this.selectedIds().includes(o.product.id)),
  );

  /**
   * What each selected source actually gets drawn for.
   *
   * A source is modelled standalone at the full amount, but in a stack you only
   * draw what the earlier sources didn't cover — borrowing $119k when you need
   * $107k means paying interest on money you don't need. Cheapest sources fill
   * first, and each one is re-modelled at its reduced principal so the payment
   * and term are exact rather than scaled.
   */
  readonly drawnOptions = computed<ModeledOption[]>(() => {
    const chosen = this.selectedOptions();
    const need = this.amountToFinance();
    const projectCost = this.need()?.askAmount ?? 0;

    const ordered = [...chosen].sort((a, b) => a.costOfCapital - b.costOfCapital || a.apr - b.apr);

    const out: ModeledOption[] = [];
    let remaining = need;
    for (const o of ordered) {
      if (remaining <= 0) break;
      const take = Math.min(o.principal, remaining);
      out.push(take >= o.principal ? o : this.model(o.product, projectCost, take));
      remaining -= take;
    }
    return out;
  });

  readonly stack = computed<StackResult>(() => {
    const chosen = this.drawnOptions();
    const pos = this.position();
    const noi = this.noi();
    const target = this.amountToFinance();

    if (!chosen.length) {
      return {
        totalRaised: 0,
        shortfall: target,
        blendedApr: 0,
        monthlyPayment: 0,
        totalRepaid: 0,
        costOfCapital: 0,
        dscrAfter: dscr(noi, pos.existingDebtPayment),
        netAfterPayment: noi - pos.existingDebtPayment,
        daysToFunding: 0,
      };
    }

    const totalRaised = chosen.reduce((s, o) => s + o.principal, 0);
    const horizon = Math.max(...chosen.map((o) => o.termMonths), 1);

    // Month 0 is money in; every later month is money out.
    const flows: number[] = new Array(horizon + 1).fill(0);
    flows[0] = totalRaised;
    for (const o of chosen) {
      for (let t = 1; t <= o.termMonths; t++) flows[t] -= o.monthlyPayment;
    }

    const monthlyPayment = -flows[1];
    const totalRepaid = chosen.reduce((s, o) => s + o.totalRepaid, 0);
    const debtService = pos.existingDebtPayment + monthlyPayment;

    return {
      totalRaised: Math.round(totalRaised),
      shortfall: Math.max(0, Math.round(target - totalRaised)),
      blendedApr: irrApr(flows),
      monthlyPayment,
      totalRepaid,
      costOfCapital: Math.max(0, totalRepaid - totalRaised),
      dscrAfter: dscr(noi, debtService),
      netAfterPayment: noi - debtService,
      daysToFunding: Math.max(...chosen.map((o) => o.daysToFunding)),
    };
  });

  // ------------------------------------------------------------ checklist
  toggleStep(key: string) {
    this.completedSteps.update((m) => ({ ...m, [key]: !m[key] }));
  }

  stepDone(key: string) {
    return !!this.completedSteps()[key];
  }

  // ------------------------------------------------------- demo scenario
  loadDemoScenario() {
    this.profile.set({
      businessName: 'Coffee Drunk',
      ownerName: 'Kennedy',
      city: 'Long Beach, CA',
      neighborhood: 'Belmont Shore',
      industry: 'Coffee shop / café',
      yearsInBusiness: 4,
      employees: 6,
      entityType: 'llc',
      traits: ['Woman-owned', 'Minority-owned'],
    });
    this.position.set({
      monthlyRevenue: 48_000,
      monthlyExpenses: 41_200,
      existingDebtPayment: 1_150,
      cashOnHand: 18_000,
      creditBand: '660-719',
      booksStatus: 'software',
      monthsOfRecords: 48,
    });
    this.sizing.set({
      poundsPerWeek: 150,
      sellsWholesale: true,
      condition: 'new',
      hasVentilation: 'unsure',
    });
    this.buildNeedFromSizing(
      'We buy roasted beans wholesale and the margin is killing us. I want to roast in-house and sell to two restaurants that have already asked. I have no idea what a roaster actually costs installed.',
      'threeMonths',
      12_000,
    );
    this.selectedIds.set([]);
    this.prediction.set(null);
    this.completedSteps.set({});
  }

  reset() {
    this.profile.set({ ...EMPTY_PROFILE });
    this.position.set({ ...EMPTY_POSITION });
    this.need.set(null);
    this.selectedIds.set([]);
    this.prediction.set(null);
    this.completedSteps.set({});
  }
}

function rankStatus(e: Eligibility): number {
  return e.status === 'likely' ? 0 : e.status === 'notYet' ? 1 : 2;
}
