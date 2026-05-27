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
  mensajeError: string = '';

  constructor(private estadisticasService: Estadisticas) {}

  ngOnInit() {
    this.cargarRanking();
  }

  cargarRanking(): void {
    this.estadisticasService.obtenerRankingGoleadores().subscribe({
      next: (res) => {
        if (res.exito) {
          this.listadoGoleadores = res.datos;
        }
      },
      error: (err) => {
        console.error('Error al cargar las estadisticas:', err);
        this.mensajeError = 'No se han podido cargar las estadisticas en este momento.';
      }
    });
  }

}
