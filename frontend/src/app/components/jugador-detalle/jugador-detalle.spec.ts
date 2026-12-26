import { proveedoresPruebas } from '../../testing/proveedores-pruebas';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { JugadorDetalle } from './jugador-detalle';

describe('JugadorDetalle', () => {
  let component: JugadorDetalle;
  let fixture: ComponentFixture<JugadorDetalle>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      providers: proveedoresPruebas,
      imports: [JugadorDetalle]
    })
    .compileComponents();

    fixture = TestBed.createComponent(JugadorDetalle);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('limita la gráfica al contenedor de la ficha', () => {
    component.jugadorData = { nombre: 'Jugador', estadisticas: {}, rendimiento: [7, 8] };
    component.cambiarRango(true);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.grafica-jugador-contenedor app-serie-analitica svg')).not.toBeNull();
    expect(component.puntosGrafica.map(p => p.valor)).toEqual([7, 8]);
    expect(component.puntosGrafica.length).toBe(2);
  });
});
