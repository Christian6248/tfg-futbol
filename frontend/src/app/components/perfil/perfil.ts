import { API_FUTVOTE } from '../../../environments/api';
import { almacenamiento, esVistaPrevia, iniciarVistaPrevia } from '../../services/almacenamiento';
import { fondoNota, textoNota } from '../../utils/color-nota';
import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms'; 
import { HttpClient } from '@angular/common/http'; 
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth';
import { CustomSelect, OpcionSelect } from '../custom-select/custom-select';
import { Analitica } from '../analitica/analitica';
import { EstadisticasPerfil, SocialService } from '../../services/social';
import { EstadisticasPerfilComponent } from '../estadisticas-perfil/estadisticas-perfil';
import { RedPerfil } from '../red-perfil/red-perfil';
import { agruparClubesPorPais, Club } from '../../utils/clubes';

export interface RangoDef {
  nivel: number;
  nombre: string;
  icono: string;
  descripcion: string;
  minPartidos: number;
  minJugadores: number;
  minArbitros: number;
}

export const ESCALERA_RANGOS: RangoDef[] = [
  { nivel: 1, nombre: 'Banquillo', icono: '🪑', descripcion: 'Recién llegado a la grada', minPartidos: 0, minJugadores: 0, minArbitros: 0 },
  { nivel: 2, nombre: 'Suplente de Lujo', icono: '🏃‍♂️', descripcion: 'Sumando minutos de análisis', minPartidos: 3, minJugadores: 35, minArbitros: 3 },
  { nivel: 3, nombre: 'Titular Indiscutible', icono: '⚽', descripcion: 'Voz respetada en la afición', minPartidos: 8, minJugadores: 100, minArbitros: 8 },
  { nivel: 4, nombre: 'Capitán de Grada', icono: '🪙', descripcion: 'Experto táctico de la comunidad', minPartidos: 18, minJugadores: 250, minArbitros: 18 },
  { nivel: 5, nombre: 'Míster de Oro', icono: '👑', descripcion: 'Máxima distinción comunitaria', minPartidos: 30, minJugadores: 450, minArbitros: 30 }
];

@Component({
  selector: 'app-perfil',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, CustomSelect, Analitica, EstadisticasPerfilComponent, RedPerfil],
  templateUrl: './perfil.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './perfil.css'
})
export class Perfil implements OnInit {
  readonly vistaPrevia = esVistaPrevia();
  readonly fondoNota = fondoNota;
  readonly textoNota = textoNota;
  idUsuario: string | null = null;
  emailUsuario: string = ''; 
  nombreUsuario: string = 'Aficionado';
  idEquipoFavorito: number | null = null; 
  mensajeClub = '';
  editandoNombre = false;
  nombreEditado = '';
  guardandoNombre = false;
  mensajeNombre = '';
  estadisticas: EstadisticasPerfil | null = null;
  estadoEstadisticas: 'cargando' | 'listo' | 'error' = 'cargando';

  private cacheOpciones: { lista: Club[]; opciones: OpcionSelect[] } | null = null;

  get opcionesClubes(): OpcionSelect[] {
    if (this.cacheOpciones?.lista === this.listaEquipos) return this.cacheOpciones.opciones;
    const opciones = [
      { valor: null, etiqueta: 'Ninguno - Seleccionar club' },
      ...agruparClubesPorPais(this.listaEquipos).flatMap(g => g.clubes.map(eq => ({
        valor: eq.id_equipo, etiqueta: eq.nombre, grupo: g.pais
      })))
    ];
    this.cacheOpciones = { lista: this.listaEquipos, opciones };
    return opciones;
  }

  partidosVotados: number = 0;
  jugadoresVotados: number = 0;
  arbitrosVotados: number = 0;

  rangoActual: RangoDef = ESCALERA_RANGOS[0];
  siguienteRango: RangoDef | null = ESCALERA_RANGOS[1];

  progresoPartidos: number = 0;
  progresoJugadores: number = 0;
  progresoArbitros: number = 0;
  porcentajeProgresoTotal: number = 0;

