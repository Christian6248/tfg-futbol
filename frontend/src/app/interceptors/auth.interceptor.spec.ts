import { TestBed } from '@angular/core/testing';
import { HttpClient, provideHttpClient, withInterceptors, withXhr } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { API_FUTVOTE } from '../../environments/api';
import { authInterceptor } from './auth.interceptor';
import { guardarPerfilSesion, limpiarPerfilSesion } from '../services/sesion-local';
import { almacenamiento } from '../services/almacenamiento';
import { SesionHttp } from '../services/sesion-http';

describe('Sesiones del navegador', () => {
  let http: HttpClient;
  let pruebas: HttpTestingController;
  beforeEach(() => {
    limpiarPerfilSesion();
    TestBed.configureTestingModule({ providers: [provideHttpClient(withXhr(), withInterceptors([authInterceptor])), provideHttpClientTesting()] });
    http = TestBed.inject(HttpClient);
    pruebas = TestBed.inject(HttpTestingController);
  });
  afterEach(() => { pruebas.verify(); limpiarPerfilSesion(); });

  it('solo envía cookies a la API propia y nunca añade tokens al navegador', () => {
    http.get(API_FUTVOTE + 'partidos').subscribe();
    const propia = pruebas.expectOne(API_FUTVOTE + 'partidos');
    expect(propia.request.withCredentials).toBeTrue();
    expect(propia.request.headers.has('Authorization')).toBeFalse();
    propia.flush({});
    http.get('https://otro.example/api/').subscribe();
    const externa = pruebas.expectOne('https://otro.example/api/');
    expect(externa.request.withCredentials).toBeFalse();
    externa.flush({});
  });

  it('comparte una renovación y reintenta cada petición una sola vez', () => {
    guardarPerfilSesion({ id: 'usuario', nickname: 'Ana' });
    http.get(API_FUTVOTE + 'uno').subscribe();
    http.get(API_FUTVOTE + 'dos').subscribe();
    pruebas.expectOne(API_FUTVOTE + 'uno').flush({}, { status: 401, statusText: 'Caducada' });
    pruebas.expectOne(API_FUTVOTE + 'dos').flush({}, { status: 401, statusText: 'Caducada' });
    pruebas.expectOne(API_FUTVOTE + 'auth/sesion').flush({ datos: { id: 'usuario', nickname: 'Ana' } });
    pruebas.expectOne(API_FUTVOTE + 'uno').flush({});
    pruebas.expectOne(API_FUTVOTE + 'dos').flush({});
    expect(almacenamiento().getItem('token')).toBeNull();
  });

  it('limpia el estado cuando la renovación no es válida', () => {
    guardarPerfilSesion({ id: 'usuario' });
    http.get(API_FUTVOTE + 'privado').subscribe({ error: () => {} });
    pruebas.expectOne(API_FUTVOTE + 'privado').flush({}, { status: 401, statusText: 'Caducada' });
    pruebas.expectOne(API_FUTVOTE + 'auth/sesion').flush({}, { status: 401, statusText: 'Caducada' });
    expect(almacenamiento().getItem('futvote_sesion')).toBeNull();
  });

  it('espera al cierre antes de iniciar otra operación de acceso', () => {
    const sesion = TestBed.inject(SesionHttp);
    sesion.cerrar();
    sesion.trasCierre(() => http.post(API_FUTVOTE + 'auth/login', {})).subscribe();
    pruebas.expectNone(API_FUTVOTE + 'auth/login');
    pruebas.expectOne(API_FUTVOTE + 'auth/logout').flush({});
    pruebas.expectOne(API_FUTVOTE + 'auth/login').flush({});
  });
});
