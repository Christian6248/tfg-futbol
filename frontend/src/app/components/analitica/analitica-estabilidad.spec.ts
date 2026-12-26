import { HttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { Analitica } from './analitica';

describe('Análisis de equipo', () => {
  it('conserva las series durante las comprobaciones y las actualiza al cambiar el periodo', async () => {
    const forma = Array.from({ length: 38 }, (_, i) => ({ jornada: i + 1, puntos: i % 15 }));
    const clasificacion = forma.map(p => ({ jornada: p.jornada, posicion: 2, totalEquipos: 20 }));
    await TestBed.configureTestingModule({ imports: [Analitica], providers: [provideRouter([]),
      { provide: HttpClient, useValue: { get: () => of({ datos: { forma, clasificacion } }) } }
    ] }).compileComponents();
    const fixture = TestBed.createComponent(Analitica);
    fixture.componentRef.setInput('id', 541);
    fixture.detectChanges();
    const componente = fixture.componentInstance;
    componente.cargar();
    fixture.detectChanges();
    const serie = componente.forma, tabla = componente.tabla;
    expect(serie.length).toBe(10);
    for (let i = 0; i < 10; i++) fixture.detectChanges();
    expect(componente.forma).toBe(serie);
    expect(componente.tabla).toBe(tabla);
    componente.cambiarPeriodo(true);
    expect(componente.forma.length).toBe(38);
    expect(componente.tabla).toBe(tabla);
  });
});
