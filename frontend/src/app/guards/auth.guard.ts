import { Injectable } from '@angular/core';
import { Router, CanActivate } from '@angular/router';

@Injectable({
  providedIn: 'root'
})
export class AuthGuard implements CanActivate {
  constructor(private router: Router) {}

  canActivate(): boolean {
    const idUsuario = localStorage.getItem('id_usuario');

    if (idUsuario) {
      return true;
    }

    // Si es invitado o no está logueado, redirige al login y bloquea la ruta
    this.router.navigate(['/login']);
    return false;
  }
}