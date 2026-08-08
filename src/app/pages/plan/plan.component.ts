import { DecimalPipe, LowerCasePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { SessionService } from '../../core/session.service';
import { addBusinessDays } from '../../core/finance';
import { ModeledOption, ProcessStep } from '../../core/models';
import { MoneyPipe, MoneyRoundPipe, MonthsPipe, PctPipe, RatioPipe } from '../../ui/format.pipes';
import { TermComponent } from '../../ui/term.component';
import { CashflowChartComponent, CashflowSeries } from '../../ui/cashflow-chart.component';
import { DocAgentComponent } from '../../ui/doc-agent.component';
import { HealthMetric, buildHealthMetrics, overallVerdict, stressTest } from '../../core/health';

interface DatedStep extends ProcessStep {
  key: string;
  track: string;
  trackId: string;
  index: number;
  startDay: number;
  endDay: number;
  startDate: Date;
  endDate: Date;
}

@Component({
  selector: 'app-plan',
  standalone: true,
  imports: [
    MoneyPipe,
    MoneyRoundPipe,
    MonthsPipe,
    PctPipe,
    RatioPipe,
    TermComponent,
    RouterLink,
    DecimalPipe,
    LowerCasePipe,
    CashflowChartComponent,
    DocAgentComponent,
  ],
  templateUrl: './plan.component.html',
  styleUrl: './plan.component.scss',
})
export class PlanComponent {
  readonly session = inject(SessionService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly id = signal(this.route.snapshot.paramMap.get('id') ?? 'all');
  readonly today = new Date();

  constructor() {
    if (!this.session.need()) this.router.navigate(['/intake']);
  }

  /** The options this plan covers: one product, or everything in the stack. */
  readonly tracks = computed<ModeledOption[]>(() => {
    if (this.id() === 'all') {
      const chosen = this.session.drawnOptions().filter((o) => o.product.process.length > 0);
      return chosen.length ? chosen : this.session.eligibleOptions().filter((o) => o.product.process.length > 0).slice(0, 1);
    }
    const single = this.session.options().find((o) => o.product.id === this.id());
    return single ? [single] : [];
  });

  readonly isStack = computed(() => this.tracks().length > 1);

  readonly totalRaised = computed(() => this.tracks().reduce((s, o) => s + o.principal, 0));

  /** Steps laid out on a calendar. Tracks run in parallel; steps within a track are sequential. */
  readonly schedule = computed<DatedStep[]>(() => {
    const out: DatedStep[] = [];
    for (const o of this.tracks()) {
      let cursor = 0;
      o.product.process.forEach((step, i) => {
        const startDay = cursor;
        const endDay = cursor + step.days;
        out.push({
          ...step,
          key: `${o.product.id}:${i}`,
          track: o.product.name,
          trackId: o.product.id,
          index: i,
          startDay,
          endDay,
          startDate: addBusinessDays(this.today, startDay),
          endDate: addBusinessDays(this.today, endDay),
        });
        cursor = endDay;
      });
    }
    return out;
  });

  readonly horizon = computed(() => Math.max(1, ...this.schedule().map((s) => s.endDay)));

  /**
   * The same steps, read as one chronological story rather than parallel bars.
   * Grouped by calendar month so the reader can see the shape of the wait —
   * which is the thing a gantt makes you decode rather than read.
   */
  readonly timelineMonths = computed(() => {
    const sorted = [...this.schedule()].sort((a, b) => a.startDay - b.startDay || a.endDay - b.endDay);
    const groups: { label: string; steps: DatedStep[] }[] = [];
    for (const s of sorted) {
      const label = s.startDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
      let g = groups.find((x) => x.label === label);
      if (!g) {
        g = { label, steps: [] };
        groups.push(g);
      }
      g.steps.push(s);
    }
    return groups;
  });

  /** Idle stretch before a step starts — the waiting is most of the calendar. */
  waitBefore(s: DatedStep): number {
    const sorted = [...this.schedule()].sort((a, b) => a.startDay - b.startDay);
    const idx = sorted.indexOf(s);
    if (idx <= 0) return 0;
    const prevEnd = Math.max(...sorted.slice(0, idx).map((x) => x.endDay));
    return Math.max(0, s.startDay - prevEnd);
  }

  readonly fundedDate = computed(() => addBusinessDays(this.today, this.horizon()));

  /** Every document any step asks for, deduped — the thing to start gathering today. */
  readonly documents = computed<string[]>(() => {
    const set = new Set<string>();
    for (const s of this.schedule()) for (const d of s.documents) set.add(d);
    return [...set];
  });

  readonly yourSteps = computed(() => this.schedule().filter((s) => s.owner === 'you'));

  readonly nextStep = computed(() => this.schedule().find((s) => !this.session.stepDone(s.key)) ?? null);

  readonly progress = computed(() => {
    const all = this.schedule();
    if (!all.length) return 0;
    return (all.filter((s) => this.session.stepDone(s.key)).length / all.length) * 100;
  });

  readonly docProgress = computed(() => {
    const docs = this.documents();
    if (!docs.length) return 0;
    return (docs.filter((d) => this.session.stepDone('doc:' + d)).length / docs.length) * 100;
  });

  readonly helpRequested = signal(false);

  markDocument(doc: string) {
    if (!this.session.stepDone('doc:' + doc)) this.session.toggleStep('doc:' + doc);
  }

  // --------------------------------------------------------- after funding
  readonly monthlyTotal = computed(() => this.tracks().reduce((s, o) => s + o.monthlyPayment, 0));

  readonly firstPaymentDate = computed(() => addBusinessDays(this.today, this.horizon() + 30));

  readonly netAfter = computed(
    () => this.session.noi() - this.session.position().existingDebtPayment - this.monthlyTotal(),
  );

  readonly dscrAfter = computed(() => {
    const ds = this.session.position().existingDebtPayment + this.monthlyTotal();
    return ds > 0 ? this.session.noi() / ds : Infinity;
  });

  // --------------------------------------------------- financial health
  readonly health = computed(() =>
    buildHealthMetrics(this.session.position(), this.monthlyTotal(), this.session.need()?.cashDown ?? 0),
  );

  readonly verdict = computed(() => overallVerdict(this.health()));

  readonly stressBefore = computed(() =>
    stressTest(this.session.position(), this.session.position().existingDebtPayment),
  );

  readonly stressAfter = computed(() =>
    stressTest(this.session.position(), this.session.position().existingDebtPayment + this.monthlyTotal()),
  );

  formatMetric(value: number, format: HealthMetric['format']): string {
    if (!isFinite(value)) return '∞';
    switch (format) {
      case 'pct':
        return value.toFixed(1) + '%';
      case 'ratio':
        return value.toFixed(2) + '×';
      case 'months':
        return value.toFixed(1) + ' mo';
      default:
        return '$' + Math.round(value).toLocaleString('en-US');
    }
  }

  /** Bar fill relative to the healthy benchmark, capped so it stays readable. */
  metricFill(m: HealthMetric): number {
    const v = m.higherIsBetter ? m.after / m.target : m.target / m.after;
    return Math.max(4, Math.min(100, v * 70));
  }

  // ------------------------------------------------------- net cash flow
  /** What a month looked like before any of this: profit less existing debt. */
  readonly baselineNet = computed(() => this.session.noi() - this.session.position().existingDebtPayment);

  readonly showComparison = signal(false);
  readonly includeExpensive = signal(false);

  /** The plan as chosen, with every source's payment summed month by month. */
  readonly planSeries = computed<CashflowSeries[]>(() => {
    const horizon = Math.max(1, ...this.tracks().map((t) => t.termMonths));
    const payments = new Array(horizon).fill(0);
    for (const t of this.tracks()) {
      for (let m = 0; m < t.termMonths; m++) payments[m] += t.monthlyPayment;
    }
    return [{ id: 'plan', label: 'Your plan', color: '#c15f3c', payments, primary: true }];
  });

  /** Each single-source alternative, for comparison against the plan. */
  readonly comparisonSeries = computed<CashflowSeries[]>(() => {
    const palette = ['#3d6382', '#3f7a55', '#9a6f28', '#7a5a86', '#4f7f88', '#8a6246'];
    const need = this.session.amountToFinance();

    const singles = this.session
      .eligibleOptions()
      .filter((o) => o.monthlyPayment > 0 && o.principal >= need * 0.9)
      .filter((o) => this.includeExpensive() || o.product.cautionLevel !== 'cost')
      .sort((a, b) => a.costOfCapital - b.costOfCapital);

    const alts = singles.map((o, i) => ({
      id: o.product.id,
      label: o.product.name,
      color: palette[i % palette.length],
      payments: new Array(o.termMonths).fill(o.monthlyPayment),
    }));

    return [...this.planSeries(), ...alts];
  });

  readonly chartSeries = computed(() => (this.showComparison() ? this.comparisonSeries() : this.planSeries()));

  /** Row data for the side-by-side table under the chart. */
  readonly comparisonRows = computed(() => {
    const need = this.session.amountToFinance();
    const rows = this.session
      .eligibleOptions()
      .filter((o) => o.monthlyPayment > 0 && o.principal >= need * 0.9)
      .filter((o) => this.includeExpensive() || o.product.cautionLevel !== 'cost')
      .map((o) => ({
        id: o.product.id,
        label: o.product.name,
        apr: o.apr,
        monthly: o.monthlyPayment,
        net: this.baselineNet() - o.monthlyPayment,
        months: o.termMonths,
        cost: o.costOfCapital,
        days: o.daysToFunding,
        isPlan: false,
        negative: this.baselineNet() - o.monthlyPayment < 0,
      }));

    const plan = {
      id: 'plan',
      label: 'Your plan',
      apr: this.session.stack().blendedApr || this.tracks()[0]?.apr || 0,
      monthly: this.monthlyTotal(),
      net: this.baselineNet() - this.monthlyTotal(),
      months: Math.max(1, ...this.tracks().map((t) => t.termMonths)),
      cost: this.tracks().reduce((s, t) => s + t.costOfCapital, 0),
      days: this.horizon(),
      isPlan: true,
      negative: this.baselineNet() - this.monthlyTotal() < 0,
    };

    return [plan, ...rows].sort((a, b) => a.cost - b.cost);
  });

  /** The step back up when a short source finishes, if there is one. */
  readonly payoffCliff = computed(() => {
    const short = this.tracks()
      .filter((t) => t.termMonths > 0)
      .sort((a, b) => a.termMonths - b.termMonths)[0];
    const longest = Math.max(0, ...this.tracks().map((t) => t.termMonths));
    if (!short || short.termMonths >= longest) return null;
    return {
      name: short.product.name,
      months: short.termMonths,
      date: addBusinessDays(this.today, this.horizon() + short.termMonths * 22),
      relief: short.monthlyPayment,
      after: this.baselineNet() - (this.monthlyTotal() - short.monthlyPayment),
    };
  });

  // ------------------------------------------------------------- helpers
  ownerLabel(owner: ProcessStep['owner']) {
    return { you: 'You', lender: 'The lender', city: 'The city', vendor: 'The vendor' }[owner];
  }

  fmt(d: Date) {
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }

  fmtLong(d: Date) {
    return d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
  }

  dscrTone(d: number): 'good' | 'warn' | 'bad' {
    if (!isFinite(d) || d >= 1.5) return 'good';
    if (d >= 1.25) return 'warn';
    return 'bad';
  }
}
