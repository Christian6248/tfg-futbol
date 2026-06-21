import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class RankingsService {
  private apiUrl = 'http://localhost:4000/api/estadisticas-comunidad';

  constructor(private http: HttpClient) {}

  /**
   * Obtiene el TOP 20 de mejores jugadores admitiendo filtros opcionales
   * @param posicion Filtro por demarcación (ej: 'Attacker', 'Goalkeeper')
   * @param equipo Filtro por nombre de club (ej: 'Osasuna')
   */
  obtenerMejoresJugadores(posicion?: string, equipo?: string): Observable<any> {
    let params = new HttpParams();
    if (posicion) params = params.set('posicion', posicion);
    if (equipo) params = params.set('equipo', equipo);

    return this.http.get<any>(`${this.apiUrl}/jugadores`, { params });
  }

  /**
   * Obtiene el TOP 20 de mejores árbitros de la comunidad
   */
  obtenerMejoresArbitros(): Observable<any> {
    return this.http.get<any>(`${this.apiUrl}/arbitros`);
  }

  /**
   * Obtiene el TOP 20 de partidos más espectaculares/mejor puntuados
   */
  obtenerMejoresPartidos(): Observable<any> {
    return this.http.get<any>(`${this.apiUrl}/partidos`);
  }

  /**
   * Obtiene el TOP 20 de mejores equipos del campeonato
   */
  obtenerMejoresEquipos(): Observable<any> {
    return this.http.get<any>(`${this.apiUrl}/equipos`);
  }
}