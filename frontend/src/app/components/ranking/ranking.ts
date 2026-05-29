import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Estadisticas } from '../../services/estadisticas';
import { RankingsService } from '../../services/rankings';

// Tipado estricto para las pestañas admitidas
type PestanaRanking = 'goleadores' | 'asistencias' | 'tarjetas' | 'jugadores' | 'arbitros' | 'partidos' | 'equipos';

@Component({
  selector: 'app-ranking',
  standalone: true,
  imports: [CommonModule, FormsModule], 
  templateUrl: './ranking.html',
  styleUrl: './ranking.css',
})
export class Ranking implements OnInit {
  // Listados tradicionales de la API externa
  listadoGoleadores: any[] = [];
  listadoTarjetas: any[] = [];
  listadoAsistencias: any[] = [];

  // Listados del Top 20 calculados por la Comunidad en Node
  listadoMejoresJugadores: any[] = [];
  listadoMejoresArbitros: any[] = [];
  listadoMejoresPartidos: any[] = [];
  listadoMejoresEquipos: any[] = [];

  pestanaActiva: PestanaRanking = 'goleadores';
  mensajeError: string = '';

  // Variables de control para filtros del Top Jugadores
  posicionSeleccionada: string = '';
  equipoSeleccionado: string = '';

  // Arrays estáticos para rellenar los selectores de filtrado
  opcionesPosiciones: string[] = ['Goalkeeper', 'Defender', 'Midfielder', 'Attacker'];
  opcionesEquipos: string[] = ['Osasuna', 'Real Madrid', 'Barcelona', 'Atlético Madrid', 'Valencia', 'Sevilla', 'Athletic Club', 'Real Sociedad'];

  constructor(
    private estadisticasService: Estadisticas,
    private rankingsService: RankingsService
  ) {}

  ngOnInit(): void {
    // Cargamos los rankings tradicionales de inicio
    this.cargarEstadisticasTradicionales();
    // Cargamos las estadísticas comunitarias base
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

  // Descarga masiva inicial de los Top 20 de Supabase
  cargarRankingsComunidad(): void {
    this.filtrarJugadoresComunidad(); // Carga jugadores aplicando filtros vigentes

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

  // Ejecuta la petición al servidor inyectando los parámetros query string de los filtros
  filtrarJugadoresComunidad(): void {
    this.rankingsService.obtenerMejoresJugadores(this.posicionSeleccionada, this.equipoSeleccionado).subscribe({
      next: (res) => {
        if (res.exito) this.listadoMejoresJugadores = res.datos;
      },
      error: (err) => this.manejarError(err)
    });
  }

  // Limpia los filtros selectores y recompone la lista completa
  limpiarFiltrosJugadores(): void {
    this.posicionSeleccionada = '';
    this.equipoSeleccionado = '';
    this.filtrarJugadoresComunidad();
  }

  cambiarPestana(pestana: PestanaRanking): void {
    this.pestanaActiva = pestana;
  }

  // Retorna el color del óvalo según el rendimiento exacto (Igual que en votaciones)
  obtenerColorNota(nota: number): string {
    if (!nota || nota === 0) return '#cbd5e0';
    if (nota >= 7.5) return '#2e7d32'; // Verde Oscuro
    if (nota >= 6.0) return '#4caf50'; // Verde Claro
    if (nota >= 5.0) return '#ff9800'; // Naranja
    return '#e53935'; // Rojo
  }

  private manejarError(err: any): void {
    console.error('Error al cargar clasificaciones de la comunidad:', err);
    this.mensajeError = 'No se han podido sincronizar las tablas de rendimiento global.';
  }
}