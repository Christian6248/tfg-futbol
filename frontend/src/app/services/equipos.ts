import { API_FUTVOTE } from '../../environments/api';
import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { AmbitoCompeticion, parametrosAmbito } from './competiciones';

@Injectable({
  providedIn: 'root'
})
export class EquiposService {
  private apiUrl = API_FUTVOTE.slice(0, -1);

  constructor(private http: HttpClient) {}

  obtenerTodos(): Observable<any> {
    return this.http.get(`${this.apiUrl}/equipos`);
  }

  obtenerDetalle(idEquipo: number, ambito?: AmbitoCompeticion): Observable<any> {
    return this.http.get(`${this.apiUrl}/equipos/${idEquipo}`, { params: parametrosAmbito(ambito) });
  }
}
