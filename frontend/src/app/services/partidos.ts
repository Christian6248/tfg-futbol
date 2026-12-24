import { API_FUTVOTE } from '../../environments/api';
import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { AmbitoCompeticion, parametrosAmbito } from './competiciones';

@Injectable({
  providedIn: 'root',
})
export class Partidos {
  private apiUrl = API_FUTVOTE + 'partidos';

  constructor(private http: HttpClient) {}

  obtenerPartidos(ambito?: AmbitoCompeticion): Observable<any> {
    return this.http.get<any>(this.apiUrl, { params: parametrosAmbito(ambito) });
  }
}
