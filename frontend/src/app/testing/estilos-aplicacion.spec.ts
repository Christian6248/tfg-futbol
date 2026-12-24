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
    expect(estilo('.ranking-lista-bloque').backgroundImage).toContain('linear-gradient');
    expect(estilo('.panel-filtros').backgroundImage).toContain('linear-gradient');
    expect(estilo('.panel-rendimiento').backgroundImage).toContain('linear-gradient');
    expect(estilo('.feed-card').backgroundImage).toContain('rgb(24, 36, 48)');
  });

  it('integra el fondo y los controles de Rankings en el tema oscuro', () => {
    document.documentElement.setAttribute('data-app-theme', 'dark');
    const estilo = (selector: string) => getComputedStyle(raiz.querySelector(selector)!);
    expect(estilo('.ranking-container').backgroundColor).toBe('rgba(0, 0, 0, 0)');
    expect(estilo('.ranking-container').backgroundImage).toBe('none');
    expect(estilo('.ranking-item-fila').backgroundImage).toBe('none');
    for (const selector of ['.panel-filtros-once', '.dropdown-trigger', '.custom-select-trigger', '.tab-btn.active']) {
      expect(estilo(selector).backgroundImage).toContain('linear-gradient');
    }
  });

  it('mantiene el navbar definido y sin desenfoque en ambos temas', () => {
    const nav = raiz.querySelector('.app-nav')!;
    const activo = raiz.querySelector('.nav-item')!;
    const workspace = raiz.querySelector('.app-workspace')!;
    for (const tema of ['light', 'dark']) {
      document.documentElement.setAttribute('data-app-theme', tema);
      expect(getComputedStyle(nav).backgroundColor).toBe(
        tema === 'dark' ? 'rgba(25, 35, 46, 0.85)' : 'rgba(228, 237, 246, 0.85)');
      expect(getComputedStyle(nav).backdropFilter).toBe('none');
      expect(getComputedStyle(nav).backgroundImage).toBe('none');
      expect(getComputedStyle(nav).boxShadow).toBe('none');
      expect(getComputedStyle(activo).backgroundColor).toBe('rgba(0, 0, 0, 0)');
      expect(getComputedStyle(activo).color).toBe(tema === 'dark' ? 'rgb(145, 198, 255)' : 'rgb(40, 106, 171)');
      expect(getComputedStyle(workspace, '::before').left).toBe('0px');
    }
  });
});
