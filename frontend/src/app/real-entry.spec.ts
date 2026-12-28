import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap } from '@angular/router';
import { RealEntry } from './real-entry';
import { AuthService } from './services/auth';

describe('Acceso a las secciones desde la landing', () => {
  let auth: jasmine.SpyObj<AuthService>;
  let router: jasmine.SpyObj<Router>;

  beforeEach(() => {
    auth = jasmine.createSpyObj<AuthService>('AuthService', ['esDemo', 'esInvitado', 'isSessionActive', 'loginComoInvitado']);
    auth.esDemo.and.returnValue(false);
    auth.esInvitado.and.returnValue(false);
    auth.isSessionActive.and.returnValue(false);
    router = jasmine.createSpyObj<Router>('Router', ['navigate']);
    router.navigate.and.resolveTo(true);
  });

  function entrar(seccion: string | null): void {
    TestBed.configureTestingModule({ providers: [
      { provide: AuthService, useValue: auth },
      { provide: Router, useValue: router },
      { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: convertToParamMap(seccion ? { seccion } : {}) } } }
    ] });
    TestBed.runInInjectionContext(() => new RealEntry());
  }

  for (const seccion of ['partidos', 'ranking', 'feed', 'buscar', 'competiciones']) {
    it(`abre ${seccion} con el acceso de invitado existente`, () => {
      entrar(seccion);
      expect(auth.loginComoInvitado).toHaveBeenCalledTimes(1);
      expect(router.navigate).toHaveBeenCalledWith(['/app', seccion], { replaceUrl: true });
    });
  }

  it('conserva una sesión iniciada al abrir rankings', () => {
    auth.isSessionActive.and.returnValue(true);
    entrar('ranking');
    expect(auth.loginComoInvitado).not.toHaveBeenCalled();
    expect(router.navigate).toHaveBeenCalledWith(['/app', 'ranking'], { replaceUrl: true });
  });

  it('abre partidos cuando se pide un destino fuera de las secciones permitidas', () => {
    entrar('https://example.com');
    expect(router.navigate).toHaveBeenCalledWith(['/app', 'partidos'], { replaceUrl: true });
  });

  it('mantiene la entrada habitual a partidos sin parámetros', () => {
    entrar(null);
    expect(router.navigate).toHaveBeenCalledWith(['/app', 'partidos'], { replaceUrl: true });
  });
});
