
import { Component, EventEmitter, Input, Output, ChangeDetectionStrategy } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ClasificadoPerfil, EstadisticasPerfil } from '../../services/social';
import { fondoNota, textoNota } from '../../utils/color-nota';

@Component({
  selector: 'app-estadisticas-perfil', standalone: true, imports: [RouterLink],
  templateUrl: './estadisticas-perfil.html', changeDetection: ChangeDetectionStrategy.Eager,
 styleUrl: './estadisticas-perfil.css'
})
export class EstadisticasPerfilComponent {
  @Input() datos: EstadisticasPerfil | null = null;
  @Input() estado: 'cargando' | 'listo' | 'error' = 'cargando';
  @Output() reintentar = new EventEmitter<void>();
  readonly fondoNota = fondoNota;
  readonly textoNota = textoNota;
  readonly categorias = [
    { clave: 'topPartidos', titulo: 'Partidos', ruta: '/app/votaciones' },
    { clave: 'topJugadores', titulo: 'Jugadores', ruta: '/app/jugador' },
    { clave: 'topClubes', titulo: 'Clubes', ruta: '/app/equipo' }
  ] as const;
  lista(clave: typeof this.categorias[number]['clave']): ClasificadoPerfil[] { return this.datos?.[clave] || []; }
}
