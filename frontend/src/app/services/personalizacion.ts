import { HttpClient } from '@angular/common/http';
import { computed, Injectable, signal } from '@angular/core';
import { API_FUTVOTE } from '../../environments/api';
import { AuthService } from './auth';
import { TemaService } from './tema';
import { Subscription } from 'rxjs';
import { EstadoPersonalizacion, PREFERENCIAS_INICIALES, PreferenciasPersonalizacion } from '../utils/catalogo-personalizacion';

@Injectable({ providedIn: 'root' })
export class PersonalizacionService {
  readonly puntos = signal(0);
  readonly ilimitados = signal(false);
  readonly cargando = signal(false);
  readonly guardando = signal(false);
  readonly error = signal('');
  readonly estadoSaldo = signal<'sin_sesion' | 'cargando' | 'listo' | 'error'>('sin_sesion');
  readonly etiquetaSaldo = computed(() => {
    switch (this.estadoSaldo()) {
      case 'cargando': return 'Cargando puntos…';
      case 'error': return 'Puntos no disponibles';
      case 'sin_sesion': return 'Sin sesión';
      case 'listo': return this.ilimitados() ? 'Puntos ilimitados' : `${this.puntos()} puntos`;
    }
  });
  private cuenta: string | null = null;
  private carga?: Subscription;
  private guardado?: Subscription;
  constructor(private http: HttpClient, private auth: AuthService, public tema: TemaService) {}

  sincronizarCuenta(forzar = false): void {
    const id = this.auth.isSessionActive() && !this.auth.esDemo() ? this.auth.obtenerIdUsuario() : null;
    if (id === this.cuenta && !forzar && this.estadoSaldo() !== 'error') return;
    const anterior = this.cuenta;
    this.carga?.unsubscribe(); this.guardado?.unsubscribe();
    this.cuenta = id; this.puntos.set(0); this.ilimitados.set(false); this.error.set(''); this.guardando.set(false); this.cargando.set(false);
    if (!id) {
      this.estadoSaldo.set('sin_sesion');
      if (anterior) this.tema.establecer(PREFERENCIAS_INICIALES);
      return;
    }
    this.cargando.set(true);
    this.estadoSaldo.set('cargando');
    this.carga = this.http.post<{ datos: EstadoPersonalizacion }>(API_FUTVOTE + 'personalizacion/accion', { accion: 'obtener' })
      .subscribe({
        next: r => { this.puntos.set(r.datos.puntos); this.ilimitados.set(r.datos.ilimitados === true); this.tema.establecer(r.datos.preferencias); this.cargando.set(false); this.estadoSaldo.set('listo'); },
        error: () => { this.cargando.set(false); this.estadoSaldo.set('error'); this.error.set('No se pudo cargar tu personalización.'); }
      });
  }

  guardar(preferencias: PreferenciasPersonalizacion): void {
    if (this.guardando()) return;
    this.error.set('');
    if (this.auth.isSessionActive() && !this.auth.esDemo() && this.estadoSaldo() !== 'listo') {
      if (!this.cargando()) this.sincronizarCuenta();
      this.error.set('Espera a que se cargue tu cuenta e inténtalo de nuevo.'); return;
    }
    if (!this.cuenta) { this.tema.establecer(preferencias); return; }
    this.guardando.set(true);
    this.guardado = this.http.post<{ datos: EstadoPersonalizacion }>(API_FUTVOTE + 'personalizacion/accion',
      { accion: 'guardar', preferencias }).subscribe({
      next: r => { this.puntos.set(r.datos.puntos); this.ilimitados.set(r.datos.ilimitados === true); this.tema.establecer(r.datos.preferencias); this.guardando.set(false); },
      error: e => { this.guardando.set(false); this.error.set(e.error?.mensaje || 'No se pudo guardar la personalización.'); }
    });
  }

  alternar(): void {
    const actual = this.tema.preferencias();
    this.guardar({ ...actual, tema: this.tema.tema() === 'oscuro' ? 'claro' : 'oscuro' });
  }

  actualizarPuntos(): void {
    if (!this.cuenta || this.estadoSaldo() === 'error') { this.sincronizarCuenta(); return; }
    if (this.cargando() || this.guardando()) return;
    const cuenta = this.cuenta;
    this.http.post<{ datos: EstadoPersonalizacion }>(API_FUTVOTE + 'personalizacion/accion', { accion: 'obtener' })
      .subscribe({ next: r => { if (this.cuenta === cuenta) { this.puntos.set(r.datos.puntos); this.ilimitados.set(r.datos.ilimitados === true); } }, error: () => {} });
  }

  puedeUsar(puntos: number): boolean { return this.ilimitados() || this.puntos() >= puntos; }
}
