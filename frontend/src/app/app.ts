import { almacenamiento, esVistaPrevia } from './services/almacenamiento';
import { Component, signal, ChangeDetectionStrategy } from '@angular/core';
import { RouterOutlet, Router, NavigationEnd, RouterLink } from '@angular/router';
import { Navbar } from './components/navbar/navbar';

import { filter } from 'rxjs';
import { AuthService } from './services/auth';
import { TemaService } from './services/tema';
import { PersonalizacionService } from './services/personalizacion';
import { LANDING_URL } from './enlaces-publicos';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, Navbar],
  templateUrl: './app.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './app.css'
})
export class App {
  readonly urlWeb = LANDING_URL;
  readonly vistaPrevia = esVistaPrevia();
  mostrarNavbar = signal(false);
  enFeed = signal(false);
  seccionActual = signal('Partidos');

  constructor(private router: Router, public auth: AuthService, public tema: TemaService, public personalizacion: PersonalizacionService) {
    this.actualizarVisibilidad(window.location.pathname || this.router.url);
    this.router.events.pipe(filter(event => event instanceof NavigationEnd))
      .subscribe((event: NavigationEnd) => this.actualizarVisibilidad(event.urlAfterRedirects || event.url));
  }

  nombreUsuario(): string { return almacenamiento().getItem('nickname_usuario') || 'Mi perfil'; }
  inicialUsuario(): string { return this.nombreUsuario().charAt(0).toUpperCase(); }

  salirDemo(): void {
    this.auth.logout();
    void this.router.navigate(['/']);
  }

  private actualizarVisibilidad(url: string): void {
    this.personalizacion.sincronizarCuenta();
    const limpia = (url || '').split(/[?#]/)[0].toLowerCase();
    const enAplicacion = limpia === '/app' || limpia.startsWith('/app/');
    this.mostrarNavbar.set(enAplicacion);
    this.enFeed.set(limpia === '/app/feed' || limpia.startsWith('/app/feed/'));
    this.tema.actualizarRuta(enAplicacion);
    const secciones: Record<string, string> = {
      partidos: 'Partidos', buscar: 'Buscar', ranking: 'Rankings', perfil: 'Mi perfil', feed: 'Feed social',
      votaciones: 'Valorar partido', equipo: 'Ficha de club', jugador: 'Ficha de jugador',
      ajustes: 'Ajustes', temas: 'Apariencia', retos: 'Retos', competicion: 'Competición', competiciones: 'Competiciones'
    };
    this.seccionActual.set(secciones[limpia.split('/')[2]] || 'Partidos');
  }
}
