import { CostLineItem, RoasterSizingInput } from './models';

/**
 * Equipment cost estimator.
 *
 * The single most common failure for an owner buying their first roaster is
 * budgeting the machine and nothing else. The machine is usually 55-65% of the
 * all-in number. Ventilation, emission control, gas and electrical, and permits
 * make up the rest, and they are the lines that kill projects mid-install.
 *
 * ALL FIGURES ARE ILLUSTRATIVE DEMO RANGES. Real quotes vary by vendor, by
 * building, and by inspector. Nothing here is a quote.
 */

export interface RoasterSpec {
  batchKg: number;
  label: string;
  /** Typical new machine price for this batch size. */
  machineNew: number;
  /** Roughly what the same machine costs refurbished. */
  machineRefurb: number;
  /** Pounds per week this size comfortably supports on one shift. */
  capacityLbs: number;
}

export const ROASTER_SIZES: RoasterSpec[] = [
  { batchKg: 1, label: '1 kg sample roaster', machineNew: 9_500, machineRefurb: 5_800, capacityLbs: 40 },
  { batchKg: 3, label: '3 kg shop roaster', machineNew: 19_000, machineRefurb: 11_500, capacityLbs: 110 },
  { batchKg: 6, label: '6 kg production roaster', machineNew: 32_000, machineRefurb: 19_500, capacityLbs: 260 },
  { batchKg: 12, label: '12 kg production roaster', machineNew: 55_000, machineRefurb: 33_500, capacityLbs: 600 },
  { batchKg: 25, label: '25 kg wholesale roaster', machineNew: 96_000, machineRefurb: 61_000, capacityLbs: 1_400 },
];

export function pickRoaster(input: RoasterSizingInput): RoasterSpec {
  // Wholesale means the machine needs headroom, not a perfect fit.
  const target = input.sellsWholesale ? input.poundsPerWeek * 1.6 : input.poundsPerWeek * 1.15;
  return ROASTER_SIZES.find((s) => s.capacityLbs >= target) ?? ROASTER_SIZES[ROASTER_SIZES.length - 1];
}

const round = (n: number) => Math.round(n / 100) * 100;

export const CONTINGENCY_RATE = 0.1;

/**
 * Project total from the lines the owner has kept.
 *
 * Contingency is a percentage of the rest, so excluding a $9,000 afterburner
 * has to take its $900 of contingency with it — otherwise the total drifts.
 */
export function totalFromLineItems(items: CostLineItem[]): number {
  const base = items
    .filter((i) => !i.contingency && !i.excluded)
    .reduce((sum, i) => sum + i.amount, 0);
  const contingency = items.find((i) => i.contingency);
  const withContingency = contingency && !contingency.excluded ? base * (1 + CONTINGENCY_RATE) : base;
  return round(withContingency);
}

/** Contingency re-derived against the currently included lines. */
export function contingencyAmount(items: CostLineItem[]): number {
  const base = items
    .filter((i) => !i.contingency && !i.excluded)
    .reduce((sum, i) => sum + i.amount, 0);
  return round(base * CONTINGENCY_RATE);
}

export function buildRoasterEstimate(input: RoasterSizingInput): {
  spec: RoasterSpec;
  lineItems: CostLineItem[];
  low: number;
  high: number;
  point: number;
  summary: string;
} {
  const spec = pickRoaster(input);
  const machine = input.condition === 'new' ? spec.machineNew : spec.machineRefurb;
  // Scale the supporting infrastructure off batch size, not off machine price.
  const scale = Math.max(0.6, Math.min(2.4, spec.batchKg / 6));

  const items: CostLineItem[] = [];

  items.push({
    label: `${spec.label} — ${input.condition}`,
    amount: round(machine),
    note:
      input.condition === 'refurbished'
        ? 'Refurbished machines run 35-40% below new. Confirm the burner, chaff cyclone, and control board were rebuilt, not just repainted.'
        : 'New machine with manufacturer warranty and a service network.',
  });

  // The blindside. Coffee roasting is a permitted air-quality source in the
  // South Coast air basin, which covers Long Beach.
  if (spec.batchKg >= 3) {
    items.push({
      label: 'Emission control / afterburner',
      amount: round(9_000 * scale),
      note:
        'Roasters above roughly 2 kg in the South Coast air district generally need emission control to be permitted. This is the line almost nobody budgets, and it can stop an install after the machine is already delivered.',
      surprise: true,
      regulatory: true,
    });
  }

  items.push({
    label: 'Ventilation, hood, and ducting',
    amount: round(5_200 * scale),
    note: input.hasVentilation === 'yes'
      ? 'You indicated existing ventilation. Budget kept for modification and re-inspection — a roaster hood is rarely a drop-in fit for espresso-era ductwork.'
      : 'Dedicated exhaust run to the roofline, fire-rated where required. Cost swings hard on how far the duct has to travel.',
  });

  items.push({
    label: 'Gas line and electrical upgrade',
    amount: round(4_100 * scale),
    note: 'Most roasters need a larger gas line and a dedicated circuit. If the building panel is at capacity, this line grows fast.',
    surprise: true,
  });

  items.push({
    label: 'Permits, plan check, and air-quality filing',
    amount: round(2_600 * scale),
    note:
      'City building and fire permits plus an air-district permit to construct. Fees are modest; the schedule impact is not. Verify current fee schedules before relying on this number.',
    regulatory: true,
  });

  items.push({
    label: 'Freight, rigging, and installation',
    amount: round(3_200 * scale),
    note: 'A production roaster is a rigging job, not a delivery. Doorway width and floor loading are the usual surprises.',
  });

  items.push({
    label: 'Green coffee for first fills',
    amount: round(input.poundsPerWeek * 4 * 3.4),
    note: 'Roughly one month of green inventory. You buy coffee before you sell it, so this is working capital, not equipment.',
    surprise: true,
  });

  items.push({
    label: 'Operator training and profile development',
    amount: round(1_600 + 200 * scale),
    note: 'Two to four days with a roasting instructor. Skipping this is the most expensive way to save $2,000.',
  });

  const subtotal = items.reduce((sum, i) => sum + i.amount, 0);
  const contingency = round(subtotal * CONTINGENCY_RATE);
  items.push({
    label: 'Contingency (10%)',
    amount: contingency,
    note: 'Every equipment project finds something behind a wall. Budgeting for it is the difference between a delay and a crisis.',
    contingency: true,
  });

  const point = subtotal + contingency;

  return {
    spec,
    lineItems: items,
    low: round(point * 0.82),
    high: round(point * 1.28),
    point: round(point),
    summary:
      `At ${input.poundsPerWeek} lbs a week${input.sellsWholesale ? ' with wholesale accounts' : ''}, ` +
      `a ${spec.label.toLowerCase()} gives you room to grow without running a second shift. ` +
      `The machine itself is about ${Math.round((round(machine) / point) * 100)}% of what you'll actually spend.`,
  };
}
