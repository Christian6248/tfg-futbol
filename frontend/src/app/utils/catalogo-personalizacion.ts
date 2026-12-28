export type TemaId = 'claro' | 'oscuro' | 'estadio' | 'aurora' | 'matrix' | 'arena' | 'navidad' | 'granate' | 'halloween' | 'oceano' | 'pascua' | 'lavanda' | 'verano' | 'retro';
export type CampoId = 'automatico' | 'carbon' | 'azul';
export type AdornoId = 'ninguno' | 'nieve' | 'telarana' | 'flores' | 'sol';
export interface PreferenciasPersonalizacion { tema: TemaId; campo: CampoId; adorno: AdornoId; }
export interface EstadoPersonalizacion { puntos: number; ilimitados?: boolean; preferencias: PreferenciasPersonalizacion; }
export const PREFERENCIAS_INICIALES: PreferenciasPersonalizacion = { tema: 'claro', campo: 'automatico', adorno: 'ninguno' };
export const CATALOGO_TEMAS: { id: TemaId; nombre: string; puntos: number; oscuro: boolean }[] = [
  { id: 'claro', nombre: 'Claro', puntos: 0, oscuro: false },
  { id: 'oscuro', nombre: 'Oscuro', puntos: 0, oscuro: true },
  { id: 'estadio', nombre: 'Noche de estadio', puntos: 250, oscuro: true },
  { id: 'aurora', nombre: 'Aurora', puntos: 750, oscuro: true },
  { id: 'matrix', nombre: 'Matrix', puntos: 1000, oscuro: true },
  { id: 'arena', nombre: 'Arena', puntos: 1250, oscuro: false },
  { id: 'navidad', nombre: 'Navidad', puntos: 1500, oscuro: false },
  { id: 'granate', nombre: 'Granate', puntos: 1750, oscuro: true },
  { id: 'halloween', nombre: 'Halloween', puntos: 2000, oscuro: true },
  { id: 'oceano', nombre: 'Océano', puntos: 2250, oscuro: true },
  { id: 'pascua', nombre: 'Pascua', puntos: 2500, oscuro: false },
  { id: 'lavanda', nombre: 'Lavanda', puntos: 2750, oscuro: false },
  { id: 'verano', nombre: 'Verano', puntos: 3000, oscuro: false },
  { id: 'retro', nombre: 'Retro', puntos: 3500, oscuro: false }
];
export const CATALOGO_CAMPOS: { id: CampoId; nombre: string; puntos: number }[] = [
  { id: 'automatico', nombre: 'Según el tema', puntos: 0 },
  { id: 'carbon', nombre: 'Carbón', puntos: 1000 }, { id: 'azul', nombre: 'Azul nocturno', puntos: 1500 }
];
export const CATALOGO_ADORNOS: { id: AdornoId; nombre: string; puntos: number }[] = [
  { id: 'ninguno', nombre: 'Sin adorno', puntos: 0 }, { id: 'nieve', nombre: 'Nieve', puntos: 500 },
  { id: 'telarana', nombre: 'Telaraña', puntos: 750 }, { id: 'flores', nombre: 'Flores', puntos: 1000 },
  { id: 'sol', nombre: 'Sol', puntos: 1250 }
];
