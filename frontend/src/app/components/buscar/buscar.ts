import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Estadisticas } from '../../services/estadisticas';
import { Router, RouterLink } from '@angular/router';
import { CustomSelect, OpcionSelect } from '../custom-select/custom-select';
import { EstadoPartidoComponent, estadoPartido } from '../estado-partido/estado-partido';

@Component({
  selector: 'app-buscar',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, CustomSelect, EstadoPartidoComponent],
  templateUrl: './buscar.html',
  styleUrl: './buscar.css',
})
export class Buscar implements OnInit {
  readonly estadoPartido = estadoPartido;
  textoBusqueda: string = '';
  jornadaSeleccionada: string = '';
  posicionSeleccionada: string = '';
  estadoPartidoSeleccionado: string = '';
  equipoJugadorSeleccionado: string = ''; 
  
  pestanaActiva: 'partidos' | 'equipos' | 'jugadores' = 'partidos';
  cargando: boolean = false;
  hayMas: boolean = false; // Controla la visibilidad del botón para cargar la siguiente tanda

  resultados = {
    partidos: [] as any[],
    equipos: [] as any[],
    jugadores: [] as any[]
  };

  listaClubesDesplegable: any[] = []; 
  
  opcionesJornadas: OpcionSelect[] = [
    { valor: '', etiqueta: 'Todas las jornadas' },
    ...Array.from({ length: 38 }, (_, i) => ({ valor: String(i + 1), etiqueta: `Jornada ${i + 1}` }))
  ];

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
    private router: Router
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
    this.ejecutarBusqueda(false);
    this.cargarClubesFiltro(); 
  }

  cargarClubesFiltro(): void {
    this.estadisticasService.obtenerPartidosFiltradosAvanzado({
      jornada: '', equipo: '', tipo: 'equipos', posicion: '', estadoPartido: '', equipoId: '', ultimoId: '', limite: 100
    }).subscribe({
      next: (res) => {
        if (res.exito && res.datos) {
          this.listaClubesDesplegable = res.datos.equipos || [];
        }
      }
    });
  }

  cambiarPestana(pestana: 'partidos' | 'equipos' | 'jugadores'): void {
    this.pestanaActiva = pestana;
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
    this.cargando = true;
    let ultimoId = '';

    if (cargarMas) {
      ultimoId = this.obtenerUltimoIdActual();
    } else {
      // Si es una búsqueda nueva, limpiamos los arrays antes de rellenar
      this.resultados.partidos = [];
      this.resultados.equipos = [];
      this.resultados.jugadores = [];
    }

    this.estadisticasService.obtenerPartidosFiltradosAvanzado({
      jornada: this.jornadaSeleccionada,
      equipo: this.textoBusqueda,
      tipo: this.pestanaActiva,
      posicion: this.posicionSeleccionada,
      estadoPartido: this.estadoPartidoSeleccionado,
      equipoId: this.equipoJugadorSeleccionado,
      ultimoId: ultimoId,
      limite: this.limitePorPagina
    })
    .subscribe({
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
        console.error('Error al realizar la consulta en el buscador:', err);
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
    this.posicionSeleccionada = '';
    this.estadoPartidoSeleccionado = '';
    this.equipoJugadorSeleccionado = '';
    this.ejecutarBusqueda(false);
  }
}