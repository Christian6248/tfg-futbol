import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { AuthService } from '../../services/auth';
import { EquiposService } from '../../services/equipos';
import { Registro } from './registro';

describe('Registro', () => {
  let fixture: ComponentFixture<Registro>;
  let component: Registro;
  const auth = {
    registrar: jasmine.createSpy('registrar').and.returnValue(of({ exito: true, datos: { id: 'test' }, token: null })),
    logout: jasmine.createSpy('logout')
  };
  const equipos = {
    obtenerTodos: () => of({ exito: true, datos: [{ id_equipo: 1, nombre: 'Club de prueba' }] })
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Registro],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: auth },
        { provide: EquiposService, useValue: equipos }
      ]
    }).compileComponents();
    auth.registrar.calls.reset();
    fixture = TestBed.createComponent(Registro);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('valida los datos antes de avanzar', () => {
    component.avanzar();
    expect(component.paso).toBe(1);
    expect(component.errorCampo('email')).toBeTruthy();
    component.formRegistro.patchValue({ nickname: 'Aficionada', email: 'fan@example.com', password: 'futbol12345678' });
    component.avanzar();
    expect(component.paso).toBe(2);
  });

  it('permite crear la cuenta sin elegir club', () => {
    component.formRegistro.patchValue({ nickname: 'Aficionada', email: 'fan@example.com', password: 'futbol12345678' });
    component.avanzar();
    component.onSubmit();
    expect(auth.registrar).toHaveBeenCalled();
    expect(component.completado).toBeTrue();
    expect(component.formRegistro.get('password')?.value).toBeNull();
  });

  it('filtra y permite quitar el club seleccionado', () => {
    component.busqueda = 'prueba';
    expect(component.clubesFiltrados.length).toBe(1);
    component.elegirClub(1);
    expect(component.formRegistro.get('id_equipo_favorito')?.value).toBe(1);
    component.elegirClub(null);
    expect(component.formRegistro.get('id_equipo_favorito')?.value).toBeNull();
  });
});
