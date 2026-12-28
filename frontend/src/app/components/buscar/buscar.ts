import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';

import { FormsModule } from '@angular/forms';
import { Estadisticas } from '../../services/estadisticas';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { CustomSelect, OpcionSelect } from '../custom-select/custom-select';
import { estadoPartido } from '../estado-partido/estado-partido';
import { SelectorCompeticion } from '../selector-competicion/selector-competicion';
import { AmbitoCompeticion, CompeticionesService, Competicion } from '../../services/competiciones';
import { SeguimientoCompeticiones } from '../../services/seguimiento-competiciones';
import { normalizarBusqueda } from '../../utils/clubes';
import { formatearTemporada } from '../../utils/temporada';
import { etiquetaRonda } from '../../utils/rondas';
import { Subscription } from 'rxjs';
import { TarjetaPartido } from '../tarjeta-partido/tarjeta-partido';
import { EstadoCarga } from '../estado-carga/estado-carga';
import { urlBanderaPais } from '../../utils/bandera-pais';

@Component({
  selector: 'app-buscar',
  standalone: true,
  imports: [FormsModule, RouterLink, CustomSelect, SelectorCompeticion, TarjetaPartido, EstadoCarga],
  templateUrl: './buscar.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './buscar.css',
})
export class Buscar implements OnInit {
  readonly estadoPartido = estadoPartido;
  readonly etiquetaRonda = etiquetaRonda;
  ambito?: AmbitoCompeticion;
  rondaSeleccionada = '';
  private cargaRondas?: Subscription;
  private busqueda?: Subscription;
  private catalogoSub?: Subscription;
  private clubesSub?: Subscription;
  readonly urlBanderaPais = urlBanderaPais;
  paisSeleccionado = '';
  competicionSeleccionada = '';
  paisesEquipos: string[] = [];
  paisesJugadores: string[] = [];
  competicionesFiltro: { id_competicion: number; nombre: string }[] = [];
  imagenesFallidas = new Set<number>();
  errorBusqueda = '';
  filtrosAbiertos = false;
  get hayFiltrosActivos(): boolean {
    return !!(this.textoBusqueda.trim() || this.rondaSeleccionada || this.posicionSeleccionada ||
      this.estadoPartidoSeleccionado || this.equipoJugadorSeleccionado || this.paisSeleccionado || this.competicionSeleccionada);
  }

  get opcionesPaises(): OpcionSelect[] {
    const paises = this.pestanaActiva === 'equipos' ? this.paisesEquipos : this.paisesJugadores;
    return [{ valor: '', etiqueta: 'Todos los países' }, ...paises.map(p => ({ valor: p, etiqueta: p }))];
  }
  get opcionesCompeticiones(): OpcionSelect[] {
    return [{ valor: '', etiqueta: 'Todas las competiciones' }, ...this.competicionesFiltro.map(c =>
      ({ valor: String(c.id_competicion), etiqueta: c.nombre }))];
  }
  textoBusqueda: string = '';
  jornadaSeleccionada: string = '';
  posicionSeleccionada: string = '';
  estadoPartidoSeleccionado: string = '';
  equipoJugadorSeleccionado: string = '';

  pestanaActiva: 'partidos' | 'equipos' | 'jugadores' | 'competiciones' = 'partidos';
  listaCompeticiones: Competicion[] = [];
  cargandoCompeticiones = false;
  errorCompeticiones = '';
  readonly temporadaTexto = formatearTemporada;
  private listaCompeticionesCargada = false;
  private competicionesSub?: Subscription;
  cargando: boolean = false;
  hayMas: boolean = false; // Controla la visibilidad del botón para cargar la siguiente tanda

  resultados = {
    partidos: [] as any[],
    equipos: [] as any[],
    jugadores: [] as any[]
  };

  listaClubesDesplegable: any[] = [];

  opcionesJornadas: OpcionSelect[] = [{ valor: '', etiqueta: 'Todas las rondas' }];

  opcionesEstados: OpcionSelect[] = [
    { valor: '', etiqueta: 'Todos los estados' },
    { valor: '2', etiqueta: 'Finalizados' },
    { valor: '1', etiqueta: 'En juego' },
    { valor: '0', etiqueta: 'Por jugar' },
    { valor: '3', etiqueta: 'Con incidencias' }
  ];

  opcionesPosiciones: OpcionSelect[] = [
    { valor: '', etiqueta: 'Cualquier posición' },
    { valor: 'Goalkeeper', etiqueta: 'Portero' },
    { valor: 'Defender', etiqueta: 'Defensa' },
    { valor: 'Midfielder', etiqueta: 'Centrocampista' },
    { valor: 'Attacker', etiqueta: 'Delantero' }
  ];

