import { proveedoresPruebas } from '../../testing/proveedores-pruebas';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { Ranking } from './ranking';
import { enPantallaDePrueba } from '../../testing/pantalla-prueba';

describe('Ranking', () => {
  let component: Ranking;
  let fixture: ComponentFixture<Ranking>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      providers: proveedoresPruebas,
      imports: [Ranking]
    })
    .compileComponents();

    fixture = TestBed.createComponent(Ranking);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('mantiene los filtros de jugadores compactos en móvil', () => {
    component.pestanaActiva = 'jugadores';
    fixture.detectChanges();
    enPantallaDePrueba(fixture.nativeElement, 390, (documento, ventana) => {
      const panel = documento.querySelector('.filtros-jugadores-ranking')!;
      expect(ventana.getComputedStyle(panel).display).toBe('none');
      expect(ventana.getComputedStyle(documento.querySelector('.filtros-ranking-toggle')!).display).toBe('flex');
      panel.classList.add('abiertos');
      expect(ventana.getComputedStyle(panel).display).toBe('flex');
    });
  });

  it('muestra el campo y el MVP de la jornada con sus controles', () => {
    const jugador = {
      id_jugador: 42, nombre: 'Jugador de prueba', equipo: 'Club',
      notaMedia: 8.5, posX: 50, posY: 48, posLabel: 'MC', linea: 'MED', esMvp: true
    };
    component.cargandoOnceIdeal = false;
    component.listadoOnceIdeal = [jugador];
    component.mvpOnceIdeal = jugador;
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.campo-once .jugador-once')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('.nota-once.es-mvp .moneda-once')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('.banner-mvp-jornada .corona-mvp-icon')).not.toBeNull();
    const navegar = spyOn(component, 'irAJugador');
    fixture.nativeElement.querySelector('.banner-mvp-jornada').click();
    expect(navegar).toHaveBeenCalledWith(42);
  });

  it('redondea la nota del campo a una décima sin perder la media accesible', () => {
    component.cargandoOnceIdeal = false;
    component.listadoOnceIdeal = [{
      id_jugador: 42, nombre: 'Jugador de prueba', equipo: 'Club',
      notaMedia: 7.72, posX: 50, posY: 48, posLabel: 'MC', linea: 'MED', esMvp: false
    }];
    fixture.detectChanges();
    const nota: HTMLElement = fixture.nativeElement.querySelector('.nota-once');
    const jugador: HTMLElement = fixture.nativeElement.querySelector('.jugador-once');
    expect(nota.textContent?.trim()).toBe('7.7');
    expect(jugador.getAttribute('aria-label')).toContain('7.72');
    expect(nota.title).toContain('7.72');
  });
});
