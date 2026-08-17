import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { EquiposService } from '../../services/equipos'; 
import { Chart } from 'chart.js/auto';
import { Subscription } from 'rxjs';

@Component({
  selector: 'app-equipo-detalle',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './equipo-detalle.html',
  styleUrl: './equipo-detalle.css',
})
export class EquipoDetalle implements OnInit, OnDestroy {
  idEquipo: number = 0;
  equipoData: any = null;
  activeTab: 'datos' | 'partidos' | 'jugadores' = 'datos';
  mensajeError: string = '';
  chart: any = null;
  private routeSub!: Subscription;

  constructor(
    private route: ActivatedRoute,
    private equiposService: EquiposService,
    private location: Location
  ) {}

  volver(): void {
    this.location.back();
  }

  ngOnInit(): void {
    this.routeSub = this.route.paramMap.subscribe(params => {
      this.idEquipo = Number(params.get('idEquipo'));
      this.cargarDetalleEquipo();
    });
  }

  ngOnDestroy(): void {
    if (this.routeSub) {
      this.routeSub.unsubscribe();
    }
    if (this.chart) {
      this.chart.destroy();
    }
  }

  cargarDetalleEquipo(): void {
    this.equiposService.obtenerDetalle(this.idEquipo).subscribe({
      next: (res: any) => {
        if (res.exito) {
           this.equipoData = res.datos;
           if (this.activeTab === 'datos') {
             setTimeout(() => this.renderizarGrafica(), 100);
           }
        }
      },
      error: (err) => {
        const errorReal = err.error?.mensaje || err.message;
        this.mensajeError = "Fallo DB: " + errorReal; 
      }
    });
  }

  formatearPosicion(pos: string): string {
    if (!pos || pos === 'Unknown') return '';
    const mapa: Record<string, string> = {
      'G': 'Portero',
      'GK': 'Portero',
      'Goalkeeper': 'Portero',
      'D': 'Defensa',
      'DF': 'Defensa',
      'Defender': 'Defensa',
      'M': 'Centrocampista',
      'MF': 'Centrocampista',
      'Midfielder': 'Centrocampista',
      'F': 'Delantero',
      'FW': 'Delantero',
      'Forward': 'Delantero',
      'Attacker': 'Delantero'
    };
    return mapa[pos] || pos;
  }

  obtenerMejorPartido(): any {
    if (!this.equipoData || !this.equipoData.partidos || this.equipoData.partidos.length === 0) return null;
    const conNotas = this.equipoData.partidos.filter((p: any) => p.nota_media !== null && p.nota_media !== undefined);
    if (conNotas.length === 0) return null;
    return conNotas.reduce((max: any, p: any) => (p.nota_media > max.nota_media ? p : max), conNotas[0]);
  }

  obtenerColorNota(nota: number): string {
    if (!nota || nota === 0) return '#cbd5e0';
    if (nota >= 7.5) return '#2e7d32'; 
    if (nota >= 6.0) return '#4caf50'; 
    if (nota >= 5.0) return '#ff9800'; 
    return '#e53935'; 
  }

  obtenerColorNotaRgba(nota: number, alpha: number = 0.08): string {
    if (!nota || nota === 0) return `rgba(203, 213, 224, ${alpha})`;
    if (nota >= 7.5) return `rgba(46, 125, 50, ${alpha})`; 
    if (nota >= 6.0) return `rgba(76, 175, 80, ${alpha})`; 
    if (nota >= 5.0) return `rgba(255, 152, 0, ${alpha})`; 
    return `rgba(229, 57, 53, ${alpha})`; 
  }

  changeTab(tab: 'datos' | 'partidos' | 'jugadores') {
    this.activeTab = tab;
    if (tab === 'datos') {
      setTimeout(() => this.renderizarGrafica(), 50);
    }
  }

  renderizarGrafica(): void {
    if (this.chart) {
      this.chart.destroy();
    }

    const canvas = document.getElementById('canvasRendimiento') as HTMLCanvasElement;
    if (!canvas || !this.equipoData || !this.equipoData.partidos) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const gradient = ctx.createLinearGradient(0, 0, 0, 220);
    gradient.addColorStop(0, 'rgba(91, 33, 182, 0.25)');
    gradient.addColorStop(1, 'rgba(91, 33, 182, 0.00)');

    const labelsJornadas = Array.from({ length: 38 }, (_, i) => `J${i + 1}`);
    const datosNotas = Array(38).fill(null);

    this.equipoData.partidos.forEach((p: any) => {
      if (p.jornada && p.jornada >= 1 && p.jornada <= 38) {
        datosNotas[p.jornada - 1] = p.nota_media;
      }
    });

    this.chart = new Chart(canvas, {
      type: 'line',
      data: {
        labels: labelsJornadas,
        datasets: [{
          label: 'Rendimiento',
          data: datosNotas,
          borderColor: '#5b21b6',
          backgroundColor: gradient,
          fill: true,
          borderWidth: 3,
          tension: 0.4,
          spanGaps: true,
          pointRadius: 2,
          pointBackgroundColor: '#5b21b6',
          pointBorderColor: '#ffffff',
          pointBorderWidth: 1,
          pointHoverRadius: 6,
          pointHoverBackgroundColor: '#5b21b6',
          pointHoverBorderColor: '#ffffff',
          pointHoverBorderWidth: 2
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        layout: {
          padding: {
            top: 10,
            bottom: 5,
            left: 5,
            right: 15
          }
        },
        scales: {
          y: {
            min: 0,
            max: 10,
            border: {
              display: false
            },
            ticks: {
              stepSize: 2,
              color: '#94a3b8',
              font: {
                family: 'Segoe UI',
                size: 11
              }
            },
            grid: {
              color: '#f1f5f9'
            }
          },
          x: {
            border: {
              display: false
            },
            ticks: {
              maxTicksLimit: 7,
              color: '#94a3b8',
              font: {
                family: 'Segoe UI',
                size: 11
              }
            },
            grid: {
              display: false
            }
          }
        },
        plugins: {
          legend: {
            display: false
          },
          tooltip: {
            backgroundColor: '#0f172a',
            padding: 10,
            cornerRadius: 8,
            titleFont: { family: 'Segoe UI', size: 12, weight: 'bold' },
            bodyFont: { family: 'Segoe UI', size: 12 },
            callbacks: {
              label: (context) => ` Nota media: ${context.parsed.y}`
            }
          }
        }
      }
    });
  }
}