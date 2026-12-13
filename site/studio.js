(function () {
  'use strict';
  const key = '_notes-studio-v5';
  const activeNotebookHash = '#note=';
  const sizes = {a4:'A4 portrait',letter:'US Letter',phone:'Phone · 9:16',square:'Square',landscape:'A4 landscape',legacy:'Original · 4.6'};
  const {presets} = window.NotesPalette;
  const previousDock = ['select','pen','highlight','erase','text','shape','sticky','math','laser','undo','redo'];
  const previousDefaultDock = ['pen','erase','select','pan','more'];
  const previousDefaultMore = ['shape','math','text','highlight','sticky','laser','undo','redo'];
  const defaultDock = ['select','pen','erase','pan','text','shape','math','laser','undo','redo'];
  const defaultMore = [];
  function sameOrder(left, right) {
    return left.length === right.length && left.every((id, index) => id === right[index]);
  }
  const catalog = {
    select:['Select','select','selectMenuToggle'],pen:['Pen','pen','inkMenuToggle'],highlight:['Highlighter','highlight','highlighter'],
    erase:['Eraser','erase','eraserMenuToggle'],pan:['Scroll','hand','scroll'],shape:['Shapes','shapes','shapeMenuToggle'],
    text:['Text','text','text'],sticky:['Sticky note','sticky'],laser:['Laser','laser'],math:['Maths','equation','mathMenuToggle'],
    graph:['Graph','graph','openGraph'],equation:['Equation','equation','insertEquation'],table:['Table','table','insertTable'],
    actions:['Maths actions','spark','openMathActions'],image:['Image','image','insertImage'],zoom:['Zoom writing','zoom','studyWriting'],
    double:['Second notebook','split','openDoubleNote'],undo:['Undo','undo','undo'],redo:['Redo','redo','redo'],
    convert:['Convert','convert','toolbarConvert'],review:['Reveal working','read','studyReview',true],data:['Data plot','graph','[data-study="data"]',true],
    physics:['Physics','flask','[data-study="physics"]',true],chem:['Chemistry','flask','[data-study="chemistry"]',true],
    algebra:['Algebra','equation','algebraTool',true],more:['More','more']
  };
  function preferences() {
    let existing = {};
    try { existing = JSON.parse(localStorage.getItem(key) || '{}') || {}; } catch {}
    const valid = list => Array.isArray(list) ? Array.from(new Set(list.filter(id => Object.hasOwn(catalog,id)))) : null;
    const savedDock = valid(existing.dock);
    const savedMore = (valid(existing.more) || []).filter(id => id !== 'more' && !savedDock?.includes(id));
    const dockCustomized = existing.dockCustomized === true;
    // Upgrade users who still have either of the previous built-in layouts.
    // Preserve docks they explicitly arranged themselves.
    const legacyDefault = sameOrder(savedDock || [], previousDock) && !savedMore.length;
    const previousBuiltInDefault = sameOrder(savedDock || [], previousDefaultDock) && sameOrder(savedMore, previousDefaultMore);
    const useDefault = !savedDock || (!dockCustomized && (legacyDefault || previousBuiltInDefault));
    const dock = useDefault ? defaultDock.slice() : savedDock;
    const more = useDefault ? defaultMore.slice() : savedMore;
    return {pens:Array.isArray(existing.pens) ? existing.pens.slice(0,4) : [],
      palette:NotesPalette.choice, paletteEdition:2, customBase:NotesPalette.customBase,
      custom:Object.assign({},existing.custom,{values:Object.assign({},NotesPalette.initialCustom)}), dock,more,dockCustomized,
      paperSize:Object.hasOwn(sizes,existing.paperSize) ? existing.paperSize : 'a4',
      palmMode:['off','balanced','strict'].includes(existing.palmMode) ? existing.palmMode : 'balanced',
      palmDelay:[180,420,800].includes(+existing.palmDelay) ? +existing.palmDelay : 420,
      laserMode:existing.laserMode === 'pointer' ? 'pointer' : 'trail',laserTime:[500,1400,3100].includes(+existing.laserTime) ? +existing.laserTime : 1400,
      laserColour:/^#[0-9a-f]{6}$/i.test(existing.laserColour)?existing.laserColour:'#ee5348', laserWidth:Math.min(14,Math.max(2,+existing.laserWidth||4)),
      mutePrompts:existing.mutePrompts===true,toolPrompts:existing.toolPrompts!==false,actionPrompts:existing.actionPrompts!==false,
      enableFill:existing.enableFill !== false, shelfSort:['title','oldest'].includes(existing.shelfSort) ? existing.shelfSort : 'recent',
      shelfList:existing.shelfList === true, sticky:/^#[0-9a-f]{6}$/i.test(existing.sticky) ? existing.sticky : '#f8df89'};
  }
  function mount(api) {
    const {app,prefs,icon} = api, $=id=>document.getElementById(id);
    const elem=(tag,cls,txt)=>{const node=document.createElement(tag); if(cls)node.className=cls;if(txt!==undefined)node.textContent=txt;return node;};
    function button(name,action,kind,cls='') {
      const b=elem('button',cls); b.type='button';
      if(kind)b.append(icon(kind)); b.append(elem('span','',name)); b.addEventListener('click',action); return b;
    }
    const persist=()=>{try{localStorage.setItem(key,JSON.stringify(prefs));}catch{api.toast('Your settings could not be saved on this device.');}};
    let railFilter=false, railSignature='', beforeRead='pen', frame=0;
    function isHome(){return document.body.classList.contains('gallery-open');}
    /* Browser history. Every view has an address: #library, #library/pinned, #library/trash,
       #folder=<name>, #note=<id> and #note=<id>&page=<n>. Explicit navigation adds a history entry,
       so Back and Forward work; incidental changes (scrolling to another page) only update the address. */
    let restoring=false, pushPage=false;
    function route(){
      if(isHome()){const v=galleryState.view;return v==='folder'?'#folder='+encodeURIComponent(galleryState.folder):v==='all'?'#library':'#library/'+v;}
      const n=api.current();if(!n)return '#library';
      return activeNotebookHash+encodeURIComponent(n.id)+(n.layout!=='canvas'?'&page='+((app.pageIndex|0)+1):'');
    }
    function syncAddress(push){
      if(restoring)return;const hash=route();if(location.hash===hash)return;
      history[push?'pushState':'replaceState']({notes:true},'',location.pathname+location.search+hash);
    }
    function parseRoute(hash){
      if(hash.startsWith(activeNotebookHash)){
        const [idPart,pagePart]=hash.slice(activeNotebookHash.length).split('&page=');let id='';try{id=decodeURIComponent(idPart);}catch{}
        return {note:id,page:pagePart?Math.max(0,(parseInt(pagePart,10)||1)-1):null};
      }
      if(hash.startsWith('#folder=')){let folder='';try{folder=decodeURIComponent(hash.slice(8));}catch{}return {view:'folder',folder};}
      const m=hash.match(/^#library(?:\/(pinned|trash))?$/);return m?{view:m[1]||'all'}:null;
    }
    function applyRoute(r){
      restoring=true;
      try{
        const note=r?.note&&app.notes.find(item=>item.id===r.note);
        if(note){
          if(note!==api.current())api.activate(note);
          if(isHome())enter();
          if(r.page!=null&&r.page!==app.pageIndex)requestAnimationFrame(()=>{restoring=true;api.jump(r.page);markPage();restoring=false;});
          return;
        }
        if(!isHome())home({quiet:true});
        const view=r?.view==='folder'&&!app.folders.some(f=>f.name===r.folder)?'all':(r?.view||'all');
        switchView(view,view==='folder'?r.folder:'');
      }finally{restoring=false;}
    }
    function rememberActiveNotebook(){syncAddress(false);}
    function restoreActiveNotebook(){
      const r=parseRoute(location.hash);
      if(r)applyRoute(r);
      history.replaceState({notes:true},'',location.pathname+location.search+route());
    }
    addEventListener('popstate',()=>applyRoute(parseRoute(location.hash)));
    function findPages(query, bookmarked) {
      toggleRail(true);
      findPage.value = query;
      setRailFilter(bookmarked);
    }
    const library=NotesLibrary.create({api:{ ...api, findPages },app,prefs,icon,$,elem,button,persist,sizes,isHome,setFocus,syncAddress,closePanels});
    const {galleryState,art,home,enter,switchView,render}=library;
    function closePanels(){api.close();toggleRail(false, false);}
    const pageRows = new Map(), visibleThumbs = new Set();
    let currentRow;
    function markPage(){
      const nextRow = pageRows.get(app.pageIndex);
      if (nextRow !== currentRow) {
        currentRow?.removeAttribute('aria-current');
        nextRow?.setAttribute('aria-current', 'page');
        currentRow = nextRow;
      }
      if(!isHome()){syncAddress(pushPage);pushPage=false;}
    }
    // Buttons that jump to a page add a history entry; scrolling and swiping only update the address.
    for(const id of ['nextLeaf','previousLeaf','pageJumps'])$(id)?.addEventListener('click',()=>{pushPage=true;},true);
    let thumbObserver, railContentSignature='', railNote, searchFrame;
    const findPage = $('findPage');
    findPage.addEventListener('input', () => {
      cancelAnimationFrame(searchFrame);
      searchFrame = requestAnimationFrame(() => { $('railThumbs').scrollTop=0; rail(true); });
    });
    findPage.addEventListener('keydown', e => {
      if (e.key !== 'Enter' || e.isComposing) return;
      e.preventDefault();
      rail(false);
      $('railThumbs').querySelector('.thumb-jump')?.click();
    });
    function rail(force){
      const panel=$('pageRail'),note=api.current();if(panel.hidden||!note)return;
      if (note !== railNote) { findPage.value = ''; railNote = note; }
      const query = findPage.value.trim();
      const count=Math.ceil(note.pageHeight/1100);
      const marks=MathpadNotebook.bookmarkedPages(note.pageOptions,count);
      const sig=JSON.stringify([note.id,count,railFilter,app.readOnly,marks,query,query && MathpadNotebook.searchRevision(note)]);
      $('railAddPage').hidden=app.readOnly;
      if (!query) $('railPageCount').textContent=railFilter ? marks.length+' of '+count : count+(count===1?' page':' pages');
      if(!force&&sig===railSignature){
        if(note.updatedAt!==railContentSignature){
          railContentSignature=note.updatedAt;
          for (const preview of visibleThumbs) api.thumbnail(note,+preview.dataset.page,preview);
        }
        markPage();return;
      }
      const matches=query ? new Map(MathpadNotebook.pageMatches(note, query).map(hit => [hit.index,hit.snippet])) : null;
      railSignature=sig;railContentSignature=note.updatedAt;
      clearThumbs();
      const wrap=$('railThumbs'), scroll=wrap.scrollTop;
      wrap.replaceChildren();
      const height = Math.round(304*1100/NotesPaperGeometry.logicalWidth(note));
      function paint(preview) {
        visibleThumbs.add(preview);
        preview.width=304;
        preview.height=height;
        api.thumbnail(note,+preview.dataset.page,preview);
      }
      thumbObserver = typeof IntersectionObserver==='function'?new IntersectionObserver((entries,observer)=>{
        if(observer!==thumbObserver)return;
        for(const {target,isIntersecting} of entries) {
          if(isIntersecting) paint(target);
          else if(visibleThumbs.delete(target)) releasePreview(target);
        }
      },{root:wrap,rootMargin:'160px'}):null;
      for(let i=0;i<count;i++){
        const marked=!!note.pageOptions?.[i]?.bookmarked;
        if ((railFilter && !marked) || (matches && !matches.has(i))) continue;
        const row=elem('div','thumb-row');row.dataset.index=i;pageRows.set(i,row);
        const link=button('Page '+(i+1),()=>{pushPage=true;api.jump(i);markPage();if(window.innerWidth<650)toggleRail(false);},null,'thumb-jump');
        const preview=elem('canvas','thumb-paper');preview.dataset.page=i;preview.width=preview.height=1;preview.style.aspectRatio='304 / '+height;link.prepend(preview);
        const caption = matches?.get(i) || note.pageOptions?.[i]?.title;
        if (caption) {
          link.append(elem('span','thumb-caption',caption));
          link.setAttribute('aria-label','Page '+(i+1)+', '+caption);
        }
        const flag=button(marked?'Remove bookmark':'Bookmark page',()=>{
          api.bookmark(i,!marked);rail(true);
          (wrap.querySelector('.thumb-row[data-index="'+i+'"] .thumb-flag') || $('railMarks')).focus({preventScroll:true});
        },marked?'bookmark-fill':'bookmark','thumb-flag icon-button');
        flag.setAttribute('aria-pressed',String(marked));flag.setAttribute('aria-label',marked?'Remove bookmark from page '+(i+1):'Bookmark page '+(i+1));flag.disabled=app.readOnly;
        const grip=elem('span','thumb-grip');grip.append(icon('grip'));grip.title='Drag to move this page';grip.setAttribute('aria-hidden','true');
        row.append(link,flag);if(!app.readOnly&&!railFilter&&!query&&count>1)row.append(grip);wrap.append(row);if(thumbObserver)thumbObserver.observe(preview);else paint(preview);
      }
      if (query) {
        $('railPageCount').textContent = wrap.childElementCount+' of '+count;
        $('railLive').textContent = wrap.childElementCount+' matching pages';
      }
      if(!wrap.children.length)wrap.append(elem('p','shelf-empty',query ? 'No matches. Search typed notes, titles or PDF text, or enter #5 for page 5.' : 'No bookmarked pages.'));
      wrap.scrollTop=scroll;
      markPage();
    }
    function releasePreview(preview) {
      // Cancel stale async image draws, then release the backing store.
      preview.thumbnailGeneration = (preview.thumbnailGeneration || 0)+1;
      preview.width = preview.height = 1;
    }
    function clearThumbs() {
      thumbObserver?.disconnect();
      thumbObserver = null;
      visibleThumbs.forEach(releasePreview);
      visibleThumbs.clear();
      pageRows.clear();
    }
    function toggleRail(show, resize = true) {
      const panel=$('pageRail'), trigger=$('showPages');
      if (!show && panel.contains(document.activeElement) && !trigger.hidden) trigger.focus({preventScroll:true});
      const changed = panel.hidden === show;
      panel.inert = panel.hidden = !show;
      trigger.setAttribute('aria-expanded', String(show));
      if (show) rail(true);
      else if(changed) clearThumbs();
      if (changed && resize && !isHome()) api.resize();
    }
    $('showPages').onclick=event=>{
      const show=$('pageRail').hidden;
      toggleRail(show);
      if (!show) return;
      const current=$('railThumbs').querySelector('[aria-current="page"] .thumb-jump');
      current?.scrollIntoView({block:'nearest',inline:'nearest'});
      if (event.detail===0) (current || $('railAll')).focus({preventScroll:true});
    };
    $('hidePages').onclick=()=>toggleRail(false);
    $('railAddPage').onclick=()=>{
      pushPage=true;
      findPage.value='';
      $('addPage').click();
      if (railFilter) setRailFilter(false);
      rail(true);
      $('railThumbs').lastElementChild?.scrollIntoView({block:'nearest',inline:'nearest'});
    };
    $('railAll').onclick=()=>setRailFilter(false);$('railMarks').onclick=()=>setRailFilter(true);
    function setRailFilter(on){
      railFilter=on;$('railAll').setAttribute('aria-pressed',String(!on));$('railMarks').setAttribute('aria-pressed',String(on));
      $('railThumbs').scrollTop=0;
      rail(true);
    }
    /* Reorder pages. Drag a thumbnail with a mouse, drag its grip with a finger or pen (the rest of the
       thumbnail still scrolls the panel), or press Alt+↑ / Alt+↓ on a focused thumbnail. */
    let thumbDrag=null,suppressThumbClick=false;
    const thumbRows=()=>[...$('railThumbs').querySelectorAll('.thumb-row')];
    function dropAt(y){for(const row of thumbRows()){if(row===thumbDrag?.row)continue;const r=row.getBoundingClientRect();if(y<r.top+r.height/2)return +row.dataset.index;}const last=thumbRows().at(-1);return last?+last.dataset.index+1:0;}
    function showDrop(index){const list=thumbRows();list.forEach(row=>{row.classList.toggle('drop-before',+row.dataset.index===index);row.classList.remove('drop-after');});const last=list.at(-1);if(last&&index>+last.dataset.index)last.classList.add('drop-after');}
    function reorder(from,to){
      if(!api.movePage(from,to))return;
      $('railLive').textContent='Page '+(from+1)+' moved to page '+(to+1)+'.';
      rail(true);requestAnimationFrame(()=>$('railThumbs').querySelector('.thumb-row[data-index="'+to+'"] .thumb-jump')?.focus());
    }
    function startThumbDrag(){thumbDrag.live=true;thumbDrag.row.classList.add('is-dragging');$('railThumbs').classList.add('is-reordering');try{thumbDrag.row.setPointerCapture(thumbDrag.id);}catch{}}
    function endThumbDrag(commit){
      const d=thumbDrag;thumbDrag=null;if(!d)return;
      $('railThumbs').classList.remove('is-reordering');thumbRows().forEach(row=>{row.classList.remove('drop-before','drop-after','is-dragging');row.style.translate='';});
      if(!d.live)return;suppressThumbClick=true;setTimeout(()=>{suppressThumbClick=false;},0);
      if(commit&&d.to!=null){const to=d.to>d.from?d.to-1:d.to;if(to!==d.from)reorder(d.from,to);}
    }
    $('railThumbs').addEventListener('pointerdown',e=>{
      const row=e.target.closest('.thumb-row');
      if(!row||e.button>0||app.readOnly||railFilter||findPage.value.trim()||e.target.closest('.thumb-flag'))return;
      const grip=!!e.target.closest('.thumb-grip');if(e.pointerType!=='mouse'&&!grip)return;
      thumbDrag={row,from:+row.dataset.index,id:e.pointerId,x:e.clientX,y:e.clientY,live:false,to:null};
      if(grip){e.preventDefault();startThumbDrag();}
    });
    addEventListener('pointermove',e=>{
      if(!thumbDrag||e.pointerId!==thumbDrag.id)return;
      if(!thumbDrag.live){if(Math.hypot(e.clientX-thumbDrag.x,e.clientY-thumbDrag.y)<6)return;startThumbDrag();}
      e.preventDefault();const wrap=$('railThumbs'),box=wrap.getBoundingClientRect();
      if(e.clientY<box.top+36)wrap.scrollTop-=12;else if(e.clientY>box.bottom-36)wrap.scrollTop+=12;
      thumbDrag.row.style.translate='0 '+(e.clientY-thumbDrag.y)+'px';showDrop(thumbDrag.to=dropAt(e.clientY));
    },{passive:false});
    addEventListener('pointerup',e=>{if(thumbDrag&&e.pointerId===thumbDrag.id)endThumbDrag(true);});
    addEventListener('pointercancel',e=>{if(thumbDrag&&e.pointerId===thumbDrag.id)endThumbDrag(false);});
    $('railThumbs').addEventListener('click',e=>{if(suppressThumbClick){e.preventDefault();e.stopPropagation();}},true);
    $('railThumbs').addEventListener('keydown',e=>{
      const row=e.target.closest('.thumb-row');if(!row||!e.altKey||!['ArrowUp','ArrowDown'].includes(e.key)||app.readOnly||railFilter||findPage.value.trim())return;
      e.preventDefault();const from=+row.dataset.index;reorder(from,from+(e.key==='ArrowUp'?-1:1));
    });
    function readOnly(value){
      if(value){api.finish();api.clearEdit();beforeRead=app.tool;api.pick('scroll');}
      app.readLayout=null;app.readOnly=value;api.prompts();document.body.classList.toggle('reading-only',value);$('noteTitle').readOnly=value;
      $('readingMode').setAttribute('aria-pressed',String(value));$('readingMode').title=value?'Return to writing':'Read only';
      if(!value)api.pick(beforeRead==='laser'?'pen':beforeRead);api.resize();rail(true);
      // The pill shows the state for as long as it lasts; a toast would only flash it.
      $('readingPill').hidden=!value;
    }
    function setFocus(on,focusCanvas=true){
      if(document.body.classList.contains('writing-focus-mode')===on)return;
      api.close();document.body.classList.toggle('writing-focus-mode',on);$('exitWritingFocus').hidden=!on;
      if(on)toggleRail(false);
      requestAnimationFrame(()=>{api.resize();if(focusCanvas)api.focusCanvas();});
    }
    $('writingFocusMode').onclick=()=>setFocus(true);$('exitWritingFocus').onclick=()=>setFocus(false);
    document.addEventListener('keydown',e=>{if(e.key==='Escape'&&document.body.classList.contains('writing-focus-mode')&&!document.querySelector('dialog[open],.panel:not([hidden])')&&!e.target.closest('input,textarea,[contenteditable=true]')){e.preventDefault();e.stopImmediatePropagation();setFocus(false);}},true);
    $('readingMode').onclick=()=>readOnly(!app.readOnly);
    $('readingEdit').onclick=()=>{readOnly(false);api.focusCanvas();};
    // Reading hides the header like Focus does, so the pill carries the page number, a way back to the Library and Edit.
    $('readingLibrary').onclick=()=>$('returnGallery').click();
    new MutationObserver(()=>{$('readingPage').textContent=$('pagePositionLabel').textContent;}).observe($('pagePositionLabel'),{childList:true,characterData:true,subtree:true});
    $('readingPage').textContent=$('pagePositionLabel').textContent;
    document.addEventListener('keydown',e=>{if(e.key==='Escape'&&app.readOnly&&!document.body.classList.contains('gallery-open')&&!document.querySelector('dialog[open],.panel:not([hidden])')&&!e.target.closest('input,textarea,[contenteditable=true]')){e.preventDefault();readOnly(false);api.focusCanvas();}});
    const version=document.querySelector('.version-entry strong')?.textContent||'';
    const versionChips=[...document.querySelectorAll('.version-chip')];
    const versionTab=document.querySelector('[data-guide="guideVersions"]');
    const seenKey='_notes-seen-version';
    let hasUpdate=true;
    try {
      const seen=localStorage.getItem(seenKey);
      hasUpdate=seen!==version;
    } catch {}
    function markVersion(read) {
      versionChips.forEach(chip=>{
        chip.classList.toggle('has-update', !read);
        chip.title=read?'Version history':'What’s new in '+version;
        chip.setAttribute('aria-label', read?'Version history, '+version:'New version '+version+'. Open version history');
      });
    }
    versionChips.forEach(chip=>{
      chip.querySelector('span').textContent=version;
      chip.onclick=()=>{$('openGuide').click();versionTab?.click();};
    });
    markVersion(!hasUpdate);
    if (hasUpdate && versionTab) {
      const guide=$('guideDialog');
      const seenObserver=new MutationObserver(()=>{
        if (!guide.open || versionTab.getAttribute('aria-selected')!=='true') return;
        markVersion(true);
        try { localStorage.setItem(seenKey,version); } catch {}
        seenObserver.disconnect();
      });
      seenObserver.observe(guide,{attributes:true,attributeFilter:['open']});
      seenObserver.observe(versionTab,{attributes:true,attributeFilter:['aria-selected']});
    }
    function noteChanged(){if(app.readOnly)readOnly(false);const n=api.current();if(n){
        const jacket=art(n);$('mastCover').replaceChildren(jacket);
        const colours={estuary:'#52665a',orrery:'#4e526b',contour:'#886947',herbarium:'#73483e',solid:n.cover?.colour||'#9c5840',upload:'#575754'};
        document.querySelector('.workspace').style.setProperty('--binding',colours[jacket.className.split('jacket-')[1]]||'#6e5946');
      }$('showPages').hidden=n?.layout==='canvas';if(n?.layout==='canvas')toggleRail(false);railSignature='';if(!isHome())document.title=api.name(n)+' · _notes';}
    function refresh(){if(frame)return;frame=requestAnimationFrame(()=>{frame=0;render();rail(false);});}
    const bar=window.NotesToolbar.mount({api,app,prefs,catalog,defaultDock,persist,elem,button,sameOrder});
    const toolChanged=bar.toolChanged;
    function group(label,ids){
      const first=$(ids[0])?.closest('.setting-row')||$(ids[0]);if(!first)return;
      const details=elem('details','setting-group'),summary=elem('summary','',label);details.append(summary);first.before(details);
      ids.forEach(id=>{const el=$(id);if(!el)return;const row=el.closest('.setting-row')||el;
        const next=row.nextElementSibling;details.append(row);if(next?.classList.contains('setting-note'))details.append(next);});
    }
    group('Toolbar',['toolbarPosition','writingHand','dockOpposite','dockAutoOpen','dockLabels','finderKeyEnabled','arrangeDock','resetWorkspace']);
    group('Paper and page behaviour',['visiblePageNumbers','interfaceMotion']);
    group('Pen feel and touch',['fingerMode','smoothInk','strokeStabilizer','holdShape','holdDelay']);
    group('Grid and shape aids',['gridSnap','gridDivisions','showSnapMarker','resetSnapping','geometryTools','rightAngleSnap','lineAxisLock']);
    group('Colour drop and laser',['enableFill','laserMode','laserTime']);group('Placement and page memory',['insertPlacement','rememberPage']);
    const settingsBody=document.querySelector('.settings-body'), sectionPane=elem('div','settings-pane');
    sectionPane.id='settingsPane';
    settingsBody.append(sectionPane);
    [...settingsBody.querySelectorAll(':scope>fieldset,:scope>#settingsNoMatches,:scope>#resetAllPreferences')].forEach(n=>sectionPane.append(n));
    const appearance={}, html=document.documentElement;
    const customDefaults={light:{accent:'#a34832',board:'#e9e5dc',paper:'#fffdf7',panel:'#faf8f2'},dark:{accent:'#f5ab89',board:'#242321',paper:'#302c29',panel:'#252321'}};
    function luminance(hex){
      const c=hex.slice(1).match(/../g).map(a=>parseInt(a,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
      return c[0]*.2126+c[1]*.7152+c[2]*.0722;
    }
    function ratio(x,y){const a=luminance(x),b=luminance(y);return (Math.max(a,b)+.05)/(Math.min(a,b)+.05);}
    const readable=c=>ratio('#151717',c)>ratio('#ffffff',c)?'#151717':'#ffffff';
    function blend(a,b,t){return '#'+[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*(1-t)+parseInt(b.slice(i,i+2),16)*t).toString(16).padStart(2,'0')).join('');}
    function legible(c,bg,limit){
      const target=readable(bg);
      for(let i=0;i<10&&ratio(c,bg)<limit;i++)c=blend(c,target,.2);
      return c;
    }
    function customValues(){
      const defaults=customDefaults[prefs.customBase],saved=prefs.custom.values,value={};
      for(const k of Object.keys(defaults))value[k]=/^#[0-9a-f]{6}$/i.test(saved[k])?saved[k]:defaults[k];return value;
    }
    function customPaint(){
      const v=customValues();app.darkMode=NotesPalette.apply('custom',v.panel)==='dark';
      const ink=readable(v.panel),accentText=legible(v.accent,v.panel,4.5), paperInk=readable(v.paper);
      const primary=legible(v.accent,v.panel,3);
      const values={'--primary':primary,'--primary-hover':blend(primary,ink,.12),'--primary-ink':readable(primary),'--iris':accentText,
        '--focus-ring':accentText,'--iris-soft':blend(v.panel,primary,.17),'--iris-hover':blend(v.panel,primary,.26),'--iris-line':blend(v.panel,primary,.56),
        '--board':v.board,'--paper':v.paper,'--panel':v.panel,'--chrome':v.panel,'--background':v.panel,'--gallery-ground':v.panel,
        '--ink':ink,'--paper-ink':paperInk,'--muted':blend(v.panel,ink,.79),'--quiet':blend(v.panel,ink,.7),'--field':blend(v.panel,ink,.04),
        '--surface-muted':blend(v.panel,ink,.075),'--hover':blend(v.panel,ink,.12),'--line':blend(v.panel,ink,.24),
        '--paper-grid':blend(v.paper,paperInk,.15),'--paper-dots':blend(v.paper,paperInk,.3)};
      for(const [k,value] of Object.entries(values))if(appearance[k]!==value){html.style.setProperty(k,value);appearance[k]=value;}
      app.paperDark=NotesPalette.darkPaper(v.paper);document.querySelector('meta[name=theme-color]').content=v.panel;
      return v;
    }
    let paintFrame=0,paintTimer=0,dirty=false;
    function previewPalette(values){
      const sample=$('customSample');
      for(const token of ['paper','board','panel','accent'])sample.style.setProperty('--sample-'+token,values[token]);
      sample.style.setProperty('--sample-ink',readable(values.paper));
    }
    function queuePalette(){
      clearTimeout(paintTimer);paintTimer=setTimeout(flushPicker,190);
    }
    function flushPicker(){
      if(!dirty)return;dirty=false;clearTimeout(paintTimer);
      if(paintFrame)cancelAnimationFrame(paintFrame);paintFrame=0;
      if(prefs.palette==='custom')previewPalette(customPaint());
      persist();refreshPaper();
    }
    function refreshPaper(){api.repaint();railSignature='';rail(true);}
    function theme(){
      if(paintFrame){cancelAnimationFrame(paintFrame);paintFrame=0;}
      const custom=prefs.palette==='custom';
      if(!custom)app.darkMode=NotesPalette.apply(prefs.palette)==='dark';
      if(custom){
        const values=customPaint();previewPalette(values);$('customPalette').querySelectorAll('input').forEach(input=>{if(input.value!==values[input.dataset.custom])input.value=values[input.dataset.custom];});
      }else{
        for(const k of Object.keys(appearance)){html.style.removeProperty(k);delete appearance[k];}
        const style=getComputedStyle(html),paper=style.getPropertyValue('--paper').trim();
        app.paperDark=/^#[0-9a-f]{6}$/i.test(paper)?NotesPalette.darkPaper(paper):app.darkMode;
        document.querySelector('meta[name=theme-color]').content=style.getPropertyValue('--chrome').trim();
      }
      $('customPalette').hidden=!custom;
      $('activePaletteName').textContent=presets[prefs.palette]?.[0]||'Custom';
      document.querySelectorAll('[data-theme-choice]').forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.themeChoice===prefs.palette)));
    }
    for(const id of [...Object.keys(presets).slice(0,7),'custom',...Object.keys(presets).slice(7)]){
      const [label,base,tone]=presets[id]||['Custom','paper','light'];
      const b=button(label,()=>{
        flushPicker();
        if(id==='custom'&&!Object.keys(prefs.custom.values).length){
          const css=getComputedStyle(html);
          prefs.customBase=app.darkMode?'dark':'light';
          for(const [name,token] of Object.entries({accent:'--primary',paper:'--paper',panel:'--panel',board:'--board'})){
            const value=css.getPropertyValue(token).trim();if(/^#[a-f0-9]{6}$/i.test(value))prefs.custom.values[name]=value;
          }
        }
        prefs.palette=id;persist();theme();refreshPaper();
      },null,'palette-tile');b.dataset.themeChoice=id;
      if(id==='custom')b.prepend(icon('sliders'));else{const mini=elem('i','mini-workspace');mini.dataset.previewPalette=base;mini.dataset.previewTone=tone;mini.append(elem('i'));b.prepend(mini);}
      const extra=Object.keys(presets).indexOf(id)>=7;
      $(extra?'moreThemePresets':'themePresets').append(b);if(extra&&prefs.palette===id)$('extraPalettes').open=true;
    }
    for(const [id,label] of Object.entries({accent:'Accent',paper:'Paper',panel:'Interface',board:'Canvas'})){
      const row=elem('label','',label),input=elem('input');input.type='color';input.dataset.custom=id;row.append(input);$('customPalette').append(row);
      input.oninput=()=>{
        dirty=true;
        prefs.custom.values[id]=input.value;
        if(!paintFrame)paintFrame=requestAnimationFrame(()=>{paintFrame=0;previewPalette(customValues());});
        queuePalette();
      };input.onchange=queuePalette;input.onblur=flushPicker;
    }
    $('settingsDialog').addEventListener('close',flushPicker);window.addEventListener('pagehide',flushPicker);document.addEventListener('visibilitychange',()=>{if(document.hidden)flushPicker();});
    function syncPrompts(){
      for(const id of ['mutePrompts','toolPrompts','actionPrompts'])$(id).checked=!!prefs[id];
      for(const id of ['toolPrompts','actionPrompts','pageIntroEnabled'])$(id).disabled=prefs.mutePrompts;
      document.body.classList.toggle('hide-tool-prompts',prefs.mutePrompts||!prefs.toolPrompts);
      const toast=$('toast');if(['tool','hint'].includes(toast.dataset.kind)&&(prefs.mutePrompts||!prefs.toolPrompts)||toast.dataset.kind==='action'&&(prefs.mutePrompts||!prefs.actionPrompts))toast.classList.remove('visible');
      syncToolTitles();api.prompts();
    }
    for(const id of ['mutePrompts','toolPrompts','actionPrompts'])$(id).onchange=e=>{prefs[id]=e.target.checked;persist();syncPrompts();};
    function placeNotice(){
      const toast=$('toast');if(!toast.classList.contains('visible'))return;
      const mast=document.querySelector('.notebook-mast'),margin=12;
      const top=isHome()?margin:mast.getBoundingClientRect().bottom+margin, bottom=innerHeight-toast.offsetHeight-margin;
      const left=margin,right=Math.max(left,innerWidth-toast.offsetWidth-margin),centre=(left+right)/2;
      const blocked=[...document.querySelectorAll('.toolbar,#activeToolDock,#textMiniDock,.page-rail,.panel[aria-label],#writingStrip')].filter(el=>!el.hidden&&el.offsetWidth&&el.offsetHeight).map(el=>el.getBoundingClientRect());
      const points=[[right,top],[left,top],[right,bottom],[left,bottom],[centre,top],[centre,bottom]];
      const area=([x,y])=>blocked.reduce((sum,r)=>sum+Math.max(0,Math.min(x+toast.offsetWidth+6,r.right)-Math.max(x-6,r.left))*Math.max(0,Math.min(y+toast.offsetHeight+6,r.bottom)-Math.max(y-6,r.top)),0);
      points.sort((a,b)=>area(a)-area(b));toast.style.left=points[0][0]+'px';toast.style.top=points[0][1]+'px';
    }
    window.addEventListener('resize',placeNotice);
    function syncToolTitles(){
      const muted=prefs.mutePrompts||!prefs.toolPrompts;
      document.querySelectorAll('#floatingTools [title],#floatingTools [data-tool-tip],#pageIntro [title],#pageIntro [data-tool-tip]').forEach(el=>{
        if(muted&&el.title){el.dataset.toolTip=el.title;el.removeAttribute('title');}
        else if(!muted&&el.dataset.toolTip){if(!el.title)el.title=el.dataset.toolTip;delete el.dataset.toolTip;}
      });
    }
    let titleFrame=0;
    new MutationObserver(()=>{if(!titleFrame)titleFrame=requestAnimationFrame(()=>{titleFrame=0;syncToolTitles();});}).observe($('floatingTools'),{attributes:true,attributeFilter:['title'],childList:true,subtree:true});
    new ResizeObserver(entries=>{
      const height=entries[0].target.offsetHeight;
      if(height&&['top','bottom'].includes(app.toolbarPosition))$('floatingTools').style.setProperty('--main-dock-height',height+'px');
    }).observe($('floatingTools').querySelector('.toolbar'));
    const noticeObserver=new ResizeObserver(placeNotice);['activeToolDock','floatingTools','pageRail','writingStrip'].forEach(id=>noticeObserver.observe($(id)));
    $('laserWidth').value=prefs.laserWidth;$('laserWidth').oninput=e=>{prefs.laserWidth=+e.target.value;};$('laserWidth').onchange=persist;
    $('laserColour').value=prefs.laserColour;$('laserColour').oninput=e=>{prefs.laserColour=e.target.value;};$('laserColour').onchange=persist;
    function settings(){syncPrompts();for(const id of ['palmMode','palmDelay','laserMode','laserTime','enableFill','defaultPaperSize']){
      const el=$(id),val=prefs[id==='defaultPaperSize'?'paperSize':id];if(el.type==='checkbox')el.checked=val;else el.value=val;
    }theme();}
    for(const id of ['palmMode','palmDelay','laserMode','laserTime','enableFill','defaultPaperSize'])$(id).onchange=e=>{
      prefs[id==='defaultPaperSize'?'paperSize':id]=e.target.type==='checkbox'?e.target.checked:['palmDelay','laserTime'].includes(id)?Number(e.target.value):e.target.value;persist();
    };
    $('resetAllPreferences').onclick=async()=>{if(!await api.confirm('Reset all settings?','Restore the default theme, writing preferences and tool arrangement. Your notebooks and pages are kept.','Reset settings'))return;api.flush();localStorage.removeItem(key);api.reset();location.reload();};
    for(const [a,b] of [['laserQuickMode','laserMode'],['laserQuickTime','laserTime']]){
      $(a).value=prefs[b];$(a).onchange=e=>{$(b).value=e.target.value;$(b).dispatchEvent(new Event('change',{bubbles:true}));};
      $(b).addEventListener('change',()=>{$(a).value=prefs[b];});
    }
    document.addEventListener('keydown', e => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey || e.key.toLowerCase() !== 'f' ||
          document.querySelector('dialog[open]') || e.target.closest('textarea,[contenteditable="true"]')) return;
      if (!isHome() && api.current()?.layout === 'canvas') return;
      e.preventDefault();
      if (!isHome()) toggleRail(true);
      const field = isHome() ? $('librarySearch') : findPage;
      field.focus(); field.select();
    }, true);
    const brush=window.NotesInkStudio.mount(Object.assign({prefs,persist},api));
    document.addEventListener('keydown',e=>{
      if(document.querySelector('dialog[open]')||e.ctrlKey||e.altKey||e.metaKey)return;
      if(isHome()&&e.key==='/'&&!e.target.closest('input,textarea')){e.preventDefault();e.stopImmediatePropagation();$('librarySearch').focus();}
      else if(!isHome()&&e.key==='Escape'&&!e.target.closest('input,textarea')&&!$('pageRail').hidden){toggleRail(false);}
    },true);
    // Offline: the service worker keeps the app's own files (not your notebooks) so _notes opens without a connection.
    if('serviceWorker' in navigator&&/^https?:$/.test(location.protocol)){const register=()=>navigator.serviceWorker.register('./sw.js').catch(()=>{});if(document.readyState==='complete')register();else addEventListener('load',register,{once:true});}
    // On phones Read, Find an action and Settings live in the notebook menu, so the title has room.
    // Use the same zoom controls in the header or the notebook menu.
    const wideDesk=matchMedia('(min-width: 1240px) and (min-height: 560px)');
    function placeZoom(){
      const quick=$('quickZoom'), menu=$('menuZoom'), zoom=$('canvasZoom');
      const focused=zoom.contains(document.activeElement)?document.activeElement:null;
      (wideDesk.matches?quick:menu).append(zoom);
      quick.hidden=!wideDesk.matches;
      menu.hidden=wideDesk.matches;
      if(focused) (focused.getClientRects().length?focused:$('currentNoteOptions')).focus({preventScroll:true});
    }
    wideDesk.addEventListener('change',placeZoom);
    placeZoom();
    $('menuRead').onclick=()=>{api.close();readOnly(true);};$('menuFind').onclick=()=>{api.close();$('findAction').click();};$('menuSettings').onclick=()=>{api.close();api.settings();};
    $('quickInk').onclick=e=>api.panel(e.currentTarget,$('quickInkPanel'));$('fastWords').onclick=()=>{api.close();api.quick('text');};$('fastMath').onclick=()=>{api.close();api.quick('math');};
    bar.render();settings();persist();document.querySelector('.app-shell').inert=true;render();restoreActiveNotebook();
    return {home,enter,refresh,rail,markPage,theme,settings,placeNotice,noteChanged,toolChanged,penPreview:brush.preview,choosePen:brush.choosePen,
      rememberActiveNotebook};
  }
  window.NotesStudio={preferences,mount,save:function(prefs){try{localStorage.setItem(key,JSON.stringify(prefs));}catch{}}};
})();
