import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { SessionService } from '../../core/session.service';
import { buildRoasterEstimate } from '../../core/catalog';
import { borrowingHeadroom, dscr, netOperatingIncome } from '../../core/finance';
import { BusinessProfile, FinancialPosition, RoasterSizingInput, Urgency } from '../../core/models';
import { MoneyPipe, MoneyRoundPipe, PctPipe, RatioPipe } from '../../ui/format.pipes';
import { TermComponent } from '../../ui/term.component';
import { TabFillDirective } from '../../ui/tab-fill.directive';

/**
 * Worked-example copy offered as placeholder text. Tab commits it, so the demo
 * never requires typing a paragraph before it can show anything.
 */
export const SUGGESTED = {
  businessName: 'Coffee Drunk',
  ownerName: 'Kennedy',
  item: 'Coffee roaster',
  situation:
    'We buy roasted beans wholesale and the margin is killing us. I want to roast in-house and sell to two restaurants that have already asked. I have no idea what a roaster actually costs installed.',
};

type StepKey = 'business' | 'position' | 'need' | 'sizing' | 'review';

interface Step {
  key: StepKey;
  label: string;
  blurb: string;
}

@Component({
  selector: 'app-intake',
  standalone: true,
  imports: [FormsModule, MoneyPipe, MoneyRoundPipe, PctPipe, RatioPipe, TermComponent, TabFillDirective],
  templateUrl: './intake.component.html',
  styleUrl: './intake.component.scss',
})
export class IntakeComponent {
  readonly session = inject(SessionService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  readonly steps: Step[] = [
    { key: 'business', label: 'Your business', blurb: 'Who you are and where you operate' },
    { key: 'position', label: 'Where you stand', blurb: 'What the business earns and already owes' },
    { key: 'need', label: 'What you need', blurb: 'The problem in your own words' },
    { key: 'sizing', label: 'What it costs', blurb: 'We size the equipment and price the whole project' },
    { key: 'review', label: 'Confirm the ask', blurb: 'How much you need to finance' },
  ];

  readonly stepIndex = signal(0);
  readonly current = computed(() => this.steps[this.stepIndex()]);

  // Local editable copies — written back to the store on every change.
  profile: BusinessProfile;
  position: FinancialPosition;
  sizing: RoasterSizingInput;
  situation = '';
  urgency: Urgency = 'threeMonths';
  cashDown = 12_000;
  category = 'Equipment';
  item = 'Coffee roaster';

  readonly suggested = SUGGESTED;

  /** Fills every remaining field on the current step from the worked example. */
  fillStep() {
    if (this.current().key === 'business') {
      if (!this.profile.businessName) this.profile.businessName = SUGGESTED.businessName;
      if (!this.profile.ownerName) this.profile.ownerName = SUGGESTED.ownerName;
      if (!this.profile.neighborhood) this.profile.neighborhood = 'Belmont Shore';
      this.syncProfile();
    }
    if (this.current().key === 'need') {
      if (!this.item) this.item = SUGGESTED.item;
      if (!this.situation) this.situation = SUGGESTED.situation;
    }
  }

  /** True when the current step still has an example the owner could accept. */
  canFillStep(): boolean {
    if (this.current().key === 'business') {
      return !this.profile.businessName || !this.profile.ownerName || !this.profile.neighborhood;
    }
    if (this.current().key === 'need') return !this.item || !this.situation;
    return false;
  }

  readonly traitOptions = [
    'Woman-owned',
    'Minority-owned',
    'Veteran-owned',
    'Immigrant-owned',
    'Disability-owned',
    'Prefer not to say',
  ];

  readonly neighborhoods = [
    'Cambodia Town / Anaheim St',
    'Downtown',
    'Central Long Beach',
    'North Long Beach (Uptown)',
    'Retro Row / 4th St',
    'Bixby Knolls',
    'West Long Beach',
    'Belmont Shore',
    'Somewhere else',
  ];

  constructor() {
    this.profile = { ...this.session.profile() };
    this.position = { ...this.session.position() };
    this.sizing = { ...this.session.sizing() };

    const existing = this.session.need();
    if (existing) {
      this.situation = existing.situation;
      this.urgency = existing.urgency;
      this.cashDown = existing.cashDown;
      this.category = existing.category;
      this.item = existing.item;
    }

    const requested = this.route.snapshot.queryParamMap.get('step');
    if (requested) {
      const i = this.steps.findIndex((s) => s.key === requested);
      if (i >= 0) this.stepIndex.set(i);
    }
  }

  // ------------------------------------------------------------- sync out
  syncProfile() {
    this.session.profile.set({ ...this.profile });
  }
  syncPosition() {
    this.session.position.set({ ...this.position });
  }
  syncSizing() {
    this.session.sizing.set({ ...this.sizing });
  }

  toggleTrait(t: string) {
    const has = this.profile.traits.includes(t);
    this.profile.traits = has ? this.profile.traits.filter((x) => x !== t) : [...this.profile.traits, t];
    this.syncProfile();
  }

  // ------------------------------------------------------ live math panel
  readonly noi = computed(() => netOperatingIncome(this.position.monthlyRevenue, this.position.monthlyExpenses));

  liveNoi() {
    return netOperatingIncome(this.position.monthlyRevenue || 0, this.position.monthlyExpenses || 0);
  }
  liveDscr() {
    return dscr(this.liveNoi(), this.position.existingDebtPayment || 0);
  }
  liveHeadroom() {
    return borrowingHeadroom(this.liveNoi(), this.position.existingDebtPayment || 0, 1.25);
  }
  liveMargin() {
    const r = this.position.monthlyRevenue || 0;
    return r > 0 ? (this.liveNoi() / r) * 100 : 0;
  }

  dscrTone(): 'good' | 'warn' | 'bad' {
    const d = this.liveDscr();
    if (!isFinite(d) || d >= 1.5) return 'good';
    if (d >= 1.25) return 'warn';
    return 'bad';
  }

  // --------------------------------------------------------- live estimate
  liveEstimate() {
    return buildRoasterEstimate(this.sizing);
  }

  estimateShare(amount: number) {
    const total = this.liveEstimate().point;
    return total > 0 ? (amount / total) * 100 : 0;
  }

  // ------------------------------------------------------------ committed
  commitNeed() {
    this.cashDown = Math.min(this.cashDown, this.position.cashOnHand);
    this.session.buildNeedFromSizing(this.situation, this.urgency, this.cashDown);
  }

  askAmount() {
    return this.session.need()?.askAmount ?? this.liveEstimate().point;
  }

  setAsk(v: string | number) {
    this.session.setAsk(Number(v));
  }

  setCashDown(v: string | number) {
    this.cashDown = Number(v);
    this.session.setCashDown(this.cashDown);
  }

  toFinance() {
    return Math.max(0, this.askAmount() - this.cashDown);
  }

  /** Rough monthly payment used only to preview affordability on the review step. */
  previewPayment() {
    const p = this.toFinance();
    const r = 0.105 / 12;
    const n = 60;
    return (p * r) / (1 - Math.pow(1 + r, -n));
  }

  previewFits() {
    return this.previewPayment() <= this.liveHeadroom();
  }

  // ------------------------------------------------------------- movement
  canAdvance(): boolean {
    switch (this.current().key) {
      case 'business':
        return this.profile.businessName.trim().length > 0 && this.profile.neighborhood.length > 0;
      case 'position':
        return this.position.monthlyRevenue > 0 && this.position.monthlyExpenses > 0;
      case 'need':
        return this.situation.trim().length > 10;
      case 'sizing':
        return this.sizing.poundsPerWeek > 0;
      default:
        return true;
    }
  }

  next() {
    if (this.current().key === 'sizing') this.commitNeed();
    if (this.stepIndex() < this.steps.length - 1) {
      this.stepIndex.update((i) => i + 1);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  back() {
    if (this.stepIndex() > 0) {
      this.stepIndex.update((i) => i - 1);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  goTo(i: number) {
    if (i <= this.stepIndex()) {
      this.stepIndex.set(i);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  finish() {
    if (!this.session.need()) this.commitNeed();
    this.session.setCashDown(this.cashDown);
    this.router.navigate(['/options']);
  }
}
