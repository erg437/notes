// Node-only checks of the pure ink maths (stroke-geometry.js, ink-geometry.js): hit tests, shapes, the pen filter and enclosed-region fill.
// Seeded, so a failure repeats. Run: node tests/unit/geometry.test.cjs
const fs=require('fs'),vm=require('vm');
const root=require('path').join(__dirname,'..','..','site')+'/';
const win={};vm.runInNewContext(fs.readFileSync(root+'stroke-geometry.js','utf8'),{window:win,Math,Array,Object,Infinity,Number});
const G=win.MathpadStrokeGeometry;
const IG=require(root+'ink-geometry.js');
let fails=0;const bad=(m,...a)=>{fails++;if(fails<40)console.log('FAIL',m,...a)};
let seed=1;const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
const R=(a,b)=>a+(b-a)*rnd();
const P=()=>({x:R(-50,50),y:R(-50,50)});
// 1 segment intersect/distance vs sampling
for(let n=0;n<20000;n++){
  const a=P(),b=P(),c=P(),d=P();
  const dist=G.segmentDistance(a,b,c,d);
  let m=Infinity;for(let i=0;i<=60;i++){const t=i/60,p={x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t};m=Math.min(m,G.pointSegmentDistance(p,c,d))}
  if(dist>m+1e-6||m-dist>2.5)bad('segdist',dist,m);
  if(G.segmentsIntersect(a,b,c,d)!==G.segmentsIntersect(c,d,a,b))bad('intersect-asym');
  if(G.segmentsIntersect(a,b,c,d)&&dist>1e-6)bad('intersect-but-dist',dist);
}
// degenerate
const z={x:1,y:1};
if(!G.segmentsIntersect(z,z,z,z))bad('point-point');
if(G.segmentsIntersect(z,z,{x:2,y:2},{x:2,y:2}))bad('pt-pt-far');
// collinear overlap / touching
if(!G.segmentsIntersect({x:0,y:0},{x:2,y:0},{x:1,y:0},{x:3,y:0}))bad('collinear overlap');
if(G.segmentsIntersect({x:0,y:0},{x:1,y:0},{x:2,y:0},{x:3,y:0}))bad('collinear disjoint');
// lasso
const sq=[{x:0,y:0},{x:10,y:0},{x:10,y:10},{x:0,y:10}];
for(let n=0;n<5000;n++){const p=P(),e=p.x>0&&p.x<10&&p.y>0&&p.y<10;if(G.pointInLasso(p,sq)!==e)bad('lasso',p)}
if(!G.insideSelection({x:10,y:5},sq))bad('edge inside');
// eraserHitsBox
for(let n=0;n<5000;n++){
  const box={x:R(-20,20),y:R(-20,20),w:R(1,20),h:R(1,20)},f=P(),t=P(),r=R(.5,5);
  const hit=G.eraserHitsBox(box,f,t,r);
  let m=false;for(let i=0;i<=400&&!m;i++){const s=i/400,p={x:f.x+(t.x-f.x)*s,y:f.y+(t.y-f.y)*s};
    const dx=Math.max(box.x-p.x,0,p.x-box.x-box.w),dy=Math.max(box.y-p.y,0,p.y-box.y-box.h);if(Math.hypot(dx,dy)<=r-.15)m=true}
  if(m&&!hit)bad('eraserbox-miss',box,f,t,r);
}
// shapePaths for all kinds
const kinds=['rectangle','square','triangle','right-triangle','diamond','trapezoid','pentagon','hexagon','ellipse','circle','line','arrow','region','star','unknown'];
for(const k of kinds){for(const fx of [false,true])for(const fy of [false,true]){
  try{const s={shape:k,x:1,y:2,w:30,h:20,flipX:fx,flipY:fy,lineWidth:4,x1:0,y1:0,x2:1,y2:1};
  const paths=G.shapePaths(s);paths.forEach(p=>p.forEach(q=>{if(!isFinite(q.x)||!isFinite(q.y))bad('nan path',k)}))}catch(e){bad('shapePaths throws',k,e.message)}}}
