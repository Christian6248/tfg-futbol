import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { of } from 'rxjs';
import { AuthService } from '../../services/auth';
import { GruposService, PersonaInvitable } from '../../services/grupos';
import { Retos } from './retos';

describe('Retos', () => {
  let fixture: ComponentFixture<Retos>;
  let componente: Retos;
  const persona: PersonaInvitable = {
    id: 'persona-1', nombre: 'Ana', club: 'Madrid', logo_url: null, siguiendo: true, seguidor: true, estado: 'disponible'
  };
  const api = {
    accion: jasmine.createSpy('accion').and.callFake((accion: string) => {
      if (accion === 'buscar_red') return of({ datos: { personas: [persona], hayMas: false } });
      if (accion === 'panel') return of({ datos: [] });
      if (accion === 'opciones_reto') return of({ datos: { partidos: [], hayMas: false,
        cupo: { limite: 2, restantes: 2, desde: '', hasta: '2027-01-04T00:00:00Z' } } });
      if (accion === 'crear') return of({ datos: { id: 'grupo-1' } });
      return of({ datos: { grupos: [], invitaciones: [] } });
    })
  };
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Retos],
      providers: [provideRouter([]), { provide: GruposService, useValue: api },
        { provide: AuthService, useValue: {
          isSessionActive: () => true, esDemo: () => false, obtenerIdUsuario: () => 'yo'
        } }]
    }).compileComponents();
    api.accion.calls.reset();
    fixture = TestBed.createComponent(Retos);
    componente = fixture.componentInstance;
    fixture.detectChanges();
  });
  afterEach(() => fixture.destroy());

  it('selecciona personas y crea el grupo con sus identificadores', () => {
    spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);
    componente.abrirModal('crear');
    componente.nombreGrupo = 'La porra';
    componente.alternarPersona(persona);
    componente.guardarGrupo();
    expect(api.accion).toHaveBeenCalledWith('crear', { nombre: 'La porra', usuarios: ['persona-1'] });
    expect(TestBed.inject(Router).navigate).toHaveBeenCalledWith(['/app/retos'], { queryParams: { grupo: 'grupo-1' } });
  });
  it('impide seleccionar miembros o invitaciones pendientes', () => {
    componente.alternarPersona({ ...persona, estado: 'miembro' });
    componente.alternarPersona({ ...persona, estado: 'pendiente' });
    expect(componente.seleccion.size).toBe(0);
    componente.alternarPersona(persona);
    componente.alternarPersona(persona);
    expect(componente.seleccion.size).toBe(0);
  });
  it('cambia entre seguidos, seguidores y mutuos sin perder la selección', () => {
    componente.abrirModal('invitar');
    componente.alternarPersona(persona);
    componente.cambiarRelacion('seguidores');
    expect(api.accion).toHaveBeenCalledWith('buscar_red', { texto: '', relacion: 'seguidores', offset: 0 });
    componente.cambiarRelacion('mutuos');
    expect(api.accion).toHaveBeenCalledWith('buscar_red', { texto: '', relacion: 'mutuos', offset: 0 });
    expect(componente.seleccion.has(persona.id)).toBeTrue();
  });
  it('valida la precisión del pronóstico antes de enviarlo', () => {
    componente.grupo = { id: 'g', nombre: 'Grupo', creador: 'yo', miembros: [], retos: [], pendientes: [], enlace: null };
    componente.retoActivo = { id: 'r', partido: 1, inicio: '', cierre: '', local: 'A', visitante: 'B',
      objetivo: null, votos: null, resuelto: false, pronosticos: [] };
    componente.valor = 7.25;
    componente.guardarPronostico();
    expect(componente.error).toContain('decimal');
    componente.valor = 7.5;
    componente.guardarPronostico();
    expect(api.accion).toHaveBeenCalledWith('pronosticar', { grupo: 'g', reto: 'r', valor: 7.5 });
  });
  it('separa las tareas personales por estado', () => {
    const base = { id:'r', grupo:'g', nombreGrupo:'Grupo', local:'A', visitante:'B', inicio:'', cierre:'',
      valor:null, puntos:null, objetivo:null };
    componente.retosPersonales = [{ ...base, estado:'pendiente' }, { ...base, id:'s', estado:'resuelto' }];
    expect(componente.pendientesPanel).toBe(1);
    componente.filtroPanel = 'resultados';
    expect(componente.retosFiltrados[0].id).toBe('s');
  });
  it('solo selecciona partidos que todavía no tienen reto en el grupo', () => {
    const partido = { id_partido:1, inicio:'2027-01-01', local:'A', visitante:'B' };
    componente.grupo = { id:'g', nombre:'Grupo', creador:'yo', miembros:[], pendientes:[], enlace:null,
      retos:[{ id:'r', partido:1, inicio:'', cierre:'', local:'A', visitante:'B', objetivo:null, votos:null,
        resuelto:false, pronosticos:[] }] };
    componente.cupo = { limite: 2, restantes: 1, desde: '', hasta: '' };
    componente.seleccionarPartido(partido);
    expect(componente.partidoSeleccionado).toBeNull();
    componente.seleccionarPartido({ ...partido, id_partido:2 });
    expect(componente.partidoSeleccionado?.id_partido).toBe(2);
  });
  it('busca en todas las competiciones y limpia la selección al cambiar filtros', () => {
    componente.grupo = { id:'g', nombre:'Grupo', creador:'yo', miembros:[], retos:[], pendientes:[], enlace:null };
    componente.verSugeridos();
    expect(api.accion).toHaveBeenCalledWith('opciones_reto', { grupo:'g', modo:'sugeridos', texto:'', fecha:null, offset:0 });
    componente.textoPartido = 'Premier'; componente.fechaPartido = '2027-01-05';
    componente.filtrosCambiados(); componente.buscarPartidos();
    expect(api.accion).toHaveBeenCalledWith('opciones_reto', {
      grupo:'g', modo:'todos', texto:'Premier', fecha:'2027-01-05', offset:0
    });
    componente.cupo = { limite:2, restantes:0, desde:'', hasta:'' };
    componente.seleccionarPartido({ id_partido:1, inicio:'', local:'A', visitante:'B' });
    expect(componente.partidoSeleccionado).toBeNull();
  });
});
