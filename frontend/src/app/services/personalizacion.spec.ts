import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AuthService } from './auth';
import { TemaService } from './tema';
import { PersonalizacionService } from './personalizacion';
import { PREFERENCIAS_INICIALES } from '../utils/catalogo-personalizacion';

describe('Personalización', () => {
  let servicio: PersonalizacionService;
  let http: HttpTestingController;
  let tema: { establecer: jasmine.Spy; preferencias: () => typeof PREFERENCIAS_INICIALES; tema: () => 'claro' };
  beforeEach(() => {
    tema = { establecer: jasmine.createSpy('establecer'), preferencias: () => PREFERENCIAS_INICIALES, tema: () => 'claro' };
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(),
      { provide: AuthService, useValue: { isSessionActive: () => true, esDemo: () => false, obtenerIdUsuario: () => 'a' } },
      { provide: TemaService, useValue: tema }] });
    servicio = TestBed.inject(PersonalizacionService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());
  it('carga puntos y preferencias de la cuenta y guarda solo tras la respuesta', () => {
    servicio.sincronizarCuenta();
    const carga = http.expectOne(r => r.url.endsWith('personalizacion/accion'));
    carga.flush({ datos: { puntos: 1000, preferencias: PREFERENCIAS_INICIALES } });
    expect(servicio.puntos()).toBe(1000);
    const preferencias = { ...PREFERENCIAS_INICIALES, tema: 'matrix' as const };
    servicio.guardar(preferencias);
    expect(tema.establecer).not.toHaveBeenCalledWith(preferencias);
    http.expectOne(r => r.body.accion === 'guardar').flush({ datos: { puntos: 1000, preferencias } });
    expect(tema.establecer).toHaveBeenCalledWith(preferencias);
  });
  it('mantiene el tema anterior si el servidor rechaza un desbloqueo', () => {
    servicio.sincronizarCuenta();
    http.expectOne(r => r.body.accion === 'obtener').flush({ datos: { puntos: 0, preferencias: PREFERENCIAS_INICIALES } });
    tema.establecer.calls.reset();
    servicio.guardar({ ...PREFERENCIAS_INICIALES, tema: 'matrix' });
    http.expectOne(r => r.body.accion === 'guardar').flush({ mensaje: 'Bloqueada' }, { status: 403, statusText: 'Forbidden' });
    expect(tema.establecer).not.toHaveBeenCalled();
    expect(servicio.error()).toBe('Bloqueada');
  });
  it('reconoce el acceso ilimitado sin modificar los puntos ganados', () => {
    servicio.sincronizarCuenta();
    http.expectOne(r => r.body.accion === 'obtener').flush({
      datos: { puntos: 20, ilimitados: true, preferencias: PREFERENCIAS_INICIALES }
    });
    expect(servicio.puntos()).toBe(20);
    expect(servicio.etiquetaSaldo()).toBe('Puntos ilimitados');
    expect(servicio.puedeUsar(3500)).toBeTrue();
  });
  it('muestra el fallo de carga y permite recuperar el acceso al reintentar', () => {
    servicio.sincronizarCuenta();
    expect(servicio.etiquetaSaldo()).toBe('Cargando puntos…');
    http.expectOne(r => r.body.accion === 'obtener').flush({}, { status: 503, statusText: 'Unavailable' });
    expect(servicio.etiquetaSaldo()).toBe('Puntos no disponibles');
    servicio.sincronizarCuenta(true);
    http.expectOne(r => r.body.accion === 'obtener').flush({
      datos: { puntos: 0, ilimitados: true, preferencias: PREFERENCIAS_INICIALES }
    });
    expect(servicio.etiquetaSaldo()).toBe('Puntos ilimitados');
    expect(servicio.puedeUsar(3500)).toBeTrue();
  });
});
