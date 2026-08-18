import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { AuthService } from '../../services/auth';
import { VotacionesService } from '../../services/votaciones';
import { AcortarNombrePipe } from '../../pipes/acortar-nombre.pipe';

@Component({
  selector: 'app-votaciones',
  standalone: true,
  imports: [CommonModule, FormsModule, AcortarNombrePipe],
  templateUrl: './votaciones.html',
  styleUrl: './votaciones.css',
})
export class Votaciones implements OnInit, OnDestroy {

  idUsuario: string | null = null;
  idPartidoActivo: number = 0;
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
  jugadorActivo: number | null = null;
  suplenteActivo: number | null = null;

  mensajeServidor: string = '';
  errorServidor: boolean = false;

  notaArbitro: number = 5;
  notaPartido: number = 5;

  mediaPartidoComunidad: number = 0;
  mediaArbitroComunidad: number = 0;

  notasPosibles: number[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

  constructor(
    private auth: AuthService,
    private votacionesService: VotacionesService,
    private route: ActivatedRoute,
    private router: Router,
    private location: Location
  ) {}

  volver(): void {
    this.location.back();
  }

  irAEquipo(idEquipo: number): void {
    if (idEquipo) {
      this.router.navigate(['/equipo', idEquipo]);
    }
  }

  ngOnInit(): void {
    this.idUsuario = this.auth.obtenerIdUsuario();
    const idParam = this.route.snapshot.paramMap.get('idPartido');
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
    this.votacionesService.obtenerDetallePartido(this.idPartidoActivo).subscribe({
      next: (res: any) => {
        const partido = res.datos;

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
            if (jug.grid) return jug.grid.split(':')[0];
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
          if (p.grid) {
            y = 108 - (Number(filaActual) * 20);
          } else {
            const filaY: Record<string, number> = { gk: 88, df: 72, mc: 52, fw: 25 };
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
      },
      error: (err) => {
        console.error('Error al cargar el partido:', err);
        this.errorServidor = true;
        this.mensajeServidor = 'Error al cargar la plantilla del partido.';
      }
    });
  }

  private claveLinea(p: any): string {
    const pos = (p.posicion_campo || p.jugador?.posicion || '').toLowerCase();
    if (pos.includes('goalkeeper') || pos.includes('portero'))              return 'gk';
    if (pos.includes('defender')   || pos.includes('defensa'))              return 'df';
    if (pos.includes('midfielder') || pos.includes('medio') || pos.includes('centrocampista')) return 'mc';
    return 'fw';
  }

  private resolverCoordenadas(p: any, indiceEnLinea: number, totalEnLinea: number): { x: number; y: number } {
    if (p.grid) {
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
    const filaY: Record<string, number> = { gk: 88, df: 72, mc: 52, fw: 25 };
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
    const idEquipo = this.equipoSeleccionado === 'local'
      ? this.idEquipoLocal
      : this.idEquipoVisitante;
    return this.listaParticipaciones.filter(p => p.id_equipo === idEquipo);
  }

  get suplentesFiltrados(): any[] {
    const idEquipo = this.equipoSeleccionado === 'local'
      ? this.idEquipoLocal
      : this.idEquipoVisitante;
    return this.listaSuplentes.filter(p => p.id_equipo === idEquipo);
  }

  cargarMediasComunidad(): void {
    this.votacionesService.obtenerMediasComunidad(this.idPartidoActivo).subscribe({
      next: (res: any) => {
        if (res.exito) {
          this.mediaPartidoComunidad = res.mediasGlobales?.mediaPartido || 0;
          this.mediaArbitroComunidad = res.mediasGlobales?.mediaArbitro || 0;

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
          }
          if (res.votosJugadores && Object.keys(res.votosJugadores).length > 0) {
            const todos = [...this.listaParticipaciones, ...this.listaSuplentes];
            todos.forEach(part => {
              if (res.votosJugadores[part.id_participacion] !== undefined) {
                part.notaSeleccionada = res.votosJugadores[part.id_participacion];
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
      .filter(part => part.notaSeleccionada !== null && part.notaSeleccionada !== undefined && Number(part.notaSeleccionada) > 0)
      .map(part => ({
        id_participacion: Number(part.id_participacion),
        nota: Number(part.notaSeleccionada)
      }));

    const payloadJugadores = { id_usuario: this.idUsuario, votos: arrayVotosJugadores };
    const datosVoto = {
      id_partido:   Number(this.idPartidoActivo),
      id_usuario:   this.idUsuario,
      nota_partido: Number(this.notaPartido),
      nota_arbitro: Number(this.notaArbitro)
    };

    if (typeof window !== 'undefined' && !navigator.onLine) {
      this.guardarVotosOffline(payloadJugadores, datosVoto);
      return;
    }

    this.mensajeServidor = 'Guardando tus valoraciones...';
    this.errorServidor = false;

    if (arrayVotosJugadores.length === 0) {
        this.votacionesService.votarPartidoGlobal(datosVoto).subscribe({
          next: () => {
            this.errorServidor = false;
            this.mensajeServidor = '¡Valoración global guardada con éxito!';
            this.cargarMediasComunidad();
          },
          error: (err: any) => {
            this.errorServidor = true;
            this.mensajeServidor = err.error?.mensaje || 'Error al guardar la valoración global.';
          }
        });
        return;
    }

    this.votacionesService.guardarVotosMasivos(payloadJugadores).subscribe({
      next: () => {
        this.votacionesService.votarPartidoGlobal(datosVoto).subscribe({
          next: () => {
            this.errorServidor = false;
            this.mensajeServidor = '¡Votación guardada con éxito!';
            this.cargarMediasComunidad();
          },
          error: (err: any) => {
            this.errorServidor = true;
            this.mensajeServidor = err.error?.mensaje || 'Error al guardar la valoración global.';
          }
        });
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
      const queue = JSON.parse(localStorage.getItem('votos_offline') || '[]');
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

      localStorage.setItem('votos_offline', JSON.stringify(queue));
      
      this.errorServidor = false;
      this.mensajeServidor = 'Sin conexión. Tu votación se ha guardado localmente en tu dispositivo y se enviará automáticamente cuando recuperes la conexión.';
    } catch (e) {
      console.error('Error al guardar votos offline en localStorage:', e);
      this.errorServidor = true;
      this.mensajeServidor = 'Error al intentar guardar tu votación localmente.';
    }
  }

  toggleSelector(idx: number): void {
    this.suplenteActivo = null;
    this.jugadorActivo = this.jugadorActivo === idx ? null : idx;
  }

  toggleSelectorSuplente(idx: number): void {
    this.jugadorActivo = null;
    this.suplenteActivo = this.suplenteActivo === idx ? null : idx;
  }

  cerrarSelector(): void {
    this.jugadorActivo = null;
    this.suplenteActivo = null;
  }

  seleccionarNota(idx: number, nota: number): void {
    this.participacionesFiltradas[idx].notaSeleccionada = nota;
    this.jugadorActivo = null;
  }

  seleccionarNotaSuplente(idx: number, nota: number): void {
    this.suplentesFiltrados[idx].notaSeleccionada = nota;
    this.suplenteActivo = null;
  }

  getPosPopup(idx: number): string {
    const posY = this.participacionesFiltradas[idx]?.posY || 50;
    return posY < 20 ? `calc(${posY}% + 52px)` : `calc(${posY}% - 68px)`;
  }

  getTransformPopup(idx: number): string {
    const posX = this.participacionesFiltradas[idx]?.posX || 50;
    
    if (posX < 30) {
      return 'translateX(-15%)'; 
    } else if (posX > 70) {
      return 'translateX(-85%)'; 
    }
    return 'translateX(-50%)'; 
  }

  obtenerColorNota(nota: number): string {
    if (!nota || nota === 0) return '#94a3b8';
    if (nota >= 7.5) return '#2e7d32';
    if (nota >= 6.0) return '#4caf50';
    if (nota >= 5.0) return '#ff9800';
    return '#e53935';
  }

  obtenerColorNumero(n: number): string {
    const cols: Record<number, string> = {
      0: '#7f1d1d', 1: '#b91c1c', 2: '#dc2626', 3: '#ea580c',
      4: '#f97316', 5: '#eab308', 6: '#84cc16',
      7: '#22c55e', 8: '#16a34a', 9: '#0284c7', 10: '#0369a1'
    };
    return cols[n] || '#888';
  }

  esMvp(part: any): boolean {
    if (!part || !part.mediaNotaComunidad || part.mediaNotaComunidad <= 0) return false;
    const todos = [...this.listaParticipaciones, ...this.listaSuplentes];
    const maxNota = Math.max(...todos.map(p => p.mediaNotaComunidad || 0));
    return maxNota > 0 && part.mediaNotaComunidad === maxNota;
  }

  cambiarEquipo(equipo: 'local' | 'visitante'): void {
    this.equipoSeleccionado = equipo;
    this.jugadorActivo = null;
  }

  irAlLogin(): void {
    this.router.navigate(['/login']);
  }
}