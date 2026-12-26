import { proveedoresPruebas } from '../../testing/proveedores-pruebas';
import { enPantallaDePrueba } from '../../testing/pantalla-prueba';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { Buscar } from './buscar';

describe('Buscar', () => {
  let component: Buscar;
  let fixture: ComponentFixture<Buscar>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      providers: proveedoresPruebas,
      imports: [Buscar]
    })
    .compileComponents();

    fixture = TestBed.createComponent(Buscar);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('permite abrir y cerrar los filtros con un botón accesible', () => {
    const boton = fixture.nativeElement.querySelector('.filtros-toggle') as HTMLButtonElement;
    expect(boton.getAttribute('aria-expanded')).toBe('false');
    boton.click();
    fixture.detectChanges();
    expect(boton.getAttribute('aria-expanded')).toBe('true');
    expect(fixture.nativeElement.querySelector('#' + boton.getAttribute('aria-controls'))).not.toBeNull();
    boton.click();
    fixture.detectChanges();
    expect(boton.getAttribute('aria-expanded')).toBe('false');
  });

  it('solo ofrece limpiar cuando hay una búsqueda o un filtro activo', () => {
    expect(fixture.nativeElement.querySelector('.btn-reset-filtros')).toBeNull();
    component.textoBusqueda = 'Madrid';
    fixture.detectChanges();
    const limpiar = fixture.nativeElement.querySelector('.btn-reset-filtros') as HTMLButtonElement;
    expect(limpiar).not.toBeNull();
    limpiar.click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.btn-reset-filtros')).toBeNull();
    component.posicionSeleccionada = 'Defender';
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.btn-reset-filtros')).not.toBeNull();
  });

  it('reserva los filtros secundarios para el desplegable en móvil', () => {
    enPantallaDePrueba(fixture.nativeElement, 390, (documento, ventana) => {
      const estilo = (selector: string) => ventana.getComputedStyle(documento.querySelector(selector)!);
      expect(estilo('.filtros-toggle').display).toBe('flex');
      expect(estilo('.filtros-adicionales').display).toBe('none');
      expect(estilo('#buscar-texto').fontSize).toBe('16px');
      documento.querySelector('.filtros-adicionales')!.classList.add('abiertos');
      expect(estilo('.filtros-adicionales').display).toBe('grid');
    });
    enPantallaDePrueba(fixture.nativeElement, 1280, (documento, ventana) => {
      const estilo = (selector: string) => ventana.getComputedStyle(documento.querySelector(selector)!);
      expect(estilo('.filtros-toggle').display).toBe('none');
      expect(estilo('.filtros-adicionales').display).toBe('flex');
    });
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
