import { of, throwError } from 'rxjs';
import { AuthService } from './auth';
import { InicioService } from './inicio';
import { SeguimientoCompeticiones } from './seguimiento-competiciones';

describe('Seguimiento de competiciones', () => {
  const crear = () => {
    const inicio = {
      obtenerPreferencias: jasmine.createSpy().and.returnValue(of({ favorito: null, seguidas: [39, 140] })),
      guardar: jasmine.createSpy().and.returnValue(of(undefined))
    };
    const auth = { obtenerIdUsuario: () => 'usuario' };
    return { inicio, servicio: new SeguimientoCompeticiones(inicio as unknown as InicioService, auth as AuthService) };
  };
  it('guarda el seguimiento conservando el orden', () => {
    const { inicio, servicio } = crear();
    servicio.cargar();
    servicio.seguir(135);
    expect(inicio.guardar).toHaveBeenCalledOnceWith([39, 140, 135]);
    servicio.seguir(39);
    expect(servicio.ids()).toEqual([140, 135]);
  });
  it('conserva las preferencias si falla el guardado', () => {
    const { inicio, servicio } = crear();
    servicio.cargar();
    inicio.guardar.and.returnValue(throwError(() => new Error('Sin conexión')));
    servicio.seguir(39);
    expect(servicio.ids()).toEqual([39, 140]);
    expect(servicio.error()).toBeTruthy();
    servicio.cargar();
    expect(servicio.error()).toBe('');
  });
});
