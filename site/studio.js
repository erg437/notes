(function () {
  'use strict';
  const key = '_notes-studio-v5';
  const activeNotebookHash = '#note=';
  const sizes = {a4:'A4 portrait',letter:'US Letter',phone:'Phone · 9:16',square:'Square',landscape:'A4 landscape',legacy:'Original · 4.6'};
  const covers = {estuary:'Estuary',orrery:'Orrery',contour:'Contour',herbarium:'Herbarium',solid:'Solid colour'};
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
    return {palette:NotesPalette.choice, paletteEdition:2, customBase:NotesPalette.customBase,
      custom:Object.assign({},existing.custom,{values:Object.assign({},NotesPalette.initialCustom)}), dock,more,dockCustomized,
      paperSize:Object.hasOwn(sizes,existing.paperSize) ? existing.paperSize : 'a4',
      palmMode:['off','balanced','strict'].includes(existing.palmMode) ? existing.palmMode : 'balanced',
      palmDelay:[180,420,800].includes(+existing.palmDelay) ? +existing.palmDelay : 420,
      laserMode:existing.laserMode === 'pointer' ? 'pointer' : 'trail',laserTime:[500,1400,3100].includes(+existing.laserTime) ? +existing.laserTime : 1400,
      laserColour:/^#[0-9a-f]{6}$/i.test(existing.laserColour)?existing.laserColour:'#ee5348',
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
    const gallery=$('gallery'), galleryState={view:'all',folder:'',cover:null,edit:null,trash:false};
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
    function art(note) {
      const choices=Object.keys(covers).filter(k=>k!=='solid');
      const seed=Array.from(note.id||'').reduce((n,c)=>(n*33+c.charCodeAt(0))>>>0,0);
      const value=note.cover||{}, name=Object.hasOwn(covers,value.kind)||value.kind==='upload' ? value.kind : choices[seed%choices.length];
      const node=elem('span','book-art jacket-'+name);
      if(name==='solid')node.style.backgroundColor=/^#[0-9a-f]{6}$/i.test(value.colour)?value.colour:'#a35d48';
      else {
        const img=elem('img');img.alt='';img.draggable=false;img.loading='lazy';img.src=name==='upload'&&/^data:image\/(jpeg|png|webp);base64,/i.test(value.image||'')?value.image:'./covers/'+(name==='upload'?'estuary':name)+'.webp';
        node.append(img);
      }
      return node;
    }
    function closePanels(){api.close(); $('pageRail').hidden=true; $('showPages').setAttribute('aria-expanded','false');}
    function bookOnShelf(id){return $('shelfItems').querySelector('[data-shelf-id="'+CSS.escape(String(id))+'"] .book-art');}
    function coverRect(el){if(!el||!el.offsetWidth)return null;const rect=el.getBoundingClientRect();return rect.bottom>0&&rect.top<innerHeight&&rect.left<innerWidth?rect:null;}
    let flyingCover=null;
    function carryCover(note,from,to){
      flyingCover?.remove();flyingCover=null;
      if(!note||!from||!to||!app.interfaceMotion||matchMedia('(prefers-reduced-motion:reduce)').matches||Math.abs(from.left-to.left)+Math.abs(from.top-to.top)<22)return;
      const cover=art(note);flyingCover=cover;cover.classList.add('travelling-cover');cover.setAttribute('aria-hidden','true');
      Object.assign(cover.style,{width:from.width+'px',height:from.height+'px',left:from.left+'px',top:from.top+'px'});document.body.append(cover);
      const animation=cover.animate([{transform:'translate(0,0) scale(1) rotate(0)',opacity:1},{transform:'translate('+(to.left-from.left)+'px,'+(to.top-from.top)+'px) scale('+to.width/from.width+','+to.height/from.height+') rotate(-2deg)',opacity:.94}],{duration:330,easing:'cubic-bezier(.22,.75,.25,1)',fill:'forwards'});
      animation.onfinish=()=>{cover.remove();if(flyingCover===cover)flyingCover=null;};
    }
    function home(options={}) {
      if(isHome()){render();syncAddress(false);return;}
      const quiet=options.quiet===true;
      document.body.classList.toggle('gallery-arriving',!quiet);
      const note=api.current(),from=coverRect($('mastCover'));setFocus(false,false);
      api.finish();api.remember();api.close();api.flush();closePanels();
      document.body.classList.add('gallery-open');document.querySelector('.app-shell').inert=true;
      gallery.hidden=false; document.title='_notes · Your notebooks'; render();syncAddress(!options.quiet);if(!quiet)carryCover(note,from,coverRect(bookOnShelf(note.id)));
      requestAnimationFrame(()=>{$('shelfTitle').setAttribute('tabindex','-1');$(options.search?'librarySearch':'shelfTitle').focus({preventScroll:true});});
    }
    function enter() {
      api.close();
      app.dockOpen = false;
      api.docks();
      document.body.classList.remove('gallery-open','gallery-arriving');gallery.hidden=true;
      syncAddress(true);
      document.querySelector('.app-shell').inert=false;document.title=api.name(api.current())+' · _notes';
      requestAnimationFrame(()=>{api.resize();api.focusCanvas();});
    }
    function openNote(note){const from=coverRect(bookOnShelf(note.id));api.activate(note);enter();carryCover(note,from,coverRect($('mastCover')));}
    function switchView(view,folder='') {
      galleryState.view=view; galleryState.folder=folder;app.folderFilter=view==='folder'?folder:'';
      $('librarySearch').value='';render();syncAddress(true);
    }
    function noteTile(note) {
      const tile=elem('article','shelf-tile');tile.dataset.shelfId=note.id;
      const open=button(api.name(note),()=>openNote(note),null,'book-cover-button');
      open.replaceChildren(art(note));open.setAttribute('aria-label','Open '+api.name(note));
      if(note.pinned)open.append(icon('pin','tile-pin'));
      const line=elem('div','tile-title');line.append(button(api.name(note),()=>openNote(note),null,'note-open-title'));
      const more=button('Notebook options',e=>api.noteOptions(note,e.currentTarget),'more','tile-more icon-button');
      more.title='Options for '+api.name(note);line.append(more);
      const count=Math.max(1,Math.ceil(note.pageHeight/1100));
      const sub=elem('p','tile-meta',note.layout==='canvas'?'Infinite canvas':count+' '+(count===1?'page':'pages'));
      sub.append(elem('span','','·'),document.createTextNode(api.date(note.updatedAt)));
      tile.append(open,line,sub);return tile;
    }
    const shelfTiles=new Map();
    function renderShelf(area,notes){
      const live=new Set(notes.map(n=>n.id));
      for(const [id,entry] of shelfTiles)if(!live.has(id)){entry.tile.remove();shelfTiles.delete(id);}
      for(const child of [...area.children])if(!child.dataset.shelfId)child.remove();
      notes.forEach((note,index)=>{
        const signature=[note.title,note.pinned,note.updatedAt,note.layout,note.pageHeight,note.cover,api.date(note.updatedAt)];
        let entry=shelfTiles.get(note.id);
        if(!entry||entry.note!==note||signature.some((value,i)=>value!==entry.signature[i])){
          const tile=noteTile(note);entry?.tile.replaceWith(tile);
          entry={tile,signature,note};shelfTiles.set(note.id,entry);
        }
        if(area.children[index]!==entry.tile)area.insertBefore(entry.tile,area.children[index]||null);
      });
    }
    $('emptyTrash').onclick=async()=>{if(await api.purge(api.archives())){render();$('shelfTitle').focus({preventScroll:true});}};
    function render(){
      if(!isHome())return;
      const state=galleryState; const area=$('shelfItems'), trash=state.view==='trash';
      $('shelfTitle').textContent=({all:'My notebooks',pinned:'Pinned notebooks',trash:'Recently deleted',folder:state.folder})[state.view];
      $('shelfHeading').textContent=trash?'Deleted items':state.view==='all'?'All notebooks':'Notebooks';
      $('coverShowcase').hidden=state.view!=='all'||!!$('librarySearch').value||app.notes.length>0;
      document.querySelector('.gallery-create').hidden=trash;
      $('galleryFolderOptions').hidden=state.view!=='folder';
      const folders=$('galleryFolders');folders.replaceChildren();
      app.folders.forEach(f=>{
        const b=button(f.name,()=>switchView('folder',f.name),'folder');b.setAttribute('aria-pressed',String(state.view==='folder'&&state.folder===f.name));folders.append(b);
      });
      document.querySelectorAll('[data-collection]').forEach(b=>b.setAttribute('aria-pressed',String(state.view===b.dataset.collection)));
      const query=$('librarySearch').value.trim(), terms=MathpadNotebook.searchTerms(query);
      area.classList.toggle('list-mode',prefs.shelfList||trash);
      $('shelfSort').parentElement.hidden=trash;$('emptyTrash').hidden=!trash;
      if(trash){
        $('continueRow').hidden=true;$('continueItems').replaceChildren();
        area.replaceChildren();shelfTiles.clear();
        const all=api.archives();$('emptyTrash').disabled=!all.length;
        const items=all.filter(e=>!terms.length||terms.every(t=>e.name.toLowerCase().includes(t)));
        for(const entry of items){
          const row=elem('div','trash-row'), restore=button('Restore',()=>{api.restore(entry);render();},'undo','folio-button');
          const del=button('Delete forever',async()=>{if(await api.purge([entry]))render();},'trash','trash-delete icon-button');
          del.setAttribute('aria-label','Delete '+entry.name+' forever');del.title='Delete forever';
          row.append(icon(entry.type==='page'?'pages':'library'),elem('div','trash-name',entry.name),restore,del);area.append(row);
        }
        $('libraryCount').textContent=items.length+' '+(items.length===1?'item':'items');
        if(!items.length)area.append(elem('p','shelf-empty','Deleted notebooks and pages appear here.'));
        return;
      }
      const notes=app.notes.filter(n=>(state.view!=='pinned'||n.pinned)&&(state.view!=='folder'||n.folder===state.folder)&&MathpadNotebook.matchesSearch(n,terms));
      notes.sort((a,b)=>prefs.shelfSort==='title'?api.name(a).localeCompare(api.name(b)):prefs.shelfSort==='oldest'?new Date(a.updatedAt)-new Date(b.updatedAt):Number(b.pinned)-Number(a.pinned)||new Date(b.updatedAt)-new Date(a.updatedAt));
      $('libraryCount').textContent=notes.length+' '+(notes.length===1?'notebook':'notebooks')+(state.view==='all'?' in your library':'');
      $('shelfView').setAttribute('aria-label',prefs.shelfList?'Switch to cover view':'Switch to list view');
      $('shelfView').replaceChildren(icon(prefs.shelfList?'gridview':'list'));
      const recent=state.view==='all'&&!query&&app.notes.length>=4?app.notes.slice().sort((a,b)=>new Date(b.updatedAt)-new Date(a.updatedAt)).slice(0,3):[];
      $('continueRow').hidden=!recent.length;$('continueItems').replaceChildren(...recent.map(noteTile));
      renderShelf(area,notes);
      if(!notes.length&&!area.querySelector('.shelf-empty'))area.append(elem('p','shelf-empty',query?'No notebooks match this search.':state.view==='pinned'?'Pin a notebook using its options menu.':state.view==='folder'?'This folder is empty.':'Create a notebook or import a PDF to begin.'));
    }
    function openCover(note,kind){
      api.close();galleryState.edit=note||null;galleryState.cover=Object.assign({kind:kind||(note?art(note).className.split('jacket-')[1]:'estuary'),colour:'#a65c45'},note?.cover||{});
      for(const [id,value] of Object.entries({coverTitle:note?api.name(note):'',coverGrid:note?.grid||'grid',coverPaper:note?.paperSize||(note?'legacy':prefs.paperSize),coverLayout:note?.layout||app.defaultLayout,coverColour:galleryState.cover.colour||'#a65c45'}))$(id).value=value;
      const used=!!note&&(note.strokes.length||note.objects.length||Object.keys(note.pdfPages||{}).length);
      $('coverPaper').disabled=!!used; $('coverPaper').title=used?'Paper size is fixed once a notebook contains work.':'';
      $('coverLayout').disabled=!!note; $('coverGrid').disabled=!!note; $('coverUpload').value='';
      $('coverDialogTitle').textContent=note?'Notebook cover':'New notebook';$('saveCover').textContent=note?'Save cover':'Create notebook';
      coverChoices();$('coverDialog').showModal();if(!note)$('coverTitle').focus();else $('chooseCoverImage').focus({preventScroll:true});
    }
    function coverProof(){
      const proof=$('coverProof'),title=$('coverTitle').value.trim()||'Untitled notebook';
      proof.replaceChildren(art({cover:galleryState.cover}),elem('span','cover-proof-title',title));
    }
    $('chooseCoverImage').onclick=()=>$('coverUpload').click();
    $('coverTitle').addEventListener('input',coverProof);
    function coverChoices(){
      coverProof();
      const wrap=$('coverOptions');wrap.replaceChildren();
      const opts=Object.entries(covers); if(galleryState.cover.image)opts.push(['upload','Uploaded image']);
      opts.forEach(([id,label])=>{
        const b=button(label,()=>{galleryState.cover.kind=id;coverChoices();});
        b.prepend(art({cover:Object.assign({},galleryState.cover,{kind:id})}));b.setAttribute('aria-pressed',String(galleryState.cover.kind===id));wrap.append(b);
      });
    }
    $('coverUpload').onchange=async e=>{
      const file=e.target.files[0];if(!file)return;
      try{
        const url=URL.createObjectURL(file),img=new Image();
        try{img.src=url;await img.decode();const c=document.createElement('canvas');c.width=480;c.height=640;const scale=Math.max(c.width/img.width,c.height/img.height);
          c.getContext('2d').drawImage(img,(c.width-img.width*scale)/2,(c.height-img.height*scale)/2,img.width*scale,img.height*scale);
          galleryState.cover.image=c.toDataURL('image/webp',.79);galleryState.cover.kind='upload';coverChoices();
        }finally{URL.revokeObjectURL(url);}
      }catch{api.toast('Choose a readable image for the cover.');}
    };
    $('coverColour').oninput=e=>{galleryState.cover.kind='solid';galleryState.cover.colour=e.target.value;coverChoices();};
    $('coverForm').onsubmit=e=>{e.preventDefault();const edit=galleryState.edit;const n=edit||api.make($('coverTitle').value.trim());
      if(!edit){n.layout=$('coverLayout').value;if(n.layout==='spread')n.pageHeight=2200;n.grid=$('coverGrid').value;n.folder=galleryState.folder||'Unsorted';}
      if(!$('coverPaper').disabled)n.paperSize=$('coverPaper').value;
      n.title=$('coverTitle').value.trim()||'Untitled notebook';n.cover=Object.assign({},galleryState.cover);
      $('coverDialog').close();
      if(!edit){app.notes.unshift(n);openNote(n);}else if(n===api.current())api.redrawCurrent();
      api.save(n);render();};
    for(const [id,label] of Object.entries(sizes)){for(const field of ['coverPaper','defaultPaperSize'])$(field).add(new Option(label,id));}
    for(const id of Object.keys(covers).filter(k=>k!=='solid')){
      const cover=button(covers[id],()=>openCover(null,id),null,'edition-sample');
      cover.prepend(art({cover:{kind:id}}));$('coverSamples').append(cover);
    }
    document.querySelectorAll('[data-collection]').forEach(b=>b.onclick=()=>switchView(b.dataset.collection));
    $('homeWordmark').onclick=e=>{e.preventDefault();switchView('all');};$('returnGallery').onclick=home;
    $('gallerySettings').onclick=api.settings;$('galleryGuide').onclick=()=>{$('openGuide').click();document.querySelector('[data-guide*="ersion" i]')?.click();};
    $('galleryNewFolder').onclick=()=>api.folder();$('galleryFolderOptions').onclick=e=>api.folderOptions(e.currentTarget);$('galleryNew').onclick=()=>openCover(null);$('browseCovers').onclick=()=>openCover(null);
    $('galleryImport').onclick=()=>$('importPdf').click();$('changeCover').onclick=()=>openCover(api.menuNote());
    $('librarySearch').oninput=render;
    // Narrow screens cannot fit the full placeholder, so it shortens rather than being cut off.
    const narrow=matchMedia('(max-width: 560px)'), placeholder=()=>{$('librarySearch').placeholder=narrow.matches?'Search':'Search notebooks';};
    placeholder();narrow.addEventListener('change',placeholder);$('shelfSort').value=prefs.shelfSort;$('shelfSort').onchange=e=>{prefs.shelfSort=e.target.value;persist();render();};
    $('shelfView').onclick=()=>{prefs.shelfList=!prefs.shelfList;persist();render();};
    function markPage(){
      Array.from($('railThumbs').children).forEach(el=>el.setAttribute('aria-current',el.dataset.index==app.pageIndex?'page':'false'));
      if(!isHome()){syncAddress(pushPage);pushPage=false;}
    }
    // Buttons that jump to a page add a history entry; scrolling and swiping only update the address.
    for(const id of ['nextLeaf','previousLeaf','pageJumps'])$(id)?.addEventListener('click',()=>{pushPage=true;},true);
    let thumbObserver;
    function rail(force){
      const panel=$('pageRail'),note=api.current();if(panel.hidden||!note)return;
      const count=Math.ceil(note.pageHeight/1100), sig=[note.id,note.updatedAt,count,railFilter,app.readOnly].join('/');
      if(!force&&sig===railSignature){markPage();return;}railSignature=sig;
      thumbObserver?.disconnect();const wrap=$('railThumbs');wrap.replaceChildren();
      thumbObserver = typeof IntersectionObserver==='function'?new IntersectionObserver(entries=>{
        entries.filter(e=>e.isIntersecting).forEach(e=>{thumbObserver.unobserve(e.target);api.thumbnail(note,+e.target.dataset.page,e.target);});
      },{root:wrap,rootMargin:'120px'}):null;
      for(let i=0;i<count;i++){
        const marked=!!note.pageOptions?.[i]?.bookmarked;if(railFilter&&!marked)continue;
        const row=elem('div','thumb-row');row.dataset.index=i;
        const link=button('Page '+(i+1),()=>{pushPage=true;api.jump(i);markPage();if(window.innerWidth<650)toggleRail(false);},null,'thumb-jump');
        const preview=elem('canvas','thumb-paper');preview.dataset.page=i;preview.width=304;preview.height=Math.round(304*1100/NotesPaperGeometry.logicalWidth(note));link.prepend(preview);
        const flag=button(marked?'Remove bookmark':'Bookmark page',()=>{api.bookmark(i,!marked);rail(true);},'bookmark','thumb-flag icon-button');
        flag.setAttribute('aria-pressed',String(marked));flag.setAttribute('aria-label',marked?'Remove bookmark from page '+(i+1):'Bookmark page '+(i+1));flag.disabled=app.readOnly;
        row.append(link,flag);wrap.append(row);if(thumbObserver)thumbObserver.observe(preview);else api.thumbnail(note,i,preview);
      }
      if(!wrap.children.length)wrap.append(elem('p','shelf-empty','No bookmarked pages.'));
      markPage();
    }
    function toggleRail(show){$('pageRail').hidden=!show;$('showPages').setAttribute('aria-expanded',String(show));if(show)rail(true);if(!isHome())api.resize();}
    $('showPages').onclick=()=>toggleRail($('pageRail').hidden);$('hidePages').onclick=()=>toggleRail(false);
    $('railAll').onclick=()=>setRailFilter(false);$('railMarks').onclick=()=>setRailFilter(true);
    function setRailFilter(on){railFilter=on;$('railAll').setAttribute('aria-pressed',String(!on));$('railMarks').setAttribute('aria-pressed',String(on));rail(true);}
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
    group('Toolbar',['toolbarPosition','dockOpposite','dockAutoOpen','dockLabels','finderKeyEnabled','arrangeDock','resetWorkspace']);
    $('dockFavouriteSelect').closest('.setting-row').removeAttribute('data-setting-search');$('dockFavouriteSelect').closest('.setting-row').classList.add('superseded-setting');
    group('Paper and page behaviour',['visiblePageNumbers','interfaceMotion']);
    group('Pen feel and touch protection',['smoothInk','strokeStabilizer','palmMode','palmDelay','holdShape','holdDelay']);
    group('Grid and shape aids',['gridSnap','gridDivisions','showSnapMarker','resetSnapping','geometryTools','rightAngleSnap','lineAxisLock']);
    group('Colour drop and laser',['enableFill','laserMode','laserTime']);group('Placement and page memory',['insertPlacement','rememberPage']);
    const settingsBody=document.querySelector('.settings-body'), sectionPane=elem('div','settings-pane');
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
    for(const id of [...Object.keys(presets).slice(0,6),'custom',...Object.keys(presets).slice(6)]){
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
      const extra=Object.keys(presets).indexOf(id)>=6;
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
      const toast=$('toast');if(toast.dataset.kind==='tool'&&(prefs.mutePrompts||!prefs.toolPrompts)||toast.dataset.kind==='action'&&(prefs.mutePrompts||!prefs.actionPrompts))toast.classList.remove('visible');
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
    $('laserColour').value=prefs.laserColour;$('laserColour').oninput=e=>{prefs.laserColour=e.target.value;};$('laserColour').onchange=persist;
    // Labs: one switch for every experimental feature. Its state is derived from the features
    // themselves, so nothing new is stored; the individual switches show only while Labs is on.
    const labFeatures=['showBetaTools','autoRecognition','pdfTextSelect'];
    function syncLabs(){const on=labFeatures.some(id=>$(id)?.checked);$('labsEnabled').checked=on;$('labsFeatures').hidden=!on;}
    $('labsEnabled').addEventListener('change',e=>{
      for(const id of labFeatures){const box=$(id);if(box&&box.checked!==e.target.checked){box.checked=e.target.checked;box.dispatchEvent(new Event('change',{bubbles:true}));}}
      syncLabs();
    });
    for(const id of labFeatures)$(id)?.addEventListener('change',()=>{$('labsEnabled').checked=labFeatures.some(f=>$(f)?.checked);});
    function settings(){syncLabs();syncPrompts();for(const id of ['palmMode','palmDelay','laserMode','laserTime','enableFill','defaultPaperSize']){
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
    const brush=window.NotesInkStudio.mount(Object.assign({prefs,persist},api));
    document.addEventListener('keydown',e=>{
      if(document.querySelector('dialog[open]')||e.ctrlKey||e.altKey||e.metaKey)return;
      if(isHome()&&e.key==='/'&&!e.target.closest('input,textarea')){e.preventDefault();e.stopImmediatePropagation();$('librarySearch').focus();}
      else if(!isHome()&&e.key==='Escape'&&!e.target.closest('input,textarea')&&!$('pageRail').hidden){toggleRail(false);}
    },true);
    $('quickInk').onclick=e=>api.panel(e.currentTarget,$('quickInkPanel'));$('fastWords').onclick=()=>{api.close();api.quick('text');};$('fastMath').onclick=()=>{api.close();api.quick('math');};
    bar.render();settings();persist();document.querySelector('.app-shell').inert=true;render();restoreActiveNotebook();
    return {home,enter,refresh,rail,markPage,theme,settings,placeNotice,noteChanged,toolChanged,penPreview:brush.preview,
      rememberActiveNotebook};
  }
  window.NotesStudio={preferences,mount,save:function(prefs){try{localStorage.setItem(key,JSON.stringify(prefs));}catch{}}};
})();
