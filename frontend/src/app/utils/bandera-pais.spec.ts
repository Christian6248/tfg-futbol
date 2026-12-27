import { urlBanderaPais } from './bandera-pais';

describe('Banderas de país', () => {
  it('resuelve países y federaciones sin inventar códigos', () => {
    expect(urlBanderaPais('España')).toContain('/es.png');
    expect(urlBanderaPais('Inglaterra')).toContain('/gb-eng.png');
    expect(urlBanderaPais('Brasil')).toContain('/br.png');
    expect(urlBanderaPais(null)).toBe('');
    expect(urlBanderaPais('Sin indicar')).toBe('');
  });
});
