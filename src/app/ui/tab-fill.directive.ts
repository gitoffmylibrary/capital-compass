import { Directive, HostListener, input, output } from '@angular/core';

/**
 * Accept the placeholder as real input by pressing Tab.
 *
 * The placeholder on these fields is a worked example, not filler. Letting Tab
 * commit it means a demo can be walked end to end without typing a paragraph of
 * setup, while a real user just ignores it and types over the top.
 *
 * Tab only fills when the field is empty, so it never eats a genuine tab-out.
 */
@Directive({
  selector: '[appTabFill]',
  standalone: true,
})
export class TabFillDirective {
  readonly appTabFill = input<string>('');
  readonly tabFilled = output<string>();

  @HostListener('keydown', ['$event'])
  onKeydown(event: KeyboardEvent) {
    if (event.key !== 'Tab' || event.shiftKey || event.metaKey || event.ctrlKey) return;

    const el = event.target as HTMLInputElement | HTMLTextAreaElement;
    const suggestion = this.appTabFill();
    if (!suggestion || el.value.trim().length > 0) return;

    event.preventDefault();
    el.value = suggestion;
    // ngModel listens on 'input', so this keeps the bound model in step.
    el.dispatchEvent(new Event('input', { bubbles: true }));
    this.tabFilled.emit(suggestion);
  }
}
