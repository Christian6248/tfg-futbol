import { provideHttpClient, withInterceptors, withXhr } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../app.routes';
import { vistaPreviaInterceptor } from '../interceptors/vista-previa.interceptor';
import { iniciarVistaPrevia } from '../services/almacenamiento';

describe('Ajustes y competiciones en la vista previa', () => {
  it('sigue una competición desde el buscador y muestra sus preferencias en ajustes', async () => {
    const restaurar = iniciarVistaPrevia();
    try {
      TestBed.configureTestingModule({ providers: [provideRouter(routes),
        provideHttpClient(withXhr(), withInterceptors([vistaPreviaInterceptor]))] });
      const harness = await RouterTestingHarness.create('/app/buscar?tipo=competiciones');
      const boton = harness.routeNativeElement!.querySelector<HTMLButtonElement>('.resultado-competicion button')!;
      expect(boton.textContent).toContain('Seguir');
      boton.click();
      harness.fixture.detectChanges();
      expect(boton.getAttribute('aria-pressed')).toBe('true');
      await harness.navigateByUrl('/app/ajustes/futbol');
      expect(harness.routeNativeElement!.textContent).toContain('Liga de ejemplo');
      await harness.navigateByUrl('/app/ajustes/apariencia');
      expect(harness.routeNativeElement!.querySelector('app-personalizacion')).not.toBeNull();
      expect(harness.routeNativeElement!.querySelector('[aria-current="page"]')?.textContent).toContain('Apariencia');
    } finally { restaurar(); }
  });
});
