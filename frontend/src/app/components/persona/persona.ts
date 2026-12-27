import { Component, OnDestroy, OnInit, isDevMode, ChangeDetectionStrategy } from '@angular/core';

import { ActivatedRoute, RouterLink } from '@angular/router';
import { Subscription, timeout } from 'rxjs';
import { AuthService } from '../../services/auth';
import { ComparacionCriterios, PerfilPublico, SocialService } from '../../services/social';
import { estadisticasEjemplo, perfilEjemplo, seguirEjemplo } from '../../demo/social-demo';
import { colorNota, superficieNota } from '../../utils/color-nota';
import { resumenFeed } from '../../utils/resumen-feed';
import { etiquetaRonda } from '../../utils/rondas';
import { TarjetaPartido } from '../tarjeta-partido/tarjeta-partido';
import { PartidoSocialPipe } from '../../utils/partido-social';
import { EstadisticasPerfilComponent } from '../estadisticas-perfil/estadisticas-perfil';
import { EstadisticasPerfil } from '../../services/social';
import { EstadoCarga } from '../estado-carga/estado-carga';
import { rangoPerfil } from '../../utils/rangos';

@Component({
  selector: 'app-persona', standalone: true, imports: [RouterLink, TarjetaPartido, PartidoSocialPipe, EstadisticasPerfilComponent, EstadoCarga],
  templateUrl: './persona.html', changeDetection: ChangeDetectionStrategy.Eager,
 styleUrl: './persona.css'
})
export class Persona implements OnInit, OnDestroy {
  perfil: PerfilPublico | null = null;
  estadisticas: EstadisticasPerfil | null = null;
  estadoEstadisticas: 'cargando' | 'listo' | 'error' = 'cargando';
  cargando = false;
  cargandoMas = false;
  pendiente = false;
  ejemplo = false;
  id = '';
  error = '';
  aviso = '';
  comparacion: ComparacionCriterios | null = null;
  mostrandoComparacion = false;
  cargandoComparacion = false;
  errorComparacion = '';
  readonly etiquetasComparacion = { partidos: 'Partidos', arbitros: 'Árbitros', jugadores: 'Jugadores' };
  readonly resumen = resumenFeed;
  readonly colorNota = colorNota;
  readonly superficie = superficieNota;
  readonly etiquetaRonda = etiquetaRonda;
  private rutaSub?: Subscription;
  private solicitud = 0;

  get rango() {
    const e = this.estadisticas;
    return e ? rangoPerfil(e.partidos, e.jugadores, e.arbitros) : null;
  }

  constructor(private route: ActivatedRoute, private social: SocialService, private auth: AuthService) {}
  ngOnInit(): void {
    this.rutaSub = this.route.paramMap.subscribe(params => {
      this.ejemplo = this.route.snapshot.queryParamMap.get('ejemplo') === '1' && (isDevMode() || this.auth.esDemo());
      this.id = params.get('id') || '';
      this.cargar(this.id);
    });
  }
  ngOnDestroy(): void { this.solicitud++; this.rutaSub?.unsubscribe(); }
  cargar(id: string): void {
    const numero = ++this.solicitud;
    this.cargando = true; this.error = ''; this.aviso = ''; this.perfil = null; this.cargandoMas = false;
    this.comparacion = null; this.mostrandoComparacion = false; this.cargandoComparacion = false; this.errorComparacion = '';
    this.cargarEstadisticas(id, numero);
    if (this.ejemplo) {
      this.perfil = perfilEjemplo(id);
      this.cargando = false;
      if (!this.perfil) this.error = 'Este perfil no está disponible.';
      return;
    }
    this.social.perfil(id).pipe(timeout(10000)).subscribe({
      next: res => { if (numero === this.solicitud) { this.perfil = res.datos; this.cargando = false; } },
      error: () => { if (numero === this.solicitud) { this.cargando = false; this.error = 'No se pudo cargar el perfil.'; } }
    });
  }
  cargarEstadisticas(id: string, numero = this.solicitud): void {
    this.estadoEstadisticas = 'cargando'; this.estadisticas = null;
    if (this.ejemplo) {
      this.estadisticas = estadisticasEjemplo(id);
      this.estadoEstadisticas = this.estadisticas ? 'listo' : 'error';
      return;
    }
    this.social.estadisticas(id).pipe(timeout(15000)).subscribe({
      next: res => { if (numero === this.solicitud) { this.estadisticas = res.datos; this.estadoEstadisticas = 'listo'; } },
      error: () => { if (numero === this.solicitud) this.estadoEstadisticas = 'error'; }
    });
  }
  cargarMas(): void {
    const p = this.perfil;
    if (!p || this.cargandoMas || this.ejemplo) return;
    const numero = this.solicitud;
    this.cargandoMas = true; this.aviso = '';
    this.social.perfil(p.id_usuario, p.actividad.length).pipe(timeout(10000)).subscribe({
      next: res => {
        if (numero !== this.solicitud) return;
        p.actividad = [...p.actividad, ...res.datos.actividad]; p.hayMas = res.datos.hayMas; this.cargandoMas = false;
      },
      error: () => { if (numero === this.solicitud) { this.cargandoMas = false; this.aviso = 'No se pudo cargar más actividad.'; } }
    });
  }
  seguir(): void {
    const p = this.perfil;
    if (!p || p.propio || this.pendiente) return;
    this.pendiente = true; this.aviso = '';
    const confirmar = (siguiendo: boolean) => {
      p.siguiendo = siguiendo; this.pendiente = false;
      this.aviso = siguiendo ? 'Ahora sigues a ' + p.nickname + '.' : 'Has dejado de seguir a ' + p.nickname + '.';
    };
    if (this.ejemplo) { confirmar(seguirEjemplo(p.id_usuario, !p.siguiendo)); return; }
    this.social.seguir(p.id_usuario, !p.siguiendo).pipe(timeout(10000)).subscribe({
      next: res => confirmar(res.siguiendo),
      error: () => { this.pendiente = false; this.aviso = 'No se pudo actualizar el seguimiento.'; }
    });
  }
  comparar(): void {
    this.mostrandoComparacion = !this.mostrandoComparacion;
    if (!this.mostrandoComparacion || this.comparacion || this.cargandoComparacion || this.ejemplo) return;
    const numero = this.solicitud;
    this.cargandoComparacion = true; this.errorComparacion = '';
    this.social.comparar(this.id).pipe(timeout(15000)).subscribe({
      next: r => { if (numero === this.solicitud) { this.comparacion = r.datos; this.cargandoComparacion = false; } },
      error: e => {
        if (numero !== this.solicitud) return;
        this.cargandoComparacion = false;
        this.errorComparacion = e?.error?.mensaje || 'No se pudo comparar el criterio.';
      }
    });
  }
}
