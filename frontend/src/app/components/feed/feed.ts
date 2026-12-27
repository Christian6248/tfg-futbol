import { Component, OnDestroy, OnInit, isDevMode, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { EntradaFeed, PerfilSocial, SocialService } from '../../services/social';
import { AuthService } from '../../services/auth';
import { buscarEjemplo, comunidadEjemplo, feedEjemplo, restaurarEjemplos, seguirEjemplo, siguiendoEjemplo } from '../../demo/social-demo';
import { Subscription, timeout } from 'rxjs';
import { colorNota, fondoNota, superficieNota, textoNota } from '../../utils/color-nota';
import { resumenFeed } from '../../utils/resumen-feed';
import { etiquetaRonda } from '../../utils/rondas';
import { estadoPartido, etiquetasEstado } from '../estado-partido/estado-partido';
import { TarjetaPartido } from '../tarjeta-partido/tarjeta-partido';
import { PartidoSocialPipe } from '../../utils/partido-social';
import { EstadoCarga } from '../estado-carga/estado-carga';
import { GruposService, ListaGrupos } from '../../services/grupos';

@Component({
  selector: 'app-feed',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, TarjetaPartido, PartidoSocialPipe, EstadoCarga],
  templateUrl: './feed.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './feed.css'
})
export class Feed implements OnInit, OnDestroy {
  readonly etiquetaRonda = etiquetaRonda;
  readonly estadoPartido = estadoPartido;
  readonly etiquetasEstado = etiquetasEstado;
  readonly colorNota = colorNota;
  readonly fondoNota = fondoNota;
  readonly textoNota = textoNota;
  readonly superficieNota = superficieNota;
  readonly resumenFeed = resumenFeed;
  readonly logosFallidos = new Set<string>();
  invitacionesGrupo = 0;
  marcarLogoFallido(url: string | null | undefined): void { if (url) this.logosFallidos.add(url); }
  iniciales(nombre: string): string { return nombre.trim().split(/\s+/).slice(0, 2).map(p => p[0]?.toUpperCase() || '').join(''); }
  entradas: EntradaFeed[] = [];
  perfiles: PerfilSocial[] = [];
  vista: 'actividad' | 'personas' = 'actividad';
  consulta = '';
  listaPersonas: 'descubrir' | 'siguiendo' = 'descubrir';
  cargandoPersonas = false;
  masPersonas = false;
  totalSiguiendo = 0;
  errorPersonas = '';
  cargando = false;
  buscado = false;
  hayMas = false;
  error = '';
  aviso = '';
  modoEjemplo = false;
  seguidos = false;
  get pestanaActiva(): 'comunidad' | 'siguiendo' | 'personas' {
    return this.vista === 'personas' ? 'personas' : this.seguidos ? 'siguiendo' : 'comunidad';
  }
  pendientes = new Set<string>();
  private solicitud = 0;
  private solicitudPersonas = 0;
  private temporizador?: ReturnType<typeof setTimeout>;
  private rutaSub?: Subscription;
  private gruposSub?: Subscription;

  constructor(private social: SocialService, public auth: AuthService, private route: ActivatedRoute,
    private grupos: GruposService) {}
  get permiteEjemplos(): boolean { return isDevMode() || this.auth.esDemo(); }
  ngOnInit(): void {
    if (this.auth.esDemo()) this.mostrarEjemplos();
    if (this.auth.isSessionActive() && !this.auth.esDemo()) {
      this.gruposSub = this.grupos.accion<ListaGrupos>('listar').pipe(timeout(10000)).subscribe({
        next: r => this.invitacionesGrupo = r.datos.invitaciones?.length || 0,
        error: () => { /* El feed sigue disponible si los grupos no responden. */ }
      });
    }
    this.rutaSub = this.route.queryParamMap.subscribe(params => {
      if (params.get('seccion') === 'personas' && (this.auth.isSessionActive() || this.modoEjemplo)) {
        this.listaPersonas = params.get('lista') === 'siguiendo' ? 'siguiendo' : 'descubrir';
        this.cambiarVista('personas');
      } else if (this.auth.isSessionActive() && !this.modoEjemplo) {
        this.vista = 'actividad'; this.cargar();
      }
    });
  }
  ngOnDestroy(): void {
    this.solicitud++; this.solicitudPersonas++;
    clearTimeout(this.temporizador); this.rutaSub?.unsubscribe(); this.gruposSub?.unsubscribe();
  }
  cambiarOrigen(seguidos: boolean): void {
    if (this.vista === 'actividad' && this.seguidos === seguidos) return;
    this.seguidos = seguidos;
    this.vista = 'actividad';
    this.error = '';
    if (this.modoEjemplo) this.entradas = seguidos ? feedEjemplo() : comunidadEjemplo();
    else this.cargar();
  }

  mostrarEjemplos(): void {
    if (!this.permiteEjemplos) return;
    this.solicitud++;
    this.modoEjemplo = true;
    this.vista = 'actividad';
    this.entradas = this.seguidos ? feedEjemplo() : comunidadEjemplo();
    this.perfiles = [];
    this.hayMas = false;
    this.cargando = false;
    this.error = '';
    this.aviso = '';
  }

  actualizar(): void {
    if (this.cargando) return;
    if (this.modoEjemplo) this.mostrarEjemplos();
    else this.cargar();
  }

