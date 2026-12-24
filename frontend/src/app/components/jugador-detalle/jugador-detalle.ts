import { API_FUTVOTE } from '../../../environments/api';
import { fondoNota, fondoNotaSuave, textoNota } from '../../utils/color-nota';
import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { Chart } from 'chart.js/auto';
import { Subscription } from 'rxjs';
import { Analitica } from '../analitica/analitica';
import { SelectorHistorial } from '../selector-historial/selector-historial';
import { AmbitoCompeticion, parametrosAmbito } from '../../services/competiciones';

interface NotaJugador { jornada: number | null; etiqueta: string; valor: number; }

@Component({
  selector: 'app-jugador-detalle',
  standalone: true,
  imports: [CommonModule, RouterLink, Analitica, SelectorHistorial],
  templateUrl: './jugador-detalle.html',
  styleUrl: './jugador-detalle.css',
})

export class JugadorDetalle implements OnInit, OnDestroy {
  idJugador: number = 0;
  jugadorData: any = null;
  mensajeError: string = '';
  chart: any = null;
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
    return (this.jugadorData?.rendimiento || []).flatMap((valor: number | null, i: number) =>
      valor != null && Number.isFinite(Number(valor)) ? [{ jornada: i + 1, etiqueta: 'Jornada ' + (i + 1), valor: Number(valor) }] : []);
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
    setTimeout(() => this.renderizarGrafica(), 0);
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
      this.cargarDetalleJugador();
    });
  }

  ngOnDestroy(): void {
    if (this.routeSub) this.routeSub.unsubscribe();
    this.cargaSub?.unsubscribe();
    if (this.chart) this.chart.destroy();
  }

  cargarDetalleJugador(ambito?: AmbitoCompeticion): void {
    this.cargaSub?.unsubscribe();
    this.mensajeError = '';
    this.cargaSub = this.http.get(`${this.apiUrl}/${this.idJugador}`, { params: parametrosAmbito(ambito) }).subscribe({
      next: (res: any) => {
        if (res.exito) {
          this.jugadorData = res.datos;
          setTimeout(() => this.renderizarGrafica(), 100);
        }
      },
      error: (err) => {
        this.mensajeError = "No se pudo cargar la información del jugador.";
      }
    });
  }

  renderizarGrafica(): void {
    if (this.chart) this.chart.destroy();

    const canvas = document.getElementById('canvasRendimientoJugador') as HTMLCanvasElement;
    if (!canvas || !this.jugadorData || !this.notasPeriodo.length) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const gradient = ctx.createLinearGradient(0, 0, 0, 220);
    gradient.addColorStop(0, 'rgba(59, 130, 246, 0.25)');
    gradient.addColorStop(1, 'rgba(59, 130, 246, 0.00)');

    const notas = this.notasPeriodo;
    const datos = notas.map(n => n.valor);
    const labelsJornadas = notas.map(n => n.jornada != null ? 'J' + n.jornada : n.etiqueta);

    this.chart = new Chart(canvas, {
      type: 'line',
      data: {
        labels: labelsJornadas,
        datasets: [{
          label: 'Nota media',
          data: datos,
          borderColor: '#3b82f6',
          backgroundColor: gradient,
          fill: true,
          borderWidth: 3,
          tension: 0.4,
          spanGaps: false,
          pointRadius: 4,
          pointBackgroundColor: datos.map(n => fondoNota(n)),
          pointBorderColor: '#ffffff',
          pointBorderWidth: 1,
          pointHoverRadius: 6
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        layout: { padding: { top: 10, bottom: 5, left: 5, right: 15 } },
        scales: {
          y: {
            min: 0,
            max: 10,
            border: { display: false },
            ticks: { stepSize: 2, color: '#94a3b8', font: { family: 'Segoe UI', size: 11 } },
            grid: { color: 'rgba(148, 163, 184, 0.16)' }
          },
          x: {
            border: { display: false },
            ticks: { maxTicksLimit: 7, color: '#94a3b8', font: { family: 'Segoe UI', size: 11 } },
            grid: { display: false }
          }
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: '#0f172a',
            padding: 10,
            cornerRadius: 8,
            callbacks: {
              title: items => notas[items[0].dataIndex]?.etiqueta || '',
              label: (context) => ` Nota: ${context.parsed.y}`
            }
          }
        }
      }
    });
  }
}
