import { fondoNota, textoNota } from '../../utils/color-nota';
import { Component, ChangeDetectionStrategy } from '@angular/core';

import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Estadisticas } from '../../services/estadisticas';
import { RankingsService } from '../../services/rankings';
import { CustomSelect, OpcionSelect } from '../custom-select/custom-select';
import { Analitica } from '../analitica/analitica';
import { SelectorCompeticion } from '../selector-competicion/selector-competicion';
import { AmbitoCompeticion } from '../../services/competiciones';
import { Observable, Subject, takeUntil } from 'rxjs';
import { etiquetaRonda } from '../../utils/rondas';

type PestanaRanking = 'once-ideal' | 'goleadores' | 'asistencias' | 'tarjetas' | 'jugadores' | 'arbitros' | 'partidos' | 'equipos';

@Component({
  selector: 'app-ranking',
  standalone: true,
  imports: [FormsModule, RouterLink, CustomSelect, Analitica, SelectorCompeticion],
  templateUrl: './ranking.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './ranking.css',
})
export class Ranking {
  readonly etiquetaRonda = etiquetaRonda;
  listadoOnceIdeal: any[] = [];
  jornadaSeleccionadaOnce: number = 1;
  jornadasDisponiblesOnce: number[] = [];
  rondaSeleccionadaOnce = '';
  opcionesRondasOnce: OpcionSelect[] = [];
  ambito?: AmbitoCompeticion;
  private readonly cancelarAmbito = new Subject<void>();
  mvpOnceIdeal: any = null;
  cargandoOnceIdeal: boolean = false;

  listadoGoleadores: any[] = [];
  listadoTarjetas: any[] = [];
  listadoAsistencias: any[] = [];

  listadoMejoresJugadores: any[] = [];
  listadoMejoresArbitros: any[] = [];
  listadoMejoresPartidos: any[] = [];
  listadoMejoresEquipos: any[] = [];

  pestanaActiva: PestanaRanking = 'once-ideal';
  mensajeError: string = '';
  filtrosJugadoresAbiertos = false;

  posicionSeleccionada: string = '';
  equipoSeleccionado: string = '';

  opcionesPosicionesRanking: OpcionSelect[] = [
    { valor: '', etiqueta: 'Todas las posiciones' },
    { valor: 'Goalkeeper', etiqueta: 'Portero' },
    { valor: 'Defender', etiqueta: 'Defensa' },
    { valor: 'Midfielder', etiqueta: 'Centrocampista' },
    { valor: 'Attacker', etiqueta: 'Delantero' }
  ];

  opcionesEquipos: string[] = [];

  get opcionesJornadasOnce(): OpcionSelect[] {
    return this.jornadasDisponiblesOnce.map(j => ({ valor: j, etiqueta: `Jornada ${j}` }));
  }

  get opcionesEquiposRanking(): OpcionSelect[] {
    return [
      { valor: '', etiqueta: 'Todos los equipos' },
      ...this.opcionesEquipos.map(eq => ({ valor: eq, etiqueta: eq }))
    ];
  }

  opcionesCategorias = [
    { id: 'once-ideal', label: '11 Ideal', icon: 'fa-solid fa-shirt' },
    { id: 'goleadores', label: 'Goleadores', icon: 'fa-solid fa-futbol' },
    { id: 'asistencias', label: 'Asistentes', icon: 'fa-solid fa-shoe-prints' },
    { id: 'tarjetas', label: 'Tarjetas', icon: 'fa-solid fa-square' },
    { id: 'jugadores', label: 'Top Jugadores', icon: 'fa-solid fa-users' },
    { id: 'equipos', label: 'Top Equipos', icon: 'fa-solid fa-shield-halved' },
    { id: 'arbitros', label: 'Top Árbitros', icon: 'fa-solid fa-scale-balanced' },
    { id: 'partidos', label: 'Top Partidos', icon: 'fa-solid fa-trophy' }
  ];

