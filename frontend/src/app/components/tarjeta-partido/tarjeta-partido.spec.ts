import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { TarjetaPartido } from './tarjeta-partido';

describe('Tarjeta de partido', () => {
  it('distingue un encuentro pendiente y muestra el marcador cuando se juega', () => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(TarjetaPartido);
    const partido = { id_partido: 1, jornada: 1, estado: 0, goles_local: null, goles_visitante: null,
      local: { nombre: 'Local' }, visitante: { nombre: 'Visitante' } };
    fixture.componentRef.setInput('partido', partido);
    fixture.detectChanges();
    const texto = () => fixture.nativeElement.textContent;
    expect(texto()).toContain('Por jugar');
    expect(texto()).toContain('vs');
    fixture.componentRef.setInput('partido', { ...partido, estado: 1, goles_local: 0, goles_visitante: 1 });
    fixture.detectChanges();
    expect(texto()).toContain('En juego');
    expect(texto()).toContain('0 - 1');
  });
});
