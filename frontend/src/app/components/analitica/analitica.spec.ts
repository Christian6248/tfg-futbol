import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { Analitica } from './analitica';

describe('Analitica', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    spyOn(Storage.prototype, 'getItem').and.returnValue(null);
    TestBed.configureTestingModule({
      imports: [Analitica],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])]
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
