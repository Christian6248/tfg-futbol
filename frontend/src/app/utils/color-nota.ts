/** Escala HSL continua, muestreada a décimas. Los tonos se interpolan en sentido rojo → violeta. */
const ANCLAS: ReadonlyArray<readonly [number, number, number, number]> = [
  [0, 355, 86, 24], [1, 360, 94, 44], [2, 374, 98, 46], [3, 390, 100, 48], [4, 408, 100, 48],
  [5, 425, 96, 43], [6, 488, 78, 40], [7, 538, 90, 37], [8, 572, 91, 42],
  [9, 590, 86, 39], [9.9, 614, 83, 40], [10, 638, 84, 34]
];

function hslARgb(h: number, s: number, l: number): [number, number, number] {
  h = ((h % 360) + 360) % 360;
  s /= 100; l /= 100;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs((h / 60) % 2 - 1));
  const m = l - c / 2;
  const rgb = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] :
    h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return rgb.map(v => Math.round((v + m) * 255)) as [number, number, number];
}

export const ESCALA_NOTAS = Array.from({ length: 101 }, (_, i) => {
  const nota = i / 10;
  const siguiente = Math.max(1, ANCLAS.findIndex(([valor]) => valor >= nota));
  const a = ANCLAS[siguiente - 1], b = ANCLAS[siguiente];
  const fraccion = (nota - a[0]) / (b[0] - a[0]);
  return hslARgb(...[1, 2, 3].map(j => a[j] + (b[j] - a[j]) * fraccion) as [number, number, number]);
});

const TEXTO_NOTA = '#10243a';

function luminancia(rgb: readonly number[]): number {
  return rgb.map(c => {
    const v = c / 255;
    return v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4);
  }).reduce((s, v, i) => s + v * [.2126, .7152, .0722][i], 0);
}

// Aclara cada color lo necesario para mantener la misma tinta en toda la escala.
function fondoLegible(rgb: readonly number[]): number[] {
  const tinta = luminancia([16, 36, 58]);
  for (let mezcla = 10; mezcla <= 100; mezcla++) {
    const fondo = rgb.map(c => Math.round(c + (255 - c) * mezcla / 100));
    if ((luminancia(fondo) + .05) / (tinta + .05) >= 5) return fondo;
  }
  return [255, 255, 255];
}

const FONDOS_NOTAS = ESCALA_NOTAS.map(fondoLegible);
const FONDO_SIN_NOTA = fondoLegible([148, 163, 184]);

function rgbNota(nota: number | null | undefined): [number, number, number] {
  if (nota == null || !Number.isFinite(Number(nota))) return [148, 163, 184];
  return ESCALA_NOTAS[Math.max(0, Math.min(100, Math.round(Number(nota) * 10)))];
}

/** Canales RGB para las variables CSS de tarjetas y campos. */
export function colorNota(nota: number | null | undefined): string { return rgbNota(nota).join(', '); }
/** Color original para gráficos y acentos sin texto. */
export function colorSolidoNota(nota: number | null | undefined): string { return 'rgb(' + colorNota(nota) + ')'; }
export function fondoNota(nota: number | null | undefined): string {
  const fondo = nota == null || !Number.isFinite(Number(nota)) ? FONDO_SIN_NOTA :
    FONDOS_NOTAS[Math.max(0, Math.min(100, Math.round(Number(nota) * 10)))];
  return 'rgb(' + fondo.join(', ') + ')';
}
/** Tinte uniforme de la nota sobre la superficie del tema. */
export function superficieNota(nota: number | null | undefined): string {
  const rgb = 'rgb(' + colorNota(nota) + ')';
  return 'linear-gradient(145deg, color-mix(in srgb, ' + rgb + ' 32%, var(--fv-surface, #fff)), color-mix(in srgb, ' + rgb + ' 17%, var(--fv-surface, #fff)))';
}

export function fondoNotaSuave(nota: number | null | undefined, alpha = .08): string {
  return 'rgba(' + colorNota(nota) + ', ' + alpha + ')';
}

/** Tinta común de las cifras sobre los fondos de nota. */
export function textoNota(_nota: number | null | undefined): string { return TEXTO_NOTA; }
