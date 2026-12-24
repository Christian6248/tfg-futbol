import { TestBed } from '@angular/core/testing';
import { SelectorHistorial } from './selector-historial';

describe('SelectorHistorial', () => {
  it('emite el ámbito elegido sin confundir temporadas', () => {
    const fixture = TestBed.createComponent(SelectorHistorial);
    const anterior = { clave: '140:2022', etiqueta: 'LaLiga · 2022/23', competicion: 140, temporada: 2022 };
    const actual = { clave: '140:2023', etiqueta: 'LaLiga · 2023/24', competicion: 140, temporada: 2023 };
    fixture.componentInstance.ambitos = [actual, anterior];
    fixture.componentInstance.seleccion = actual;
    const emitir = spyOn(fixture.componentInstance.seleccionChange, 'emit');
    fixture.detectChanges();
    const select: HTMLSelectElement = fixture.nativeElement.querySelector('select');
    select.value = anterior.clave;
    select.dispatchEvent(new Event('change'));
    expect(emitir).toHaveBeenCalledOnceWith(anterior);
  });
});
