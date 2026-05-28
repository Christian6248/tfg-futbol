import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { AuthService } from '../../services/auth';

@Component({
  selector: 'app-perfil',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './perfil.html',
  styleUrl: './perfil.css'
})
export class Perfil implements OnInit {
  idUsuario: string | null = null;
  emailUsuario: string = ''; // Por si guardas el email en sesión
  nombreUsuario: string = 'Aficionado';

  constructor(
    private auth: AuthService,
    private router: Router
  ) {}

  ngOnInit(): void {
    // Comprobamos si hay un usuario activo
    this.idUsuario = this.auth.obtenerIdUsuario();
    
    if (this.idUsuario) {
      console.log('👤 Perfil: Usuario logueado con ID:', this.idUsuario);
      // Aquí podrías recuperar más datos del localStorage si tu AuthService los guarda
      // Ej: this.emailUsuario = localStorage.getItem('email_usuario') || '';
    } else {
      console.log('👤 Perfil: Navegando en modo invitado');
    }
  }

  cerrarSesion(): void {
    console.log('🚪 Cerrando sesión del usuario...');
    
    localStorage.removeItem('id_usuario');
    
    this.router.navigate(['/login']);
  }

  irAlLogin(): void {
    this.router.navigate(['/login']);
  }
}