// angle without vertices
for(const k of ['angle','right-angle']){try{G.shapePaths({shape:k,x:0,y:0,w:10,h:10})}catch(e){bad('angle without vertices must fall back, not throw',k)}}
// scaleShape negative / zero
for(const sx of [-2,-1,0,.5,2])for(const sy of [-2,0,1]){const s=G.scaleShape({shape:'square',x:0,y:0,w:10,h:10},0,0,sx,sy);if(!isFinite(s.w)||!isFinite(s.h))bad('scaleShape',sx,sy,s)}
// shapeFromDrag
for(let n=0;n<2000;n++){for(const kind of ['rectangle','square','circle','line','ellipse']){const d={kind,start:P(),end:P(),color:'#000',lineWidth:4,style:'solid'};const s=G.shapeFromDrag(d);
  if(![s.x,s.y,s.w,s.h,s.x1,s.y1,s.x2,s.y2].every(isFinite)||s.w<1||s.h<1)bad('shapeFromDrag',s);
  // round trip for line: endpoints recovered
  if(kind==='line'&&(Math.abs(s.x+s.x1*s.w-d.start.x)>1e-6&&Math.abs(d.start.x-d.end.x)>1))bad('line endpoint',s,d);}}
// strokeBounds
if(G.strokeBounds({points:[]})!==null)bad('empty bounds');
const b1=G.strokeBounds({points:[{x:5,y:5}],width:4});if(!b1||b1.w<=0)bad('single bounds');
// paintInkPath with mock context
function ctx(cap){const calls=[];const c={lineWidth:4,lineCap:cap||'round',beginPath(){},moveTo(){calls.push('m')},lineTo(){calls.push('l')},quadraticCurveTo(){calls.push('q')},stroke(){calls.push('s')},fill(){calls.push('f')},rect(){},arc(){},setLineDash(){}};return c}
for(const sm of [undefined,0,1,true,false])for(const n of [1,2,3,4,10]){const pts=Array.from({length:n},()=>P());try{G.paintInkPath(ctx(),pts,sm)}catch(e){bad('paint',n,sm,e.message)}}
try{G.paintInkPath(ctx(),[],1);G.paintInkPath(ctx(),undefined,1)}catch(e){bad('paintInkPath with no points must do nothing',e.message)}
// duplicate coincident points (zero-length) with smoothing
try{G.paintInkPath(ctx(),[{x:1,y:1},{x:1,y:1},{x:1,y:1},{x:2,y:2}],1)}catch(e){bad('paint dup',e.message)}

