/* Library: the shelf of notebooks, its views (all, pinned, folders, recently deleted),
   search, sorting, the Continue writing row, and the cover dialog. Created by studio.js,
   which passes in the shared helpers and the address and focus functions it owns. */
(function () {
  'use strict';
  const covers = {estuary:'Estuary',orrery:'Orrery',contour:'Contour',herbarium:'Herbarium',solid:'Solid colour'};
  function create(ctx) {
    const {api,app,prefs,icon,$,elem,button,persist,sizes,isHome,setFocus,syncAddress,closePanels}=ctx;
    const gallery=$('gallery'), galleryState={view:'all',folder:'',cover:null,edit:null,trash:false};
    const selectedNotes=new Set();
    let selectingNotes=false, visibleNotes=[], bulkFolders=[];
    let kind = 'all';
    const filters = $('shelfFilters');
    filters.addEventListener('click', event => {
      const control = event.target.closest('[data-kind]');
      if (!control || control.dataset.kind === kind) return;
      kind = control.dataset.kind;
      selectedNotes.clear();
      render();
    });
    function inFilter(note) {
      if (kind === 'pdf') return Object.keys(note.pdfPages || {}).length > 0;
      if (kind === 'canvas') return note.layout === 'canvas';
      if (kind === 'marked') return note.layout !== 'canvas' && Object.values(note.pageOptions || {}).some(page => page?.bookmarked);
      return true;
    }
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
    function shelfButton(id, area = $('shelfItems')) {
      return area.querySelector('[data-shelf-id="' + CSS.escape(String(id)) + '"] .book-cover-button');
    }
    function coverRect(el) {
      if (!el?.isConnected) return null;
      const bounds = el.getBoundingClientRect();
      const top = isHome() ? gallery.querySelector('.gallery-header').getBoundingClientRect().bottom : 0;
      return bounds.width && bounds.bottom > top && bounds.top < innerHeight &&
        bounds.right > 0 && bounds.left < innerWidth ? bounds : null;
    }
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
    let coverFlight, arrivalTimer, departure;
    function carryCover(note, from, destination) {
      coverFlight?.cancel();
      const to = coverRect(destination);
      if (!note || !from || !to || !app.interfaceMotion || reducedMotion.matches ||
        !destination.animate || Math.abs(from.left - to.left) + Math.abs(from.top - to.top) < 22) return;

      const cover = art(note);
      cover.classList.add('travelling-cover');
      cover.setAttribute('aria-hidden', 'true');
      Object.assign(cover.style, {width: from.width + 'px', height: from.height + 'px', left: from.left + 'px', top: from.top + 'px'});
      document.body.append(cover);
      destination.classList.add('cover-in-flight');
      const motion = cover.animate([
        {transform: 'translate(0, 0)'},
        {transform: 'translate(' + (to.left - from.left) + 'px,' + (to.top - from.top) + 'px) scale(' + to.width / from.width + ',' + to.height / from.height + ')'}
      ], {duration: 260, easing: 'cubic-bezier(.23, 1, .32, 1)', fill: 'both'});
      const clear = () => {
        destination.classList.remove('cover-in-flight');
        cover.remove();
        if (coverFlight?.motion === motion) coverFlight = null;
      };
      coverFlight = {motion, cancel() { motion.cancel(); clear(); }};
      motion.onfinish = clear;
    }
    reducedMotion.addEventListener('change', () => { if (reducedMotion.matches) coverFlight?.cancel(); });

    function home(options = {}) {
      if (isHome()) { render(); syncAddress(false); return; }
      const quiet = options.quiet === true;
      const note = api.current(), from = coverRect($('mastCover').querySelector('.book-art'));
      coverFlight?.cancel();
      setFocus(false, false);
      api.finish(); api.remember(); api.close(); api.flush(); closePanels();
      document.body.classList.remove('editor-arriving');
      document.body.classList.toggle('gallery-arriving', !quiet);
      document.body.classList.add('gallery-open');
      window.dispatchEvent(new Event('notes:library'));
      document.querySelector('.app-shell').inert = true;
      gallery.hidden = false;
      document.title = '_notes · Your notebooks';
      render({arriving: true});   // the shelf was hidden, so there are no old positions to move cards from (8.6)
      syncAddress(!quiet);
      if (departure) gallery.scrollTop = departure.scroll;
      const button = note?.id === departure?.id &&
        shelfButton(note.id, departure.recent ? $('continueItems') : $('shelfItems'));
      const target = button && coverRect(button.querySelector('.book-art')) ? button : null;
      if (!quiet) carryCover(note, from, target?.querySelector('.book-art'));
      if (!quiet) window.NotesMotion?.reveal(gallery.querySelector('.gallery-mast'), 8, 260);
      requestAnimationFrame(() => {
        if (isHome()) $(options.search ? 'librarySearch' : 'shelfTitle').focus({preventScroll: true});
        if (isHome() && target?.isConnected && !options.search) target.focus({preventScroll: true});
      });
    }
    $('shelfTitle').tabIndex = -1;

    function enter() {
      setNotebookSelection(false);
      api.close();
      app.dockOpen = false;
      api.docks();
      document.body.classList.remove('gallery-open', 'gallery-arriving');
      gallery.hidden = true;
      document.body.classList.add('editor-arriving');
      clearTimeout(arrivalTimer);
      arrivalTimer = setTimeout(() => document.body.classList.remove('editor-arriving'), 280);
      syncAddress(true);
      document.querySelector('.app-shell').inert = false;
      window.NotesMotion?.reveal(document.querySelector('.notebook-mast'), 4, 240);
      window.NotesMotion?.reveal(document.querySelector('.canvas-scroller'), 0, 240);
      document.title = api.name(api.current()) + ' · _notes';
      requestAnimationFrame(() => { if (!isHome()) { api.resize(); api.focusCanvas(); } });
      window.MathpadEngine?.soon();
    }
    function openNote(note, source) {
      const from = coverRect(source?.closest('.shelf-tile')?.querySelector('.book-art'));
      departure = {id: note.id, recent: Boolean(source?.closest('#continueItems')), scroll: gallery.scrollTop};
      api.activate(note);
      enter();
      carryCover(note, from, $('mastCover').querySelector('.book-art'));
    }
    function switchView(view, folder = '') {
      const changed = galleryState.view !== view || galleryState.folder !== folder;
      if (selectingNotes) setNotebookSelection(false);
      galleryState.view = view;
      galleryState.folder = folder;
      app.folderFilter = view === 'folder' ? folder : '';
      if (changed) {
        kind = 'all';
        $('librarySearch').value = '';
        gallery.scrollTop = 0;
      }
      render();
      syncAddress(true);
    }
    function noteTile(note, selectable=false) {
      const tile=elem('article','shelf-tile');tile.dataset.shelfId=note.id;
      const activate=e=>selectingNotes&&selectable?toggleNotebookSelection(note.id):openNote(note,e.currentTarget);
      const open=button(api.name(note),activate,null,'book-cover-button');
      open.replaceChildren(art(note));open.setAttribute('aria-label','Open '+api.name(note));
      if(note.pinned)open.append(icon('pin','tile-pin'));
      const line=elem('div','tile-title'), title=button(api.name(note),activate,null,'note-open-title');
      title.tabIndex=-1;line.append(title);
      const more=button('Notebook options',e=>api.noteOptions(note,e.currentTarget),'more','tile-more icon-button');
      more.title='Options for '+api.name(note);more.setAttribute('aria-expanded','false');more.setAttribute('aria-controls','noteMenu');line.append(more);
      const select=button('Select '+api.name(note),()=>toggleNotebookSelection(note.id),'check','tile-select');
      select.setAttribute('aria-pressed','false');select.hidden=true;
      const count=Math.max(1,Math.ceil(note.pageHeight/1100));
      const sub=elem('p','tile-meta',note.layout==='canvas'?'Infinite canvas':count+' '+(count===1?'page':'pages'));
      sub.append(elem('span','','·'),document.createTextNode(api.date(note.updatedAt)));
      tile.append(open,select,line,sub);
      const query = $('librarySearch').value.trim();
      if (selectable && (query || kind === 'marked') && note.layout !== 'canvas') {
        const hits = query ? MathpadNotebook.pageMatches(note,query) :
          MathpadNotebook.bookmarkedPages(note.pageOptions,count).map(index => ({index, snippet:note.pageOptions[index].title}));
        if (hits.length) {
          const first = hits[0];
          const jump = button('Page '+(first.index+1)+(hits.length > 1 ? ' +'+(hits.length-1)+' more' : ''), e => {
            openNote(note, e.currentTarget);
            requestAnimationFrame(() => {
              if (api.current() !== note || isHome()) return;
              api.jump(first.index);
              if (hits.length > 1) api.findPages(query, !query);
            });
          },'pages','tile-jump');
          jump.title = first.snippet || 'Open page '+(first.index+1);
          tile.append(jump);
        }
      }
      return tile;
    }
    const shelfTiles=new Map(), recentTiles=new Map();
    function renderItems(area,notes,tiles,selectable){
      const live=new Set(notes.map(n=>n.id));
      for(const [id,entry] of tiles)if(!live.has(id)){entry.tile.remove();tiles.delete(id);}
      for(const child of [...area.children])if(!child.dataset.shelfId)child.remove();
      notes.forEach((note,index)=>{
        const signature=[note.title,note.pinned,note.updatedAt,note.layout,note.pageHeight,note.cover,api.date(note.updatedAt),kind,$('librarySearch').value];
        let entry=tiles.get(note.id);
        if(!entry||entry.note!==note||signature.some((value,i)=>value!==entry.signature[i])){
          const tile=noteTile(note,selectable);
          const controls = ['.book-cover-button', '.note-open-title', '.tile-more', '.tile-select'];
          const focused = entry?.tile.contains(document.activeElement) &&
            controls.find(selector => document.activeElement.matches(selector));
          entry?.tile.replaceWith(tile);
          if (focused) tile.querySelector(focused)?.focus({preventScroll:true});
          entry={tile,signature,note};tiles.set(note.id,entry);
        }
        entry.tile.style.setProperty('--i', String(index));
        if(area.children[index]!==entry.tile)area.insertBefore(entry.tile,area.children[index]||null);
      });
    }
    function setNotebookSelection(enabled) {
      selectingNotes=enabled;selectedNotes.clear();updateNotebookSelectionUi();
    }
    function toggleNotebookSelection(id) {
      if(!selectingNotes)return;
      if(selectedNotes.has(id))selectedNotes.delete(id);else selectedNotes.add(id);
      updateNotebookSelectionUi();
    }
    function updateNotebookSelectionUi() {
      const visibleById=new Map(visibleNotes.map(note=>[note.id,note]));
      for(const id of selectedNotes)if(!visibleById.has(id))selectedNotes.delete(id);
      const count=selectedNotes.size,all=visibleNotes.length>0&&visibleNotes.every(note=>selectedNotes.has(note.id));
      const selected=visibleNotes.filter(note=>selectedNotes.has(note.id)),allPinned=count>0&&selected.every(note=>note.pinned);
      $('shelfStandardActions').hidden=selectingNotes;
      filters.hidden = galleryState.view === 'trash' || selectingNotes || !app.notes.length;
      for (const control of filters.children) control.setAttribute('aria-pressed',String(control.dataset.kind===kind));
      $('shelfSelectionActions').hidden=!selectingNotes;
      if(selectingNotes)$('continueRow').hidden=true;
      $('shelfHeading').textContent=selectingNotes?'Select notebooks':galleryState.view==='trash'?'Deleted items':galleryState.view==='all'?'All notebooks':'Notebooks';
      $('selectNotebooks').hidden=galleryState.view==='trash';
      $('selectNotebooks').setAttribute('aria-pressed',String(selectingNotes));
      $('selectNotebooks').setAttribute('aria-label',selectingNotes?'Finish selecting notebooks':'Select notebooks');
      $('selectAllNotebooks').textContent=all?'Clear selection':'Select all';
      $('selectAllNotebooks').disabled=!visibleNotes.length;
      $('deleteSelectedNotebooks').disabled=!count;
      $('toggleSelectedPin').disabled=!count;
      $('toggleSelectedPin').querySelector('span').textContent=allPinned?'Unpin':'Pin';
      $('toggleSelectedPin').setAttribute('aria-label',(allPinned?'Unpin':'Pin')+' selected notebooks');
      const folderSelect=$('moveSelectedFolder');
      const names=(typeof api.folders==='function'?api.folders(app.folders):app.folders)
        .map(folder=>folder.name).sort((a,b)=>a==='Unsorted'?-1:b==='Unsorted'?1:a.localeCompare(b));
      if (names.length!==bulkFolders.length || names.some((name,i)=>name!==bulkFolders[i])) {
        const value=folderSelect.value;
        bulkFolders=names;
        folderSelect.replaceChildren(new Option('', ''), ...names.map(name=>new Option(name,name)));
        folderSelect.value=names.includes(value)?value:'';
      }
      folderSelect.options[0].textContent=count?'Move '+count+' to…':'Move to…';
      folderSelect.disabled=!count;
      $('shelfSelectionCount').textContent=count+' selected';
      $('shelfItems').querySelectorAll('.shelf-tile[data-shelf-id]').forEach(tile=>{
        const selected=selectedNotes.has(tile.dataset.shelfId),control=tile.querySelector('.tile-select');
        tile.classList.toggle('is-selectable',selectingNotes);tile.classList.toggle('is-selected',selected);
        const name=api.name(visibleById.get(tile.dataset.shelfId)||{});
        const open=tile.querySelector('.book-cover-button'),title=tile.querySelector('.note-open-title');
        for (const b of [open, title]) {
          b.setAttribute('aria-label',(selectingNotes?(selected?'Deselect ':'Select '):'Open ')+name);
          b.tabIndex = selectingNotes || b===title ? -1 : 0;
        }
        if(control){control.hidden=!selectingNotes;control.setAttribute('aria-pressed',String(selected));
          control.setAttribute('aria-label','Select '+name);}
        const more=tile.querySelector('.tile-more');if(more)more.hidden=selectingNotes;
      });
    }
    $('emptyTrash').onclick=async()=>{if(await api.purge(api.archives())){render();$('shelfTitle').focus({preventScroll:true});}};
    // The ⋯ menu beside a folder in the sidebar. Deleting moves its notebooks to Unsorted, and leaves the folder's view if that is where you are.
    function openFolderMenu(folder,anchor){
      $('folderItemRename').onclick=()=>{
        const was=folder.name,viewing=galleryState.view==='folder'&&galleryState.folder===was;
        // The dialog renames the folder object itself; once it closes, follow the new name if this is the folder being viewed.
        $('folderDialog').addEventListener('close',()=>{if(viewing&&folder.name!==was)galleryState.folder=folder.name;render();},{once:true});
        api.renameFolder(folder);
      };
      $('folderItemDelete').onclick=async()=>{
        api.close();
        if(!await api.confirm('Delete “'+folder.name+'”?','Notebooks in this folder move to Unsorted.','Delete folder'))return;
        api.deleteFolderNamed(folder.name);
        if(galleryState.view==='folder'&&galleryState.folder===folder.name){galleryState.view='all';galleryState.folder='';app.folderFilter='';}
        render();
        api.toast('Deleted “'+folder.name+'”. Its notebooks are in Unsorted.','action');
      };
      api.panel(anchor,$('folderItemMenu'));
    }
    let lastFolders = [], folderNames = [];
    function renderFolders() {
      const folders = $('galleryFolders');
      const unchanged = app.folders.length === lastFolders.length &&
        app.folders.every((folder, i) => folder === lastFolders[i] && folder.name === folderNames[i]);
      if (!unchanged) {
        lastFolders = app.folders.slice();
        folderNames = lastFolders.map(folder => folder.name);
        folders.replaceChildren(...lastFolders.map(folder => {
          const row = elem('div', 'folder-row');
          row.append(button(folder.name, () => switchView('folder', folder.name), 'folder'));
          if (folder.name !== 'Unsorted') {
            const more = button('Options for '+folder.name, e => openFolderMenu(folder, e.currentTarget), 'more', 'folder-more icon-button');
            more.title = 'Options for '+folder.name;
            row.append(more);
          }
          return row;
        }));
      }
      [...folders.children].forEach((row, i) => row.firstElementChild.setAttribute('aria-pressed',
        String(galleryState.view === 'folder' && galleryState.folder === folderNames[i])));
    }
    function render(options={}){
      if(!isHome())return;
      const state=galleryState; const area=$('shelfItems'), trash=state.view==='trash';
      const motion=options.arriving?null:window.NotesMotion;
      const before=motion?.capture(area, '[data-shelf-id]', 'shelfId');
      const recentBefore=motion?.capture($('continueItems'), '[data-shelf-id]', 'shelfId');
      $('shelfTitle').textContent=({all:'My notebooks',pinned:'Pinned notebooks',trash:'Recently deleted',folder:state.folder})[state.view];
      $('shelfHeading').textContent=trash?'Deleted items':state.view==='all'?'All notebooks':'Notebooks';
      document.querySelector('.gallery-create').hidden=trash;
      renderFolders();
      document.querySelectorAll('[data-collection]').forEach(b=>b.setAttribute('aria-pressed',String(state.view===b.dataset.collection)));
      const query=$('librarySearch').value.trim(), terms=MathpadNotebook.searchTerms(query);
      const [first] = app.notes;
      const isStarting = !first || (app.notes.length === 1 && !first.strokes.length && !first.objects.length &&
        !Object.keys(first.pdfPages || {}).length);
      $('libraryWelcome').hidden = !isStarting || state.view !== 'all' || kind !== 'all' || Boolean(query) || selectingNotes;
      area.classList.toggle('list-mode',prefs.shelfList||trash);
      $('shelfSort').parentElement.hidden=trash;$('emptyTrash').hidden=!trash;
      if(trash){
        filters.hidden = true;
        visibleNotes=[];
        $('continueRow').hidden=true;renderItems($('continueItems'),[],recentTiles,false);
        area.replaceChildren();shelfTiles.clear();
        $('selectNotebooks').hidden=true;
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
      const notes=app.notes.filter(n=>(state.view!=='pinned'||n.pinned)&&(state.view!=='folder'||n.folder===state.folder)&&inFilter(n)&&MathpadNotebook.matchesSearch(n,terms));
      notes.sort((a,b)=>prefs.shelfSort==='title'?api.name(a).localeCompare(api.name(b)):prefs.shelfSort==='oldest'?new Date(a.updatedAt)-new Date(b.updatedAt):Number(b.pinned)-Number(a.pinned)||new Date(b.updatedAt)-new Date(a.updatedAt));
      visibleNotes=notes;
      $('libraryCount').textContent=notes.length+' '+(notes.length===1?'notebook':'notebooks')+(state.view==='all'?' in your library':'');
      $('shelfView').setAttribute('aria-label',prefs.shelfList?'Switch to cover view':'Switch to list view');
      $('shelfView').replaceChildren(icon(prefs.shelfList?'gridview':'list'));
      const recent=state.view==='all'&&kind==='all'&&!query&&app.notes.length>=4?app.notes.slice().sort((a,b)=>new Date(b.updatedAt)-new Date(a.updatedAt)).slice(0,3):[];
      $('continueRow').hidden=selectingNotes||!recent.length;renderItems($('continueItems'),recent,recentTiles,false);
      renderItems(area,notes,shelfTiles,true);
      if(!notes.length&&!area.querySelector('.shelf-empty'))area.append(elem('p','shelf-empty',query?'No notebooks match this search.':kind!=='all'?'No matching notebooks here. Choose All to clear the filter.':state.view==='pinned'?'Pin a notebook using its options menu.':state.view==='folder'?'This folder is empty.':'Create a notebook or import a PDF to begin.'));
      updateNotebookSelectionUi();
      motion?.settle(area, '[data-shelf-id]', 'shelfId', before);
      motion?.settle($('continueItems'), '[data-shelf-id]', 'shelfId', recentBefore);
    }
    function openCover(note){
      api.close();galleryState.edit=note||null;galleryState.cover=Object.assign({kind:note?art(note).className.split('jacket-')[1]:'estuary',colour:'#a65c45'},note?.cover||{});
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
      n.title=$('coverTitle').value.trim()||(edit?api.name(edit):n.title);n.cover=Object.assign({},galleryState.cover);
      $('coverDialog').close();
      if(!edit){app.notes.unshift(n);openNote(n);}else if(n===api.current())api.redrawCurrent();
      api.save(n);render();};
    for(const [id,label] of Object.entries(sizes)){for(const field of ['coverPaper','defaultPaperSize'])$(field).add(new Option(label,id));}
    function openSample() {
      if ($('guideDialog').open) $('guideDialog').close();
      const note = api.makeSample();
      app.notes.unshift(note);
      openNote(note);
      api.save(note);
    }
    $('openSampleNotebook').onclick = openSample;
    $('openSampleFromGuide').onclick = openSample;
    document.querySelectorAll('[data-collection]').forEach(b=>b.onclick=()=>switchView(b.dataset.collection));
    $('homeWordmark').onclick=e=>{e.preventDefault();switchView('all');};$('returnGallery').onclick=home;
    $('gallerySettings').onclick=api.settings;$('galleryGuide').onclick=()=>{$('openGuide').click();document.querySelector('[data-guide*="ersion" i]')?.click();};
    $('galleryNewFolder').onclick=()=>api.folder();$('galleryNew').onclick=()=>openCover(null);
    $('galleryImport').onclick=()=>$('importPdf').click();$('changeCover').onclick=()=>openCover(api.menuNote());
    // Narrow screens cannot fit the full placeholder, so it shortens rather than being cut off.
    const narrow=matchMedia('(max-width: 560px)'), placeholder=()=>{$('librarySearch').placeholder=narrow.matches?'Search':'Search notebooks';};
    placeholder();narrow.addEventListener('change',placeholder);$('shelfSort').value=prefs.shelfSort;$('shelfSort').onchange=e=>{prefs.shelfSort=e.target.value;persist();render();};
    $('shelfView').onclick=()=>{prefs.shelfList=!prefs.shelfList;persist();render();};
    $('selectNotebooks').onclick=()=>{
      setNotebookSelection(true);render();
      $('selectAllNotebooks').focus({preventScroll:true});
    };
    function finishSelection() {
      setNotebookSelection(false);render();
      $('selectNotebooks').focus({preventScroll:true});
    }
    $('finishNotebookSelection').onclick=finishSelection;
    gallery.addEventListener('keydown', event => {
      if (!selectingNotes || event.key !== 'Escape' || event.target.closest('input, select, textarea') ||
          document.querySelector('dialog[open], .panel:not([hidden])')) return;
      event.preventDefault();
      finishSelection();
    });
    $('selectAllNotebooks').onclick=()=>{
      const all=visibleNotes.length>0&&visibleNotes.every(note=>selectedNotes.has(note.id));
      if(all)visibleNotes.forEach(note=>selectedNotes.delete(note.id));else visibleNotes.forEach(note=>selectedNotes.add(note.id));
      updateNotebookSelectionUi();
    };
    $('moveSelectedFolder').onchange=event=>{
      const folder=event.target.value;if(!folder)return;
      const selected=visibleNotes.filter(note=>selectedNotes.has(note.id)),moved=selected.filter(note=>note.folder!==folder);
      moved.forEach(note=>{note.folder=folder;});if(moved.length)api.saveMany(moved);
      selectedNotes.clear();event.target.value='';render();$('selectAllNotebooks').focus({preventScroll:true});
      api.toast(moved.length?'Moved '+moved.length+' '+(moved.length===1?'notebook':'notebooks')+' to '+folder+'.':'The selected notebooks are already in '+folder+'.','action');
    };
    $('toggleSelectedPin').onclick=()=>{
      const selected=visibleNotes.filter(note=>selectedNotes.has(note.id)),pin=selected.some(note=>!note.pinned);
      selected.forEach(note=>{note.pinned=pin;});if(selected.length)api.saveMany(selected);
      selectedNotes.clear();render();$('selectAllNotebooks').focus({preventScroll:true});
      if(selected.length)api.toast((pin?'Pinned ':'Unpinned ')+selected.length+' '+(selected.length===1?'notebook.':'notebooks.'),'action');
    };
    $('deleteSelectedNotebooks').onclick=async()=>{
      const selected=visibleNotes.filter(note=>selectedNotes.has(note.id));
      if(selected.length&&await api.deleteNotes(selected)){setNotebookSelection(false);render();$('shelfTitle').focus({preventScroll:true});}
    };
    let searchFrame;
    $('librarySearch').oninput=()=>{
      selectedNotes.clear();
      cancelAnimationFrame(searchFrame);
      searchFrame=requestAnimationFrame(()=>render());
    };
    return {galleryState,art,home,enter,openNote,switchView,render,openCover};
  }
  window.NotesLibrary={covers:covers,create};
})();
