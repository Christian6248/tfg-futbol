import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { EstadoPartidoComponent, estadoPartido, etiquetasEstado } from '../estado-partido/estado-partido';
import { colorNota, degradadoTarjetaNota, fondoNota, textoNota } from '../../utils/color-nota';
import { etiquetaRonda } from '../../utils/rondas';

@Component({
  selector: 'app-tarjeta-partido',
  standalone: true,
  imports: [CommonModule, RouterLink, EstadoPartidoComponent],
  templateUrl: './tarjeta-partido.html',
  styleUrl: './tarjeta-partido.css'
})
export class TarjetaPartido {
  @Input({ required: true }) partido: any;
  @Input() favorito = false;
  @Input() destino: (string | number)[] | null = null;
  @Input() parametros: Record<string, string | number> | null = null;
  @Input() social = false;
  readonly logosFallidos = new Set<string>();
  iniciales(nombre: string | null | undefined): string {
    return (nombre || 'Club').split(/\s+/).slice(0, 2).map(p => p[0]?.toUpperCase() || '').join('');
  }
  readonly estadoPartido = estadoPartido;
  readonly etiquetasEstado = etiquetasEstado;
  readonly colorNota = colorNota;
  readonly degradadoNota = degradadoTarjetaNota;
  readonly fondoNota = fondoNota;
  readonly textoNota = textoNota;
  readonly etiquetaRonda = etiquetaRonda;
}
