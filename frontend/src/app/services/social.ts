import { API_FUTVOTE } from '../../environments/api';
import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface EntradaFeed {
  id: string; autor: string; id_usuario: string; id_partido: number; jornada: number | null; ronda?: string | null;
  fecha: string; updated_at: string | null; local: string; visitante: string; estado?: number | null;
  nota_media?: number | null;
  logo_local?: string | null; logo_visitante?: string | null;
  goles_local: number | null; goles_visitante: number | null;
  nota_partido: number | null; nota_arbitro: number | null;
  mvp: { id_participacion: number; nombre: string } | null;
  jugadores: { id_participacion?: number; nombre: string; nota: number }[];
}
export interface ClubSocial { id_equipo: number; nombre: string; logo_url?: string | null; }
export interface PerfilSocial {
  id_usuario: string; nickname: string; siguiendo: boolean;
  id_equipo_favorito?: number | null; club?: ClubSocial | null; mismo_club?: boolean;
}
export interface PerfilPublico extends PerfilSocial {
  id_equipo_favorito: number | null; propio: boolean; actividad: EntradaFeed[]; hayMas?: boolean;
}
export interface ClasificadoPerfil { id: number; nombre: string; nota: number; votos?: number; id_equipo?: number; logo_url?: string | null;
  mediaJugadores?: number | null; jugadoresVotados?: number; mediaComunidad?: number | null; votosComunidad?: number; }
export interface EstadisticasPerfil {
  partidos: number; jugadores: number; arbitros: number;
  mediaPartidos: number | null; mediaJugadores: number | null; mediaArbitros: number | null;
  topPartidos: ClasificadoPerfil[]; topJugadores: ClasificadoPerfil[]; topClubes: ClasificadoPerfil[];
  sesgo?: { mediaFavorito: number; mediaResto: number; indice: number; etiqueta: string; votosFavorito: number; votosResto: number } | null;
}
export interface ComparacionCriterios {
  cantidad: number; suma: number; media: number | null;
  categorias: { tipo: 'partidos' | 'arbitros' | 'jugadores'; cantidad: number; suma: number; media: number }[];
}
export interface JugadorValoracion {
  id_participacion: number; id_equipo: number; nombre: string; posicion: string | null;
  grid: string | null; titular: boolean; nota: number | null;
  goles?: number; asistencias?: number; amarillas?: number; rojas?: number;
}
export interface DetalleValoracion {
  id: string; autor: string; id_partido: number; jornada: number | null; ronda?: string | null; local: string; visitante: string;
  id_equipo_local: number; id_equipo_visitante: number; estado?: number | null;
  goles_local: number | null; goles_visitante: number | null;
  fecha?: string; nota_media?: number | null; logo_local?: string | null; logo_visitante?: string | null;
  nota_partido: number | null; nota_arbitro: number | null; id_participacion_mvp: number | null;
  jugadores: JugadorValoracion[];
}

@Injectable({ providedIn: 'root' })
export class SocialService {
  private url = API_FUTVOTE + 'social';
  constructor(private http: HttpClient) {}
  feed(offset = 0, seguidos = false): Observable<{ datos: EntradaFeed[] }> {
    return this.http.get<{ datos: EntradaFeed[] }>(this.url + '/feed', { params: new HttpParams().set('offset', offset).set('limite', 20).set('seguidos', seguidos) });
  }
  perfil(id: string, offset = 0): Observable<{ datos: PerfilPublico }> {
    return this.http.get<{ datos: PerfilPublico }>(this.url + '/perfil/' + encodeURIComponent(id), { params: { offset } });
  }
  estadisticas(id: string): Observable<{ datos: EstadisticasPerfil }> {
    return this.http.get<{ datos: EstadisticasPerfil }>(this.url + '/perfil/' + encodeURIComponent(id) + '/estadisticas');
  }
  comparar(id: string): Observable<{ datos: ComparacionCriterios }> {
    return this.http.get<{ datos: ComparacionCriterios }>(this.url + '/comparar/' + encodeURIComponent(id));
  }
  buscar(q = '', offset = 0): Observable<{ datos: PerfilSocial[]; hayMas: boolean; total: number }> {
    return this.http.get<{ datos: PerfilSocial[]; hayMas: boolean; total: number }>(this.url + '/perfiles', { params: { q, offset } });
  }
  siguiendo(offset = 0): Observable<{ datos: PerfilSocial[]; total: number; hayMas: boolean }> {
    return this.http.get<{ datos: PerfilSocial[]; total: number; hayMas: boolean }>(this.url + '/siguiendo', { params: { offset } });
  }
  seguidores(offset = 0): Observable<{ datos: PerfilSocial[]; total: number; hayMas: boolean }> {
    return this.http.get<{ datos: PerfilSocial[]; total: number; hayMas: boolean }>(this.url + '/seguidores', { params: { offset } });
  }
  resumenRed(): Observable<{ datos: { seguidores: number; siguiendo: number } }> {
    return this.http.get<{ datos: { seguidores: number; siguiendo: number } }>(this.url + '/red/resumen');
  }
  detalle(id: string): Observable<{ datos: DetalleValoracion }> {
    return this.http.get<{ datos: DetalleValoracion }>(this.url + '/valoracion/' + encodeURIComponent(id));
  }
  seguir(id: string, seguir: boolean): Observable<{ siguiendo: boolean }> {
    return seguir ? this.http.post<{ siguiendo: boolean }>(this.url + '/seguir/' + id, {})
      : this.http.delete<{ siguiendo: boolean }>(this.url + '/seguir/' + id);
  }
}
