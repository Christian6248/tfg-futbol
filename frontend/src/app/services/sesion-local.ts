import { almacenamiento } from './almacenamiento';

export function guardarPerfilSesion(datos: any): void {
  const storage = almacenamiento();
  storage.removeItem('token');
  storage.removeItem('futvote_demo');
  storage.removeItem('invitado');
  storage.setItem('futvote_sesion', 'true');
  storage.setItem('id_usuario', datos.id);
  storage.setItem('nickname_usuario', datos.nickname || 'Aficionado');
  storage.setItem('email_usuario', datos.email || '');
  if (datos.id_equipo_favorito) storage.setItem('id_equipo_favorito', String(datos.id_equipo_favorito));
  else storage.removeItem('id_equipo_favorito');
}

export function limpiarPerfilSesion(): void {
  const storage = almacenamiento();
  for (const clave of ['token', 'futvote_sesion', 'futvote_demo', 'id_usuario', 'id_equipo_favorito',
    'nickname_usuario', 'email_usuario', 'invitado']) storage.removeItem(clave);
}
