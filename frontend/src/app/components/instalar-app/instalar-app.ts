import { Component, OnDestroy, OnInit, signal, ChangeDetectionStrategy } from '@angular/core';
import { RouterLink } from '@angular/router';

interface InstallEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

@Component({
  selector: 'app-instalar-app', standalone: true, imports: [RouterLink],
  templateUrl: './instalar-app.html', changeDetection: ChangeDetectionStrategy.Eager,
 styleUrl: './instalar-app.css'
})
export class InstalarApp implements OnInit, OnDestroy {
  readonly disponible = signal(false);
  readonly instalada = signal(false);
  readonly mensaje = signal('');
  private evento: InstallEvent | null = null;
  private readonly alEstarDisponible = (evento: Event) => {
    evento.preventDefault();
    this.evento = evento as InstallEvent;
    this.disponible.set(true);
  };
  private readonly alInstalar = () => {
    this.instalada.set(true);
    this.disponible.set(false);
    this.evento = null;
  };

  ngOnInit(): void {
    this.instalada.set(window.matchMedia('(display-mode: standalone)').matches || !!(navigator as Navigator & { standalone?: boolean }).standalone);
    window.addEventListener('beforeinstallprompt', this.alEstarDisponible);
    window.addEventListener('appinstalled', this.alInstalar);
  }

  ngOnDestroy(): void {
    window.removeEventListener('beforeinstallprompt', this.alEstarDisponible);
    window.removeEventListener('appinstalled', this.alInstalar);
  }

  async instalar(): Promise<void> {
    if (!this.evento) return;
    const evento = this.evento;
    this.evento = null;
    this.disponible.set(false);
    try {
      await evento.prompt();
      const resultado = await evento.userChoice;
      this.mensaje.set(resultado.outcome === 'accepted'
        ? 'Completa la instalación en el aviso de tu navegador.'
        : 'Puedes volver a instalar FutVote desde el menú del navegador.');
    } catch {
      this.mensaje.set('Puedes instalar FutVote siguiendo las indicaciones de abajo.');
    }
  }
}
