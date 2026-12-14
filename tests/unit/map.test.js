import {describe,it,expect} from 'vitest';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {prepareMap,renderMap} from '../../src/map.js';
import {REGIONS} from '../../src/catalog.js';

const read=path=>readFileSync(new URL(path,import.meta.url));
const data=JSON.parse(read('../../public/maps/reference-geometry.json'));
const approvedHash='562585edea336b7ff87af9a36bb2720941b40ebedfd0de1ab4b674c5f75db158';

describe('Карта утверждённого Д4.12',()=>{
  it('сохраняет неизменными оригинал референса, публичную копию и геометрию',()=>{
    for(const path of ['../../design/d4-12/site-mockup.png','../../public/maps/approved-reference.png']){
      expect(createHash('sha256').update(read(path)).digest('hex')).toBe(approvedHash);
    }
    expect(createHash('sha256').update(read('../../public/maps/reference-geometry.json')).digest('hex'))
      .toBe('f516bc3c0ad0d8236cd8535733f13643a4d807bc385c6b06e8ea96796b2e6018');
  });
  it('имеет девять канонических территорий и конечные контуры вместо прямоугольников',()=>{
    const map=prepareMap(data);
    expect(map.map(region=>region.name)).toEqual(REGIONS);
    expect(map).toHaveLength(9);
    for(const region of map){
      expect(region.path).toMatch(/^M[\d, .L-]+Z$/);
      const coordinates=region.path.match(/-?\d+(?:\.\d+)?/g).map(Number);
      expect(coordinates.every(Number.isFinite)).toBe(true);
      expect(coordinates.length%2).toBe(0);
      // A bbox has only two distinct x and y values; preserve the outline.
      expect(new Set(coordinates.filter((_,i)=>i%2===0)).size).toBeGreaterThan(2);
      expect(new Set(coordinates.filter((_,i)=>i%2===1)).size).toBeGreaterThan(2);
      expect(region.center).toHaveLength(2);
      expect(region.center.every(Number.isFinite)).toBe(true);
      expect(region.center[0]).toBeGreaterThan(705);
      expect(region.center[0]).toBeLessThan(1415);
      expect(region.center[1]).toBeGreaterThan(78);
      expect(region.center[1]).toBeLessThan(480);
    }
    const center=name=>map.find(region=>region.name===name).center;
    expect(center('Владимирская область')[0]).toBeLessThan(center('Нижегородская область')[0]);
    expect(center('Нижегородская область')[0]).toBeLessThan(center('Республика Татарстан')[0]);
    expect(center('Республика Татарстан')[0]).toBeLessThan(center('Пермский край')[0]);
    expect(center('Кировская область')[1]).toBeLessThan(center('Республика Татарстан')[1]);
    expect(center('Республика Мордовия')[1]).toBeGreaterThan(center('Нижегородская область')[1]);
    expect(prepareMap({...data,regions:[...data.regions].reverse()})).toEqual(map);
  });
  it('показывает исходный рисунок через контуры, сохраняя имена, кнопки и выбор',()=>{
    const html=renderMap(prepareMap(data),REGIONS[0],[]);
    expect(html).toContain('maps/approved-reference.png');
    expect(html).toContain('clip-path="url(#reference-map-clip)"');
    expect(html.match(/aria-pressed="true"/g)).toHaveLength(1);
    expect(html.match(/aria-pressed="false"/g)).toHaveLength(8);
    expect(html.match(/role="button" tabindex="0"/g)).toHaveLength(9);
    for(const name of REGIONS)expect(html).toContain(`aria-label="${name}"`);
    expect(renderMap(prepareMap(data),'',[])).not.toContain('aria-pressed="true"');
  });
  it('отклоняет отсутствующий, неполный, дублирующийся набор и пустой контур',()=>{
    for(const invalid of [null,{}, {regions:[]}, {...data,regions:data.regions.slice(1)},
      {...data,regions:[...data.regions.slice(0,8),data.regions[0]]},
      {...data,regions:data.regions.map((region,i)=>i===0?{...region,path:''}:region)}]){
      expect(()=>prepareMap(invalid)).toThrow();
    }
  });
});
