import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClientModule } from '@angular/common/http';
import { Estadisticas } from '../../services/estadisticas';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-buscar',
  standalone: true,
  imports: [CommonModule, FormsModule, HttpClientModule, RouterLink],
  templateUrl: './buscar.html',
  styleUrl: './buscar.css',
})
export class Buscar implements OnInit {
  textoBusqueda: string = '';
  jornadaSeleccionada: string = '';
  posicionSeleccionada: string = '';
  estadoPartidoSeleccionado: string = '';
  equipoJugadorSeleccionado: string = ''; 
  
  pestanaActiva: 'partidos' | 'equipos' | 'jugadores' = 'partidos';
  cargando: boolean = false;

  resultados = {
    partidos: [] as any[],
    equipos: [] as any[],
    jugadores: [] as any[]
  };

  listaClubesDesplegable: any[] = []; 
  opcionesJornadas: number[] = Array.from({ length: 38 }, (_, i) => i + 1);

  constructor(private estadisticasService: Estadisticas) {}

  ngOnInit(): void {
    this.ejecutarBusqueda();
    this.cargarClubesFiltro(); 
  }

  // Carga los equipos directo desde la pestaña 'equipos' interna para no duplicar endpoints
  cargarClubesFiltro(): void {
    this.estadisticasService.obtenerPartidosFiltradosAvanzado({
      jornada: '', equipo: '', tipo: 'equipos', posicion: '', estadoPartido: '', equipoId: ''
    }).subscribe({
      next: (res) => {
        if (res.exito && res.datos) {
          this.listaClubesDesplegable = res.datos.equipos || [];
        }
      }
    });
  }

  cambiarPestana(pestana: 'partidos' | 'equipos' | 'jugadores'): void {
    this.pestanaActiva = pestana;
    this.ejecutarBusqueda();
  }

  ejecutarBusqueda(): void {
    this.cargando = true;

    this.estadisticasService.obtenerPartidosFiltradosAvanzado({
      jornada: this.jornadaSeleccionada,
      equipo: this.textoBusqueda,
      tipo: this.pestanaActiva,
      posicion: this.posicionSeleccionada,
      estadoPartido: this.estadoPartidoSeleccionado,
      equipoId: this.equipoJugadorSeleccionado
    })
    .subscribe({
      next: (res) => {
        if (res.exito && res.datos) {
          this.resultados.partidos = res.datos.partidos || [];
          this.resultados.equipos = res.datos.equipos || [];
          this.resultados.jugadores = res.datos.jugadores || [];
        }
        this.cargando = false;
      },
      error: (err) => {
        console.error('Error al realizar la consulta en el buscador:', err);
        this.cargando = false;
      }
    });
  }

  limpiarBuscador(): void {
    this.textoBusqueda = '';
    this.jornadaSeleccionada = '';
    this.posicionSeleccionada = '';
    this.estadoPartidoSeleccionado = '';
    this.equipoJugadorSeleccionado = '';
    this.ejecutarBusqueda();
  }
}