import { HttpRequest } from '@angular/common/http';
import { firstValueFrom, throwError } from 'rxjs';
import { iniciarVistaPrevia } from '../services/almacenamiento';
import { vistaPreviaInterceptor } from './vista-previa.interceptor';

describe('Protección de la vista previa', () => {
  it('rechaza peticiones no simuladas sin acceder a la red', async () => {
    const restaurar = iniciarVistaPrevia();
    try {
      const req = new HttpRequest('POST', 'http://localhost:4000/api/auth/login', {});
      const next = jasmine.createSpy('next').and.returnValue(throwError(() => new Error('red')));
      await expectAsync(firstValueFrom(vistaPreviaInterceptor(req, next))).toBeRejected();
      expect(next).not.toHaveBeenCalled();
    } finally { restaurar(); }
  });
});
