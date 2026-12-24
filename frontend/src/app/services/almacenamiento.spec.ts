import { almacenamiento, baseVistaPrevia, esVistaPrevia, iniciarVistaPrevia } from './almacenamiento';

describe('Almacenamiento de vista previa', () => {
  it('reconoce la ruta de vista previa con o sin subruta', () => {
    expect(baseVistaPrevia('/vista-previa/app/feed')).toBe('/vista-previa/');
    expect(baseVistaPrevia('/futvote/vista-previa/app/partidos')).toBe('/futvote/vista-previa/');
    expect(baseVistaPrevia('/app/feed')).toBeNull();
  });

  it('mantiene la sesión y los cambios separados del almacenamiento real', () => {
    const real = window.localStorage;
    const anterior = real.getItem('futvote_prueba_aislamiento');
    const restaurar = iniciarVistaPrevia();
    try {
      expect(esVistaPrevia()).toBeTrue();
      expect(almacenamiento().getItem('futvote_demo')).toBe('true');
      almacenamiento().setItem('futvote_prueba_aislamiento', 'demo');
      expect(real.getItem('futvote_prueba_aislamiento')).toBe(anterior);
      expect(almacenamiento()).not.toBe(real);
    } finally { restaurar(); }
  });
});
