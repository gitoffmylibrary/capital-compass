# Capital Compass

**Figure out what your project actually costs, what each way of paying for it does to your monthly bottom line, and how to move forward on the one you pick.**

Capital Compass is a visual demo interface for small business owners navigating financing for the first time. It's built around a concrete story — a Long Beach coffee shop owner who needs a roaster and has no idea what it costs, what her options are, or how long any of it takes — but the flow generalizes to any equipment-sized capital need.

## What it does

1. **Guided intake** — five plain-language steps: who you are, where your business stands, what you need, how big, and a review of the numbers. Every question has a worked example you can accept with one keystroke (press `Tab` on an empty field).
2. **Cost estimation** — sizes the equipment from your throughput (pounds roasted per week, in the demo) and prices the full project: machine, install, ventilation, permits, working capital cushion.
3. **Four kinds of money** — grants, debt, community capital, and equity-like options laid out side by side. Each card shows the real monthly payment, total cost of capital, implied APR, time to funding, and eligibility against your actual financials — with ELI5 explanations for every term.
4. **Stack builder** — combine options (grant + loan + community round) and see the blended cost and coverage update live.
5. **A sequenced plan** — every step of every chosen option on one dated timeline, a document checklist with an assistant that drafts what it can, a net-cash-flow chart with payoff-cliff markers, and stress tests (revenue dip, rate bump) against your debt-service coverage.

## Running it

Requires Node 20+.

```bash
npm install
npm start       # http://localhost:4200
```

Production build: `npm run build` → output in `dist/capital-compass`.

## Where things live

| Path | What it is |
|---|---|
| `src/app/core/models.ts` | Domain types |
| `src/app/core/catalog.ts` | Equipment cost estimator — sizes the roaster and prices the whole project |
| `src/app/core/funding.ts` | Funding products, ELI5 copy library, neighbor stories |
| `src/app/core/finance.ts` | Amortization, implied APR, IRR, DSCR, borrowing headroom |
| `src/app/core/health.ts` | Financial health metrics and stress tests |
| `src/app/core/session.service.ts` | Signal store, eligibility assessment, stack modeling |
| `src/app/ui/cashflow-chart.component.ts` | SVG net cash flow chart with payoff-cliff markers |
| `src/app/ui/doc-agent.component.ts` | Document-gathering assistant on the plan page |
| `src/app/pages/intake/` | Five-step guided question flow |
| `src/app/pages/options/` | Four-kinds-of-money grid, sortable option cards, stack builder |
| `src/app/pages/plan/` | Sequenced steps, document tracker, timeline, cash flow + option comparison |

## Notes on the data

This is a demo: `funding.ts` is a constant, shaped exactly like what a live retrieval layer would return — every product carries a `source`, `sourceUrl`, and `lastVerified`. Swapping the constant for a service is a one-line change. Nothing in the app submits anything anywhere; all state lives in memory for the session.

## Stack

Angular 19 (standalone components, signals), TypeScript, SCSS. No component library, no chart library — the cash flow chart is hand-rolled SVG.