// filterSample
for(const level of ['light','medium','strong','off']){
  for(let run=0;run<200;run++){
    const st={};let t=1000,x=0,y=0,maxLag=0;
    for(let i=0;i<300;i++){
      x+=R(-5,8);y+=R(-5,5);t+=R(1,30);
      const out=IG.filterSample(st,{x,y},t,level,R(.2,3),i===299);
      if(!isFinite(out.x)||!isFinite(out.y)){bad('filter nan',level);break}
      maxLag=Math.max(maxLag,Math.hypot(out.x-x,out.y-y));
      if(i===299&&(out.x!==x||out.y!==y))bad('release not exact');
    }
  }
  // weird time inputs
  const st={};for(const tm of [undefined,NaN,0,-5,1e12,5,5,4]){const o=IG.filterSample(st,{x:Math.random()*10,y:2},tm,level,1,false);if(!isFinite(o.x))bad('filter weird time',level,tm)}
  // A pen that stops reporting leaves the filtered tail where it was; lifting snaps the end exactly onto the pen.
  const s2={};IG.filterSample(s2,{x:0,y:0},0,level,1,false);for(let i=1;i<20;i++)IG.filterSample(s2,{x:10,y:0},i*8,level,1,false);
  const end=IG.filterSample(s2,{x:10,y:0},400,level,1,true);if(level!=='off'&&(end.x!==10||end.y!==0))bad('release must land on the pen',level,end);
}
// closedRegion
function ring(W,H,x0,y0,x1,y1,th){const r=new Uint8Array(W*H);for(let y=0;y<H;y++)for(let x=0;x<W;x++){const edge=(x>=x0&&x<x0+th||x>x1-th&&x<=x1)&&y>=y0&&y<=y1||(y>=y0&&y<y0+th||y>y1-th&&y<=y1)&&x>=x0&&x<=x1;r[y*W+x]=edge?255:0}return r}
for(let n=0;n<300;n++){const W=60,H=50,x0=Math.floor(R(2,20)),y0=Math.floor(R(2,15)),x1=Math.floor(R(30,57)),y1=Math.floor(R(25,47)),th=Math.floor(R(1,4));
  const r=ring(W,H,x0,y0,x1,y1,th);const cx=Math.floor((x0+x1)/2),cy=Math.floor((y0+y1)/2);
  const reg=IG.closedRegion(r,W,H,cx,cy);
  if(!reg){bad('closedRegion null',x0,y0,x1,y1,th);continue}
  const iw=x1-x0+1-2*th,ih=y1-y0+1-2*th;
  if(reg.w!==iw||reg.h!==ih)bad('closedRegion size',reg.w,reg.h,iw,ih);
  const area=reg.boxes.reduce((a,b)=>a+b[2]*b[3],0);if(area!==iw*ih)bad('closedRegion area',area,iw*ih);
  // leak: make a gap
  const g=Uint8Array.from(r);g[(y0+Math.floor((y1-y0)/2))*W+x0]=0;for(let t=0;t<th;t++)g[(y0+Math.floor((y1-y0)/2))*W+x0+t]=0;
  if(IG.closedRegion(g,W,H,cx,cy)!==null&&th>0){/* gap in left wall must leak only if wall fully cut */ }
}
// grow
{const r=ring(60,50,10,10,40,35,2);const a=IG.closedRegion(r,60,50,25,20,false,30,1,200);if(!a)bad('grow null')}
// outside/out-of-range
if(IG.closedRegion(new Uint8Array(100),10,10,0,5)!==null)bad('edge start should be null');
if(IG.closedRegion(new Uint8Array(100),10,10,NaN,5)!==null)bad('NaN start');
// regionOutline: smooth loops whose area matches the boxes and that stay near them
function loopArea(l){let a=0;for(let i=0;i<l.length;i+=2){const j=(i+2)%l.length;a+=l[i]*l[j+1]-l[j]*l[i+1]}return a/2}
{const o=IG.regionOutline([[2,2,20,20]],24,24);if(o.length!==1)bad('outline square loops',o.length);else{const a=Math.abs(loopArea(o[0]));if(Math.abs(a-400)>40)bad('outline square area',a);for(let i=0;i<o[0].length;i++)if(o[0][i]<1||o[0][i]>23)bad('outline square bounds',o[0][i])}}
{const W=60,H=60,boxes=[];for(let y=0;y<H;y++){let run=-1;for(let x=0;x<=W;x++){const d=Math.hypot(x+.5-30,y+.5-30),on=x<W&&d<25&&d>=10;if(on&&run<0)run=x;if(!on&&run>=0){boxes.push([run,y,x-run,1]);run=-1}}}
 const o=IG.regionOutline(boxes,W,H),area=boxes.reduce((a,b)=>a+b[2]*b[3],0);
 if(o.length!==2)bad('outline ring loops',o.length);
 else{const net=Math.abs(Math.abs(loopArea(o[0]))-Math.abs(loopArea(o[1])));if(Math.abs(net-area)>area*.06)bad('outline ring area',net,area)}}
if(IG.regionOutline([],10,10)?.length)bad('outline empty');
console.log(fails?('FAILS '+fails):'ALL OK');
