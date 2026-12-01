import {describe,it,expect} from 'vitest';
import {readFileSync} from 'node:fs';
import {prepareMap,renderMap} from '../../src/map.js';
import {REGIONS} from '../../src/catalog.js';
const data=JSON.parse(readFileSync(new URL('../../public/maps/regions.geojson',import.meta.url),'utf8'));
describe('Географическая карта',()=>{
  it('содержит все девять регионов с настоящими координатами и конечными SVG-путями',()=>{
    expect(new Set(data.features.map(f=>f.properties.name))).toEqual(new Set(REGIONS));
    const map=prepareMap(data);
    expect(map).toHaveLength(9);
    for(const region of map){
      expect(region.path).toMatch(/^M/);
      expect(region.path).not.toMatch(/NaN|Infinity|undefined/);
      expect(region.center.every(v=>Number.isFinite(v)&&v>0&&v<900)).toBe(true);
    }
  });
  it('отмечает только выбранный регион и предоставляет управление клавиатурой',()=>{
    const html=renderMap(prepareMap(data),REGIONS[0],[]);
    expect(html.match(/aria-pressed="true"/g)).toHaveLength(1);
    expect(html.match(/tabindex="0"/g)).toHaveLength(9);
  });
  it('отклоняет неполный набор геоданных',()=>{
    expect(()=>prepareMap({...data,features:data.features.slice(1)})).toThrow();
  });
});
