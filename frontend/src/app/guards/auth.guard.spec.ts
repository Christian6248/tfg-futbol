import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { AuthGuard } from './auth.guard';

describe('AuthGuard (Control de Acceso y Modo Invitado)', () => {
  let guard: AuthGuard;
  let routerSpy = { navigate: jasmine.createSpy('navigate') };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        AuthGuard,
        { provide: Router, useValue: routerSpy }
      ]
    });
    guard = TestBed.inject(AuthGuard);
    
    // Limpiamos el entorno antes de cada prueba
    localStorage.clear();
    routerSpy.navigate.calls.reset();
  });

  it('Debería permitir el acceso (retornar true) si el usuario está autenticado', () => {
    localStorage.setItem('id_usuario', 'uuid-ejemplo-supabase-1234');

    const puedePasar = guard.canActivate();

    expect(puedePasar).toBe(true);
    expect(routerSpy.navigate).not.toHaveBeenCalled();
  });

  it('Debería bloquear el acceso (retornar false) y redirigir al login si es Modo Invitado', () => {
    const puedePasar = guard.canActivate();

    expect(puedePasar).toBe(false);
    expect(routerSpy.navigate).toHaveBeenCalledWith(['/login']);
  });
});