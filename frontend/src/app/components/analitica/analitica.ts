import { API_FUTVOTE } from '../../../environments/api';
import { almacenamiento } from '../../services/almacenamiento';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { ChangeDetectorRef, Component, Input, OnChanges, OnDestroy, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Subject, Subscription, debounceTime, distinctUntilChanged, of, switchMap, catchError } from 'rxjs';
import { fondoNota, textoNota, colorSolidoNota } from '../../utils/color-nota';
import { PuntoSerie, SerieAnalitica } from '../serie-analitica/serie-analitica';
import { buscarJugadoresDemo, datosAnaliticaDemo } from '../../demo/analitica-demo';
import { AmbitoCompeticion, parametrosAmbito } from '../../services/competiciones';
import { EstadoCarga } from '../estado-carga/estado-carga';

type TipoAnalitica = 'equipo' | 'jugador' | 'partido' | 'comunidad' | 'perfil';
interface EventoCronologia { minuto: number; tipo: string; nombre: string; id_equipo: number | null; asistencia?: string; }
interface GrupoCronologia { minuto: number; local: EventoCronologia[]; visitante: EventoCronologia[]; separacion: number; }

/** Agrupa solo cuando el minuto y el equipo permiten identificar el gol sin ambigüedad. */
export function agruparAsistencias(eventos: EventoCronologia[]): EventoCronologia[] {
  const goles = eventos.filter(e => e.tipo === 'GOL' || e.tipo === 'GOL_PROPIA');
  const asistencias = eventos.filter(e => e.tipo === 'ASISTENCIA');
  const candidatas = new Map<EventoCronologia, EventoCronologia[]>();
  const usos = new Map<EventoCronologia, number>();
  for (const asistencia of asistencias) {
    const posibles = goles.filter(g => g.minuto === asistencia.minuto &&
      (g.id_equipo == null || asistencia.id_equipo == null || g.id_equipo === asistencia.id_equipo));
    candidatas.set(asistencia, posibles);
    for (const gol of posibles) usos.set(gol, (usos.get(gol) || 0) + 1);
  }
  const enlaces = new Map<EventoCronologia, EventoCronologia>();
  for (const [asistencia, posibles] of candidatas) {
    const gol = posibles[0];
    if (posibles.length === 1 && gol.tipo === 'GOL' && usos.get(gol) === 1) enlaces.set(gol, asistencia);
  }
  const asociadas = new Set(enlaces.values());
  return eventos.filter(e => !asociadas.has(e)).map(e => enlaces.has(e) ? { ...e, asistencia: enlaces.get(e)!.nombre } : e);
}

@Component({
  selector: 'app-analitica',
  standalone: true,
  imports: [CommonModule, RouterLink, SerieAnalitica, EstadoCarga],
  templateUrl: './analitica.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './analitica.css'
})
export class Analitica implements OnInit, OnChanges, OnDestroy {
  @Input() tipo: TipoAnalitica = 'equipo';
  @Input() id = 0;
  @Input() ejemplo = false;
  @Input() ambito?: AmbitoCompeticion | null;
  datos: any = null;
  estado: 'inicial' | 'cargando' | 'listo' | 'error' = 'inicial';
  abierto = false;
  completo = false;
  equipoCampo: 'local' | 'visitante' = 'local';
  busqueda = '';
  resultados: any[] = [];
  elegido: any = null;
  comparacion: any[] = [];
  comparando = false;
  errorComparacion = '';
  forma: PuntoSerie[] = [];
  tabla: PuntoSerie[] = [];
  private readonly base = API_FUTVOTE + 'analitica';
  private readonly consultas = new Subject<string>();
  private carga?: Subscription;
  private busquedaSub?: Subscription;
  private comparacionSub?: Subscription;
  readonly fondoNota = fondoNota;
  readonly colorSolidoNota = colorSolidoNota;
  readonly textoNota = textoNota;
  readonly posiciones = [
    { codigo: 'F', nombre: 'Delanteros' }, { codigo: 'M', nombre: 'Centrocampistas' },
    { codigo: 'D', nombre: 'Defensas' }, { codigo: 'G', nombre: 'Portero' }
  ];
  readonly tiposEvento: Record<string, string> = {
    GOL: 'Gol', GOL_PROPIA: 'Gol en propia puerta', ASISTENCIA: 'Asistencia', TARJETA_AMARILLA: 'Amarilla', TARJETA_ROJA: 'Roja'
  };
  constructor(private http: HttpClient, private cdr: ChangeDetectorRef) {}

