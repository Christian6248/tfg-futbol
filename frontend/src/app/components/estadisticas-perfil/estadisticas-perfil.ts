import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ClasificadoPerfil, EstadisticasPerfil } from '../../services/social';
import { fondoNota } from '../../utils/color-nota';

@Component({
  selector: 'app-estadisticas-perfil', standalone: true, imports: [CommonModule, RouterLink],
  templateUrl: './estadisticas-perfil.html', styleUrl: './estadisticas-perfil.css'
})
export class EstadisticasPerfilComponent {
  @Input() datos: EstadisticasPerfil | null = null;
  @Input() estado: 'cargando' | 'listo' | 'error' = 'cargando';
  @Output() reintentar = new EventEmitter<void>();
  readonly fondoNota = fondoNota;
  readonly categorias = [
    { clave: 'topPartidos', titulo: 'Partidos', ruta: '/app/votaciones' },
    { clave: 'topJugadores', titulo: 'Jugadores', ruta: '/app/jugador' },
    { clave: 'topClubes', titulo: 'Clubes', ruta: '/app/equipo' }
  ] as const;
  lista(clave: typeof this.categorias[number]['clave']): ClasificadoPerfil[] { return this.datos?.[clave] || []; }
}
