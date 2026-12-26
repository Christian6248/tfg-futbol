import { provideHttpClient, withInterceptors, withXhr } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../app.routes';
import { vistaPreviaInterceptor } from '../interceptors/vista-previa.interceptor';
import { iniciarVistaPrevia } from '../services/almacenamiento';

describe('Pantallas reales en la vista previa', () => {
  it('renderiza feed, partidos, puntuación y rankings con datos simulados', async () => {
    const restaurar = iniciarVistaPrevia();
    try {
      TestBed.configureTestingModule({ providers: [
        provideRouter(routes), provideHttpClient(withXhr(), withInterceptors([vistaPreviaInterceptor]))
      ] });
      const harness = await RouterTestingHarness.create('/app/feed');
      expect(harness.routeNativeElement?.querySelector('.feed-card .con-nota')).toBeTruthy();

      await harness.navigateByUrl('/app/partidos');
      await harness.fixture.whenStable();
      harness.fixture.detectChanges();
      expect(harness.routeNativeElement?.querySelector('.tarjeta-partido-principal')).toBeTruthy();

      await harness.navigateByUrl('/app/votaciones/9001');
      const campo = harness.routeNativeElement?.querySelector<HTMLElement>('.jugador-wrap');
      expect(campo).toBeTruthy();
      campo?.click();
      harness.fixture.detectChanges();
      const nota = harness.routeNativeElement?.querySelector<HTMLButtonElement>('.sheet-ratings button');
      expect(nota).toBeTruthy();
      nota?.click();
      harness.fixture.detectChanges();
      expect(harness.routeNativeElement?.querySelector('.sheet-ratings .selected')?.textContent?.trim()).toBe('10');

      await harness.navigateByUrl('/app/ranking');
      await harness.fixture.whenStable();
      harness.fixture.detectChanges();
      expect(harness.routeNativeElement?.querySelector('.campo-once')).toBeTruthy();

      await harness.navigateByUrl('/app/votaciones/9001?puntuar=arbitro');
      await harness.fixture.whenStable();
      harness.fixture.detectChanges();
      expect(harness.routeNativeElement?.querySelector<HTMLDialogElement>('dialog')?.open).toBeTrue();
      expect(harness.routeNativeElement?.querySelector('#sheet-title')?.textContent).toContain('Valorar árbitro');

      await harness.navigateByUrl('/login');
      expect(harness.routeNativeElement?.querySelector('.feed-card')).toBeTruthy();
    } finally { restaurar(); }
  });

  it('presenta elementos de las pantallas con sus estilos y oculta los controles ajenos al recorrido', async () => {
    const restaurar = iniciarVistaPrevia();
    document.documentElement.classList.add('vista-elementos');
    try {
      TestBed.configureTestingModule({ providers: [
        provideRouter(routes), provideHttpClient(withXhr(), withInterceptors([vistaPreviaInterceptor]))
      ] });
      const harness = await RouterTestingHarness.create('/app/votaciones/9001');
      const buscar = (selector: string) => harness.routeNativeElement!.querySelector<HTMLElement>(selector)!;
      expect(getComputedStyle(buscar('.vot-container')).display).toBe('grid');
      expect(getComputedStyle(buscar('.page-heading')).display).toBe('none');
      expect(buscar('.campo')).toBeTruthy();

      await harness.navigateByUrl('/app/ranking');
      await harness.fixture.whenStable();
      harness.fixture.detectChanges();
      expect(getComputedStyle(buscar('.once-ideal-seccion')).display).toBe('grid');
      expect(buscar('.campo-once')).toBeTruthy();

      await harness.navigateByUrl('/app/feed');
      expect(getComputedStyle(buscar('.feed-page')).display).toBe('grid');
      expect(getComputedStyle(buscar('.feed-navigation')).display).toBe('none');
      expect(buscar('.feed-card .activity-content')).toBeTruthy();
    } finally {
      document.documentElement.classList.remove('vista-elementos');
      restaurar();
    }
  });
});
