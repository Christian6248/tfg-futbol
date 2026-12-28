import { HttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { AuthService } from '../../services/auth';
import { InicioService } from '../../services/inicio';
import { Partidos } from '../../services/partidos';
import { PartidoLista } from './partido-lista';

describe('Inicio de partidos', () => {
  const datos = {
    favorito: { id_equipo: 541, nombre: 'Real Madrid', logo_url: null }, seguidas: [39, 140],
    grupos: [
      { tipo: 'club', id: 541, nombre: 'Real Madrid', temporada: 2024, partidos: [] },
      { tipo: 'competicion', id: 39, nombre: 'Premier League', temporada: 2024, partidos: [] },
      { tipo: 'competicion', id: 140, nombre: 'LaLiga', temporada: 2024, partidos: [] }
    ]
  };
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PartidoLista],
      providers: [provideRouter([]),
        { provide: HttpClient, useValue: {} },
        { provide: AuthService, useValue: { obtenerIdEquipoFavorito: () => 541 } },
        { provide: Partidos, useValue: {} },
        { provide: InicioService, useValue: { obtener: () => of(datos) } }
      ]
    }).compileComponents();
  });
  it('muestra el club primero y las competiciones en el orden seguido', () => {
    const ficha = TestBed.createComponent(PartidoLista);
    ficha.detectChanges();
    const titulos = Array.from(ficha.nativeElement.querySelectorAll('.grupo-cabecera h2')) as HTMLElement[];
    expect(titulos.map(t => t.textContent?.trim())).toEqual(['Real Madrid', 'Premier League', 'LaLiga']);
    expect(ficha.nativeElement.textContent).toContain('2024/25');
    expect(ficha.nativeElement.querySelector('.gestion-cabecera')).toBeNull();
    expect(ficha.nativeElement.querySelector('.enlace-competiciones')).toBeNull();
  });
});
