import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { SelectorCompeticion } from './selector-competicion';

describe('SelectorCompeticion', () => {
  it('cambia de competición sin inventar temporadas disponibles', async () => {
    TestBed.configureTestingModule({ imports: [SelectorCompeticion], providers: [provideHttpClient(), provideHttpClientTesting()] });
    const http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(SelectorCompeticion);
    const emitidos: unknown[] = [];
    fixture.componentInstance.ambitoChange.subscribe(a => emitidos.push(a));
    fixture.detectChanges();
    http.expectOne('http://localhost:4000/api/competiciones').flush({
      disponible: true, haySinAsignar: true, predeterminado: { competicion: 140, temporada: 2022 },
      competiciones: [
        { id_competicion: 140, nombre: 'LaLiga', pais: 'España', categoria: 'liga', temporadas: [{ temporada: 2022 }] },
        { id_competicion: 2, nombre: 'Champions League', pais: 'Internacional', categoria: 'copa_clubes', temporadas: [] }
      ]
    });
    fixture.componentInstance.cambiarCompeticion('2');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(emitidos).toEqual([{ competicion: 140, temporada: 2022 }, { competicion: 2, temporada: null }]);
    expect(fixture.nativeElement.querySelectorAll('select')[1].disabled).toBeTrue();
    http.verify();
  });
});
