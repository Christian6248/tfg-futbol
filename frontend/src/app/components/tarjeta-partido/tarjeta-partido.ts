import { CommonModule } from '@angular/common';
import { Component, Input, ChangeDetectionStrategy } from '@angular/core';
import { RouterLink } from '@angular/router';
import { EstadoPartidoComponent, estadoPartido, etiquetasEstado } from '../estado-partido/estado-partido';
import { colorNota, superficieNota, fondoNota, textoNota } from '../../utils/color-nota';
import { etiquetaRonda } from '../../utils/rondas';

@Component({
  selector: 'app-tarjeta-partido',
  standalone: true,
  imports: [CommonModule, RouterLink, EstadoPartidoComponent],
  templateUrl: './tarjeta-partido.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './tarjeta-partido.css'
})
export class TarjetaPartido {
  @Input({ required: true }) partido: any;
  @Input() idEquipoFavorito: number | null = null;
  @Input() destino: (string | number)[] | null = null;
  @Input() parametros: Record<string, string | number> | null = null;
  @Input() social = false;
  readonly logosFallidos = new Set<string>();
  esFavorito(lado: 'local' | 'visitante'): boolean {
    if (this.idEquipoFavorito == null) return false;
    const id = this.partido?.[lado === 'local' ? 'id_equipo_local' : 'id_equipo_visitante'] ?? this.partido?.[lado]?.id_equipo;
    return id != null && Number(id) === Number(this.idEquipoFavorito);
  }
  get nombreFavorito(): string | null {
    return this.esFavorito('local') ? this.partido.local?.nombre : this.esFavorito('visitante') ? this.partido.visitante?.nombre : null;
  }
  iniciales(nombre: string | null | undefined): string {
    return (nombre || 'Club').split(/\s+/).slice(0, 2).map(p => p[0]?.toUpperCase() || '').join('');
  }
  readonly estadoPartido = estadoPartido;
  readonly etiquetasEstado = etiquetasEstado;
  readonly colorNota = colorNota;
  readonly superficieNota = superficieNota;
  readonly fondoNota = fondoNota;
  readonly textoNota = textoNota;
  readonly etiquetaRonda = etiquetaRonda;
}
