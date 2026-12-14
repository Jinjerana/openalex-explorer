import { afterNextRender, ChangeDetectionStrategy, Component, ElementRef, input, output, viewChild } from '@angular/core';
import { Paper } from '../../../core/models/openalex.models';

/**
 * Modal window with the details of one paper. It opens as soon as it is rendered.
 * The native `<dialog>` handles Esc, keeps focus inside and returns it to the card on close.
 */
@Component({
  selector: 'app-paper-details',
  templateUrl: './paper-details.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PaperDetails {
  readonly paper = input.required<Paper>();
  /** Emits after the window closes, whatever closed it. */
  readonly closed = output<void>();

  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private pressedOnBackdrop = false;
  private releasedOnBackdrop = false;

  constructor() {
    afterNextRender(() => this.dialog().nativeElement.showModal());
  }

  protected close(): void {
    this.dialog().nativeElement.close();
  }

  protected onMouseDown(event: MouseEvent): void {
    this.pressedOnBackdrop = this.isBackdrop(event);
  }

  protected onMouseUp(event: MouseEvent): void {
    this.releasedOnBackdrop = this.isBackdrop(event);
  }

  /**
   * Closes only if the mouse was pressed and released on the backdrop. The click target alone is not
   * enough: when a text selection starts or ends outside, the click also goes to the dialog.
   */
  protected onClick(): void {
    if (this.pressedOnBackdrop && this.releasedOnBackdrop) {
      this.close();
    }
    this.pressedOnBackdrop = this.releasedOnBackdrop = false;
  }

  /** The content fills the dialog, so only backdrop events have the dialog itself as the target. */
  private isBackdrop(event: MouseEvent): boolean {
    return event.target === this.dialog().nativeElement;
  }
}
