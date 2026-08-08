/**
 * Domain model for the Capital Compass demo.
 *
 * Everything here is deliberately plain data: the demo is meant to be read by
 * non-engineers as much as it's meant to run.
 */

export type CreditBand = 'unknown' | 'under600' | '600-659' | '660-719' | '720plus';
export type BooksStatus = 'none' | 'spreadsheet' | 'software' | 'accountant';
export type Urgency = 'now' | 'threeMonths' | 'sixMonths' | 'exploring';
export type EntityType = 'sole' | 'llc' | 'scorp' | 'nonprofit';

/** The four kinds of money the platform teaches (rung 1 of the literacy ladder). */
export type MoneyKind = 'grant' | 'loan' | 'revenueShare' | 'equity';

export interface BusinessProfile {
  businessName: string;
  ownerName: string;
  city: string;
  neighborhood: string;
  industry: string;
  yearsInBusiness: number;
  employees: number;
  entityType: EntityType;
  /** Identity-based program axes. Never inferred — only ever self-reported. */
  traits: string[];
}

export interface FinancialPosition {
  monthlyRevenue: number;
  /** Operating expenses only. Debt service is tracked separately. */
  monthlyExpenses: number;
  existingDebtPayment: number;
  cashOnHand: number;
  creditBand: CreditBand;
  booksStatus: BooksStatus;
  /** Months of recorded revenue — drives the "not yet eligible" path. */
  monthsOfRecords: number;
}

export interface CostLineItem {
  label: string;
  amount: number;
  /** Why this line exists. The blindside items carry the most value. */
  note: string;
  /** True when the owner almost certainly did not budget for it. */
  surprise?: boolean;
  /** True when a regulation creates this line rather than a vendor. */
  regulatory?: boolean;
  /**
   * The contingency line is a percentage of everything else, so it is
   * recomputed rather than fixed whenever lines are excluded.
   */
  contingency?: boolean;
  /** Owner has said they don't need this — excluded from the project total. */
  excluded?: boolean;
}

export interface CapitalNeed {
  category: string;
  item: string;
  /** Free-text description of the problem in the owner's own words. */
  situation: string;
  urgency: Urgency;
  /** Cash the owner is willing to put in up front. */
  cashDown: number;
  lineItems: CostLineItem[];
  estimateLow: number;
  estimateHigh: number;
  /** The working number the whole model is built on. */
  askAmount: number;
  /** Human-readable summary of how the estimate was derived. */
  sizingSummary: string;
}

/** Inputs to the equipment cost estimator — the "I have no idea what it costs" fix. */
export interface RoasterSizingInput {
  poundsPerWeek: number;
  sellsWholesale: boolean;
  condition: 'new' | 'refurbished';
  hasVentilation: 'yes' | 'no' | 'unsure';
}

export type RepaymentShape =
  | 'amortizing'   // fixed monthly principal + interest
  | 'revenueShare' // % of gross until a cap
  | 'factorDaily'  // merchant cash advance
  | 'lumpSum'      // paid back in one piece (lending circle turn)
  | 'nonRepayable'; // grant / voucher / fee waiver

export interface FundingProduct {
  id: string;
  name: string;
  provider: string;
  kind: MoneyKind;
  shape: RepaymentShape;

  /** Range of principal this product realistically covers for this ask. */
  minAmount: number;
  maxAmount: number;

  /** Annual percentage rate, low/high. Zero for grants and 0% circles. */
  aprLow: number;
  aprHigh: number;

  termMonths: number;
  /** Percent of the purchase the owner must fund themselves. */
  downPaymentPct: number;
  originationFeePct: number;

  /** For revenue-share products. */
  revenueSharePct?: number;
  repaymentCap?: number;
  /** For factor-rate products. */
  factorRate?: number;

  /** Business days from application to money in the account. */
  speedDaysLow: number;
  speedDaysHigh: number;

  /** Plain-language summary of how the instrument works. */
  standard: string;

  /** What the owner gives up. Always stated. */
  tradeoff: string;

  requirements: string[];
  /** Minimum months of recorded revenue. Drives "not yet eligible". */
  minMonthsRecords: number;
  minCreditBand: CreditBand;

  source: string;
  sourceUrl: string;
  lastVerified: string;

  /** Set when there is something the owner must read before proceeding. */
  caution?: string;
  /**
   * How loud the caution should be.
   * 'timing' — free or cheap money with a deadline or ordering trap.
   * 'cost'   — the money itself is the hazard.
   * Free money must never be styled like predatory money.
   */
  cautionLevel?: 'timing' | 'cost';

  /** Set when the product structurally does not apply to this business. */
  realityCheck?: string;

  /** Multi-step fulfillment path. Empty when money arrives without a process. */
  process: ProcessStep[];
}

export interface ProcessStep {
  title: string;
  detail: string;
  /** Business days this step typically takes. */
  days: number;
  owner: 'you' | 'lender' | 'city' | 'vendor';
  documents: string[];
}

/** A funding product scored against a specific profile. */
export interface ModeledOption {
  product: FundingProduct;
  /** Principal actually modeled for this business. */
  principal: number;
  apr: number;
  monthlyPayment: number;
  termMonths: number;
  totalRepaid: number;
  costOfCapital: number;
  /** Debt service coverage ratio if this option is taken alone. */
  dscrAfter: number;
  /** Monthly profit left after this payment. */
  netAfterPayment: number;
  daysToFunding: number;
  eligibility: Eligibility;
}

export interface Eligibility {
  status: 'likely' | 'notYet' | 'unavailable';
  /** Reasons stated as evidence, never as a verdict. */
  reasons: string[];
  /** The single thing that would change a "not yet" into a "likely". */
  unlock?: string;
  unlockDays?: number;
}

export interface StackResult {
  totalRaised: number;
  shortfall: number;
  blendedApr: number;
  monthlyPayment: number;
  totalRepaid: number;
  costOfCapital: number;
  dscrAfter: number;
  netAfterPayment: number;
  daysToFunding: number;
}

/** Copy library backing the inline term definitions. */
export interface GlossaryTerm {
  key: string;
  term: string;
  standard: string;
}

export interface NeighborStory {
  name: string;
  business: string;
  neighborhood: string;
  ask: number;
  quote: string;
  outcome: string;
}