  cargar(mas = false): void {
    const solicitud = ++this.solicitud;
    if (this.modoEjemplo) this.entradas = [];
    this.modoEjemplo = false;
    this.cargando = true;
    this.aviso = '';
    this.error = '';
    this.social.feed(mas ? this.entradas.length : 0, this.seguidos).pipe(timeout(15000)).subscribe({
      next: res => {
        if (solicitud !== this.solicitud) return;
        this.modoEjemplo = false;
        this.entradas = mas ? [...this.entradas, ...res.datos] : res.datos;
        this.hayMas = res.datos.length === 20;
        this.cargando = false;
      },
      error: () => {
        if (solicitud !== this.solicitud) return;
        this.cargando = false;
        this.error = mas ? 'No se pudo cargar más actividad. Inténtalo de nuevo.' : 'No se pudo cargar la actividad real. Inténtalo de nuevo.';
      }
    });
  }

  cambiarVista(vista: 'actividad' | 'personas'): void {
    this.solicitud++;
    this.cargando = false;
    this.vista = vista;
    this.error = '';
    if (vista === 'actividad') {
      if (this.modoEjemplo) this.entradas = this.seguidos ? feedEjemplo() : comunidadEjemplo();
      else this.cargar();
    } else this.cargarPersonas();
  }
  restaurar(): void {
    restaurarEjemplos();
    this.mostrarEjemplos();
  }
  buscar(): void {
    clearTimeout(this.temporizador);
    this.cargarPersonas();
  }
  programarBusqueda(): void {
    clearTimeout(this.temporizador);
    this.solicitudPersonas++;
    this.cargandoPersonas = false;
    this.temporizador = setTimeout(() => this.cargarPersonas(), 300);
  }
  cambiarLista(lista: 'descubrir' | 'siguiendo'): void {
    clearTimeout(this.temporizador);
    this.listaPersonas = lista; this.consulta = ''; this.cargarPersonas();
  }
  cargarPersonas(mas = false): void {
    const numero = ++this.solicitudPersonas;
    const texto = this.consulta.trim();
    this.buscado = texto.length >= 2;
    this.errorPersonas = ''; this.masPersonas = false;
    if (!mas) this.perfiles = [];
    if (this.listaPersonas === 'descubrir' && texto.length === 1) {
      this.cargandoPersonas = false; return;
    }
    const offset = mas ? this.perfiles.length : 0;
    if (this.modoEjemplo) {
      const datos = this.listaPersonas === 'siguiendo' ? siguiendoEjemplo() : buscarEjemplo(texto);
      this.totalSiguiendo = siguiendoEjemplo().length;
      this.perfiles = [...(mas ? this.perfiles : []), ...datos.slice(offset, offset + 20)];
      this.masPersonas = datos.length > offset + 20; this.cargandoPersonas = false; return;
    }
    this.cargandoPersonas = true;
    const peticion = this.listaPersonas === 'siguiendo' ? this.social.siguiendo(offset) : this.social.buscar(texto, offset);
    peticion.pipe(timeout(10000)).subscribe({
      next: res => {
        if (numero !== this.solicitudPersonas) return;
        this.perfiles = [...(mas ? this.perfiles : []), ...res.datos];
        this.masPersonas = res.hayMas; this.cargandoPersonas = false;
        if ('total' in res && typeof res.total === 'number') this.totalSiguiendo = res.total;
      },
      error: () => {
        if (numero !== this.solicitudPersonas) return;
        this.cargandoPersonas = false; this.errorPersonas = 'No se pudieron cargar las personas. Inténtalo de nuevo.';
      }
    });
  }

  seguir(perfil: PerfilSocial): void {
    if (this.modoEjemplo) {
      perfil.siguiendo = seguirEjemplo(perfil.id_usuario, !perfil.siguiendo);
      this.entradas = this.seguidos ? feedEjemplo() : comunidadEjemplo();
      this.aviso = perfil.siguiendo ? 'Ahora sigues a ' + perfil.nickname + '.' : 'Has dejado de seguir a ' + perfil.nickname + '.';
      this.totalSiguiendo = siguiendoEjemplo().length;
      if (this.listaPersonas === 'siguiendo' && !perfil.siguiendo) this.perfiles = this.perfiles.filter(p => p.id_usuario !== perfil.id_usuario);
      return;
    }
    if (this.pendientes.has(perfil.id_usuario)) return;
    this.pendientes.add(perfil.id_usuario); this.error = '';
    this.social.seguir(perfil.id_usuario, !perfil.siguiendo).pipe(timeout(5000)).subscribe({
      next: res => {
        perfil.siguiendo = res.siguiendo; this.pendientes.delete(perfil.id_usuario);
        this.totalSiguiendo = Math.max(0, this.totalSiguiendo + (res.siguiendo ? 1 : -1));
        if (this.listaPersonas === 'siguiendo' && !res.siguiendo) this.perfiles = this.perfiles.filter(p => p.id_usuario !== perfil.id_usuario);
        this.aviso = res.siguiendo ? 'Ahora sigues a ' + perfil.nickname + '.' : 'Has dejado de seguir a ' + perfil.nickname + '.';
      },
      error: () => { this.pendientes.delete(perfil.id_usuario); this.errorPersonas = 'No se pudo actualizar el seguimiento.'; }
    });
  }
}
