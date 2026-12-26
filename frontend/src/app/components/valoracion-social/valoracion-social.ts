import { Component, OnInit, isDevMode, ChangeDetectionStrategy } from '@angular/core';

import { ActivatedRoute, RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth';
import { DetalleValoracion, JugadorValoracion, SocialService } from '../../services/social';
import { entradaEjemplo } from '../../demo/social-demo';
import { plantillaSocialDemo } from '../../demo/demo.interceptor';
import { colorNota, fondoNota, textoNota, superficieNota } from '../../utils/color-nota';
import { EventosJugador } from '../eventos-jugador/eventos-jugador';
import { EstadoPartidoComponent } from '../estado-partido/estado-partido';
import { timeout } from 'rxjs';
import { etiquetaRonda } from '../../utils/rondas';
import { TarjetaPartido } from '../tarjeta-partido/tarjeta-partido';
import { PartidoSocialPipe } from '../../utils/partido-social';

type JugadorCampo = JugadorValoracion & { x: number; y: number };

@Component({
  selector: 'app-valoracion-social',
  standalone: true,
  imports: [RouterLink, EventosJugador, TarjetaPartido, PartidoSocialPipe],
  templateUrl: './valoracion-social.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './valoracion-social.css'
})
export class ValoracionSocial implements OnInit {
  readonly etiquetaRonda = etiquetaRonda;
  readonly colorNota = colorNota;
  readonly fondoNota = fondoNota;
  readonly superficieNota = superficieNota;
  readonly textoNota = textoNota;
  detalle: DetalleValoracion | null = null;
  ejemplo = false;
  cargando = false;
  error = '';
  equipo = 0;
  titulares: JugadorCampo[] = [];
  suplentes: JugadorValoracion[] = [];
  get mejorJugador(): JugadorValoracion | undefined {
    return this.detalle?.jugadores.filter(j => j.nota != null)
      .sort((a, b) => b.nota! - a.nota! || a.nombre.localeCompare(b.nombre, 'es'))[0];
  }
  get notaPrincipal(): number | null {
    return this.detalle?.nota_partido ?? this.mejorJugador?.nota ?? this.detalle?.nota_arbitro ?? null;
  }
  get mostrarCampo(): boolean {
    return !!this.detalle?.jugadores.length;
  }
  parametrosPuntuacion(tipo: 'partido' | 'arbitro' | 'jugador', id?: number): Record<string, string | number> {
    return { ...(this.ejemplo ? { ejemplo: 1 } : {}), puntuar: tipo, ...(id == null ? {} : { participacion: id }) };
  }
  get nombreMvp(): string {
    return this.detalle?.jugadores.find(j => j.id_participacion === this.detalle?.id_participacion_mvp)?.nombre || '';
  }

  constructor(private route: ActivatedRoute, private social: SocialService, private auth: AuthService) {}

  ngOnInit(): void {
    this.route.paramMap.subscribe(params => {
      const id = params.get('id') || '';
      this.ejemplo = this.route.snapshot.queryParamMap.get('ejemplo') === '1' && (isDevMode() || this.auth.esDemo());
      this.detalle = null; this.error = '';
      if (this.ejemplo) {
        const entrada = entradaEjemplo(id);
        const plantilla = entrada && plantillaSocialDemo(entrada.id_partido);
        if (!entrada || !plantilla) { this.error = 'Valoración de ejemplo no disponible.'; return; }
        this.detalle = {
          ...entrada, ...plantilla,
          id_participacion_mvp: entrada.mvp?.id_participacion ?? null,
          jugadores: plantilla.jugadores.map(j => ({ ...j,
            nota: entrada.jugadores.find(v => v.nombre === j.nombre)?.nota ?? null }))
        };
        this.cambiarEquipo(this.detalle.nota_partido == null && this.mejorJugador ? this.mejorJugador.id_equipo : this.detalle.id_equipo_local);
        return;
      }
      this.cargando = true;
      this.social.detalle(id).pipe(timeout(5000)).subscribe({
        next: res => {
          this.detalle = res.datos; this.cargando = false;
          this.cambiarEquipo(res.datos.nota_partido == null && this.mejorJugador ? this.mejorJugador.id_equipo : res.datos.id_equipo_local);
        },
        error: () => { this.cargando = false; this.error = 'Esta valoración no está disponible.'; }
      });
    });
  }

  cambiarEquipo(id: number): void {
    this.equipo = id;
    const jugadores = this.detalle?.jugadores.filter(j => j.id_equipo === id) || [];
    this.suplentes = jugadores.filter(j => !j.titular);
    const titulares = jugadores.filter(j => j.titular);
    const linea = (j: JugadorValoracion): number => {
      const pos = (j.posicion || '').toLowerCase();
      if (/goalkeeper|portero|guardameta|^g$|^por$/.test(pos)) return 0;
      if (/defend|defensa|^d$|^df$|^ld$|^li$|^dfc$/.test(pos)) return 1;
      if (/midfield|medio|centro|^m$|^mc$|^mcd$|^mco$/.test(pos)) return 2;
      return 3;
    };
    const filaGrid = (j: JugadorValoracion): number => {
      const fila = Number((j.grid || '').split(':')[0]);
      return fila >= 1 && fila <= 5 ? fila : 0;
    };
    const ultimaFila = Math.max(4, ...titulares.map(filaGrid));
    this.titulares = titulares.map(j => {
      const grid = (j.grid || '').split(':').map(Number);
      if (grid.length === 2 && grid[0] >= 1 && grid[0] <= 5 && grid[1] >= 1 && grid[1] <= 5) {
        const fila = titulares.filter(p => filaGrid(p) === grid[0])
          .sort((a, b) => Number(a.grid?.split(':')[1]) - Number(b.grid?.split(':')[1]));
        const indice = fila.indexOf(j);
        const x = fila.length === 1 ? 50 : 14 + 72 * indice / (fila.length - 1);
        const y = grid[0] === 1 ? 89 : grid[0] === 2 ? 69 : 50 - 28 * (grid[0] - 3) / (ultimaFila - 3);
        return { ...j, x, y };
      }
      const grupo = titulares.filter(p => linea(p) === linea(j));
      const indice = grupo.indexOf(j);
      return { ...j, x: grupo.length === 1 ? 50 : 14 + 72 * indice / Math.max(1, grupo.length - 1),
        y: [89, 69, 50, 22][linea(j)] };
    });
  }
}
