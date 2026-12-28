import { provideHttpClient, withInterceptors, withXhr } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../app.routes';
import { vistaPreviaInterceptor } from '../interceptors/vista-previa.interceptor';
import { iniciarVistaPrevia } from '../services/almacenamiento';

describe('Recorrido social de la vista previa', () => {
  it('descubre, sigue, abre un perfil y gestiona la lista', async () => {
    const restaurar = iniciarVistaPrevia();
    try {
      TestBed.configureTestingModule({ providers: [provideRouter(routes),
        provideHttpClient(withXhr(), withInterceptors([vistaPreviaInterceptor]))] });
      const harness = await RouterTestingHarness.create('/app/feed?seccion=personas');
      const raiz = () => harness.routeNativeElement!;
      expect(raiz().textContent).toContain('Personas sugeridas');
      const lucia = Array.from(raiz().querySelectorAll<HTMLElement>('.person-row'))
        .find(fila => fila.textContent?.includes('Lucía Fútbol'))!;
      lucia.querySelector<HTMLButtonElement>('button')!.click();
      harness.fixture.detectChanges();
      expect(lucia.textContent).toContain('Siguiendo');
      await harness.navigateByUrl('/app/persona/demo-lucia?ejemplo=1');
      expect(raiz().querySelector('h1')?.textContent).toContain('Lucía Fútbol');
      expect(raiz().textContent).toContain('Valoraciones recientes');
      expect(raiz().querySelector('.estadisticas-perfil')?.textContent).toContain('Estadísticas de valoraciones');
      expect(raiz().querySelectorAll('.top .fila').length).toBeGreaterThan(0);
      await harness.navigateByUrl('/app/feed?seccion=personas&lista=siguiendo');
      expect(raiz().textContent).toContain('Lucía Fútbol');
      const fila = Array.from(raiz().querySelectorAll<HTMLElement>('.person-row'))
        .find(el => el.textContent?.includes('Lucía Fútbol'))!;
      fila.querySelector<HTMLButtonElement>('button')!.click();
      harness.fixture.detectChanges();
      expect(raiz().querySelector('.person-row')?.textContent || '').not.toContain('Lucía Fútbol');
      expect(raiz().textContent).toContain('Has dejado de seguir a Lucía Fútbol');
    } finally { restaurar(); }
  });

  it('guarda el nombre público en la sesión aislada', async () => {
    const restaurar = iniciarVistaPrevia();
    try {
      TestBed.configureTestingModule({ providers: [provideRouter(routes),
        provideHttpClient(withXhr(), withInterceptors([vistaPreviaInterceptor]))] });
      const harness = await RouterTestingHarness.create('/app/perfil');
      const raiz = () => harness.routeNativeElement!;
      expect(raiz().querySelector('.estadisticas-perfil')?.textContent).toContain('Partidos');
      expect(raiz().querySelectorAll('.metricas > div').length).toBe(3);
      expect(raiz().querySelector('.acceso-temas')).toBeNull();
      await harness.navigateByUrl('/app/ajustes/cuenta');
      harness.fixture.detectChanges();
      await harness.fixture.whenStable();
      harness.fixture.detectChanges();
      const input = raiz().querySelector<HTMLInputElement>('#nombre')!;
      input.value = 'La Grada'; input.dispatchEvent(new Event('input'));
      await harness.fixture.whenStable();
      harness.fixture.detectChanges();
      raiz().querySelector<HTMLButtonElement>('form button[type="submit"]')!.click();
      harness.fixture.detectChanges();
      expect(raiz().querySelector<HTMLInputElement>('#nombre')?.value).toBe('La Grada');
      expect(raiz().textContent).toContain('Nombre actualizado');
    } finally { restaurar(); }
  });

  it('distribuye el nombre y la acción del perfil en móvil sin comprimir el texto', async () => {
    const restaurar = iniciarVistaPrevia();
    const marco = document.createElement('iframe');
    try {
      TestBed.configureTestingModule({ providers: [provideRouter(routes),
        provideHttpClient(withXhr(), withInterceptors([vistaPreviaInterceptor]))] });
      const harness = await RouterTestingHarness.create('/app/perfil');
      marco.style.cssText = 'width:390px;height:700px;border:0;position:fixed;left:0;top:0;visibility:hidden';
      document.body.appendChild(marco);
      const doc = marco.contentDocument!;
      document.querySelectorAll('style').forEach(estilo => doc.head.appendChild(estilo.cloneNode(true)));
      doc.body.innerHTML = harness.routeNativeElement!.outerHTML;
      const nombre = doc.querySelector('.user-info-block')!.getBoundingClientRect();
      const boton = doc.querySelector('.enlace-ajustes-perfil')!.getBoundingClientRect();
      expect(nombre.width).toBeGreaterThan(150);
      expect(boton.top).toBeGreaterThanOrEqual(nombre.bottom);
    } finally { marco.remove(); restaurar(); }
  });
});
