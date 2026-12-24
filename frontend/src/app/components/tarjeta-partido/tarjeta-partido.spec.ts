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

  it('mantiene el color de la media comunitaria al usar la tarjeta social', () => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(TarjetaPartido);
    fixture.componentRef.setInput('partido', { id_partido: 1, nota_media: 8, jornada: 1,
      local: { nombre: 'Local' }, visitante: { nombre: 'Visitante' } });
    fixture.detectChanges();
    const color = () => fixture.nativeElement.querySelector('a').style.getPropertyValue('--nota-rgb');
    const original = color();
    fixture.componentRef.setInput('social', true);
    fixture.componentRef.setInput('destino', ['/app/feed/valoracion', 'ejemplo']);
    fixture.detectChanges();
    expect(color()).toBe(original);
    expect(fixture.nativeElement.querySelector('.badge-nota-partido').textContent.trim()).toBe('8');
  });

  it('identifica el club favorito solo cuando corresponde', () => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(TarjetaPartido);
    fixture.componentRef.setInput('partido', { id_partido: 1, local: { nombre: 'Local' }, visitante: { nombre: 'Visitante' } });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.badge-favorito')).toBeNull();
    fixture.componentRef.setInput('favorito', true);
    fixture.detectChanges();
    const etiqueta = fixture.nativeElement.querySelector('.badge-favorito');
    expect(etiqueta.getAttribute('aria-label')).toBe('Tu club favorito');
    expect(etiqueta.querySelector('svg')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('a').getAttribute('aria-label')).toContain('Tu club favorito');
  });
});
