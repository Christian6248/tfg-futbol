import { AuthGuard } from './auth.guard';
import { AuthService } from '../services/auth';
import { Router } from '@angular/router';

describe('AuthGuard', () => {
  const auth = {
    isSessionActive: () => false,
    esInvitado: () => false,
    esDemo: () => false
  };
  const router = { createUrlTree: jasmine.createSpy('createUrlTree').and.returnValue('/login') };

  it('redirige al login sin sesión', () => {
    const guard = new AuthGuard(auth as unknown as AuthService, router as unknown as Router);
    expect(guard.canActivate()).toBe('/login' as any);
    expect(router.createUrlTree).toHaveBeenCalledWith(['/login']);
  });

  it('permite el perfil de prueba', () => {
    const guard = new AuthGuard({ ...auth, esDemo: () => true } as unknown as AuthService, router as unknown as Router);
    expect(guard.canActivate()).toBeTrue();
  });
});
