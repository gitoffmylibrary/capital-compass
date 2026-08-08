import { FinancialPosition } from './models';

/**
 * Financial health, derived only from what the owner already told us.
 *
 * The point is not to score them. It is to answer the question they cannot
 * answer for themselves — "can my business actually carry this?" — in terms
 * they can check against their own bank account.
 */

export type HealthStatus = 'strong' | 'ok' | 'thin' | 'risk';

export interface HealthMetric {
  key: string;
  label: string;
  hint: string;
  before: number;
  after: number;
  format: 'pct' | 'money' | 'ratio' | 'months';
  /** The level a lender or an accountant would consider healthy. */
  target: number;
  targetLabel: string;
  higherIsBetter: boolean;
  status: HealthStatus;
  verdict: string;
}

/**
 * Share of operating expenses that moves with sales — coffee, cups, hourly
 * labour. The rest (rent, insurance, salaried staff) is there whether anyone
 * walks in or not. This split is what makes a stress test meaningful.
 */
export const VARIABLE_EXPENSE_SHARE = 0.35;

export interface StressResult {
  /** How far revenue can fall before net cash flow hits zero. */
  dropTolerancePct: number;
  /** The revenue level at which the business stops covering itself. */
  breakEvenRevenue: number;
  /** Net cash flow in a month 20% below normal. */
  netInBadMonth: number;
  survivesBadMonth: boolean;
}

export function stressTest(
  pos: FinancialPosition,
  totalDebtService: number,
  badMonthDropPct = 20,
): StressResult {
  const rev = pos.monthlyRevenue;
  const variable = pos.monthlyExpenses * VARIABLE_EXPENSE_SHARE;
  const fixed = pos.monthlyExpenses - variable;
  const variableRate = rev > 0 ? variable / rev : 0;

  // Solve for the revenue where revenue - fixed - variableRate*revenue - debt = 0
  const denom = 1 - variableRate;
  const breakEvenRevenue = denom > 0 ? (fixed + totalDebtService) / denom : Infinity;

  const badRev = rev * (1 - badMonthDropPct / 100);
  const netInBadMonth = badRev - (fixed + variableRate * badRev) - totalDebtService;

  return {
    dropTolerancePct: rev > 0 && isFinite(breakEvenRevenue) ? Math.max(0, ((rev - breakEvenRevenue) / rev) * 100) : 0,
    breakEvenRevenue,
    netInBadMonth,
    survivesBadMonth: netInBadMonth >= 0,
  };
}

function grade(value: number, target: number, higherIsBetter: boolean): HealthStatus {
  const ratio = higherIsBetter ? value / target : target / value;
  // Infinite ratio means the value is off the good end of the scale in either
  // direction (huge when higher is better, zero when lower is better).
  if (!isFinite(ratio)) return 'strong';
  if (ratio >= 1.4) return 'strong';
  if (ratio >= 1) return 'ok';
  if (ratio >= 0.7) return 'thin';
  return 'risk';
}

