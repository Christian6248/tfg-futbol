import { API_FUTVOTE } from '../../environments/api';
import { HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { map } from 'rxjs';

const ESCUDOS = new Set([529, 530, 531, 532, 533, 536, 538, 540, 541, 543, 546, 547, 548, 720, 723, 724, 727, 728, 797, 798]);

function usarEscudosLocales(valor: unknown): unknown {
  if (typeof valor === 'string') {
    const id = /^https:\/\/media\.api-sports\.io\/football\/teams\/(\d+)\.png$/.exec(valor)?.[1];
    return id && ESCUDOS.has(Number(id)) ? '/escudos/' + id + '.png' : valor;
  }
  if (Array.isArray(valor)) return valor.map(usarEscudosLocales);
  if (valor && typeof valor === 'object') {
    return Object.fromEntries(Object.entries(valor).map(([k, v]) => [k, usarEscudosLocales(v)]));
  }
  return valor;
}

export const escudosInterceptor: HttpInterceptorFn = (req, next) => next(req).pipe(
  map(evento => evento instanceof HttpResponse && evento.body && req.url.startsWith(API_FUTVOTE)
    ? evento.clone({ body: usarEscudosLocales(evento.body) }) : evento)
);
