import { API_FUTVOTE } from '../../environments/api';
import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { AmbitoCompeticion, parametrosAmbito } from './competiciones';

@Injectable({
  providedIn: 'root',
})
export class Estadisticas {
  private apiUrl = API_FUTVOTE + 'estadisticas';
  private apiPartidosUrl = API_FUTVOTE + 'partidos';

  constructor(private http: HttpClient) {}

  filtrosBusqueda(): Observable<any> {
    return this.http.get<any>(API_FUTVOTE + 'busqueda/filtros');
  }

  buscarEntidades(tipo: 'equipos' | 'jugadores', filtros: Record<string, string>): Observable<any> {
    return this.http.get<any>(API_FUTVOTE + 'busqueda/' + tipo, { params: filtros });
  }

  obtenerRankingGoleadores(ambito?: AmbitoCompeticion): Observable<any> {
    return this.http.get<any>(`${this.apiUrl}/goleadores`, { params: parametrosAmbito(ambito) });
  }

  obtenerRankingTarjetas(ambito?: AmbitoCompeticion): Observable<any> {
    return this.http.get<any>(`${this.apiUrl}/tarjetas`, { params: parametrosAmbito(ambito) });
  }

  obtenerRankingAsistencias(ambito?: AmbitoCompeticion): Observable<any> {
    return this.http.get<any>(`${this.apiUrl}/asistencias`, { params: parametrosAmbito(ambito) });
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
    ambito?: AmbitoCompeticion;
    ronda?: string;
  }): Observable<any> {
    
    // Construcción base de parámetros obligatorios
    let params = parametrosAmbito(filtros.ambito)
      .set('jornada', filtros.jornada)
      .set('equipo', filtros.equipo)
      .set('tipo', filtros.tipo)
      .set('posicion', filtros.posicion)
      .set('estadoPartido', filtros.estadoPartido)
      .set('equipoId', filtros.equipoId);
    if (filtros.ronda) params = params.set('ronda', filtros.ronda);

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
