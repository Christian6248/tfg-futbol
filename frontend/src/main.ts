import { APP_BASE_HREF } from '@angular/common';
import { mergeApplicationConfig } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { baseVistaPrevia, iniciarVistaPrevia } from './app/services/almacenamiento';

async function iniciar(): Promise<void> {
  const base = baseVistaPrevia(window.location.pathname);
  // La demo utiliza memoria propia antes de cargar los componentes y sus datos.
  if (base) {
    iniciarVistaPrevia();
    if (new URLSearchParams(window.location.search).get('presentacion') === 'elementos') {
      document.documentElement.classList.add('vista-elementos');
    }
  }
  const [{ App }, { appConfig }] = await Promise.all([import('./app/app'), import('./app/app.config')]);
  const config = base ? mergeApplicationConfig(appConfig, { providers: [{ provide: APP_BASE_HREF, useValue: base }] }) : appConfig;
  const app = await bootstrapApplication(App, config);
  if (base) {
    const { conectarVistaPrevia } = await import('./app/demo/vista-previa');
    conectarVistaPrevia(app, base);
  }
}

void iniciar().catch(err => console.error(err));
