import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms'; 
import { HttpClient, HttpClientModule } from '@angular/common/http'; 
import { Router } from '@angular/router';
import { AuthService } from '../../services/auth';

@Component({
  selector: 'app-perfil',
  standalone: true,
  imports: [CommonModule, FormsModule, HttpClientModule],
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
  private apiURL = 'http://localhost:4000/api';

  constructor(
    private auth: AuthService,
    private router: Router,
    private http: HttpClient
  ) {}

  ngOnInit(): void {
    this.idUsuario = this.auth.obtenerIdUsuario();
    
    if (this.idUsuario) {
      console.log('👤 Perfil: Usuario logueado con ID:', this.idUsuario);
      
      // Recuperamos los datos básicos de la sesión
      this.nombreUsuario = localStorage.getItem('nickname_usuario') || 'Aficionado';
      this.emailUsuario = localStorage.getItem('email_usuario') || '';
      
      const favGuardado = localStorage.getItem('id_equipo_favorito');
      this.idEquipoFavorito = favGuardado ? Number(favGuardado) : null;

      // Cargamos los datos dinámicos del servidor
      this.cargarEquipos();
      this.obtenerEstadisticas();
    } else {
      console.log('👤 Perfil: Navegando en modo invitado');
    }
  }

  cargarEquipos(): void {
    this.http.get(`${this.apiURL}/estadisticas-comunidad/equipos`).subscribe({
      next: (res: any) => {
        if (res && res.datos) {
          this.listaEquipos = res.datos;
        }
      },
      error: (err) => console.error('Error al cargar equipos:', err.message)
    });
  }

  obtenerEstadisticas(): void {
    if (!this.idUsuario) return;

    this.http.get(`${this.apiURL}/auth/stats/${this.idUsuario}`).subscribe({
      next: (res: any) => {
        if (res && res.exito) {
          this.partidosVotados = res.estadisticas.partidosVotados;
          this.jugadoresVotados = res.estadisticas.jugadoresVotados;
          this.calcularRango();
        }
      },
      error: (err) => console.error('Error al obtener estadísticas:', err.message)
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

    const payload = {
      id_usuario: this.idUsuario,
      id_equipo_favorito: this.idEquipoFavorito
    };

    this.http.post(`${this.apiURL}/auth/equipo-favorito`, payload).subscribe({
      next: (res: any) => {
        if (res.exito) {
          console.log('Equipo favorito actualizado con éxito en Supabase');
          if (this.idEquipoFavorito) {
            localStorage.setItem('id_equipo_favorito', this.idEquipoFavorito.toString());
          } else {
            localStorage.removeItem('id_equipo_favorito');
          }
        }
      },
      error: (err) => console.error('Error al guardar equipo favorito:', err.message)
    });
  }

  cerrarSesion(): void {
    console.log('🚪 Cerrando sesión del usuario...');
    localStorage.clear(); 
    this.router.navigate(['/login']);
  }

  irAlLogin(): void {
    this.router.navigate(['/login']);
  }
}