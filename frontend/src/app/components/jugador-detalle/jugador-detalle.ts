import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { Chart } from 'chart.js/auto';
import { Subscription } from 'rxjs';

@Component({
  selector: 'app-jugador-detalle',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './jugador-detalle.html',
  styleUrl: './jugador-detalle.css',
})

export class JugadorDetalle implements OnInit, OnDestroy {
  idJugador: number = 0;
  jugadorData: any = null;
  mensajeError: string = '';
  chart: any = null;
  private routeSub!: Subscription;
  private apiUrl = 'http://localhost:4000/api/jugadores';

  constructor(
    private route: ActivatedRoute, 
    private http: HttpClient,
    private location: Location
  ) {}

  volver(): void {
    this.location.back();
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

  obtenerColorNota(nota: number): string {
    if (!nota || nota === 0) return '#cbd5e0';
    if (nota >= 7.5) return '#2e7d32'; 
    if (nota >= 6.0) return '#4caf50'; 
    if (nota >= 5.0) return '#ff9800'; 
    return '#e53935'; 
  }

  obtenerColorNotaRgba(nota: number, alpha: number = 0.12): string {
    if (!nota || nota === 0) return '#ffffff';
    if (nota >= 7.5) return `rgba(46, 125, 50, ${alpha})`; 
    if (nota >= 6.0) return `rgba(76, 175, 80, ${alpha})`; 
    if (nota >= 5.0) return `rgba(255, 152, 0, ${alpha})`; 
    return `rgba(229, 57, 53, ${alpha})`; 
  }

  ngOnInit(): void {
    this.routeSub = this.route.paramMap.subscribe(params => {
      this.idJugador = Number(params.get('idJugador'));
      this.cargarDetalleJugador();
    });
  }

  ngOnDestroy(): void {
    if (this.routeSub) this.routeSub.unsubscribe();
    if (this.chart) this.chart.destroy();
  }

  cargarDetalleJugador(): void {
    this.http.get(`${this.apiUrl}/${this.idJugador}`).subscribe({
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
    if (!canvas || !this.jugadorData || !this.jugadorData.rendimiento) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const gradient = ctx.createLinearGradient(0, 0, 0, 220);
    gradient.addColorStop(0, 'rgba(59, 130, 246, 0.25)');
    gradient.addColorStop(1, 'rgba(59, 130, 246, 0.00)');

    const labelsJornadas = Array.from({ length: 38 }, (_, i) => `J${i + 1}`);

    this.chart = new Chart(canvas, {
      type: 'line',
      data: {
        labels: labelsJornadas,
        datasets: [{
          label: 'Nota media',
          data: this.jugadorData.rendimiento,
          borderColor: '#3b82f6',
          backgroundColor: gradient,
          fill: true,
          borderWidth: 3,
          tension: 0.4,
          spanGaps: true,
          pointRadius: 2,
          pointBackgroundColor: '#3b82f6',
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
            grid: { color: '#f1f5f9' }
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
              label: (context) => ` Nota: ${context.parsed.y}`
            }
          }
        }
      }
    });
  }
}