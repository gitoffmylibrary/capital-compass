import { Component, computed, input } from '@angular/core';

export interface CashflowSeries {
  id: string;
  label: string;
  color: string;
  /** New monthly debt service in each month. Index 0 is month 1. */
  payments: number[];
  /** Drawn heavier, with a filled area beneath it. */
  primary?: boolean;
}

interface PlottedSeries extends CashflowSeries {
  path: string;
  area: string;
  /** Month at which the last payment is made — the point cash flow recovers. */
  freeAtMonth: number;
  freeX: number;
  freeY: number;
  endsInsideChart: boolean;
}

const W = 860;
const H = 300;
const PAD_L = 74;
const PAD_R = 26;
const PAD_T = 22;
const PAD_B = 40;

/**
 * Net monthly cash flow over the life of the debt.
 *
 * The number owners actually feel is not the rate — it's what's left in the
 * account after the payment clears. This plots exactly that, month by month, so
 * the payoff cliffs are visible: when a short source finishes, the line steps
 * back up, and that step is a date you can plan around.
 */
@Component({
  selector: 'app-cashflow',
  standalone: true,
  template: `
    <div class="chart-wrap">
      <svg [attr.viewBox]="'0 0 ' + W + ' ' + H" class="chart" role="img" [attr.aria-label]="ariaLabel()">
        <!-- horizontal gridlines -->
        @for (t of ticks(); track t.value) {
          <g>
            <line [attr.x1]="padL" [attr.x2]="W - padR" [attr.y1]="t.y" [attr.y2]="t.y" class="grid" />
            <text [attr.x]="padL - 10" [attr.y]="t.y + 4" class="axis-y">{{ t.label }}</text>
          </g>
        }

        <!-- zero line, drawn heavier when the chart dips below it -->
        @if (showsNegative()) {
          <line [attr.x1]="padL" [attr.x2]="W - padR" [attr.y1]="zeroY()" [attr.y2]="zeroY()" class="zero" />
          <text [attr.x]="padL + 6" [attr.y]="zeroY() - 7" class="zero-label">
            below this line you are losing money every month
          </text>
        }

        <!-- year markers -->
        @for (x of yearTicks(); track x.month) {
          <g>
            <line [attr.x1]="x.x" [attr.x2]="x.x" [attr.y1]="padT" [attr.y2]="H - padB" class="grid-v" />
            <text [attr.x]="x.x" [attr.y]="H - padB + 20" class="axis-x">{{ x.label }}</text>
          </g>
        }

        <!-- what the month looked like before any of this -->
        <line
          [attr.x1]="padL"
          [attr.x2]="W - padR"
          [attr.y1]="yOf(baseline())"
          [attr.y2]="yOf(baseline())"
          class="baseline"
        />
        <text [attr.x]="padL + 6" [attr.y]="yOf(baseline()) - 8" class="baseline-label">
          before this project · {{ money(baseline()) }}
        </text>

        <!-- series -->
        @for (s of plotted(); track s.id) {
          <g>
            @if (s.primary) {
              <path [attr.d]="s.area" [attr.fill]="s.color" class="area" />
            }
            <path
              [attr.d]="s.path"
              [attr.stroke]="s.color"
              [attr.stroke-width]="s.primary ? 3 : 1.75"
              [class.dim]="!s.primary"
              class="line"
            />
            @if (s.endsInsideChart) {
              <g>
                <circle [attr.cx]="s.freeX" [attr.cy]="s.freeY" r="4.5" [attr.fill]="s.color" class="dot" />
                @if (s.primary) {
                  <text [attr.x]="s.freeX + 9" [attr.y]="s.freeY - 8" class="free-label" [attr.fill]="s.color">
                    debt-free
                  </text>
                }
              </g>
            }
          </g>
        }
      </svg>

      <div class="legend">
        @for (s of plotted(); track s.id) {
          <span class="legend-item" [class.primary]="s.primary">
            <i [style.background]="s.color"></i>{{ s.label }}
            @if (s.freeAtMonth > 0) {
              <span class="legend-free">· clear in {{ termLabel(s.freeAtMonth) }}</span>
            }
          </span>
        }
      </div>
    </div>
  `,
  styles: [
    `
      .chart-wrap {
        width: 100%;
      }
      .chart {
        width: 100%;
        height: auto;
        display: block;
        overflow: visible;
      }
      .grid {
        stroke: var(--line);
        stroke-width: 1;
      }
      .grid-v {
        stroke: var(--line);
        stroke-width: 1;
        stroke-dasharray: 2 5;
      }
      .zero {
        stroke: var(--bad);
        stroke-width: 1.5;
      }
      .zero-label {
        fill: var(--bad);
        font-size: 12px;
        font-family: var(--font-sans);
      }
      .baseline {
        stroke: var(--ink-4);
        stroke-width: 1.5;
        stroke-dasharray: 5 4;
      }
      .baseline-label {
        fill: var(--ink-3);
        font-size: 12px;
        font-family: var(--font-sans);
      }
      .axis-y {
        fill: var(--ink-3);
        font-size: 12.5px;
        text-anchor: end;
        font-family: var(--font-sans);
        font-variant-numeric: tabular-nums;
      }
      .axis-x {
        fill: var(--ink-3);
        font-size: 12.5px;
        text-anchor: middle;
        font-family: var(--font-sans);
      }
      .line {
        fill: none;
        stroke-linejoin: round;
        stroke-linecap: round;
      }
      .line.dim {
        opacity: 0.62;
      }
      .area {
        opacity: 0.11;
      }
      .free-label {
        font-size: 12px;
        font-weight: 600;
        font-family: var(--font-sans);
      }

      .legend {
        display: flex;
        flex-wrap: wrap;
        gap: 8px 18px;
        margin-top: 14px;
      }
      .legend-item {
        display: inline-flex;
        align-items: center;
        gap: 7px;
        font-size: 12.5px;
        color: var(--ink-3);
      }
      .legend-item.primary {
        color: var(--ink);
        font-weight: 600;
      }
      .legend-item i {
        width: 11px;
        height: 3px;
        border-radius: 2px;
        display: inline-block;
      }
      .legend-free {
        color: var(--ink-4);
        font-weight: 400;
      }
    `,
  ],
})
export class CashflowChartComponent {
  readonly series = input<CashflowSeries[]>([]);
  /** Monthly profit after existing debt, before anything new. */
  readonly baseline = input<number>(0);

