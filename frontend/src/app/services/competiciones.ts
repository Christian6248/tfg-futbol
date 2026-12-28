import { API_FUTVOTE } from '../../environments/api';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable, shareReplay } from 'rxjs';
import type { OpcionSelect } from '../components/custom-select/custom-select';
import type { FichaCompeticion } from '../utils/clasificacion-competicion';

export interface AmbitoCompeticion { competicion: number | null; temporada: number | null; }
export interface Temporada { temporada: number; fecha_inicio: string | null; fecha_fin: string | null; }
export interface Competicion {
  id_competicion: number; nombre: string; pais: string; categoria: string; temporadas: Temporada[];
}
export interface CatalogoCompeticiones {
  disponible: boolean; competiciones: Competicion[]; haySinAsignar: boolean;
  predeterminado: AmbitoCompeticion | null;
}

export function parametrosAmbito(ambito?: AmbitoCompeticion): HttpParams {
  if (!ambito) return new HttpParams();
  if (ambito.competicion == null) return new HttpParams().set('ambito', 'legado');
  let params = new HttpParams().set('competicion', String(ambito.competicion));
  if (ambito.temporada != null) params = params.set('temporada', String(ambito.temporada));
  return params;
}

@Injectable({ providedIn: 'root' })
export class CompeticionesService {
  private readonly catalogo$: Observable<CatalogoCompeticiones>;
  seleccion?: AmbitoCompeticion;

  constructor(private http: HttpClient) {
    this.catalogo$ = http.get<CatalogoCompeticiones>(API_FUTVOTE + 'competiciones')
      .pipe(shareReplay({ bufferSize: 1, refCount: false }));
  }

  obtenerCatalogo(): Observable<CatalogoCompeticiones> { return this.catalogo$; }
  obtenerFicha(id: number, temporada: number): Observable<{ datos: FichaCompeticion }> {
    return this.http.get<{ datos: FichaCompeticion }>(API_FUTVOTE + 'competiciones/' + id + '/temporadas/' + temporada);
  }
  obtenerRondas(ambito: AmbitoCompeticion): Observable<{ rondas: OpcionSelect[] }> {
    return this.http.get<{ rondas: OpcionSelect[] }>(API_FUTVOTE + 'competiciones/rondas',
      { params: parametrosAmbito(ambito) });
  }
}
