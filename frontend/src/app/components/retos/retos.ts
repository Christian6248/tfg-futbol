import { CommonModule } from '@angular/common';
import { AfterViewInit, ChangeDetectionStrategy, ChangeDetectorRef, Component, ElementRef, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { AuthService } from '../../services/auth';
import { PersonalizacionService } from '../../services/personalizacion';
import { CupoRetos, GrupoDetalle, GruposService, InvitablesPaginados, ListaGrupos, MiembroGrupo, OpcionesReto, PartidoProximo, PersonaInvitable, RelacionInvitacion, Reto, RetoPersonal, VistaEnlace } from '../../services/grupos';

type Modal = 'crear' | 'invitar' | 'enlace' | 'reto' | 'pronostico' | 'miembro' | 'salir' | 'eliminar' | 'unirse' | 'reglas';
type Seccion = 'retos' | 'clasificacion' | 'miembros';

@Component({
  selector: 'app-retos', standalone: true, imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './retos.html', styleUrl: './retos.css', changeDetection: ChangeDetectionStrategy.Eager
})
export class Retos implements OnInit, AfterViewInit, OnDestroy {
  @ViewChild('panel', { static: true }) panel!: ElementRef<HTMLDialogElement>;
  lista: ListaGrupos = { grupos: [], invitaciones: [] };
  grupo: GrupoDetalle | null = null;
  seccion: Seccion = 'retos';
  vistaLista: 'grupos' | 'invitaciones' = 'grupos';
  retosPersonales: RetoPersonal[] = [];
  estadoPanel: 'cargando' | 'listo' | 'error' = 'cargando';
  filtroPanel: 'accion' | 'curso' | 'resultados' = 'accion';
  private retoEnlace: string | null = null;
  private panelSub?: Subscription;
  modal: Modal | null = null;
  cargando = false;
  ocupado = false;
  error = '';
  aviso = '';
  nombreGrupo = '';
  textoPersona = '';
  relacion: RelacionInvitacion = 'siguiendo';
  readonly relaciones: { id: RelacionInvitacion; nombre: string }[] = [
    { id: 'siguiendo', nombre: 'Siguiendo' }, { id: 'seguidores', nombre: 'Seguidores' },
    { id: 'mutuos', nombre: 'Mutuos' }, { id: 'comunidad', nombre: 'Comunidad' }
  ];
  hayMasPersonas = false;
  personas: PersonaInvitable[] = [];
  seleccion = new Map<string, PersonaInvitable>();
  buscandoPersonas = false;
  partidos: PartidoProximo[] = [];
  cupo: CupoRetos | null = null;
  modoPartidos: 'sugeridos' | 'todos' = 'sugeridos';
  hayMasPartidos = false;
  errorPartidos = '';
  filtrosPendientes = false;
  partidoSeleccionado: PartidoProximo | null = null;
  textoPartido = '';
  fechaPartido = '';
  buscandoPartidos = false;
  retoActivo: Reto | null = null;
  valor = 0;
  miembroActivo: MiembroGrupo | null = null;
  accionMiembro: 'expulsar' | 'transferir' | null = null;
  confirmacion = '';
  vistaEnlace: VistaEnlace | null = null;
  tokenInvitacion = '';
  private rutaSub?: Subscription;
  private personasSub?: Subscription;
  private opcionesSub?: Subscription;
  private cupoSub?: Subscription;
  private timerBusqueda?: ReturnType<typeof setTimeout>;
  private timerActualizacion?: ReturnType<typeof setInterval>;
  private numeroGrupo = 0;
  private activo = true;

  constructor(private api: GruposService, public auth: AuthService, public personalizacion: PersonalizacionService, private route: ActivatedRoute,
    private router: Router, private cd: ChangeDetectorRef) {}
  get sesion(): boolean { return this.auth.isSessionActive() && !this.auth.esDemo(); }
  get soyCreador(): boolean { return !!this.grupo && this.grupo.creador === this.auth.obtenerIdUsuario(); }
  get clasificacion(): MiembroGrupo[] {
    return [...(this.grupo?.miembros || [])].sort((a, b) => b.puntos - a.puntos || a.nombre.localeCompare(b.nombre));
  }
  get fragmentoInvitacion(): string | null { return this.tokenInvitacion ? 'invitar=' + this.tokenInvitacion : null; }
  get pendientesPanel(): number { return this.retosPersonales.filter(r => r.estado === 'pendiente').length; }
  get retosFiltrados(): RetoPersonal[] {
    return this.retosPersonales.filter(r => this.filtroPanel === 'accion' ? r.estado === 'pendiente' :
      this.filtroPanel === 'curso' ? r.estado === 'pronosticado' || r.estado === 'esperando' : r.estado === 'resuelto');
  }
  estadoReto(r: RetoPersonal): string {
    return r.estado === 'pendiente' ? 'Por pronosticar' : r.estado === 'pronosticado' ? 'Pronóstico guardado' :
      r.estado === 'esperando' ? 'Esperando resultado' : r.objetivo == null ? 'Sin resultado' : 'Resuelto';
  }
  abrirReto(r: RetoPersonal): void {
    void this.router.navigate(['/app/retos'], { queryParams:{ grupo:r.grupo, reto:r.id } });
  }
  get urlInvitacion(): string {
    const token = this.grupo?.enlace?.token;
    return token ? window.location.origin + this.router.serializeUrl(
      this.router.createUrlTree(['/app/retos'], { fragment: 'invitar=' + token })) : '';
  }
  abierto(r: Reto): boolean { return !r.resuelto && Date.now() < new Date(r.inicio).getTime(); }
  miValor(r: Reto): number | null {
    return r.pronosticos.find(p => p.usuario === this.auth.obtenerIdUsuario())?.valor ?? null;
  }
  ngOnInit(): void {
    const fragmento = this.route.snapshot.fragment || '';
    const token = fragmento.match(/^invitar=([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i);
    this.tokenInvitacion = token?.[1] || '';
    if (!this.sesion) return;
    this.rutaSub = this.route.queryParamMap.subscribe(params => {
      const id = params.get('grupo');
      this.retoEnlace = params.get('reto');
      this.vistaLista = params.get('vista') === 'invitaciones' ? 'invitaciones' : 'grupos';
      this.grupo = null; this.cupo = null; this.cupoSub?.unsubscribe(); this.error = ''; this.seccion = 'retos';
      if (id) this.cargarGrupo(id);
      else { this.numeroGrupo++; this.cargarLista(); }
    });
    this.timerActualizacion = setInterval(() => {
      if (this.grupo && this.soyCreador && this.cupo && Date.now() >= Date.parse(this.cupo.hasta)) this.cargarCupo();
      if (this.grupo?.retos.some(r => !r.resuelto && Date.now() >= new Date(r.cierre).getTime())) {
        this.cargarGrupo(this.grupo.id, false);
      }
    }, 60000);
  }
  ngAfterViewInit(): void {
    if (this.sesion && this.tokenInvitacion) this.verEnlace();
  }
  ngOnDestroy(): void {
    this.activo = false; this.rutaSub?.unsubscribe(); this.personasSub?.unsubscribe(); this.panelSub?.unsubscribe();
    this.opcionesSub?.unsubscribe(); this.cupoSub?.unsubscribe();
    clearTimeout(this.timerBusqueda); clearInterval(this.timerActualizacion);
  }
  private fallo(e: any): void {
    if (!this.activo) return;
    this.cargando = false; this.ocupado = false; this.buscandoPersonas = false; this.buscandoPartidos = false;
    this.error = e?.error?.mensaje || 'No se pudo completar la operación. Inténtalo de nuevo.';
    if (this.modal === 'reto' && this.error === 'El grupo ya ha creado sus dos retos esta semana') {
      this.partidoSeleccionado = null; this.cargarCupo();
    }
    this.cd.markForCheck();
  }
  cargarLista(): void {
    this.cargando = true; this.error = '';
    this.personalizacion.actualizarPuntos();
    this.cargarPanel();
    this.api.accion<ListaGrupos>('listar').subscribe({
      next: r => { if (!this.activo) return; this.lista = r.datos; this.cargando = false; this.cd.markForCheck(); },
      error: e => this.fallo(e)
    });
  }
  cargarPanel(): void {
    this.panelSub?.unsubscribe(); this.estadoPanel = 'cargando';
    this.panelSub = this.api.accion<RetoPersonal[]>('panel').subscribe({
      next:r => { if (!this.activo) return; this.retosPersonales = r.datos; this.estadoPanel = 'listo'; this.cd.markForCheck(); },
      error:() => { if (!this.activo) return; this.estadoPanel = 'error'; this.cd.markForCheck(); }
    });
  }
  cargarGrupo(id: string, mostrarCarga = true): void {
    const numero = ++this.numeroGrupo;
    if (mostrarCarga) this.cargando = true;
    this.api.accion<GrupoDetalle>('detalle', { grupo: id }).subscribe({
      next: r => {
        if (!this.activo || numero !== this.numeroGrupo) return;
        this.grupo = r.datos; this.cargando = false;
        if (this.soyCreador) this.cargarCupo();
        else this.cupo = null;
        if (this.retoEnlace) {
          const reto = r.datos.retos.find(t => t.id === this.retoEnlace);
          this.retoEnlace = null;
          if (reto && this.abierto(reto)) this.abrirPronostico(reto);
        }
        this.cd.markForCheck();
      }, error: e => { if (numero === this.numeroGrupo) this.fallo(e); }
    });
  }
  irGrupo(id: string): void {
    this.router.navigate(['/app/retos'], { queryParams: { grupo: id } });
  }
  volver(): void {
    this.router.navigate(['/app/retos']);
  }
  abrirModal(tipo: Modal): void {
    this.modal = tipo; this.error = ''; this.aviso = ''; this.confirmacion = ''; this.accionMiembro = null;
    if (tipo === 'crear' || tipo === 'invitar') {
      this.nombreGrupo = ''; this.textoPersona = ''; this.relacion = 'siguiendo'; this.seleccion.clear(); this.personas = [];
      this.buscarPersonas();
    }
    if (tipo === 'reto') {
      this.textoPartido = ''; this.fechaPartido = ''; this.partidos = []; this.partidoSeleccionado = null;
      this.modoPartidos = 'sugeridos'; this.filtrosPendientes = false; this.cargarPartidos();
    }
    if (!this.panel.nativeElement.open) this.panel.nativeElement.showModal();
    setTimeout(() => this.panel.nativeElement.querySelector<HTMLElement>('[data-foco]')?.focus());
  }
  cerrarModal(): void {
    if (this.ocupado) return;
    this.panel.nativeElement.close();
  }
  alCerrar(): void {
    const eraEnlace = this.modal === 'unirse';
    this.modal = null; this.error = ''; this.personasSub?.unsubscribe(); this.opcionesSub?.unsubscribe(); clearTimeout(this.timerBusqueda);
    if (eraEnlace && this.tokenInvitacion) {
      this.tokenInvitacion = '';
      this.router.navigate(['/app/retos'], { replaceUrl: true });
    }
    this.cd.markForCheck();
  }
  cancelarDialogo(event: Event): void { if (this.ocupado) event.preventDefault(); }
  fondoDialogo(event: MouseEvent): void { if (event.target === this.panel.nativeElement) this.cerrarModal(); }
  private ejecutar<T>(accion: string, datos: Record<string, unknown>, listo: (r: T) => void): void {
    if (this.ocupado) return;
    this.ocupado = true; this.error = ''; this.aviso = '';
    this.api.accion<T>(accion, datos).subscribe({
      next: r => {
        if (!this.activo) return;
        this.ocupado = false; listo(r.datos); this.cd.markForCheck();
      }, error: e => this.fallo(e)
    });
  }
  textoCambiado(): void {
    this.personasSub?.unsubscribe(); clearTimeout(this.timerBusqueda);
    this.buscandoPersonas = true;
    this.timerBusqueda = setTimeout(() => this.buscarPersonas(), 300);
  }
  cambiarRelacion(relacion: RelacionInvitacion): void {
    if (this.relacion === relacion) return;
    clearTimeout(this.timerBusqueda);
    this.relacion = relacion; this.textoPersona = ''; this.personas = []; this.buscarPersonas();
  }
  buscarPersonas(mas = false): void {
    this.personasSub?.unsubscribe();
    this.buscandoPersonas = true; this.hayMasPersonas = false;
    if (!mas) this.personas = [];
    const datos: Record<string, unknown> = { texto: this.textoPersona.trim(), relacion: this.relacion, offset: mas ? this.personas.length : 0 };
    if (this.modal === 'invitar' && this.grupo) datos['grupo'] = this.grupo.id;
    this.personasSub = this.api.accion<InvitablesPaginados>('buscar_red', datos).subscribe({
      next: r => {
        if (!this.activo) return;
        this.personas = [...(mas ? this.personas : []), ...r.datos.personas];
        this.hayMasPersonas = r.datos.hayMas; this.buscandoPersonas = false; this.cd.markForCheck();
      },
      error: e => this.fallo(e)
    });
  }
  alternarPersona(p: PersonaInvitable): void {
    if (p.estado !== 'disponible') return;
    if (this.seleccion.has(p.id)) this.seleccion.delete(p.id);
    else if (this.seleccion.size < 20) this.seleccion.set(p.id, p);
  }
  guardarGrupo(): void {
    if (this.nombreGrupo.trim().length < 2) return;
    this.ejecutar<{ id: string }>('crear', { nombre: this.nombreGrupo.trim(), usuarios: [...this.seleccion.keys()] }, r => {
      this.cerrarModal(); this.aviso = 'Grupo creado.'; this.irGrupo(r.id);
    });
  }
  enviarInvitaciones(): void {
    if (!this.grupo || !this.seleccion.size) return;
    const grupo = this.grupo.id;
    this.ejecutar('invitar', { grupo, usuarios: [...this.seleccion.keys()] }, () => {
      this.cerrarModal(); this.aviso = 'Invitaciones enviadas.'; this.cargarGrupo(grupo, false);
    });
  }
  responder(id: string, aceptar: boolean): void {
    this.ejecutar('responder', { grupo: id, aceptar }, () => {
      this.aviso = aceptar ? 'Invitación aceptada.' : 'Invitación rechazada.';
      if (aceptar) this.irGrupo(id); else this.cargarLista();
    });
  }
  gestion(accion: string, extra: Record<string, unknown> = {}, cerrar = true): void {
    if (!this.grupo) return;
    const id = this.grupo.id;
    this.ejecutar(accion, { grupo: id, ...extra }, () => {
      if (cerrar) this.cerrarModal();
      this.aviso = 'Cambios guardados.';
      if (accion === 'salir' || accion === 'eliminar') this.volver(); else this.cargarGrupo(id, false);
    });
  }
  abrirMiembro(m: MiembroGrupo): void { this.miembroActivo = m; this.abrirModal('miembro'); }
  crearEnlace(): void { this.gestion('enlace_crear', {}, false); }
  async compartirEnlace(): Promise<void> {
    if (!this.urlInvitacion) return;
    if (navigator.share) {
      try { await navigator.share({ title: 'Grupo de FutVote', url: this.urlInvitacion }); return; }
      catch (e: any) { if (e?.name === 'AbortError') return; }
    }
    await this.copiarEnlace();
  }
  async copiarEnlace(): Promise<void> {
    try { await navigator.clipboard.writeText(this.urlInvitacion); this.aviso = 'Enlace copiado.'; }
    catch { this.error = 'Selecciona el enlace y cópialo desde el campo.'; }
    this.cd.markForCheck();
  }
  private verEnlace(): void {
    this.api.accion<VistaEnlace>('enlace_ver', { token: this.tokenInvitacion }).subscribe({
      next: r => {
        if (!this.activo) return;
        this.vistaEnlace = r.datos; this.abrirModal('unirse'); this.cd.markForCheck();
      }, error: e => this.fallo(e)
    });
  }
  unirse(): void {
    this.ejecutar<{ id: string }>('enlace_unirse', { token: this.tokenInvitacion }, r => {
      this.tokenInvitacion = ''; this.cerrarModal(); this.irGrupo(r.id);
    });
  }
  abrirGrupoEnlace(): void {
    if (!this.vistaEnlace) return;
    const id = this.vistaEnlace.grupo;
    this.tokenInvitacion = ''; this.cerrarModal(); this.irGrupo(id);
  }
  cargarCupo(): void {
    if (!this.grupo || !this.soyCreador) return;
    const grupo = this.grupo.id;
    this.cupoSub?.unsubscribe();
    this.cupoSub = this.api.accion<OpcionesReto>('opciones_reto', { grupo, modo: 'cupo', offset: 0 }).subscribe({
      next: r => { if (this.activo && this.grupo?.id === grupo) { this.cupo = r.datos.cupo; this.cd.markForCheck(); } },
      error: () => { if (this.activo && this.grupo?.id === grupo) { this.cupo = null; this.cd.markForCheck(); } }
    });
  }
  filtrosCambiados(): void {
    this.filtrosPendientes = true; this.partidoSeleccionado = null;
  }
  buscarPartidos(): void {
    this.modoPartidos = 'todos'; this.filtrosPendientes = false; this.cargarPartidos();
  }
  verSugeridos(): void {
    this.modoPartidos = 'sugeridos'; this.textoPartido = ''; this.fechaPartido = '';
    this.filtrosPendientes = false; this.cargarPartidos();
  }
  cargarPartidos(mas = false): void {
    if (!this.grupo) return;
    const grupo = this.grupo.id;
    this.opcionesSub?.unsubscribe();
    this.buscandoPartidos = true; this.errorPartidos = ''; this.partidoSeleccionado = null;
    if (!mas) { this.partidos = []; this.hayMasPartidos = false; }
    this.opcionesSub = this.api.accion<OpcionesReto>('opciones_reto', { grupo, modo: this.modoPartidos,
      texto: this.modoPartidos === 'todos' ? this.textoPartido.trim() : '',
      fecha: this.modoPartidos === 'todos' ? this.fechaPartido || null : null, offset: mas ? this.partidos.length : 0
    }).subscribe({
      next: r => {
        if (!this.activo || this.grupo?.id !== grupo) return;
        this.partidos = [...(mas ? this.partidos : []), ...r.datos.partidos];
        this.cupo = r.datos.cupo; this.hayMasPartidos = r.datos.hayMas;
        this.buscandoPartidos = false; this.cd.markForCheck();
      },
      error: e => {
        if (!this.activo || this.grupo?.id !== grupo) return;
        this.buscandoPartidos = false; this.errorPartidos = e?.error?.mensaje || 'No se pudieron cargar los partidos.';
        this.cd.markForCheck();
      }
    });
  }
  motivoPartido(p: PartidoProximo): string {
    return p.motivo === 'compartida' ? 'La siguen todos' : p.motivo === 'propia' ? 'La sigues tú' :
      p.motivo === 'grupo' ? 'La sigue alguien del grupo' : 'Partido general';
  }
  fechaCupo(fecha: string): string {
    return new Intl.DateTimeFormat('es-ES', { timeZone: 'Europe/Madrid', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }).format(new Date(fecha));
  }
  fechaPartidoEspana(fecha: string): string {
    return new Intl.DateTimeFormat('es-ES', { timeZone: 'Europe/Madrid', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(fecha));
  }
  yaTieneReto(p:PartidoProximo):boolean { return !!p.tieneReto || !!this.grupo?.retos.some(r => r.partido === p.id_partido); }
  seleccionarPartido(p:PartidoProximo):void { if (!this.yaTieneReto(p) && this.cupo?.restantes) this.partidoSeleccionado = p; }
  crearReto(p: PartidoProximo): void {
    if (!this.grupo || !this.cupo?.restantes || this.yaTieneReto(p)) return;
    const id = this.grupo.id;
    this.ejecutar('crear_reto', { grupo: id, partido: p.id_partido }, () => {
      this.cerrarModal(); this.aviso = 'Reto creado.'; this.cargarGrupo(id, false);
    });
  }
  abrirPronostico(r: Reto): void {
    this.retoActivo = r; this.valor = this.miValor(r) ?? 7; this.abrirModal('pronostico');
  }
  guardarPronostico(): void {
    if (!this.grupo || !this.retoActivo || !Number.isFinite(this.valor) || this.valor < 0 || this.valor > 10 ||
      Math.abs(Math.round(this.valor * 10) - this.valor * 10) > .000001) {
      this.error = 'Introduce una nota entre 0 y 10 con un decimal como máximo.'; return;
    }
    const id = this.grupo.id;
    this.ejecutar('pronosticar', { grupo: id, reto: this.retoActivo.id, valor: this.valor }, () => {
      this.cerrarModal(); this.aviso = 'Pronóstico guardado.'; this.cargarGrupo(id, false);
    });
  }
}