  cumplePartidos: boolean = false;
  cumpleJugadores: boolean = false;
  cumpleArbitros: boolean = false;

  listaEquipos: any[] = []; 
  topPartidos: any[] = [];
  topJugadores: any[] = [];
  topEquipos: any[] = [];
  sesgoUsuario: any = null;

  private apiURL = API_FUTVOTE.slice(0, -1);

  constructor(
    private auth: AuthService,
    private router: Router,
    private http: HttpClient,
    private social: SocialService
  ) {}

  ngOnInit(): void {
    this.idUsuario = this.auth.obtenerIdUsuario();
    
    if (this.idUsuario) {
      this.nombreUsuario = almacenamiento().getItem('nickname_usuario') || 'Aficionado';
      this.emailUsuario = almacenamiento().getItem('email_usuario') || '';
      
      const favGuardado = almacenamiento().getItem('id_equipo_favorito');
      this.idEquipoFavorito = favGuardado ? Number(favGuardado) : null;

      this.cargarEquipos();
      this.obtenerEstadisticas();
      this.cargarEstadisticasPerfil();
    }
  }

  cargarEstadisticasPerfil(): void {
    if (!this.idUsuario) return;
    this.estadoEstadisticas = 'cargando';
    this.social.estadisticas(this.idUsuario).subscribe({
      next: res => { this.estadisticas = res.datos; this.estadoEstadisticas = 'listo'; },
      error: () => { this.estadoEstadisticas = 'error'; }
    });
  }

  editarNombre(): void {
    this.nombreEditado = this.nombreUsuario; this.mensajeNombre = ''; this.editandoNombre = true;
  }
  cancelarNombre(): void { this.editandoNombre = false; this.mensajeNombre = ''; }
  guardarNombre(): void {
    const nickname = this.nombreEditado.trim();
    if (this.guardandoNombre || !nickname || nickname.length > 50) return;
    if (nickname === this.nombreUsuario) { this.cancelarNombre(); return; }
    this.guardandoNombre = true; this.mensajeNombre = '';
    this.http.patch<{ usuario: { nickname: string } }>(`${this.apiURL}/auth/perfil`, { nickname }).subscribe({
      next: res => {
        this.nombreUsuario = res.usuario.nickname;
        almacenamiento().setItem('nickname_usuario', this.nombreUsuario);
        this.guardandoNombre = false; this.editandoNombre = false; this.mensajeNombre = 'Nombre actualizado.';
      },
      error: err => {
        this.guardandoNombre = false;
        this.mensajeNombre = err.error?.mensaje || 'No se pudo guardar el nombre. Inténtalo de nuevo.';
      }
    });
  }

  cargarEquipos(): void {
    this.http.get(`${this.apiURL}/estadisticas-comunidad/equipos`).subscribe({
      next: (res: any) => {
        if (res && res.datos) {
          this.listaEquipos = res.datos;
        }
      }
    });
  }

  obtenerNombreEquipo(id: number): string {
    const eq = this.listaEquipos.find(e => e.id_equipo === Number(id));
    return eq ? eq.nombre : 'Club LALIGA';
  }

  logoFavorito(): string {
    const equipo = this.listaEquipos.find(e => Number(e.id_equipo) === Number(this.idEquipoFavorito));
    return equipo?.logo_url || 'https://media.api-sports.io/football/teams/' + this.idEquipoFavorito + '.png';
  }

  obtenerEstadisticas(): void {
    if (!this.idUsuario) return;

    this.http.get(`${this.apiURL}/auth/stats/${this.idUsuario}`).subscribe({
      next: (res: any) => {
        if (res && res.exito) {
          this.partidosVotados = res.estadisticas.partidosVotados || 0;
          this.jugadoresVotados = res.estadisticas.jugadoresVotados || 0;
          this.arbitrosVotados = res.estadisticas.arbitrosVotados || 0;
          
          if (res.usuario) {
            this.nombreUsuario = res.usuario.nickname || this.nombreUsuario;
            this.emailUsuario = res.usuario.email || this.emailUsuario;
            if (res.usuario.id_equipo_favorito) {
              this.idEquipoFavorito = Number(res.usuario.id_equipo_favorito);
              almacenamiento().setItem('id_equipo_favorito', String(res.usuario.id_equipo_favorito));
            }
          }
          
          if (res.rankings) {
            this.topPartidos = res.rankings.partidos;
            this.topJugadores = res.rankings.jugadores;
            this.topEquipos = res.rankings.equipos;
          }

          if (res.sesgo) {
            this.sesgoUsuario = res.sesgo;
          }

          this.calcularRango();
        }
      }
    });
  }

