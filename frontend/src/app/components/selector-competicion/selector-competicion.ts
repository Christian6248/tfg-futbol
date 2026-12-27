
import { FormsModule } from '@angular/forms';
import { Component, DestroyRef, EventEmitter, Input, OnInit, Output, ChangeDetectionStrategy } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { asapScheduler, observeOn } from 'rxjs';
import { AmbitoCompeticion, CatalogoCompeticiones, CompeticionesService, Temporada } from '../../services/competiciones';
import { formatearTemporada } from '../../utils/temporada';

@Component({
  selector: 'app-selector-competicion',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './selector-competicion.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './selector-competicion.css'
})
export class SelectorCompeticion implements OnInit {
  private static siguientePanel = 0;
  readonly idPanel = 'competicion-panel-' + SelectorCompeticion.siguientePanel++;
  @Input() compactoMovil = true;
  abierto = false;
  @Output() ambitoChange = new EventEmitter<AmbitoCompeticion>();
  catalogo?: CatalogoCompeticiones;
  seleccion: AmbitoCompeticion = { competicion: null, temporada: null };
  error = false;
  readonly formatearTemporada = formatearTemporada;
  constructor(private service: CompeticionesService, private destroyRef: DestroyRef) {}

  ngOnInit(): void {
    // El catálogo puede venir de la caché de forma síncrona. Emitir después
    // de la comprobación inicial evita modificar el componente padre durante ella.
    this.service.obtenerCatalogo().pipe(observeOn(asapScheduler), takeUntilDestroyed(this.destroyRef)).subscribe({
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

  get etiquetaSeleccion(): string {
    const nombre = this.catalogo?.competiciones.find(c => c.id_competicion === this.seleccion.competicion)?.nombre
      ?? 'Sin asignar';
    return this.seleccion.temporada != null ? nombre + ' · ' + formatearTemporada(this.seleccion.temporada) : nombre;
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
