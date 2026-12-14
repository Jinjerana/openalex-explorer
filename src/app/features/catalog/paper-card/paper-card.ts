import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { Paper } from '../../../core/models/openalex.models';

@Component({
  selector: 'app-paper-card',
  imports: [DecimalPipe],
  templateUrl: './paper-card.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block h-full' },
})
export class PaperCard {
  readonly paper = input.required<Paper>();
  /** Emits when the user clicks the card. */
  readonly open = output<void>();
}
