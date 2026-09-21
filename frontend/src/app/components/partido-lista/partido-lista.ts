import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { Partidos } from '../../services/partidos';
import { AuthService } from '../../services/auth';
import { CustomSelect, OpcionSelect } from '../custom-select/custom-select';

@Component({
  selector: 'app-partido-lista',
  standalone: true,
  imports: [CommonModule, FormsModule, CustomSelect],
  templateUrl: './partido-lista.html',
  styleUrl: './partido-lista.css',
})
export class PartidoLista {
  listaPartidosCompleta: any[] = [];
  listaPartidosFiltrada: any[] = [];
  jornadaSeleccionada: number = 38;
  jornadasPosibles: number[] = Array.from({ length: 38 }, (_, i) => i + 1);

  get opcionesJornadas(): OpcionSelect[] {
    return this.jornadasPosibles.map(j => ({ valor: j, etiqueta: `Jornada ${j}` }));
  }

  mensajeServidor: string = '';
  errorServidor: boolean = false;

  constructor(
    private partidoService: Partidos,
    private authService: AuthService,
    private router: Router,
    private http: HttpClient
  ) {}

  ngOnInit(): void {
    this.cargarPartidos();
  }

  cargarPartidos(): void {
    const idUsuario = this.authService.obtenerIdUsuario();
    if (idUsuario && !this.authService.obtenerIdEquipoFavorito()) {
      this.http.get(`http://localhost:4000/api/auth/stats/${idUsuario}`).subscribe({
        next: (res: any) => {
          if (res && res.usuario && res.usuario.id_equipo_favorito) {
            localStorage.setItem('id_equipo_favorito', String(res.usuario.id_equipo_favorito));
            this.filtrarPartidosPorJornada();
          }
        },
        error: () => {}
      });
    }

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
    const idFavorito = this.authService.obtenerIdEquipoFavorito();
    const partidosJornada = this.listaPartidosCompleta.filter(
      partido => Number(partido.jornada) === Number(this.jornadaSeleccionada)
    );

    if (idFavorito) {
      // Priorizamos el partido de su equipo favorito para que aparezca arriba del todo
      this.listaPartidosFiltrada = [...partidosJornada].sort((a, b) => {
        const aEsFav = (Number(a.id_equipo_local) === Number(idFavorito) || Number(a.id_equipo_visitante) === Number(idFavorito));
        const bEsFav = (Number(b.id_equipo_local) === Number(idFavorito) || Number(b.id_equipo_visitante) === Number(idFavorito));
        if (aEsFav && !bEsFav) return -1;
        if (!aEsFav && bEsFav) return 1;
        return 0;
      });
    } else {
      this.listaPartidosFiltrada = partidosJornada;
    }
  }

  esPartidoFavorito(partido: any): boolean {
    const idFavorito = this.authService.obtenerIdEquipoFavorito();
    if (!idFavorito) return false;
    return Number(partido.id_equipo_local) === Number(idFavorito) || Number(partido.id_equipo_visitante) === Number(idFavorito);
  }

  irAVotaciones(idPartido: number): void {
    this.router.navigate(['/votaciones', idPartido]);
  }

  irAEquipo(idEquipo: number): void {
    if (idEquipo) {
      this.router.navigate(['/equipo', idEquipo]);
    }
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
