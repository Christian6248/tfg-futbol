import { ChangeDetectionStrategy, Component, Input } from '@angular/core';

@Component({
  selector: 'app-estado-carga',
  standalone: true,
  templateUrl: './estado-carga.html',
  styleUrl: './estado-carga.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class EstadoCarga {
  @Input() tipo: 'partidos' | 'actividad' | 'filas' | 'panel' = 'filas';
  @Input() cantidad = 3;
  @Input() mensaje = 'Cargando…';

  get elementos(): number[] {
    const cantidad = Number.isFinite(this.cantidad) ? Math.min(6, Math.max(1, Math.floor(this.cantidad))) : 3;
    return Array.from({ length: cantidad }, (_, i) => i);
  }
}
