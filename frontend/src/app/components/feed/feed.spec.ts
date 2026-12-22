import { ComponentFixture, TestBed } from '@angular/core/testing';
import { proveedoresPruebas } from '../../testing/proveedores-pruebas';
import { Feed } from './feed';

describe('Feed', () => {
  let fixture: ComponentFixture<Feed>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Feed],
      providers: proveedoresPruebas
    }).compileComponents();
    fixture = TestBed.createComponent(Feed);
  });

  it('aplica la transparencia al fondo de la tarjeta y conserva el texto opaco', () => {
    fixture.componentInstance.mostrarEjemplos();
    fixture.detectChanges();
    const tarjeta: HTMLElement = fixture.nativeElement.querySelector('.activity-content');
    const fondo: HTMLElement = tarjeta.querySelector('.fondo-actividad')!;
    expect(getComputedStyle(fondo).opacity).toBe('0.7');
    expect(getComputedStyle(tarjeta).opacity).toBe('1');
  });
});
