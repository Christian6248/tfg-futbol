import { API_FUTVOTE } from '../../environments/api';
import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { AmbitoCompeticion, parametrosAmbito } from './competiciones';

@Injectable({
  providedIn: 'root'
})
export class RankingsService {
  private apiUrl = API_FUTVOTE + 'estadisticas-comunidad';

  constructor(private http: HttpClient) {}

  /**
   * Obtiene el TOP 20 de mejores jugadores admitiendo filtros opcionales
   * @param posicion Filtro por demarcación (ej: 'Attacker', 'Goalkeeper')
   * @param equipo Filtro por nombre de club (ej: 'Osasuna')
   */
  obtenerMejoresJugadores(posicion?: string, equipo?: string, ambito?: AmbitoCompeticion): Observable<any> {
    let params = parametrosAmbito(ambito);
    if (posicion) params = params.set('posicion', posicion);
    if (equipo) params = params.set('equipo', equipo);

    return this.http.get<any>(`${this.apiUrl}/jugadores`, { params });
  }

  /**
   * Obtiene el TOP 20 de mejores árbitros de la comunidad
   */
  obtenerMejoresArbitros(ambito?: AmbitoCompeticion): Observable<any> {
    return this.http.get<any>(`${this.apiUrl}/arbitros`, { params: parametrosAmbito(ambito) });
  }

  /**
   * Obtiene el TOP 20 de partidos más espectaculares/mejor puntuados
   */
  obtenerMejoresPartidos(ambito?: AmbitoCompeticion): Observable<any> {
    return this.http.get<any>(`${this.apiUrl}/partidos`, { params: parametrosAmbito(ambito) });
  }

  /**
   * Obtiene el TOP 20 de mejores equipos del campeonato
   */
  obtenerMejoresEquipos(ambito?: AmbitoCompeticion): Observable<any> {
    return this.http.get<any>(`${this.apiUrl}/equipos`, { params: parametrosAmbito(ambito) });
  }

  /**
   * Obtiene el 11 Ideal de la comunidad para una jornada determinada (1-4-3-3)
   * @param jornada Número de jornada (opcional)
   */
  obtenerOnceIdeal(jornada?: number, ambito?: AmbitoCompeticion, ronda?: string): Observable<any> {
    let params = parametrosAmbito(ambito);
    if (jornada) params = params.set('jornada', jornada.toString());
    if (ronda) params = params.set('ronda', ronda);

    return this.http.get<any>(`${this.apiUrl}/once-ideal`, { params });
  }
}
