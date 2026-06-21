import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

@Injectable({
  providedIn: 'root',
})
export class Estadisticas {
  private apiUrl = 'http://localhost:4000/api/estadisticas';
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
    ultimoId?: string; // Parámetro opcional para el cursor
    limite?: number;   // Parámetro opcional para el tamaño de tanda
  }): Observable<any> {
    
    // Construcción base de parámetros obligatorios
    let params = new HttpParams()
      .set('jornada', filtros.jornada)
      .set('equipo', filtros.equipo)
      .set('tipo', filtros.tipo)
      .set('posicion', filtros.posicion)
      .set('estadoPartido', filtros.estadoPartido)
      .set('equipoId', filtros.equipoId);

    // Adjuntar cursores condicionalmente si vienen informados desde el componente
    if (filtros.ultimoId) {
      params = params.set('ultimoId', filtros.ultimoId);
    }
    if (filtros.limite) {
      params = params.set('limite', filtros.limite.toString());
    }

    return this.http.get<any>(`${this.apiPartidosUrl}/buscar`, { params });
  }
}