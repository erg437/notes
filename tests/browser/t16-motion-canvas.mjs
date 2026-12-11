import {pass, fail, openApp, openFirst, newNotebook, tool, stroke} from './lib.mjs';
const area = 'Motion and infinite canvas';
const dockSide = (page, side) => page.evaluate(side => {
  const setting = document.getElementById('toolbarPosition'); setting.value = side; setting.dispatchEvent(new Event('change', {bubbles:true}));
}, side);

export default [
{id:'MC1', area, name:'Selection subdocks stay centred as context actions appear and disappear', run:async(page,{base})=>{
  await openApp(page,base); await newNotebook(page,'Selection dock',{layout:'canvas'});
  await page.locator('#dismissPageIntro').click().catch(()=>{});
  await dockSide(page,'right'); await tool(page,'pen'); await page.keyboard.press('Escape');
  await stroke(page,[[300,280],[360,310],[400,282]]);
  await tool(page,'select');
  await page.mouse.move(275,260); await page.mouse.down(); await page.mouse.move(425,335,{steps:8}); await page.mouse.up();
  await page.waitForSelector('.selection-frame'); await page.waitForTimeout(550);
  const states=[];
  for(const side of ['right','left']){
    await dockSide(page,side); await page.waitForTimeout(500);
    states.push(await page.evaluate(()=>{
      const d=document.getElementById('activeToolDock').getBoundingClientRect(),b=document.querySelector('#floatingTools .toolbar').getBoundingClientRect();
      return {dy:Math.abs(d.top+d.height/2-b.top-b.height/2),inside:d.top>=0&&d.bottom<=innerHeight,actions:!document.getElementById('selectionCopy').hidden};
    }));
  }
  await dockSide(page,'bottom'); await page.waitForTimeout(550);
  const clear=await page.evaluate(()=>{
    const d=document.getElementById('activeToolDock').getBoundingClientRect(),m=document.querySelector('.overview-map').getBoundingClientRect();
    return m.right<=d.left||m.left>=d.right||m.bottom<=d.top||m.top>=d.bottom;
  });
  return states.every(s=>s.dy<1&&s.inside&&s.actions)&&clear?pass('context actions remain centred on both sides; overview leaves bottom options clear'):fail(JSON.stringify({states,clear}));
}},
{id:'MC2', area, name:'Dock size changes start from the visible rectangle and reverse without a jump', run:async(page,{base})=>{
  await openApp(page,base); await openFirst(page); await dockSide(page,'left'); await tool(page,'pen'); await page.waitForTimeout(500);
  const frames=await page.evaluate(async()=>{
    const dock=document.getElementById('activeToolDock'),read=()=>{const r=dock.getBoundingClientRect();return[r.x,r.y,r.width,r.height];};
    const before=read(); document.querySelector('#floatingTools .nt-tool[data-slot="erase"]').click(); const start=read();
    await new Promise(r=>setTimeout(r,90)); const middle=read();
    document.querySelector('#floatingTools .nt-tool[data-slot="pen"]').click(); const reverse=read();
    await new Promise(r=>setTimeout(r,500)); return {before,start,middle,reverse,end:read(),moving:dock.getAnimations().length};
  });
  const distance=(a,b)=>Math.max(...a.map((v,i)=>Math.abs(v-b[i])));
  const ok=distance(frames.before,frames.start)<2&&distance(frames.middle,frames.reverse)<2&&distance(frames.before,frames.end)<1&&Math.abs(frames.middle[3]-frames.before[3])>10&&!frames.moving;
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.locator('#floatingTools .nt-tool[data-slot="erase"]').click();
  const calm=await page.locator('#activeToolDock').evaluate(e=>e.getAnimations().filter(a=>a.effect.getKeyframes().some(k=>k.transform!==undefined)).length===0);
  await page.emulateMedia({reducedMotion:'no-preference'}); await dockSide(page,'bottom'); await tool(page,'pen'); await page.waitForTimeout(500);
  const horizontal=await page.evaluate(()=>{
    const d=document.getElementById('activeToolDock').getBoundingClientRect(),b=document.querySelector('#floatingTools .toolbar').getBoundingClientRect();
    return Math.abs(d.left+d.width/2-b.left-b.width/2)<1&&d.left>=0&&d.right<=innerWidth;
  });
  return ok&&calm&&horizontal?pass('continuous resize and reversal; reduced motion is immediate; bottom options stay centred'):fail(JSON.stringify({frames,calm,horizontal}));
}},
{id:'MC3', area, context:{hasTouch:true}, name:'Infinite canvas pinch follows the midpoint, persists its camera and recovers from zoom limits', run:async(page,{base})=>{
  await page.context().addInitScript(()=>{
    let overview;
    Object.defineProperty(window,'NotesOverviewMap',{configurable:true,get:()=>overview,set:value=>{
      overview=value;const create=value.create;value.create=options=>{window.__readCamera=()=>({...options.camera()});return create(options);};
    }});
  });
  await openApp(page,base); await newNotebook(page,'Pinch camera',{layout:'canvas'}); await tool(page,'pan');
  await page.locator('#dismissPageIntro').click().catch(()=>{}); await page.waitForTimeout(350);
  const cdp=await page.context().newCDPSession(page),box=await page.locator('.canvas-scroller').boundingBox();
  const x=box.x+box.width*.57,y=box.y+box.height*.44;
  const initial=await page.evaluate(()=>window.__readCamera());
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:x-55,y,id:1},{x:x+55,y,id:2}]});
  for(let i=1;i<=8;i++){
    await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x-55-i*5+i*2,y:y+i,id:1},{x:x+55+i*5+i*2,y:y+i,id:2}]});
    await page.waitForTimeout(16);
  }
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]}); await page.waitForTimeout(950);
  const after=await page.evaluate(()=>({camera:window.__readCamera(),saved:JSON.parse(localStorage.getItem('mathpad-notes-v1')).find(n=>n.title==='Pinch camera')?.camera}));
  const world={x:initial.x+(x-box.x)/initial.zoom,y:initial.y+(y-box.y)/initial.zoom};
  const error=Math.hypot((world.x-after.camera.x)*after.camera.zoom+box.x-x-16,(world.y-after.camera.y)*after.camera.zoom+box.y-y-8);
  const limits=await page.evaluate(({x,y})=>{
    const s=document.querySelector('.canvas-scroller'),read=()=>window.__readCamera();
    const wheel=dy=>s.dispatchEvent(new WheelEvent('wheel',{clientX:x,clientY:y,deltaY:dy,ctrlKey:true,bubbles:true,cancelable:true}));
    for(let i=0;i<8;i++)wheel(-480);const high=read();for(let i=0;i<14;i++)wheel(480);const low=read();wheel(-10);const reverse=read();
    s.scrollLeft=100;s.scrollTop=100;
    return{high,low,reverse,scroll:[s.scrollLeft,s.scrollTop]};
  },{x,y});
  const touchLimit = async (wheelDelta, span, reverse) => {
    await page.evaluate(({x,y,dy})=>{
      const s=document.querySelector('.canvas-scroller');
      for(let i=0;i<14;i++)s.dispatchEvent(new WheelEvent('wheel',{clientX:x,clientY:y,deltaY:dy,ctrlKey:true,bubbles:true,cancelable:true}));
    },{x,y,dy:wheelDelta});
    const points=n=>[{x:x-n,y,id:1},{x:x+n,y,id:2}];
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:points(50)});
    await page.waitForTimeout(24);
    await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:points(span)});
    await page.waitForTimeout(24);
    await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:points(reverse)});
    await page.waitForTimeout(24);
    const zoom=await page.evaluate(()=>window.__readCamera().zoom);
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    return zoom;
  };
  const highReverse=await touchLimit(-480,120,110),lowReverse=await touchLimit(480,10,15);
  const saved=after.saved&&Object.keys(after.camera).every(k=>Math.abs(after.saved[k]-after.camera[k])<1e-9);
  const ok=error<.1&&saved&&limits.high.zoom===8&&limits.low.zoom===.1&&limits.reverse.zoom>.1&&highReverse<8&&lowReverse>.1&&Object.values(limits.reverse).every(Number.isFinite)&&limits.scroll.every(n=>n===0);
  return ok?pass('pinch midpoint error '+error.toFixed(3)+'px; camera saved; touch and wheel clamps reverse cleanly; native scroll stays zero'):fail(JSON.stringify({error,after,limits,highReverse,lowReverse}));
}},
{id:'MC5', area, context:{hasTouch:true}, name:'Adaptive paper changes density while painted ink stays anchored during a zoom-out', run:async(page,{base})=>{
  await openApp(page,base);const samples=[];
  await page.locator('#pageIntroEnabled').evaluate(e=>{e.checked=false;e.dispatchEvent(new Event('change',{bubbles:true}));});
  const ink=()=>page.evaluate(()=>{
    const t=document.querySelector('#inkCanvas canvas'),r=t.getBoundingClientRect(),d=t.getContext('2d').getImageData(0,0,t.width,t.height).data;
    let x0=t.width,y0=t.height,x1=-1,y1=-1;
    for(let y=0;y<t.height;y++)for(let x=0;x<t.width;x++)if(d[(y*t.width+x)*4+3]>32){x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);}
    return{x:r.x+(x0+x1+1)/2*r.width/t.width,y:r.y+(y0+y1+1)/2*r.height/t.height};
  });
  const contrast=async(x,y)=>{
    const png=await page.screenshot({clip:{x:x-2,y:y-2,width:4,height:4}});
    return page.evaluate(async data=>{
      const image=await createImageBitmap(new Blob([Uint8Array.from(atob(data),c=>c.charCodeAt(0))],{type:'image/png'}));
      const c=document.createElement('canvas');c.width=image.width;c.height=image.height;const g=c.getContext('2d');
      g.fillStyle=getComputedStyle(document.querySelector('.canvas-scroller')).backgroundColor;g.fillRect(0,0,c.width,c.height);
      const bg=g.getImageData(0,0,1,1).data;g.drawImage(image,0,0);image.close();const pixels=g.getImageData(0,0,c.width,c.height).data;
      let difference=0;for(let i=0;i<pixels.length;i+=4)difference=Math.max(difference,Math.abs(pixels[i]-bg[0])+Math.abs(pixels[i+1]-bg[1])+Math.abs(pixels[i+2]-bg[2]));
      return difference;
    },png.toString('base64'));
  };
  const cdp=await page.context().newCDPSession(page);
  for(const grid of ['dots','grid','lined']){
    await newNotebook(page,'Stable '+grid,{layout:'canvas',grid});
    await tool(page,'pen');await page.keyboard.press('Escape');
    const box=await page.locator('.canvas-scroller').boundingBox(),cell={dots:22,grid:29,lined:37}[grid],origin=grid==='dots'?cell/2:0;
    const index=value=>{let n=Math.floor(value/cell);return n%4===0?n+1:n;};
    const x=box.x+origin+index(box.width*.55)*cell,y=box.y+origin+index(box.height*.42)*cell;
    await stroke(page,[[x+32,y+40],[x+48,y+40]]);await tool(page,'pan');const before=await ink();
    const points=n=>[{x:x-n,y,id:1},{x:x+n,y,id:2}];
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:points(80)});await page.waitForTimeout(24);
    for(let i=1;i<=8;i++){await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:points(80-i*7.5)});await page.waitForTimeout(24);}
    await page.evaluate(()=>new Promise(requestAnimationFrame));const held=await ink(),reference=await contrast(x,y);
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await page.waitForTimeout(250);const after=await ink();
    const wanted={x:x+(before.x-x)*.25,y:y+(before.y-y)*.25};
    await page.evaluate(({x,y})=>{const s=document.querySelector('.canvas-scroller');for(let i=0;i<6;i++)s.dispatchEvent(new WheelEvent('wheel',{clientX:x,clientY:y,deltaY:480,ctrlKey:true,bubbles:true,cancelable:true}));},{x,y});
    await page.evaluate(()=>new Promise(requestAnimationFrame));
    const major=await page.evaluate(grid=>{
      const s=document.querySelector('.canvas-scroller'),r=s.getBoundingClientRect(),v=n=>parseFloat(s.style.getPropertyValue(n));
      const size=v('--canvas-size-2'),offset=grid==='dots'?size/2:0;
      const coordinate=(phase,target)=>phase+Math.round((target-phase)/size)*size;
      return{x:r.x+(grid==='lined'?r.width*.6:coordinate(v('--canvas-x-2')+offset,r.width*.6)),y:r.y+coordinate(v('--canvas-y-2')+offset,r.height*.5)};
    },grid);
    const coarse=await contrast(major.x,major.y);
    samples.push({grid,error:Math.hypot(after.x-wanted.x,after.y-wanted.y),release:Math.hypot(after.x-held.x,after.y-held.y),reference,coarse});
  }
  return samples.every(s=>s.error<1.5&&s.release<.1&&s.coarse>2)?pass(JSON.stringify(samples)):fail(JSON.stringify(samples));
}},
{id:'MC4', area, matrix:'once', name:'Unread update dots keep gently pulsing until read and respect both motion preferences', run:async(page,{base})=>{
  await page.context().addInitScript(()=>localStorage.setItem('_notes-seen-version','8.3'));
  await openApp(page,base);
  const dot=selector=>page.locator(selector).evaluate(e=>{
    const s=getComputedStyle(e.querySelector('span'),'::after'),r=e.getBoundingClientRect();
    return{shown:e.classList.contains('has-update')&&r.width>0&&r.height>0,color:s.backgroundColor,name:s.animationName,duration:parseFloat(s.animationDuration),loops:s.animationIterationCount};
  });
  const library=await dot('#versionChipLibrary'); await openFirst(page); await page.setViewportSize({width:390,height:844});
  const notebook=await dot('#versionChipEditor');
  await page.waitForTimeout(5400);
  const stillPulsing=await page.evaluate(()=>document.getAnimations().some(a=>a.animationName==='update-breathe'&&a.playState==='running'));
  await page.evaluate(()=>document.documentElement.dataset.motion='off');const off=await dot('#versionChipEditor');
  await page.evaluate(()=>delete document.documentElement.dataset.motion);
  await page.emulateMedia({reducedMotion:'reduce'}); const calm=await dot('#versionChipEditor');
  await page.locator('#versionChipEditor').click(); await page.waitForSelector('#guideDialog[open]');
  const read=await page.locator('#versionChipEditor').evaluate(e=>!e.classList.contains('has-update'));
  const ok=library.shown&&library.name==='update-breathe'&&library.duration>=2.5&&library.loops==='infinite'&&stillPulsing&&notebook.shown&&off.shown&&off.name==='none'&&calm.shown&&(calm.name==='none'||calm.duration<.001)&&read;
  return ok?pass('unread dot still pulses after 5.4s; visible in the narrow editor; both motion preferences keep it still; reading clears it'):fail(JSON.stringify({library,notebook,stillPulsing,off,calm,read}));
}}
];
