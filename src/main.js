import './style.css';
import { prepareMap, renderMap, referenceImage } from './map.js';
import { REGIONS, PHASES, emptyFilters, filterProjects, commissioningLabel } from './catalog.js';

const app = document.querySelector('#app');
let projects = [], filters = emptyFilters(), asOf = '', regions = [];
const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[char]));
const iconPaths = {
  pin:'<path d="M20 10c0 6-8 13-8 13S4 16 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
  layers:'<path d="m12 3 10 5-10 5L2 8l10-5ZM2 12l10 5 10-5M2 16l10 5 10-5"/>',
  phase:'<path d="m4 18 5-11 6 6 5-8"/><circle cx="4" cy="18" r="2"/><circle cx="9" cy="7" r="2"/><circle cx="15" cy="13" r="2"/><circle cx="20" cy="5" r="2"/>',
  people:'<circle cx="10" cy="7" r="3"/><path d="M4 20v-3a6 6 0 0 1 12 0v3H4ZM17 4a3 3 0 0 1 0 6M18 13a5 5 0 0 1 4 5v2h-4"/>',
  arrow:'<path d="M4 12h16M14 6l6 6-6 6"/>',
  reset:'<path d="M3 9a9 9 0 1 1 1 9M3 3v6h6"/>',
  photo:'<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8" cy="9" r="2"/><path d="m3 17 6-5 4 3 4-4 4 4"/>'
};
const icon = name => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${iconPaths[name]}</svg>`;
const brandSymbol = () => '<svg class="brand-symbol" viewBox="0 0 48 48" aria-hidden="true"><defs><linearGradient id="brand-ring" x1="0" y1="1" x2="1" y2="0"><stop stop-color="#92d600"/><stop offset=".35" stop-color="#f1e900"/><stop offset=".6" stop-color="#0ac6b8"/><stop offset="1" stop-color="#159ae8"/></linearGradient></defs><path d="M40 11a21 21 0 1 0 4 18" fill="none" stroke="url(#brand-ring)" stroke-width="4.7" stroke-linecap="round"/><path d="m12 23 10 8L44 14" fill="none" stroke="#008b1b" stroke-width="5" stroke-linejoin="round"/></svg>';
const header = () => `<header class="site-header"><a class="brand" href="#/"><span class="sber">${brandSymbol()}СБЕР</span><span class="brand-title">Библиотека проектов ГЧП</span></a><span class="bank-name">${icon('pin')}Волго-Вятский банк</span></header>`;
const footer = () => '<footer class="site-footer">Библиотека проектов ГЧП<span>Волго-Вятский банк<a class="map-source" href="https://github.com/antibioticbook/russian-geo-data" target="_blank" rel="noopener">Геоданные: russian-geo-data / GADM</a></span></footer>';
const badge = (p, detail = false) => `<span class="badge ${p.phase === 'Инвестиционная' ? 'investment' : ''}">${esc(p.phase)}${detail ? ' фаза' : ''}</span>`;
const photo = (p, detail = false) => p.photo
  ? `<img class="project-photo ${detail ? 'detail-photo' : ''}" src="${esc(p.photo)}" alt="${esc(p.name)}" ${detail ? '' : 'loading="lazy"'}>`
  : `<div class="photo-placeholder ${detail ? 'detail-photo' : ''}">${icon('photo')}Фото пока нет</div>`;
const select = (label, key, values, all, symbol, visibleLabel = label) => `<label class="filter-control">${icon(symbol)}<span><span class="filter-label">${visibleLabel}</span><select id="filter-${key}" name="${key}" aria-label="${label}"><option value="">${all}</option>${values.map(value => `<option value="${esc(value)}" ${filters[key] === value ? 'selected' : ''}>${esc(value)}</option>`).join('')}</select></span></label>`;
const capacityText = p => Number.isInteger(p.capacity) && p.capacity > 0 ? `${p.capacity.toLocaleString('ru-RU')} ${{one:'место',few:'места',many:'мест',other:'мест'}[new Intl.PluralRules('ru-RU').select(p.capacity)]}` : '';
const card = p => `<article class="project-card"><a class="card-link" href="#/project/${encodeURIComponent(p.id)}">${photo(p)}<div class="card-content"><h2>${esc(p.name)}</h2>${capacityText(p) ? `<p class="card-capacity">${icon('people')}${esc(capacityText(p))}</p>` : ''}<div class="card-meta"><p class="region">${icon('pin')}${esc(p.region)}</p>${badge(p)}</div><span class="card-action" aria-label="Подробнее о проекте">${icon('arrow')}</span></div></a></article>`;

function renderCatalog() {
  const selected = filterProjects(projects, filters);
  app.innerHTML = `${header()}<main class="catalog-page">
    <section class="intro" aria-label="Проекты ГЧП на территории Волго-Вятского банка">
      <svg class="hero-backdrop" viewBox="0 0 1500 397" preserveAspectRatio="none" aria-hidden="true"><defs><radialGradient id="hero-glow" cx="100%" cy="0%" r="100%"><stop stop-color="#d9f7d0"/><stop offset=".58" stop-color="#f3f9f8"/><stop offset="1" stop-color="#f1f8f9"/></radialGradient><linearGradient id="hero-arc" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#d1f6b9"/><stop offset=".5" stop-color="#c4f4aa"/><stop offset="1" stop-color="#ddf8d5"/></linearGradient></defs><path d="M0 0H607C700 110 637 285 422 397H0Z" fill="url(#hero-glow)"/><path d="M607 0H630C723 135 642 302 532 397H422C637 285 700 110 607 0Z" fill="url(#hero-arc)"/></svg><div class="hero-copy"><h1 tabindex="-1"><span>Инфраструктура ГЧП</span> <span>в партнёрстве со Сбером</span></h1></div>
      ${regions.length ? renderMap(regions, filters.region, projects) : '<section class="map-panel" aria-label="Карта регионов"><p class="map-unavailable">Карта временно недоступна. Выберите регион в фильтре.</p></section>'}
    </section>
    <form id="catalog-filters" class="filters" aria-label="Фильтры проектов">
      ${select('Регион', 'region', REGIONS, 'Все регионы Волго-Вятского банка', 'pin')}
      ${select('Отрасль', 'industry', [...new Set(projects.map(p => p.industry))], 'Все отрасли', 'layers')}
      ${select('Фаза реализации', 'phase', PHASES, 'Все фазы', 'phase', 'Фаза')}
    </form>
    <div class="catalog-toolbar"><div class="toolbar-actions"><p role="status" aria-live="polite">Найдено проектов: <strong>${selected.length}</strong></p><button class="reset" type="reset" form="catalog-filters">${icon('reset')}Сбросить фильтры</button></div><p class="snapshot">Данные по состоянию на ${esc(asOf)}</p></div>
    <section class="project-results" aria-label="Каталог проектов"><h2 class="visually-hidden">Каталог проектов</h2>${selected.length
      ? `<div class="project-grid">${selected.map(card).join('')}</div>`
      : '<div class="empty"><h3>Проекты не найдены</h3><p>Попробуйте изменить условия отбора.</p><button id="empty-reset" class="primary">Сбросить фильтры</button></div>'}</section>
  </main>${footer()}`;

  document.querySelectorAll('[data-region]').forEach(node => {
    const choose = () => {
      const region = node.dataset.region;
      filters.region = filters.region === region ? '' : region;
      renderCatalog();
      document.querySelector(`[data-region="${region}"]`)?.focus({ preventScroll: true });
    };
    node.addEventListener('click', choose);
    node.addEventListener('keydown', event => {
      if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); choose(); }
    });
  });
  document.querySelector('.filters').addEventListener('change', event => {
    const key = event.target.name;
    if (!(key in filters)) return;
    filters[key] = event.target.value;
    renderCatalog();
    document.querySelector(`#filter-${key}`).focus({ preventScroll: true });
  });
  const reset = () => { filters = emptyFilters(); renderCatalog(); document.querySelector('#filter-region').focus({ preventScroll: true }); };
  document.querySelector('.filters').addEventListener('reset', event => { event.preventDefault(); reset(); });
  document.querySelector('#empty-reset')?.addEventListener('click', reset);
}

