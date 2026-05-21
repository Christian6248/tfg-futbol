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
        //si el login es exitoso, guardamos el ID del usuario en localStorage para futuras referencias
        if (res && res.id){
          localStorage.setItem('id_usuario', res.id);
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
