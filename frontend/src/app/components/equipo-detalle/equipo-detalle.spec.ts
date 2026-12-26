import { proveedoresPruebas } from '../../testing/proveedores-pruebas';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { EquipoDetalle } from './equipo-detalle';

describe('EquipoDetalle', () => {
  let component: EquipoDetalle;
  let fixture: ComponentFixture<EquipoDetalle>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      providers: proveedoresPruebas,
      imports: [EquipoDetalle]
    })
    .compileComponents();

    fixture = TestBed.createComponent(EquipoDetalle);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('muestra una alternativa al escudo y el estado de cada sección', () => {
    component.equipoData = { nombre: 'Club de Prueba', partidos: [], jugadores: [] };
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.escudo-equipo-alternativo').textContent.trim()).toBe('CP');
    const botones = fixture.nativeElement.querySelectorAll('.tabs button') as NodeListOf<HTMLButtonElement>;
    expect(botones[0].getAttribute('aria-pressed')).toBe('true');
    expect(botones[1].getAttribute('aria-pressed')).toBe('false');
  });
});
