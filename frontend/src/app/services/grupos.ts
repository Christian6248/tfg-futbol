import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { API_FUTVOTE } from '../../environments/api';

export interface GrupoResumen { id: string; nombre: string; creador: string; miembros: number; puntos: number; }
export interface MiembroGrupo { id: string; nombre: string; puntos: number; }
export interface Pronostico { usuario: string; nombre: string; valor: number; puntos: number | null; ganador: boolean; }
export interface PartidoProximo { id_partido: number; inicio: string; local: string; visitante: string; competicion?: string;
  id_competicion?: number; tieneReto?: boolean; motivo?: 'compartida' | 'propia' | 'grupo' | 'general'; }
export interface CupoRetos { limite: number; restantes: number; desde: string; hasta: string; }
export interface OpcionesReto { partidos: PartidoProximo[]; hayMas: boolean; cupo: CupoRetos; }
export interface Reto {
  id: string; partido: number; inicio: string; local: string; visitante: string; cierre: string; objetivo: number | null; votos: number | null;
  resuelto: boolean; pronosticos: Pronostico[];
}
export interface PersonaInvitable { id: string; nombre: string; club: string | null; logo_url: string | null;
  siguiendo: boolean; seguidor: boolean; estado: 'disponible' | 'pendiente' | 'miembro'; }
export type RelacionInvitacion = 'siguiendo' | 'seguidores' | 'mutuos' | 'comunidad';
export interface InvitablesPaginados { personas: PersonaInvitable[]; hayMas: boolean; }
export interface InvitacionPendiente { id: string; nombre: string; creada_en: string; }
export interface EnlaceGrupo { token: string; caduca_en: string; }
export interface VistaEnlace { grupo: string; nombre: string; creador: string; caduca_en: string; miembro: boolean; }
export interface GrupoDetalle { id: string; nombre: string; creador: string; miembros: MiembroGrupo[]; retos: Reto[];
  pendientes: InvitacionPendiente[]; enlace: EnlaceGrupo | null; }
export interface ListaGrupos { grupos: GrupoResumen[]; invitaciones: { id: string; nombre: string; creador: string }[]; }
export interface RetoPersonal {
  id:string; grupo:string; nombreGrupo:string; local:string; visitante:string; inicio:string; cierre:string;
  estado:'pendiente' | 'pronosticado' | 'esperando' | 'resuelto'; valor:number | null; puntos:number | null; objetivo:number | null;
}

@Injectable({ providedIn: 'root' })
export class GruposService {
  constructor(private http: HttpClient) {}
  accion<T>(accion: string, datos: Record<string, unknown> = {}): Observable<{ datos: T }> {
    return this.http.post<{ datos: T }>(API_FUTVOTE + 'grupos/accion', { accion, datos });
  }
}
