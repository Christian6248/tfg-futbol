import { Component, signal } from '@angular/core';
import { RouterOutlet, Router, NavigationEnd } from '@angular/router';
import { Navbar } from './components/navbar/navbar';
import { CommonModule } from '@angular/common';
import { filter } from 'rxjs';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, Navbar, CommonModule],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App {
  protected readonly title = signal('frontend');
  mostrarNavbar = signal(true);

  constructor(private router: Router) {
    this.actualizarVisibilidad(window.location.pathname || this.router.url);

    this.router.events
      .pipe(filter(event => event instanceof NavigationEnd))
      .subscribe((event: NavigationEnd) => {
        this.actualizarVisibilidad(event.urlAfterRedirects || event.url);
      });
  }

  private actualizarVisibilidad(url: string): void {
    const limpia = (url || '').split('?')[0].toLowerCase();
    const esAuth = limpia === '/login' || limpia === '/registro' || limpia === '' || limpia === '/';
    this.mostrarNavbar.set(!esAuth);
  }
}