  get resumenFiltrosJugadores(): string {
    const posicion = this.opcionesPosicionesRanking.find(o => o.valor === this.posicionSeleccionada)?.etiqueta;
    return [posicion, this.equipoSeleccionado || 'Todos los equipos'].filter(Boolean).join(' · ');
  }

  readonly opcionesCategoriasMovil: OpcionSelect[] = this.opcionesCategorias.map(c => ({ valor: c.id, etiqueta: c.label }));

  constructor(
    private estadisticasService: Estadisticas,
    private rankingsService: RankingsService,
    private router: Router
  ) {}

  irAJugador(idJugador: number): void {
    if (idJugador) {
      this.router.navigate(['/app/jugador', idJugador]);
    }
  }

  irAEquipo(idEquipo: number): void {
    if (idEquipo) {
      this.router.navigate(['/app/equipo', idEquipo]);
    }
  }

  irAPartido(idPartido: number): void {
    if (idPartido) {
      this.router.navigate(['/app/votaciones', idPartido]);
    }
  }

  cambiarAmbito(ambito: AmbitoCompeticion): void {
    this.cancelarAmbito.next();
    this.ambito = ambito;
    this.listadoOnceIdeal = [];
    this.listadoGoleadores = [];
    this.listadoTarjetas = [];
    this.listadoAsistencias = [];
    this.listadoMejoresJugadores = [];
    this.listadoMejoresArbitros = [];
    this.listadoMejoresPartidos = [];
    this.listadoMejoresEquipos = [];
    this.opcionesRondasOnce = [];
    this.rondaSeleccionadaOnce = '';
    this.mvpOnceIdeal = null;
    this.cargandoOnceIdeal = false;
    this.equipoSeleccionado = '';
    this.opcionesEquipos = [];
    this.mensajeError = '';
    if (ambito.competicion == null || ambito.temporada != null) this.cargarDatosPestana(this.pestanaActiva);
  }

  ngOnDestroy(): void { this.cancelarAmbito.next(); this.cancelarAmbito.complete(); }

  private enAmbito<T>(fuente: Observable<T>): Observable<T> { return fuente.pipe(takeUntil(this.cancelarAmbito)); }

  get etiquetaRondaOnce(): string {
    return this.opcionesRondasOnce.find(o => o.valor === this.rondaSeleccionadaOnce)?.etiqueta || 'la ronda';
  }

  cargarOnceIdeal(ronda?: string): void {
    this.cargandoOnceIdeal = true;
    this.enAmbito(this.rankingsService.obtenerOnceIdeal(undefined, this.ambito, ronda)).subscribe({
      next: (res) => {
        this.cargandoOnceIdeal = false;
        if (res.exito) {
          this.listadoOnceIdeal = res.onceIdeal || [];
          this.jornadaSeleccionadaOnce = res.jornada || 1;
          this.jornadasDisponiblesOnce = res.jornadasDisponibles || [1];
          this.opcionesRondasOnce = res.rondasDisponibles || this.jornadasDisponiblesOnce.map(j => ({ valor: 'j:' + j, etiqueta: 'Jornada ' + j }));
          this.rondaSeleccionadaOnce = res.ronda || 'j:' + this.jornadaSeleccionadaOnce;
          this.mvpOnceIdeal = res.mvp || null;
        }
      },
      error: (err) => {
        this.cargandoOnceIdeal = false;
        this.manejarError(err);
      }
    });
  }

  cambiarJornadaOnce(): void {
    this.cargarOnceIdeal(this.rondaSeleccionadaOnce);
  }

  cargarGoleadores(): void {
    this.enAmbito(this.estadisticasService.obtenerRankingGoleadores(this.ambito)).subscribe({
      next: (res) => { if (res.exito) this.listadoGoleadores = res.datos || []; },
      error: (err) => this.manejarError(err)
    });
  }

