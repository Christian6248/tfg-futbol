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
}
