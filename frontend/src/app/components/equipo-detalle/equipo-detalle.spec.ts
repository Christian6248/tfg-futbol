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
});
