import {pass,fail,openApp,openFirst,newNotebook,tool,stroke,circle,current} from './lib.mjs';
const area='Pen and colour input',context={hasTouch:true};
const penEvent=(cdp,type,x,y,buttons)=>cdp.send('Input.dispatchMouseEvent',{type,x,y,button:'left',buttons,clickCount:1,pointerType:'pen',force:buttons ? .5 : 0});
async function penLine(page,cdp,x,y){
  await penEvent(cdp,'mouseMoved',x,y,0);await penEvent(cdp,'mousePressed',x,y,1);
  for(let i=1;i<=8;i++){await penEvent(cdp,'mouseMoved',x+i*10,y+i*3,1);await page.waitForTimeout(12);}
  await penEvent(cdp,'mouseReleased',x+80,y+24,0);await page.waitForTimeout(180);
}
async function drag(page,cdp,kind,from,to){
  if(kind==='mouse'){
    await page.mouse.move(...from);await page.mouse.down();await page.mouse.move(from[0]-18,from[1]+10,{steps:3});
    await page.mouse.move(...to,{steps:12});return()=>page.mouse.up();
  }
  if(kind==='pen'){
    await penEvent(cdp,'mouseMoved',...from,0);await penEvent(cdp,'mousePressed',...from,1);
    for(let i=1;i<=12;i++){await penEvent(cdp,'mouseMoved',from[0]+(to[0]-from[0])*i/12,from[1]+(to[1]-from[1])*i/12,1);await page.waitForTimeout(16);}
    return()=>penEvent(cdp,'mouseReleased',...to,0);
  }
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:from[0],y:from[1],id:1}]});
  for(let i=1;i<=12;i++){
    await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:from[0]+(to[0]-from[0])*i/12,y:from[1]+(to[1]-from[1])*i/12,id:1}]});await page.waitForTimeout(16);
  }
  return()=>cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
}
export default [
{id:'PC1',area,context,name:'All five dock colours drag-fill with mouse, pen or touch and a tap still selects colour',run:async(page,{base,w})=>{
  await openApp(page,base);await newNotebook(page,'Five colours',{layout:'canvas'});await page.locator('#dismissPageIntro').click().catch(()=>{});
  await page.locator('#toolbarPosition').evaluate(e=>{e.value='right';e.dispatchEvent(new Event('change',{bubbles:true}));});
  await tool(page,'pen');await page.keyboard.press('Escape');
  const x=w*.25,y=340,centres=Array.from({length:5},(_,i)=>[x+i*70,y]);
  for(const [cx,cy] of centres)await stroke(page,circle(cx,cy,26));
  const original=(await current(page,n=>n.strokes.length===5)).strokes[0].color,cdp=await page.context().newCDPSession(page),results=[];
  for(let i=0;i<5;i++){
    if(await page.locator('#activeToolDock').isHidden())await tool(page,'pen');await page.waitForTimeout(450);
    const swatch=page.locator('#inkMenu .color-swatch:not([data-highlight-color])').nth(i),r=await swatch.boundingBox();
    const kind=['mouse','pen','touch','mouse','pen'][i],drop=await drag(page,cdp,kind,[r.x+r.width/2,r.y+r.height/2],centres[i]);
    const state=await page.evaluate(()=>({colour:document.querySelector('.colour-ghost')?.style.getPropertyValue('--drop-colour'),through:getComputedStyle(document.getElementById('activeToolDock')).pointerEvents==='none'}));
    await drop();
    const open=await page.evaluate(()=>!document.getElementById('activeToolDock').hidden&&!document.querySelector('.toast:not([hidden])')?.textContent?.includes('Colour dropped'));
    const note=await current(page,n=>n.objects.some(o=>o.shape==='region'&&o.fill===state.colour));
    results.push({kind,...state,open,filled:note.objects.some(o=>o.shape==='region'&&o.fill===state.colour)});
  }
  await penLine(page,cdp,x,440);let note=await current(page,n=>n.strokes.length>=6);
  const noClick=note.strokes.at(-1).color===original&&note.objects.filter(o=>o.shape==='region').length===5;
  if(await page.locator('#activeToolDock').isHidden())await tool(page,'pen');const blue=page.locator('#inkMenu .color-swatch:not([data-highlight-color])').nth(1),colour=await blue.getAttribute('data-color');await blue.click();await page.keyboard.press('Escape');
  await penLine(page,cdp,x,510);note=await current(page,n=>n.strokes.length>=7);
  const selected=note.strokes.at(-1).color===colour,clean=await page.evaluate(()=>!document.querySelector('.colour-ghost')&&!document.body.classList.contains('dragging-colour'));
  return results.every(r=>r.colour&&r.through&&r.open&&r.filled)&&noClick&&selected&&clean?pass('five filled regions; mouse, pen and touch; the pen dock stays open and lets drops through; drag does not change pen colour; tap does; pen writes afterward'):fail(JSON.stringify({results,noClick,selected,clean}));
}},
{id:'PC2',area,context,name:'A fresh pen contact recovers after the previous release and capture-loss events were missed',run:async(page,{base})=>{
  await openApp(page,base);await newNotebook(page,'Pen recovery',{layout:'canvas'});await page.locator('#dismissPageIntro').click().catch(()=>{});await tool(page,'erase');
  await page.evaluate(()=>{
    window.__blockPenEnd=true;window.__penIds=[];
    for(const type of ['pointerdown','pointerup','lostpointercapture'])window.addEventListener(type,e=>{
      if(e.pointerType!=='pen')return;
      if(type==='pointerdown')window.__penIds.push(e.pointerId);
      if(window.__blockPenEnd&&(type==='pointerup'||type==='lostpointercapture'))e.stopImmediatePropagation();
    },true);
  });
  const cdp=await page.context().newCDPSession(page);await penLine(page,cdp,320,300);
  await page.evaluate(()=>window.__blockPenEnd=false);await page.locator('#inkMenuToggle').evaluate(e=>e.click());await page.waitForTimeout(450);
  await penLine(page,cdp,320,380);
  const note=await current(page,n=>n.strokes.length===1),ids=await page.evaluate(()=>window.__penIds);
  return note.strokes.length===1&&ids.length===2&&ids[0]===ids[1]?pass('reused pointer id '+ids[0]+' writes after interrupted erasing'):fail(JSON.stringify({strokes:note.strokes.length,ids}));
}},
{id:'PC3',area,context,name:'Escape cancels a colour drag and releases it before the next pen stroke',run:async(page,{base})=>{
  await openApp(page,base);await newNotebook(page,'Cancel colour',{layout:'canvas'});await page.locator('#dismissPageIntro').click().catch(()=>{});await tool(page,'pen');await page.waitForTimeout(450);
  const swatch=page.locator('#inkMenu .color-swatch:not([data-highlight-color])').nth(1);
  const source=await swatch.isVisible()?swatch:page.locator('#colourWheel');
  await source.scrollIntoViewIfNeeded();const r=await source.boundingBox();
  await page.mouse.move(r.x+r.width/2,r.y+r.height/2);await page.mouse.down();await page.mouse.move(350,310,{steps:10});
  const started=await page.locator('.colour-ghost').count();await page.keyboard.press('Escape');await page.mouse.up();
  const clean=await page.evaluate(()=>!document.querySelector('.colour-ghost')&&!document.body.classList.contains('dragging-colour'));
  const cdp=await page.context().newCDPSession(page);await penLine(page,cdp,320,400);const note=await current(page,n=>n.strokes.length===1);
  return started===1&&clean&&note.strokes.length===1&&!note.objects.length?pass('drag cancelled without fill or blocked pen input'):fail(JSON.stringify({started,clean,strokes:note.strokes.length,objects:note.objects.length}));
}},
{id:'PC4',area,context,name:'A slider holds its moving subdock still during pen input and settles afterward',run:async(page,{base})=>{
  await openApp(page,base);await openFirst(page);await page.locator('#toolbarPosition').evaluate(e=>{e.value='left';e.dispatchEvent(new Event('change',{bubbles:true}));});
  await tool(page,'pen');await page.waitForTimeout(500);await page.locator('#floatingTools .nt-tool[data-slot="erase"]').evaluate(e=>e.click());await page.waitForTimeout(90);
  const slider=page.locator('#eraserSize');await slider.waitFor();const r=await slider.boundingBox(),cdp=await page.context().newCDPSession(page);
  const rtl=await slider.evaluate(e=>getComputedStyle(e).direction==='rtl'),x=r.x+r.width/2,from=r.y+r.height/2,to=rtl?r.y+4:r.y+r.height-4;
  await penEvent(cdp,'mouseMoved',x,from,0);await penEvent(cdp,'mousePressed',x,from,1);
  const rect=()=>page.locator('#activeToolDock').evaluate(e=>{const r=e.getBoundingClientRect();return[r.x,r.y,r.width,r.height];});
  const held=await rect();await page.waitForTimeout(120);const still=await rect();
  for(let i=1;i<=10;i++){await penEvent(cdp,'mouseMoved',x,from+(to-from)*i/10,1);await page.waitForTimeout(12);}
  await penEvent(cdp,'mouseReleased',x,to,0);await page.waitForTimeout(550);
  const finished=await page.locator('#activeToolDock').evaluate(e=>e.getAnimations().length===0),value=Number(await slider.inputValue()),max=Number(await slider.getAttribute('max'));
  const stable=Math.max(...held.map((v,i)=>Math.abs(v-still[i])))<1;
  return stable&&finished&&value>=max*.8?pass('subdock stays still under the pen; slider changes; motion resumes and settles'):fail(JSON.stringify({held,still,finished,value,max}));
}}
];
