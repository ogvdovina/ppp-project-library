import {test,expect} from '@playwright/test';
import {readFileSync,mkdirSync} from 'node:fs';

const geometry=JSON.parse(readFileSync(new URL('../../public/maps/reference-geometry.json',import.meta.url),'utf8'));

// Entirely synthetic objects; no internal records or photographs in fixtures.
const photo='data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="640" height="320"><rect width="640" height="320" fill="#d5e8d0"/></svg>');
const regionNames=['Нижегородская область','Республика Татарстан','Пермский край','Владимирская область','Кировская область','Чувашская Республика','Удмуртская Республика','Республика Мордовия','Республика Марий Эл'];
const projects=[
  {id:'test-nn',name:'Тестовый объект А',region:regionNames[0],phase:'Эксплуатационная',industry:'Образование'},
  {id:'test-tatar-invest',name:'Тестовый объект Б',region:regionNames[1],phase:'Инвестиционная',industry:'Образование'},
  {id:'test-tatar-school',name:'Тестовый объект В',region:regionNames[1],phase:'Эксплуатационная',industry:'Образование'},
  {id:'test-tatar-health',name:'Тестовый объект Г',region:regionNames[1],phase:'Эксплуатационная',industry:'Здравоохранение'},
  {id:'test-perm',name:'Тестовый объект Д',region:regionNames[2],phase:'Инвестиционная',industry:'Образование'}
].map(p=>({...p,capacity:500,investor:'Тестовый инвестор',investment:'Уточняется',commissioning:'Уточняется',photo}));
const cards=page=>page.locator('article.project-card');
const territory=(page,name)=>page.getByRole('button',{name,exact:true});
const feedback=(page,name)=>territory(page,name).locator('xpath=following-sibling::*[1]');
const screenshotDir='reports/010-banner-feedback/01/screenshots';
const screenshot=async(page,name)=>{
  mkdirSync(screenshotDir,{recursive:true});
  await page.evaluate(()=>window.scrollTo(0,0));
  await page.screenshot({path:`${screenshotDir}/${name}.png`,animations:'disabled'});
};
const settleFeedback=async layer=>layer.evaluate(node=>Promise.allSettled(node.getAnimations().map(animation=>animation.finished)));
const loadPhotos=async page=>{
  for(const image of await cards(page).locator('img').all()){
    await image.scrollIntoViewIfNeeded();
    await expect.poll(()=>image.evaluate(img=>img.complete&&img.naturalWidth>0)).toBe(true);
  }
  await page.evaluate(()=>window.scrollTo(0,0));
};
const assertNames=async(page,names)=>expect(cards(page).locator('h2')).toHaveText(names);
const noOverflow=async page=>expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
const clickPoint=async(page,point)=>{
  const svg=page.locator('.region-map');
  await svg.scrollIntoViewIfNeeded();
  const position=await svg.evaluate((node,[x,y])=>{
    const screen=new DOMPoint(x,y).matrixTransform(node.getScreenCTM());
    return {x:screen.x,y:screen.y};
  },point);
  await page.mouse.click(position.x,position.y);
};
const clickRegion=(page,name)=>clickPoint(page,geometry.regions.find(region=>region.name===name).center);

test.beforeEach(async({page})=>{
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  page.__designErrors=errors;
  await page.route('**/local-data/projects.json',route=>route.fulfill({json:{asOf:'01.01.2000',projects}}));
});
test.afterEach(async({page})=>expect(page.__designErrors).toEqual([]));

test('Карта и список синхронизированы; сочетания фильтров и оба сброса',async({page})=>{
  await page.goto('/');
  await expect(cards(page)).toHaveCount(5);
  await page.getByLabel('Отрасль',{exact:true}).selectOption('Образование');
  await page.getByLabel('Фаза реализации',{exact:true}).selectOption('Инвестиционная');
  await clickRegion(page,regionNames[1]);
  await expect(page.getByLabel('Регион',{exact:true})).toHaveValue(regionNames[1]);
  await expect(territory(page,regionNames[1])).toHaveAttribute('aria-pressed','true');
  await assertNames(page,['Тестовый объект Б']);
  await clickRegion(page,regionNames[2]);
  await expect(page.getByLabel('Отрасль',{exact:true})).toHaveValue('Образование');
  await expect(page.getByLabel('Фаза реализации',{exact:true})).toHaveValue('Инвестиционная');
  await expect(territory(page,regionNames[1])).toHaveAttribute('aria-pressed','false');
  await assertNames(page,['Тестовый объект Д']);
  await clickRegion(page,regionNames[2]);
  await expect(page.getByLabel('Регион',{exact:true})).toHaveValue('');
  await expect(page.locator('.map-region[aria-pressed="true"]')).toHaveCount(0);
  await assertNames(page,['Тестовый объект Б','Тестовый объект Д']);
  await page.getByLabel('Регион',{exact:true}).selectOption(regionNames[0]);
  await expect(territory(page,regionNames[0])).toHaveAttribute('aria-pressed','true');
  await expect(cards(page)).toHaveCount(0);
  await expect(page.getByRole('heading',{name:'Проекты не найдены',exact:true})).toBeVisible();
  await page.locator('.empty').getByRole('button',{name:'Сбросить фильтры',exact:true}).click();
  await expect(cards(page)).toHaveCount(5);
  await expect(page.locator('.map-region[aria-pressed="true"]')).toHaveCount(0);
  for(const name of ['Регион','Отрасль','Фаза реализации'])await expect(page.getByLabel(name,{exact:true})).toHaveValue('');
  await page.getByLabel('Отрасль',{exact:true}).selectOption('Здравоохранение');
  await expect(cards(page)).toHaveCount(1);
  await page.locator('.catalog-toolbar').getByRole('button',{name:'Сбросить фильтры',exact:true}).click();
  await expect(cards(page)).toHaveCount(5);
  await expect(page.getByLabel('Регион',{exact:true})).toBeFocused();
});

