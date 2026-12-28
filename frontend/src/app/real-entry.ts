import { Component, inject, ChangeDetectionStrategy } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthService } from './services/auth';

@Component({ selector: 'app-real-entry', changeDetection: ChangeDetectionStrategy.Eager,
 template: '' })
export class RealEntry {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  constructor() {
    if (this.auth.esDemo() || (!this.auth.isSessionActive() && !this.auth.esInvitado())) {
      this.auth.loginComoInvitado();
    }
    const solicitada = this.route.snapshot.queryParamMap.get('seccion');
    const secciones = ['partidos', 'ranking', 'feed', 'buscar', 'competiciones'];
    const destino = solicitada && secciones.includes(solicitada) ? solicitada : 'partidos';
    void this.router.navigate(['/app', destino], { replaceUrl: true });
  }
}
