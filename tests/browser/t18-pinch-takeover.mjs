import {pass,fail,openApp,newNotebook,tool,stroke,current} from './lib.mjs';
const area='Pinch interaction recovery',context={hasTouch:true};
async function setup(page,base){
  await page.context().addInitScript(()=>{
    let overview;Object.defineProperty(window,'NotesOverviewMap',{configurable:true,get:()=>overview,set:value=>{
      overview=value;const create=value.create;value.create=options=>{window.__takeoverCamera=()=>({...options.camera()});return create(options);};
    }});
  });
  await openApp(page,base);await newNotebook(page,'Pinch takeover',{layout:'canvas'});
  if(await page.locator('#dismissPageIntro').isVisible())await page.locator('#dismissPageIntro').click();
}
async function pinch(page,cdp,a,b,stagger=false){
  if(stagger){
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{...a,id:1}]});
    a={x:a.x+8,y:a.y+6};await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{...a,id:1}]});await page.waitForTimeout(80);
  }
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{...a,id:1},{...b,id:2}]});await page.waitForTimeout(24);
  const mid={x:(a.x+b.x)/2,y:(a.y+b.y)/2};
  for(let i=1;i<=8;i++){
    const scale=1-i*.06;
    await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:mid.x+(a.x-mid.x)*scale,y:mid.y+(a.y-mid.y)*scale,id:1},{x:mid.x+(b.x-mid.x)*scale,y:mid.y+(b.y-mid.y)*scale,id:2}]});await page.waitForTimeout(24);
  }
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await page.waitForTimeout(500);
}
export default [
{id:'PT1',area,context,name:'Pinches over selected ink and resize handles zoom without editing ink or adding undo steps',run:async(page,{base})=>{
  await setup(page,base);await tool(page,'pen');await page.keyboard.press('Escape');await stroke(page,[[300,300],[380,380],[460,300]]);
  await tool(page,'select');await page.mouse.move(280,280);await page.mouse.down();await page.mouse.move(480,400,{steps:5});await page.mouse.up();await page.waitForTimeout(400);
  const original=(await current(page,n=>n.strokes.length===1)).strokes,cdp=await page.context().newCDPSession(page),states=[];
  for(const kind of ['body','handles','staggered']){
    await page.locator('#resetCanvas').evaluate(e=>e.click());await page.waitForTimeout(160);
    const r=await page.locator('.selection-frame').boundingBox();
    let a={x:r.x+r.width/2-30,y:r.y+r.height/2},b={x:r.x+r.width/2+30,y:r.y+r.height/2};
    if(kind==='handles'){
      const w=await page.locator('.selection-handle.w').boundingBox(),e=await page.locator('.selection-handle.e').boundingBox();
      a={x:w.x+w.width/2,y:w.y+w.height/2};b={x:e.x+e.width/2,y:e.y+e.height/2};
    }
    await pinch(page,cdp,a,b,kind==='staggered');
    const note=await current(page),cam=await page.evaluate(()=>__takeoverCamera());states.push({kind,same:JSON.stringify(note.strokes)===JSON.stringify(original),zoom:cam.zoom});
  }
  await page.locator('#resetCanvas').evaluate(e=>e.click());await page.waitForTimeout(160);
  const wheelRect=await page.locator('.selection-frame').boundingBox();
  await page.evaluate(()=>{window.__takeoverWheel=null;window.addEventListener('wheel',e=>{window.__takeoverWheel={x:e.clientX,y:e.clientY,dy:e.deltaY,ctrl:e.ctrlKey};},{capture:true,once:true});});
  await cdp.send('Input.dispatchMouseEvent',{type:'mouseWheel',x:wheelRect.x+wheelRect.width/2,y:wheelRect.y+wheelRect.height/2,deltaX:0,deltaY:-Math.log(.52)/.002,modifiers:2});
  await page.waitForTimeout(500);
  const wheel=await page.evaluate(()=>{
    const event=window.__takeoverWheel,c=__takeoverCamera(),r=document.querySelector('.canvas-scroller').getBoundingClientRect();
    const error=event&&Math.hypot((event.x-r.x-c.x)*c.zoom+r.x-event.x,(event.y-r.y-c.y)*c.zoom+r.y-event.y);
    return {zoom:c.zoom,expectedZoom:event?.ctrl?Math.exp(-event.dy*.002):NaN,anchorError:error,input:event};
  });
  // CDP wheel deltas are normalized by display density before the DOM receives them.
  states.push({kind:'trackpad',same:JSON.stringify((await current(page)).strokes)===JSON.stringify(original),...wheel});
  const r=await page.locator('.selection-frame').boundingBox(),x=r.x+r.width/2,y=r.y+r.height/2;
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});
  for(let i=1;i<=6;i++){await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+i*5,y:y+i*3,id:1}]});await page.waitForTimeout(24);}
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await page.waitForTimeout(450);
  const moved=JSON.stringify((await current(page)).strokes)!==JSON.stringify(original);
  await page.locator('#undo').evaluate(e=>e.click());await page.waitForTimeout(350);const restored=JSON.stringify((await current(page)).strokes)===JSON.stringify(original);
  await page.locator('#undo').evaluate(e=>e.click());const removed=(await current(page,n=>n.strokes.length===0)).strokes.length===0;
  return states.every(s=>s.same&&Math.abs(s.zoom-(s.expectedZoom??.52))<.002&&(s.anchorError??0)<.1)&&moved&&restored&&removed?pass(JSON.stringify({states,moved,restored,removed})):fail(JSON.stringify({states,moved,restored,removed}));
}},
{id:'PT2',area,context,name:'A pinch cancels a provisional text-object drag without changing its position',run:async(page,{base})=>{
  await setup(page,base);await tool(page,'text');await page.mouse.click(300,300);await page.waitForSelector('.inline-text-field');
  await page.keyboard.type('Keep this writing in place.');await page.locator('.inline-text-field').press('Escape');await tool(page,'select');
  const original=(await current(page,n=>n.objects.some(o=>o.type==='text'))).objects;
  const r=await page.locator('.text-object').boundingBox(),a={x:r.x+r.width*.3,y:r.y+r.height/2},b={x:r.x+r.width*.7,y:r.y+r.height/2};
  const cdp=await page.context().newCDPSession(page);await pinch(page,cdp,a,b,true);
  const note=await current(page),cam=await page.evaluate(()=>__takeoverCamera());
  return JSON.stringify(note.objects)===JSON.stringify(original)&&Math.abs(cam.zoom-.52)<.002?pass('text position, size and contents unchanged; view zooms after interrupted finger drag'):fail(JSON.stringify({original,after:note.objects,cam}));
}},
{id:'PT3',area,matrix:'once',name:'A first visit shows the unread release, reloading preserves it and reading clears it persistently',run:async(page,{base})=>{
  await openApp(page,base);
  const state=()=>page.locator('#versionChipLibrary').evaluate(e=>({unread:e.classList.contains('has-update'),colour:getComputedStyle(e.querySelector('span'),'::after').backgroundColor,animation:getComputedStyle(e.querySelector('span'),'::after').animationName}));
  const initial=await state();await page.reload({waitUntil:'load'});await page.waitForFunction(()=>window.NotesStudio&&document.getElementById('versionChipLibrary').textContent.trim());
  const reloaded=await state();await page.locator('#versionChipLibrary').click();await page.waitForSelector('#guideDialog[open]');await page.waitForTimeout(120);
  const read=await state();await page.reload({waitUntil:'load'});await page.waitForFunction(()=>window.NotesStudio&&document.getElementById('versionChipLibrary').textContent.trim());const seen=await state();
  return initial.unread&&initial.animation==='update-breathe'&&initial.colour!=='rgba(0, 0, 0, 0)'&&reloaded.unread&&!read.unread&&!seen.unread?pass(JSON.stringify({initial,reloaded,read,seen})):fail(JSON.stringify({initial,reloaded,read,seen}));
}}
];
