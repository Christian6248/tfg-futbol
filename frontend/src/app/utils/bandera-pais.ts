const nombres = new Intl.DisplayNames(['es'], { type: 'region', fallback: 'none' });
const regiones = new Map<string, string>();
const federaciones: Record<string, string> = {
  Inglaterra: 'gb-eng', Escocia: 'gb-sct', Gales: 'gb-wls', 'Irlanda del Norte': 'gb-nir'
};
for (let a = 65; a <= 90; a++) {
  for (let b = 65; b <= 90; b++) {
    const codigo = String.fromCharCode(a, b);
    const nombre = nombres.of(codigo);
    if (nombre && nombre !== codigo) regiones.set(nombre.toLocaleLowerCase('es'), codigo);
  }
}
export function urlBanderaPais(pais?: string | null): string {
  const codigo = pais && (federaciones[pais] || regiones.get(pais.toLocaleLowerCase('es')));
  return codigo ? 'https://flagcdn.com/w40/' + codigo.toLowerCase() + '.png' : '';
}