  readonly W = W;
  readonly H = H;
  readonly padL = PAD_L;
  readonly padR = PAD_R;
  readonly padT = PAD_T;
  readonly padB = PAD_B;

  readonly horizon = computed(() => {
    const longest = Math.max(1, ...this.series().map((s) => s.payments.length));
    // A little breathing room past the last payment so the recovery is visible.
    return Math.min(132, Math.ceil((longest + 6) / 6) * 6);
  });

  private readonly values = computed(() => {
    const out: number[] = [this.baseline()];
    for (const s of this.series()) {
      for (let m = 0; m < this.horizon(); m++) out.push(this.baseline() - (s.payments[m] ?? 0));
    }
    return out;
  });

  readonly domain = computed(() => {
    const vals = this.values();
    const lo = Math.min(...vals);
    const rawMax = Math.max(...vals, 0);
    const span = rawMax - Math.min(0, lo) || 1;
    // Always anchored at zero, because "how close am I to not covering the
    // payment" is the question this chart exists to answer. Padding below zero
    // only when something actually goes below it.
    return { min: lo < 0 ? lo - span * 0.08 : 0, max: rawMax + span * 0.12 };
  });

  readonly showsNegative = computed(() => Math.min(...this.values()) < 0);

  yOf(v: number): number {
    const { min, max } = this.domain();
    const t = (v - min) / (max - min || 1);
    return H - PAD_B - t * (H - PAD_T - PAD_B);
  }

  xOf(month: number): number {
    const t = month / (this.horizon() || 1);
    return PAD_L + t * (W - PAD_L - PAD_R);
  }

  zeroY() {
    return this.yOf(0);
  }

  readonly ticks = computed(() => {
    const { min, max } = this.domain();
    const out: { value: number; y: number; label: string }[] = [];
    for (let i = 0; i <= 4; i++) {
      const v = min + ((max - min) * i) / 4;
      out.push({ value: v, y: this.yOf(v), label: this.money(v) });
    }
    return out;
  });

  readonly yearTicks = computed(() => {
    const out: { month: number; x: number; label: string }[] = [];
    const h = this.horizon();
    const step = h > 72 ? 24 : 12;
    for (let m = step; m <= h; m += step) {
      out.push({ month: m, x: this.xOf(m), label: `yr ${m / 12}` });
    }
    return out;
  });

  readonly plotted = computed<PlottedSeries[]>(() =>
    this.series().map((s) => {
      const h = this.horizon();
      const pts: string[] = [];
      // Stepped, because a payment is a fixed monthly event, not a smooth curve.
      for (let m = 0; m <= h; m++) {
        const pay = s.payments[Math.min(m, h - 1)] ?? 0;
        const prevPay = m === 0 ? pay : (s.payments[m - 1] ?? 0);
        const x = this.xOf(m);
        if (m > 0 && pay !== prevPay) {
          pts.push(`${x},${this.yOf(this.baseline() - prevPay)}`);
        }
        pts.push(`${x},${this.yOf(this.baseline() - pay)}`);
      }
      const path = 'M' + pts.join(' L');
      // The shaded region is "cash you keep", so it stops at zero rather than
      // running down to whatever floor a worst-case option pushed the axis to.
      const floor = this.yOf(Math.max(0, this.domain().min));
      const area = path + ` L${this.xOf(h)},${floor} L${this.xOf(0)},${floor} Z`;

      const freeAtMonth = s.payments.length;
      return {
        ...s,
        path,
        area,
        freeAtMonth,
        freeX: this.xOf(freeAtMonth),
        freeY: this.yOf(this.baseline()),
        endsInsideChart: freeAtMonth > 0 && freeAtMonth <= h,
      };
    }),
  );

  readonly ariaLabel = computed(
    () =>
      `Net monthly cash flow over ${this.horizon()} months for ${this.series()
        .map((s) => s.label)
        .join(', ')}`,
  );

  money(v: number): string {
    const r = Math.round(v);
    const sign = r < 0 ? '-' : '';
    const a = Math.abs(r);
    if (a >= 1000) return `${sign}$${(a / 1000).toFixed(a >= 10_000 ? 0 : 1)}k`;
    return `${sign}$${a}`;
  }

  termLabel(months: number): string {
    if (months < 24) return `${months} mo`;
    return `${(months / 12).toFixed(months % 12 === 0 ? 0 : 1)} yr`;
  }
}
