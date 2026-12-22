import { proveedoresPruebas } from '../../testing/proveedores-pruebas';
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

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
