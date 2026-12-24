import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Component, EventEmitter, OnInit, Output } from '@angular/core';
import { AmbitoCompeticion, CatalogoCompeticiones, CompeticionesService, Temporada } from '../../services/competiciones';

@Component({
  selector: 'app-selector-competicion',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './selector-competicion.html',
  styleUrl: './selector-competicion.css'
})
export class SelectorCompeticion implements OnInit {
  @Output() ambitoChange = new EventEmitter<AmbitoCompeticion>();
  catalogo?: CatalogoCompeticiones;
  seleccion: AmbitoCompeticion = { competicion: null, temporada: null };
  error = false;
  constructor(private service: CompeticionesService) {}

  ngOnInit(): void {
    this.service.obtenerCatalogo().subscribe({
      next: catalogo => {
        this.catalogo = catalogo;
        const anterior = this.service.seleccion;
        const existe = anterior && (anterior.competicion == null ? catalogo.haySinAsignar || !catalogo.disponible
          : catalogo.competiciones.some(c => c.id_competicion === anterior.competicion &&
              (anterior.temporada == null || c.temporadas.some(t => t.temporada === anterior.temporada))));
        this.emitir(existe ? anterior! : catalogo.predeterminado || {
          competicion: catalogo.competiciones[0]?.id_competicion ?? null, temporada: null
        });
      },
      error: () => { this.error = true; this.emitir({ competicion: null, temporada: null }); }
    });
  }

  get temporadas(): Temporada[] {
    return this.catalogo?.competiciones.find(c => c.id_competicion === this.seleccion.competicion)?.temporadas || [];
  }

  cambiarCompeticion(valor: string): void {
    const competicion = valor === 'legado' ? null : Number(valor);
    const temporada = this.catalogo?.competiciones.find(c => c.id_competicion === competicion)?.temporadas[0]?.temporada ?? null;
    this.emitir({ competicion, temporada });
  }

  cambiarTemporada(valor: string): void {
    this.emitir({ ...this.seleccion, temporada: Number(valor) });
  }

  private emitir(ambito: AmbitoCompeticion): void {
    this.seleccion = ambito;
    this.service.seleccion = ambito;
    this.ambitoChange.emit(ambito);
  }
}