function renderProject(id) {
  const p = projects.find(p => p.id === id);
  if (!p) {
    app.innerHTML = `${header()}<main class="message-page"><a class="back" href="#/">← К каталогу</a><h1 tabindex="-1">Проект не найден</h1><p>Проверьте адрес или выберите проект в каталоге.</p></main>${footer()}`;
    return;
  }
  const fields = [...(capacityText(p) ? [['Количество мест', capacityText(p)]] : []), ['Регион', p.region], ['Отрасль', p.industry], ['Инвестор', p.investor], ['Фаза реализации', p.phase], [commissioningLabel(p), p.commissioning || 'Уточняется'], ['Объём инвестиций', p.investment || 'Уточняется']];
  app.innerHTML = `${header()}<main class="project-detail"><a class="back" href="#/">← К каталогу</a><p class="snapshot">Данные по состоянию на ${esc(asOf)}</p>${badge(p, true)}<h1 tabindex="-1">${esc(p.name)}</h1><div class="detail-layout">${photo(p, true)}<dl class="project-fields">${fields.map(([key, value]) => `<div><dt>${esc(key)}</dt><dd>${esc(value)}</dd></div>`).join('')}</dl></div></main>${footer()}`;
}

function route() {
  const hash = location.hash || '#/';
  if (hash === '#/' || hash === '#') renderCatalog();
  else {
    let id = '';
    try { if (hash.startsWith('#/project/')) id = decodeURIComponent(hash.slice(10)); } catch { /* Invalid encoded id is an unknown project. */ }
    renderProject(id);
  }
  window.scrollTo(0, 0);
}

async function start() {
  try {
    const response = await fetch(`${import.meta.env.BASE_URL}maps/reference-geometry.json`);
    if (!response.ok) throw new Error('Reference geometry unavailable');
    regions = prepareMap(await response.json());
    await new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = resolve;
      image.onerror = reject;
      image.src = referenceImage;
    });
  } catch { regions = []; }
  try {
    const response = await fetch(`${import.meta.env.BASE_URL}local-data/projects.json`);
    if (!response.ok) throw new Error('Local data unavailable');
    const data = await response.json();
    projects = data.projects;
    asOf = data.asOf;
    route();
    window.addEventListener('hashchange', () => { route(); document.querySelector('h1')?.focus(); });
  } catch {
    app.innerHTML = `${header()}<main class="message-page"><h1>Данные пока не подключены</h1><p>Для просмотра каталога добавьте локальный набор данных по инструкции в README.</p></main>${footer()}`;
  }
}
start();
