import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { AuthService } from '../../services/auth';
import { GruposService } from '../../services/grupos';
import { Retos } from './retos';

describe('Retos con amigos', () => {
  it('abre un grupo y guarda una predicción antes del inicio', async () => {
    const grupo = { id: 'grupo', nombre: 'Amigos', creador: 'ana', miembros: [], retos: [{
      id: 'reto', partido: 1, local: 'Madrid', visitante: 'Arsenal',
      inicio: '2099-01-01T19:00:00Z', cierre: '2099-01-02T19:00:00Z', objetivo: null, votos: null,
      resuelto: false, pronosticos: []
    }] };
    const accion = jasmine.createSpy('accion').and.callFake((nombre: string) => {
      if (nombre === 'listar') return of({ datos: { grupos: [], invitaciones: [] } });
      if (nombre === 'detalle') return of({ datos: grupo });
      return of({ datos: { ok: true } });
    });
    await TestBed.configureTestingModule({ imports: [Retos], providers: [provideRouter([]),
      { provide: AuthService, useValue: { esDemo: () => false, obtenerIdUsuario: () => 'ana' } },
      { provide: GruposService, useValue: { accion } }
    ] }).compileComponents();
    const fixture = TestBed.createComponent(Retos);
    fixture.detectChanges();
    fixture.componentInstance.abrirGrupo('grupo');
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Madrid');
    fixture.componentInstance.valores['reto'] = 7.5;
    fixture.componentInstance.guardarPronostico(grupo.retos[0]);
    expect(accion).toHaveBeenCalledWith('pronosticar', { grupo: 'grupo', reto: 'reto', valor: 7.5 });
    fixture.destroy();
  });
});
