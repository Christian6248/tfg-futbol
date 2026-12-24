import { Injectable } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { catchError, finalize, Observable, of, shareReplay, switchMap, tap, throwError } from 'rxjs';
import { limpiarPerfilSesion, guardarPerfilSesion } from './sesion-local';
import { API_FUTVOTE } from '../../environments/api';

@Injectable({ providedIn: 'root' })
export class SesionHttp {
  private renovacion$?: Observable<any>;
  private cierre$?: Observable<unknown>;
  private cerrando = false;
  constructor(private http: HttpClient) {}

  renovar(): Observable<any> {
    if (this.cerrando) return throwError(() => new Error('La sesión se está cerrando.'));
    if (!this.renovacion$) {
      this.renovacion$ = this.http.post<any>(API_FUTVOTE + 'auth/sesion', {}).pipe(
        tap(res => { if (!this.cerrando && res.datos?.id) guardarPerfilSesion(res.datos); }),
        catchError((error: HttpErrorResponse) => {
          if (error.status === 401) limpiarPerfilSesion();
          return throwError(() => error);
        }),
        finalize(() => { this.renovacion$ = undefined; }), shareReplay({ bufferSize: 1, refCount: false })
      );
    }
    return this.renovacion$;
  }

  cerrar(): void {
    if (this.cierre$) return;
    this.cerrando = true;
    const pendiente = this.renovacion$ || of(null);
    this.cierre$ = pendiente.pipe(catchError(() => of(null)),
      switchMap(() => this.http.post(API_FUTVOTE + 'auth/logout', {})),
      catchError(() => of(null)), finalize(() => {
        this.cierre$ = undefined; this.cerrando = false;
      }),
      shareReplay({ bufferSize: 1, refCount: false })
    );
    this.cierre$.subscribe();
  }

  trasCierre<T>(operacion: () => Observable<T>): Observable<T> {
    return (this.cierre$ || of(null)).pipe(switchMap(() => operacion()));
  }
}
