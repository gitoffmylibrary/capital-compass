import { Component, Input, computed, inject, signal } from '@angular/core';
import { GLOSSARY } from '../core/funding';
import { SessionService } from '../core/session.service';

/**
 * An inline financial term the reader can open in place.
 *
 * This is the Concept card in its smallest form: one term, plain language, at
 * the exact moment the reader hits it. Literacy at the point of decision rather
 * than in a course nobody finishes.
 */
@Component({
  selector: 'app-term',
  standalone: true,
  template: `
    <span class="term-wrap">
      <button
        type="button"
        class="term"
        [class.open]="open()"
        (click)="open.set(!open())"
        [attr.aria-expanded]="open()"
      >
        <ng-content />
      </button>
      @if (open() && entry()) {
        <span class="pop fade-in" role="note">
          <span class="pop-head">
            <span class="pop-term">{{ entry()!.term }}</span>
            <button type="button" class="pop-x" (click)="open.set(false)" aria-label="Close">×</button>
          </span>
          <span class="pop-body">{{ entry()!.standard }}</span>
        </span>
      }
    </span>
  `,
  styles: [
    `
      .term-wrap {
        position: relative;
        display: inline;
      }
      .term {
        border: 0;
        background: none;
        padding: 0;
        font: inherit;
        color: inherit;
        cursor: help;
        border-bottom: 1px dashed var(--ink-4);
        transition: color 0.15s ease, border-color 0.15s ease;
      }
      .term:hover,
      .term.open {
        color: var(--clay);
        border-bottom-color: var(--clay);
      }
      .pop {
        position: absolute;
        z-index: 40;
        left: 0;
        top: calc(100% + 8px);
        width: 290px;
        display: block;
        background: var(--ocean-deep);
        color: #f2f8fa;
        border-radius: var(--r);
        padding: 13px 15px;
        box-shadow: var(--shadow-lg);
        font-size: 13.5px;
        line-height: 1.55;
        font-family: var(--font-sans);
        font-weight: 400;
      }
      .pop-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin-bottom: 5px;
      }
      .pop-term {
        font-weight: 650;
        font-size: 12px;
        letter-spacing: 0.06em;
        text-transform: uppercase;
        color: #ffd9a8;
      }
      .pop-x {
        border: 0;
        background: none;
        color: #9dbecd;
        font-size: 17px;
        line-height: 1;
        cursor: pointer;
        padding: 0 2px;
      }
      .pop-x:hover {
        color: #fff;
      }
      .pop-body {
        display: block;
      }
      @media (max-width: 600px) {
        .pop {
          width: 240px;
          left: auto;
          right: 0;
        }
      }
    `,
  ],
})
export class TermComponent {
  @Input({ required: true }) key!: string;
  readonly session = inject(SessionService);
  readonly open = signal(false);
  readonly entry = computed(() => GLOSSARY.find((g) => g.key === this.key));
}
