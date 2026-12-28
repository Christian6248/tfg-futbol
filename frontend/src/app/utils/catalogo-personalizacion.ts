export type TemaId = 'claro' | 'oscuro' | 'matrix' | 'navidad' | 'halloween' | 'pascua' | 'verano';
export type CampoId = 'automatico' | 'carbon' | 'azul';
export type AdornoId = 'ninguno' | 'nieve' | 'telarana' | 'flores' | 'sol';
export interface PreferenciasPersonalizacion { tema: TemaId; campo: CampoId; adorno: AdornoId; }
export interface EstadoPersonalizacion { puntos: number; preferencias: PreferenciasPersonalizacion; }
export const PREFERENCIAS_INICIALES: PreferenciasPersonalizacion = { tema: 'claro', campo: 'automatico', adorno: 'ninguno' };
export const CATALOGO_TEMAS: { id: TemaId; nombre: string; puntos: number; oscuro: boolean }[] = [
  { id: 'claro', nombre: 'Claro', puntos: 0, oscuro: false },
  { id: 'oscuro', nombre: 'Oscuro', puntos: 0, oscuro: true },
  { id: 'matrix', nombre: 'Matrix', puntos: 1000, oscuro: true },
  { id: 'navidad', nombre: 'Navidad', puntos: 1500, oscuro: false },
  { id: 'halloween', nombre: 'Halloween', puntos: 2000, oscuro: true },
  { id: 'pascua', nombre: 'Pascua', puntos: 2500, oscuro: false },
  { id: 'verano', nombre: 'Verano', puntos: 3000, oscuro: false }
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
