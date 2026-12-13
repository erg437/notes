(function () {
  'use strict';
  function mount(api){
    const {prefs,app} = api, $=id=>document.getElementById(id), wheel=$('colourWheel'),disc=$('colourDisc'),panel=$('wheelPanel');
    const colours=['#272b32','#685249','#b74833','#ea855c','#dfab37','#65915e','#237e72','#397caa','#4756a6','#865b9e','#bd6887','#ffffff'];
    function activeColour(){return app.inkTool==='highlighter'?app.highlightColor:app.color;}
    function activePen() {
      return app.inkTool === 'highlighter'
        ? {style:'highlighter', colour:app.highlightColor, width:app.highlightWidth, opacity:app.highlightOpacity}
        : {style:app.penStyle, colour:app.color, width:app.size};
    }
    function preview(){
      const pen = activePen();
      wheel.style.setProperty('--current-colour', pigmentFor(pen));
      $('wheelPicker').value=pen.colour;
      drawSample($('penSample'), pen);
      disc.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.colour===pen.colour)));
    }
    function pigmentFor(pen) {
      return pen.style==='highlighter' ? pen.colour : api.displayColour(pen.colour);
    }
    function drawSample(canvas,pen){
      const ctx=canvas.getContext('2d'),w=132,h=38;
      const pigment=pigmentFor(pen),style=pen.style,highlight=style==='highlighter';
      ctx.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);ctx.clearRect(0,0,w,h);
      const width=highlight?Math.max(5,Math.min(20,pen.width*.74)):Math.max(1,pen.width);
      const samples=[];
      // A downstroke, a returning curve and a long exit expose grain, nib angle and pressure.
      for(let i=0;i<=112;i++){
        const t=i/112, x=9+t*113, y=21-12*Math.sin(t*Math.PI*3.25)*(.98-t*.48)+1.8*Math.sin(t*Math.PI*6);
        samples.push({x,y,t});
      }
      function path(offset=0){
        ctx.beginPath();samples.forEach(({x,y},i)=>{if(i)ctx.lineTo(x,y+offset);else ctx.moveTo(x,y+offset);});
      }
      ctx.save();ctx.lineJoin='round';ctx.strokeStyle=ctx.fillStyle=pigment;ctx.lineCap='round';
      if(style==='dotted'||style==='dashed'){
        ctx.lineWidth=width;ctx.setLineDash(style==='dotted'?[.05,width*2.5+2]:[width*2+4,width*1.3+3]);path();ctx.stroke();
      }else if(style==='pencil'){
        let seed=187;const rand=()=>{seed=(seed*16807)%2147483647;return seed/2147483647;};
        ctx.lineWidth=Math.max(.6,width*.57);ctx.globalAlpha=.32;path();ctx.stroke();
        for(const p of samples)for(let n=0;n<Math.max(5,width*3);n++){ctx.globalAlpha=.25+rand()*.51;ctx.fillRect(p.x+(rand()-.5)*2,p.y+(rand()-.5)*(width+1.5),.55+rand(),.6);}
      }else if(['marker','highlighter','fine'].includes(style)){
        ctx.lineWidth=style==='fine'?Math.max(.7,width*.48):style==='marker'?width*1.55:width;
        ctx.globalAlpha=highlight?Math.max(.35,pen.opacity/65):.96;ctx.lineCap=style==='fine'?'round':'butt';path();ctx.stroke();
      }else{
        let previous=samples[0];for(const p of samples.slice(1)){
          const distance=Math.max(.01,Math.hypot(p.x-previous.x,p.y-previous.y));
          const nib=style==='calligraphy'?.3+2*Math.abs(((p.y-previous.y)*.82-(p.x-previous.x)*.57)/distance):.55+.55*Math.sin(p.t*Math.PI);
          ctx.lineWidth=Math.max(.7,width*nib);ctx.beginPath();ctx.moveTo(previous.x,previous.y);ctx.lineTo(p.x,p.y);ctx.stroke();previous=p;
        }
      }ctx.restore();
      canvas.setAttribute('aria-label',(highlight?'Highlighter':style)+' stroke preview, width '+width);
    }

    // Pen presets are local tool preferences. Changing them never edits a note.
    const defaults=[
      {style:'ballpoint',colour:'#202b49',width:3},
      {style:'fine',colour:'#5267d8',width:4},
      {style:'ballpoint',colour:'#d34b69',width:4},
      {style:'highlighter',colour:'#ffdc63',width:23,opacity:33}
    ];
    const penNames=new Map(Array.from($('penStyle').options, o=>[o.value,o.label]));
    penNames.set('highlighter','Highlighter');
    function validPen(pen){
      if(!penNames.has(pen?.style) || !/^#[0-9a-f]{6}$/i.test(pen.colour) || !Number.isFinite(pen.width))return false;
      return pen.style==='highlighter'
        ? pen.width>=8 && pen.width<=60 && Number.isFinite(pen.opacity) && pen.opacity>=15 && pen.opacity<=65
        : pen.width>=1 && pen.width<=16;
    }
    const slots=defaults.map((fallback,i)=>validPen(prefs.pens?.[i]) ? prefs.pens[i] : fallback);
    const penCase=$('penCase'), undo=$('undoPenSave');
    let previous;
    function choosePen(i) {
      if(app.readOnly || app.drawing || !slots[i])return;
      const pen=slots[i], marker=pen.style==='highlighter';
      if(marker){
        app.highlightColor=pen.colour;
        app.highlightWidth=pen.width;
        app.highlightOpacity=pen.opacity;
      }else{
        app.color=pen.colour;
        app.size=pen.width;
        app.penStyle=$('penStyle').value=pen.style;
      }
      if(penCase.open)penCase.close();
      api.pick(marker?'highlighter':'pen');
      api.savePen();
      api.focusCanvas();
    }
    function saveSlot(i,pen,restore=false){
      previous=restore ? null : {index:i,pen:slots[i]};
      slots[i]=pen;
      prefs.pens=slots;
      api.persist();
      renderSlots();
      $('penCaseStatus').textContent='Pen '+(i+1)+(restore?' restored.':' saved on this device.');
      $('penSlots').children[i].lastElementChild.focus({preventScroll:true});
    }
    function renderSlots(){
      undo.hidden=!previous;
      $('penSlots').replaceChildren();
      slots.forEach((pen,i)=>{
        const row=document.createElement('div'),pick=document.createElement('button'),save=document.createElement('button');
        const sample=document.createElement('canvas'),key=document.createElement('kbd'),name=document.createElement('span');
        key.textContent=i+1;
        sample.width=264;
        sample.height=76;
        sample.setAttribute('aria-hidden','true');
        drawSample(sample,pen);
        name.textContent=penNames.get(pen.style)+' · '+pen.width+(pen.style==='highlighter'?' · '+pen.opacity+'%':'');
        pick.type=save.type='button';
        pick.setAttribute('aria-keyshortcuts',String(i+1));
        pick.append(key,sample,name);
        pick.onclick=()=>choosePen(i);
        save.className='quiet-button';
        save.textContent='Save here';
        save.setAttribute('aria-label','Save current pen to slot '+(i+1));
        save.onclick=()=>saveSlot(i,activePen());
        row.append(pick,save);
        $('penSlots').append(row);
      });
    }
    $('quickPens').onclick=()=>{
      previous=null;
      renderSlots();
      $('penCaseStatus').textContent='Current pen · '+penNames.get(activePen().style)+' · '+activePen().width;
      penCase.showModal();
    };
    penCase.onkeydown=e=>{
      if(!e.altKey && !e.ctrlKey && !e.metaKey && /^[1-4]$/.test(e.key)) {
        e.stopPropagation();
        choosePen(Number(e.key)-1);
      }
    };
    undo.onclick=()=>{if(previous)saveSlot(previous.index,previous.pen,true);};
    const signal=(origin,colour,cls)=>{
      const node=document.createElement('i');node.className=cls;node.style.setProperty('--drop-colour',colour);
      node.style.left=origin.clientX+'px';node.style.top=origin.clientY+'px';document.body.appendChild(node);return node;
    };
    function choose(colour){api.setColour(colour);preview();}
    let drag=null,suppressClick=false;
    function grab(e,colour){
      if(e.button!==0 || app.readOnly || drag&&drag.id!==e.pointerId)return;
      drag={id:e.pointerId,x:e.clientX,y:e.clientY,colour,from:e.currentTarget};
      try{e.currentTarget.setPointerCapture(e.pointerId);}catch{drag=null;}
    }
    function move(e){
      if(!drag||e.pointerId!==drag.id)return;
      if(e.pointerType!=='touch'&&!(e.buttons&1)){abandon();return;}
      if(!drag.ghost&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>7){
        if(!prefs.enableFill)return;
        drag.ghost=signal(e,drag.colour,'colour-ghost');
        try{document.body.setPointerCapture(e.pointerId);}catch{abandon();return;}
        // The pen dock and colour wheel stay open while a colour is dragged and after it lands (8.7).
        document.body.classList.add('dragging-colour');
      }
      if(drag.ghost){e.stopPropagation();drag.ghost.style.left=e.clientX+'px';drag.ghost.style.top=e.clientY+'px';e.preventDefault();}
    }
    function drop(e){
      if(!drag||e.pointerId!==drag.id)return;const value=drag;drag=null;
      document.body.classList.remove('dragging-colour');
      if(value.from.hasPointerCapture(e.pointerId))value.from.releasePointerCapture(e.pointerId);
      if(!value.ghost)return;e.preventDefault();e.stopPropagation();if(document.body.hasPointerCapture(e.pointerId))document.body.releasePointerCapture(e.pointerId);value.ghost.remove();suppressClick=true;setTimeout(()=>{suppressClick=false;},0);
      if(e.type==='pointercancel')return;
      const page=document.querySelector('.canvas-scroller').getBoundingClientRect();
      if(e.clientX<page.left||e.clientX>page.right||e.clientY<page.top||e.clientY>page.bottom)return;
      const point=api.point(e);if(!point)return;
      if(api.fill(point,value.colour)){
        const ring=signal(e,value.colour,'fill-ripple');setTimeout(()=>ring.remove(),600);
      }else api.toast('Drop the colour inside a closed outline.', 'hint');
    }
    function enableDrag(b,value,click){
      b.addEventListener('pointerdown',e=>grab(e,value()));
      b.addEventListener('click',e=>{if(suppressClick){e.preventDefault();e.stopImmediatePropagation();}},{capture:true});
      if(click)b.addEventListener('click',click);
    }
    window.addEventListener('pointermove',move,{capture:true,passive:false});
    for(const name of ['pointerup','pointercancel'])window.addEventListener(name,drop,{capture:true,passive:false});
    function abandon(){
      if(!drag)return;const value=drag;drag=null;value.ghost?.remove();document.body.classList.remove('dragging-colour');
      if(document.body.hasPointerCapture(value.id))document.body.releasePointerCapture(value.id);
      if(value.from.hasPointerCapture(value.id))value.from.releasePointerCapture(value.id);
    }
    window.addEventListener('pointerdown',e=>{if(drag?.id===e.pointerId)abandon();},true);
    window.addEventListener('lostpointercapture',e=>{if(drag?.id===e.pointerId&&!document.body.hasPointerCapture(e.pointerId)&&!drag.from.hasPointerCapture(e.pointerId))abandon();},true);
    window.addEventListener('blur',abandon);window.addEventListener('keydown',e=>{if(e.key==='Escape')abandon();},true);
    colours.forEach((c,i)=>{
      const b=document.createElement('button');b.type='button';b.dataset.colour=c;b.style.setProperty('--wheel-angle',(i*360/colours.length-90)+'deg');b.style.setProperty('--swatch',c);
      b.title=c;b.setAttribute('aria-label','Choose or drag '+c);disc.append(b);enableDrag(b,()=>c,()=>{choose(c);api.close();});
    });
    const centre=document.createElement('i');centre.className='wheel-centre';disc.append(centre);
    enableDrag(wheel,()=>app.inkTool==='highlighter'?activeColour():api.displayColour(activeColour()),e=>api.panel(e.currentTarget,panel));$('wheelPicker').oninput=e=>choose(e.target.value);
    document.querySelectorAll('.color-swatch').forEach(b=>enableDrag(b,()=>b.hasAttribute('data-highlight-color')?b.dataset.color:api.displayColour(b.dataset.color)));
    ['strokeSize','highlightOpacity','penStyle'].forEach(id=>{for(const ev of ['input','change'])$(id).addEventListener(ev,()=>requestAnimationFrame(preview));});
    // Guard contacts before canvas gesture handlers can turn a palm into a second finger.
    let penDown=false, penSeen=-Infinity, typical=0;const rejected=new Set();
    function penGuard(e){
      if(!e.target.closest?.('.canvas-scroller,#writingStrip')&&!rejected.has(e.pointerId)&&e.pointerType!=='pen')return;
      if(e.pointerType==='pen'){
        // A pen hovering above the glass is not writing, so only contact (or lifting) counts; otherwise every finger
        // touch while the pen is held near the screen would be ignored.
        const contact=e.type!=='pointermove'||e.buttons>0||e.pressure>0;
        if(e.type==='pointerdown')penDown=true;
        if(e.type==='pointerup'||e.type==='pointercancel')penDown=false;
        if(contact)penSeen=performance.now();
        return;
      }
      if(e.pointerType!=='touch')return;
      if(e.type==='pointerdown'&&app.palmRejection&&prefs.palmMode!=='off'){
        // Size is judged against the fingers this screen reports, not a fixed number: some touchscreens report a fingertip
        // as 60px or more, and a fixed limit made every finger count as a palm, so nothing scrolled or zoomed (5.19).
        const now=performance.now(), size=Math.max(e.width||0,e.height||0), strict=prefs.palmMode==='strict';
        const limit=Math.max(strict?120:170,typical*(strict?2.2:3));
        if(penDown&&now-penSeen>4000)penDown=false; // the pen left without a pointerup
        if(penDown||now-penSeen<prefs.palmDelay||size>=limit)rejected.add(e.pointerId);
        else if(size>0)typical=typical?typical*.8+size*.2:size;
      }
      if(rejected.has(e.pointerId)){e.preventDefault();e.stopImmediatePropagation();if(e.type==='pointerup'||e.type==='pointercancel')rejected.delete(e.pointerId);}
    }
    ['pointerdown','pointermove','pointerup','pointercancel'].forEach(type=>window.addEventListener(type,penGuard,{capture:true,passive:false}));
    window.addEventListener('blur',()=>{penDown=false;rejected.clear();});
    const overlay=document.createElement('canvas');overlay.className='laser-layer';overlay.hidden=true;document.querySelector('.workspace').append(overlay);
    const ctx=overlay.getContext('2d');let strokes=[],active=null,tick=0;
    function laserFrame(t){
      tick=0;const rect=overlay.getBoundingClientRect(),dpr=Math.min(2,window.devicePixelRatio||1);
      if(overlay.width!==Math.round(rect.width*dpr)||overlay.height!==Math.round(rect.height*dpr)){overlay.width=Math.round(rect.width*dpr);overlay.height=Math.round(rect.height*dpr);}
      ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,rect.width,rect.height);
      strokes=strokes.filter(stroke=>stroke===active||t-stroke.ended<prefs.laserTime);
      for(const stroke of strokes){
        const opacity=stroke===active?1:Math.max(0,1-(t-stroke.ended)/prefs.laserTime);
        // A glowing beam, drawn as layers rather than with a blur (smooth and cheap): a wide soft halo, a nearer halo, the
        // coloured core, and a white-hot centre. The trail is a curve through the midpoints of the smoothed samples.
        ctx.lineJoin=ctx.lineCap='round';
        const points=stroke.points.map(([x,y])=>[x-rect.left,y-rect.top]), last=points.at(-1), w=stroke.width;
        const layers=[[w*4.2,.05,stroke.colour],[w*2.6,.11,stroke.colour],[w*1.5,.24,stroke.colour],[w,.92,stroke.colour],[w*.34,.42,'#fff']];
        if(stroke.mode==='trail'&&points.length>1){
          const path=new Path2D();path.moveTo(points[0][0],points[0][1]);
          for(let i=1;i<points.length-1;i++)path.quadraticCurveTo(points[i][0],points[i][1],(points[i][0]+points[i+1][0])/2,(points[i][1]+points[i+1][1])/2);
          path.lineTo(last[0],last[1]);
          for(const [lineWidth,alpha,colour] of layers){ctx.globalAlpha=opacity*alpha;ctx.lineWidth=lineWidth;ctx.strokeStyle=colour;ctx.stroke(path);}
        }
        if(stroke.mode==='pointer'){
          for(const [lineWidth,alpha,colour] of layers){ctx.globalAlpha=opacity*alpha;ctx.fillStyle=colour;ctx.beginPath();ctx.arc(last[0],last[1],Math.max(2,lineWidth*.62),0,Math.PI*2);ctx.fill();}
        }
      }
      ctx.globalAlpha=1;
      if(strokes.some(s=>s!==active))tick=requestAnimationFrame(laserFrame);else if(!active)overlay.hidden=true;
    }
    function paintLaser(){if(!tick)tick=requestAnimationFrame(laserFrame);}
    const laserDot=document.createElement('i');laserDot.className='laser-hover';laserDot.hidden=true;
    document.body.append(laserDot);
    function showLaserHover(e){
      const visible=app.tool==='laser'&&!app.readOnly&&prefs.laserMode==='pointer'&&!active&&!e.buttons&&
        e.pointerType!=='touch'&&e.target.closest?.('.canvas-scroller')&&!e.target.closest('button,input,select');
      laserDot.hidden=!visible;
      if(visible){laserDot.style.left=e.clientX+'px';laserDot.style.top=e.clientY+'px';laserDot.style.color=prefs.laserColour;}
    }
    document.addEventListener('pointermove',showLaserHover,true);
    document.addEventListener('pointerout',e=>{if(!e.relatedTarget)laserDot.hidden=true;},true);
    window.addEventListener('blur',()=>{laserDot.hidden=true;});
    function laser(e){
      if(app.tool!=='laser'||app.readOnly||!e.target.closest?.('.canvas-scroller')&&!active)return;
      // With Fingers on Scroll (the default) a finger scrolls and zooms; only the pen and the mouse write with the laser.
      if(e.pointerType==='touch'&&app.penOnly&&!active)return;
      if(e.target.closest('button,input,select')&&!active)return;
      if(e.type==='pointerdown'&&e.button===0){
        e.preventDefault();e.stopImmediatePropagation();overlay.hidden=false;laserDot.hidden=true;active={id:e.pointerId,mode:prefs.laserMode,points:[[e.clientX,e.clientY]],colour:prefs.laserColour,ended:0};
        active.width=prefs.laserWidth;strokes.push(active);e.target.setPointerCapture?.(e.pointerId);paintLaser();
      }else if(active&&active.id===e.pointerId){e.preventDefault();e.stopImmediatePropagation();
        if(e.type==='pointermove'){
          if(active.mode==='pointer')active.points=[[e.clientX,e.clientY]];
          else for(const s of (e.getCoalescedEvents?.().length?e.getCoalescedEvents():[e])){
            // Every pen sample, eased toward the pen so small tremors do not show (as the pen's smoothing does).
            const last=active.points.at(-1);active.points.push([last[0]+(s.clientX-last[0])*.45,last[1]+(s.clientY-last[1])*.45]);
          }
        }else{
          if(active.mode!=='pointer')active.points.push([e.clientX,e.clientY]); // end exactly where the pen lifted
          active.ended=performance.now();active=null;
        }
        paintLaser();}
    }
    for(const type of ['pointerdown','pointermove','pointerup','pointercancel'])document.addEventListener(type,laser,true);
    preview();return {preview,choosePen};
  }
  window.NotesInkStudio={mount};
})();
