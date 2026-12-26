import { TestBed } from '@angular/core/testing';
import { EstadoCarga } from './estado-carga';

describe('Estado de carga', () => {
  it('anuncia la carga una sola vez y oculta las figuras decorativas', () => {
    const ficha = TestBed.createComponent(EstadoCarga);
    ficha.componentRef.setInput('tipo', 'partidos');
    ficha.componentRef.setInput('mensaje', 'Cargando partidos…');
    ficha.detectChanges();
    const elemento: HTMLElement = ficha.nativeElement;
    expect(elemento.querySelectorAll('[role="status"]').length).toBe(1);
    expect(elemento.querySelector('[role="status"]')?.textContent).toContain('Cargando partidos');
    expect(elemento.querySelectorAll('.carga-item[aria-hidden="true"]').length).toBe(3);
    expect(elemento.querySelector('button, a')).toBeNull();
  });

  it('limita la cantidad y admite una sola fila de panel', () => {
    const ficha = TestBed.createComponent(EstadoCarga);
    ficha.componentRef.setInput('cantidad', 100);
    ficha.detectChanges();
    expect(ficha.nativeElement.querySelectorAll('.carga-item').length).toBe(6);
    ficha.componentRef.setInput('tipo', 'panel');
    ficha.componentRef.setInput('cantidad', 1);
    ficha.detectChanges();
    expect(ficha.nativeElement.querySelectorAll('.carga-panel .carga-item').length).toBe(1);
  });

  it('representa la actividad en una columna con espacio para el autor', () => {
    const ficha = TestBed.createComponent(EstadoCarga);
    ficha.componentRef.setInput('tipo', 'actividad');
    ficha.detectChanges();
    expect(ficha.nativeElement.querySelectorAll('.carga-actividad .carga-autor').length).toBe(3);
    expect(ficha.nativeElement.querySelector('.carga-partidos')).toBeNull();
  });
});
