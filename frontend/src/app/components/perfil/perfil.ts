import { API_FUTVOTE } from '../../../environments/api';
import { almacenamiento } from '../../services/almacenamiento';
import { fondoNota, textoNota } from '../../utils/color-nota';
import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';

import { HttpClient } from '@angular/common/http'; 
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth';
import { Analitica } from '../analitica/analitica';
import { EstadisticasPerfil, SocialService } from '../../services/social';
import { EstadisticasPerfilComponent } from '../estadisticas-perfil/estadisticas-perfil';
import { RedPerfil } from '../red-perfil/red-perfil';

import { ESCALERA_RANGOS, RangoDef, rangoPerfil } from '../../utils/rangos';
export { ESCALERA_RANGOS } from '../../utils/rangos';
export type { RangoDef } from '../../utils/rangos';

@Component({
  selector: 'app-perfil',
  standalone: true,
  imports: [CommonModule, RouterLink, Analitica, EstadisticasPerfilComponent, RedPerfil],
  templateUrl: './perfil.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './perfil.css'
})
export class Perfil implements OnInit {
  readonly fondoNota = fondoNota;
  readonly textoNota = textoNota;
  idUsuario: string | null = null;
  emailUsuario: string = ''; 
  nombreUsuario: string = 'Aficionado';
  estadisticas: EstadisticasPerfil | null = null;
  estadoEstadisticas: 'cargando' | 'listo' | 'error' = 'cargando';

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
    this.rangoActual = rangoPerfil(this.partidosVotados, this.jugadoresVotados, this.arbitrosVotados);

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

  irAlLogin(): void {
    this.auth.logout();
    this.router.navigate(['/login']);
  }
}
