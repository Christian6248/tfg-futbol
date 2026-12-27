import { Injectable } from '@angular/core';
import { Router, CanActivate, UrlTree, ActivatedRouteSnapshot, RouterStateSnapshot } from '@angular/router';
import { AuthService } from '../services/auth';

@Injectable({ providedIn: 'root' })
export class AuthGuard implements CanActivate {
  constructor(private auth: AuthService, private router: Router) {}

  canActivate(_ruta?: ActivatedRouteSnapshot, estado?: RouterStateSnapshot): boolean | UrlTree {
    if (this.auth.isSessionActive() || this.auth.esInvitado() || this.auth.esDemo()) return true;
    const invitacion = estado?.url.match(/^\/app\/retos#invitar=([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i);
    return invitacion ? this.router.createUrlTree(['/login'], { fragment: 'invitar=' + invitacion[1] })
      : this.router.createUrlTree(['/login']);
  }
}
