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
        if (res && res.datos && res.datos.id) {
          localStorage.setItem('id_usuario', res.datos.id);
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
    localStorage.setItem('invitado', 'true');
    localStorage.removeItem('id_usuario');
    localStorage.removeItem('token');
  }

  // Comprobar si el usuario actual está navegando como invitado
  esInvitado(): boolean {
    return localStorage.getItem('invitado') === 'true';
  }

  // Método para recuperar el ID del usuario desde localStorage
  obtenerIdUsuario(): string | null {
    return localStorage.getItem('id_usuario');
  }

  isSessionActive(): boolean {
    return !!localStorage.getItem('token');
  }

  // Método para cerrar sesión y limpiar todo el rastro
  logout(): void {
    localStorage.removeItem('id_usuario');
    localStorage.removeItem('token');
    localStorage.removeItem('invitado');
  }
}