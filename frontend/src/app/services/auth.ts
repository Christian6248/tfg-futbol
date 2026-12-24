import { almacenamiento } from './almacenamiento';
import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { catchError, map, Observable, of, tap } from 'rxjs';
import { SesionHttp } from './sesion-http';
import { API_FUTVOTE } from '../../environments/api';
import { guardarPerfilSesion, limpiarPerfilSesion } from './sesion-local';

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  // URL base del backend
  private apiUrl = API_FUTVOTE + 'auth';

  constructor(private http: HttpClient, private sesion: SesionHttp) {}

  // Registrar usuario nuevo
  registrar(usuario: any): Observable<any> {
    return this.sesion.trasCierre(() => this.http.post(`${this.apiUrl}/registro`, usuario));
  }

  // Login del usuario y almacenamiento de sesión real
  login(credenciales: any): Observable<any> {
    return this.sesion.trasCierre(() => this.http.post<any>(`${this.apiUrl}/login`, credenciales)).pipe(
      tap(res => {
        if (res?.sesion && res.datos?.id) guardarPerfilSesion(res.datos);
      })
    );
  }

  restaurarSesion(): Observable<void> {
    const storage = almacenamiento();
    if (window.location.pathname.includes('/vista-previa/') || this.esDemo()) return of(undefined);
    // Las sesiones antiguas no contienen una cookie de renovación. Se pide entrar de nuevo.
    if (storage.getItem('token')) limpiarPerfilSesion();
    if (!this.isSessionActive()) return of(undefined);
    return this.sesion.renovar().pipe(map(() => undefined), catchError(() => of(undefined)));
  }

  // Activar el estado de invitado de forma local
  loginComoInvitado(): void {
    this.logout();
    almacenamiento().setItem('invitado', 'true');
    almacenamiento().removeItem('id_usuario');
    almacenamiento().removeItem('id_equipo_favorito');
    almacenamiento().removeItem('token');
  }

  entrarEnDemo(): void {
    this.logout();
    almacenamiento().setItem('futvote_demo', 'true');
    almacenamiento().setItem('id_usuario', 'demo-local');
    almacenamiento().setItem('nickname_usuario', 'Aficionado de prueba');
    almacenamiento().setItem('email_usuario', 'demo@futvote.local');
  }

  esDemo(): boolean {
    return almacenamiento().getItem('futvote_demo') === 'true';
  }

  // Comprobar si el usuario actual está navegando como invitado
  esInvitado(): boolean {
    return almacenamiento().getItem('invitado') === 'true';
  }

  // Método para recuperar el ID del usuario desde localStorage
  obtenerIdUsuario(): string | null {
    return almacenamiento().getItem('id_usuario');
  }

  // Método para recuperar el ID del equipo favorito del usuario
  obtenerIdEquipoFavorito(): number | null {
    const fav = almacenamiento().getItem('id_equipo_favorito');
    return fav ? Number(fav) : null;
  }

  isSessionActive(): boolean {
    return almacenamiento().getItem('futvote_sesion') === 'true';
  }

  // Método para cerrar sesión y limpiar todo el rastro
  logout(): void {
    const cerrarRemota = this.isSessionActive() && !this.esDemo();
    limpiarPerfilSesion();
    if (cerrarRemota) this.sesion.cerrar();
  }
}
