import { proveedoresPruebas } from '../../testing/proveedores-pruebas';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { Login } from './login';
import { enPantallaDePrueba } from '../../testing/pantalla-prueba';

describe('Login', () => {
  let component: Login;
  let fixture: ComponentFixture<Login>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      providers: proveedoresPruebas,
      imports: [Login]
    })
    .compileComponents();

    fixture = TestBed.createComponent(Login);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('mantiene los campos legibles en un iPhone', () => {
    enPantallaDePrueba(fixture.nativeElement, 390, (documento, ventana) => {
      for (const selector of ['#email', '#password']) {
        const campo = documento.querySelector(selector)!;
        expect(ventana.getComputedStyle(campo).fontSize).toBe('16px');
        expect(campo.getAttribute('aria-describedby')).toBeTruthy();
      }
    });
  });
});
