import { REGIONS } from './catalog.js';

// Paths are traced from pixels of the approved illustration, not projected
// geographic coordinates. See scripts/extract-reference-map.py for provenance.
export function prepareMap(data) {
  if (!Array.isArray(data?.regions) || data.regions.length !== 9 ||
      !REGIONS.every(name => data.regions.some(region => region.name === name && region.path))) {
    throw new Error('Incomplete reference map');
  }
  return REGIONS.map(name => data.regions.find(region => region.name === name));
}

export const referenceImage = `${import.meta.env.BASE_URL}maps/approved-reference.png`;

export function renderMap(regions, selected, projects) {
  return `<section class="map-panel" aria-label="Карта регионов"><h2 class="map-heading">Выберите регион на карте</h2><svg viewBox="705 78 710 402" aria-label="Девять регионов на утверждённой иллюстрации" class="region-map"><defs><clipPath id="reference-map-clip">${regions.map(region => `<path d="${region.path}"/>`).join('')}</clipPath>${regions.map((region, index) => `<clipPath id="reference-region-${index}"><path d="${region.path}"/></clipPath>`).join('')}</defs><image class="reference-map-image" href="${referenceImage}" x="0" y="0" width="1536" height="1024" clip-path="url(#reference-map-clip)" aria-hidden="true"/>${regions.map((region, index) => `<g class="map-region ${selected === region.name ? 'active' : ''}" data-region="${region.name}" role="button" tabindex="0" aria-label="${region.name}" aria-pressed="${selected === region.name}"><title>${region.name}: ${projects.filter(project => project.region === region.name).length} объектов в подборке</title><path class="region-hit" d="${region.path}"/></g><image class="region-highlight" href="${referenceImage}" x="0" y="0" width="1536" height="1024" clip-path="url(#reference-region-${index})" aria-hidden="true"/>`).join('')}</svg></section>`;
}
