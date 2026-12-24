import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';
import { AmbitoCompeticion } from '../../services/competiciones';

export interface HistorialCompeticion extends AmbitoCompeticion {
  clave: string;
  etiqueta: string;
}

@Component({
  selector: 'app-selector-historial',
  standalone: true,
  imports: [CommonModule],
  template: `
    <label *ngIf="ambitos.length" class="historial">
      <span>Competición y temporada</span>
      <select [value]="seleccion?.clave || ''" (change)="cambiar($any($event.target).value)">
        <option *ngFor="let a of ambitos" [value]="a.clave">{{ a.etiqueta }}</option>
      </select>
    </label>
  `,
  styles: [`
    .historial { display: grid; gap: 5px; margin: 12px 0 18px; color: var(--fv-text-muted); font-size: .85rem; }
    select { width: 100%; max-width: 380px; padding: 10px 12px; border-radius: 12px;
      border: 1px solid var(--fv-panel-line); background: var(--fv-panel-bg); color: var(--fv-text-main);
      font: inherit; font-size: 1rem; color-scheme: inherit; }
    select:focus-visible { outline: 2px solid #3888d5; outline-offset: 2px; }
  `]
})
export class SelectorHistorial {
  @Input() ambitos: HistorialCompeticion[] = [];
  @Input() seleccion?: HistorialCompeticion | null;
  @Output() seleccionChange = new EventEmitter<AmbitoCompeticion>();
  cambiar(clave: string): void {
    const elegido = this.ambitos.find(a => a.clave === clave);
    if (elegido) this.seleccionChange.emit(elegido);
  }
}
