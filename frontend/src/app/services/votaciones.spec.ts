import { proveedoresPruebas } from '../testing/proveedores-pruebas';
import { TestBed } from '@angular/core/testing';

import { VotacionesService } from './votaciones';

describe('Votaciones', () => {
  let service: VotacionesService;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: proveedoresPruebas });
    service = TestBed.inject(VotacionesService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