  cargarTarjetas(): void {
    this.enAmbito(this.estadisticasService.obtenerRankingTarjetas(this.ambito)).subscribe({
      next: (res) => { if (res.exito) this.listadoTarjetas = res.datos || []; },
      error: (err) => this.manejarError(err)
    });
  }

  cargarAsistencias(): void {
    this.enAmbito(this.estadisticasService.obtenerRankingAsistencias(this.ambito)).subscribe({
      next: (res) => { if (res.exito) this.listadoAsistencias = res.datos || []; },
      error: (err) => this.manejarError(err)
    });
  }

  cargarArbitros(): void {
    this.enAmbito(this.rankingsService.obtenerMejoresArbitros(this.ambito)).subscribe({
      next: (res) => { if (res.exito) this.listadoMejoresArbitros = res.datos || []; },
      error: (err) => this.manejarError(err)
    });
  }

  cargarPartidos(): void {
    this.enAmbito(this.rankingsService.obtenerMejoresPartidos(this.ambito)).subscribe({
      next: (res) => { if (res.exito) this.listadoMejoresPartidos = res.datos || []; },
      error: (err) => this.manejarError(err)
    });
  }

  cargarEquipos(): void {
    this.enAmbito(this.rankingsService.obtenerMejoresEquipos(this.ambito)).subscribe({
      next: (res) => { if (res.exito) this.listadoMejoresEquipos = res.datos || []; },
      error: (err) => this.manejarError(err)
    });
  }

  filtrarJugadoresComunidad(): void {
    this.enAmbito(this.rankingsService.obtenerMejoresJugadores(this.posicionSeleccionada, this.equipoSeleccionado, this.ambito)).subscribe({
      next: (res) => {
        if (res.exito) {
          this.listadoMejoresJugadores = res.datos || [];
          if (res.equipos) {
            this.opcionesEquipos = res.equipos;
          }
        }
      },
      error: (err) => this.manejarError(err)
    });
  }

  limpiarFiltrosJugadores(): void {
    this.posicionSeleccionada = '';
    this.equipoSeleccionado = '';
    this.filtrarJugadoresComunidad();
  }

  cambiarPestana(pestana: string): void {
    this.pestanaActiva = pestana as PestanaRanking;
    this.filtrosJugadoresAbiertos = false;
    this.cargarDatosPestana(this.pestanaActiva);
  }

  cargarDatosPestana(pestana: PestanaRanking): void {
    if (!this.ambito || (this.ambito.competicion != null && this.ambito.temporada == null)) return;
    switch (pestana) {
      case 'once-ideal':
        if (this.listadoOnceIdeal.length === 0) this.cargarOnceIdeal();
        break;
      case 'goleadores':
        if (this.listadoGoleadores.length === 0) this.cargarGoleadores();
        break;
      case 'asistencias':
        if (this.listadoAsistencias.length === 0) this.cargarAsistencias();
        break;
      case 'tarjetas':
        if (this.listadoTarjetas.length === 0) this.cargarTarjetas();
        break;
      case 'jugadores':
        if (this.listadoMejoresJugadores.length === 0) this.filtrarJugadoresComunidad();
        break;
      case 'arbitros':
        if (this.listadoMejoresArbitros.length === 0) this.cargarArbitros();
        break;
      case 'partidos':
        if (this.listadoMejoresPartidos.length === 0) this.cargarPartidos();
        break;
      case 'equipos':
        if (this.listadoMejoresEquipos.length === 0) this.cargarEquipos();
        break;
    }
  }

  readonly textoNota = textoNota;
  notaEnCampo(nota: number): string { return String(Math.round(nota * 10) / 10); }
  obtenerColorNota(nota: number | null | undefined): string { return fondoNota(nota); }

  private manejarError(err: any): void {
    console.error('Error al cargar clasificaciones de la comunidad:', err);
    this.mensajeError = 'No se han podido sincronizar las tablas de rendimiento global.';
  }
}
