import { proveedoresPruebas } from '../testing/proveedores-pruebas';
import { TestBed } from '@angular/core/testing';

import { Estadisticas } from './estadisticas';

describe('Estadisticas', () => {
  let service: Estadisticas;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: proveedoresPruebas });
    service = TestBed.inject(Estadisticas);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
