import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Estadisticas } from '../../services/estadisticas';

@Component({
  selector: 'app-ranking',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './ranking.html',
  styleUrl: './ranking.css',
})
export class Ranking {
  listadoGoleadores: any[] = [];
  listadoTarjetas: any[] = [];
  pestanaActiva: 'goleadores' | 'tarjetas' = 'goleadores'; // Pestaña por defecto
  mensajeError: string = '';

  constructor(private estadisticasService: Estadisticas) {}

  ngOnInit() {
    this.cargarEstadisticas();
  }

  cargarEstadisticas(): void {
    // 1. Cargamos Goleadores
    this.estadisticasService.obtenerRankingGoleadores().subscribe({
      next: (res) => {
        if (res.exito) this.listadoGoleadores = res.datos;
      },
      error: (err) => this.manejarError(err)
    });

    // 2. Cargamos Tarjetas
    this.estadisticasService.obtenerRankingTarjetas().subscribe({
      next: (res) => {
        if (res.exito) this.listadoTarjetas = res.datos;
      },
      error: (err) => this.manejarError(err)
    });
  }

  cambiarPestana(pestana: 'goleadores' | 'tarjetas'): void {
    this.pestanaActiva = pestana;
  }

  private manejarError(err: any): void {
    console.error('Error al cargar estadísticas:', err);
    this.mensajeError = 'No se han podido cargar las clasificaciones.';
  }

}
