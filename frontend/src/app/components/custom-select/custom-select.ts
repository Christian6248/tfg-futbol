import {
  Component,
  Input,
  Output,
  EventEmitter,
  ElementRef,
  HostListener,
  forwardRef,
  ChangeDetectionStrategy
} from '@angular/core';

import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';

export interface OpcionSelect {
  valor: any;
  etiqueta: string;
  grupo?: string;
}

@Component({
  selector: 'app-custom-select',
  standalone: true,
  imports: [],
  templateUrl: './custom-select.html',
  styleUrl: './custom-select.css',
  changeDetection: ChangeDetectionStrategy.Eager,
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => CustomSelect),
      multi: true
    }
  ]
})
export class CustomSelect implements ControlValueAccessor {
  @Input() placeholder: string = 'Seleccionar...';
  @Input() ariaLabel: string = 'Selector de opciones';
  
  // Soporta dos vías de enlace: [(valor)] y [(ngModel)]
  @Input() valor: any = '';
  @Output() valorChange = new EventEmitter<any>();
  @Output() cambio = new EventEmitter<any>();

  opcionesNormalizadas: OpcionSelect[] = [];
  abierto: boolean = false;
  deshabilitado: boolean = false;
  haciaArriba = false;
  alturaMenu = 240;

  private onChange: (v: any) => void = () => {};
  private onTouched: () => void = () => {};

  @Input() 
  set opciones(items: any[] | null | undefined) {
    if (!items || !Array.isArray(items)) {
      this.opcionesNormalizadas = [];
      return;
    }
    this.opcionesNormalizadas = items.map(item => {
      if (item !== null && typeof item === 'object') {
        if ('valor' in item && 'etiqueta' in item) {
          return item as OpcionSelect;
        }
        if ('id_equipo' in item && 'nombre' in item) {
          return { valor: item.id_equipo, etiqueta: item.nombre };
        }
      }
      return { valor: item, etiqueta: String(item) };
    });
  }

  constructor(private elementRef: ElementRef) {}

  toggle(event?: MouseEvent): void {
    if (event) event.stopPropagation();
    if (this.deshabilitado) return;
    this.abierto = !this.abierto;
    if (this.abierto) {
      this.ajustarMenu();
      this.onTouched();
    }
  }

  private ajustarMenu(): void {
    const boton = this.elementRef.nativeElement.querySelector('.custom-select-trigger') as HTMLButtonElement | null;
    if (!boton || typeof window === 'undefined') return;
    const rect = boton.getBoundingClientRect();
    const alto = window.visualViewport?.height ?? window.innerHeight;
    const arriba = Math.max(0, rect.top - 12);
    const abajo = Math.max(0, alto - rect.bottom - 12);
    this.haciaArriba = abajo < 180 && arriba > abajo;
    this.alturaMenu = Math.max(64, Math.min(240, this.haciaArriba ? arriba : abajo, alto * .4));
  }

  seleccionar(opcion: OpcionSelect, event: MouseEvent): void {
    event.stopPropagation();
    this.valor = opcion.valor;
    this.abierto = false;
    this.onChange(this.valor);
    this.onTouched();
    this.valorChange.emit(this.valor);
    this.cambio.emit(this.valor);
    this.enfocarBoton();
  }

  private enfocarBoton(): void {
    this.elementRef.nativeElement.querySelector('.custom-select-trigger')?.focus();
  }

  navegarTeclado(event: KeyboardEvent): void {
    if (this.deshabilitado || !['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
    if (!this.abierto && (event.key === 'Home' || event.key === 'End')) return;
    event.preventDefault();
    if (!this.abierto) {
      this.abierto = true;
      this.ajustarMenu();
      this.onTouched();
      setTimeout(() => {
        const opciones = this.elementRef.nativeElement.querySelectorAll('.custom-select-option') as NodeListOf<HTMLButtonElement>;
        if (opciones.length) opciones[event.key === 'ArrowUp' ? opciones.length - 1 : 0].focus();
      });
      return;
    }
    const opciones = Array.from(this.elementRef.nativeElement.querySelectorAll('.custom-select-option')) as HTMLButtonElement[];
    if (!opciones.length) return;
    const actual = opciones.indexOf(document.activeElement as HTMLButtonElement);
    const indice = event.key === 'Home' ? 0 : event.key === 'End' ? opciones.length - 1 :
      event.key === 'ArrowDown' ? (actual + 1) % opciones.length : (actual <= 0 ? opciones.length - 1 : actual - 1);
    opciones[indice].focus();
  }

  esSeleccionada(opcion: OpcionSelect): boolean {
    return String(this.valor ?? '') === String(opcion.valor ?? '');
  }

  obtenerEtiquetaActual(): string {
    const encontrada = this.opcionesNormalizadas.find(o => 
      String(o.valor ?? '') === String(this.valor ?? '')
    );
    return encontrada ? encontrada.etiqueta : (this.placeholder || 'Seleccionar...');
  }

  // --- Cierre inteligente ---
  @HostListener('document:click', ['$event'])
  onClickAfuera(event: MouseEvent): void {
    if (!this.elementRef.nativeElement.contains(event.target)) {
      this.abierto = false;
    }
  }

  @HostListener('keydown.escape')
  onEscape(): void {
    if (this.abierto) this.enfocarBoton();
    this.abierto = false;
  }

  @HostListener('focusout', ['$event'])
  onFocusOut(event: FocusEvent): void {
    if (event.relatedTarget && !this.elementRef.nativeElement.contains(event.relatedTarget)) this.abierto = false;
  }

  // --- Implementación ControlValueAccessor (Soporte ngModel) ---
  writeValue(obj: any): void {
    this.valor = obj ?? '';
  }

  registerOnChange(fn: any): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: any): void {
    this.onTouched = fn;
  }

  setDisabledState?(isDisabled: boolean): void {
    this.deshabilitado = isDisabled;
  }
}
