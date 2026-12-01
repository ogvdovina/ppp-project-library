import { REGIONS } from './catalog.js';

const centers = [[44.5,56.7],[51.3,55.4],[56.4,59.1],[40.6,55.9],[49.6,58.4],[47.1,55.5],[53,57.1],[44.5,54.3],[47.9,56.7]];
const lines = [['Нижегородская','область'],['Республика','Татарстан'],['Пермский край'],['Владимирская','область'],['Кировская','область'],['Чувашская','Республика'],['Удмуртская','Республика'],['Республика','Мордовия'],['Республика','Марий Эл']];
const project = ([lon,lat]) => [lon * Math.cos(56 * Math.PI / 180), -lat];
export function prepareMap(data) {
  if(data.features.length!==9 || !REGIONS.every(name=>data.features.some(f=>f.properties.name===name))) throw new Error('Incomplete region map');
  const rings=f=>f.geometry.type==='Polygon'?f.geometry.coordinates:f.geometry.coordinates.flat();
  const points=data.features.flatMap(f=>rings(f).flat()).map(project);
  const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);
  const minX=Math.min(...xs),minY=Math.min(...ys),width=Math.max(...xs)-minX,height=Math.max(...ys)-minY;
  const scale=Math.min(860/width,660/height);
  const xy=p=>{const [x,y]=project(p);return [20+(860-width*scale)/2+(x-minX)*scale,20+(660-height*scale)/2+(y-minY)*scale];};
  return REGIONS.map((name,i)=>({name, label:lines[i], center:xy(centers[i]), path:rings(data.features.find(f=>f.properties.name===name)).map(r=>r.map((p,j)=>`${j?'L':'M'}${xy(p).map(v=>v.toFixed(2)).join(',')}`).join('')+'Z').join('')}));
}
export function renderMap(regions,selected,projects){
  return `<section class="map-panel" aria-label="Карта регионов"><div class="map-heading"><span>Карта регионов</span><small>Выберите территорию на карте</small></div><svg viewBox="0 0 900 700" aria-label="Географические границы девяти регионов" class="region-map">${regions.map((r,i)=>`<g class="map-region ${selected===r.name?'active':''}" data-region="${r.name}" role="button" tabindex="0" aria-label="${r.name}" aria-pressed="${selected===r.name}"><title>${r.name}: ${projects.filter(p=>p.region===r.name).length} объектов в подборке</title><path d="${r.path}" fill="url(#land-${i%3})"/><text x="${r.center[0]}" y="${r.center[1]}">${r.label.map((l,j)=>`<tspan x="${r.center[0]}" dy="${j?17:0}">${l}</tspan>`).join('')}</text><circle cx="${r.center[0]}" cy="${r.center[1]-16}" r="5"/></g>`).join('')}<defs>${['#c4f4aa','#d9f7b8','#b4edaf'].map((c,i)=>`<linearGradient id="land-${i}" x2="0.7" y2="1"><stop stop-color="#e4fbd9"/><stop offset="1" stop-color="${c}"/></linearGradient>`).join('')}</defs></svg><p class="map-note">Границы регионов · север ↑<br><a href="https://github.com/antibioticbook/russian-geo-data" target="_blank" rel="noopener">Геоданные: russian-geo-data / GADM</a></p></section>`;
}
