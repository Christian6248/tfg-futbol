/** Escala HSL continua, muestreada a décimas. Los tonos se interpolan en sentido rojo → violeta. */
const ANCLAS: ReadonlyArray<readonly [number, number, number]> = [
  [355, 86, 24], [360, 88, 41], [373, 92, 40], [388, 94, 37], [404, 95, 34],
  [438, 82, 32], [500, 82, 32], [538, 86, 34], [572, 91, 42], [607, 83, 46], [638, 84, 34]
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
  const inferior = Math.min(9, Math.floor(nota));
  const fraccion = nota - inferior;
  const a = ANCLAS[inferior], b = ANCLAS[inferior + 1];
  return hslARgb(...a.map((v, j) => v + (b[j] - v) * fraccion) as [number, number, number]);
});

function rgbNota(nota: number | null | undefined): [number, number, number] {
  if (nota == null || !Number.isFinite(Number(nota))) return [148, 163, 184];
  return ESCALA_NOTAS[Math.max(0, Math.min(100, Math.round(Number(nota) * 10)))];
}

/** Canales RGB para las variables CSS de tarjetas y campos. */
export function colorNota(nota: number | null | undefined): string { return rgbNota(nota).join(', '); }
export function fondoNota(nota: number | null | undefined): string { return 'rgb(' + colorNota(nota) + ')'; }
/** Aclara el mismo RGB de la nota mezclándolo con blanco. */
export function degradadoNota(nota: number | null | undefined): string {
  const rgb = rgbNota(nota);
  const aclarar = (proporcion: number) => 'rgb(' + rgb.map(c => Math.round(c + (255 - c) * proporcion)).join(', ') + ')';
  return 'linear-gradient(115deg, rgb(' + rgb.join(', ') + ') 0%, ' + aclarar(.28) + ' 45%, ' + aclarar(.78) + ' 100%)';
}
/** Fondo suave de la tarjeta, teñido con el color de la nota. */
export function degradadoTarjetaNota(nota: number | null | undefined): string {
  const rgb = rgbNota(nota);
  const mezclar = (destino: number[], cantidad: number) =>
    'rgba(' + rgb.map((c, i) => Math.round(c + (destino[i] - c) * cantidad)).join(', ') + ', .84)';
  return 'linear-gradient(120deg, ' + mezclar([54, 63, 66], .28) + ' 0%, ' +
    mezclar([160, 181, 200], .30) + ' 38%, ' + mezclar([210, 222, 235], .42) + ' 76%, ' +
    mezclar([210, 222, 235], .52) + ' 100%)';
}
/** Escoge texto blanco o azul marino según el punto del degradado. */
export function textoSobreNota(nota: number | null | undefined, aclarado = 0): string {
  const canales = rgbNota(nota).map(c => {
    const v = (c + (255 - c) * aclarado) / 255;
    return v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4);
  });
  const luminancia = .2126 * canales[0] + .7152 * canales[1] + .0722 * canales[2];
  return luminancia > .179 ? '#10243a' : '#ffffff';
}
export function fondoNotaSuave(nota: number | null | undefined, alpha = .08): string {
  return 'rgba(' + colorNota(nota) + ', ' + alpha + ')';
}

/** Las cifras sobre las notas se muestran siempre en blanco. */
export function textoNota(_nota: number | null | undefined): string { return '#ffffff'; }
