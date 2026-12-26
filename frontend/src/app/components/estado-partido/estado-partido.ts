import { Component, Input, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';

export type EstadoPartido = 'pendiente' | 'en-juego' | 'finalizado' | 'incidencia' | 'desconocido';

export const etiquetasEstado: Record<EstadoPartido, string> = {
  pendiente: 'Por jugar', 'en-juego': 'En juego', finalizado: 'Finalizado',
  incidencia: 'Incidencia', desconocido: 'Estado desconocido'
};

export function estadoPartido(valor: number | string | null | undefined): EstadoPartido {
  if (valor == null || valor === '') return 'desconocido';
  switch (String(valor)) {
    case '0': return 'pendiente';
    case '1': return 'en-juego';
    case '2': return 'finalizado';
    case '3': return 'incidencia';
    default: return 'desconocido';
  }
}

@Component({
  selector: 'app-estado-partido',
  standalone: true,
  template: `@if (valor != null && valor !== '') {
  <span class="estado" [ngClass]="estado">
    <span class="punto" aria-hidden="true"></span>{{ etiquetas[estado] }}
  </span>
}`,
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './estado-partido.css'
})
export class EstadoPartidoComponent {
  @Input() valor: number | string | null | undefined;
  get estado(): EstadoPartido { return estadoPartido(this.valor); }
  readonly etiquetas = etiquetasEstado;
}
