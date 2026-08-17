import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms'; 
import { HttpClient } from '@angular/common/http'; 
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth';

@Component({
  selector: 'app-perfil',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './perfil.html',
  styleUrl: './perfil.css'
})
export class Perfil implements OnInit {
  idUsuario: string | null = null;
  emailUsuario: string = ''; 
  nombreUsuario: string = 'Aficionado';
  idEquipoFavorito: number | null = null; 

  partidosVotados: number = 0;
  jugadoresVotados: number = 0;
  rangoUsuario: string = 'Banquillo';

  listaEquipos: any[] = []; 
  topPartidos: any[] = [];
  topJugadores: any[] = [];
  topEquipos: any[] = [];
  sesgoUsuario: any = null;

  private apiURL = 'http://localhost:4000/api';

  constructor(
    private auth: AuthService,
    private router: Router,
    private http: HttpClient
  ) {}

  ngOnInit(): void {
    this.idUsuario = this.auth.obtenerIdUsuario();
    
    if (this.idUsuario) {
      this.nombreUsuario = localStorage.getItem('nickname_usuario') || 'Aficionado';
      this.emailUsuario = localStorage.getItem('email_usuario') || '';
      
      const favGuardado = localStorage.getItem('id_equipo_favorito');
      this.idEquipoFavorito = favGuardado ? Number(favGuardado) : null;

      this.cargarEquipos();
      this.obtenerEstadisticas();
    }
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

  obtenerEstadisticas(): void {
    if (!this.idUsuario) return;

    this.http.get(`${this.apiURL}/auth/stats/${this.idUsuario}`).subscribe({
      next: (res: any) => {
        if (res && res.exito) {
          this.partidosVotados = res.estadisticas.partidosVotados;
          this.jugadoresVotados = res.estadisticas.jugadoresVotados;
          
          if (res.usuario) {
            this.nombreUsuario = res.usuario.nickname || this.nombreUsuario;
            this.emailUsuario = res.usuario.email || this.emailUsuario;
            if (res.usuario.id_equipo_favorito) {
              this.idEquipoFavorito = Number(res.usuario.id_equipo_favorito);
              localStorage.setItem('id_equipo_favorito', String(res.usuario.id_equipo_favorito));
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
    if (this.partidosVotados > 15) {
      this.rangoUsuario = 'Capitán 🪙';
    } else if (this.partidosVotados > 5) {
      this.rangoUsuario = 'Titular 🏃‍♂️';
    } else {
      this.rangoUsuario = 'Banquillo 🪑';
    }
  }

  guardarEquipoFavorito(): void {
    if (!this.idUsuario) return;

    const idFavoritoProcesado = this.idEquipoFavorito ? Number(this.idEquipoFavorito) : null;
    const payload = { id_usuario: this.idUsuario, id_equipo_favorito: idFavoritoProcesado };

    this.http.post(`${this.apiURL}/auth/equipo-favorito`, payload).subscribe({
      next: (res: any) => {
        if (res.exito && idFavoritoProcesado) {
          localStorage.setItem('id_equipo_favorito', idFavoritoProcesado.toString());
        } else {
          localStorage.removeItem('id_equipo_favorito');
        }
      }
    });
  }

  cerrarSesion(): void {
    this.auth.logout();
    localStorage.clear();
    this.router.navigate(['/login']);
  }

  irAlLogin(): void {
    this.auth.logout();
    this.router.navigate(['/login']);
  }
}