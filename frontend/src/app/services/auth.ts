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

  //registrar usuario nuevo
  registrar(usuario: any): Observable<any> {
    return this.http.post(`${this.apiUrl}/registro`, usuario);
  }

  //login del usuario y nos devuelve su ID unico
  login(credenciales: any): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}/login`, credenciales).pipe(
      tap(res => {
        // Apuntamos a res.datos e ingresamos a su .id
        if (res && res.datos && res.datos.id) {
          localStorage.setItem('id_usuario', res.datos.id);
        }
      })
    );
  }

  //metodo para recuperar el ID del usuario desde localStorage
  obtenerIdUsuario(): string | null {
    return localStorage.getItem('id_usuario');
  }

  //metodo para cerrar sesion y limpiar el rastro
  logout(): void {
    localStorage.removeItem('id_usuario');
  }
}
