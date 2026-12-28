import { almacenamiento } from '../../services/almacenamiento';
import { colorNota, superficieNota, fondoNota, textoNota } from '../../utils/color-nota';
import { etiquetaRonda } from '../../utils/rondas';
import { EstadoPartidoComponent } from '../estado-partido/estado-partido';
import { Component, ElementRef, OnInit, OnDestroy, ViewChild, isDevMode, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { AuthService } from '../../services/auth';
import { VotacionesService } from '../../services/votaciones';
import { AcortarNombrePipe } from '../../pipes/acortar-nombre.pipe';
import { EventosJugador } from '../eventos-jugador/eventos-jugador';
import { Analitica } from '../analitica/analitica';
import { EstadoCarga } from '../estado-carga/estado-carga';

@Component({
  selector: 'app-votaciones',
  standalone: true,
  imports: [CommonModule, RouterLink, AcortarNombrePipe, EventosJugador, Analitica, EstadoPartidoComponent, EstadoCarga],
  templateUrl: './votaciones.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './votaciones.css',
})
export class Votaciones implements OnInit, OnDestroy {

  idUsuario: string | null = null;
  idPartidoActivo: number = 0;
  partidoCargado = false;
  cargandoPartido = false;
  cabeceraPartido: any = null;
  readonly colorNota = colorNota;
  readonly superficieNota = superficieNota;
  readonly etiquetaRonda = etiquetaRonda;
  private syncSub: Subscription | null = null;

  nombreEquipoLocal: string = '';
  nombreEquipoVisitante: string = '';
  logoLocal: string = '';
  logoVisitante: string = '';
  marcador: string = '- : -';
  idEquipoLocal: number = 0;
  idEquipoVisitante: number = 0;

  listaParticipaciones: any[] = [];
  listaSuplentes: any[] = [];
  equipoSeleccionado: 'local' | 'visitante' = 'local';
  @ViewChild('panelJugador', { static: true }) panelJugador!: ElementRef<HTMLDialogElement>;
  hojaTipo: 'titular' | 'suplente' | 'partido' | 'arbitro' | null = null;
  hojaIndice = 0;
  fotosFallidas = new Set<number>();

  get jugadorHoja(): any {
    if (this.hojaTipo !== 'titular' && this.hojaTipo !== 'suplente') return null;
    return (this.hojaTipo === 'titular' ? this.participacionesFiltradas : this.suplentesFiltrados)[this.hojaIndice] || null;
  }

  fotoJugador(part: any): string {
    const jugador = part?.jugador;
    const id = jugador?.id_jugador || part?.id_jugador;
    if (!id || this.fotosFallidas.has(Number(id))) return '';
    return jugador?.foto || jugador?.foto_url || (this.modoEjemplo || this.auth.esDemo() ? '' : `https://media.api-sports.io/football/players/${id}.png`);
  }

  fotoFallida(part: any): void {
    this.fotosFallidas.add(Number(part?.jugador?.id_jugador || part?.id_jugador));
  }

  get notaHoja(): number | null {
    if (this.hojaTipo === 'partido') return this.notaPartido;
    if (this.hojaTipo === 'arbitro') return this.notaArbitro;
    return this.jugadorHoja?.notaSeleccionada ?? null;
  }

  private titularesEquipo(equipo: 'local' | 'visitante'): any[] {
    const id = equipo === 'local' ? this.idEquipoLocal : this.idEquipoVisitante;
    const fila = (p: any) => Math.round((108 - (Number.isFinite(p.posY) ? p.posY : 50)) / 20);
    return this.listaParticipaciones.filter(p => p.id_equipo === id).sort((a, b) =>
      fila(a) - fila(b) || (a.posX ?? 50) - (b.posX ?? 50) ||
      Number(a.id_participacion) - Number(b.id_participacion));
  }

  private suplentesEquipo(equipo: 'local' | 'visitante'): any[] {
    const id = equipo === 'local' ? this.idEquipoLocal : this.idEquipoVisitante;
    return this.listaSuplentes.filter(p => p.id_equipo === id).sort((a, b) =>
      (a.minuto ?? Infinity) - (b.minuto ?? Infinity) ||
      Number(a.id_participacion) - Number(b.id_participacion));
  }

  private get ordenHojas() {
    const equipos = ['local', 'visitante'] as const;
    return equipos.flatMap(equipo => [
      ...this.titularesEquipo(equipo).map((jugador, indice) => ({ equipo, tipo: 'titular' as const, indice, jugador })),
      ...this.suplentesEquipo(equipo).map((jugador, indice) => ({ equipo, tipo: 'suplente' as const, indice, jugador }))
    ]);
  }

  get posicionHoja(): number {
    return this.ordenHojas.findIndex(p => p.equipo === this.equipoSeleccionado &&
      p.tipo === this.hojaTipo && p.indice === this.hojaIndice);
  }
  get totalHojas(): number { return this.ordenHojas.length; }
  get hayAnterior(): boolean { return this.posicionHoja > 0; }
  get haySiguiente(): boolean { return this.posicionHoja >= 0 && this.posicionHoja < this.totalHojas - 1; }

  private moverHoja(desplazamiento: number): void {
    const posicion = this.posicionHoja;
    if (posicion < 0) return;
    const destino = this.ordenHojas[posicion + desplazamiento];
    if (!destino) return;
    this.equipoSeleccionado = destino.equipo;
    this.hojaTipo = destino.tipo;
    this.hojaIndice = destino.indice;
  }

  abrirHoja(tipo: 'titular' | 'suplente' | 'partido' | 'arbitro', indice = 0): void {
    if (!this.idUsuario) { this.irAlLogin(); return; }
    if ((tipo === 'titular' || tipo === 'suplente') &&
      !(tipo === 'titular' ? this.participacionesFiltradas : this.suplentesFiltrados)[indice]) return;
    this.hojaTipo = tipo;
    this.hojaIndice = indice;
    this.panelJugador.nativeElement.showModal();
  }

  elegirNotaHoja(nota: number): void {
    if (!Number.isInteger(nota) || nota < 0 || nota > 10) return;
    if (this.hojaTipo === 'partido') this.notaPartido = nota;
    else if (this.hojaTipo === 'arbitro') this.notaArbitro = nota;
    else if (this.jugadorHoja) this.jugadorHoja.notaSeleccionada = nota;
  }

  siguienteHoja(): void {
    if (this.haySiguiente) this.moverHoja(1);
    else this.cerrarHoja();
  }
  anteriorHoja(): void { this.moverHoja(-1); }

  cerrarHoja(): void { this.panelJugador.nativeElement.close(); this.restablecerHoja(); }
  restablecerHoja(): void { if (!this.panelJugador.nativeElement.open) this.hojaTipo = null; }
  cerrarFondoHoja(event: MouseEvent): void {
    event.stopPropagation();
    if (event.target === this.panelJugador.nativeElement) this.cerrarHoja();
  }

  mensajeServidor: string = '';
  errorServidor: boolean = false;

  notaArbitro: number | null = null;
  notaPartido: number | null = null;
  private globalInicial = '[null,null,null]';
  private votosIniciales = new Map<number, number>();
  mvpSeleccionado: number | null = null;
  get hayCambios(): boolean {
    if (this.globalInicial !== JSON.stringify([this.notaPartido, this.notaArbitro, this.mvpSeleccionado])) return true;
    return [...this.listaParticipaciones, ...this.listaSuplentes].some(p =>
      p.notaSeleccionada != null && this.votosIniciales.get(Number(p.id_participacion)) !== Number(p.notaSeleccionada));
  }
  get pruebaPublica(): boolean { return this.route.snapshot.routeConfig?.path === 'probar-puntuacion'; }
  get modoEjemplo(): boolean {
    return this.pruebaPublica || (this.route.snapshot.queryParamMap.get('ejemplo') === '1' && (isDevMode() || this.auth.esDemo()));
  }

  get jugadoresMvp(): any[] {
    return [...this.listaParticipaciones, ...this.listaSuplentes];
  }

  jugadoresMvpEquipo(idEquipo: number): any[] {
    return this.jugadoresMvp.filter(p => p.id_equipo === idEquipo);
  }

  marcarMvp(id: number | undefined): void {
    if (id == null) return;
    this.mvpSeleccionado = this.mvpSeleccionado === id ? null : id;
  }

  mediaPartidoComunidad: number = 0;
  mediaArbitroComunidad: number = 0;
  totalVotosGlobales = 0;
  totalVotosPartido = 0;
  totalVotosArbitro = 0;
  mvpComunidad: { id_participacion: number | null; votos: number; empate: boolean } | null = null;

  get nombreMvpComunidad(): string {
    return this.jugadoresMvp.find(p => p.id_participacion === this.mvpComunidad?.id_participacion)?.jugador?.nombre || '';
  }

  readonly notasHoja: number[] = [10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0];

  esNotaEntera(nota: number): boolean { return Number.isInteger(nota); }

  constructor(
    private auth: AuthService,
    private votacionesService: VotacionesService,
    private route: ActivatedRoute,
    private router: Router,
    private location: Location
  ) {}

  volver(): void {
    if (this.pruebaPublica) { void this.router.navigate(['/']); return; }
    this.location.back();
  }

  irAEquipo(idEquipo: number): void {
    if (this.pruebaPublica) return;
    if (idEquipo) {
      this.router.navigate(['/app/equipo', idEquipo]);
    }
  }

  ngOnInit(): void {
    this.idUsuario = this.pruebaPublica ? 'demo-publica' : this.auth.obtenerIdUsuario();
    const idParam = this.pruebaPublica ? '9001' : this.route.snapshot.paramMap.get('idPartido');
    if (idParam) {
      this.idPartidoActivo = Number(idParam);
      this.cargarPartido();
    } else {
      this.errorServidor = true;
      this.mensajeServidor = 'No se ha especificado ningún código de partido en la URL.';
    }

    // Sincronización en segundo plano
    this.syncSub = this.votacionesService.syncSuccess$.subscribe({
      next: (idPartido) => {
        if (idPartido === this.idPartidoActivo) {
          this.errorServidor = false;
          this.mensajeServidor = '¡Tus votaciones guardadas sin conexión se han sincronizado!';
          this.cargarMediasComunidad();
          if (this.idUsuario) {
            this.cargarVotosPreviosDelUsuario();
          }
        }
      }
    });
  }

  ngOnDestroy(): void {
    if (this.syncSub) {
      this.syncSub.unsubscribe();
    }
  }

  cargarPartido(): void {
    this.cargandoPartido = true;
    this.votacionesService.obtenerDetallePartido(this.idPartidoActivo).subscribe({
      next: (res: any) => {
        this.cargandoPartido = false;
        const partido = res.datos;
        this.cabeceraPartido = partido;
        this.partidoCargado = true;

        this.idEquipoLocal         = partido.id_equipo_local;
        this.idEquipoVisitante     = partido.id_equipo_visitante;
        this.nombreEquipoLocal     = partido.local?.nombre     || 'Local';
        this.nombreEquipoVisitante = partido.visitante?.nombre || 'Visitante';
        this.logoLocal             = partido.local?.logo       || '';
        this.logoVisitante         = partido.visitante?.logo   || '';
        this.marcador = `${partido.goles_local ?? '-'} - ${partido.goles_visitante ?? '-'}`;

        const participaciones: any[] = partido.participacion || [];

        // Suplentes que disputaron minutos en el partido
        const suplentesCrudos = participaciones.filter((p: any) => p.titular === false && p.ha_jugado === true);
        this.listaSuplentes = suplentesCrudos.map((p: any) => ({
          ...p,
          goles: p.goles || 0,
          asistencias: p.asistencias || 0,
          amarillas: p.amarillas || 0,
          rojas: p.rojas || 0,
          minuto: p.minuto || null,
          notaSeleccionada: null,
          mediaNotaComunidad: 0,
          totalVotosComunidad: 0
        }));

        const titularesCrudos = participaciones.filter((p: any) => p.titular === true);

        // Filtro Anti-Duplicados
        const mapaUnicos = new Map();
        titularesCrudos.forEach((p: any) => {
          const idJugador = p.jugador?.id_jugador || p.id_jugador;
          if (idJugador && !mapaUnicos.has(idJugador)) {
            mapaUnicos.set(idJugador, p);
          }
        });
        const titulares = Array.from(mapaUnicos.values());

        this.listaParticipaciones = titulares.map((p: any) => {
          const idEq = p.id_equipo || 0;
          const titularesDeSuEquipo = titulares.filter((t: any) => t.id_equipo === idEq);

          const getFila = (jug: any) => {
            if (/^[1-5]:[1-5]$/.test(jug.grid || '')) return jug.grid.split(':')[0];
            return this.claveLinea(jug);
          };

          const filaActual = getFila(p);
          const jugadoresEnMismaFila = titularesDeSuEquipo
            .filter(t => getFila(t) === filaActual)
            .sort((a, b) => {
              if (a.grid && b.grid) return Number(a.grid.split(':')[1]) - Number(b.grid.split(':')[1]);
              return 0;
            });

          const totalEnFila = jugadoresEnMismaFila.length;
          const indiceEnFila = jugadoresEnMismaFila.findIndex(t =>
            (t.jugador?.id_jugador || t.id_jugador) === (p.jugador?.id_jugador || p.id_jugador)
          );

          let y = 50;
          if (/^[1-5]:[1-5]$/.test(p.grid || '')) {
            y = 108 - (Number(filaActual) * 20);
          } else {
            const filaY: Record<string, number> = { gk: 87, df: 68, mc: 47, fw: 24 };
            y = filaY[filaActual] || 50;
          }

          let x = 50;
          if (totalEnFila > 1) {
            const margenLateral = 15;
            const anchoDisponible = 100 - (margenLateral * 2);
            x = margenLateral + (anchoDisponible / (totalEnFila - 1)) * indiceEnFila;
          }

          return {
            ...p,
            goles: p.goles || 0,
            asistencias: p.asistencias || 0,
            amarillas: p.amarillas || 0,
            rojas: p.rojas || 0,
            notaSeleccionada: null,
            mediaNotaComunidad: 0,
            totalVotosComunidad: 0,
            posX: x,
            posY: y,
          };
        });

        this.cargarMediasComunidad();
        if (this.idUsuario) this.cargarVotosPreviosDelUsuario();
        queueMicrotask(() => {
          if (this.panelJugador?.nativeElement.isConnected) this.abrirPuntuacionSolicitada();
        });
      },
      error: (err) => {
        this.cargandoPartido = false;
        console.error('Error al cargar el partido:', err);
        this.errorServidor = true;
        this.mensajeServidor = 'Error al cargar la plantilla del partido.';
      }
    });
  }

  private abrirPuntuacionSolicitada(): void {
    const parametros = this.route.snapshot.queryParamMap;
    const tipo = parametros.get('puntuar');
    if (!this.idUsuario) return;
    if (tipo === 'partido' || tipo === 'arbitro') { this.abrirHoja(tipo); return; }
    if (tipo !== 'jugador') return;
    const id = Number(parametros.get('participacion'));
    const jugador = [...this.listaParticipaciones, ...this.listaSuplentes].find(p => Number(p.id_participacion) === id);
    if (!jugador) return;
    this.equipoSeleccionado = jugador.id_equipo === this.idEquipoLocal ? 'local' : 'visitante';
    const titulares = this.participacionesFiltradas;
    const indiceTitular = titulares.indexOf(jugador);
    if (indiceTitular >= 0) this.abrirHoja('titular', indiceTitular);
    else {
      const indiceSuplente = this.suplentesFiltrados.indexOf(jugador);
      if (indiceSuplente >= 0) this.abrirHoja('suplente', indiceSuplente);
    }
  }

  private claveLinea(p: any): string {
    const pos = (p.posicion_campo || p.jugador?.posicion || '').toLowerCase();
    if (pos === 'g' || pos.includes('goalkeeper') || pos.includes('portero')) return 'gk';
    if (pos === 'd' || pos.includes('defender') || pos.includes('defensa')) return 'df';
    if (pos === 'm' || pos.includes('midfielder') || pos.includes('medio') || pos.includes('centrocampista')) return 'mc';
    return 'fw';
  }

  private resolverCoordenadas(p: any, indiceEnLinea: number, totalEnLinea: number): { x: number; y: number } {
    if (/^[1-5]:[1-5]$/.test(p.grid || '')) {
      try {
        const [fila, columna] = p.grid.split(':').map(Number);

        const y = 108 - (fila * 20);

        const x = 50 + (columna - 3) * 19;

        return { x, y };
      } catch (e) {
        console.warn('Error parseando grid:', p.grid);
      }
    }

    // Fallback: Lógica manual por líneas si no hay grid
    const filaY: Record<string, number> = { gk: 87, df: 68, mc: 47, fw: 24 };
    const y = filaY[this.claveLinea(p)] ?? 50;

    let x: number;
    if (totalEnLinea === 1) {
      x = 50;
    } else {
      const margenLateral = 18;
      const espacioDisponible = 100 - (margenLateral * 2);
      x = Math.round(margenLateral + (espacioDisponible / (totalEnLinea - 1)) * indiceEnLinea);
    }

    return { x, y };
  }

  get participacionesFiltradas(): any[] {
    return this.titularesEquipo(this.equipoSeleccionado);
  }

  get suplentesFiltrados(): any[] {
    return this.suplentesEquipo(this.equipoSeleccionado);
  }

  cargarMediasComunidad(): void {
    this.votacionesService.obtenerMediasComunidad(this.idPartidoActivo).subscribe({
      next: (res: any) => {
        if (res.exito) {
          this.mediaPartidoComunidad = res.mediasGlobales?.mediaPartido || 0;
          this.mediaArbitroComunidad = res.mediasGlobales?.mediaArbitro || 0;
          this.totalVotosGlobales = res.mediasGlobales?.totalVotos || 0;
          this.totalVotosPartido = res.mediasGlobales?.totalVotosPartido ?? this.totalVotosGlobales;
          this.totalVotosArbitro = res.mediasGlobales?.totalVotosArbitro ?? this.totalVotosGlobales;
          this.mvpComunidad = res.mediasGlobales?.mvpComunidad || null;

          if (res.plantilla?.length > 0) {
            const todos = [...this.listaParticipaciones, ...this.listaSuplentes];
            todos.forEach(part => {
              const datosMedia = res.plantilla.find(
                (p: any) => p.id_participacion === part.id_participacion
              );
              part.mediaNotaComunidad  = datosMedia?.mediaNota  || 0;
              part.totalVotosComunidad = datosMedia?.totalVotos || 0;
            });
          }
        }
      },
      error: (err) => console.warn('No se pudieron cargar las medias:', err)
    });
  }

  cargarVotosPreviosDelUsuario(): void {
    if (!this.idUsuario || !this.idPartidoActivo) return;

    this.votacionesService.obtenerVotosPrevios(this.idUsuario, this.idPartidoActivo).subscribe({
      next: (res: any) => {
        if (res.exito) {
          if (res.votoGlobal) {
            this.notaPartido = res.votoGlobal.nota_partido;
            this.notaArbitro = res.votoGlobal.nota_arbitro;
            this.mvpSeleccionado = res.votoGlobal.id_participacion_mvp ?? null;
            this.globalInicial = JSON.stringify([this.notaPartido, this.notaArbitro, this.mvpSeleccionado]);
          }
          if (res.votosJugadores && Object.keys(res.votosJugadores).length > 0) {
            const todos = [...this.listaParticipaciones, ...this.listaSuplentes];
            todos.forEach(part => {
              if (res.votosJugadores[part.id_participacion] !== undefined) {
                part.notaSeleccionada = res.votosJugadores[part.id_participacion];
                this.votosIniciales.set(Number(part.id_participacion), Number(part.notaSeleccionada));
              }
            });
          }
        }
      },
      error: (err) => console.warn('Sin votos previos:', err)
    });
  }

  guardarTodoElFormulario(): void {
    if (!this.idUsuario) return;

    const todos = [...this.listaParticipaciones, ...this.listaSuplentes];
    const arrayVotosJugadores = todos
      .filter(part => part.notaSeleccionada !== null && part.notaSeleccionada !== undefined &&
        Number(part.notaSeleccionada) >= 0 && this.votosIniciales.get(Number(part.id_participacion)) !== Number(part.notaSeleccionada))
      .map(part => ({
        id_participacion: Number(part.id_participacion),
        nota: Number(part.notaSeleccionada)
      }));

    const payloadJugadores = { id_usuario: this.idUsuario, votos: arrayVotosJugadores };
    const datosVoto = {
      id_partido:   Number(this.idPartidoActivo),
      id_usuario:   this.idUsuario,
      nota_partido: this.notaPartido == null ? null : Number(this.notaPartido),
      nota_arbitro: this.notaArbitro == null ? null : Number(this.notaArbitro),
      id_participacion_mvp: this.mvpSeleccionado,
      omitir_global: this.globalInicial === JSON.stringify([this.notaPartido, this.notaArbitro, this.mvpSeleccionado])
    };
    if (!arrayVotosJugadores.length && datosVoto.omitir_global) {
      this.errorServidor = true;
      this.mensajeServidor = 'Selecciona al menos una valoración para guardar.';
      return;
    }

    if (typeof window !== 'undefined' && !navigator.onLine && !this.auth.esDemo() && !this.modoEjemplo) {
      this.guardarVotosOffline(payloadJugadores, datosVoto);
      return;
    }

    this.mensajeServidor = 'Guardando tus valoraciones...';
    this.errorServidor = false;

    const guardarGlobal = () => {
      if (datosVoto.omitir_global) {
        this.errorServidor = false;
        this.mensajeServidor = '¡Valoraciones guardadas con éxito!';
        this.cargarMediasComunidad();
        return;
      }
        this.votacionesService.votarPartidoGlobal(datosVoto).subscribe({
          next: () => {
            this.globalInicial = JSON.stringify([this.notaPartido, this.notaArbitro, this.mvpSeleccionado]);
            this.errorServidor = false;
            this.mensajeServidor = '¡Valoración global guardada con éxito!';
            this.cargarMediasComunidad();
          },
          error: (err: any) => {
            this.errorServidor = true;
            this.mensajeServidor = err.error?.mensaje || 'Error al guardar la valoración global.';
          }
        });
    };
    if (arrayVotosJugadores.length === 0) {
      guardarGlobal();
      return;
    }

    this.votacionesService.guardarVotosMasivos(payloadJugadores).subscribe({
      next: () => {
        arrayVotosJugadores.forEach(v => this.votosIniciales.set(v.id_participacion, v.nota));
        guardarGlobal();
      },
      error: (err: any) => {
        this.errorServidor = true;
        this.mensajeServidor = err.error?.mensaje || 'Error al guardar las notas de jugadores.';
      }
    });
  }

  guardarVotosOffline(payloadJugadores: any, datosVoto: any): void {
    if (typeof window === 'undefined') return;
    try {
      const queue = JSON.parse(almacenamiento().getItem('votos_offline') || '[]');
      const index = queue.findIndex((item: any) =>
        item.datosVoto.id_partido === datosVoto.id_partido &&
        item.datosVoto.id_usuario === datosVoto.id_usuario
      );

      const nuevoItem = { payloadJugadores, datosVoto };

      if (index !== -1) {
        queue[index] = nuevoItem;
      } else {
        queue.push(nuevoItem);
      }

      almacenamiento().setItem('votos_offline', JSON.stringify(queue));

      this.errorServidor = false;
      this.mensajeServidor = 'Sin conexión. Tu votación se ha guardado localmente en tu dispositivo y se enviará automáticamente cuando recuperes la conexión.';
    } catch (e) {
      console.error('Error al guardar votos offline en localStorage:', e);
      this.errorServidor = true;
      this.mensajeServidor = 'Error al intentar guardar tu votación localmente.';
    }
  }

  readonly textoNota = textoNota;
  obtenerColorNota(nota: number | null | undefined): string { return fondoNota(nota); }

  obtenerColorNumero(n: number): string { return fondoNota(n); }

  esMvp(part: any): boolean {
    if (!part || !part.mediaNotaComunidad || part.mediaNotaComunidad <= 0) return false;
    const todos = [...this.listaParticipaciones, ...this.listaSuplentes];
    const maxNota = Math.max(...todos.map(p => p.mediaNotaComunidad || 0));
    return maxNota > 0 && part.mediaNotaComunidad === maxNota;
  }

  cambiarEquipo(equipo: 'local' | 'visitante'): void {
    this.equipoSeleccionado = equipo;
  }

  irAlLogin(): void {
    this.router.navigate(['/login']);
  }
}