  get opcionesClubes(): OpcionSelect[] {
    return [
      { valor: '', etiqueta: 'Todos los clubes' },
      ...this.listaClubesDesplegable.map(c => ({ valor: String(c.id_equipo), etiqueta: c.nombre }))
    ];
  }

  limitePorPagina: number = 15;
  private timerBusqueda: any = null;

  constructor(
    private estadisticasService: Estadisticas,
    private competiciones: CompeticionesService,
    private router: Router, private ruta: ActivatedRoute, public seguimiento: SeguimientoCompeticiones
  ) {}

  irAEquipo(idEquipo: number): void {
    if (idEquipo) {
      this.router.navigate(['/app/equipo', idEquipo]);
    }
  }

  irAJugador(idJugador: number): void {
    if (idJugador) {
      this.router.navigate(['/app/jugador', idJugador]);
    }
  }

  irAPartido(idPartido: number): void {
    if (idPartido) {
      this.router.navigate(['/app/votaciones', idPartido]);
    }
  }

  ngOnInit(): void {
    if (this.ruta.snapshot.queryParamMap.get('tipo') === 'competiciones') this.cambiarPestana('competiciones');
  }

  get competicionesFiltradas(): Competicion[] {
    const texto = normalizarBusqueda(this.textoBusqueda);
    return this.listaCompeticiones.filter(c => !texto || normalizarBusqueda(c.nombre + ' ' + c.pais).includes(texto));
  }
  cargarCompeticiones(): void {
    this.seguimiento.cargar();
    if (this.listaCompeticionesCargada || this.cargandoCompeticiones) return;
    this.cargandoCompeticiones = true; this.errorCompeticiones = '';
    this.competicionesSub = this.competiciones.obtenerCatalogo().subscribe({
      next: r => {
        this.listaCompeticiones = r.competiciones; this.cargandoCompeticiones = false;
        this.listaCompeticionesCargada = r.disponible;
        if (!r.disponible) this.errorCompeticiones = 'El catálogo no está disponible.';
      },
      error: () => { this.cargandoCompeticiones = false; this.errorCompeticiones = 'No se pudieron cargar las competiciones.'; }
    });
  }

  cambiarAmbito(ambito: AmbitoCompeticion): void {
    this.cargaRondas?.unsubscribe();
    this.busqueda?.unsubscribe();
    this.ambito = ambito;
    this.rondaSeleccionada = '';
    this.opcionesJornadas = [{ valor: '', etiqueta: 'Todas las rondas' }];
    if (ambito.competicion != null && ambito.temporada == null) {
      this.resultados = { partidos: [], equipos: [], jugadores: [] };
      this.cargando = false;
      this.hayMas = false;
      return;
    }
    this.cargaRondas = this.competiciones.obtenerRondas(ambito).subscribe({
      next: res => this.opcionesJornadas = [{ valor: '', etiqueta: 'Todas las rondas' }, ...res.rondas],
      error: () => {}
    });
    this.ejecutarBusqueda(false);
  }

  cargarClubesFiltro(): void {
    if (this.listaClubesDesplegable.length || this.clubesSub) return;
    const cargarPagina = (ultimo: string) => {
      this.clubesSub = this.estadisticasService.buscarEntidades('equipos', { ultimo, limite: '100' }).subscribe({
        next: res => {
          const filas = res.datos?.equipos || [];
          this.listaClubesDesplegable.push(...filas);
          if (res.datos?.hayMas && filas.length) cargarPagina(String(filas[filas.length - 1].id_equipo));
        },
        error: () => { this.clubesSub = undefined; }
      });
    };
    cargarPagina('');
  }

  cargarCatalogo(): void {
    if (this.catalogoSub) return;
    this.catalogoSub = this.estadisticasService.filtrosBusqueda().subscribe({
      next: res => {
        this.paisesEquipos = res.datos?.paisesEquipos || [];
        this.paisesJugadores = res.datos?.paisesJugadores || [];
        this.competicionesFiltro = res.datos?.competiciones || [];
      },
      error: () => { this.catalogoSub = undefined; this.errorBusqueda = 'No se pudieron cargar los filtros.'; }
    });
  }

  cambiarPestana(pestana: 'partidos' | 'equipos' | 'jugadores' | 'competiciones'): void {
    if (this.pestanaActiva === pestana) return;
    this.pestanaActiva = pestana;
    this.filtrosAbiertos = false;
    this.paisSeleccionado = ''; this.competicionSeleccionada = '';
    this.posicionSeleccionada = ''; this.equipoJugadorSeleccionado = '';
    this.busqueda?.unsubscribe();
    if (pestana === 'competiciones') { this.cargando = false; this.cargarCompeticiones(); return; }
    if (pestana !== 'partidos') this.cargarCatalogo();
    if (pestana === 'jugadores') this.cargarClubesFiltro();
    this.ejecutarBusqueda(false);
  }

