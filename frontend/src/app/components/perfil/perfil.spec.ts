import { proveedoresPruebas } from '../../testing/proveedores-pruebas';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { Perfil } from './perfil';
import { enPantallaDePrueba } from '../../testing/pantalla-prueba';

describe('Perfil', () => {
  let component: Perfil;
  let fixture: ComponentFixture<Perfil>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      providers: proveedoresPruebas,
      imports: [Perfil]
    })
    .compileComponents();

    fixture = TestBed.createComponent(Perfil);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('mantiene legible la cabecera del perfil en ambos temas', () => {
    component.idUsuario = '1';
    component.nombreUsuario = 'Aficionada';
    component.emailUsuario = 'aficionada@example.com';
    fixture.detectChanges();
    for (const [tema, color] of [['light', 'rgb(23, 46, 71)'], ['dark', 'rgb(228, 237, 245)']]) {
      enPantallaDePrueba(fixture.nativeElement, 390, (documento, ventana) => {
        documento.documentElement.setAttribute('data-app-theme', tema);
        expect(ventana.getComputedStyle(documento.querySelector('.perfil-hero h3')!).color).toBe(color);
      });
    }
  });
});
