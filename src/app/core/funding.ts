import { FundingProduct, GlossaryTerm, NeighborStory } from './models';

/**
 * DEMO DATA.
 *
 * In the real product this list is not a list — it is the output of live,
 * grounded retrieval, and every row carries a source link and a verification
 * date because eligibility rules go stale faster than any model's memory.
 *
 * The shape below is deliberately the shape a retrieval layer would return, so
 * swapping the constant for a service is a one-line change.
 */

const VERIFIED = '2026-08-05';

export const FUNDING_PRODUCTS: FundingProduct[] = [
  {
    id: 'equipment-loan',
    name: 'Equipment financing',
    provider: 'Equipment lenders / specialty finance',
    kind: 'loan',
    shape: 'amortizing',
    minAmount: 15_000,
    maxAmount: 250_000,
    aprLow: 9.5,
    aprHigh: 13.9,
    termMonths: 60,
    downPaymentPct: 10,
    originationFeePct: 1.5,
    speedDaysLow: 5,
    speedDaysHigh: 12,
    standard:
      'A term loan secured by the equipment itself. The roaster is the collateral, so approval leans on the asset rather than on a personal guarantee alone.',
    tradeoff:
      'Fast and easy to qualify for, but priced above a CDFI or SBA loan. You are paying for speed and for light underwriting.',
    requirements: [
      'Two years in business',
      'A vendor quote for the specific machine',
      'Six months of business bank statements',
      'Personal guarantee from any 20%+ owner',
    ],
    minMonthsRecords: 12,
    minCreditBand: '600-659',
    source: 'Illustrative range based on published equipment-finance terms',
    sourceUrl: 'https://www.sba.gov/funding-programs/loans',
    lastVerified: VERIFIED,
    process: [
      {
        title: 'Get a written vendor quote',
        detail:
          'The lender funds against a specific machine, so the quote drives everything. Ask the vendor to itemize freight, installation, and the emission-control package separately.',
        days: 3,
        owner: 'vendor',
        documents: ['Itemized vendor quote', 'Machine specification sheet'],
      },
      {
        title: 'Submit the application',
        detail: 'A one-page application plus statements. Most equipment lenders soft-pull first, so shopping two or three does not compound the credit hit.',
        days: 1,
        owner: 'you',
        documents: ['Six months of bank statements', 'Business license', 'Driver’s license', 'Voided check'],
      },
      {
        title: 'Underwriting and approval',
        detail: 'Automated decision for most files under $150,000. Expect a call to verify the vendor is legitimate.',
        days: 4,
        owner: 'lender',
        documents: [],
      },
      {
        title: 'Sign documents and fund the vendor',
        detail: 'Money usually goes to the vendor directly, not to you. Confirm the deposit schedule matches the vendor build slot.',
        days: 2,
        owner: 'lender',
        documents: ['Signed loan agreement', 'UCC-1 acknowledgement'],
      },
    ],
  },

  {
    id: 'cdfi-term',
    name: 'CDFI term loan',
    provider: 'Community Development Financial Institution',
    kind: 'loan',
    shape: 'amortizing',
    minAmount: 10_000,
    maxAmount: 150_000,
    aprLow: 7.25,
    aprHigh: 10.5,
    termMonths: 60,
    downPaymentPct: 0,
    originationFeePct: 2,
    speedDaysLow: 21,
    speedDaysHigh: 45,
    standard:
      'A mission-driven lender capitalized specifically to serve businesses that conventional banks decline. Underwriting weighs cash flow and community impact, not only credit score.',
    tradeoff:
      'Among the lowest cost of capital available at this size, in exchange for a longer close and a more document-heavy process. Often paired with free technical assistance.',
    requirements: [
      'Business located in the service area',
      'Two years of tax returns, or a strong explanation',
      'Twelve months of bank statements',
      'A written use-of-funds breakdown',
    ],
    minMonthsRecords: 12,
    minCreditBand: 'under600',
    source: 'CDFI Fund — certified institution directory',
    sourceUrl: 'https://www.cdfifund.gov/',
    lastVerified: VERIFIED,
    process: [
      {
        title: 'Intake call with a loan officer',
        detail:
          'Unlike a bank, this starts as a conversation. Bring the itemized cost estimate — arriving with a real number is the single biggest credibility signal.',
        days: 5,
        owner: 'lender',
        documents: ['Itemized project budget'],
      },
      {
        title: 'Assemble the document package',
        detail: 'The slowest step, and the one you control. Start pulling tax returns before the intake call, not after.',
        days: 10,
        owner: 'you',
        documents: [
          'Two years business tax returns',
          'Two years personal tax returns',
          'Twelve months bank statements',
          'Year-to-date P&L and balance sheet',
          'Business license and lease',
        ],
      },
      {
        title: 'Credit committee review',
        detail: 'Committees typically meet on a fixed cadence. Ask for the next two meeting dates so you can work backwards from them.',
        days: 14,
        owner: 'lender',
        documents: [],
      },
      {
        title: 'Close and disburse',
        detail: 'Funds may be released in draws tied to install milestones rather than as one lump sum.',
        days: 7,
        owner: 'lender',
        documents: ['Signed note', 'Insurance certificate naming the lender'],
      },
    ],
  },

  {
    id: 'sba-504',
    name: 'SBA 504 equipment loan',
    provider: 'Certified Development Company + bank',
    kind: 'loan',
    shape: 'amortizing',
    minAmount: 25_000,
    maxAmount: 500_000,
    aprLow: 6.5,
    aprHigh: 9.0,
    termMonths: 120,
    downPaymentPct: 10,
    originationFeePct: 2.5,
    speedDaysLow: 45,
    speedDaysHigh: 90,
    standard:
      'A two-part structure combining a bank loan with a debenture from a Certified Development Company, designed for long-lived fixed assets. Long terms and fixed rates on the CDC portion.',
    tradeoff:
      'The lowest monthly payment and the lowest rate — but you are financing a machine over ten years, and the closing timeline can outrun the problem you are solving.',
    requirements: [
      'For-profit business under SBA size standards',
      'Equipment with a useful life of ten years or more',
      '10% owner injection',
      'Job creation or a public-policy goal',
      'Full financial package including projections',
    ],
    minMonthsRecords: 24,
    minCreditBand: '660-719',
    source: 'U.S. Small Business Administration — 504 loan program',
    sourceUrl: 'https://www.sba.gov/funding-programs/loans/504-loans',
    lastVerified: VERIFIED,
    process: [
      {
        title: 'Match with a Certified Development Company',
        detail: 'A CDC is the required partner for 504. Confirm they actively do equipment-only deals — many are real-estate weighted.',
        days: 7,
        owner: 'you',
        documents: ['Project summary', 'Itemized equipment quote'],
      },
      {
        title: 'Bank partner underwrites the first-position loan',
        detail: 'Roughly half the project is a conventional bank loan. Approval here gates everything downstream.',
        days: 21,
        owner: 'lender',
        documents: ['Full financial package', 'Three-year projections', 'Debt schedule'],
      },
      {
        title: 'CDC and SBA authorization',
        detail: 'The public-policy or job-creation justification is written here. Two new hires on a roasting program is a clean story.',
        days: 25,
        owner: 'lender',
        documents: ['SBA forms 1244, 912, 413', 'Job creation narrative'],
      },
      {
        title: 'Close, install, then debenture funding',
        detail:
          'The bank funds at close; the CDC portion reimburses through a monthly debenture pool. Plan cash flow for that gap — it surprises people.',
        days: 30,
        owner: 'lender',
        documents: ['Closing package', 'Proof of equipment delivery'],
      },
    ],
  },

  {
    id: 'vendor-finance',
    name: 'Manufacturer financing',
    provider: 'Roaster manufacturer / dealer program',
    kind: 'loan',
    shape: 'amortizing',
    minAmount: 10_000,
    maxAmount: 120_000,
    // The headline is often "0% for 12 months". Modelling that teaser as the
    // full-term rate would make this look cheaper than a CDFI, which is exactly
    // the illusion the caution below warns about. Priced on the step-up rate.
    aprLow: 8.9,
    aprHigh: 14.9,
    termMonths: 48,
    downPaymentPct: 15,
    originationFeePct: 0,
    speedDaysLow: 3,
    speedDaysHigh: 7,
    standard:
      'Financing offered by the equipment maker, often with a promotional rate for an introductory period that steps up afterward. Approval is fast because the seller wants the sale.',
    tradeoff:
      'Fastest path to an installed machine, but promotional rates usually cover the machine only — not the ventilation, permits, or emission control, which are the lines that actually break budgets.',
    requirements: ['Purchase from a participating dealer', 'Credit application', '15% deposit at order'],
    minMonthsRecords: 6,
    minCreditBand: '660-719',
    source: 'Illustrative dealer program terms',
    sourceUrl: 'https://www.sba.gov/funding-programs/loans',
    lastVerified: VERIFIED,
    cautionLevel: 'timing',
    caution:
      'Promotional financing is quoted against the machine price. Confirm in writing whether installation and emission control can be rolled in, before you sign an order.',
    process: [
      {
        title: 'Configure the machine with the dealer',
        detail: 'Lock the spec, then ask what the financed amount actually includes line by line.',
        days: 2,
        owner: 'vendor',
        documents: ['Signed configuration sheet'],
      },
      {
        title: 'Credit application and deposit',
        detail: 'Same-day decisions are normal. The deposit is usually non-refundable once the build slot is assigned.',
        days: 2,
        owner: 'you',
        documents: ['Credit application', 'Deposit'],
      },
      {
        title: 'Build slot and delivery scheduling',
        detail: 'Lead times are the real constraint. Ask for the build slot date in writing before you pay the deposit.',
        days: 3,
        owner: 'vendor',
        documents: ['Order confirmation with build date'],
      },
    ],
  },

  {
    id: 'revenue-share',
    name: 'Revenue-based financing',
    provider: 'Revenue-share funder',
    kind: 'revenueShare',
    shape: 'revenueShare',
    minAmount: 10_000,
    maxAmount: 100_000,
    aprLow: 0,
    aprHigh: 0,
    termMonths: 0,
    downPaymentPct: 0,
    originationFeePct: 2.5,
    revenueSharePct: 7,
    repaymentCap: 1.34,
    speedDaysLow: 3,
    speedDaysHigh: 10,
    standard:
      'You repay a fixed percentage of gross revenue until a total repayment cap is reached. There is no fixed term — a strong month pays it down faster, a slow month costs less.',
    tradeoff:
      'The payment flexes with your season, which genuinely protects a seasonal business — but the effective cost is well above a term loan, and repaying early makes the effective rate worse, not better.',
    requirements: [
      'Twelve months of consistent card revenue',
      'Read-only access to your payment processor',
      'Minimum $15,000 monthly revenue',
    ],
    minMonthsRecords: 12,
    minCreditBand: 'under600',
    source: 'Illustrative revenue-share terms',
    sourceUrl: 'https://www.sba.gov/funding-programs/loans',
    lastVerified: VERIFIED,
    process: [
      {
        title: 'Connect your payment processor',
        detail: 'Underwriting reads your actual deposits. This replaces the document package, which is why it is fast.',
        days: 1,
        owner: 'you',
        documents: ['Processor read-only access', 'Three months bank statements'],
      },
      {
        title: 'Offer and cap negotiation',
        detail: 'The share percentage and the cap are both negotiable. Push on the cap first — it is the number that sets your true cost.',
        days: 3,
        owner: 'lender',
        documents: [],
      },
      {
        title: 'Fund',
        detail: 'Deposits typically land within two business days of signing.',
        days: 2,
        owner: 'lender',
        documents: ['Signed agreement'],
      },
    ],
  },

  {
    id: 'mca',
    name: 'Merchant cash advance',
    provider: 'MCA broker',
    kind: 'loan',
    shape: 'factorDaily',
    minAmount: 5_000,
    maxAmount: 100_000,
    aprLow: 0,
    aprHigh: 0,
    termMonths: 9,
    downPaymentPct: 0,
    originationFeePct: 3,
    factorRate: 1.42,
    speedDaysLow: 1,
    speedDaysHigh: 3,
    standard:
      'A purchase of future receivables at a discount, repaid by daily or weekly debits. Priced as a flat factor rate rather than an interest rate, which obscures the annualized cost.',
    tradeoff:
      'Money in a day, at a cost that will consume the margin the roaster was supposed to create. Daily debits hit cash flow before you have sold anything.',
    requirements: ['Three months of card processing', 'A bank account'],
    minMonthsRecords: 3,
    minCreditBand: 'under600',
    source: 'Illustrative factor-rate terms commonly marketed to food service',
    sourceUrl: 'https://www.sba.gov/funding-programs/loans',
    lastVerified: VERIFIED,
    cautionLevel: 'cost',
    caution:
      'You will be offered this. Brokers buy lists of business owners who just applied for equipment financing, so expect calls within days. We show it priced on the same axis as everything else so the comparison is honest.',
    process: [],
  },

  {
    id: 'city-grant',
    name: 'City small business grant',
    provider: 'Long Beach Economic Development',
    kind: 'grant',
    shape: 'nonRepayable',
    minAmount: 5_000,
    maxAmount: 15_000,
    aprLow: 0,
    aprHigh: 0,
    termMonths: 0,
    downPaymentPct: 0,
    originationFeePct: 0,
    speedDaysLow: 60,
    speedDaysHigh: 130,
    standard:
      'Competitive grant funding administered through the city’s business assistance programs. Non-dilutive and non-repayable, typically awarded in cycles rather than on demand.',
    tradeoff:
      'Free capital, but it will not close a $60,000 gap and it runs on a cycle you do not control. Treat it as a reduction of the ask, not as the plan.',
    requirements: [
      'Business physically located in Long Beach',
      'Active city business license',
      'Under the program employee threshold',
      'Documented use of funds',
    ],
    minMonthsRecords: 12,
    minCreditBand: 'unknown',
    source: 'City of Long Beach — Economic Development, business assistance',
    sourceUrl: 'https://www.longbeach.gov/economicdevelopment/business-assistance/',
    lastVerified: VERIFIED,
    cautionLevel: 'timing',
    caution:
      'Grant cycles open and close. Confirm the current cycle is open before you build a plan around it — a closed program is the most common piece of stale advice in this category.',
    process: [
      {
        title: 'Confirm the current cycle is open',
        detail:
          'Call BizCare rather than relying on a webpage. Program pages routinely stay up after a cycle closes, which is exactly how people lose a month.',
        days: 2,
        owner: 'you',
        documents: [],
      },
      {
        title: 'Free application assistance appointment',
        detail: 'The city funds business assistance centers to help write these. Using one measurably improves award rates and costs nothing.',
        days: 7,
        owner: 'city',
        documents: ['Business license', 'Basic financials'],
      },
      {
        title: 'Submit the application',
        detail: 'Use-of-funds is the scored section. Your itemized estimate maps directly onto it.',
        days: 5,
        owner: 'you',
        documents: ['Itemized project budget', 'Tax returns', 'Proof of Long Beach address'],
      },
      {
        title: 'Review and award',
        detail: 'Panel review on a fixed cycle. Do not hold up the rest of the project waiting on this answer.',
        days: 75,
        owner: 'city',
        documents: [],
      },
    ],
  },

  {
    id: 'equipment-rebate',
    name: 'Equipment efficiency rebate',
    provider: 'Utility / air-quality incentive program',
    kind: 'grant',
    shape: 'nonRepayable',
    minAmount: 1_500,
    maxAmount: 7_500,
    aprLow: 0,
    aprHigh: 0,
    termMonths: 0,
    downPaymentPct: 0,
    originationFeePct: 0,
    speedDaysLow: 45,
    speedDaysHigh: 120,
    standard:
      'A rebate or voucher tied to installing qualifying efficient or lower-emission equipment. Typically paid as reimbursement after installation and inspection.',
    tradeoff:
      'Reduces the true cost of the project without any repayment obligation, but it is reimbursement, so you still need to finance the full amount first.',
    requirements: [
      'Pre-approval before purchase in most programs',
      'Qualifying equipment model',
      'Proof of installation and inspection',
    ],
    minMonthsRecords: 0,
    minCreditBand: 'unknown',
    source: 'South Coast Air Quality Management District — incentives',
    sourceUrl: 'https://www.aqmd.gov/',
    lastVerified: VERIFIED,
    cautionLevel: 'timing',
    caution:
      'Most of these require pre-approval before you buy. Purchasing first disqualifies the application — this is the single most common way owners lose this money.',
    process: [
      {
        title: 'Check eligibility and reserve funds before purchase',
        detail: 'Reservation happens before the order, not after. Do this the same week you pick a machine.',
        days: 10,
        owner: 'you',
        documents: ['Equipment specification', 'Vendor quote'],
      },
      {
        title: 'Install and pass inspection',
        detail: 'Keep every invoice. Reimbursement is paid against documented spend, not against the quote.',
        days: 30,
        owner: 'vendor',
        documents: ['Paid invoices', 'Inspection sign-off'],
      },
      {
        title: 'Submit for reimbursement',
        detail: 'Payment typically lands 30 to 60 days after a complete submission.',
        days: 45,
        owner: 'city',
        documents: ['Completed claim form', 'Proof of payment'],
      },
    ],
  },

  {
    id: 'tong-tin',
    name: 'Lending circle (tong tin)',
    provider: 'Community rotating savings group',
    kind: 'loan',
    shape: 'lumpSum',
    minAmount: 3_000,
    maxAmount: 12_000,
    aprLow: 0,
    aprHigh: 0,
    termMonths: 10,
    downPaymentPct: 0,
    originationFeePct: 0,
    speedDaysLow: 7,
    speedDaysHigh: 30,
    standard:
      'A rotating savings and credit association. Members contribute a fixed amount each cycle and take turns receiving the pooled sum. No interest, no credit check — the obligation is social.',
    tradeoff:
      'Zero cost of capital, which nothing else on this list can match. The limit is size, and the collateral is your standing in the community — which is not a smaller consequence than a lien, it is a larger one.',
    requirements: [
      'Standing in an established circle',
      'Ability to contribute every cycle',
      'A trusted introduction if you are new',
    ],
    minMonthsRecords: 0,
    minCreditBand: 'unknown',
    source: 'Community-reported. Informal lending is not a regulated product.',
    sourceUrl: 'https://www.longbeach.gov/economicdevelopment/business-assistance/',
    lastVerified: VERIFIED,
    process: [
      {
        title: 'Talk to the circle organizer',
        detail:
          'Your position in the rotation determines when the money arrives. Ask directly whether an early turn is available and what it takes to get one.',
        days: 7,
        owner: 'you',
        documents: [],
      },
      {
        title: 'Commit to the contribution schedule',
        detail: 'Model the contribution as a fixed monthly obligation from day one, even though no lender is tracking it.',
        days: 1,
        owner: 'you',
        documents: [],
      },
    ],
  },

  {
    id: 'bank-loc',
    name: 'Bank line of credit',
    provider: 'Regional bank',
    kind: 'loan',
    shape: 'amortizing',
    minAmount: 25_000,
    maxAmount: 150_000,
    aprLow: 8.0,
    aprHigh: 11.5,
    termMonths: 36,
    downPaymentPct: 0,
    originationFeePct: 0.5,
    speedDaysLow: 20,
    speedDaysHigh: 40,
    standard:
      'A revolving facility you draw against as needed and repay as cash comes in. Cheaper than a term loan and far more flexible, but banks reserve it for the strongest files.',
    tradeoff:
      'The most flexible money on this list and among the cheapest. The bar to qualify is the highest, and a bank can reduce or pull the line if your numbers slip.',
    requirements: [
      'Personal credit generally 720 or above',
      'Two years of profitable tax returns',
      'An existing deposit relationship helps considerably',
      'Personal guarantee',
    ],
    minMonthsRecords: 24,
    minCreditBand: '720plus',
    source: 'Illustrative regional bank underwriting standards',
    sourceUrl: 'https://www.sba.gov/funding-programs/loans',
    lastVerified: VERIFIED,
    process: [
      {
        title: 'Open or deepen a deposit relationship',
        detail: 'Banks underwrite relationships, not just files. Six months of your operating account sitting with them changes the answer.',
        days: 5,
        owner: 'you',
        documents: ['Business formation documents', 'Business license'],
      },
      {
        title: 'Full credit package and review',
        detail: 'The most document-heavy process on this list, and the one most likely to end in a decline at this stage.',
        days: 25,
        owner: 'lender',
        documents: ['Two years tax returns', 'Interim financials', 'Debt schedule', 'Personal financial statement'],
      },
    ],
  },

  {
    id: 'equity',
    name: 'Equity investment',
    provider: 'Angel / venture investors',
    kind: 'equity',
    shape: 'nonRepayable',
    minAmount: 0,
    maxAmount: 0,
    aprLow: 0,
    aprHigh: 0,
    termMonths: 0,
    downPaymentPct: 0,
    originationFeePct: 0,
    speedDaysLow: 90,
    speedDaysHigh: 270,
    standard:
      'Sale of an ownership stake in exchange for capital, with no repayment obligation and no monthly payment.',
    tradeoff: 'No monthly payment — but you no longer own all of what you built, permanently.',
    requirements: [],
    minMonthsRecords: 0,
    minCreditBand: 'unknown',
    source: 'Structural assessment — not a program listing',
    sourceUrl: 'https://www.sba.gov/business-guide/plan-your-business/fund-your-business',
    lastVerified: VERIFIED,
    realityCheck:
      'Nobody is going to offer equity for a single-location coffee shop, and you should not want them to. Equity investors need a business that can return ten times their money, which means selling the company or scaling to many locations. A profitable neighborhood shop is a good business and a bad venture investment. That is not a judgment about your shop — it is a mismatch of instruments, and knowing it saves you the months people spend pitching.',
    process: [],
  },
];

