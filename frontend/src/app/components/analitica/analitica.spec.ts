import { TestBed } from '@angular/core/testing';
import { provideHttpClient, withXhr } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { Analitica, agruparAsistencias } from './analitica';
import { datosAnaliticaDemo } from '../../demo/analitica-demo';
import { partidos } from '../../demo/demo.interceptor';

describe('Analitica', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    spyOn(Storage.prototype, 'getItem').and.returnValue(null);
    TestBed.configureTestingModule({
      imports: [Analitica],
      providers: [provideHttpClient(withXhr()), provideHttpClientTesting(), provideRouter([])]
    });
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('carga los datos al abrir y permite reintentar un error', () => {
    const ficha = TestBed.createComponent(Analitica);
    ficha.componentRef.setInput('tipo', 'jugador');
    ficha.componentRef.setInput('id', 42);
    ficha.detectChanges();
    http.expectNone('http://localhost:4000/api/analitica/jugadores/42');
    ficha.componentInstance.alternar({ target: { open: true } } as unknown as Event);
    http.expectOne('http://localhost:4000/api/analitica/jugadores/42').flush({}, { status: 500, statusText: 'Error' });
    expect(ficha.componentInstance.estado).toBe('error');
    ficha.componentInstance.cargar();
    http.expectOne('http://localhost:4000/api/analitica/jugadores/42').flush({ datos: { notas: { cantidad: 0 } } });
    expect(ficha.componentInstance.estado).toBe('listo');
  });

  it('recarga al cambiar de jugador con el análisis abierto', () => {
    const ficha = TestBed.createComponent(Analitica);
    ficha.componentRef.setInput('tipo', 'jugador');
    ficha.componentRef.setInput('id', 42);
    ficha.detectChanges();
    ficha.componentInstance.alternar({ target: { open: true } } as unknown as Event);
    http.expectOne('http://localhost:4000/api/analitica/jugadores/42').flush({ datos: {} });
    ficha.componentRef.setInput('id', 43);
    ficha.detectChanges();
    http.expectOne('http://localhost:4000/api/analitica/jugadores/43').flush({ datos: {} });
    expect(ficha.componentInstance.estado).toBe('listo');
  });

  it('no consulta datos reales para un ejemplo', () => {
    const ficha = TestBed.createComponent(Analitica);
    ficha.componentRef.setInput('ejemplo', true);
    ficha.componentRef.setInput('tipo', 'jugador');
    ficha.componentRef.setInput('id', 1000);
    ficha.detectChanges();
    ficha.componentInstance.alternar({ target: { open: true } } as unknown as Event);
    expect(ficha.componentInstance.datos.notas.cantidad).toBeGreaterThan(0);
    http.expectNone(() => true);
  });

  it('ordena la cronología de 90 a 0 y separa los equipos sin asignar eventos desconocidos', () => {
    const ficha = TestBed.createComponent(Analitica);
    const componente = ficha.componentInstance;
    componente.datos = { local: 1, visitante: 2, eventos: [
      { minuto: 12, tipo: 'GOL', nombre: 'Local', id_equipo: 1 },
      { minuto: 75, tipo: 'TARJETA_ROJA', nombre: 'Visitante', id_equipo: 2 },
      { minuto: 94, tipo: 'ASISTENCIA', nombre: 'Prórroga', id_equipo: 1 },
      { minuto: 40, tipo: 'GOL', nombre: 'Sin equipo', id_equipo: null }
    ] };
    expect(componente.gruposCronologia.map(g => g.minuto)).toEqual([90, 75, 12, 0]);
    expect(componente.gruposCronologia[0].local[0].minuto).toBe(94);
    expect(componente.gruposCronologia[1].visitante[0].nombre).toBe('Visitante');
    expect(componente.eventosSinEquipo[0].nombre).toBe('Sin equipo');
  });

  it('muestra al asistente dentro del gol y conserva separados los casos ambiguos', () => {
    const gol = { minuto: 42, tipo: 'GOL', nombre: 'Goleador', id_equipo: 1 };
    const asistencia = { minuto: 42, tipo: 'ASISTENCIA', nombre: 'Asistente', id_equipo: 1 };
    expect(agruparAsistencias([gol, asistencia])).toEqual([{ ...gol, asistencia: 'Asistente' }]);
    const otroGol = { ...gol, nombre: 'Otro goleador' };
    expect(agruparAsistencias([gol, otroGol, asistencia])).toEqual([gol, otroGol, asistencia]);
    expect(agruparAsistencias([gol, { ...asistencia, id_equipo: 2 }]).length).toBe(2);
    expect(agruparAsistencias([{ ...gol, tipo: 'GOL_PROPIA' }, asistencia]).length).toBe(2);
  });

  it('incluye goles con asistencia asociada en los datos de ejemplo', () => {
    const hayAsistencia = partidos.some(p => {
      const datos = datosAnaliticaDemo('partido', p.id_partido);
      return agruparAsistencias(datos.eventos).some(e => !!e.asistencia);
    });
    expect(hayAsistencia).toBeTrue();
  });

  it('representa las secciones de ejemplo y compara jugadores', () => {
    const casos: ['equipo' | 'jugador' | 'partido' | 'comunidad' | 'perfil', number, string][] = [
      ['equipo', 901, 'Evolución de forma'], ['jugador', 1000, 'Regularidad'],
      ['partido', 9001, 'Mapa de valoraciones'], ['comunidad', 0, 'Partidos más polémicos'],
      ['perfil', 0, 'Comparación con la comunidad']
    ];
    for (const [tipo, id, titulo] of casos) {
      const ficha = TestBed.createComponent(Analitica);
      ficha.componentRef.setInput('tipo', tipo);
      ficha.componentRef.setInput('id', id);
      ficha.componentRef.setInput('ejemplo', true);
      ficha.detectChanges();
      ficha.componentInstance.alternar({ target: { open: true } } as unknown as Event);
      ficha.detectChanges();
      expect(ficha.nativeElement.textContent).toContain(titulo);
      if (tipo === 'jugador') {
        ficha.componentInstance.buscar('Dani');
        ficha.componentInstance.elegir(ficha.componentInstance.resultados[0]);
        ficha.componentInstance.comparar();
        ficha.detectChanges();
        expect(ficha.componentInstance.comparacion.length).toBe(2);
      }
      ficha.destroy();
    }
    http.expectNone(() => true);
  });
});
