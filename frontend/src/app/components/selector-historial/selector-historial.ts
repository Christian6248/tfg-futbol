
import { Component, EventEmitter, Input, Output, ChangeDetectionStrategy } from '@angular/core';
import { AmbitoCompeticion } from '../../services/competiciones';
import { formatearTemporada } from '../../utils/temporada';

export interface HistorialCompeticion extends AmbitoCompeticion {
  clave: string;
  etiqueta: string;
}

@Component({
  selector: 'app-selector-historial',
  standalone: true,
  imports: [],
  template: `
    @if (ambitos.length) {
      <div class="historial" role="group" aria-label="Filtrar historial">
      <label>
        <span>Competición</span>
        <select [value]="claveCompeticion" (change)="cambiarCompeticion($any($event.target).value)">
          @for (a of competiciones; track clave(a)) {
            <option [value]="clave(a)">{{ nombreCompeticion(a) }}</option>
          }
        </select>
      </label>
      <label>
        <span>Temporada</span>
        <select [value]="seleccion?.clave || ''" (change)="cambiar($any($event.target).value)">
          @for (a of temporadas; track a.clave) {
            <option [value]="a.clave">{{ formatearTemporada(a.temporada) }}</option>
          }
        </select>
      </label>
      </div>
    }
    `,
  changeDetection: ChangeDetectionStrategy.Eager,
  styles: [`
    .historial { display:grid; grid-template-columns:minmax(0, 1.6fr) minmax(0, 1fr); gap:12px; margin:12px 0 18px; color:var(--fv-text-muted); font-size:.85rem; }
    label { display:grid; gap:5px; min-width:0; }
    select { width: 100%; max-width: 380px; padding: 10px 12px; border-radius: 12px;
      border: 1px solid var(--fv-panel-line); background: var(--fv-panel-bg); color: var(--fv-text-main);
      font: inherit; font-size: 1rem; color-scheme: inherit; }
    select:focus-visible { outline: 2px solid #3888d5; outline-offset: 2px; }
  `]
})
export class SelectorHistorial {
  readonly formatearTemporada = formatearTemporada;
  @Input() ambitos: HistorialCompeticion[] = [];
  @Input() seleccion?: HistorialCompeticion | null;
  @Output() seleccionChange = new EventEmitter<AmbitoCompeticion>();
  clave(a: HistorialCompeticion): string { return a.competicion == null ? 'legado' : String(a.competicion); }
  get claveCompeticion(): string { return this.seleccion ? this.clave(this.seleccion) : ''; }
  get competiciones(): HistorialCompeticion[] {
    return this.ambitos.filter((a, i, todos) => todos.findIndex(b => this.clave(b) === this.clave(a)) === i);
  }
  get temporadas(): HistorialCompeticion[] {
    return this.ambitos.filter(a => this.clave(a) === this.claveCompeticion)
      .sort((a, b) => (b.temporada ?? 0) - (a.temporada ?? 0));
  }
  nombreCompeticion(a: HistorialCompeticion): string {
    return a.competicion == null ? 'Sin competición asignada' : a.etiqueta.replace(/\s*·\s*Temporada\s+\d+(?:\/\d+)?\s*$/i, '');
  }
  cambiarCompeticion(clave: string): void {
    const elegido = this.ambitos.filter(a => this.clave(a) === clave)
      .sort((a, b) => (b.temporada ?? 0) - (a.temporada ?? 0))[0];
    if (elegido) this.seleccionChange.emit(elegido);
  }
  cambiar(clave: string): void {
    const elegido = this.ambitos.find(a => a.clave === clave);
    if (elegido) this.seleccionChange.emit(elegido);
  }
}
