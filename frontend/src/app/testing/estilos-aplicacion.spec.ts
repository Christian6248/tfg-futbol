describe('Superficies de la aplicación', () => {
  let raiz: HTMLElement;
  let temaAnterior: string | null;

  beforeEach(() => {
    temaAnterior = document.documentElement.getAttribute('data-app-theme');
    raiz = document.createElement('app-root');
    raiz.innerHTML = `
      <app-navbar class="feed-light-nav"><nav class="app-nav"><a class="nav-item active" style="transition:none"><span class="nav-icon"></span>Feed</a></nav></app-navbar>
      <div class="app-workspace">
        <app-ranking>
          <div class="ranking-container">
            <div class="panel-filtros-once"><app-custom-select><button class="custom-select-trigger">Jornada</button></app-custom-select></div>
            <div class="tabs-container desktop-only"><button class="tab-btn active">11 Ideal</button></div>
            <button class="dropdown-trigger">11 Ideal</button>
          <div class="ranking-lista-bloque">
            <div class="ranking-cabecera-fila"></div>
            <div class="ranking-item-fila"><span class="nombre-entidad">Jugador</span></div>
          </div>
          </div>
        </app-ranking>
        <app-buscar><div class="panel-filtros"></div></app-buscar>
        <app-feed><div class="feed-card"></div></app-feed>
        <app-jugador-detalle><div class="panel-rendimiento"></div></app-jugador-detalle>
      </div>`;
    document.body.appendChild(raiz);
  });

  afterEach(() => {
    raiz.remove();
    if (temaAnterior === null) document.documentElement.removeAttribute('data-app-theme');
    else document.documentElement.setAttribute('data-app-theme', temaAnterior);
  });

  it('adapta las superficies y el texto de rankings al tema oscuro', () => {
    document.documentElement.setAttribute('data-app-theme', 'dark');
    const estilo = (selector: string) => getComputedStyle(raiz.querySelector(selector)!);
    expect(estilo('.nombre-entidad').color).toBe('rgb(228, 237, 245)');
    for (const selector of ['.ranking-lista-bloque', '.panel-filtros', '.panel-rendimiento', '.feed-card']) {
      const superficie = estilo(selector);
      expect(superficie.backgroundImage).withContext(selector).toBe('none');
      expect(superficie.backgroundColor).withContext(selector).not.toBe('rgba(0, 0, 0, 0)');
      expect(superficie.backgroundColor).withContext(selector).not.toBe('rgb(255, 255, 255)');
    }
  });

  it('integra el fondo y los controles de Rankings en el tema oscuro', () => {
    document.documentElement.setAttribute('data-app-theme', 'dark');
    const estilo = (selector: string) => getComputedStyle(raiz.querySelector(selector)!);
    expect(estilo('.ranking-container').backgroundColor).toBe('rgba(0, 0, 0, 0)');
    expect(estilo('.ranking-container').backgroundImage).toBe('none');
    expect(estilo('.ranking-item-fila').backgroundImage).toBe('none');
    for (const selector of ['.dropdown-trigger', '.custom-select-trigger', '.tab-btn.active']) {
      expect(estilo(selector).backgroundColor).withContext(selector).not.toBe('rgb(255, 255, 255)');
      expect(estilo(selector).backgroundColor).withContext(selector).not.toBe('rgba(0, 0, 0, 0)');
    }
  });

  it('dibuja los adornos fuera del marcador y conserva la prioridad del MVP', () => {
    const campo = document.createElement('div');
    campo.setAttribute('data-ornament', 'flores');
    campo.innerHTML = '<span class="jugador-ico">9</span><span class="jugador-ico jugador-ico--mvp">10</span>';
    raiz.appendChild(campo);
    const [jugador, mvp] = Array.from(campo.children);
    const adorno = getComputedStyle(jugador, '::before');
    expect(adorno.borderTopStyle).toBe('double');
    expect(adorno.pointerEvents).toBe('none');
    expect(parseFloat(adorno.top)).toBeLessThan(0);
    expect(getComputedStyle(jugador, '::after').content).toBe('none');
    expect(getComputedStyle(mvp, '::before').content).toBe('none');
  });

  it('incluye los iconos de interfaz en los estilos locales', () => {
    const icono = document.createElement('i');
    raiz.appendChild(icono);
    for (const nombre of ['futbol', 'user', 'users', 'sliders', 'shirt', 'trophy', 'scale-balanced',
      'circle-info', 'circle-check', 'arrow-left', 'shield-halved', 'spinner']) {
      icono.className = 'fa-solid fa-' + nombre;
      const estilo = getComputedStyle(icono, '::before');
      expect(estilo.maskImage || estilo.getPropertyValue('-webkit-mask-image'))
        .withContext(nombre).toContain('data:image/svg+xml');
    }
  });
});
