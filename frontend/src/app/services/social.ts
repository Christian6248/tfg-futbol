import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface EntradaFeed {
  id: string; autor: string; id_usuario: string; id_partido: number; jornada: number;
  fecha: string; updated_at: string | null; local: string; visitante: string; estado?: number | null;
  logo_local?: string | null; logo_visitante?: string | null;
  goles_local: number | null; goles_visitante: number | null;
  nota_partido: number | null; nota_arbitro: number | null;
  mvp: { id_participacion: number; nombre: string } | null;
  jugadores: { id_participacion?: number; nombre: string; nota: number }[];
}
export interface PerfilSocial { id_usuario: string; nickname: string; siguiendo: boolean; }
export interface PerfilPublico extends PerfilSocial {
  id_equipo_favorito: number | null; propio: boolean; actividad: EntradaFeed[];
}
export interface JugadorValoracion {
  id_participacion: number; id_equipo: number; nombre: string; posicion: string | null;
  grid: string | null; titular: boolean; nota: number | null;
  goles?: number; asistencias?: number; amarillas?: number; rojas?: number;
}
export interface DetalleValoracion {
  id: string; autor: string; id_partido: number; jornada: number; local: string; visitante: string;
  id_equipo_local: number; id_equipo_visitante: number; estado?: number | null;
  goles_local: number | null; goles_visitante: number | null;
  nota_partido: number | null; nota_arbitro: number | null; id_participacion_mvp: number | null;
  jugadores: JugadorValoracion[];
}

@Injectable({ providedIn: 'root' })
export class SocialService {
  private url = 'http://localhost:4000/api/social';
  constructor(private http: HttpClient) {}
  feed(offset = 0, seguidos = false): Observable<{ datos: EntradaFeed[] }> {
    return this.http.get<{ datos: EntradaFeed[] }>(this.url + '/feed', { params: new HttpParams().set('offset', offset).set('limite', 20).set('seguidos', seguidos) });
  }
  perfil(id: string): Observable<{ datos: PerfilPublico }> {
    return this.http.get<{ datos: PerfilPublico }>(this.url + '/perfil/' + encodeURIComponent(id));
  }
  buscar(q: string): Observable<{ datos: PerfilSocial[] }> {
    return this.http.get<{ datos: PerfilSocial[] }>(this.url + '/perfiles', { params: { q } });
  }
  detalle(id: string): Observable<{ datos: DetalleValoracion }> {
    return this.http.get<{ datos: DetalleValoracion }>(this.url + '/valoracion/' + encodeURIComponent(id));
  }
  seguir(id: string, seguir: boolean): Observable<{ siguiendo: boolean }> {
    return seguir ? this.http.post<{ siguiendo: boolean }>(this.url + '/seguir/' + id, {})
      : this.http.delete<{ siguiendo: boolean }>(this.url + '/seguir/' + id);
  }
}