  ngOnInit(): void {
    this.busquedaSub = this.consultas.pipe(debounceTime(300), distinctUntilChanged(),
      switchMap(q => q.length < 2 ? of({ datos: [] }) :
        this.http.get<any>(this.base + '/buscar-jugadores', { params: { q } }).pipe(catchError(() => of({ datos: [] })))))
      .subscribe(r => { this.resultados = r.datos || []; this.cdr.markForCheck(); });
  }
  ngOnChanges(): void {
    this.carga?.unsubscribe();
    this.comparacionSub?.unsubscribe();
    this.asignarDatos(null); this.estado = 'inicial'; this.completo = false;
    this.elegido = null; this.comparacion = []; this.busqueda = ''; this.resultados = [];
    this.comparando = false; this.errorComparacion = ''; this.equipoCampo = 'local';
    if (this.abierto) this.cargar();
  }
  ngOnDestroy(): void {
    this.carga?.unsubscribe(); this.busquedaSub?.unsubscribe(); this.comparacionSub?.unsubscribe();
    this.consultas.complete();
  }
  alternar(event: Event): void {
    this.abierto = (event.target as HTMLDetailsElement).open;
    if (this.abierto && this.estado === 'inicial') this.cargar();
    this.cdr.markForCheck();
  }
  get simulado(): boolean { return this.ejemplo || almacenamiento().getItem('futvote_demo') === 'true'; }
  cargar(): void {
    if (this.simulado) {
      this.asignarDatos(datosAnaliticaDemo(this.tipo, this.id));
      this.estado = this.datos ? 'listo' : 'error';
      this.cdr.markForCheck();
      return;
    }
    const rutas: Record<TipoAnalitica, string> = {
      equipo: '/equipos/' + this.id, jugador: '/jugadores/' + this.id, partido: '/partidos/' + this.id,
      comunidad: '/comunidad', perfil: '/mi-perfil'
    };
    this.estado = 'cargando';
    this.cdr.markForCheck();
    this.carga = this.http.get<any>(this.base + rutas[this.tipo], { params: parametrosAmbito(this.ambito || undefined) }).subscribe({
      next: r => { this.asignarDatos(r.datos); this.estado = 'listo'; this.cdr.markForCheck(); },
      error: () => { this.estado = 'error'; this.cdr.markForCheck(); }
    });
  }
  get titulo(): string {
    return { equipo: 'Análisis del equipo', jugador: 'Análisis del jugador', partido: 'Datos del partido',
      comunidad: 'Análisis de la comunidad', perfil: 'Tu opinión y la comunidad' }[this.tipo];
  }
  private asignarDatos(datos: any): void {
    this.datos = datos;
    this.tabla = (datos?.clasificacion || []).map((p: any) => ({ etiqueta: 'J' + p.jornada, valor: p.posicion }));
    this.actualizarForma();
  }

  cambiarPeriodo(completo: boolean): void {
    if (this.completo === completo) return;
    this.completo = completo;
    this.actualizarForma();
  }

