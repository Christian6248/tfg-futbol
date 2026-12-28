import { Routes } from '@angular/router';
import { AuthGuard } from './guards/auth.guard';
import { soloAplicacionReal } from './guards/vista-previa.guard';
import { esVistaPrevia } from './services/almacenamiento';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: () => esVistaPrevia() ? 'app/feed' : 'explorar' },
  { path: 'instalar', canActivate: [soloAplicacionReal], loadComponent: () => import('./components/instalar-app/instalar-app').then(m => m.InstalarApp) },
  { path: 'registro', canActivate: [soloAplicacionReal], loadComponent: () => import('./components/registro/registro').then(m => m.Registro) },
  { path: 'login', canActivate: [soloAplicacionReal], loadComponent: () => import('./components/login/login').then(m => m.Login) },
  { path: 'demo', canActivate: [soloAplicacionReal], loadComponent: () => import('./demo/demo-entry').then(m => m.DemoEntry) },
  { path: 'explorar', canActivate: [soloAplicacionReal], loadComponent: () => import('./real-entry').then(m => m.RealEntry) },
  { path: 'probar-puntuacion', canActivate: [soloAplicacionReal], loadComponent: () => import('./components/votaciones/votaciones').then(m => m.Votaciones) },
  {
    path: 'app', canActivate: [AuthGuard], children: [
      { path: '', pathMatch: 'full', redirectTo: 'partidos' },
      { path: 'partidos', loadComponent: () => import('./components/partido-lista/partido-lista').then(m => m.PartidoLista) },
      { path: 'ranking', loadComponent: () => import('./components/ranking/ranking').then(m => m.Ranking) },
      { path: 'buscar', loadComponent: () => import('./components/buscar/buscar').then(m => m.Buscar) },
      { path: 'perfil', loadComponent: () => import('./components/perfil/perfil').then(m => m.Perfil) },
      { path: 'temas', pathMatch: 'full', redirectTo: 'ajustes/apariencia' },
      { path: 'ajustes', pathMatch: 'full', redirectTo: 'ajustes/cuenta' },
      { path: 'ajustes/:seccion', loadComponent: () => import('./components/ajustes/ajustes').then(m => m.Ajustes) },
      { path: 'competicion/:id', loadComponent: () => import('./components/competicion/competicion').then(m => m.Competicion) },
      { path: 'competiciones', loadComponent: () => import('./components/competiciones/competiciones').then(m => m.Competiciones) },
      { path: 'perfil/red/:lista', loadComponent: () => import('./components/red-detalle/red-detalle').then(m => m.RedDetalle) },
      { path: 'feed', loadComponent: () => import('./components/feed/feed').then(m => m.Feed) },
      { path: 'retos', loadComponent: () => import('./components/retos/retos').then(m => m.Retos) },
      { path: 'persona/:id', loadComponent: () => import('./components/persona/persona').then(m => m.Persona) },
      { path: 'feed/valoracion/:id', loadComponent: () => import('./components/valoracion-social/valoracion-social').then(m => m.ValoracionSocial) },
      { path: 'votaciones/:idPartido', loadComponent: () => import('./components/votaciones/votaciones').then(m => m.Votaciones) },
      { path: 'equipo/:idEquipo', loadComponent: () => import('./components/equipo-detalle/equipo-detalle').then(m => m.EquipoDetalle) },
      { path: 'jugador/:idJugador', loadComponent: () => import('./components/jugador-detalle/jugador-detalle').then(m => m.JugadorDetalle) }
    ]
  },
  ...['partidos', 'ranking', 'buscar', 'perfil'].map(path => ({ path, pathMatch: 'full' as const, redirectTo: 'app/' + path })),
  { path: 'votaciones/:idPartido', redirectTo: 'app/votaciones/:idPartido' },
  { path: 'equipo/:idEquipo', redirectTo: 'app/equipo/:idEquipo' },
  { path: 'jugador/:idJugador', redirectTo: 'app/jugador/:idJugador' },
  { path: '**', redirectTo: '' }
];
