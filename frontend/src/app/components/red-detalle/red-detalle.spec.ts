import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { of } from 'rxjs';
import { AuthService } from '../../services/auth';
import { SocialService } from '../../services/social';
import { RedDetalle } from './red-detalle';

describe('RedDetalle', () => {
  it('cambia de lista y página sin acumular perfiles', async () => {
    const seguidores = jasmine.createSpy().and.callFake((offset: number) => of({
      datos: [{ id_usuario: String(offset), nickname: 'Persona ' + offset, siguiendo: false }], total: 21, hayMas: offset === 0
    }));
    const siguiendo = jasmine.createSpy().and.returnValue(of({ datos: [], total: 0, hayMas: false }));
    TestBed.configureTestingModule({ providers: [
      provideRouter([{ path: 'app/perfil/red/:lista', component: RedDetalle }]),
      { provide: AuthService, useValue: { esDemo: () => false } },
      { provide: SocialService, useValue: { seguidores, siguiendo } }
    ] });
    const harness = await RouterTestingHarness.create('/app/perfil/red/seguidores');
    const componente = harness.routeDebugElement!.componentInstance as RedDetalle;
    expect(componente.personas.length).toBe(1);
    componente.irPagina(2);
    await harness.fixture.whenStable();
    expect(seguidores).toHaveBeenCalledWith(20);
    expect(componente.personas.length).toBe(1);
    expect(componente.personas[0].id_usuario).toBe('20');
    await harness.navigateByUrl('/app/perfil/red/siguiendo');
    expect(siguiendo).toHaveBeenCalledWith(0);
    expect(componente.personas.length).toBe(0);
  });
});
