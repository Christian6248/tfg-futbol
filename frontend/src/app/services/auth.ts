import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  // URL base del backend
  private apiUrl = 'http://localhost:4000/api/auth';

  constructor(private http: HttpClient) {}

  // Registrar usuario nuevo
  registrar(usuario: any): Observable<any> {
    return this.http.post(`${this.apiUrl}/registro`, usuario);
  }

  // Login del usuario y almacenamiento de sesión real
  login(credenciales: any): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}/login`, credenciales).pipe(
      tap(res => {
        if (this.esDemo()) this.logout();
        if (res && res.datos && res.datos.id) {
          localStorage.setItem('id_usuario', res.datos.id);
          localStorage.setItem('nickname_usuario', res.datos.nickname || 'Aficionado');
          localStorage.setItem('email_usuario', res.datos.email || '');
          if (res.datos.id_equipo_favorito) {
            localStorage.setItem('id_equipo_favorito', String(res.datos.id_equipo_favorito));
          } else {
            localStorage.removeItem('id_equipo_favorito');
          }
          if (res.token) {
            localStorage.setItem('token', res.token);
          }
          localStorage.removeItem('invitado'); 
        }
      })
    );
  }

  // Activar el estado de invitado de forma local
  loginComoInvitado(): void {
    this.logout();
    localStorage.setItem('invitado', 'true');
    localStorage.removeItem('id_usuario');
    localStorage.removeItem('id_equipo_favorito');
    localStorage.removeItem('token');
  }

  entrarEnDemo(): void {
    this.logout();
    localStorage.setItem('futvote_demo', 'true');
    localStorage.setItem('id_usuario', 'demo-local');
    localStorage.setItem('nickname_usuario', 'Aficionado de prueba');
    localStorage.setItem('email_usuario', 'demo@futvote.local');
  }

  esDemo(): boolean {
    return localStorage.getItem('futvote_demo') === 'true';
  }

  // Comprobar si el usuario actual está navegando como invitado
  esInvitado(): boolean {
    return localStorage.getItem('invitado') === 'true';
  }

  // Método para recuperar el ID del usuario desde localStorage
  obtenerIdUsuario(): string | null {
    return localStorage.getItem('id_usuario');
  }

  // Método para recuperar el ID del equipo favorito del usuario
  obtenerIdEquipoFavorito(): number | null {
    const fav = localStorage.getItem('id_equipo_favorito');
    return fav ? Number(fav) : null;
  }

  isSessionActive(): boolean {
    return !!localStorage.getItem('token');
  }

  // Método para cerrar sesión y limpiar todo el rastro
  logout(): void {
    localStorage.removeItem('futvote_demo');
    localStorage.removeItem('id_usuario');
    localStorage.removeItem('id_equipo_favorito');
    localStorage.removeItem('nickname_usuario');
    localStorage.removeItem('email_usuario');
    localStorage.removeItem('token');
    localStorage.removeItem('invitado');
  }
}