  onInputTexto(): void {
    if (this.timerBusqueda) {
      clearTimeout(this.timerBusqueda);
    }
    this.timerBusqueda = setTimeout(() => {
      this.ejecutarBusqueda(false);
    }, 300);
  }

  // El parámetro 'cargarMas' define si añadimos datos a la lista existente o si empezamos una nueva búsqueda de cero
  ejecutarBusqueda(cargarMas: boolean = false): void {
    if (this.pestanaActiva === 'competiciones') return;
    if (this.pestanaActiva === 'partidos' && (!this.ambito || (this.ambito.competicion != null && this.ambito.temporada == null))) return;
    this.busqueda?.unsubscribe();
    this.cargando = true;
    this.errorBusqueda = '';
    let ultimoId = '';

    if (cargarMas) {
      ultimoId = this.obtenerUltimoIdActual();
    } else {
      // Si es una búsqueda nueva, limpiamos los arrays antes de rellenar
      this.resultados.partidos = [];
      this.resultados.equipos = [];
      this.resultados.jugadores = [];
    }

    const consulta = this.pestanaActiva === 'partidos' ? this.estadisticasService.obtenerPartidosFiltradosAvanzado({
      jornada: this.jornadaSeleccionada,
      equipo: this.textoBusqueda,
      tipo: this.pestanaActiva,
      posicion: this.posicionSeleccionada,
      estadoPartido: this.estadoPartidoSeleccionado,
      equipoId: this.equipoJugadorSeleccionado,
      ultimoId: ultimoId,
      limite: this.limitePorPagina,
      ambito: this.pestanaActiva === 'partidos' ? this.ambito : undefined,
      ronda: this.pestanaActiva === 'partidos' ? this.rondaSeleccionada : undefined
    }) : this.estadisticasService.buscarEntidades(this.pestanaActiva, {
      texto: this.textoBusqueda, pais: this.paisSeleccionado, competicion: this.competicionSeleccionada,
      equipo: this.equipoJugadorSeleccionado, posicion: this.posicionSeleccionada,
      ultimo: ultimoId, limite: String(this.limitePorPagina)
    });
    this.busqueda = consulta.subscribe({
      next: (res) => {
        if (res.exito && res.datos) {
          if (cargarMas) {
            // Concatenamos los nuevos elementos al fondo del array que ya se está mostrando
            this.resultados.partidos = [...this.resultados.partidos, ...(res.datos.partidos || [])];
            this.resultados.equipos = [...this.resultados.equipos, ...(res.datos.equipos || [])];
            this.resultados.jugadores = [...this.resultados.jugadores, ...(res.datos.jugadores || [])];
          } else {
            this.resultados.partidos = res.datos.partidos || [];
            this.resultados.equipos = res.datos.equipos || [];
            this.resultados.jugadores = res.datos.jugadores || [];
          }
          this.hayMas = res.datos.hayMas || false;
        }
        this.cargando = false;
      },
      error: (err) => {
        this.errorBusqueda = 'No se pudo completar la búsqueda. Inténtalo de nuevo.';
        this.cargando = false;
      }
    });
  }

  // Evalúa cuál es el último ID renderizado según la pestaña activa para usarlo como cursor
  private obtenerUltimoIdActual(): string {
    if (this.pestanaActiva === 'partidos' && this.resultados.partidos.length > 0) {
      return this.resultados.partidos[this.resultados.partidos.length - 1].id_partido.toString();
    }
    if (this.pestanaActiva === 'equipos' && this.resultados.equipos.length > 0) {
      return this.resultados.equipos[this.resultados.equipos.length - 1].id_equipo.toString();
    }
    if (this.pestanaActiva === 'jugadores' && this.resultados.jugadores.length > 0) {
      return this.resultados.jugadores[this.resultados.jugadores.length - 1].id_jugador.toString();
    }
    return '';
  }

  limpiarBuscador(): void {
    this.textoBusqueda = '';
    this.jornadaSeleccionada = '';
    this.rondaSeleccionada = '';
    this.posicionSeleccionada = '';
    this.estadoPartidoSeleccionado = '';
    this.equipoJugadorSeleccionado = '';
    this.paisSeleccionado = ''; this.competicionSeleccionada = '';
    this.ejecutarBusqueda(false);
  }

  ngOnDestroy(): void {
    this.busqueda?.unsubscribe();
    this.cargaRondas?.unsubscribe();
    this.catalogoSub?.unsubscribe();
    this.clubesSub?.unsubscribe();
    this.competicionesSub?.unsubscribe();
    if (this.timerBusqueda) clearTimeout(this.timerBusqueda);
  }
}
