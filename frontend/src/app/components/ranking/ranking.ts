import { fondoNota, textoNota } from '../../utils/color-nota';
import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Estadisticas } from '../../services/estadisticas';
import { RankingsService } from '../../services/rankings';
import { CustomSelect, OpcionSelect } from '../custom-select/custom-select';
import { Analitica } from '../analitica/analitica';

type PestanaRanking = 'once-ideal' | 'goleadores' | 'asistencias' | 'tarjetas' | 'jugadores' | 'arbitros' | 'partidos' | 'equipos';

@Component({
  selector: 'app-ranking',
  standalone: true,
  imports: [CommonModule, FormsModule, CustomSelect, Analitica],
  templateUrl: './ranking.html',
  styleUrl: './ranking.css',
})
export class Ranking implements OnInit {
  listadoOnceIdeal: any[] = [];
  jornadaSeleccionadaOnce: number = 1;
  jornadasDisponiblesOnce: number[] = [];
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
  dropdownAbierto: boolean = false;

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

  ngOnInit(): void {
    this.cargarDatosPestana(this.pestanaActiva);
  }

  cargarOnceIdeal(jornada?: number): void {
    this.cargandoOnceIdeal = true;
    this.rankingsService.obtenerOnceIdeal(jornada).subscribe({
      next: (res) => {
        this.cargandoOnceIdeal = false;
        if (res.exito) {
          this.listadoOnceIdeal = res.onceIdeal || [];
          this.jornadaSeleccionadaOnce = res.jornada || 1;
          this.jornadasDisponiblesOnce = res.jornadasDisponibles || [1];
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
    this.cargarOnceIdeal(this.jornadaSeleccionadaOnce);
  }

  cargarGoleadores(): void {
    this.estadisticasService.obtenerRankingGoleadores().subscribe({
      next: (res) => { if (res.exito) this.listadoGoleadores = res.datos || []; },
      error: (err) => this.manejarError(err)
    });
  }

  cargarTarjetas(): void {
    this.estadisticasService.obtenerRankingTarjetas().subscribe({
      next: (res) => { if (res.exito) this.listadoTarjetas = res.datos || []; },
      error: (err) => this.manejarError(err)
    });
  }

  cargarAsistencias(): void {
    this.estadisticasService.obtenerRankingAsistencias().subscribe({
      next: (res) => { if (res.exito) this.listadoAsistencias = res.datos || []; },
      error: (err) => this.manejarError(err)
    });
  }

  cargarArbitros(): void {
    this.rankingsService.obtenerMejoresArbitros().subscribe({
      next: (res) => { if (res.exito) this.listadoMejoresArbitros = res.datos || []; },
      error: (err) => this.manejarError(err)
    });
  }

  cargarPartidos(): void {
    this.rankingsService.obtenerMejoresPartidos().subscribe({
      next: (res) => { if (res.exito) this.listadoMejoresPartidos = res.datos || []; },
      error: (err) => this.manejarError(err)
    });
  }

  cargarEquipos(): void {
    this.rankingsService.obtenerMejoresEquipos().subscribe({
      next: (res) => { if (res.exito) this.listadoMejoresEquipos = res.datos || []; },
      error: (err) => this.manejarError(err)
    });
  }

  filtrarJugadoresComunidad(): void {
    this.rankingsService.obtenerMejoresJugadores(this.posicionSeleccionada, this.equipoSeleccionado).subscribe({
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
    this.dropdownAbierto = false;
    this.cargarDatosPestana(this.pestanaActiva);
  }

  cargarDatosPestana(pestana: PestanaRanking): void {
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

  toggleDropdown(): void {
    this.dropdownAbierto = !this.dropdownAbierto;
  }

  seleccionarCategoria(idCategoria: string): void {
    this.cambiarPestana(idCategoria);
  }

  obtenerLabelActivo(): string {
    const categoria = this.opcionesCategorias.find(o => o.id === this.pestanaActiva);
    return categoria ? categoria.label : 'Seleccionar categoría';
  }

  readonly textoNota = textoNota;
  obtenerColorNota(nota: number | null | undefined): string { return fondoNota(nota); }

  private manejarError(err: any): void {
    console.error('Error al cargar clasificaciones de la comunidad:', err);
    this.mensajeError = 'No se han podido sincronizar las tablas de rendimiento global.';
  }
}
