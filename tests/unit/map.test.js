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
  it('сохраняет географическое расположение и не зависит от порядка features',()=>{
    const map=prepareMap(data);
    const center=name=>map.find(region=>region.name===name).center;
    expect(center('Владимирская область')[0]).toBeLessThan(center('Нижегородская область')[0]);
    expect(center('Нижегородская область')[0]).toBeLessThan(center('Республика Татарстан')[0]);
    expect(center('Республика Татарстан')[0]).toBeLessThan(center('Пермский край')[0]);
    expect(center('Кировская область')[1]).toBeLessThan(center('Республика Татарстан')[1]);
    expect(center('Республика Мордовия')[1]).toBeGreaterThan(center('Нижегородская область')[1]);
    expect(prepareMap({...data,features:[...data.features].reverse()})).toEqual(map);
  });
  it('сокращает подписи республик, сохраняя канонические имена и разные мотивы',()=>{
    const map=prepareMap(data);
    const republics=[['Республика Мордовия','Мордовия'],['Чувашская Республика','Чувашия'],['Республика Марий Эл','Марий Эл'],['Удмуртская Республика','Удмуртия']];
    const motifs=[];
    for(const [name,label] of republics){
      const region=map.find(region=>region.name===name);
      expect(region.label.join(' ')).toBe(label);
      motifs.push(region.motif);
    }
    expect(new Set(motifs).size).toBe(4);
  });
  it('не принимает отсутствующие и дублирующиеся территории',()=>{
    expect(()=>prepareMap(null)).toThrow();
    expect(()=>prepareMap({...data,features:[...data.features.slice(0,8),data.features[0]]})).toThrow();
  });
});
