/**
 * Pure financing math. No Angular, no state — so every number on screen can be
 * traced to a function you can read in one sitting.
 */

/** Standard amortizing payment. */
export function amortizedPayment(principal: number, annualRatePct: number, months: number): number {
  if (months <= 0) return 0;
  const r = annualRatePct / 100 / 12;
  if (r === 0) return principal / months;
  return (principal * r) / (1 - Math.pow(1 + r, -months));
}

/**
 * Effective APR implied by a level payment stream, solved by bisection.
 * Used to put revenue-share and factor-rate products on the same axis as loans,
 * which is the only honest way to compare them.
 */
export function impliedApr(principal: number, monthlyPayment: number, months: number): number {
  if (principal <= 0 || monthlyPayment <= 0 || months <= 0) return 0;
  if (monthlyPayment * months <= principal) return 0;

  const pv = (r: number) => (r === 0 ? monthlyPayment * months : (monthlyPayment * (1 - Math.pow(1 + r, -months))) / r);

  let lo = 0;
  let hi = 3; // 300% monthly is a generous ceiling
  for (let i = 0; i < 200; i++) {
    const mid = (lo + hi) / 2;
    if (pv(mid) > principal) lo = mid;
    else hi = mid;
  }
  return ((lo + hi) / 2) * 12 * 100;
}

/**
 * APR for an arbitrary monthly cash-flow series, where index 0 is the money you
 * receive and later entries are what you pay out. This is what makes a blended
 * rate across a stack meaningful rather than a weighted average of labels.
 */
export function irrApr(cashflows: number[]): number {
  const npv = (r: number) => cashflows.reduce((acc, cf, t) => acc + cf / Math.pow(1 + r, t), 0);
  if (npv(0) >= 0) return 0; // never pays back more than it received

  // NPV rises with the discount rate here (inflow is at t=0, outflows come
  // later), so the root is bracketed with lo below it and hi above it.
  let lo = 0;
  let hi = 3;
  for (let i = 0; i < 200; i++) {
    const mid = (lo + hi) / 2;
    if (npv(mid) > 0) hi = mid;
    else lo = mid;
  }
  return ((lo + hi) / 2) * 12 * 100;
}

/** Net operating income: what the business earns before debt service. */
export function netOperatingIncome(monthlyRevenue: number, monthlyExpenses: number): number {
  return monthlyRevenue - monthlyExpenses;
}

/** Debt service coverage ratio. Lenders generally want 1.25 or better. */
export function dscr(noi: number, totalMonthlyDebtService: number): number {
  if (totalMonthlyDebtService <= 0) return Infinity;
  return noi / totalMonthlyDebtService;
}

/**
 * The most useful number in the whole app: how much *new* monthly payment this
 * business can add and still clear a target DSCR.
 */
export function borrowingHeadroom(noi: number, existingDebtPayment: number, targetDscr = 1.25): number {
  return Math.max(0, noi / targetDscr - existingDebtPayment);
}

/** Largest amortizing principal supportable by a given monthly payment. */
export function maxPrincipalForPayment(payment: number, annualRatePct: number, months: number): number {
  const r = annualRatePct / 100 / 12;
  if (payment <= 0) return 0;
  if (r === 0) return payment * months;
  return (payment * (1 - Math.pow(1 + r, -months))) / r;
}

export function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

/** Adds business days to a date, skipping weekends. */
export function addBusinessDays(start: Date, days: number): Date {
  const d = new Date(start.getTime());
  let remaining = Math.round(days);
  while (remaining > 0) {
    d.setDate(d.getDate() + 1);
    const day = d.getDay();
    if (day !== 0 && day !== 6) remaining--;
  }
  return d;
}
