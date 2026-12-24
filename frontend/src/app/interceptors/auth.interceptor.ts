import { inject } from '@angular/core';
import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { catchError, switchMap, throwError } from 'rxjs';
import { almacenamiento } from '../services/almacenamiento';
import { SesionHttp } from '../services/sesion-http';
import { API_FUTVOTE } from '../../environments/api';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith(API_FUTVOTE)) return next(req);
  const solicitud = req.clone({ withCredentials: true });
  const sesion = inject(SesionHttp);
  const rutaAcceso = /\/auth\/(?:login|registro|sesion|logout)(?:\?|$)/.test(req.url);
  return next(solicitud).pipe(catchError((error: HttpErrorResponse) => {
    if (error.status !== 401 || rutaAcceso || almacenamiento().getItem('futvote_sesion') !== 'true') {
      return throwError(() => error);
    }
    return sesion.renovar().pipe(switchMap(() => next(solicitud)));
  }));
};
