import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { catchError, combineLatest, distinctUntilChanged, map, of, startWith, Subject, switchMap, tap } from 'rxjs';
import { PerfilSocial, SocialService } from '../../services/social';
import { AuthService } from '../../services/auth';

type ListaRed = 'seguidores' | 'siguiendo';
const TAMANO = 20;

@Component({
  selector: 'app-red-detalle', standalone: true, imports: [RouterLink],
  templateUrl: './red-detalle.html', styleUrl: './red-detalle.css', changeDetection: ChangeDetectionStrategy.Eager
})
export class RedDetalle implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly social = inject(SocialService);
  private readonly destroyRef = inject(DestroyRef);
  readonly ejemplo = inject(AuthService).esDemo();
  private readonly recargas = new Subject<number>();
  private numeroRecarga = 0;
  readonly pendientes = new Set<string>();
  lista: ListaRed = 'seguidores';
  pagina = 1;
  personas: PerfilSocial[] = [];
  total = 0;
  cargando = true;
  error = false;
  aviso = '';
  get paginas(): number { return Math.max(1, Math.ceil(this.total / TAMANO)); }

  ngOnInit(): void {
    combineLatest([this.route.paramMap, this.route.queryParamMap, this.recargas.pipe(startWith(0))]).pipe(
      map(([parametros, consulta, recarga]) => {
        const lista = parametros.get('lista');
        const numero = Number(consulta.get('pagina') || 1);
        return { lista: (lista === 'siguiendo' ? 'siguiendo' : 'seguidores') as ListaRed,
          pagina: Number.isSafeInteger(numero) && numero > 0 && numero <= 5001 ? numero : 1, recarga };
      }),
      distinctUntilChanged((a, b) => a.lista === b.lista && a.pagina === b.pagina && a.recarga === b.recarga),
      tap(({ lista, pagina }) => {
        this.lista = lista; this.pagina = pagina; this.personas = []; this.cargando = true; this.error = false;
      }),
      switchMap(({ lista, pagina }) => (lista === 'seguidores' ? this.social.seguidores((pagina - 1) * TAMANO)
        : this.social.siguiendo((pagina - 1) * TAMANO)).pipe(catchError(() => of(null)))),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe(res => {
      this.cargando = false;
      if (!res) { this.error = true; return; }
      this.total = res.total;
      if (this.pagina > this.paginas) { this.irPagina(this.paginas, true); return; }
      this.personas = res.datos;
    });
  }
  recargar(): void { this.recargas.next(++this.numeroRecarga); }
  irPagina(pagina: number, reemplazar = false): void {
    if (pagina < 1) return;
    void this.router.navigate([], { relativeTo: this.route, queryParams: pagina === 1 ? {} : { pagina }, replaceUrl: reemplazar });
  }
  seguir(persona: PerfilSocial): void {
    if (this.pendientes.has(persona.id_usuario)) return;
    this.pendientes.add(persona.id_usuario); this.aviso = '';
    this.social.seguir(persona.id_usuario, !persona.siguiendo).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => {
        persona.siguiendo = res.siguiendo;
        this.pendientes.delete(persona.id_usuario);
        this.aviso = res.siguiendo ? 'Ahora sigues a ' + persona.nickname + '.' : 'Has dejado de seguir a ' + persona.nickname + '.';
        if (this.lista === 'siguiendo' && !res.siguiendo) this.recargar();
      },
      error: () => { this.pendientes.delete(persona.id_usuario); this.aviso = 'No se pudo actualizar el seguimiento.'; }
    });
  }
}
