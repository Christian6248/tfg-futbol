import { Component, Input, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { colorSolidoNota } from '../../utils/color-nota';

export interface PuntoSerie { etiqueta: string; valor: number; }

@Component({
  selector: 'app-serie-analitica',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './serie-analitica.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './serie-analitica.css'
})
export class SerieAnalitica {
  @Input() puntos: PuntoSerie[] = [];
  @Input() maximo = 10;
  @Input() invertida = false;
  @Input() descripcion = 'Evolución';
  @Input() colorearNotas = false;
  readonly colorSolidoNota = colorSolidoNota;
  get niveles(): number[] { return this.invertida ? [1, (this.maximo + 1) / 2, this.maximo] : [0, this.maximo / 2, this.maximo]; }
  x(i: number): number { return this.puntos.length < 2 ? 180 : 30 + 300 * i / (this.puntos.length - 1); }
  y(v: number): number {
    return this.invertida ? 12 + 120 * Math.max(0, v - 1) / Math.max(1, this.maximo - 1) : 132 - 120 * v / Math.max(1, this.maximo);
  }
  get linea(): string { return this.puntos.map((p, i) => this.x(i) + ',' + this.y(p.valor)).join(' '); }
  get area(): string { return this.puntos.length ? this.x(0) + ',132 ' + this.linea + ' ' + this.x(this.puntos.length - 1) + ',132' : ''; }
  mostrarEtiqueta(i: number): boolean {
    return i === 0 || i === this.puntos.length - 1 || (this.puntos.length > 4 && i === Math.floor((this.puntos.length - 1) / 2));
  }
}
