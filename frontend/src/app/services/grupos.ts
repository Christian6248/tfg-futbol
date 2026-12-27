import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { API_FUTVOTE } from '../../environments/api';

export interface GrupoResumen { id: string; nombre: string; creador: string; miembros: number; puntos: number; }
export interface MiembroGrupo { id: string; nombre: string; puntos: number; }
export interface Pronostico { usuario: string; nombre: string; valor: number; puntos: number | null; ganador: boolean; }
export interface PartidoProximo { id_partido: number; inicio: string; local: string; visitante: string; competicion?: string; }
export interface Reto {
  id: string; partido: number; inicio: string; local: string; visitante: string; cierre: string; objetivo: number | null; votos: number | null;
  resuelto: boolean; pronosticos: Pronostico[];
}
export interface GrupoDetalle { id: string; nombre: string; creador: string; miembros: MiembroGrupo[]; retos: Reto[]; }
export interface ListaGrupos { grupos: GrupoResumen[]; invitaciones: { id: string; nombre: string }[]; }

@Injectable({ providedIn: 'root' })
export class GruposService {
  constructor(private http: HttpClient) {}
  accion<T>(accion: string, datos: Record<string, unknown> = {}): Observable<{ datos: T }> {
    return this.http.post<{ datos: T }>(API_FUTVOTE + 'grupos/accion', { accion, datos });
  }
}
