import { ComponentFixture, TestBed } from '@angular/core/testing';
import { proveedoresPruebas } from '../../testing/proveedores-pruebas';
import { Feed } from './feed';
import { enPantallaDePrueba } from '../../testing/pantalla-prueba';

describe('Feed', () => {
  let fixture: ComponentFixture<Feed>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Feed],
      providers: proveedoresPruebas
    }).compileComponents();
    fixture = TestBed.createComponent(Feed);
    document.body.appendChild(fixture.nativeElement);
  });

  afterEach(() => fixture.nativeElement.remove());

  it('aplica la transparencia al fondo de la tarjeta y conserva el texto opaco', () => {
    fixture.componentInstance.mostrarEjemplos();
    fixture.detectChanges();
    const tarjeta: HTMLElement = fixture.nativeElement.querySelector('.activity-content');
    const fondo: HTMLElement = tarjeta.querySelector('.fondo-actividad')!;
    expect(getComputedStyle(fondo).opacity).toBe('0.7');
    expect(getComputedStyle(tarjeta).opacity).toBe('1');
  });

  it('mantiene las tarjetas de comunidad dentro del ancho móvil', () => {
    fixture.componentInstance.mostrarEjemplos();
    fixture.detectChanges();
    enPantallaDePrueba(fixture.nativeElement, 390, (documento) => {
      const tarjetas = Array.from(documento.querySelectorAll('.feed-card'));
      expect(tarjetas.length).toBeGreaterThan(0);
      for (const tarjeta of tarjetas) {
        const caja = tarjeta.getBoundingClientRect();
        expect(caja.left).toBeGreaterThanOrEqual(0);
        expect(caja.right).toBeLessThanOrEqual(390);
      }
    });
  });
});
