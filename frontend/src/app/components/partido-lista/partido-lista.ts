import { API_FUTVOTE } from '../../../environments/api';
import { almacenamiento } from '../../services/almacenamiento';
import { colorNota, superficieNota, fondoNota, fondoNotaSuave, textoNota } from '../../utils/color-nota';
import { TarjetaPartido } from '../tarjeta-partido/tarjeta-partido';
import { Component, ChangeDetectionStrategy, OnInit, OnDestroy } from '@angular/core';

import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { Partidos } from '../../services/partidos';
import { AuthService } from '../../services/auth';
import { CustomSelect, OpcionSelect } from '../custom-select/custom-select';
import { SelectorCompeticion } from '../selector-competicion/selector-competicion';
import { AmbitoCompeticion, CatalogoCompeticiones, CompeticionesService } from '../../services/competiciones';
import { DatosInicio, InicioService } from '../../services/inicio';
import { formatearTemporada } from '../../utils/temporada';
import { claveRonda, opcionesRondas, ultimaRonda } from '../../utils/rondas';
import { Subscription } from 'rxjs';
import { EstadoCarga } from '../estado-carga/estado-carga';

@Component({
  selector: 'app-partido-lista',
  standalone: true,
  imports: [TarjetaPartido, FormsModule, CustomSelect, SelectorCompeticion, EstadoCarga, RouterLink],
  templateUrl: './partido-lista.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './partido-lista.css',
})
export class PartidoLista implements OnInit, OnDestroy {
  modo: 'inicio' | 'explorar' = 'inicio';
  datosInicio: DatosInicio | null = null;
  catalogo?: CatalogoCompeticiones;
  cargandoInicio = false;
  errorInicio = false;
  errorCatalogo = false;
  gestionAbierta = false;
  guardando = false;
  errorPreferencias = '';
  borrador: number[] = [];
  readonly logosFallidos = new Set<string>();
  readonly formatearTemporada = formatearTemporada;
  private inicioSub?: Subscription;
  private catalogoSub?: Subscription;
  private guardarSub?: Subscription;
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
    private http: HttpClient,
    private inicioService: InicioService,
    private competicionesService: CompeticionesService
  ) {}

  ngOnInit(): void {
    this.cargarInicio();
    this.cargarCatalogo();
  }
  cargarInicio(): void {
    this.inicioSub?.unsubscribe();
    this.cargandoInicio = true; this.errorInicio = false;
    this.inicioSub = this.inicioService.obtener().subscribe({
      next: datos => { this.datosInicio = datos; this.cargandoInicio = false; },
      error: () => { this.cargandoInicio = false; this.errorInicio = true; }
    });
  }
  cargarCatalogo(): void {
    this.catalogoSub?.unsubscribe();
    this.errorCatalogo = false;
    this.catalogoSub = this.competicionesService.obtenerCatalogo().subscribe({
      next: catalogo => { this.catalogo = catalogo; },
      error: () => { this.errorCatalogo = true; }
    });
  }
  abrirGestion(): void {
    if (this.guardando) return;
    this.gestionAbierta = !this.gestionAbierta;
    this.errorPreferencias = '';
    if (this.gestionAbierta) this.borrador = [...(this.datosInicio?.seguidas || [])];
  }
  alternarCompeticion(id: number): void {
    if (this.borrador.includes(id)) this.borrador = this.borrador.filter(n => n !== id);
    else if (this.borrador.length < 30) this.borrador = [...this.borrador, id];
  }
  moverCompeticion(id: number, direccion: number): void {
    const indice = this.borrador.indexOf(id), destino = indice + direccion;
    if (indice < 0 || destino < 0 || destino >= this.borrador.length) return;
    const orden = [...this.borrador];
    [orden[indice], orden[destino]] = [orden[destino], orden[indice]];
    this.borrador = orden;
  }
  guardarPreferencias(): void {
    if (this.guardando) return;
    this.guardando = true; this.errorPreferencias = '';
    this.guardarSub = this.inicioService.guardar(this.borrador).subscribe({
      next: () => { this.guardando = false; this.gestionAbierta = false; this.cargarInicio(); },
      error: () => { this.guardando = false; this.errorPreferencias = 'No se pudieron guardar las competiciones. Inténtalo de nuevo.'; }
    });
  }
  nombreCompeticion(id: number): string {
    return this.catalogo?.competiciones.find(c => c.id_competicion === id)?.nombre || 'Competición ' + id;
  }
  logoCompeticion(id: number): string {
    const locales = [140, 39, 135, 78, 61, 2, 3, 848, 13, 1, 4, 5, 9];
    return locales.includes(id) ? '/competiciones/' + id + '.png' : 'https://media.api-sports.io/football/leagues/' + id + '.png';
  }
  ngOnDestroy(): void {
    this.carga?.unsubscribe(); this.inicioSub?.unsubscribe(); this.catalogoSub?.unsubscribe(); this.guardarSub?.unsubscribe();
  }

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

  get idEquipoFavorito(): number | null {
    return this.datosInicio?.favorito?.id_equipo ?? this.authService.obtenerIdEquipoFavorito();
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
  readonly superficieNota = superficieNota;
  obtenerColorNota(nota: number | null | undefined): string { return fondoNota(nota); }

  obtenerColorNotaRgba(nota: number | null | undefined, alpha: number = 0.08): string { return fondoNotaSuave(nota, alpha); }
}
