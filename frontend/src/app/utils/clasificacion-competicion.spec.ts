import { fasesEliminatorias, PartidoCompeticion, tablasCompeticion, tipoRonda } from './clasificacion-competicion';

describe('Clasificación de competición', () => {
  const equipo = (id:number) => ({ id, nombre:'Club ' + id, logo:null });
  const partido = (id:number, l:number, v:number, ronda:string, gl:number | null, gv:number | null):PartidoCompeticion => ({
    id, local:equipo(l), visitante:equipo(v), ronda, fecha:'2024-01-0' + id, estado:gl == null ? 0 : 2,
    jornada:null, golesLocal:gl, golesVisitante:gv, penaltisLocal:null, penaltisVisitante:null, nota:null, votos:0
  });
  it('calcula puntos y excluye partidos sin terminar', () => {
    const tablas = tablasCompeticion([partido(1,1,2,'Regular Season - 1',2,1),
      partido(2,2,3,'Regular Season - 2',1,1), partido(3,3,1,'Regular Season - 3',null,null)],'liga');
    expect(tablas[0].filas.map(f => [f.equipo.id,f.puntos,f.jugados])).toEqual([[1,3,1],[3,1,1],[2,1,2]]);
  });
  it('separa grupos y eliminatorias sin sumar los partidos de copa a la tabla', () => {
    const partidos = [partido(1,1,2,'Group A - 1',2,0), partido(2,3,4,'Group B - 1',1,0),
      partido(3,1,3,'Semi-finals',1,0)];
    expect(tablasCompeticion(partidos,'selecciones').map(t => t.nombre)).toEqual(['Grupo A','Grupo B']);
    expect(fasesEliminatorias(partidos)[0].nombre).toBe('Semifinales');
    expect(tipoRonda('League Stage - 3')).toBe('liga');
  });
  it('separa grupos sin letra cuando los equipos no se enfrentan entre sí', () => {
    expect(tablasCompeticion([partido(1,1,2,'Group Stage - 1',1,0),partido(2,3,4,'Group Stage - 1',0,0)],'copa_clubes').length).toBe(2);
  });
});
