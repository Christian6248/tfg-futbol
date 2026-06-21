import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class EquiposService {
  private apiUrl = 'http://localhost:4000/api';

  constructor(private http: HttpClient) {}

  obtenerTodos(): Observable<any> {
    return this.http.get(`${this.apiUrl}/estadisticas-comunidad/equipos`);
  }

  obtenerDetalle(idEquipo: number): Observable<any> {
    return this.http.get(`${this.apiUrl}/equipos/${idEquipo}`);
  }
}