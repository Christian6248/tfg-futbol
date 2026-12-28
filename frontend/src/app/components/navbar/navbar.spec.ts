import { proveedoresPruebas } from '../../testing/proveedores-pruebas';
import { alfaColor, enPantallaDePrueba } from '../../testing/pantalla-prueba';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Component, ChangeDetectionStrategy } from '@angular/core';
import { Router } from '@angular/router';

import { Navbar } from './navbar';

@Component({ changeDetection: ChangeDetectionStrategy.Eager,
 template: '' })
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

  it('identifica las fichas de jugadores y clubes dentro de Buscar', () => {
    const router = TestBed.inject(Router);
    spyOnProperty(router, 'url', 'get').and.returnValue('/app/jugador/42');
    const otro = TestBed.createComponent(Navbar);
    expect(otro.componentInstance.isActivo('/app/buscar')).toBeTrue();
    expect(otro.componentInstance.esRutaExacta('/app/buscar')).toBeFalse();
    otro.destroy();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('mantiene una barra compacta y legible a tamaño de iPhone', () => {
    enPantallaDePrueba(fixture.nativeElement, 390, (documento, ventana) => {
      const nav = documento.querySelector('.app-nav') as HTMLElement;
      const estilo = ventana.getComputedStyle(nav);
      expect(estilo.position).toBe('fixed');
      expect(nav.getBoundingClientRect().width).toBeLessThanOrEqual(390);
      expect(nav.getBoundingClientRect().height).toBeGreaterThanOrEqual(60);
      for (const enlace of Array.from(nav.querySelectorAll('a.nav-item'))) {
        expect(ventana.getComputedStyle(enlace).display).toBe('flex');
      }
    });
  });

  it('actualiza fondo, texto y selección con cada paleta en móvil y escritorio', () => {
    for (const ancho of [390, 1200]) {
      enPantallaDePrueba(fixture.nativeElement, ancho, (documento, ventana) => {
        const raiz = documento.documentElement;
        const nav = documento.querySelector('.app-nav')!;
        const activo = documento.querySelector('.nav-item')!;
        const colores: string[] = [];
        for (const paleta of ['claro', 'matrix', 'arena', 'lavanda']) {
          raiz.setAttribute('data-app-palette', paleta);
          if (paleta === 'matrix') raiz.setAttribute('data-app-theme', 'dark');
          else raiz.removeAttribute('data-app-theme');
          const estilo = ventana.getComputedStyle(nav);
          expect(alfaColor(estilo.backgroundColor)).toBeGreaterThanOrEqual(.8);
          expect(alfaColor(estilo.backgroundColor)).toBeLessThan(1);
          expect(estilo.backgroundImage).toBe('none');
          if (ancho <= 900) expect(estilo.backdropFilter).toContain('blur(');
          colores.push(estilo.backgroundColor + ' ' + ventana.getComputedStyle(activo).color);
        }
        expect(new Set(colores).size).toBe(4);
      });
    }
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
        expect(caja.height).toBeGreaterThanOrEqual(60);
        expect(caja.height).toBeLessThanOrEqual(68);
        expect(caja.width).toBeLessThanOrEqual(440);
      }
      expect(nav.contains(document.elementFromPoint(caja.left + caja.width / 2, caja.top + caja.height / 2))).toBeTrue();
      const alfa = alfaColor(getComputedStyle(nav).backgroundColor);
      expect(alfa).toBeGreaterThanOrEqual(.8);
      expect(alfa).toBeLessThan(1);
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
