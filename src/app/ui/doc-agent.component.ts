import { Component, computed, input, output, signal } from '@angular/core';
import { CONNECTORS, Connector, fakePath, sourceFor } from '../core/connectors';

type Phase = 'setup' | 'running' | 'review' | 'sent';

interface DocResult {
  doc: string;
  status: 'pending' | 'found' | 'missing';
  source?: Connector;
  path?: string;
}

/**
 * Grant access once, and the assistant assembles the document package.
 *
 * Nothing leaves the owner's control without an explicit press: connectors are
 * opt-in one at a time, and the message to the bookkeeper is drafted, shown in
 * full, and only sent when the owner says so.
 */
@Component({
  selector: 'app-doc-agent',
  standalone: true,
  templateUrl: './doc-agent.component.html',
  styleUrl: './doc-agent.component.scss',
})
export class DocAgentComponent {
  readonly documents = input<string[]>([]);
  readonly businessName = input<string>('your business');
  readonly ownerName = input<string>('');
  /** Emitted for each document the assistant secures, so the plan can tick it. */
  readonly resolved = output<string>();

  readonly connectors = CONNECTORS;
  readonly connected = signal<string[]>([]);
  readonly phase = signal<Phase>('setup');
  readonly results = signal<DocResult[]>([]);
  readonly bookkeeperName = signal('Dana Whitfield');
  readonly bookkeeperEmail = signal('dana@whitfieldbooks.com');

  private timers: ReturnType<typeof setTimeout>[] = [];

  toggleConnector(id: string) {
    this.connected.update((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));
  }

  isConnected(id: string) {
    return this.connected().includes(id);
  }

  connectAll() {
    this.connected.set(this.connectors.map((c) => c.id));
  }

  readonly canRun = computed(() => this.connected().some((id) => id !== 'email'));

  readonly found = computed(() => this.results().filter((r) => r.status === 'found'));
  readonly missing = computed(() => this.results().filter((r) => r.status === 'missing'));
  readonly settled = computed(() => this.results().filter((r) => r.status !== 'pending'));

  readonly progressPct = computed(() => {
    const all = this.results();
    return all.length ? (this.settled().length / all.length) * 100 : 0;
  });

  readonly emailConnected = computed(() => this.isConnected('email'));

  /** Minutes of the owner's time this replaces, on the CDFI's own estimate. */
  readonly hoursSaved = computed(() => Math.max(1, Math.round(this.found().length * 0.6)));

  run() {
    const docs = this.documents();
    const ids = this.connected();

    this.results.set(docs.map((d) => ({ doc: d, status: 'pending' as const })));
    this.phase.set('running');

    docs.forEach((doc, i) => {
      const t = setTimeout(
        () => {
          const src = sourceFor(doc, ids);
          this.results.update((rs) =>
            rs.map((r) =>
              r.doc === doc
                ? src
                  ? { ...r, status: 'found' as const, source: src, path: fakePath(src, doc) }
                  : { ...r, status: 'missing' as const }
                : r,
            ),
          );
          if (src) this.resolved.emit(doc);
          if (i === docs.length - 1) {
            const done = setTimeout(() => this.phase.set('review'), 500);
            this.timers.push(done);
          }
        },
        420 + i * 380,
      );
      this.timers.push(t);
    });
  }

  readonly emailDraft = computed(() => {
    const missing = this.missing().map((m) => m.doc);
    const who = this.ownerName() || 'the owner';
    return {
      to: this.bookkeeperEmail(),
      subject: `Document request — ${this.businessName()} equipment financing`,
      body:
        `Hi ${this.bookkeeperName().split(' ')[0]},\n\n` +
        `We're putting together a financing package for a coffee roaster and the lender needs a few things I couldn't pull myself.\n\n` +
        `Could you send over:\n` +
        missing.map((m) => `  • ${m}`).join('\n') +
        `\n\nThe lender's intake call is scheduled, so anything you can get me this week would help.\n\n` +
        `Thanks,\n${who}\n${this.businessName()}`,
    };
  });

  sendRequest() {
    this.phase.set('sent');
    // In a real build this is where the draft would be handed to the mail
    // connector — after this explicit confirmation, never before.
    for (const m of this.missing()) this.resolved.emit(m.doc);
  }

  reset() {
    this.timers.forEach(clearTimeout);
    this.timers = [];
    this.results.set([]);
    this.phase.set('setup');
  }
}
