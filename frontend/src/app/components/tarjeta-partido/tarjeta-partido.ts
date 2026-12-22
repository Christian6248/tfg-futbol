import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { EstadoPartidoComponent, estadoPartido, etiquetasEstado } from '../estado-partido/estado-partido';
import { colorNota, degradadoTarjetaNota, fondoNota, textoNota } from '../../utils/color-nota';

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
  readonly estadoPartido = estadoPartido;
  readonly etiquetasEstado = etiquetasEstado;
  readonly colorNota = colorNota;
  readonly degradadoNota = degradadoTarjetaNota;
  readonly fondoNota = fondoNota;
  readonly textoNota = textoNota;
}
