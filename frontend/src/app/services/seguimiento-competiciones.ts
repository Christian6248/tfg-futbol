import { Injectable, signal } from '@angular/core';
import { finalize, Observable, tap } from 'rxjs';
import { AuthService } from './auth';
import { InicioService } from './inicio';

@Injectable({ providedIn: 'root' })
export class SeguimientoCompeticiones {
  readonly ids = signal<number[]>([]);
  readonly cargando = signal(false);
  readonly guardando = signal(false);
  readonly error = signal('');
  private cuenta: string | null = null;
  private cargado = false;
  private version = 0;
  constructor(private inicio: InicioService, private auth: AuthService) {}

  sincronizar(ids: number[]): void {
    ++this.version;
    this.cuenta = this.auth.obtenerIdUsuario() || 'invitado';
    this.ids.set([...ids]); this.cargado = true; this.cargando.set(false); this.error.set('');
  }

  cargar(): void {
    const cuenta = this.auth.obtenerIdUsuario() || 'invitado';
    if (this.cuenta === cuenta && !this.error() && (this.cargado || this.cargando())) return;
    this.cuenta = cuenta; this.cargado = false;
    const version = ++this.version;
    this.ids.set([]); this.error.set(''); this.cargando.set(true);
    this.inicio.obtenerPreferencias().subscribe({
      next: r => {
        if (version !== this.version) return;
        this.ids.set(r.seguidas); this.cargado = true; this.cargando.set(false);
      },
      error: () => {
        if (version !== this.version) return;
        this.cargando.set(false); this.error.set('No se pudieron cargar las competiciones seguidas.');
      }
    });
  }
  seguir(id: number): void {
    if (!this.cargado || this.guardando() || this.ids().length >= 30 && !this.ids().includes(id)) return;
    const ids = this.ids().includes(id) ? this.ids().filter(n => n !== id) : [...this.ids(), id];
    this.guardar(ids).subscribe({ error: () => {} });
  }
  guardar(ids: number[]): Observable<void> {
    const cuenta = this.cuenta;
    this.guardando.set(true); this.error.set('');
    return this.inicio.guardar(ids).pipe(
      tap({
        next: () => { if (cuenta === this.cuenta) { this.ids.set([...ids]); this.cargado = true; } },
        error: () => this.error.set('No se pudieron guardar las competiciones.')
      }),
      finalize(() => this.guardando.set(false))
    );
  }
}
