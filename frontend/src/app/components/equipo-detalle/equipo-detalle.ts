import { colorNota, superficieNota, fondoNota, fondoNotaSuave, textoNota } from '../../utils/color-nota';
import { TarjetaPartido } from '../tarjeta-partido/tarjeta-partido';
import { Component, OnInit, OnDestroy, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { EquiposService } from '../../services/equipos';
import { Chart } from 'chart.js/auto';
import { Subscription } from 'rxjs';
import { Analitica } from '../analitica/analitica';
import { SelectorHistorial } from '../selector-historial/selector-historial';
import { AmbitoCompeticion } from '../../services/competiciones';
import { etiquetaRonda } from '../../utils/rondas';

@Component({
  selector: 'app-equipo-detalle',
  standalone: true,
  imports: [TarjetaPartido, CommonModule, RouterLink, Analitica, SelectorHistorial],
  templateUrl: './equipo-detalle.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './equipo-detalle.css',
})
export class EquipoDetalle implements OnInit, OnDestroy {
  idEquipo: number = 0;
  equipoData: any = null;
  logoFallido = false;
  activeTab: 'datos' | 'partidos' | 'jugadores' = 'datos';
  mensajeError: string = '';
  chart: any = null;
  private routeSub!: Subscription;
  private cargaSub?: Subscription;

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
      this.equipoData = null;
      this.logoFallido = false;
      this.cargarDetalleEquipo();
    });
  }

  ngOnDestroy(): void {
    if (this.routeSub) {
      this.routeSub.unsubscribe();
    }
    this.cargaSub?.unsubscribe();
    if (this.chart) {
      this.chart.destroy();
    }
  }

  inicialesEquipo(nombre: string | null | undefined): string {
    const palabras = (nombre?.trim() || 'Club').split(/\s+/);
    return (palabras[0][0] + (palabras.length > 1 ? palabras[palabras.length - 1][0] : '')).toUpperCase();
  }

  cargarDetalleEquipo(ambito?: AmbitoCompeticion): void {
    this.cargaSub?.unsubscribe();
    this.mensajeError = '';
    this.cargaSub = this.equiposService.obtenerDetalle(this.idEquipo, ambito).subscribe({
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

  readonly textoNota = textoNota;
  readonly etiquetaRonda = etiquetaRonda;
  readonly colorNota = colorNota;
  readonly superficieNota = superficieNota;
  get resumenTemporada() {
    const resumen = { victorias: 0, empates: 0, derrotas: 0, favor: 0, contra: 0, total: 0 };
    for (const p of this.equipoData?.partidos || []) {
      if (p.goles_local == null || p.goles_visitante == null) continue;
      const local = Number(p.id_equipo_local) === this.idEquipo;
      const favor = Number(local ? p.goles_local : p.goles_visitante);
      const contra = Number(local ? p.goles_visitante : p.goles_local);
      resumen.total++;
      resumen.favor += favor; resumen.contra += contra;
      if (favor > contra) resumen.victorias++;
      else if (favor === contra) resumen.empates++;
      else resumen.derrotas++;
    }
    return resumen;
  }
  temporadaCompleta = false;
  porcentaje(valor: number, total: number): number { return total > 0 ? 100 * valor / total : 0; }
  get maxGoles(): number { return Math.max(1, this.resumenTemporada.favor, this.resumenTemporada.contra); }
  get partidosGrafica(): any[] {
    const partidos = [...(this.equipoData?.partidos || [])].sort((a, b) => String(a.fecha).localeCompare(String(b.fecha)));
    return this.temporadaCompleta ? partidos : partidos.slice(-10);
  }
  get estadisticasNotas(): { media: number; maxima: number; cantidad: number } | null {
    const notas = this.partidosGrafica.filter(p => p.nota_media != null).map(p => Number(p.nota_media));
    return notas.length ? { media: notas.reduce((a, b) => a + b, 0) / notas.length,
      maxima: Math.max(...notas), cantidad: notas.length } : null;
  }
  cambiarRango(completa: boolean): void {
    if (this.temporadaCompleta === completa) return;
    this.temporadaCompleta = completa;
    setTimeout(() => this.renderizarGrafica(), 0);
  }
  obtenerColorNota(nota: number | null | undefined): string { return fondoNota(nota); }

  obtenerColorNotaRgba(nota: number | null | undefined, alpha: number = 0.08): string { return fondoNotaSuave(nota, alpha); }

  changeTab(tab: 'datos' | 'partidos' | 'jugadores') {
    this.activeTab = tab;
    if (tab === 'datos') {
      setTimeout(() => this.renderizarGrafica(), 50);
    }
  }

  renderizarGrafica(): void {
    this.chart?.destroy();
    this.chart = null;
    const canvas = document.getElementById('canvasRendimiento') as HTMLCanvasElement | null;
    const partidos = this.partidosGrafica;
    if (!canvas || !this.estadisticasNotas) return;
    this.chart = new Chart(canvas, {
      type: 'bar',
      data: {
        labels: partidos.map(p => p.jornada != null ? 'J' + p.jornada : this.etiquetaRonda(p)),
        datasets: [{
          label: 'Nota media',
          data: partidos.map(p => p.nota_media == null ? null : Number(p.nota_media)),
          backgroundColor: partidos.map(p => p.nota_media == null ? 'transparent' : fondoNotaSuave(p.nota_media, .82)),
          hoverBackgroundColor: partidos.map(p => fondoNota(p.nota_media)),
          borderRadius: 7,
          borderSkipped: false,
          maxBarThickness: 30,
          categoryPercentage: .82,
          barPercentage: .9
        }]
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        scales: {
          y: { min: 0, max: 10, ticks: { stepSize: 2, color: '#8195aa', font: { size: 11 } },
            grid: { color: 'rgba(129,149,170,.14)' }, border: { display: false } },
          x: { ticks: { color: '#8195aa', maxTicksLimit: 10, font: { size: 11 } },
            grid: { display: false }, border: { display: false } }
        },
        plugins: {
          legend: { display: false },
          tooltip: { backgroundColor: '#223345', padding: 12, cornerRadius: 10, displayColors: false, callbacks: {
            title: items => this.etiquetaRonda(partidos[items[0].dataIndex] || {}),
            label: item => 'Nota media: ' + item.parsed.y
          } }
        }
      }
    });
  }
}
