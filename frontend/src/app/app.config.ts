import { ApplicationConfig, inject, provideAppInitializer, provideBrowserGlobalErrorListeners, provideZoneChangeDetection, isDevMode } from '@angular/core';
import { AuthService } from './services/auth';
import { firstValueFrom } from 'rxjs';
import { provideRouter, withInMemoryScrolling, withViewTransitions } from '@angular/router';
import { provideHttpClient, withInterceptors, withXhr } from '@angular/common/http';

import { routes } from './app.routes';
import { provideServiceWorker } from '@angular/service-worker';
import { authInterceptor } from './interceptors/auth.interceptor';
import { escudosInterceptor } from './interceptors/escudos.interceptor';
import { demoInterceptor } from './demo/demo.interceptor';
import { vistaPreviaInterceptor } from './interceptors/vista-previa.interceptor';
import { esVistaPrevia } from './services/almacenamiento';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideAppInitializer(() => firstValueFrom(inject(AuthService).restaurarSesion())),
    provideZoneChangeDetection({ eventCoalescing: true }),
    // Los iframes de la landing pueden estar fuera de pantalla al navegar.
    provideRouter(routes, withInMemoryScrolling({ anchorScrolling: 'enabled', scrollPositionRestoration: 'enabled' }), ...(!esVistaPrevia() ? [withViewTransitions({
      skipInitialTransition: true,
      onViewTransitionCreated: ({ transition }) => {
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) transition.skipTransition();
      }
    })] : [])),
    provideHttpClient(withXhr(), withInterceptors([vistaPreviaInterceptor, escudosInterceptor, demoInterceptor, authInterceptor])),
    provideServiceWorker('ngsw-worker.js', {
            enabled: !isDevMode() && !esVistaPrevia(),
            registrationStrategy: 'registerWhenStable:30000'
          })
  ]
};
