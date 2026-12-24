import { API_FUTVOTE } from '../../environments/api';
import { almacenamiento } from './almacenamiento';
import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, Subject, filter } from 'rxjs';
import { NavigationEnd, Router } from '@angular/router';

@Injectable({
  providedIn: 'root',
})
export class VotacionesService {
  private apiUrl = API_FUTVOTE + 'votaciones';
  private partidosUrl = API_FUTVOTE + 'partidos';

  public syncSuccess$ = new Subject<number>();

  constructor(private http: HttpClient, private router: Router) {
    if (typeof window !== 'undefined') {
      if (window.location.pathname === '/probar-puntuacion') {
        const salida = this.router.events.pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd && !e.urlAfterRedirects.startsWith('/probar-puntuacion')))
          .subscribe(() => { salida.unsubscribe(); if (navigator.onLine) this.sincronizarVotosPendientes(); });
      }
      window.addEventListener('online', () => {
        this.sincronizarVotosPendientes();
      });
      if (navigator.onLine) {
        this.sincronizarVotosPendientes();
      }
    }
  }

  sincronizarVotosPendientes(): void {
    if (typeof window === 'undefined') return;
    if (window.location.pathname === '/probar-puntuacion') return;
    try {
      const queue = JSON.parse(almacenamiento().getItem('votos_offline') || '[]');
      if (queue.length === 0) return;

      console.log('Sincronizando votos guardados en local...');
      this.procesarColaSecuencial(queue);
    } catch (e) {
      console.error('Error al sincronizar votos offline:', e);
    }
  }

  private procesarColaSecuencial(queue: any[]): void {
    if (queue.length === 0) {
      if (typeof window !== 'undefined') {
        almacenamiento().setItem('votos_offline', JSON.stringify([]));
      }
      return;
    }

    const item = queue[0];
    const { payloadJugadores, datosVoto } = item;

    const guardarGlobal = () => {
      if (datosVoto.omitir_global) {
        this.syncSuccess$.next(datosVoto.id_partido);
        queue.shift();
        this.procesarColaSecuencial(queue);
        return;
      }
      this.votarPartidoGlobal(datosVoto).subscribe({
        next: () => {
          this.syncSuccess$.next(datosVoto.id_partido);
          queue.shift();
          this.procesarColaSecuencial(queue);
        },
        error: (err) => {
          console.error('Error al sincronizar voto global:', err);
          if (err.status === 0) {
            if (typeof window !== 'undefined') {
              almacenamiento().setItem('votos_offline', JSON.stringify(queue));
            }
          } else {
            queue.shift();
            this.procesarColaSecuencial(queue);
          }
        }
      });
    };

    if (payloadJugadores && payloadJugadores.votos && payloadJugadores.votos.length > 0) {
      this.guardarVotosMasivos(payloadJugadores).subscribe({
        next: () => {
          guardarGlobal();
        },
        error: (err) => {
          console.error('Error al sincronizar votos de jugadores:', err);
          if (err.status === 0) {
            if (typeof window !== 'undefined') {
              almacenamiento().setItem('votos_offline', JSON.stringify(queue));
            }
          } else {
            queue.shift();
            this.procesarColaSecuencial(queue);
          }
        }
      });
    } else {
      guardarGlobal();
    }
  }

  obtenerJugadoresPartido(id_partido: number): Observable<any> {
    return this.http.get<any>(`${this.apiUrl}/partido/${id_partido}`);
  }

  guardarVoto(voto: { id_usuario: string; id_participacion: number; nota: number }): Observable<any> {
    return this.http.post<any>(this.apiUrl, voto);
  }

  votarPartidoGlobal(datosVoto: { id_partido: number; id_usuario: string; nota_partido: number | null; nota_arbitro: number | null; id_participacion_mvp?: number | null }): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}/partido`, datosVoto);
  }

  guardarVotosMasivos(datos: any): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}/jugadores/masiva`, datos);
  }

  obtenerVotosPrevios(idUsuario: string, idPartido: number): Observable<any> {
    return this.http.get<any>(`${this.apiUrl}/usuario/${idUsuario}/partido/${idPartido}`);
  }

  obtenerMediasComunidad(idPartido: number): Observable<any> {
    return this.http.get(`${this.partidosUrl}/${idPartido}/medias`);
  }

  obtenerDetallePartido(id_partido: number): Observable<any> {
    return this.http.get<any>(`${this.partidosUrl}/${id_partido}`);
  }
}


