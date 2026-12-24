import { proveedoresPruebas } from '../../testing/proveedores-pruebas';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Component } from '@angular/core';
import { Router } from '@angular/router';

import { Navbar } from './navbar';

@Component({ template: '' })
class PaginaPrueba {}

describe('Navbar', () => {
  let component: Navbar;
  let fixture: ComponentFixture<Navbar>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      providers: proveedoresPruebas,
      imports: [Navbar]
    })
    .compileComponents();

    fixture = TestBed.createComponent(Navbar);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('cubre el campo al pasar por detrás de la navegación', () => {
    const temaAnterior = document.documentElement.getAttribute('data-app-theme');
    document.documentElement.removeAttribute('data-app-theme');
    const raiz = document.createElement('app-root');
    const espacio = document.createElement('div');
    espacio.className = 'app-workspace';
    const campo = document.createElement('div');
    campo.style.cssText = 'position:fixed;inset:0;background:#27834b;z-index:2';
    espacio.appendChild(campo);
    raiz.append(fixture.nativeElement, espacio);
    document.body.appendChild(raiz);
    try {
      const nav = raiz.querySelector('.app-nav') as HTMLElement;
      const caja = nav.getBoundingClientRect();
      expect(caja.width).toBeGreaterThan(0);
      if (matchMedia('(max-width: 900px)').matches) {
        expect(caja.height).toBe(60);
        expect(caja.width).toBeLessThanOrEqual(400);
      }
      expect(nav.contains(document.elementFromPoint(caja.left + caja.width / 2, caja.top + caja.height / 2))).toBeTrue();
      expect(getComputedStyle(nav).backgroundColor).toBe('rgba(228, 237, 246, 0.85)');
    } finally {
      raiz.remove();
      if (temaAnterior === null) document.documentElement.removeAttribute('data-app-theme');
      else document.documentElement.setAttribute('data-app-theme', temaAnterior);
    }
  });

  it('mueve la cápsula a la sección activa al navegar', async () => {
    const router = TestBed.inject(Router);
    router.resetConfig([{ path: 'app/votaciones/:id', component: PaginaPrueba },
      { path: 'app/:seccion', component: PaginaPrueba }]);
    const links = () => fixture.nativeElement.querySelector('.nav-links') as HTMLElement;
    await router.navigateByUrl('/app/ranking');
    fixture.detectChanges();
    expect(links().style.getPropertyValue('--nav-indice')).toBe('2');
    expect(links().querySelector('[aria-current="page"]')?.textContent?.trim()).toBe('Rankings');
    expect(links().querySelector('.nav-seleccion')).not.toBeNull();
    const seleccion = links().querySelector('.nav-seleccion') as HTMLElement;
    seleccion.style.transition = 'none';
    const caja = seleccion.getBoundingClientRect();
    const activa = links().querySelector('[aria-current="page"]')!.getBoundingClientRect();
    expect(caja.width).toBeGreaterThan(0);
    expect(Math.abs((caja.left + caja.right) / 2 - (activa.left + activa.right) / 2)).toBeLessThan(1);
    expect(Math.abs((caja.top + caja.bottom) / 2 - (activa.top + activa.bottom) / 2)).toBeLessThan(1);
    await router.navigateByUrl('/app/votaciones/42');
    fixture.detectChanges();
    expect(links().style.getPropertyValue('--nav-indice')).toBe('0');
  });
});