  private actualizarForma(): void {
    const a = this.datos?.forma || [];
    this.forma = (this.completo ? a : a.slice(-10)).map((p: any) => ({ etiqueta: p.etiqueta || 'J' + p.jornada, valor: p.puntos }));
  }
  get maxPosicion(): number { return Math.max(2, this.datos?.clasificacion?.[0]?.totalEquipos || 2); }
  altura(cantidad: number, distribucion: number[]): number {
    return 100 * cantidad / Math.max(1, ...distribucion);
  }
  buscar(texto: string): void {
    this.busqueda = texto; this.elegido = null; this.comparacion = []; this.errorComparacion = '';
    this.comparacionSub?.unsubscribe(); this.comparando = false;
    if (this.simulado) { this.resultados = buscarJugadoresDemo(texto.trim()); return; }
    this.resultados = []; this.consultas.next(texto.trim());
  }
  elegir(j: any): void {
    this.elegido = j; this.busqueda = j.nombre; this.resultados = [];
    this.comparacion = []; this.errorComparacion = '';
  }
  comparar(): void {
    if (!this.elegido || this.elegido.id_jugador === this.id) return;
    if (this.simulado) {
      this.comparacion = [datosAnaliticaDemo('jugador', this.id), datosAnaliticaDemo('jugador', this.elegido.id_jugador)].filter(Boolean);
      return;
    }
    this.comparacionSub?.unsubscribe(); this.comparando = true; this.errorComparacion = '';
    this.comparacionSub = this.http.get<any>(this.base + '/comparar', {
      params: parametrosAmbito(this.ambito || undefined).set('ids', this.id + ',' + this.elegido.id_jugador)
    }).subscribe({
      next: r => { this.comparacion = r.datos; this.comparando = false; this.cdr.markForCheck(); },
      error: () => { this.errorComparacion = 'No se pudo cargar la comparación.'; this.comparando = false; this.cdr.markForCheck(); }
    });
  }
  // Los ejes de aportación se limitan a un evento por participación.
  valoresRadar(j: any): (number | null)[] {
    const n = j?.eventos?.partidosVerificados || 0;
    const e = j?.eventosVerificados;
    return [j?.notas?.media == null ? null : j.notas.media / 10,
      n && e ? Math.min(1, e.goles / n) : null, n && e ? Math.min(1, e.asistencias / n) : null,
      n && e ? Math.max(0, 1 - e.tarjetas / n) : null];
  }
  radar(j: any): string {
    const v = this.valoresRadar(j);
    if (v.some(x => x == null)) return '';
    return v.map((x, i) => {
      const a = -Math.PI / 2 + i * Math.PI / 2;
      return (120 + 78 * Number(x) * Math.cos(a)) + ',' + (110 + 78 * Number(x) * Math.sin(a));
    }).join(' ');
  }
  jugadoresPosicion(codigo: string): any[] {
    if (!this.datos) return [];
    return this.datos.jugadores.filter((j: any) => j.id_equipo === this.datos[this.equipoCampo] && j.posicion_campo === codigo)
      .sort((a: any, b: any) => String(a.grid || '').localeCompare(String(b.grid || '')));
  }
  porcentaje(valor: number | null): number { return Math.max(0, Math.min(100, Math.abs(valor || 0) * 10)); }
  get maxMinuto(): number { return Math.max(90, ...(this.datos?.eventos || []).map((e: any) => Number(e.minuto) || 0)); }
  minutoPorcentaje(minuto: number): number { return Math.min(100, Math.max(0, 100 * minuto / this.maxMinuto)); }
  get gruposCronologia(): GrupoCronologia[] {
    const grupos = new Map<number, GrupoCronologia>();
    const grupo = (minuto: number) => {
      if (!grupos.has(minuto)) grupos.set(minuto, { minuto, local: [], visitante: [], separacion: 0 });
      return grupos.get(minuto)!;
    };
    grupo(90); grupo(0);
    for (const evento of agruparAsistencias(this.datos?.eventos || [])) {
      const lado = evento.id_equipo === this.datos.local ? 'local' : evento.id_equipo === this.datos.visitante ? 'visitante' : null;
      if (lado && Number.isFinite(Number(evento.minuto))) grupo(Math.min(90, Math.max(0, Number(evento.minuto))))[lado].push(evento);
    }
    const ordenados = [...grupos.values()].sort((a, b) => b.minuto - a.minuto);
    ordenados.forEach((g, i) => { if (i) g.separacion = Math.min(28, (ordenados[i - 1].minuto - g.minuto) * 0.8); });
    return ordenados;
  }
  get eventosSinEquipo(): EventoCronologia[] {
    return agruparAsistencias(this.datos?.eventos || []).filter((e: EventoCronologia) =>
      e.id_equipo == null || (e.id_equipo !== this.datos.local && e.id_equipo !== this.datos.visitante));
  }
  get maxTarjetas(): number {
    return Math.max(1, Math.ceil(Math.max(0, ...(this.datos?.arbitros || []).map((a: any) => a.tarjetasPorPartido || 0))));
  }
  xArbitro(nota: number): number { return 42 + 292 * nota / 10; }
  yArbitro(tarjetas: number): number { return 151 - 133 * tarjetas / this.maxTarjetas; }
}
