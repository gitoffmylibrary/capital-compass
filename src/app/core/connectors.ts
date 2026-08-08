/**
 * Connectors an owner can grant an assistant access to.
 *
 * Assembling the document package is the slowest step in every funding process
 * and the one entirely under the owner's control — which is exactly why it is
 * where applications die. Almost every document already exists in a folder or
 * an accounting tool. This is the part software should simply do.
 *
 * Scopes are listed explicitly and narrowly, because the ask here is real: the
 * owner is handing over their financial records.
 */

export type ConnectorKind = 'files' | 'accounting' | 'bank' | 'email';

export interface Connector {
  id: string;
  name: string;
  kind: ConnectorKind;
  blurb: string;
  /** Stated plainly, in the owner's language, not OAuth language. */
  scopes: string[];
  /** Document labels this source can satisfy, matched case-insensitively. */
  provides: string[];
  /** Where a found file appears to have come from, for attribution. */
  pathPrefix: string;
}

export const CONNECTORS: Connector[] = [
  {
    id: 'drive',
    name: 'Google Drive',
    kind: 'files',
    blurb: 'Where most of your paperwork already lives.',
    scopes: [
      'Read files in folders you pick — nothing else',
      'No editing, no deleting, no sharing',
      'Access ends when this application closes',
    ],
    provides: [
      'business tax returns',
      'personal tax returns',
      'business license',
      'lease',
      'insurance certificate',
      'vendor quote',
      'machine specification',
      'driver',
      'voided check',
      'formation documents',
    ],
    pathPrefix: 'Drive',
  },
  {
    id: 'quickbooks',
    name: 'QuickBooks',
    kind: 'accounting',
    blurb: 'Your books, straight from the source.',
    scopes: [
      'Read reports only — P&L, balance sheet, debt schedule',
      'No changes to your books, ever',
      'No payroll or employee records',
    ],
    provides: ['p&l', 'balance sheet', 'debt schedule', 'interim financials', 'projections', 'project budget'],
    pathPrefix: 'QuickBooks',
  },
  {
    id: 'bank',
    name: 'Business bank account',
    kind: 'bank',
    blurb: 'Read-only statement access, the same as any lender uses.',
    scopes: [
      'Download statements only',
      'Cannot move money or see your login',
      'Revoke any time from your bank',
    ],
    provides: ['bank statements'],
    pathPrefix: 'Bank',
  },
  {
    id: 'email',
    name: 'Email',
    kind: 'email',
    blurb: 'So anything missing can be requested for you — with your approval first.',
    scopes: [
      'Draft messages for you to review',
      'Nothing is sent until you press send',
      'No reading your inbox',
    ],
    provides: [],
    pathPrefix: 'Email',
  },
];

/** The connector that can satisfy a document, if any is connected. */
export function sourceFor(doc: string, connectedIds: string[]): Connector | null {
  const needle = doc.toLowerCase();
  for (const c of CONNECTORS) {
    if (!connectedIds.includes(c.id)) continue;
    if (c.provides.some((p) => needle.includes(p))) return c;
  }
  return null;
}

/** A plausible-looking location, so found files carry provenance. */
export function fakePath(c: Connector, doc: string): string {
  const folder =
    c.kind === 'accounting'
      ? 'Reports'
      : c.kind === 'bank'
        ? 'Statements'
        : /tax/i.test(doc)
          ? 'Taxes'
          : /licen|lease|formation/i.test(doc)
            ? 'Business docs'
            : 'Documents';
  return `${c.pathPrefix} › ${folder}`;
}
