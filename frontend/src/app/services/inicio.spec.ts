import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { API_FUTVOTE } from '../../environments/api';
import { almacenamiento } from './almacenamiento';
import { AuthService } from './auth';
import { InicioService } from './inicio';

describe('InicioService', () => {
  let servicio: InicioService, http: HttpTestingController;
  let demo: boolean, invitado: boolean;
  const clave = 'futvote_competiciones_invitado';
  let anterior: string | null;
  beforeEach(() => {
    demo = false; invitado = false;
    anterior = almacenamiento().getItem(clave);
    almacenamiento().removeItem(clave);
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(),
      { provide: AuthService, useValue: { esDemo: () => demo, esInvitado: () => invitado, obtenerIdEquipoFavorito: () => null } }
    ] });
    servicio = TestBed.inject(InicioService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => {
    http.verify();
    if (anterior == null) almacenamiento().removeItem(clave);
    else almacenamiento().setItem(clave, anterior);
  });
  it('guarda las preferencias de la cuenta en el servidor', () => {
    servicio.guardar([39, 140]).subscribe();
    const peticion = http.expectOne(API_FUTVOTE + 'inicio/competiciones');
    expect(peticion.request.method).toBe('PUT');
    expect(peticion.request.body).toEqual({ ids: [39, 140] });
    peticion.flush({ exito: true });
  });
  it('conserva el orden local para invitados', () => {
    invitado = true;
    servicio.guardar([39, 140]).subscribe();
    servicio.obtener().subscribe();
    const peticion = http.expectOne(r => r.url === API_FUTVOTE + 'inicio/publico');
    expect(peticion.request.params.get('ids')).toBe('39,140');
    peticion.flush({ datos: { favorito: null, seguidas: [39, 140], grupos: [] } });
  });
});
