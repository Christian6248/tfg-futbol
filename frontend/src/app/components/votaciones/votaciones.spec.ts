import { proveedoresPruebas } from '../../testing/proveedores-pruebas';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { Votaciones } from './votaciones';
import { enPantallaDePrueba } from '../../testing/pantalla-prueba';

describe('Votaciones', () => {
  let component: Votaciones;
  let fixture: ComponentFixture<Votaciones>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      providers: proveedoresPruebas,
      imports: [Votaciones]
    })
    .compileComponents();

    fixture = TestBed.createComponent(Votaciones);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('adapta la alineación al ancho y permite valorar con un botón nativo', () => {
    component.partidoCargado = true;
    component.idEquipoLocal = 1;
    component.listaParticipaciones = [{ id_equipo: 1, id_participacion: 7,
      jugador: { nombre: 'Jugador de prueba' }, posX: 50, posY: 50 }];
    fixture.detectChanges();
    enPantallaDePrueba(fixture.nativeElement, 390, (documento, ventana) => {
      const jugador = documento.querySelector('.jugador-wrap') as HTMLButtonElement;
      expect(jugador.tagName).toBe('BUTTON');
      expect(jugador.getAttribute('aria-haspopup')).toBe('dialog');
      expect(ventana.getComputedStyle(documento.querySelector('.vot-contenido')!).display).toBe('block');
      expect(jugador.getBoundingClientRect().width).toBeGreaterThan(0);
    });
    enPantallaDePrueba(fixture.nativeElement, 1280, (documento, ventana) => {
      expect(ventana.getComputedStyle(documento.querySelector('.vot-contenido')!).display).toBe('grid');
    });
  });

  it('distingue la media de la comunidad y la nota propia en el campo', () => {
    component.partidoCargado = true;
    component.idEquipoLocal = 1;
    const participacion = { id_equipo: 1, id_participacion: 7, jugador: { nombre: 'Jugador' },
      posX: 50, posY: 50, totalVotosComunidad: 4, mediaNotaComunidad: 7.72, notaSeleccionada: null as number | null };
    component.listaParticipaciones = [participacion];
    fixture.detectChanges();
    let jugador = fixture.nativeElement.querySelector('.jugador-wrap') as HTMLButtonElement;
    expect(jugador.textContent).toContain('7.7');
    expect(jugador.getAttribute('aria-label')).toContain('media de la comunidad 7.72');
    participacion.notaSeleccionada = 9;
    fixture.detectChanges();
    jugador = fixture.nativeElement.querySelector('.jugador-wrap');
    expect(jugador.getAttribute('aria-label')).toContain('tu nota 9');
    expect(jugador.querySelector('.nota-badge')?.textContent?.trim()).toBe('7.7');
  });

  it('muestra la acción de guardar cuando cambia una valoración', () => {
    component.partidoCargado = true;
    component.idUsuario = 'usuario';
    const participacion = { id_participacion: 7, notaSeleccionada: null as number | null };
    component.listaParticipaciones = [participacion];
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.btn-guardar')).toBeNull();
    participacion.notaSeleccionada = 0;
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.btn-guardar')).not.toBeNull();
    participacion.notaSeleccionada = null;
    component.notaPartido = 8;
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.btn-guardar')).not.toBeNull();
  });

  it('ofrece únicamente notas enteras al puntuar jugadores, partido y árbitro', () => {
    component.idUsuario = 'usuario';
    component.partidoCargado = true;
    const jugador = { id_participacion: 7, id_equipo: 1, jugador: { nombre: 'Jugador' }, notaSeleccionada: null as number | null };
    component.idEquipoLocal = 1;
    component.listaParticipaciones = [jugador];
    component.hojaTipo = 'titular';
    fixture.detectChanges();
    const botones = Array.from(fixture.nativeElement.querySelectorAll('.sheet-ratings button')) as HTMLButtonElement[];
    expect(botones.map(b => b.textContent?.trim())).toEqual(['10', '9', '8', '7', '6', '5', '4', '3', '2', '1', '0']);
    expect(fixture.nativeElement.querySelectorAll('.global-rating').length).toBe(2);
    component.elegirNotaHoja(7.5);
    expect(jugador.notaSeleccionada).toBeNull();
    component.elegirNotaHoja(8);
    expect(jugador.notaSeleccionada).toBe(8);
  });

  it('abre la puntuación del partido y árbitro desde sus tarjetas', () => {
    component.idUsuario = 'usuario';
    component.partidoCargado = true;
    fixture.detectChanges();
    const botones = fixture.nativeElement.querySelectorAll('.global-rating') as NodeListOf<HTMLButtonElement>;
    const campo = fixture.nativeElement.querySelector('.campo') as HTMLElement;
    const valoraciones = fixture.nativeElement.querySelector('.match-ratings') as HTMLElement;
    expect(campo.compareDocumentPosition(valoraciones) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(valoraciones.parentElement).toBe(campo.closest('.alineacion-panel'));
    botones[0].click();
    fixture.detectChanges();
    expect(component.hojaTipo).toBe('partido');
    component.elegirNotaHoja(8);
    component.cerrarHoja();
    botones[1].click();
    fixture.detectChanges();
    expect(component.hojaTipo).toBe('arbitro');
    component.elegirNotaHoja(7.5);
    component.elegirNotaHoja(7);
    expect(component.notaPartido).toBe(8);
    expect(component.notaArbitro).toBe(7);
    component.cerrarHoja();
  });
});
