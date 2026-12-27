export function formatearTemporada(ano: number | null | undefined): string {
  if (ano == null || !Number.isInteger(ano)) return 'Sin temporada asignada';
  return ano + '/' + String((ano + 1) % 100).padStart(2, '0');
}
