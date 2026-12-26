export interface Club {
  id_equipo: number;
  nombre: string;
  logo_url?: string | null;
  pais?: string | null;
}

export interface GrupoClubes {
  pais: string;
  clubes: Club[];
}

export function normalizarBusqueda(valor: string): string {
  return valor.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('es').trim();
}

export function agruparClubesPorPais(clubes: Club[], busqueda = ''): GrupoClubes[] {
  const texto = normalizarBusqueda(busqueda);
  const grupos = new Map<string, Club[]>();
  for (const club of clubes) {
    const pais = club.pais?.trim() || 'Sin país asignado';
    if (texto && !normalizarBusqueda(club.nombre).includes(texto) && !normalizarBusqueda(pais).includes(texto)) continue;
    const grupo = grupos.get(pais) || [];
    grupo.push(club);
    grupos.set(pais, grupo);
  }
  const ordenar = new Intl.Collator('es', { sensitivity: 'base' }).compare;
  return [...grupos].sort(([a], [b]) => a === 'Sin país asignado' ? 1 : b === 'Sin país asignado' ? -1 : ordenar(a, b))
    .map(([pais, miembros]) => ({ pais, clubes: miembros.sort((a, b) => ordenar(a.nombre, b.nombre) || a.id_equipo - b.id_equipo) }));
}
