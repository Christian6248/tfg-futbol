import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

@Injectable({
  providedIn: 'root',
})
export class Estadisticas {
  private apiUrl = 'http://localhost:4000/api/estadisticas';

  constructor(private http: HttpClient) {}

  obtenerRankingGoleadores(): Observable<any> {
    return this.http.get<any>(`${this.apiUrl}/goleadores`);
  }

  obtenerRankingTarjetas(): Observable<any> {
    return this.http.get<any>(`${this.apiUrl}/tarjetas`);
  }

  obtenerRankingAsistencias(): Observable<any> {
    return this.http.get<any>(`${this.apiUrl}/asistencias`);
  }
}
