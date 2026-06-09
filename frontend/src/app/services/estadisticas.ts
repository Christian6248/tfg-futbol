import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

@Injectable({
  providedIn: 'root',
})
export class Estadisticas {
  // Base para rankings
  private apiUrl = 'http://localhost:4000/api/estadisticas';
  // Base para partidos/búsquedas
  private apiPartidosUrl = 'http://localhost:4000/api/partidos';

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

  obtenerPartidosFiltradosAvanzado(filtros: {
    jornada: string;
    equipo: string;
    tipo: string;
    posicion: string;
    estadoPartido: string;
    equipoId: string;
  }): Observable<any> {
    const url = `${this.apiPartidosUrl}/buscar?jornada=${filtros.jornada}&equipo=${filtros.equipo}&tipo=${filtros.tipo}&posicion=${filtros.posicion}&estadoPartido=${filtros.estadoPartido}`;
    return this.http.get<any>(url);
  }
}