import { API_FUTVOTE } from '../../../environments/api';
import { fondoNota, fondoNotaSuave, textoNota } from '../../utils/color-nota';
import { Component, OnInit, OnDestroy, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { PuntoSerie, SerieAnalitica } from '../serie-analitica/serie-analitica';
import { Subscription } from 'rxjs';
import { Analitica } from '../analitica/analitica';
import { SelectorHistorial } from '../selector-historial/selector-historial';
import { AmbitoCompeticion, parametrosAmbito } from '../../services/competiciones';
import { urlBanderaPais } from '../../utils/bandera-pais';

interface NotaJugador { jornada: number | null; etiqueta: string; valor: number; }

@Component({
  selector: 'app-jugador-detalle',
  standalone: true,
  imports: [CommonModule, RouterLink, Analitica, SelectorHistorial, SerieAnalitica],
  templateUrl: './jugador-detalle.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './jugador-detalle.css',
})

export class JugadorDetalle implements OnInit, OnDestroy {
  readonly urlBanderaPais = urlBanderaPais;
  idJugador: number = 0;
  jugadorData: any = null;
  mensajeError: string = '';
  puntosGrafica: PuntoSerie[] = [];
  private rendimientoAnterior: unknown;
  private notasAlternativas: NotaJugador[] = [];
  temporadaCompleta = false;
  fotoFallida = false;
  private routeSub!: Subscription;
  private cargaSub?: Subscription;
  private apiUrl = API_FUTVOTE + 'jugadores';

  constructor(
    private route: ActivatedRoute, 
    private http: HttpClient,
    private location: Location
  ) {}

  volver(): void {
    this.location.back();
  }

  get iniciales(): string {
    return (this.jugadorData?.nombre || '?').trim().split(/\s+/).slice(0, 2)
      .map((parte: string) => parte[0]).join('').toUpperCase();
  }

  get fotoDisponible(): string {
    return this.fotoFallida ? '' : (this.jugadorData?.foto_url || this.jugadorData?.foto || '');
  }

  get notasDisponibles(): NotaJugador[] {
    if (this.jugadorData?.serieRendimiento) return this.jugadorData.serieRendimiento;
    const rendimiento = this.jugadorData?.rendimiento;
    if (rendimiento !== this.rendimientoAnterior) {
      this.rendimientoAnterior = rendimiento;
      this.notasAlternativas = (rendimiento || []).flatMap((valor: number | null, i: number) =>
        valor != null && Number.isFinite(Number(valor)) ? [{ jornada: i + 1, etiqueta: 'Jornada ' + (i + 1), valor: Number(valor) }] : []);
    }
    return this.notasAlternativas;
  }

  get notasPeriodo(): NotaJugador[] {
    return this.temporadaCompleta ? this.notasDisponibles : this.notasDisponibles.slice(-10);
  }

  get mediaPeriodo(): number {
    const notas = this.notasPeriodo;
    return notas.length ? notas.reduce((suma, n) => suma + n.valor, 0) / notas.length : 0;
  }

  get maximaPeriodo(): number {
    return Math.max(0, ...this.notasPeriodo.map(n => n.valor));
  }

  get notasRecientes(): NotaJugador[] {
    return this.notasDisponibles.slice(-5).reverse();
  }

  cambiarRango(completa: boolean): void {
    if (this.temporadaCompleta === completa) return;
    this.temporadaCompleta = completa;
    this.actualizarSerie();
  }

  formatearPosicion(pos: string): string {
    if (!pos || pos === 'Unknown') return '';
    const mapa: Record<string, string> = {
      'G': 'Portero', 'GK': 'Portero', 'Goalkeeper': 'Portero',
      'D': 'Defensa', 'DF': 'Defensa', 'Defender': 'Defensa',
      'M': 'Centrocampista', 'MF': 'Centrocampista', 'Midfielder': 'Centrocampista',
      'F': 'Delantero', 'FW': 'Delantero', 'Forward': 'Delantero', 'Attacker': 'Delantero'
    };
    return mapa[pos] || pos;
  }

  readonly textoNota = textoNota;
  obtenerColorNota(nota: number | null | undefined): string { return fondoNota(nota); }

  obtenerColorNotaRgba(nota: number | null | undefined, alpha: number = 0.12): string { return fondoNotaSuave(nota, alpha); }

  ngOnInit(): void {
    this.routeSub = this.route.paramMap.subscribe(params => {
      this.idJugador = Number(params.get('idJugador'));
      this.fotoFallida = false;
      this.temporadaCompleta = false;
      this.jugadorData = null;
      this.puntosGrafica = [];
      this.cargarDetalleJugador();
    });
  }

  ngOnDestroy(): void {
    if (this.routeSub) this.routeSub.unsubscribe();
    this.cargaSub?.unsubscribe();
  }

  cargarDetalleJugador(ambito?: AmbitoCompeticion): void {
    this.cargaSub?.unsubscribe();
    this.mensajeError = '';
    this.cargaSub = this.http.get(`${this.apiUrl}/${this.idJugador}`, { params: parametrosAmbito(ambito) }).subscribe({
      next: (res: any) => {
        if (res.exito) {
          this.jugadorData = res.datos;
          this.actualizarSerie();
        }
      },
      error: (err) => {
        this.mensajeError = "No se pudo cargar la información del jugador.";
      }
    });
  }

  private actualizarSerie(): void {
    this.puntosGrafica = this.notasPeriodo.map(n => ({
      etiqueta: n.jornada != null ? 'J' + n.jornada : n.etiqueta, valor: n.valor
    }));
  }
}
