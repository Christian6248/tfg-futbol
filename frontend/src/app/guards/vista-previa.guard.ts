import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { esVistaPrevia } from '../services/almacenamiento';

/** La vista previa se limita a pantallas de demostración. */
export const soloAplicacionReal: CanActivateFn = () =>
  esVistaPrevia() ? inject(Router).createUrlTree(['/app/feed']) : true;