export function buildHealthMetrics(
  pos: FinancialPosition,
  newMonthlyPayment: number,
  cashSpentUpFront: number,
): HealthMetric[] {
  const rev = pos.monthlyRevenue || 1;
  const noi = pos.monthlyRevenue - pos.monthlyExpenses;
  const debtBefore = pos.existingDebtPayment;
  const debtAfter = pos.existingDebtPayment + newMonthlyPayment;

  const marginBefore = ((noi - debtBefore) / rev) * 100;
  const marginAfter = ((noi - debtAfter) / rev) * 100;

  const bufferBefore = pos.cashOnHand / (pos.monthlyExpenses + debtBefore || 1);
  const bufferAfter = Math.max(0, pos.cashOnHand - cashSpentUpFront) / (pos.monthlyExpenses + debtAfter || 1);

  const dscrBefore = debtBefore > 0 ? noi / debtBefore : Infinity;
  const dscrAfter = debtAfter > 0 ? noi / debtAfter : Infinity;

  const loadBefore = ((debtBefore * 12) / (rev * 12)) * 100;
  const loadAfter = ((debtAfter * 12) / (rev * 12)) * 100;

  const stressBefore = stressTest(pos, debtBefore);
  const stressAfter = stressTest(pos, debtAfter);

  return [
    {
      key: 'cushion',
      label: 'Sales cushion',
      hint: 'How far revenue can fall before you stop covering costs and payments.',
      before: stressBefore.dropTolerancePct,
      after: stressAfter.dropTolerancePct,
      format: 'pct',
      target: 20,
      targetLabel: '20% or more',
      higherIsBetter: true,
      status: grade(stressAfter.dropTolerancePct, 20, true),
      verdict:
        stressAfter.dropTolerancePct >= 20
          ? `A ${Math.round(stressAfter.dropTolerancePct)}% drop in sales is survivable. A bad January will not put you behind on this loan.`
          : stressAfter.dropTolerancePct >= 10
            ? `You can absorb about a ${Math.round(stressAfter.dropTolerancePct)}% dip. That covers a slow week, not a slow quarter.`
            : `Sales could only fall ${Math.round(stressAfter.dropTolerancePct)}% before this payment stops clearing. That is a thin place to borrow from.`,
    },
    {
      key: 'buffer',
      label: 'Cash buffer',
      hint: 'Months you could keep the lights on with no sales at all, after your down payment.',
      before: bufferBefore,
      after: bufferAfter,
      format: 'months',
      target: 3,
      targetLabel: '3 months',
      higherIsBetter: true,
      status: grade(bufferAfter, 3, true),
      verdict:
        cashSpentUpFront > 0
          ? `Putting ${fmtMoney(cashSpentUpFront)} down takes your buffer from ${bufferBefore.toFixed(1)} months to ${bufferAfter.toFixed(1)}. Interest saved is real, but so is the cushion you spent to save it.`
          : `You are keeping ${bufferAfter.toFixed(1)} months of costs in reserve.`,
    },
    {
      key: 'coverage',
      label: 'Debt coverage',
      hint: 'Profit divided by everything you owe each month. Lenders check this first.',
      before: dscrBefore,
      after: dscrAfter,
      format: 'ratio',
      target: 1.25,
      targetLabel: '1.25× minimum',
      higherIsBetter: true,
      status: grade(dscrAfter, 1.25, true),
      verdict:
        dscrAfter >= 1.5
          ? 'Comfortably above what a lender needs to see. This will not be the reason you get declined.'
          : dscrAfter >= 1.25
            ? 'Just above the line lenders look for. It works, with nothing spare.'
            : 'Below the 1.25× most lenders require. Expect questions, a smaller offer, or a longer term.',
    },
    {
      key: 'load',
      label: 'Debt load',
      hint: 'Share of every dollar of revenue that goes straight to lenders.',
      before: loadBefore,
      after: loadAfter,
      format: 'pct',
      target: 10,
      targetLabel: 'under 10%',
      higherIsBetter: false,
      status: grade(loadAfter, 10, false),
      verdict:
        loadAfter <= 10
          ? `${loadAfter.toFixed(1)} cents of every revenue dollar goes to debt. That leaves room to borrow again if an opportunity shows up.`
          : `${loadAfter.toFixed(1)} cents of every revenue dollar goes to debt. You are close to the point where another lender will say you are fully loaded.`,
    },
    {
      key: 'margin',
      label: 'Margin after debt',
      hint: 'What you actually keep, once operating costs and every payment are out.',
      before: marginBefore,
      after: marginAfter,
      format: 'pct',
      target: 8,
      targetLabel: '8% or more',
      higherIsBetter: true,
      status: grade(marginAfter, 8, true),
      verdict:
        marginAfter >= 8
          ? 'A healthy margin for food service once debt is accounted for.'
          : marginAfter > 0
            ? 'Positive, but thin for this industry. The roaster needs to earn its payment back reasonably quickly.'
            : 'Negative. At these numbers the payment is larger than what the business currently keeps.',
    },
  ];
}

function fmtMoney(n: number) {
  return '$' + Math.round(n).toLocaleString('en-US');
}

/** One-line summary of the worst metric, because that is what actually binds. */
export function overallVerdict(metrics: HealthMetric[]): { status: HealthStatus; line: string } {
  const order: HealthStatus[] = ['risk', 'thin', 'ok', 'strong'];
  const worst = metrics.reduce((w, m) => (order.indexOf(m.status) < order.indexOf(w.status) ? m : w));
  const lines: Record<HealthStatus, string> = {
    strong: 'This business can carry this debt comfortably. Nothing here would worry a lender.',
    ok: 'This business can carry this debt. It works, without much room spare.',
    thin: `This is workable but tight, and ${worst.label.toLowerCase()} is the reason. Worth shrinking the ask or stretching the term before you sign.`,
    risk: `At these numbers this is a stretch, and ${worst.label.toLowerCase()} is where it breaks first. Consider a smaller first phase.`,
  };
  return { status: worst.status, line: lines[worst.status] };
}
