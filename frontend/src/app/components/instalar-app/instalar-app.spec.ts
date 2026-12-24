import { InstalarApp } from './instalar-app';

describe('Instalación de la aplicación', () => {
  let pagina: InstalarApp;
  beforeEach(() => { pagina = new InstalarApp(); pagina.ngOnInit(); });
  afterEach(() => pagina.ngOnDestroy());

  it('ofrece la instalación cuando el navegador entrega el evento', async () => {
    const prompt = jasmine.createSpy('prompt').and.resolveTo();
    const evento = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
      prompt, userChoice: Promise.resolve({ outcome: 'accepted' as const })
    });
    window.dispatchEvent(evento);
    expect(evento.defaultPrevented).toBeTrue();
    expect(pagina.disponible()).toBeTrue();
    await pagina.instalar();
    expect(prompt).toHaveBeenCalledTimes(1);
    expect(pagina.disponible()).toBeFalse();
    expect(pagina.mensaje()).toContain('Completa la instalación');
  });

  it('reconoce una instalación completada', () => {
    window.dispatchEvent(new Event('appinstalled'));
    expect(pagina.instalada()).toBeTrue();
    expect(pagina.disponible()).toBeFalse();
  });
});
