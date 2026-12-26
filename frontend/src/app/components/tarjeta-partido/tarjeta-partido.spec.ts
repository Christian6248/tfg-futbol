import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { TarjetaPartido } from './tarjeta-partido';
import { enPantallaDePrueba } from '../../testing/pantalla-prueba';
import { fondoNota, textoNota } from '../../utils/color-nota';

describe('Tarjeta de partido', () => {
  it('conserva los colores y el contraste de las notas en ambos temas', () => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const contenedor = document.createElement('div');
    const fichas = [0, 3.2, 7.2, 9.9, 10].map(nota => {
      const ficha = TestBed.createComponent(TarjetaPartido);
      ficha.componentRef.setInput('partido', { id_partido: 1, nota_media: nota,
        local: { nombre: 'Local' }, visitante: { nombre: 'Visitante' } });
      ficha.detectChanges();
      contenedor.appendChild(ficha.nativeElement);
      return ficha;
    });
    try {
      for (const tema of ['light', 'dark']) {
        enPantallaDePrueba(contenedor, 390, (documento, ventana) => {
          documento.documentElement.setAttribute('data-app-theme', tema);
          const notas = Array.from(documento.querySelectorAll('.badge-nota-partido'));
          expect(notas.length).toBe(5);
          [0, 3.2, 7.2, 9.9, 10].forEach((nota, i) => {
            const estilo = ventana.getComputedStyle(notas[i]);
            expect(estilo.backgroundColor).toBe(fondoNota(nota));
            const esperado = textoNota(nota);
            const rgb = esperado === '#ffffff' ? 'rgb(255, 255, 255)' : esperado === '#000000'
              ? 'rgb(0, 0, 0)' : 'rgb(16, 36, 58)';
            expect(estilo.color).toBe(rgb);
          });
        });
      }
    } finally { fichas.forEach(ficha => ficha.destroy()); }
  });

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
    fixture.componentRef.setInput('partido', { id_partido: 1, id_equipo_local: 10, id_equipo_visitante: 20,
      local: { nombre: 'Local' }, visitante: { nombre: 'Visitante' } });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.badge-favorito')).toBeNull();
    fixture.componentRef.setInput('idEquipoFavorito', 20);
    fixture.detectChanges();
    const etiqueta = fixture.nativeElement.querySelector('.badge-favorito');
    expect(etiqueta.closest('.bloque-equipo').textContent).toContain('Visitante');
    expect(fixture.nativeElement.querySelector('.header-partido-tarjeta .badge-favorito')).toBeNull();
    expect(etiqueta.querySelector('svg')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('a').getAttribute('aria-label')).toContain('Tu club favorito: Visitante');
    fixture.componentRef.setInput('idEquipoFavorito', 10);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.badge-favorito').closest('.bloque-equipo').textContent).toContain('Local');
    fixture.componentRef.setInput('idEquipoFavorito', 99);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.badge-favorito')).toBeNull();
  });

  it('mantiene la cabecera alineada y la insignia junto al escudo en móvil', () => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const ficha = TestBed.createComponent(TarjetaPartido);
    ficha.componentRef.setInput('partido', { id_partido: 1, fecha: '2026-05-24', jornada: 38,
      estado: 2, nota_media: 7.8, id_equipo_local: 10, id_equipo_visitante: 20,
      local: { nombre: 'Real Madrid' }, visitante: { nombre: 'Barcelona' } });
    ficha.componentRef.setInput('idEquipoFavorito', 10);
    ficha.detectChanges();
    try {
      for (const ancho of [320, 390, 440]) {
        enPantallaDePrueba(ficha.nativeElement, ancho, documento => {
          const caja = (selector: string) => documento.querySelector(selector)!.getBoundingClientRect();
          const izquierda = caja('.header-izquierda-partido');
          const derecha = caja('.header-derecha-partido');
          const insignia = caja('.badge-favorito');
          const escudo = caja('.bloque-equipo .escudo-alternativo');
          expect(Math.abs((izquierda.top + izquierda.bottom) / 2 - (derecha.top + derecha.bottom) / 2)).toBeLessThan(3);
          expect(insignia.top).toBeGreaterThanOrEqual(derecha.bottom);
          expect(insignia.left).toBeLessThan(escudo.right);
          expect(insignia.right).toBeGreaterThan(escudo.right);
        });
      }
    } finally { ficha.destroy(); }
  });

  it('mantiene toda la tarjeta como enlace y comunica la media en su nombre accesible', () => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const ficha = TestBed.createComponent(TarjetaPartido);
    ficha.componentRef.setInput('partido', { id_partido: 1, nota_media: 7.4,
      local: { nombre: 'Local' }, visitante: { nombre: 'Visitante' } });
    ficha.detectChanges();
    const enlace: HTMLAnchorElement = ficha.nativeElement.querySelector('a');
    expect(enlace.getAttribute('aria-label')).toContain('Media de la comunidad: 7.4');
    expect(enlace.querySelector('.tarjeta-chevron')).toBeTruthy();
    expect(enlace.querySelector('.tarjeta-accion')).toBeNull();
    expect(enlace.querySelector('button, a')).toBeNull();
  });
});
