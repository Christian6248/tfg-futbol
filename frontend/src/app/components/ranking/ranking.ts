import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Estadisticas } from '../../services/estadisticas';
import { RankingsService } from '../../services/rankings';

type PestanaRanking = 'goleadores' | 'asistencias' | 'tarjetas' | 'jugadores' | 'arbitros' | 'partidos' | 'equipos';

@Component({
  selector: 'app-ranking',
  standalone: true,
  imports: [CommonModule, FormsModule], 
  templateUrl: './ranking.html',
  styleUrl: './ranking.css',
})
export class Ranking implements OnInit {
  listadoGoleadores: any[] = [];
  listadoTarjetas: any[] = [];
  listadoAsistencias: any[] = [];

  listadoMejoresJugadores: any[] = [];
  listadoMejoresArbitros: any[] = [];
  listadoMejoresPartidos: any[] = [];
  listadoMejoresEquipos: any[] = [];

  pestanaActiva: PestanaRanking = 'goleadores';
  mensajeError: string = '';
  dropdownAbierto: boolean = false;

  posicionSeleccionada: string = '';
  equipoSeleccionado: string = '';

  opcionesPosiciones: string[] = ['Goalkeeper', 'Defender', 'Midfielder', 'Attacker'];
  opcionesEquipos: string[] = [];

  opcionesCategorias = [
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
      this.router.navigate(['/jugador', idJugador]);
    }
  }

  irAEquipo(idEquipo: number): void {
    if (idEquipo) {
      this.router.navigate(['/equipo', idEquipo]);
    }
  }

  irAPartido(idPartido: number): void {
    if (idPartido) {
      this.router.navigate(['/votaciones', idPartido]);
    }
  }

  ngOnInit(): void {
    this.cargarEstadisticasTradicionales();
    this.cargarRankingsComunidad();
  }

  cargarEstadisticasTradicionales(): void {
    this.estadisticasService.obtenerRankingGoleadores().subscribe({
      next: (res) => { if (res.exito) this.listadoGoleadores = res.datos; },
      error: (err) => this.manejarError(err)
    });

    this.estadisticasService.obtenerRankingTarjetas().subscribe({
      next: (res) => { if (res.exito) this.listadoTarjetas = res.datos; },
      error: (err) => this.manejarError(err)
    });

    this.estadisticasService.obtenerRankingAsistencias().subscribe({
      next: (res) => { if (res.exito) this.listadoAsistencias = res.datos; },
      error: (err) => this.manejarError(err)
    });
  }

  cargarRankingsComunidad(): void {
    this.filtrarJugadoresComunidad(); 

    this.rankingsService.obtenerMejoresArbitros().subscribe({
      next: (res) => { if (res.exito) this.listadoMejoresArbitros = res.datos; },
      error: (err) => this.manejarError(err)
    });

    this.rankingsService.obtenerMejoresPartidos().subscribe({
      next: (res) => { if (res.exito) this.listadoMejoresPartidos = res.datos; },
      error: (err) => this.manejarError(err)
    });

    this.rankingsService.obtenerMejoresEquipos().subscribe({
      next: (res) => { if (res.exito) this.listadoMejoresEquipos = res.datos; },
      error: (err) => this.manejarError(err)
    });
  }

  filtrarJugadoresComunidad(): void {
    this.rankingsService.obtenerMejoresJugadores(this.posicionSeleccionada, this.equipoSeleccionado).subscribe({
      next: (res) => {
        if (res.exito) {
          this.listadoMejoresJugadores = res.datos;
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

  obtenerColorNota(nota: number): string {
    if (!nota || nota === 0) return '#cbd5e0';
    if (nota >= 7.5) return '#2e7d32'; 
    if (nota >= 6.0) return '#4caf50'; 
    if (nota >= 5.0) return '#ff9800'; 
    return '#e53935'; 
  }

  private manejarError(err: any): void {
    console.error('Error al cargar clasificaciones de la comunidad:', err);
    this.mensajeError = 'No se han podido sincronizar las tablas de rendimiento global.';
  }
}