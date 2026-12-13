import {pass, fail, openApp, openFirst, newNotebook, tool} from './lib.mjs';
const area = 'Motion: camera glides and object entry (8.6)';
// The zoom label on every frame for a little over the glide's length.
const frames = (page, ms = 420) => page.evaluate(ms => new Promise(done => {
  const out = [], t0 = performance.now();
  (function sample() { out.push(document.getElementById('resetCanvas').textContent.trim()); if (performance.now() - t0 < ms) requestAnimationFrame(sample); else done(out); })();
}), ms);
const press = (page, id) => page.evaluate(id => document.getElementById(id).click(), id);
// The label is drawn with the next frame, so read it after one.
const label = page => page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done(document.getElementById('resetCanvas').textContent.trim())))));
// Counts animations started on notebook objects, by direction.
const watchObjects = page => page.addInitScript(() => {
  window.__objectMotion = {in: 0, out: 0};
  const animate = Element.prototype.animate;
  Element.prototype.animate = function (keys, options) {
    if (this.classList?.contains('note-object') && Array.isArray(keys)) window.__objectMotion[keys[0].opacity === 0 ? 'in' : 'out']++;
    return animate.call(this, keys, options);
  };
});

export default [
{id:'MG1', area, name:'Canvas zoom buttons glide, compound quick presses, and reset glides home; reduced motion jumps', run:async(page,{base})=>{
  await openApp(page,base); await newNotebook(page,'Glide camera',{layout:'canvas'});
  await page.locator('#dismissPageIntro').click().catch(()=>{}); await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  const zoomIn = frames(page); await press(page,'zoomCanvasIn'); const seen = [...new Set(await zoomIn)];
  await press(page,'zoomCanvasIn'); await press(page,'zoomCanvasIn'); await page.waitForTimeout(500); const compound = await label(page);
  const reset = frames(page); await press(page,'resetCanvas'); const home = [...new Set(await reset)];
  await page.emulateMedia({reducedMotion:'reduce'}); await press(page,'zoomCanvasIn'); const instant = await label(page);
  const zooms = list => list.map(parseFloat), rising = zooms(seen).every((z, i, all) => !i || z >= all[i - 1]), falling = zooms(home).every((z, i, all) => !i || z <= all[i - 1]);
  const ok = rising && falling && seen.length >= 4 && seen.at(-1) === '125%' && compound === '195%' && home.length >= 4 && home.at(-1) === '100%' && instant === '125%';
  return ok ? pass(`zoom ${seen.join(' ')}; three presses ${compound}; reset ${home.length} steps; reduced motion immediate`) : fail(JSON.stringify({seen, compound, home, instant}));
}},
{id:'MG2', area, name:'Paged zoom buttons glide and settle into a real layout; reduced motion jumps', run:async(page,{base})=>{
  await openApp(page,base); await openFirst(page);
  const width = () => page.evaluate(() => document.getElementById('pageSheet').getBoundingClientRect().width);
  const before = await width();
  const zoomIn = frames(page, 380); await press(page,'zoomCanvasIn'); const seen = [...new Set(await zoomIn)];
  await page.waitForTimeout(600);
  const settled = await page.evaluate(() => ({label: document.getElementById('resetCanvas').textContent.trim(), transform: document.getElementById('pageSheet').style.transform}));
  const after = await width();
  await page.emulateMedia({reducedMotion:'reduce'}); await press(page,'zoomCanvasOut'); const instant = await label(page);
  const ok = seen.length >= 3 && settled.label === '125%' && !settled.transform && Math.abs(after / before - 1.25) < .03 && instant === '100%';
  return ok ? pass(`zoom ${seen.join(' ')}; page ${Math.round(before)}→${Math.round(after)}px with no preview transform left`) : fail(JSON.stringify({seen, settled, before, after, instant}));
}},
{id:'MG3', area, name:'An inserted object fades in, undo fades it out, and opening a notebook shows objects at once', run:async(page,{base})=>{
  await watchObjects(page); await openApp(page,base); await openFirst(page);
  const opened = await page.evaluate(() => ({...window.__objectMotion}));
  await tool(page,'text'); const box = await page.locator('#pageSheet').boundingBox();
  await page.mouse.click(box.x + box.width * .4, box.y + 260); await page.waitForTimeout(300);
  await page.keyboard.type('glide'); await page.keyboard.press('Escape'); await page.waitForTimeout(400);
  const inserted = await page.evaluate(() => ({...window.__objectMotion, count: document.querySelectorAll('.note-object[data-object-id]').length}));
  await page.keyboard.press('Control+z'); await page.waitForTimeout(400);
  const undone = await page.evaluate(() => ({...window.__objectMotion, count: document.querySelectorAll('.note-object[data-object-id]').length, leftovers: document.querySelectorAll('.note-object:not([data-object-id])').length}));
  const ok = opened.in === 0 && opened.out === 0 && inserted.in >= 1 && undone.out >= 1 && undone.count === inserted.count - 1 && undone.leftovers === 0;
  return ok ? pass(`open: none; insert: ${inserted.in} in; undo: ${undone.out} out, removed after fading`) : fail(JSON.stringify({opened, inserted, undone}));
}},
{id:'MG4', area, matrix:'once', name:'Switching Guide tabs settles the new section in; reduced motion shows it at once', run:async(page,{base})=>{
  await openApp(page,base); await page.locator('#galleryGuide').click(); await page.waitForSelector('#guideDialog[open]');
  const animations = () => page.evaluate(() => new Promise(done => {
    const tabs = [...document.querySelectorAll('#guideDialog [role=tab]')], next = tabs.find(tab => tab.getAttribute('aria-selected') !== 'true');
    next.click(); requestAnimationFrame(() => done(document.getElementById(next.dataset.guide).getAnimations().length));
  }));
  const moving = await animations(); await page.emulateMedia({reducedMotion:'reduce'}); const calm = await animations();
  return moving >= 1 && calm === 0 ? pass('new tab section animates; reduced motion does not') : fail(JSON.stringify({moving, calm}));
}},
];
