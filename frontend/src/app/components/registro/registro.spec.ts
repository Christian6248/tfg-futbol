import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { AuthService } from '../../services/auth';
import { EquiposService } from '../../services/equipos';
import { Registro } from './registro';
import { enPantallaDePrueba } from '../../testing/pantalla-prueba';

describe('Registro', () => {
  let fixture: ComponentFixture<Registro>;
  let component: Registro;
  const respuestaRegistro = of({ exito: true, datos: { id: 'test' }, token: null });
  const auth = {
    registrar: jasmine.createSpy('registrar').and.returnValue(respuestaRegistro),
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

  it('presenta los campos y sus etiquetas a tamaño de iPhone', () => {
    enPantallaDePrueba(fixture.nativeElement, 390, (documento, ventana) => {
      for (const id of ['nickname', 'email', 'password']) {
        const campo = documento.getElementById(id)!;
        expect(ventana.getComputedStyle(campo).fontSize).toBe('16px');
        expect(documento.querySelector('label[for="' + id + '"]')).not.toBeNull();
      }
    });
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
    component.buscarClub('prueba');
    expect(component.clubesPorPais[0].clubes.length).toBe(1);
    component.elegirClub(1);
    expect(component.formRegistro.get('id_equipo_favorito')?.value).toBe(1);
    component.elegirClub(null);
    expect(component.formRegistro.get('id_equipo_favorito')?.value).toBeNull();
  });

  it('agrupa por país, abre las coincidencias y conserva los equipos sin país', () => {
    component.listaEquipos = [
      { id_equipo: 1, nombre: 'Arsenal', pais: 'Inglaterra' },
      { id_equipo: 2, nombre: 'Real Madrid', pais: 'España' },
      { id_equipo: 3, nombre: 'Club desconocido' },
      { id_equipo: 4, nombre: 'Barcelona', pais: 'España' }
    ];
    expect(component.clubesPorPais.map(g => g.pais)).toEqual(['España', 'Inglaterra', 'Sin país asignado']);
    expect(component.clubesPorPais[0].clubes.map(c => c.nombre)).toEqual(['Barcelona', 'Real Madrid']);
    component.buscarClub('espana');
    expect(component.gruposAbiertos.has('España')).toBeTrue();
    expect(component.clubesPorPais[0].clubes.length).toBe(2);
    component.alternarPais('España');
    expect(component.gruposAbiertos.has('España')).toBeFalse();
  });

  it('lleva al correo cuando la cuenta ya existe', () => {
    auth.registrar.and.returnValue(throwError(() => ({
      status: 409, error: { campo: 'email', mensaje: 'Si ya tienes una, inicia sesión.' }
    })));
    try {
      component.formRegistro.patchValue({ nickname: 'Aficionada', email: 'fan@example.com', password: 'futbol12345678' });
      component.avanzar();
      component.onSubmit();
      expect(component.paso).toBe(1);
      expect(component.campoServidor).toBe('email');
    } finally { auth.registrar.and.returnValue(respuestaRegistro); }
  });

  it('vuelve al campo de contraseña si el servidor detecta una contraseña previsible', () => {
    auth.registrar.and.returnValue(throwError(() => ({
      error: { campo: 'password', mensaje: 'La contraseña es demasiado previsible.' }
    })));
    try {
      component.formRegistro.patchValue({ nickname: 'Aficionada', email: 'fan@example.com', password: 'futbol12345678' });
      component.avanzar();
      component.onSubmit();
      expect(component.paso).toBe(1);
      expect(component.mensajeServidor).toContain('previsible');
    } finally { auth.registrar.and.returnValue(respuestaRegistro); }
  });
});