export const GLOSSARY: GlossaryTerm[] = [
  { key: 'grant', term: 'Grant', standard: 'Non-dilutive capital with no repayment obligation.' },
  { key: 'loan', term: 'Loan', standard: 'Principal repaid over a term with interest.' },
  { key: 'apr', term: 'APR', standard: 'Annualized cost of borrowing, including fees.' },
  { key: 'revenueShare', term: 'Revenue-share', standard: 'Repayment as a fixed percentage of gross revenue until a cap.' },
  { key: 'equity', term: 'Equity', standard: 'Sale of an ownership stake against future value.' },
  { key: 'dilution', term: 'Dilution', standard: 'Reduction in ownership percentage from new share issuance.' },
  { key: 'collateral', term: 'Collateral', standard: 'An asset pledged to secure a loan.' },
  { key: 'dscr', term: 'DSCR', standard: 'Net operating income divided by total debt service.' },
  { key: 'voucher', term: 'Voucher', standard: 'A point-of-sale subsidy that reduces the purchase price.' },
  { key: 'factorRate', term: 'Factor rate', standard: 'A flat multiplier on the advance amount, quoted instead of an interest rate.' },
  { key: 'origination', term: 'Origination fee', standard: 'A fee charged to issue the loan, usually deducted from the amount you receive.' },
  { key: 'noi', term: 'Net operating income', standard: 'Revenue minus operating expenses, before debt service.' },
  { key: 'headroom', term: 'Borrowing headroom', standard: 'The additional monthly debt service the business can support at a target coverage ratio.' },
  { key: 'costOfCapital', term: 'Cost of capital', standard: 'Total amount repaid above the principal received.' },
  { key: 'notYet', term: 'Not yet eligible', standard: 'Criteria unmet at the time of assessment.' },
];

