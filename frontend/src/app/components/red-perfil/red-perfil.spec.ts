import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { SocialService } from '../../services/social';
import { RedPerfil } from './red-perfil';

describe('RedPerfil', () => {
  it('solo muestra contadores que abren sus listas', () => {
    const resumenRed = jasmine.createSpy().and.returnValue(of({ datos: { seguidores: 1200, siguiendo: 3400 } }));
    TestBed.configureTestingModule({ imports: [RedPerfil], providers: [provideRouter([]),
      { provide: SocialService, useValue: { resumenRed } }] });
    const fixture = TestBed.createComponent(RedPerfil);
    fixture.detectChanges();
    expect(resumenRed).toHaveBeenCalledTimes(1);
    const enlaces = fixture.nativeElement.querySelectorAll('.red-contadores a') as NodeListOf<HTMLAnchorElement>;
    expect(enlaces[0].textContent).toContain('1200');
    expect(enlaces[0].getAttribute('href')).toBe('/app/perfil/red/seguidores');
    expect(enlaces[1].getAttribute('href')).toBe('/app/perfil/red/siguiendo');
    expect(fixture.nativeElement.querySelectorAll('li').length).toBe(0);
  });
});
