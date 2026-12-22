import { colorNota, degradadoTarjetaNota, fondoNota, fondoNotaSuave, textoNota } from '../../utils/color-nota';
import { TarjetaPartido } from '../tarjeta-partido/tarjeta-partido';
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
  imports: [TarjetaPartido, CommonModule, FormsModule, CustomSelect],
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
    this.router.navigate(['/app/votaciones', idPartido]);
  }

  irAEquipo(idEquipo: number): void {
    if (idEquipo) {
      this.router.navigate(['/app/equipo', idEquipo]);
    }
  }

  readonly textoNota = textoNota;
  readonly colorNota = colorNota;
  readonly degradadoNota = degradadoTarjetaNota;
  obtenerColorNota(nota: number | null | undefined): string { return fondoNota(nota); }

  obtenerColorNotaRgba(nota: number | null | undefined, alpha: number = 0.08): string { return fondoNotaSuave(nota, alpha); }
}