export const NEIGHBORS: NeighborStory[] = [
  {
    name: 'Sophea',
    business: 'Coffee and Cambodian pastries, Anaheim Street',
    neighborhood: 'Cambodia Town',
    ask: 45_000,
    quote:
      'One lender offered me the whole $45,000 at 9.9%. I almost took it because it was the only offer I understood. Splitting it three ways — $8,000 from my tong tin at zero, $15,000 crowdfunded, $22,000 from a CDFI — put my blended cost at 4.8%. Same machine, half the interest.',
    outcome: 'Funded in 23 days · blended 4.8% · 2 jobs created',
  },
  {
    name: 'Marcus',
    business: 'Mobile welding',
    neighborhood: 'West Long Beach',
    ask: 60_000,
    quote:
      'I spent five weeks on an SBA 7(a) before someone told me equipment financing would fund the same truck in nine days at a rate barely higher. The five weeks cost me two contracts. The rate difference would have cost me less than one.',
    outcome: 'Funded in 9 days · veteran program applied at renewal',
  },
  {
    name: 'Guadalupe',
    business: 'Tamales and prepared food',
    neighborhood: 'Central Long Beach',
    ask: 4_500,
    quote:
      'I thought I needed a loan. What I actually needed was the right permit class. Once I had it, my sales became records a lender could read, and the loan I could not get in March I got in September.',
    outcome: 'Permit first, capital second · funded at month 6',
  },
];
