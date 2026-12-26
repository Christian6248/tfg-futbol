import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { AuthService } from '../../services/auth';
import { SocialService } from '../../services/social';
import { Persona } from './persona';

describe('Persona', () => {
  it('muestra la categoría y el sesgo antes de las valoraciones', async () => {
    const parametros = convertToParamMap({ id: 'persona' });
    await TestBed.configureTestingModule({ imports: [Persona], providers: [provideRouter([]),
      { provide: ActivatedRoute, useValue: { paramMap: of(parametros), snapshot: { queryParamMap: convertToParamMap({}) } } },
      { provide: AuthService, useValue: { esDemo: () => false } },
      { provide: SocialService, useValue: {
        perfil: () => of({ datos: { id_usuario: 'persona', nickname: 'Ana', club: { nombre: 'Club' }, actividad: [], propio: false } }),
        estadisticas: () => of({ datos: { partidos: 3, jugadores: 35, arbitros: 3,
          topPartidos: [], topJugadores: [], topClubes: [], sesgo: { etiqueta: 'Analista Neutral', indice: 0.2,
            mediaFavorito: 8, mediaResto: 7.8, votosFavorito: 5, votosResto: 30 } } })
      } }
    ] }).compileComponents();
    const fixture = TestBed.createComponent(Persona);
    fixture.detectChanges();
    const texto = (fixture.nativeElement as HTMLElement).textContent || '';
    expect(texto).toContain('Suplente de Lujo');
    expect(texto).toContain('Analista Neutral');
    expect(texto.indexOf('Sesgo de club')).toBeLessThan(texto.indexOf('Valoraciones recientes'));
  });
});
