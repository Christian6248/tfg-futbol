import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { map, Observable, of } from 'rxjs';
import { API_FUTVOTE } from '../../environments/api';
import { AuthService } from './auth';
import { almacenamiento } from './almacenamiento';

export interface GrupoInicio {
  tipo: 'club' | 'competicion';
  id: number;
  nombre: string;
  logo_url?: string | null;
  temporada: number | null;
  omitido?: boolean;
  partidos: any[];
}
export interface DatosInicio {
  favorito: { id_equipo: number; nombre: string; logo_url?: string | null } | null;
  seguidas: number[];
  grupos: GrupoInicio[];
}
export interface PreferenciasInicio {
  favorito: { id_equipo: number } | null;
  seguidas: number[];
}

@Injectable({ providedIn: 'root' })
export class InicioService {
  private readonly base = API_FUTVOTE + 'inicio';
  constructor(private http: HttpClient, private auth: AuthService) {}

  private get claveLocal(): string {
    return 'futvote_competiciones_' + (this.auth.esDemo() ? 'demo' : 'invitado');
  }
  private leerLocal(): number[] {
    try {
      const ids = JSON.parse(almacenamiento().getItem(this.claveLocal) || '[]');
      return Array.isArray(ids) ? ids.filter(n => Number.isSafeInteger(n) && n > 0).slice(0, 30) : [];
    } catch { return []; }
  }
  obtener(): Observable<DatosInicio> {
    let params = new HttpParams(), url = this.base;
    if (this.auth.esInvitado()) {
      url += '/publico';
      params = params.set('ids', this.leerLocal().join(','));
      const club = this.auth.obtenerIdEquipoFavorito();
      if (club) params = params.set('club', club);
    }
    return this.http.get<{ datos: DatosInicio }>(url, { params }).pipe(map(r => r.datos));
  }
  obtenerPreferencias(): Observable<PreferenciasInicio> {
    if (this.auth.esDemo() || this.auth.esInvitado()) {
      const id = this.auth.obtenerIdEquipoFavorito();
      return of({ favorito: id ? { id_equipo: id } : null, seguidas: this.leerLocal() });
    }
    return this.http.get<{ datos: PreferenciasInicio }>(this.base + '/preferencias').pipe(map(r => r.datos));
  }
  guardar(ids: number[]): Observable<void> {
    if (this.auth.esDemo() || this.auth.esInvitado()) {
      almacenamiento().setItem(this.claveLocal, JSON.stringify(ids));
      return of(undefined);
    }
    return this.http.put(this.base + '/competiciones', { ids }).pipe(map(() => undefined));
  }
}
