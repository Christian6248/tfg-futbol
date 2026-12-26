import { API_FUTVOTE } from '../../../environments/api';
import { almacenamiento } from '../../services/almacenamiento';
import { colorNota, superficieNota, fondoNota, fondoNotaSuave, textoNota } from '../../utils/color-nota';
import { TarjetaPartido } from '../tarjeta-partido/tarjeta-partido';
import { Component, ChangeDetectionStrategy } from '@angular/core';

import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { Partidos } from '../../services/partidos';
import { AuthService } from '../../services/auth';
import { CustomSelect, OpcionSelect } from '../custom-select/custom-select';
import { SelectorCompeticion } from '../selector-competicion/selector-competicion';
import { AmbitoCompeticion } from '../../services/competiciones';
import { claveRonda, opcionesRondas, ultimaRonda } from '../../utils/rondas';
import { Subscription } from 'rxjs';
import { EstadoCarga } from '../estado-carga/estado-carga';

@Component({
  selector: 'app-partido-lista',
  standalone: true,
  imports: [TarjetaPartido, FormsModule, CustomSelect, SelectorCompeticion, EstadoCarga],
  templateUrl: './partido-lista.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './partido-lista.css',
})
export class PartidoLista {
  filtrosAbiertos = false;
  listaPartidosCompleta: any[] = [];
  listaPartidosFiltrada: any[] = [];
  rondaSeleccionada = '';
  opcionesJornadas: OpcionSelect[] = [];
  ambito?: AmbitoCompeticion;
  cargando = false;

  get etiquetaRondaSeleccionada(): string {
    return this.opcionesJornadas.find(opcion => opcion.valor === this.rondaSeleccionada)?.etiqueta || 'Todas las opciones';
  }
  private carga?: Subscription;

  mensajeServidor: string = '';
  errorServidor: boolean = false;

  constructor(
    private partidoService: Partidos,
    private authService: AuthService,
    private router: Router,
    private http: HttpClient
  ) {}

  cambiarAmbito(ambito: AmbitoCompeticion): void {
    this.carga?.unsubscribe();
    this.ambito = ambito;
    this.listaPartidosCompleta = [];
    this.listaPartidosFiltrada = [];
    this.opcionesJornadas = [];
    this.rondaSeleccionada = '';
    this.errorServidor = false;
    this.cargando = false;
    if (ambito.competicion != null && ambito.temporada == null) return;
    this.cargarPartidos();
  }

  cargarPartidos(): void {
    const idUsuario = this.authService.obtenerIdUsuario();
    if (idUsuario && !this.authService.obtenerIdEquipoFavorito()) {
      this.http.get(`${API_FUTVOTE}auth/stats/${idUsuario}`).subscribe({
        next: (res: any) => {
          if (res && res.usuario && res.usuario.id_equipo_favorito) {
            almacenamiento().setItem('id_equipo_favorito', String(res.usuario.id_equipo_favorito));
            this.filtrarPartidosPorJornada();
          }
        },
        error: () => {}
      });
    }

    this.cargando = true;
    this.carga = this.partidoService.obtenerPartidos(this.ambito).subscribe({
      next: (res: any) => {
        this.cargando = false;
        if (res.exito) {
          this.listaPartidosCompleta = res.datos;
          this.opcionesJornadas = opcionesRondas(this.listaPartidosCompleta);
          this.rondaSeleccionada = ultimaRonda(this.listaPartidosCompleta);
          this.filtrarPartidosPorJornada();
        }
      },
      error: (err: any) => {
        this.cargando = false;
        this.errorServidor = true;
        this.mensajeServidor = err.error?.mensaje || 'Error al conectar con el servidor.';
      }
    });
  }

  filtrarPartidosPorJornada(): void {
    const idFavorito = this.authService.obtenerIdEquipoFavorito();
    const partidosJornada = this.listaPartidosCompleta.filter(
      partido => claveRonda(partido) === this.rondaSeleccionada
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

  ngOnDestroy(): void { this.carga?.unsubscribe(); }

  get idEquipoFavorito(): number | null { return this.authService.obtenerIdEquipoFavorito(); }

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
  readonly superficieNota = superficieNota;
  obtenerColorNota(nota: number | null | undefined): string { return fondoNota(nota); }

  obtenerColorNotaRgba(nota: number | null | undefined, alpha: number = 0.08): string { return fondoNotaSuave(nota, alpha); }
}
