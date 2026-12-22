import { TestBed } from '@angular/core/testing';
import { EstadoPartidoComponent, estadoPartido } from './estado-partido';

describe('Estado del partido', () => {
  it('interpreta los códigos guardados sin deducir el estado de la fecha o del marcador', () => {
    expect([0, 1, 2, 3, 99].map(estadoPartido))
      .toEqual(['pendiente', 'en-juego', 'finalizado', 'incidencia', 'desconocido']);
    expect(estadoPartido('0')).toBe('pendiente');
    expect(estadoPartido(null)).toBe('desconocido');
  });

  it('muestra la etiqueta correspondiente y oculta el indicador sin datos', () => {
    const fixture = TestBed.createComponent(EstadoPartidoComponent);
    const textos = [[0, 'Por jugar'], [1, 'En juego'], [2, 'Finalizado'], [3, 'Incidencia'], [99, 'Estado desconocido']] as const;
    for (const [valor, texto] of textos) {
      fixture.componentRef.setInput('valor', valor);
      fixture.detectChanges();
      expect(fixture.nativeElement.textContent.trim()).toBe(texto);
    }
    fixture.componentRef.setInput('valor', null);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.estado')).toBeNull();
  });
});
