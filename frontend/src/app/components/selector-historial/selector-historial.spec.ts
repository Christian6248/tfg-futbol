import { TestBed } from '@angular/core/testing';
import { SelectorHistorial } from './selector-historial';

describe('SelectorHistorial', () => {
  it('emite el ámbito elegido sin confundir temporadas', () => {
    const fixture = TestBed.createComponent(SelectorHistorial);
    const anterior = { clave: '140:2022', etiqueta: 'LaLiga · Temporada 2022', competicion: 140, temporada: 2022 };
    const actual = { clave: '140:2023', etiqueta: 'LaLiga · Temporada 2023', competicion: 140, temporada: 2023 };
    const copa = { clave: '2:2024', etiqueta: 'Champions · Temporada 2024', competicion: 2, temporada: 2024 };
    fixture.componentInstance.ambitos = [actual, anterior, copa];
    fixture.componentInstance.seleccion = actual;
    const emitir = spyOn(fixture.componentInstance.seleccionChange, 'emit');
    fixture.detectChanges();
    const [competicion, select] = Array.from(fixture.nativeElement.querySelectorAll('select')) as HTMLSelectElement[];
    expect(competicion.options.length).toBe(2);
    expect(select.options.length).toBe(2);
    expect(select.options[0].textContent?.trim()).toBe('2023/24');
    expect(select.options[1].textContent?.trim()).toBe('2022/23');
    select.value = anterior.clave;
    select.dispatchEvent(new Event('change'));
    expect(emitir).toHaveBeenCalledOnceWith(anterior);
    competicion.value = '2';
    competicion.dispatchEvent(new Event('change'));
    expect(emitir).toHaveBeenCalledWith(copa);
  });
});
