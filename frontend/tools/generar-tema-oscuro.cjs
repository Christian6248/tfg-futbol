// Genera las reglas del tema oscuro a partir de los estilos de los componentes.
// Ejecutar desde frontend con node tools/generar-tema-oscuro.cjs.
const fs = require('node:fs');
const path = require('node:path');
const postcss = require('postcss');
const raiz = path.resolve(__dirname, '..');
const componentes = path.join(raiz, 'src/app/components');
const salida = postcss.root();
// Los estilos de componentes de Angular añaden selectores de encapsulación.
// Esta prioridad permite que el tema oscuro prevalezca en controles y paneles.
const temaOscuro = 'html[data-app-theme="dark"]:root:root:root:root app-root';

function hsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  const l = (max + min) / 2;
  if (!d) return [0, 0, l];
  const h = max === r ? ((g - b) / d + (g < b ? 6 : 0)) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, d / (1 - Math.abs(2 * l - 1)), l];
}
function rgb(h, s, l) {
  const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs((h / 60) % 2 - 1)), m = l - c / 2;
  const a = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] :
    h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return a.map(v => Math.round((v + m) * 255).toString(16).padStart(2, '0')).join('');
}
function convertir(valor, propiedad) {
  if (!/^(color|background(?:-color|-image)?|border(?:-(?:top|right|bottom|left))?(?:-color)?|outline(?:-color)?)$/.test(propiedad)) return valor;
  if (propiedad.startsWith('background')) {
    valor = valor.replace(/rgba\(\s*255\s*,\s*255\s*,\s*255\s*,\s*([\d.]+)\s*\)/gi,
      (original, alpha) => Number(alpha) >= .5 ? `rgba(23, 23, 23, ${alpha})` : original);
  }
  return valor.replace(/#[\da-f]{8}\b|#[\da-f]{6}\b|#[\da-f]{4}\b|#[\da-f]{3}\b|\bwhite\b|\bblack\b/gi, original => {
    let hex = original.toLowerCase().replace('#', '');
    if (hex === 'white') hex = 'ffffff';
    if (hex === 'black') hex = '000000';
    if (hex.length === 3 || hex.length === 4) hex = [...hex].map(c => c + c).join('');
    const alpha = hex.length === 8 ? hex.slice(6) : '';
    const [h, s, l] = hsl(...[0, 2, 4].map(i => parseInt(hex.slice(i, i + 2), 16)));
    let nuevo;
    const azulNeutro = h >= 185 && h <= 250 && s < .75;
    if (propiedad === 'color') {
      if (l > .88) return original;
      nuevo = s < .16 || (azulNeutro && s < .55)
        ? (l < .35 ? 'e8e8e8' : 'b3b3b3') : rgb(h, Math.min(.82, s), .73);
    } else if (propiedad.startsWith('border') || propiedad.startsWith('outline')) {
      if (l < .55 || (s > .55 && h > 25 && h < 65)) return original;
      nuevo = s < .16 || azulNeutro ? '303030' : rgb(h, Math.min(s, .55), .32);
    } else {
      if (l < .19 || (l < .65 && s > .55)) return original;
      nuevo = s < .16 || (azulNeutro && l > .65) || (l > .90 && s < .70)
        ? (l > .94 ? '171717' : '222222') : rgb(h, Math.min(s, .48), .19 + (l - .65) * .10);
    }
    return '#' + nuevo + alpha;
  });
}
// Las notas, las monedas MVP y el campo conservan sus colores deportivos.
const coloresPropios = /\.(?:mvp-coin|mvp-dorado|mvp-coin-text|mvp-medal|sheet-medal|field-mvp-label|gold-mvp|rating-circle|jugador-ico|nota-pop-num|nota-badge|nota-propia-grande|feed-rating-circle|badge-favorito|badge-evento|badge-gol|badge-asistencia|badge-amarilla|badge-roja|campo|pitch|pitch-lines|linea|half|center-circle|box|campo-once|lineas-campo|jugador-once|nota-once|escudo-once|moneda-once|nombre-once|corona-mvp-icon)(?![\w-])/;
function procesar(archivo, host) {
  const entrada = postcss.parse(fs.readFileSync(archivo, 'utf8'), { from: archivo });
  entrada.walkRules(regla => {
    if (regla.parent.type === 'atrule' && /keyframes/i.test(regla.parent.name)) return;
    const selectores = regla.selectors.filter(s => !coloresPropios.test(s) && !s.includes('::ng-deep'));
    if (!selectores.length) return;
    const reglas = selectores.map(s => s.includes(':host')
      ? temaOscuro + ' ' + s.replace(/:host/g, host)
      : temaOscuro + ' ' + (host === 'app-root' ? '' : host + ' ') + s);
    const nueva = postcss.rule({ selector: reglas.join(',\n') });
    regla.each(d => {
      if (d.type !== 'decl') return;
      const valor = convertir(d.value, d.prop);
      if (valor !== d.value) nueva.append(d.clone({ value: valor }));
    });
    if (!nueva.nodes.length) return;
    if (regla.parent.type === 'atrule' && regla.parent.name === 'media') {
      const media = postcss.atRule({ name: 'media', params: regla.parent.params });
      media.append(nueva); salida.append(media);
    } else salida.append(nueva);
  });
}
procesar(path.join(raiz, 'src/styles.css'), 'app-root');
procesar(path.join(raiz, 'src/app/app.css'), 'app-root');
for (const nombre of fs.readdirSync(componentes)) {
  if (['landing', 'login', 'registro'].includes(nombre)) continue;
  const archivo = path.join(componentes, nombre, nombre + '.css');
  if (fs.existsSync(archivo)) procesar(archivo, 'app-' + nombre);
}
fs.writeFileSync(path.join(raiz, 'src/theme-dark.generated.css'),
  '/* Generado por tools/generar-tema-oscuro.cjs. */\n' + salida.toString() + '\n');
