import {pass,fail,openApp,newNotebook,tool,stroke,current,setSelect} from './lib.mjs';
const area='Canvas gesture stability';
async function setup(page,base,layout='canvas'){
  await page.context().addInitScript(()=>{
    let overview;Object.defineProperty(window,'NotesOverviewMap',{configurable:true,get:()=>overview,set:value=>{
      overview=value;const create=value.create;value.create=options=>{window.__gestureCamera=()=>({...options.camera()});return create(options);};
    }});
  });
  await openApp(page,base);await newNotebook(page,'Gesture stability',{layout,grid:'grid'});
  await page.evaluate(()=>{const input=document.getElementById('pageIntroEnabled');if(input.checked)input.click();});
}
const inkCentre=page=>page.evaluate(()=>{
  const tile=document.querySelector('#inkCanvas canvas'),r=tile.getBoundingClientRect(),d=tile.getContext('2d').getImageData(0,0,tile.width,tile.height).data;
  let minX=tile.width,minY=tile.height,maxX=-1,maxY=-1;
  for(let y=0;y<tile.height;y++)for(let x=0;x<tile.width;x++)if(d[(y*tile.width+x)*4+3]>24){minX=Math.min(minX,x);minY=Math.min(minY,y);maxX=Math.max(maxX,x);maxY=Math.max(maxY,y);}
  return{x:r.x+(minX+maxX+1)/2*r.width/tile.width,y:r.y+(minY+maxY+1)/2*r.height/tile.height};
});
export default[
{id:'CG1',area,context:{hasTouch:true},name:'Two-finger pan ignores span noise, can become a pinch, and keeps painted ink with the view',run:async(page,{base})=>{
  await setup(page,base);const board=await page.locator('.canvas-scroller').boundingBox();
  await tool(page,'pen');await page.keyboard.press('Escape');
  await stroke(page,[[board.x+board.width*.3-12,board.y+board.height*.35],[board.x+board.width*.3+12,board.y+board.height*.35]]);
  const original=(await current(page,n=>n.strokes.length===1)).strokes;
  await tool(page,'pan');const cdp=await page.context().newCDPSession(page),states=[];
  const x=board.x+board.width*.6,y=board.y+board.height*.48;
  for(const target of[1,.37]){
    await page.evaluate(({target,x,y})=>{
      const s=document.querySelector('.canvas-scroller');
      for(let i=0;i<5&&Math.abs(__gestureCamera().zoom-target)>1e-8;i++)s.dispatchEvent(new WheelEvent('wheel',{bubbles:true,cancelable:true,ctrlKey:true,clientX:x,clientY:y,deltaY:Math.max(-480,Math.min(480,-Math.log(target/__gestureCamera().zoom)/.002))}));
    },{target,x,y});await page.waitForTimeout(120);
    const before=await page.evaluate(()=>__gestureCamera()),ink=await inkCentre(page);
    const points=(dx,dy,span)=>[{x:x-span+dx,y:y+dy,id:1},{x:x+span+dx,y:y+dy,id:2}];
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:points(0,0,80)});
    for(let i=1;i<=6;i++){
      await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:points(i*5,i*2,i%2?80.6:79.4)});
      await page.waitForTimeout(24);const camera=await page.evaluate(()=>__gestureCamera()),paint=await inkCentre(page);
      states.push({target,zoomError:Math.abs(camera.zoom-before.zoom),panError:Math.hypot((before.x-camera.x)*target-i*5,(before.y-camera.y)*target-i*2),inkError:Math.hypot(paint.x-ink.x-i*5,paint.y-ink.y-i*2)});
    }
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    const end=await page.evaluate(()=>__gestureCamera());await page.waitForTimeout(220);const settled=await page.evaluate(()=>__gestureCamera());
    states.push({released:true,stable:JSON.stringify(end)===JSON.stringify(settled)});
    const start=settled;
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:points(0,0,80)});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:points(10,4,80.5)});await page.waitForTimeout(24);
    await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:points(16,7,50)});await page.waitForTimeout(24);
    const pinched=await page.evaluate(()=>__gestureCamera()),world={x:start.x+(x-board.x)/start.zoom,y:start.y+(y-board.y)/start.zoom};
    states.push({transition:true,zoomError:Math.abs(pinched.zoom-start.zoom*.625),anchorError:Math.hypot((world.x-pinched.x)*pinched.zoom+board.x-x-16,(world.y-pinched.y)*pinched.zoom+board.y-y-7)});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await page.waitForTimeout(80);
  }
  const unchanged=JSON.stringify((await current(page)).strokes)===JSON.stringify(original);
  return unchanged&&states.every(s=>s.released?s.stable:s.zoomError<1e-5&&(s.panError??s.anchorError)<.1&&(s.inkError??0)<1)?pass(JSON.stringify({states,unchanged})):fail(JSON.stringify({states,unchanged}));
}},
{id:'CG2',area,name:'Paged layouts have one rounded page edge without a square container outline',run:async(page,{base})=>{
  await setup(page,base,'vertical');const states=[];
  for(const layout of['vertical','book','spread']){
    await setSelect(page,'pageLayout',layout);await page.waitForTimeout(160);
    states.push(await page.evaluate(()=>{
      const sheet=document.querySelector('.page-sheet'),s=getComputedStyle(sheet),cards=[...document.querySelectorAll('.page-cards>.page-card')];
      return{layout:sheet.dataset.layout,shadow:s.boxShadow,cards:cards.map(e=>{const c=getComputedStyle(e);return{radius:c.borderRadius,shadow:c.boxShadow};})};
    }));
  }
  return states.every(s=>s.shadow==='none'&&s.cards.length&&s.cards.every(c=>c.radius!=='0px'&&c.shadow!=='none'))?pass(JSON.stringify(states)):fail(JSON.stringify(states));
}}
];
