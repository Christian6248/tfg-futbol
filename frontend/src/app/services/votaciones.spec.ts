import { TestBed } from '@angular/core/testing';

import { Votaciones } from './votaciones';

describe('Votaciones', () => {
  let service: Votaciones;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(Votaciones);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
