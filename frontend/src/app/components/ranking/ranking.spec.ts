import { proveedoresPruebas } from '../../testing/proveedores-pruebas';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { Ranking } from './ranking';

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
});
