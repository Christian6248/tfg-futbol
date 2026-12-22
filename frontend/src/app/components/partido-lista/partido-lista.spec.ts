import { proveedoresPruebas } from '../../testing/proveedores-pruebas';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { PartidoLista } from './partido-lista';

describe('PartidoLista', () => {
  let component: PartidoLista;
  let fixture: ComponentFixture<PartidoLista>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      providers: proveedoresPruebas,
      imports: [PartidoLista]
    })
    .compileComponents();

    fixture = TestBed.createComponent(PartidoLista);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
