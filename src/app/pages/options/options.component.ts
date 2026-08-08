import { DecimalPipe, LowerCasePipe, TitleCasePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { SessionService } from '../../core/session.service';
import { NEIGHBORS } from '../../core/funding';
import { addBusinessDays } from '../../core/finance';
import { ModeledOption, MoneyKind } from '../../core/models';
import { MoneyPipe, MoneyRoundPipe, MonthsPipe, PctPipe, RatioPipe, SpeedPipe } from '../../ui/format.pipes';
import { TermComponent } from '../../ui/term.component';

interface KindSummary {
  kind: MoneyKind;
  label: string;
  termKey: string;
  status: 'open' | 'limited' | 'closed';
  headline: string;
  detail: string;
}

@Component({
  selector: 'app-options',
  standalone: true,
  imports: [
    MoneyPipe,
    MoneyRoundPipe,
    MonthsPipe,
    PctPipe,
    RatioPipe,
    SpeedPipe,
    TermComponent,
    RouterLink,
    LowerCasePipe,
    TitleCasePipe,
    DecimalPipe,
  ],
  templateUrl: './options.component.html',
  styleUrl: './options.component.scss',
})
export class OptionsComponent {
  readonly session = inject(SessionService);
  private readonly router = inject(Router);

  readonly neighbors = NEIGHBORS;
  readonly expanded = signal<string | null>(null);
  readonly flagged = signal<Record<string, boolean>>({});

  flag(id: string) {
    this.flagged.update((m) => ({ ...m, [id]: true }));
  }
  readonly revealed = signal(false);
  readonly showStack = signal(true);

  readonly sortModes = [
    { key: 'value', label: 'Best value', hint: 'Cheapest money first, free money at the top' },
    { key: 'apr', label: 'Lowest rate', hint: 'By effective APR, so every structure is on one axis' },
    { key: 'speed', label: 'Money in hand', hint: 'Soonest funding first' },
    { key: 'payment', label: 'Lowest monthly', hint: 'Easiest on next month’s cash flow' },
    { key: 'covers', label: 'Covers most', hint: 'Largest amount a single source can carry' },
  ] as const;

  readonly sortBy = signal<(typeof this.sortModes)[number]['key']>('value');

  readonly sortedEligible = computed(() => {
    const list = [...this.session.eligibleOptions()];
    switch (this.sortBy()) {
      case 'apr':
        // A grant has no rate at all, so it can't meaningfully sort by one.
        return list.sort((a, b) => a.apr - b.apr || a.costOfCapital - b.costOfCapital);
      case 'speed':
        return list.sort((a, b) => a.daysToFunding - b.daysToFunding);
      case 'payment':
        return list.sort((a, b) => a.monthlyPayment - b.monthlyPayment || a.costOfCapital - b.costOfCapital);
      case 'covers':
        return list.sort((a, b) => b.principal - a.principal);
      default:
        return list.sort((a, b) => a.costOfCapital - b.costOfCapital || a.apr - b.apr);
    }
  });

  readonly activeSortHint = computed(
    () => this.sortModes.find((m) => m.key === this.sortBy())?.hint ?? '',
  );

  constructor() {
    if (!this.session.need()) this.router.navigate(['/intake']);
  }

  toggle(id: string) {
    this.expanded.update((cur) => (cur === id ? null : id));
  }

  byId(id: string): ModeledOption | undefined {
    return this.session.options().find((o) => o.product.id === id);
  }

  // ------------------------------------------- rung 1: four kinds of money
  readonly kinds = computed<KindSummary[]>(() => {
    const opts = this.session.options();
    const grant = opts.filter((o) => o.product.kind === 'grant' && o.eligibility.status === 'likely');
    const loans = opts.filter((o) => o.product.kind === 'loan' && o.eligibility.status === 'likely');
    const rev = opts.filter((o) => o.product.kind === 'revenueShare' && o.eligibility.status === 'likely');
    const grantMax = grant.reduce((s, o) => s + o.principal, 0);
    const need = this.session.amountToFinance();

    return [
      {
        kind: 'grant',
        label: 'Grant',
        termKey: 'grant',
        status: grantMax > 0 ? 'limited' : 'closed',
        headline: grantMax > 0 ? `up to ${fmt(grantMax)}` : 'none open',
        detail:
          grantMax > 0
            ? `Real, but small relative to a ${fmt(need)} project, and awarded on a cycle you don't control. Use it to shrink the loan, not to replace it.`
            : 'Nothing open in your category right now.',
      },
      {
        kind: 'loan',
        label: 'Loan',
        termKey: 'loan',
        status: loans.length ? 'open' : 'closed',
        headline: loans.length ? `${loans.length} paths open` : 'none open',
        detail: loans.length
          ? `Priced from ${pct(Math.min(...loans.map((o) => o.apr)))} to ${pct(
              Math.max(...loans.map((o) => o.apr)),
            )} depending on how fast you need the money. Speed is the thing you pay for.`
          : 'No lending paths are open at these numbers yet.',
      },
      {
        kind: 'revenueShare',
        label: 'Revenue-share',
        termKey: 'revenueShare',
        status: rev.length ? 'open' : 'closed',
        headline: rev.length ? 'available' : 'none open',
        detail:
          'Payments move with your season instead of staying fixed. Genuinely protective in a slow month, and meaningfully more expensive over the full term.',
      },
      {
        kind: 'equity',
        label: 'Equity',
        termKey: 'equity',
        status: 'closed',
        headline: 'not for this business',
        detail:
          'Investors need a business that can return ten times their money. A profitable neighborhood shop is a good business and a bad venture investment — a mismatch of instruments, not a judgment.',
      },
    ];
  });

  // ------------------------------------------------- predict before reveal
  readonly quizA = computed(() => this.byId('equipment-loan'));
  readonly quizB = computed(() => this.byId('revenue-share'));

  /**
   * The answer is the higher effective rate, not the bigger total.
   * Those two frequently disagree, and that disagreement is the entire lesson:
   * a shorter term makes expensive money look cheap in total dollars.
   */
  readonly quizAnswer = computed(() => {
    const a = this.quizA();
    const b = this.quizB();
    if (!a || !b) return null;
    return b.apr > a.apr ? 'b' : 'a';
  });

  /** True when the cheaper-looking total is actually the pricier money. */
  readonly quizIsTrap = computed(() => {
    const a = this.quizA();
    const b = this.quizB();
    if (!a || !b) return false;
    const pricier = b.apr > a.apr ? b : a;
    const bigger = b.costOfCapital > a.costOfCapital ? b : a;
    return pricier !== bigger;
  });

  answer(choice: string) {
    this.session.prediction.set(choice);
    this.revealed.set(true);
  }

  wasRight() {
    return this.session.prediction() === this.quizAnswer();
  }

  // --------------------------------------------------------------- timing
  fundedBy(days: number): string {
    return addBusinessDays(new Date(), days).toLocaleDateString('en-US', {
      month: 'long',
      day: 'numeric',
    });
  }

  urgencyDeadlineDays(): number {
    switch (this.session.need()?.urgency) {
      case 'now':
        return 21;
      case 'threeMonths':
        return 65;
      case 'sixMonths':
        return 130;
      default:
        return 400;
    }
  }

  tooSlow(o: ModeledOption): boolean {
    return o.daysToFunding > this.urgencyDeadlineDays();
  }

  // ----------------------------------------------------------- comparison
  /** Cost of the single most expensive eligible loan — used for the bar scale. */
  readonly maxCost = computed(() =>
    Math.max(1, ...this.session.options().map((o) => o.costOfCapital)),
  );

  costWidth(o: ModeledOption) {
    return (o.costOfCapital / this.maxCost()) * 100;
  }

  dscrTone(d: number): 'good' | 'warn' | 'bad' {
    if (!isFinite(d) || d >= 1.5) return 'good';
    if (d >= 1.25) return 'warn';
    return 'bad';
  }

  fitsHeadroom(o: ModeledOption) {
    return o.monthlyPayment <= this.session.headroom();
  }

  // ------------------------------------------------------------ the stack
  readonly stackCovers = computed(() => {
    const s = this.session.stack();
    const need = this.session.amountToFinance();
    return need > 0 ? Math.min(100, (s.totalRaised / need) * 100) : 0;
  });

  readonly savingsVsBaseline = computed(() => {
    const base = this.session.baseline();
    const s = this.session.stack();
    if (!base || !this.session.selectedOptions().length) return 0;
    return base.costOfCapital - s.costOfCapital;
  });

  autoStack() {
    // Cheapest-first fill: take free money, then the lowest cost of capital,
    // until the need is covered.
    const need = this.session.amountToFinance();
    const ranked = [...this.session.eligibleOptions()]
      .filter((o) => o.principal > 0 && o.product.cautionLevel !== 'cost')
      .sort((a, b) => a.apr - b.apr || a.costOfCapital - b.costOfCapital);

    const picked: string[] = [];
    let raised = 0;
    for (const o of ranked) {
      if (raised >= need) break;
      if (this.tooSlow(o)) continue;
      picked.push(o.product.id);
      raised += o.principal;
    }
    this.session.selectedIds.set(picked);
  }

  clearStack() {
    this.session.selectedIds.set([]);
  }

  proceed() {
    this.router.navigate(['/plan', 'all']);
  }
}

function fmt(n: number) {
  return '$' + Math.round(n).toLocaleString('en-US');
}
function pct(n: number) {
  return isFinite(n) ? n.toFixed(1) + '%' : '—';
}
