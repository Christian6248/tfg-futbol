import { iniciarCanalVistaPrevia, seccionVistaPrevia } from './vista-previa';

describe('Navegación de la vista previa', () => {
  it('identifica las pantallas y sus detalles', () => {
    expect(seccionVistaPrevia('/app/feed?ejemplo=1')).toBe('feed');
    expect(seccionVistaPrevia('/app/feed/valoracion/demo-feed-1')).toBe('feed');
    expect(seccionVistaPrevia('/app/votaciones/9001')).toBe('puntuacion');
    expect(seccionVistaPrevia('/app/ranking')).toBe('ranking');
    expect(seccionVistaPrevia('/login')).toBeNull();
  });
});

describe('Conexión de la vista previa', () => {
  it('conecta sin referrer y confirma la navegación solicitada', async () => {
    let recibir!: (evento: MessageEvent) => void;
    let ruta = '/app/feed';
    const enviar = jasmine.createSpy('enviar');
    const navegar = jasmine.createSpy('navegar').and.callFake(async (destino: string) => {
      ruta = destino;
      return true;
    });
    iniciarCanalVistaPrevia({
      esPadre: evento => evento.source === window,
      escuchar: receptor => { recibir = receptor; }, enviar, navegar,
      rutaActual: () => ruta, temaActual: () => 'oscuro'
    });
    const mensaje = (data: object, origin = 'http://127.0.0.1:4300', source: Window | null = window) =>
      recibir(new MessageEvent('message', { data, origin, source }));
    mensaje({ tipo: 'futvote:vista-previa:conectar' });
    expect(enviar).toHaveBeenCalledWith({ tipo: 'futvote:vista-previa:lista' }, 'http://127.0.0.1:4300');
    expect(enviar).toHaveBeenCalledWith({ tipo: 'futvote:vista-previa:tema', tema: 'oscuro' }, 'http://127.0.0.1:4300');
    mensaje({ tipo: 'futvote:vista-previa:navegar', seccion: 'partidos', solicitud: 2 });
    await Promise.resolve();
    expect(navegar).toHaveBeenCalledWith('/app/partidos');
    expect(enviar).toHaveBeenCalledWith({ tipo: 'futvote:vista-previa:navegada', solicitud: 2, seccion: 'partidos' }, 'http://127.0.0.1:4300');
  });

  it('ignora mensajes de otros orígenes, ventanas y secciones desconocidas', () => {
    let recibir!: (evento: MessageEvent) => void;
    const enviar = jasmine.createSpy('enviar');
    const navegar = jasmine.createSpy('navegar');
    iniciarCanalVistaPrevia({
      esPadre: evento => evento.source === window, escuchar: receptor => { recibir = receptor; },
      enviar, navegar, rutaActual: () => '/app/feed', temaActual: () => 'claro'
    });
    const conectar = { tipo: 'futvote:vista-previa:conectar' };
    recibir(new MessageEvent('message', { source: null, origin: 'https://otro.example', data: conectar }));
    recibir(new MessageEvent('message', { source: window, origin: 'null', data: conectar }));
    expect(enviar).not.toHaveBeenCalled();
    recibir(new MessageEvent('message', { source: window, origin: 'https://landing.example', data: conectar }));
    recibir(new MessageEvent('message', { source: window, origin: 'https://otro.example', data: { tipo: 'futvote:vista-previa:navegar', seccion: 'partidos' } }));
    recibir(new MessageEvent('message', { source: window, origin: 'https://landing.example', data: { tipo: 'futvote:vista-previa:navegar', seccion: 'login' } }));
    expect(navegar).not.toHaveBeenCalled();
  });
});
