import { Pipe, PipeTransform } from '@angular/core';

/** Adapta una actividad al mismo modelo visual que el listado de partidos. */
@Pipe({ name: 'partidoSocial', standalone: true, pure: true })
export class PartidoSocialPipe implements PipeTransform {
  transform(p: { id_partido: number; fecha?: string; jornada: number | null; ronda?: string | null;
    estado?: number | null; local: string; visitante: string; logo_local?: string | null;
    logo_visitante?: string | null; goles_local: number | null; goles_visitante: number | null; nota_media?: number | null }) {
    return { ...p, local: { nombre: p.local, logo_url: p.logo_local },
      visitante: { nombre: p.visitante, logo_url: p.logo_visitante } };
  }
}
