import { Component, computed, inject, ChangeDetectionStrategy } from '@angular/core';

import { NavigationEnd, Router, RouterModule } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { filter, map } from 'rxjs';
import { LANDING_URL } from '../../enlaces-publicos';

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [RouterModule],
  templateUrl: './navbar.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './navbar.css',
})
export class Navbar {
  readonly urlWeb = LANDING_URL;
  private readonly router = inject(Router);
  private readonly rutaActual = toSignal(this.router.events.pipe(
    filter((evento): evento is NavigationEnd => evento instanceof NavigationEnd),
    map(evento => evento.urlAfterRedirects)
  ), { initialValue: this.router.url });

  readonly items = [
    { label: 'Partidos', url: '/app/partidos', icon: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM12 8l4 3-1.5 4h-5L8 11l4-3Zm0 0V3m4 8 4.5-2m-6 6 3 4m-8-4-3 4M8 11 3.5 9' },
    { label: 'Buscar', url: '/app/buscar', icon: 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13Zm5 11 5 5' },
    { label: 'Rankings', url: '/app/ranking', icon: 'M4 20h16M6 17v-6h3v6m2 0V5h3v12m2 0V8h3v9' },
    { label: 'Feed', url: '/app/feed', icon: 'M5 5h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Zm2 5h10M7 14h7' },
    { label: 'Perfil', url: '/app/perfil', icon: 'M12 4a4 4 0 0 0 0 8 4 4 0 0 0 0-8ZM4 21c0-4 3-7 8-7s8 3 8 7' }
  ];

  readonly indiceActivo = computed(() => this.items.findIndex(item => this.isActivo(item.url)));

  esRutaExacta(ruta: string): boolean { return this.rutaActual().split(/[?#]/)[0] === ruta; }

  isActivo(ruta: string): boolean {
    const actual = this.rutaActual().split(/[?#]/)[0];
    return actual === ruta ||
      (ruta === '/app/buscar' && (actual.startsWith('/app/equipo/') || actual.startsWith('/app/jugador/') || actual.startsWith('/app/competicion/') || actual === '/app/competiciones')) ||
      (ruta === '/app/feed' && actual.startsWith('/app/persona/')) ||
      (ruta === '/app/partidos' && actual.startsWith('/app/votaciones/')) ||
      (ruta === '/app/feed' && actual.startsWith('/app/feed/'));
  }
}
