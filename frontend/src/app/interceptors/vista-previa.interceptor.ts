import { HttpInterceptorFn } from '@angular/common/http';
import { throwError } from 'rxjs';
import { demoInterceptor } from '../demo/demo.interceptor';
import { esVistaPrevia } from '../services/almacenamiento';

/** La vista previa nunca envía peticiones al servidor de la aplicación. */
export const vistaPreviaInterceptor: HttpInterceptorFn = (req, next) => {
  if (!esVistaPrevia()) return next(req);
  return demoInterceptor(req, () => throwError(() => new Error('Recurso no disponible en la vista previa.')));
};
