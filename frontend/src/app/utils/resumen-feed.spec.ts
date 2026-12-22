import { EntradaFeed } from '../services/social';
import { resumenFeed } from './resumen-feed';

describe('resumen del feed', () => {
  const base: EntradaFeed = {
    id: '1', autor: 'Ana', id_usuario: 'a', id_partido: 1, jornada: 1, fecha: '', updated_at: null,
    local: 'A', visitante: 'B', goles_local: 1, goles_visitante: 0,
    nota_partido: null, nota_arbitro: null, mvp: null, jugadores: []
  };
  it('prioriza el partido y conserva el cero', () => {
    expect(resumenFeed({ ...base, nota_partido: 0, nota_arbitro: 8 }).tipo).toBe('partido');
    expect(resumenFeed({ ...base, nota_partido: 0 }).nota).toBe(0);
  });
  it('resume varios jugadores con el mejor y desempata por nombre', () => {
    const resumen = resumenFeed({ ...base, jugadores: [
      { nombre: 'Zoe', nota: 9 }, { nombre: 'Ana', nota: 9 }, { nombre: 'Luis', nota: 7 }
    ] });
    expect(resumen.jugador).toBe('Ana');
    expect(resumen.total).toBe(3);
  });
  it('reconoce una valoración exclusiva del árbitro', () => {
    expect(resumenFeed({ ...base, nota_arbitro: 7 }).tipo).toBe('arbitro');
  });
});
