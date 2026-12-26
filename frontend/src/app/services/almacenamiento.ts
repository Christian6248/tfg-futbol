/** Almacenamiento de la sesión de vista previa, aislado de la cuenta del navegador. */
class AlmacenamientoEnMemoria implements Storage {
  private readonly datos = new Map<string, string>();
  get length(): number { return this.datos.size; }
  clear(): void { this.datos.clear(); }
  getItem(clave: string): string | null { return this.datos.get(clave) ?? null; }
  key(indice: number): string | null { return [...this.datos.keys()][indice] ?? null; }
  removeItem(clave: string): void { this.datos.delete(clave); }
  setItem(clave: string, valor: string): void { this.datos.set(clave, String(valor)); }
}

let memoria: Storage | null = null;

export function iniciarVistaPrevia(): () => void {
  const anterior = memoria;
  memoria = new AlmacenamientoEnMemoria();
  memoria.setItem('futvote_demo', 'true');
  memoria.setItem('id_usuario', 'demo-local');
  memoria.setItem('nickname_usuario', 'Aficionado de prueba');
  memoria.setItem('email_usuario', 'demo@futvote.local');
  memoria.setItem('id_equipo_favorito', '901');
  return () => { memoria = anterior; };
}

export function esVistaPrevia(): boolean { return memoria !== null; }

export function almacenamiento(): Storage {
  return memoria ?? window.localStorage;
}

/** Reconoce el prefijo aunque la aplicación esté alojada en una subruta. */
export function baseVistaPrevia(ruta: string): string | null {
  const coincidencia = ruta.match(/^(.*\/vista-previa\/)/);
  return coincidencia?.[1] ?? null;
}