  calcularRango(): void {
    // Buscamos el rango más alto que cumpla los 3 requisitos simultáneamente
    let nivelAlcanzado = ESCALERA_RANGOS[0];
    for (let i = ESCALERA_RANGOS.length - 1; i >= 0; i--) {
      const r = ESCALERA_RANGOS[i];
      if (
        this.partidosVotados >= r.minPartidos &&
        this.jugadoresVotados >= r.minJugadores &&
        this.arbitrosVotados >= r.minArbitros
      ) {
        nivelAlcanzado = r;
        break;
      }
    }

    this.rangoActual = nivelAlcanzado;

    const idxActual = ESCALERA_RANGOS.findIndex(r => r.nivel === this.rangoActual.nivel);
    if (idxActual < ESCALERA_RANGOS.length - 1) {
      this.siguienteRango = ESCALERA_RANGOS[idxActual + 1];

      this.cumplePartidos = this.partidosVotados >= this.siguienteRango.minPartidos;
      this.cumpleJugadores = this.jugadoresVotados >= this.siguienteRango.minJugadores;
      this.cumpleArbitros = this.arbitrosVotados >= this.siguienteRango.minArbitros;

      this.progresoPartidos = Math.min(100, Math.round((this.partidosVotados / this.siguienteRango.minPartidos) * 100));
      this.progresoJugadores = Math.min(100, Math.round((this.jugadoresVotados / this.siguienteRango.minJugadores) * 100));
      this.progresoArbitros = Math.min(100, Math.round((this.arbitrosVotados / this.siguienteRango.minArbitros) * 100));

      this.porcentajeProgresoTotal = Math.round((this.progresoPartidos + this.progresoJugadores + this.progresoArbitros) / 3);
    } else {
      this.siguienteRango = null;
      this.cumplePartidos = true;
      this.cumpleJugadores = true;
      this.cumpleArbitros = true;
      this.progresoPartidos = 100;
      this.progresoJugadores = 100;
      this.progresoArbitros = 100;
      this.porcentajeProgresoTotal = 100;
    }
  }

  guardarEquipoFavorito(): void {
    if (!this.idUsuario) return;

    const idFavoritoProcesado = this.idEquipoFavorito ? Number(this.idEquipoFavorito) : null;
    const payload = { id_usuario: this.idUsuario, id_equipo_favorito: idFavoritoProcesado };
    const anterior = almacenamiento().getItem('id_equipo_favorito');
    this.mensajeClub = 'Guardando…';

    this.http.post(`${this.apiURL}/auth/equipo-favorito`, payload).subscribe({
      next: (res: any) => {
        if (res.exito) {
          if (idFavoritoProcesado) almacenamiento().setItem('id_equipo_favorito', idFavoritoProcesado.toString());
          else almacenamiento().removeItem('id_equipo_favorito');
        }
        this.mensajeClub = res.exito ? 'Club favorito actualizado.' : 'No se pudo guardar el club.';
        if (!res.exito) this.idEquipoFavorito = anterior ? Number(anterior) : null;
      },
      error: () => {
        this.idEquipoFavorito = anterior ? Number(anterior) : null;
        this.mensajeClub = 'No se pudo guardar el club. Inténtalo de nuevo.';
      }
    });
  }

  cerrarSesion(): void {
    if (this.vistaPrevia) {
      iniciarVistaPrevia();
      void this.router.navigate(['/app/feed']);
      return;
    }
    this.auth.logout();
    almacenamiento().clear();
    this.router.navigate(['/login']);
  }

  irAlLogin(): void {
    this.auth.logout();
    this.router.navigate(['/login']);
  }
}
