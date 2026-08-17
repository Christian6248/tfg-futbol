import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Partidos } from '../../services/partidos';

@Component({
  selector: 'app-partido-lista',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './partido-lista.html',
  styleUrl: './partido-lista.css',
})
export class PartidoLista {
  listaPartidosCompleta: any[] = [];
  listaPartidosFiltrada: any[] = [];
  jornadaSeleccionada: number = 1;
  jornadasPosibles: number[] = Array.from({ length: 38 }, (_, i) => i + 1);
  mensajeServidor: string = '';
  errorServidor: boolean = false;

  constructor(
    private partidoService: Partidos,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.cargarPartidos();
  }

  cargarPartidos(): void {
    this.partidoService.obtenerPartidos().subscribe({
      next: (res: any) => {
        if (res.exito) {
          this.listaPartidosCompleta = res.datos;
          this.filtrarPartidosPorJornada();
        }
      },
      error: (err: any) => {
        this.errorServidor = true;
        this.mensajeServidor = err.error?.mensaje || 'Error al conectar con el servidor.';
      }
    });
  }

  filtrarPartidosPorJornada(): void {
    this.listaPartidosFiltrada = this.listaPartidosCompleta.filter(
      partido => partido.jornada === Number(this.jornadaSeleccionada)
    );
  }

  irAVotaciones(idPartido: number): void {
    this.router.navigate(['/votaciones', idPartido]);
  }

  obtenerColorNota(nota: number): string {
    if (!nota || nota === 0) return '#cbd5e0';
    if (nota >= 7.5) return '#2e7d32'; 
    if (nota >= 6.0) return '#4caf50'; 
    if (nota >= 5.0) return '#ff9800'; 
    return '#e53935'; 
  }

  obtenerColorNotaRgba(nota: number, alpha: number = 0.08): string {
    if (!nota || nota === 0) return '#ffffff';
    if (nota >= 7.5) return `rgba(46, 125, 50, ${alpha})`; 
    if (nota >= 6.0) return `rgba(76, 175, 80, ${alpha})`; 
    if (nota >= 5.0) return `rgba(255, 152, 0, ${alpha})`; 
    return `rgba(229, 57, 53, ${alpha})`; 
  }
}