test('Enter и Space выбирают и снимают регион, сохраняя фокус',async({page})=>{
  await page.goto('/');
  await expect(cards(page)).toHaveCount(5);
  await page.keyboard.press('Tab');
  await expect(page.locator('header .brand')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(territory(page,regionNames[0])).toBeFocused();
  await expect(feedback(page,regionNames[0])).toHaveCSS('opacity','1');
  await expect(feedback(page,regionNames[0])).not.toHaveCSS('filter','none');
  await page.keyboard.press('Enter');
  await expect(territory(page,regionNames[0])).toBeFocused();
  await expect(territory(page,regionNames[0])).toHaveAttribute('aria-pressed','true');
  await assertNames(page,['Тестовый объект А']);
  await page.keyboard.press('Space');
  await expect(territory(page,regionNames[0])).toHaveAttribute('aria-pressed','false');
  await expect(territory(page,regionNames[0])).toBeFocused();
  await expect(cards(page)).toHaveCount(5);
});

for(const asset of ['reference-geometry.json','approved-reference.png']){
test(`Недоступный ${asset} не мешает фильтрации каталога`,async({page})=>{
  await page.route(`**/maps/${asset}`,route=>route.fulfill({status:404,body:''}));
  await page.goto('/');
  await expect(page.getByText('Карта временно недоступна. Выберите регион в фильтре.',{exact:true})).toBeVisible();
  await page.getByLabel('Регион',{exact:true}).selectOption(regionNames[1]);
  await assertNames(page,['Тестовый объект Б','Тестовый объект В','Тестовый объект Г']);
  await page.locator('.catalog-toolbar').getByRole('button',{name:'Сбросить фильтры',exact:true}).click();
  await expect(cards(page)).toHaveCount(5);
});
}

test('Каждый контур выбирается внутренней точкой рисунка, фон не выбирает регион',async({page})=>{
  await page.setViewportSize({width:1536,height:1024});
  await page.goto('/');
  await expect(cards(page)).toHaveCount(5);
  for(const name of regionNames){
    await clickRegion(page,name);
    await expect(page.getByLabel('Регион',{exact:true})).toHaveValue(name);
    await expect(territory(page,name)).toHaveAttribute('aria-pressed','true');
    await expect(page.locator('.map-region[aria-pressed="true"]')).toHaveCount(1);
    await expect(cards(page)).toHaveCount(projects.filter(project=>project.region===name).length);
  }
  await clickPoint(page,[750,200]);
  await expect(page.getByLabel('Регион',{exact:true})).toHaveValue(regionNames[8]);
  await page.locator('.catalog-toolbar .reset').click();
  await clickPoint(page,[750,200]);
  await expect(page.getByLabel('Регион',{exact:true})).toHaveValue('');
  await expect(page.locator('.map-region[aria-pressed="true"]')).toHaveCount(0);
  await expect(cards(page)).toHaveCount(5);
});

for(const viewport of [{width:1536,height:1024},{width:390,height:844}]){
  test(`Д4.12: компоновка и девять доступных регионов на экране ${viewport.width}`,async({page})=>{
    await page.setViewportSize(viewport);
    await page.goto('/');
    await expect(cards(page)).toHaveCount(5);
    await expect(page.getByRole('heading',{level:1})).toHaveText('Инфраструктура ГЧП в партнёрстве со Сбером');
    await expect(page.getByText(/Развиваем регионы|Создаём возможности|Вклад Сбера в качественные/)).toHaveCount(0);
    await expect(page.locator('.intro .map-region')).toHaveCount(9);
    for(let i=0;i<9;i++){
      await expect(territory(page,regionNames[i])).toBeVisible();
      await expect(territory(page,regionNames[i])).toHaveAttribute('aria-label',regionNames[i]);
    }
    const image=page.locator('.reference-map-image');
    await expect(image).toBeVisible();
    await expect(image).toHaveAttribute('href',/maps\/approved-reference\.png$/);
    await expect(image).toHaveAttribute('clip-path','url(#reference-map-clip)');
    await noOverflow(page);
    const boxes=await Promise.all([0,1,2].map(i=>cards(page).nth(i).boundingBox()));
    const selects=await Promise.all(['Регион','Отрасль','Фаза реализации'].map(name=>page.getByLabel(name,{exact:true}).boundingBox()));
    if(viewport.width===1536){
      const near=(actual,expected,tolerance=6)=>expect(Math.abs(actual-expected)).toBeLessThanOrEqual(tolerance);
      const intro=await page.locator('.intro').boundingBox();
      const map=await page.locator('.region-map').boundingBox();
      const heading=await page.locator('.intro h1').boundingBox();
      const filters=await page.locator('.filters').boundingBox();
      near(intro.x,18);near(intro.y,77);near(intro.width,1500);near(intro.height,430);
      near(map.x,705);near(map.y,78);near(map.width,710);near(map.height,402);
      near(heading.x,70);near(heading.y,224.5,12);
      await expect(page.locator('.intro h1 > span')).toHaveCount(2);
      near(filters.y,532);near(filters.height,92);near(boxes[0].y,649,12);
      expect(Math.max(...boxes.map(b=>b.y))-Math.min(...boxes.map(b=>b.y))).toBeLessThan(2);
      expect(boxes[0].x+boxes[0].width).toBeLessThan(boxes[1].x);
      expect(Math.max(...selects.map(b=>b.y))-Math.min(...selects.map(b=>b.y))).toBeLessThan(2);
    }else{
      expect(boxes[1].y).toBeGreaterThanOrEqual(boxes[0].y+boxes[0].height);
      expect(selects[1].y).toBeGreaterThan(selects[0].y);
      await clickRegion(page,regionNames[1]);
      await expect(page.getByLabel('Регион',{exact:true})).toHaveValue(regionNames[1]);
      await expect(cards(page)).toHaveCount(3);
      await noOverflow(page);
    }
    const grid=page.locator('.project-grid');
    const scrolling=await grid.evaluate(node=>({overflow:getComputedStyle(node).overflowY,maxHeight:getComputedStyle(node).maxHeight}));
    expect(scrolling.overflow).not.toBe('auto');
    expect(scrolling.maxHeight).toBe('none');
  });
}

for(const viewport of [
  {width:1536,height:1024,mapWidth:710},
  {width:1800,height:1100,mapWidth:834.95},
  {width:1100,height:900,mapWidth:574.56},
  {width:800,height:900,mapWidth:427.84},
  {width:390,height:844,mapWidth:334}
]){
  test(`B1: SVG и все hitpath внутри баннера с запасом на ${viewport.width}`,async({page})=>{
    await page.setViewportSize({width:viewport.width,height:viewport.height});
    await page.goto('/');
    await expect(cards(page)).toHaveCount(5);
    await expect(page.locator('.region-hit')).toHaveCount(9);
    await loadPhotos(page);
    const intro=await page.locator('.intro').boundingBox();
    const map=await page.locator('.region-map').boundingBox();
    const heading=await page.locator('.intro h1').boundingBox();
    // Keep the prior drawing scale; shrinking the map must not hide clipping.
    expect(Math.abs(map.width-viewport.mapWidth)).toBeLessThan(2);
    for(const box of [map,heading,...await page.locator('.region-hit').evaluateAll(nodes=>nodes.map(node=>{
      const {x,y,width,height}=node.getBoundingClientRect();return {x,y,width,height};
    }))]){
      expect(box.x).toBeGreaterThanOrEqual(intro.x-0.5);
      expect(box.y).toBeGreaterThanOrEqual(intro.y-0.5);
      expect(box.x+box.width).toBeLessThanOrEqual(intro.x+intro.width+0.5);
      expect(intro.y+intro.height-box.y-box.height).toBeGreaterThanOrEqual(12);
    }
    // The full-size feedback PNG must not expand the accessible region bbox.
    for(const name of regionNames){
      const button=await territory(page,name).boundingBox();
      const hit=await territory(page,name).locator('.region-hit').boundingBox();
      for(const key of ['x','y','width','height'])expect(Math.abs(button[key]-hit[key])).toBeLessThan(0.5);
    }
    const filters=await page.locator('.filters').boundingBox();
    expect(filters.y-(intro.y+intro.height)).toBeCloseTo(viewport.width===390?18:25,0);
    await noOverflow(page);
    await screenshot(page,`banner-${viewport.width}`);
  });
}

for(const viewport of [{width:1536,height:1024},{width:390,height:844}]){
  test(`B2: подсветка рисунка, hover двух регионов, выбор и клавиатурный фокус ${viewport.width}`,async({page})=>{
    await page.setViewportSize(viewport);
    await page.goto('/');
    await expect(cards(page)).toHaveCount(5);
    await expect(page.locator('.region-highlight')).toHaveCount(9);
    await loadPhotos(page);
    await page.mouse.move(0,0);
    const base=page.locator('.reference-map-image');
    await expect(base).toHaveCSS('opacity','1');
    await expect(base).toHaveCSS('filter','none');
    for(const name of regionNames){
      const layer=feedback(page,name);
      await expect(layer).toHaveCSS('opacity','0');
      await expect(layer).toHaveCSS('pointer-events','none');
      await expect(territory(page,name).locator('.region-hit')).toHaveCSS('stroke','none');
      const mask=await layer.evaluate(node=>{
        const clip=node.ownerDocument.querySelector(node.getAttribute('clip-path').slice(4,-1));
        return {tag:node.tagName,href:node.getAttribute('href'),path:clip.querySelector('path').getAttribute('d')};
      });
      expect(mask.tag).toBe('image');
      expect(mask.href).toBe(await base.getAttribute('href'));
      expect(mask.path).toBe(geometry.regions.find(region=>region.name===name).path);
      await expect(territory(page,name).locator('.region-hit')).toHaveAttribute('d',mask.path);
      for(const attr of ['x','y','width','height'])await expect(layer).toHaveAttribute(attr,await base.getAttribute(attr));
    }
    await expect(page.locator('path.region-highlight')).toHaveCount(0);
    await screenshot(page,`feedback-normal-${viewport.width}`);
    const hoverFilters=[];
    for(const name of [regionNames[7],regionNames[5]]){
      const point=await page.locator('.region-map').evaluate((node,[x,y])=>{
        const point=new DOMPoint(x,y).matrixTransform(node.getScreenCTM());return {x:point.x,y:point.y};
      },geometry.regions.find(region=>region.name===name).center);
      await page.mouse.move(point.x,point.y);
      await expect.poll(()=>territory(page,name).evaluate(node=>node.matches(':hover'))).toBe(true);
      await expect(feedback(page,name)).toHaveCSS('opacity','1');
      await expect(feedback(page,name)).not.toHaveCSS('filter','none');
      hoverFilters.push(await feedback(page,name).evaluate(node=>getComputedStyle(node).filter));
      for(const other of regionNames.filter(other=>other!==name))await expect(feedback(page,other)).toHaveCSS('opacity','0');
      await screenshot(page,`feedback-hover-${name===regionNames[7]?'mordovia':'chuvashia'}-${viewport.width}`);
    }
    await clickRegion(page,regionNames[7]);
    await page.mouse.move(0,0);
    await page.getByLabel('Регион',{exact:true}).focus();
    await expect(territory(page,regionNames[7])).toHaveAttribute('aria-pressed','true');
    await expect(feedback(page,regionNames[7])).toHaveCSS('opacity','1');
    await settleFeedback(feedback(page,regionNames[7]));
    await expect(feedback(page,regionNames[7])).not.toHaveCSS('filter','none');
    await expect.poll(()=>feedback(page,regionNames[7]).evaluate(node=>getComputedStyle(node).filter)).not.toBe(hoverFilters[0]);
    for(const other of regionNames.filter(other=>other!==regionNames[7]))await expect(feedback(page,other)).toHaveCSS('opacity','0');
    await screenshot(page,`feedback-selected-${viewport.width}`);
    await page.locator('.catalog-toolbar .reset').click();
    // Start from the header and reach Chuvashia with real keyboard navigation.
    await page.locator('header .brand').focus();
    for(let i=0;i<=5;i++)await page.keyboard.press('Tab');
    await expect(territory(page,regionNames[5])).toBeFocused();
    expect(await territory(page,regionNames[5]).evaluate(node=>node.matches(':focus-visible'))).toBe(true);
    await expect(feedback(page,regionNames[5])).toHaveCSS('opacity','1');
    await settleFeedback(feedback(page,regionNames[5]));
    await expect(feedback(page,regionNames[5])).not.toHaveCSS('filter','none');
    await expect.poll(()=>feedback(page,regionNames[5]).evaluate(node=>getComputedStyle(node).filter)).not.toBe(hoverFilters[1]);
    for(const other of regionNames.filter(other=>other!==regionNames[5]))await expect(feedback(page,other)).toHaveCSS('opacity','0');
    await screenshot(page,`feedback-focus-${viewport.width}`);
  });
}
