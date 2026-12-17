window.NotesReady = (async function () {
  'use strict';
  var { declaredFunction, inferMathAction, mathAnswerNumber, fractionLatex, calculateMath, definiteMathIntegral, actionTex, trigSolutions, angleInput, simplifyMath, simplifyMathNode, isolatedExactRoots } = window.MathpadCalculate;
  var { inkEndsWithCross, inkEndsWithUpright, integralSideLimits, inkHasTheta, inkEndsWithBang, inkProofSymbol, cleanHandwrittenLog, cleanRecognisedMath, writingChoices } = window.MathpadInkReading;
  var { graphFormulaLatex, evaluateCompiled, findRoots, unwrappedGraphNode, nearestRelationPoint, validGraphRange, graphDefaults, legacyAutoRange, fitGraphRanges, panGraphSpec, zoomGraphSpec } = window.MathpadGraphMaths;
  var { strokePaintWidth, paintInkPath, shapeFromDrag, scaleShape, shapePaths, sweepBounds, eraserHitsBox, pointSegmentDistance, strokeBounds, boxesIntersect, selectionRect, pointInLasso, lassoHitsPolyline, rectangleOutline, insideSelection, strokeHitsSweep, pathHitsSweep, angleShape } = window.MathpadStrokeGeometry;

  var PREFS_KEY = 'mathpad-preferences-v1';
  var FOLDER_REVISION_KEY = 'mathpad-default-folder-v2';
  var notebookStorage = window.NotesNotebookStorage;
  var { open: openAssetStorage, savePdfPage, loadPdfPage, loadPdfRaster, saveImageRaster,
    loadImageRaster, removeAssets } = window.NotesNotebookAssets;
  var notebookTransfer = window.NotesNotebookTransfer;
  var { fingerprint: noteFingerprint, untouched: untouchedNote, referenceKey: referenceStorageKey } = notebookTransfer;
  document.body.inert = true;
  var migrateInbox = true;
  var PAGE_WIDTH = 840;
  var studio, bookTurn, emptyDesk, archivedNotes = [], inkFilter = {};
  var studioPrefs = window.NotesStudio.preferences();
  function sheetGeometry() {
    var mode = displayMode();
    return NotesPaperGeometry.sheet(mode === 'book' ? 'horizontal' : mode,
      currentNote().pageHeight / PAGE_HEIGHT, PAGE_WIDTH, app.pageIndex);
  }
  var PAGE_HEIGHT = 1100;
  var PAGE_GAP = 28;
  var PAGE_STRIDE = PAGE_HEIGHT + PAGE_GAP;
  var PAGE_RADIUS = 18;
  var TRAILING_PAGES = 5;
  var DEFAULT_FOLDER = 'Unsorted';
  var PAGE_LAYOUTS = ['vertical', 'book', 'spread'];
  var TOOLBAR_POSITIONS = ['top', 'bottom', 'left', 'right'];
  // In landscape the page leaves room at the sides, so the toolbar goes there and the page keeps its height;
  // in portrait it sits at the bottom. A fixed choice in Settings overrides this.
  function applyToolbarPlacement() {
    app.toolbarPosition = app.toolbarChoice !== 'auto' ? app.toolbarChoice :
      window.innerWidth > window.innerHeight && window.innerWidth >= 900 ? (app.writingHand === 'left' ? 'right' : 'left') : 'bottom';
  }
  var MIN_PAGE_HEIGHT = PAGE_HEIGHT;
  var GRAPH_PLOT = window.MathpadGraphMaths.GRAPH_PLOT;
  var { compileGraphExpression, equationGraphOptions, graphInputFromLatex, parseMathAction,
    mathsActionBound, formatEquationNode, plainEquationToLatex } = window.NotesMathInput;
  var { prepareGraph, updateGraphLabels, graphPointer, inGraphPlot } = window.NotesGraphRenderer;
  var { makeGraphVisualization, formatCoordinate, graphAreaSummary } = window.NotesGraphRenderer.createView({
    svgElement, makeId, useExactValues: function () { return app.exactValues; }
  });
  var NOTE_COLOURS = {
    iris: ['#a65c45', 'Clay'],
    blue: ['#3d5a80', 'Slate'],
    mint: ['#4a7c59', 'Sage'],
    rose: ['#b0506a', 'Rose'],
    amber: ['#b07a1f', 'Ochre']
  };
  var app = {
    notes: [],
    folders: [],
    currentId: '',
    tool: 'pen',
    shapeKind: 'line',
    inkTool: 'pen',
    penStyle: 'ballpoint',
    darkMode: false,
    printing: false,
    color: '#202b49',
    highlightColor: '#ffdc63',
    highlightWidth: 23,
    highlightOpacity: 33,
    straightHighlight: true,
    size: 4,
    strokeEraserWidth: 28,
    precisionEraserWidth: 12,
    eraserBrush: 'round',
    drawing: false,
    activeStroke: null,
    activePointerId: null,
    activePointerTool: null,
    pointerBaseTool: null,
    penButtonMode: 'erase',
    defaultEraser: 'stroke-eraser',
    toolbarPosition: 'bottom', toolbarChoice: 'auto', writingHand: 'right',
    dockOpposite: false,
    dockOpen: false, dockAutoOpen: true, dockLabels: false, dockFolded: false,
    dockFavourite: 'openGraph', interfaceMotion: true, finderKey: true, pageIntro: true,
    selectMode: 'object',
    defaultAutoLock: true,
    autoLock: true,
    highlightOverlap: true,
    rightAngleSnap: true,
    lineAxisLock: true,
    exactValues: true,
    mathExamples: true,
    recognitionPreference: 'math',
    autoRecognition: false,
    pdfTextSelect: false,
    insertPlacement: 'manual',
    pageZoom: 1,
    penButtonActive: false,
    penEraseHits: [],
    strokeEraseLastPoint: null,
    strokeErasePreview: false,
    selection: { strokeIds: [], objectIds: [], rect: null },
    selectionDrawing: false,
    selectionGesture: null,
    graphEditId: null,
    equationEditId: null,
    undoStack: [],
    redoStack: [],
    saveTimer: null,
    toastTimer: null,
    drag: null,
    pdfCache: Object.create(null),
    imageCache: Object.create(null),
    folderFilter: '',
    activePanel: null,
    noteMenuId: null,
    noteListDirty: false,
    sidebarCollapsed: false,
    drawerOpen: false,
    pageIndex: 0,
    pageNumbers: true,
    penOnly: false, fingerMode: 'auto', penSeen: false,
    smoothing: true,
    stabilization: 'light',
    holdShape: true,
    holdDelay: 390,
    geometry: false,
    gridSnap: false,
    gridDivisions: 1,
    showSnapMarker: true,
    font: 'sans',
    textSize: 21,
    betaTools: false, labs: false, labChoice: { betaTools: false, autoRecognition: false, pdfTextSelect: false, palmRejection: false }, palmRejection: false,
    defaultLayout: 'vertical',
    rememberPage: true,
    camera: { x: 0, y: 0, zoom: 1 }
  };

  var canvas = document.getElementById('inkCanvas');
  var pdfCanvas = document.getElementById('pdfCanvas');
  var markerCanvas = document.getElementById('markerCanvas');
  var markerPreview = document.getElementById('markerPreview');
  var inkPreview = document.getElementById('inkPreview');
  var pageSheet = document.getElementById('pageSheet');
  var canvasScroller = document.querySelector('.canvas-scroller');
  var objectsLayer = document.getElementById('objectsLayer');
  var selectionLayer = document.getElementById('selectionLayer');
  var notesList = document.getElementById('notesList');
  var titleInput = document.getElementById('noteTitle');
  var statusText = document.getElementById('saveStatus');
  var searchInput = document.getElementById('searchNotes');
  var equationDialog = document.getElementById('equationDialog');
  var equationInput = document.getElementById('equationInput');
  var equationFormat = document.getElementById('equationFormat');
  var equationPreview = document.getElementById('equationPreview');
  var graphDialog = document.getElementById('graphDialog');
  var sidebar = document.getElementById('sidebar');
  var sidebarToggle = document.getElementById('mobileMenu');
  var sidebarVeil = document.getElementById('sidebarVeil');
  var drawerLayout = window.matchMedia('(max-width: 860px), (orientation: portrait) and (max-width: 1160px)');
  if (window.pdfjsLib) {
    window.pdfjsLib.GlobalWorkerOptions.workerSrc = new URL('vendor/pdfjs/pdf.worker.min.js', document.baseURI).href;
  }

  function makeId() {
    return 'n-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
  }

  // A notebook made without a name is called Untitled notebook 1, Untitled notebook 2 and so on (the lowest number not in use).
  function untitledName(base) {
    var used = new Set(), pattern = new RegExp('^' + base + '(?: (\\d+))?$');
    (app.notes || []).concat(typeof archivedNotes === 'undefined' ? [] : archivedNotes || []).forEach(function (item) {
      var match = pattern.exec((item.title || '').trim());
      if (match && match[1]) used.add(Number(match[1]));
    });
    var number = 1;
    while (used.has(number)) number += 1;
    return base + ' ' + number;
  }

  function makeNote(title) {
    var unnamed = !title || title === 'Untitled notebook' || title === 'Untitled canvas';
    return {
      id: makeId(),
      title: unnamed ? untitledName(title || 'Untitled notebook') : title,
      folder: DEFAULT_FOLDER,
      tags: [],
      colour: 'iris',
      pinned: false,
      updatedAt: new Date().toISOString(),
      grid: 'grid',
      layout: app.defaultLayout,
      paperSize: studioPrefs.paperSize,
      pageHeight: PAGE_HEIGHT,
      pdfPages: {},
      pdfFileName: '',
      pdfText: [],
      nextInkOrder: 0,
      strokes: [],
      objects: []
    };
  }

  function makeSampleNote() {
    var note = makeNote('A quadratic in three forms');
    var latex = 'y = x^2 - 4';
    var text = (y, value, style = 'body') => ({
      id: makeId(), type: 'text', x: 62, y: y, w: 665, text: value,
      textStyle: style, font: style === 'title' ? 'notebook-display' : 'notebook-sans', fontSize: 24
    });
    var equation = { id: makeId(), type: 'math', x: 62, y: 302, latex: latex, expression: latex };
    Object.assign(note, {
      cover: { kind: 'orrery' }, layout: 'vertical', paperSize: 'a4', pageHeight: 1100,
      pageOptions: { 0: { title: 'A quadratic in three forms' } },
      objects: [
        text(48, 'A quadratic in three forms', 'title'),
        text(108, 'Select the handwriting above the equation, then choose Read as maths to see how it converts.'),
        equation,
        text(365, 'Select the equation and try Differentiate. On the graph, tap or hover over the curve to inspect a point.'),
        { id: makeId(), type: 'graph', x: 62, y: 465, w: 620, h: 342, sourceEquationId: equation.id,
          spec: graphDefaults({ expression: 'x^2 - 4', xMin: -4, xMax: 4, yMin: -5, yMax: 7 }) }
      ]
    });
    // Individual strokes make the example selectable and editable just like real writing.
    note.strokes = [
      [[0, 7], [6, 22], [13, 26], [22, 8]], [[22, 8], [18, 23], [11, 41], [5, 45]],
      [[41, 14], [65, 13]], [[41, 24], [65, 23]],
      [[85, 8], [106, 30]], [[106, 8], [85, 30]],
      [[117, -1], [122, -6], [130, -5], [132, 0], [129, 5], [118, 14], [134, 14]],
      [[151, 20], [173, 19]], [[198, 5], [184, 24], [209, 24]], [[201, 5], [201, 35]]
    ].map((points, index) => ({
      id: makeId(), inkOrder: index + 1, mode: 'pen', color: '#272e46', width: 4,
      points: points.map(([x, y]) => ({ x: x + 64, y: y + 208, pressure: .5 }))
    }));
    note.nextInkOrder = note.strokes.length + 1;
    return note;
  }

  function readPreferences() {
    try {
      var prefs = JSON.parse(localStorage.getItem(PREFS_KEY) || '{}');
      if (['erase', 'select', 'scroll', 'off'].includes(prefs.penButtonMode)) app.penButtonMode = prefs.penButtonMode;
      app.defaultEraser = (prefs.defaultEraser || prefs.penButtonMode) === 'eraser' ? 'eraser' : 'stroke-eraser';
      // Toolbar placement: 'auto' puts it at the side in landscape and at the bottom in portrait. Before 5.10 only
      // a fixed position was stored, and 'bottom' was the default, so only top, left or right count as a choice.
      app.writingHand = prefs.writingHand === 'left' ? 'left' : 'right';
      app.toolbarChoice = prefs.toolbarPlacement === 'auto' || TOOLBAR_POSITIONS.includes(prefs.toolbarPlacement) ? prefs.toolbarPlacement :
        ['top', 'left', 'right'].includes(prefs.toolbarPosition) ? prefs.toolbarPosition : 'auto';
      applyToolbarPlacement();
      app.dockOpposite = prefs.dockOpposite === true;
      app.dockAutoOpen = prefs.autoOpenVersion === 2 ? prefs.dockAutoOpen === true : true;
      // Tool names under icons (5.10): off by default. The older switch only labelled the active tool, so it is not carried over.
      app.dockLabels = prefs.toolNames === true;
      app.dockFolded = prefs.dockFolded === true;
      app.interfaceMotion = prefs.interfaceMotion !== false;
      app.finderKey = prefs.finderKey !== false;
      app.pageIntro = prefs.pageIntro !== false;
      if (prefs.dockFavourite === '' || Object.hasOwn(MathpadWorkspace.favourites, prefs.dockFavourite)) app.dockFavourite = prefs.dockFavourite;
      if (settingsTabs.some(function (tab) { return tab.dataset.settings === prefs.settingsTab; })) settingsTab = prefs.settingsTab;
      app.autoLock = app.defaultAutoLock = prefs.defaultAutoLock !== false;
      app.highlightOverlap = prefs.highlightOverlap !== false;
      app.rightAngleSnap = prefs.rightAngleSnap !== false;
      app.lineAxisLock = prefs.lineAxisLock !== false;
      app.exactValues = prefs.exactValues !== false;
      app.mathExamples = prefs.mathExamples !== false;
      applyMathExamples();
      if (['math', 'text'].includes(prefs.recognitionPreference)) app.recognitionPreference = prefs.recognitionPreference;
      app.labChoice.autoRecognition = prefs.autoRecognition === true;
      app.labChoice.pdfTextSelect = prefs.pdfTextSelect === true;
      app.labChoice.palmRejection = prefs.palmRejection === true;
      app.insertPlacement = prefs.insertPlacement === 'auto' ? 'auto' : 'manual';
      if (['ballpoint', 'fine', 'pencil', 'dotted', 'dashed', 'marker', 'calligraphy'].indexOf(prefs.penStyle) !== -1) app.penStyle = prefs.penStyle;
      app.sidebarCollapsed = prefs.sidebarCollapsed === true;
      app.pageNumbers = prefs.pageNumbers !== false;
      // Fingers scroll and zoom ('scroll', the default) or also write ('draw'). Earlier versions had 'auto', which
      // let fingers write until a pen was found; on a touch laptop that read as scrolling being broken (5.16).
      app.fingerMode = prefs.fingerMode === 'draw' ? 'draw' : 'scroll';
      app.penSeen = prefs.penSeen === true;
      app.smoothing = prefs.smoothing !== false;
      if (['light', 'medium', 'strong'].includes(prefs.stabilization) || prefs.inkVersion >= 2 && prefs.stabilization === 'off') {
        app.stabilization = prefs.stabilization;
      }
      app.holdShape = !(prefs.inkVersion >= 2 && prefs.holdShape === false);
      app.holdDelay = [280, 390, 600].includes(prefs.holdDelay) ? prefs.holdDelay : 390;
      app.eraserBrush = prefs.eraserBrush === 'square' ? 'square' : 'round';
      app.strokeEraserWidth = boundedNumber(prefs.strokeEraserWidth, 6, 60, 28);
      app.precisionEraserWidth = boundedNumber(prefs.precisionEraserWidth, 3, 52, 12);
      app.geometry = prefs.geometry === true;
      app.gridSnap = typeof prefs.gridSnap === 'boolean' ? prefs.gridSnap : app.geometry;
      app.gridDivisions = window.MathpadPaperGrid.divisions(prefs.gridDivisions);
      app.showSnapMarker = prefs.showSnapMarker !== false;
      app.labChoice.betaTools = typeof prefs.betaTools === 'boolean' ? prefs.betaTools : prefs.extraStudy === true || prefs.algebraTool === true;
      // Labs switch: off keeps the choices but makes them inactive. Before 5.9 there was no switch, so it starts on if any feature was on.
      app.labs = typeof prefs.labs === 'boolean' ? prefs.labs : Object.values(app.labChoice).some(Boolean);
      app.defaultLayout = normalizePageLayout(prefs.defaultLayout);
      app.rememberPage = prefs.rememberPage !== false;
      app.straightHighlight = prefs.straightHighlight !== false;
      app.size = boundedNumber(prefs.size, 1, 16, 4);
      app.highlightWidth = boundedNumber(prefs.highlightWidth, 8, 60, 23);
      app.highlightOpacity = boundedNumber(prefs.highlightOpacity, 15, 65, 33);
      app.textSize = boundedNumber(prefs.textSize, 10, 72, 21);
      if (/^#[0-9a-f]{6}$/i.test(prefs.color)) app.color = prefs.color;
      if (/^#[0-9a-f]{6}$/i.test(prefs.highlightColor)) app.highlightColor = prefs.highlightColor;
      if (Array.from(document.getElementById('defaultFont').options).some(function (option) { return option.value === prefs.font; })) app.font = prefs.font;
      if (app.notes.some(function (note) { return note.id === prefs.currentId; })) app.currentId = prefs.currentId;
    } catch (error) {}
    document.getElementById('penButtonMode').value = app.penButtonMode;
    document.getElementById('penStyle').value = app.penStyle;
  }

  function boundedNumber(value, min, max, fallback) {
    return typeof value === 'number' && Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
  }

  function savePreferences() {
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify({
        inkVersion: 2,
        penButtonMode: app.penButtonMode,
        defaultEraser: app.defaultEraser,
        toolbarPosition: app.toolbarChoice === 'auto' ? 'bottom' : app.toolbarChoice, toolbarPlacement: app.toolbarChoice, writingHand: app.writingHand,
        dockOpposite: app.dockOpposite,
        dockAutoOpen: app.dockAutoOpen, autoOpenVersion: 2, dockLabels: app.dockLabels, toolNames: app.dockLabels, dockFolded: app.dockFolded,
        dockFavourite: app.dockFavourite, interfaceMotion: app.interfaceMotion, finderKey: app.finderKey,
        pageIntro: app.pageIntro, settingsTab: settingsTab,
        defaultAutoLock: app.defaultAutoLock,
        highlightOverlap: app.highlightOverlap,
        rightAngleSnap: app.rightAngleSnap,
        lineAxisLock: app.lineAxisLock,
        exactValues: app.exactValues,
        mathExamples: app.mathExamples,
        recognitionPreference: app.recognitionPreference,
        autoRecognition: app.labChoice.autoRecognition,
        pdfTextSelect: app.labChoice.pdfTextSelect,
        palmRejection: app.labChoice.palmRejection,
        insertPlacement: app.insertPlacement,
        strokeEraserWidth: app.strokeEraserWidth,
        precisionEraserWidth: app.precisionEraserWidth,
        eraserBrush: app.eraserBrush,
        penStyle: app.penStyle,
        sidebarCollapsed: app.sidebarCollapsed,
        currentId: app.currentId,
        pageNumbers: app.pageNumbers,
        penOnly: app.fingerMode === 'scroll', fingerMode: app.fingerMode, penSeen: app.penSeen,
        smoothing: app.smoothing,
        stabilization: app.stabilization,
        holdShape: app.holdShape,
        holdDelay: app.holdDelay,
        geometry: app.geometry,
        gridSnap: app.gridSnap,
        gridDivisions: app.gridDivisions,
        showSnapMarker: app.showSnapMarker,
        color: app.color,
        size: app.size,
        highlightColor: app.highlightColor,
        highlightWidth: app.highlightWidth,
        highlightOpacity: app.highlightOpacity,
        straightHighlight: app.straightHighlight,
        betaTools: app.labChoice.betaTools, labs: app.labs,
        defaultLayout: app.defaultLayout,
        rememberPage: app.rememberPage,
        font: app.font,
        textSize: app.textSize
      }));
    } catch (error) {}
  }

  // Older notes used the pen swatch itself for automatic ink. Resolve it at paint
  // time so changing paper or printing never rewrites the user's saved marks.
  function inkForPaper(colour, darkPaper) {
    var value = String(colour || '#202b49').toLowerCase();
    if (['#202b49', '#ffffff', '#fff', '#000000', '#000', 'white', 'black'].includes(value)) {
      return darkPaper ? '#ffffff' : '#171918';
    }
    return colour;
  }

  function normalizeNote(note) {
    note.strokes = Array.isArray(note.strokes) ? note.strokes : [];
    note.objects = Array.isArray(note.objects) ? note.objects : [];
    // A stroke from an old export, a corrupt backup or a sync can arrive without points, or with a point that is not a number; one such
    // stroke would otherwise stop the whole page from painting. Unreadable points are dropped and a stroke left with none is removed.
    note.strokes = note.strokes.filter(function (stroke) {
      if (!stroke || typeof stroke !== 'object') return false;
      if (!Array.isArray(stroke.points)) return false;
      var readable = stroke.points.filter(function (point) {
        return point && point.x !== null && point.y !== null && Number.isFinite(Number(point.x)) && Number.isFinite(Number(point.y));
      });
      if (readable.length !== stroke.points.length) stroke.points = readable;
      stroke.points.forEach(function (point) {
        if (typeof point.x !== 'number') point.x = Number(point.x);
        if (typeof point.y !== 'number') point.y = Number(point.y);
      });
      return readable.length > 0;
    });
    note.strokes.forEach(function (stroke) { if (!stroke.id) stroke.id = makeId(); });
    note.objects.forEach(function (object) {
      if (!object.id) object.id = makeId();
      object.scaleX = Number(object.scaleX) || 1;
      object.scaleY = Number(object.scaleY) || 1;
    });
    note.grid = note.grid || 'grid';
    note.folder = (!note.folder || migrateInbox && note.folder === 'Inbox') ? DEFAULT_FOLDER : note.folder;
    if (note.layout !== 'canvas') note.layout = normalizePageLayout(note.layout);
    note.tags = Array.isArray(note.tags) ? note.tags : [];
    note.colour = Object.hasOwn(NOTE_COLOURS, note.colour) ? note.colour : 'iris';
    note.pinned = note.pinned === true;
    note.pdfText = Array.isArray(note.pdfText) ? note.pdfText : [];
    note.pageHeight = Math.max(MIN_PAGE_HEIGHT, Number(note.pageHeight) || MIN_PAGE_HEIGHT);
    if (!note.pdfPages || typeof note.pdfPages !== 'object') {
      note.pdfPages = Object.fromEntries(Array.from({ length: Number(note.pdfPageCount) || 0 }, function (_, index) {
        return [index, note.id + ':' + index];
      }));
    }
    delete note.pdfPageCount;
    note.pdfFileName = note.pdfFileName || '';
    note.pageHeight = Math.max(note.pageHeight, lastPdfPage(note) * PAGE_HEIGHT, MIN_PAGE_HEIGHT);
    var ink = note.strokes.concat(note.objects.filter(function (object) { return object.type === 'shape'; }));
    var next = ink.reduce(function (max, item) {
      return Number.isSafeInteger(item.inkOrder) ? Math.max(max, item.inkOrder + 1) : max;
    }, 0);
    ink.forEach(function (item) {
      if (!Number.isSafeInteger(item.inkOrder)) item.inkOrder = next++;
    });
    note.nextInkOrder = next;
    if (note.layout !== 'canvas') note.pageHeight = Math.min(Math.max(note.pageHeight, requiredPageHeight(note)), trailingPageLimit(note));
    return note;
  }

  function currentNote() {
    return app.notes.find(function (note) { return note.id === app.currentId; }) || app.notes[0] || (emptyDesk ||= makeNote());
  }

  function noteName(note) {
    return (note.title || '').trim() || 'Untitled notebook';
  }

  function readFolders(saved) {
    var folders = new Map([[DEFAULT_FOLDER, { name: DEFAULT_FOLDER, colour: 'iris' }]]);
    if (Array.isArray(saved)) saved.forEach(function (folder) {
      if (folder && typeof folder.name === 'string' && folder.name) {
        var name = migrateInbox && folder.name === 'Inbox' ? DEFAULT_FOLDER : folder.name;
        if (migrateInbox && folder.name === 'Inbox' && saved.some(function (item) { return item?.name === DEFAULT_FOLDER; })) return;
        folders.set(name, {
          name: name,
          colour: Object.hasOwn(NOTE_COLOURS, folder.colour) ? folder.colour : 'iris'
        });
      }
    });
    app.notes.forEach(function (note) {
      if (!folders.has(note.folder)) folders.set(note.folder, { name: note.folder, colour: 'iris' });
    });
    return Array.from(folders.values());
  }

  function setStatus(text, saving) {
    statusText.dataset.local = text;
    statusText.title = text;
    statusText.textContent = text;
    if (!saving) window.NotesDrive?.showSaveStatus?.();
    var dot = document.querySelector('.save-dot');
    dot.style.background = saving ? '#d9a544' : '#45b595';
  }

  var lastLibrarySave = Promise.resolve(true), archiveWrite = null, saveAttempt = 0, saveProblem = '', libraryUnavailable = false;
  function saveLibrary() {
    return notebookStorage.save(app.notes.concat(archivedNotes), app.folders, [app.currentId]);
  }
  function flushLibrary() {
    if (archiveWrite) return archiveWrite.then(flushLibrary, function () { return false; });
    return app.saveTimer ? saveNow() : lastLibrarySave;
  }

  async function updateStorageInfo() {
    var info = document.getElementById('notebookStorageInfo');
    var description = notebookStorage.expanded() ? 'Expanded storage is active.' : 'Storage expands automatically as your notebooks grow.';
    if (libraryUnavailable) description = 'The saved library could not be opened. Reload to try again.';
    try {
      if (notebookStorage.expanded() && await notebookStorage.persisted()) description += ' The browser has been asked to keep it even when the disk is short on space.';
      var estimate = await navigator.storage?.estimate();
      if (estimate?.usage) {
        var size = estimate.usage;
        description += ' This site uses about ' + (size < 1048576 ? Math.max(1, Math.round(size / 1024)) + ' KB' :
          size < 1073741824 ? (size / 1048576).toFixed(1) + ' MB' : (size / 1073741824).toFixed(1) + ' GB') + ' in this browser.';
      }
    } catch (error) { /* An estimate is optional. */ }
    info.textContent = description;
  }

  function saveSoon(note, options) {
    note = note || currentNote();
    if (note) {
      note.updatedAt = new Date().toISOString();
      if (!options?.inkOnly) MathpadNotebook.invalidate(note);
      if (note.id === app.currentId) refreshPageIntro();
    }
    setStatus('Saving…', true);
    clearTimeout(app.saveTimer);
    app.saveTimer = setTimeout(saveNow, 350);
    if (overviewMap) overviewMap.update();
  }

  function saveManySoon(notes) {
    var targets = Array.from(new Set(notes || [])).filter(function (note) { return note && app.notes.includes(note); });
    if (!targets.length) return;
    var updatedAt = new Date().toISOString();
    targets.forEach(function (note) { note.updatedAt = updatedAt; MathpadNotebook.invalidate(note); });
    if (targets.some(function (note) { return note.id === app.currentId; })) refreshPageIntro();
    setStatus('Saving…', true);
    clearTimeout(app.saveTimer);
    app.saveTimer = setTimeout(saveNow, 350);
  }

  function saveNow(origin) {
    if (archiveWrite) return archiveWrite.catch(function () {}).then(function () { return saveNow(origin); });
    // A remote commit can flush a pending local edit as well.
    var localChange = origin !== 'drive' || Boolean(app.saveTimer);
    clearTimeout(app.saveTimer);
    app.saveTimer = null;
    var attempt = ++saveAttempt;
    var writing;
    try {
      app.notes.forEach(function (note) {
        if (note.layout === 'canvas') return;
        var height = trailingPageLimit(note);
        if (height >= note.pageHeight) return;
        if (note === currentNote()) {
          if (app.drawing || app.drag || app.selectionDrawing || app.selectionGesture || textEdit || placement) return;
          setCanvasHeight(height);
          updatePagePosition();
          queueInkFrame();
        } else note.pageHeight = height;
      });
      writing = saveLibrary();
    } catch (error) {
      writing = Promise.reject(error);
    }
    lastLibrarySave = writing.then(function () {
      if (migrateInbox) {
        try { localStorage.setItem(FOLDER_REVISION_KEY, 'true'); migrateInbox = false; } catch (error) { /* this marker is optional */ }
      }
      if (attempt === saveAttempt) {
        saveProblem = '';
        if (!app.saveTimer) setStatus('Saved locally', false);
      }
      if (localChange) window.dispatchEvent(new Event('notes:saved'));
      return true;
    }, function (error) {
      if (attempt === saveAttempt) {
        var conflict = error?.name === 'LibraryChangedError';
        saveProblem = conflict ? 'Changed in another tab' : error?.name === 'QuotaExceededError' ? 'Storage is full' : 'Not saved';
        setStatus(saveProblem, true);
        showToast(conflict ? 'Your library changed in another tab. Download a backup of your changes here, then reload.' :
          'Could not save your notebooks on this device. Use Account → Back up notebooks to save a copy.');
      }
      return false;
    });
    renderNotes();
    if (!doublePane.hidden) updateDoublePicker(app.notes.find(function (item) { return item.id === doubleNoteId && item.id !== app.currentId; }));
    return lastLibrarySave;
  }

  var listDate = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' });
  function formatDate(value) {
    var date = new Date(value || Date.now());
    if (Number.isNaN(date.getTime())) return 'Today';
    var today = new Date();
    if (date.toDateString() === today.toDateString()) return 'Today';
    return listDate.format(date);
  }

  function renderNotes() {
    studio?.refresh();
    if (studio && !document.getElementById('sidebar').getClientRects().length) { app.noteListDirty = false; return; }
    if (app.activePanel?.panel.id === 'noteMenu') { app.noteListDirty = true; return; }
    app.noteListDirty = false;
    var terms = MathpadNotebook.searchTerms(searchInput.value);
    var visible = app.notes.filter(function (note) {
      return (!app.folderFilter || note.folder === app.folderFilter) && MathpadNotebook.matchesSearch(note, terms);
    });
    document.getElementById('noteCount').textContent = String(visible.length);
    if (!visible.length) {
      var empty = document.createElement('div');
      empty.className = 'empty-search';
      empty.textContent = terms.length ? 'No notes match your search.' : 'This folder is empty.';
      notesList.replaceChildren(empty);
      return;
    }
    var rows = new Map(Array.from(notesList.children, function (row) { return [row.dataset.noteId, row]; }));
    visible.sort(function (a, b) {
      return Number(b.pinned) - Number(a.pinned) || new Date(b.updatedAt || 0) - new Date(a.updatedAt || 0);
    }).forEach(function (note, index) {
      var row = rows.get(note.id) || makeNoteRow(note);
      rows.delete(note.id);
      var active = note.id === app.currentId;
      var button = row.querySelector('.note-item');
      row.classList.toggle('active', active);
      button.setAttribute('aria-current', active ? 'page' : 'false');
      button.style.setProperty('--note-colour', NOTE_COLOURS[note.colour][0]);
      button.querySelector('strong').textContent = noteName(note);
      button.querySelector('.note-date').textContent = (note.folder || DEFAULT_FOLDER) + ' · ' + formatDate(note.updatedAt);
      var pin = button.querySelector('.pin-icon');
      if (note.pinned) pin.removeAttribute('hidden');
      else pin.setAttribute('hidden', '');
      button.setAttribute('aria-label', noteName(note) + (note.pinned ? ', pinned' : ''));
      row.querySelector('.note-row-menu').setAttribute('aria-label', 'Options for ' + noteName(note));
      var next = notesList.children[index];
      if (next !== row) notesList.insertBefore(row, next || null);
    });
    rows.forEach(function (row) { row.remove(); });
  }

  function makeNoteRow(note) {
    var row = document.createElement('div');
    row.className = 'note-row';
    row.dataset.noteId = note.id;
    var button = document.createElement('button');
    button.type = 'button';
    button.className = 'note-item';
    var copy = document.createElement('span');
    copy.className = 'note-item-copy';
    var date = document.createElement('span');
    date.className = 'note-date';
    copy.append(document.createElement('strong'), date);
    button.append(makeIcon(note.layout === 'canvas' ? 'canvas' : 'page', 'note-icon'), copy, makeIcon('pin', 'pin-icon'));
    button.addEventListener('click', function () {
      if (note.id !== app.currentId) activateNote(note);
      studio?.enter();
      if (app.drawerOpen) setDrawerOpen(false, true);
    });
    var menu = document.createElement('button');
    menu.type = 'button';
    menu.className = 'icon-button note-row-menu';
    menu.setAttribute('aria-controls', 'noteMenu');
    menu.setAttribute('aria-expanded', 'false');
    menu.title = 'Notebook options';
    menu.appendChild(makeIcon('more'));
    menu.addEventListener('click', function () {
      if (app.activePanel?.anchor === menu) { closePanel(true); return; }
      closePanel();
      app.noteMenuId = note.id;
      updateNoteMenu();
      openPanel(menu, document.getElementById('noteMenu'), { side: true });
    });
    row.append(button, menu);
    return row;
  }

  function renderFolderControls() {
    var folders = app.folders.map(function (folder) { return folder.name; }).sort(function (a, b) {
      return a === DEFAULT_FOLDER ? -1 : b === DEFAULT_FOLDER ? 1 : a.localeCompare(b);
    });
    var filter = document.getElementById('folderFilter');
    var noteFolder = document.getElementById('noteFolder');
    filter.replaceChildren(new Option('All notes', ''));
    noteFolder.replaceChildren();
    folders.forEach(function (name) {
      filter.appendChild(new Option(name, name));
      noteFolder.appendChild(new Option(name, name));
    });
    if (!folders.includes(app.folderFilter)) app.folderFilter = '';
    filter.value = app.folderFilter;
    noteFolder.value = menuNote().folder;
    var folder = app.folders.find(function (item) { return item.name === app.folderFilter; });
    filter.parentElement.style.setProperty('--folder-colour', NOTE_COLOURS[folder ? folder.colour : 'iris'][0]);
    document.getElementById('folderMenuTitle').textContent = folder ? folder.name : 'Folders';
    document.getElementById('renameFolder').disabled = !folder || folder.name === DEFAULT_FOLDER;
    document.getElementById('deleteFolder').disabled = !folder || folder.name === DEFAULT_FOLDER;
  }

  // 5.41: the × on the blank-page prompt hides it for this notebook (kept for the tab's session). Turning the
  // prompt off for good stays in Settings, under Prompts, so closing it never changes a preference by surprise.
  function introDismissed(note) {
    try { return (JSON.parse(sessionStorage.getItem('notes-intro-dismissed') || '[]')).includes(note.id); } catch (e) { return false; }
  }
  function dismissIntro(note) {
    try {
      var list = JSON.parse(sessionStorage.getItem('notes-intro-dismissed') || '[]');
      if (!list.includes(note.id)) sessionStorage.setItem('notes-intro-dismissed', JSON.stringify(list.concat(note.id).slice(-50)));
    } catch (e) { /* session storage can be unavailable; the prompt then simply comes back */ }
  }

  function refreshPageIntro() {
    var note = currentNote();
    var intro = document.getElementById('pageIntro');
    intro.hidden = !note || studioPrefs.mutePrompts || app.readOnly || !app.pageIntro || introDismissed(note) || note.objects.length > 0 || note.strokes.length > 0 ||
      note.layout === 'canvas' || Object.keys(note.pdfPages || {}).length > 0 || Boolean(textEdit || placement || app.drawing);
    if (note) document.getElementById('noteLocation').textContent = note.folder || DEFAULT_FOLDER;
  }

  function renderCurrentNote() {
    bookTurn?.cancel();
    paperViewport.discardLiveZoom();
    stopBoardMotion();
    closePanel();
    var note = currentNote();
    if (!note) return;
    PAGE_WIDTH = NotesPaperGeometry.logicalWidth(note);
    studio?.noteChanged();
    titleInput.value = noteName(note);
    document.getElementById('displayTitle').textContent = titleInput.value;
    document.getElementById('editorHeading').textContent = titleInput.value || 'Untitled notebook';
    titleInput.hidden = true; document.getElementById('displayTitle').hidden = false;
    refreshPageIntro();
    document.getElementById('noteTags').value = (note.tags || []).join(', ');
    document.getElementById('gridSelect').value = note.grid || 'grid';
    updateNoteMenu();
    renderFolderControls();
    cancelPlacement();
    stopDragScroll();
    canvasScroller.scrollTop = 0;
    canvasScroller.scrollLeft = 0;
    lastScroll = 0;
    lastHorizontalScroll = 0;
    clearTimeout(app.cameraTimer);
    cameraDirty = false;
    resetPaperContacts();
    lastBoardSize = null;
    app.camera = Object.assign({ x: 0, y: 0, zoom: 1 }, note.camera);
    app.pageIndex = 0;
    if (openNoteId !== note.id) {
      finishTextEdit();
      openNoteId = note.id;
      closeWritingStrip();
      reviewCount = null;
    }
    app.selection = { strokeIds: [], objectIds: [], rect: null };
    app.penEraseHits = [];
    app.strokeEraseLastPoint = null;
    app.strokeErasePreview = false;
    showPenButtonState(false);
    pageSheet.className = 'page-sheet ' + (note.grid || 'grid');
    app.pageZoom = boundedNumber(note.pageZoom ?? (app.rememberPage ? MathpadNotebook.readView(note.id)?.zoom : null), .3, 4, 1);
    clearShapeHold();
    resetAngleDraft();
    precisionCursor.hidden = true;
    clearPdfTextSelection();
    setCanvasHeight(note.pageHeight || MIN_PAGE_HEIGHT);
    lastPageWidth = pageSheet.clientWidth;
    app.activeStroke = null;
    app.activePointerId = null;
    app.activePointerTool = null;
    app.selectionDrawing = false;
    app.selectionGesture = null;
    app.shapePreview = null;
    app.drag = null;
    app.drawing = false;
    drawAll();
    renderObjects();
    renderSelectionOverlay();
    updatePagePosition();
    renderReviewMasks();
    renderNotes();
    updateHistory();
    setStatus(saveProblem || (app.saveTimer ? 'Saving…' : 'Saved locally'), Boolean(saveProblem || app.saveTimer));
    restoreDoubleNote(note);
    refreshInkIndicator();
  }

  // Notes use continuous ink coordinates. The gaps only exist in the displayed sheet.
  function inkPageAt(y, height) {
    return Math.max(0, Math.min(height / PAGE_HEIGHT - 1, Math.floor(y / PAGE_HEIGHT)));
  }

  function paperPageAt(y, height) {
    return Math.max(0, Math.min(height / PAGE_HEIGHT - 1, Math.floor(y / PAGE_STRIDE)));
  }

  function normalizePageLayout(layout) {
    return layout === 'spread' ? 'spread' : layout === 'horizontal' || layout === 'book' ? 'book' : 'vertical';
  }

  function displayMode() {
    var layout = app.readOnly && app.readLayout || currentNote()?.layout;
    if (layout === 'canvas') return 'canvas';
    return app.printing ? 'vertical' : normalizePageLayout(layout);
  }

  function pageScale() { return displayMode() === 'canvas' ? 1 / app.camera.zoom : PAGE_WIDTH / Math.max(1, pageSheet.clientWidth); }

  function paperPosition(x, y) {
    var mode = displayMode();
    if (mode === 'canvas') return { x: x - app.camera.x, y: y - app.camera.y };
    return NotesPaperGeometry.inkToPaper(sheetGeometry(), x, y);
  }

  function getPoint(event, rect, skipGap, measuredScale) {
    if (event.target === writingInk) return pointInWritingStrip(event);
    rect = rect || pageSheet.getBoundingClientRect();
    var scale = measuredScale || pageScale();
    var paperX = (event.clientX - rect.left) * scale, paperY = (event.clientY - rect.top) * scale;
    var mode = displayMode(), height = currentNote().pageHeight;
    if (mode === 'canvas') return { x: paperX + app.camera.x, y: paperY + app.camera.y };
    return NotesPaperGeometry.paperToInk(sheetGeometry(), paperX, paperY, Boolean(skipGap));
  }

  function setCanvasHeight(height) {
    var note = currentNote(), mode = displayMode();
    var safeHeight = Math.max(MIN_PAGE_HEIGHT, Math.ceil(Number(height || MIN_PAGE_HEIGHT) / PAGE_HEIGHT) * PAGE_HEIGHT);
    if (note) note.pageHeight = safeHeight;
    app.pageIndex = Math.max(0, Math.min(app.pageIndex || 0, safeHeight / PAGE_HEIGHT - 1));
    canvasScroller.dataset.layout = mode;
    canvasScroller.dataset.grid = note?.grid || 'grid';
    if (mode === 'canvas') requestCameraUpdate();
    pageSheet.dataset.layout = mode;
    pageSheet.dataset.pageNumbers = String(app.pageNumbers);
    pageSheet.style.setProperty('--canvas-width', (PAGE_WIDTH * app.camera.zoom) + 'px');
    var paperHeight = mode === 'canvas' ? PAGE_HEIGHT : sheetGeometry().h;
    pageSheet.style.aspectRatio = PAGE_WIDTH + ' / ' + paperHeight;
    ensureScrollRoom();
    canvas.style.touchAction = 'none';
    updatePageZoomControls();
    rebuildPageBreaks(safeHeight);
    drawPdfBackgrounds();
    if (overviewMap) overviewMap.update();
  }

  function boardFitWidth() {
    var mode = displayMode();
    if (mode === 'spread' || mode === 'book') {
      var board = sheetGeometry(), narrow = canvasScroller.clientWidth < 640;
      var showTools = !document.body.classList.contains('writing-focus-mode') && !app.readOnly && !app.dockFolded;
      var side = showTools && ['left','right'].includes(app.toolbarPosition);
      var toolbar = document.querySelector('#floatingTools .toolbar');
      var edge = narrow ? 12 : 24, barWidth = side ? (toolbar.offsetWidth || (narrow ? 43 : 70)) : 0;
      var dockRoom=side?barWidth+(narrow?14:32):0;
      var left=edge+(side&&app.toolbarPosition==='left'?dockRoom:0),right=edge+(side&&app.toolbarPosition==='right'?dockRoom:0);
      var rail = document.getElementById('pageRail');
      if (rail && !rail.hidden && !narrow) left = Math.max(left, rail.offsetLeft + rail.offsetWidth + edge);
      var room=Math.max(1,canvasScroller.clientWidth-left-right);
      if (mode === 'book') {
        var h = Math.max(1, canvasScroller.clientHeight - 88);
        var two = room >= 700 && room / h >= 1.16 && !matchMedia('(orientation: portrait)').matches;
        var spread = two ? 2 + PAGE_GAP / PAGE_WIDTH : 1;
        return {width:Math.max(1,Math.floor(Math.min(room/spread,h*PAGE_WIDTH/PAGE_HEIGHT))), spread:spread, left:left, right:right};
      }
      var top = narrow ? 10 : 16, bottom = top;
      if (showTools) {
        // Keep the book clear of the controls at Fit, including when a Subdock opens.
        if (!side) {
          var mainDockRoom = Math.max(46, toolbar.offsetHeight) + 15;
          var dockRoomWithOptions = mainDockRoom + 43;
          if (app.toolbarPosition === 'top') top = app.dockOpposite ? mainDockRoom : dockRoomWithOptions;
          else bottom = app.dockOpposite ? mainDockRoom : dockRoomWithOptions;
        }
        if (side || app.dockOpposite) {
          var optionsAtTop = app.dockOpposite && app.toolbarPosition !== 'top';
          if (optionsAtTop) top = Math.max(top, 56);
          else bottom = Math.max(bottom, 56);
        }
      }
      var height = Math.max(1, canvasScroller.clientHeight - top - bottom);
      return { width: Math.min(PAGE_WIDTH, Math.max(1, Math.floor(Math.min(room * PAGE_WIDTH / board.w, height * PAGE_WIDTH / PAGE_HEIGHT)))),
        spread: board.w / PAGE_WIDTH, left: left, right: right, top: top, height: height };
    }
    var style = getComputedStyle(canvasScroller);
    var pad = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight);
    return { width: Math.min(PAGE_WIDTH, Math.max(1, canvasScroller.clientWidth - pad)), spread: 1 };
  }

  function ensureScrollRoom() {
    var mode = displayMode();
    if (mode === 'canvas') {
      canvas.style.width = canvasScroller.clientWidth + 'px';
      canvas.style.height = canvasScroller.clientHeight + 'px';
      return;
    }
    var fit = boardFitWidth();
    var width = app.printing ? fit.width : Math.max(1, Math.round(fit.width * app.pageZoom));
    pageSheet.style.setProperty('--paged-width', width + 'px');
    app.pagedWidthPx = width;
    if (mode === 'book') {
      var spread = (currentNote().pageHeight / PAGE_HEIGHT - 1) * (PAGE_WIDTH + PAGE_GAP) + PAGE_WIDTH;
      canvas.style.width = (spread / PAGE_WIDTH * 100) + 'cqw';
      var spare = Math.max(0, canvasScroller.clientWidth - fit.left - fit.right - width * spread / PAGE_WIDTH);
      var horizontalEdge = fit.left + Math.round(spare / 2);
      canvasScroller.style.setProperty('--book-margin', horizontalEdge + 'px');
      canvasScroller.style.setProperty('--book-right',fit.right + Math.round(spare/2) + 'px');
      canvasScroller.style.setProperty('--book-top', Math.max(9, (canvasScroller.clientHeight - 72 - width * PAGE_HEIGHT / PAGE_WIDTH) / 2) + 'px');
      canvasScroller.style.setProperty('--book-bottom', '80px');
    } else if (mode === 'spread') {
      var board = sheetGeometry();
      canvas.style.width = (board.w / PAGE_WIDTH * 100) + 'cqw';
      var extra=Math.max(0,(canvasScroller.clientWidth-width*fit.spread-fit.left-fit.right)/2);
      canvasScroller.style.setProperty('--spread-margin',fit.left+extra+'px');
      canvasScroller.style.setProperty('--spread-right',fit.right+extra+'px');
      pageSheet.style.setProperty('--spread-width', (fit.spread * 100) + 'cqw');
      canvasScroller.style.setProperty('--spread-top', (fit.top + Math.max(0, (fit.height - width * PAGE_HEIGHT / PAGE_WIDTH) / 2)) + 'px');
    } else canvas.style.width = '';
    canvas.style.height = '';
    var tail = Math.max(88, canvasScroller.clientHeight - PAGE_HEIGHT * width / PAGE_WIDTH + 24);
    canvasScroller.style.setProperty('--paper-end-space', tail + 'px');
  }

  function updatePageZoomControls() {
    var infinite = displayMode() === 'canvas';
    var zoom = infinite ? app.camera.zoom : app.pageZoom;
    var position = document.getElementById('resetCanvas');
    position.textContent = Math.round(zoom * 100) + '%';
    canvasScroller.dataset.zoomed = String(!infinite && zoom > 1);
    position.setAttribute('aria-label', infinite ? 'Reset infinite canvas view' : 'Reset page zoom');
    document.getElementById('fitPage').hidden = infinite;
    var notebook = menuNote();
    if (notebook) {
      document.getElementById('noteLayoutRow').hidden = notebook.layout === 'canvas';
      document.getElementById('pageLayout').value = app.readOnly && app.readLayout || notebook.layout;
    }
  }

  function rebuildPageBreaks(height) {
    var cards = document.getElementById('pageCards');
    var numbers = document.getElementById('paperNumbers');
    cards.replaceChildren();
    numbers.replaceChildren();
    var note = currentNote();
    if (!note || displayMode() === 'canvas') return;
    var pageCount = Math.max(1, Math.ceil(height / PAGE_HEIGHT));
    var spread = displayMode() === 'spread', board = sheetGeometry();
    var first = spread ? board.first : 0, end = spread ? first + 2 : pageCount;
    for (var index = first; index < end; index += 1) {
      var card = document.createElement('div');
      var paper = pagePaperFor(note, index);
      card.className = 'page-card ' + (index < pageCount ? paper : 'endpaper');
      card.dataset.page = index;
      if(note.pageOptions?.[index]?.bookmarked)card.classList.add('marked-leaf');
      card.style.setProperty('--paper-cell', window.MathpadPaperGrid.cellSize(paper) * 100 / PAGE_WIDTH + 'cqw');
      if (pdfPageKey(note, index)) card.classList.add('pdf-page');
      var offset = NotesPaperGeometry.origin(board, index);
      card.style.left = (offset.x / PAGE_WIDTH * 100) + 'cqw';
      card.style.top = (offset.y / PAGE_WIDTH * 100) + 'cqw';
      card.style.width = '100cqw';
      card.style.height = (PAGE_HEIGHT / PAGE_WIDTH * 100) + 'cqw';
      var numberPage = document.createElement('div');
      numberPage.className = 'paper-number-page' + (pdfPageKey(note, index) ? ' pdf-page' : '');
      numberPage.style.cssText = card.style.cssText;
      var number = document.createElement('span');
      number.className = 'paper-number';
      number.textContent = index + 1;
      numberPage.appendChild(number);
      cards.appendChild(card);
      if (index < pageCount) numbers.appendChild(numberPage);
    }
  }

  function updatePagePosition(fromScroll) {
    var note = currentNote();
    if (!note) return;
    var mode = displayMode();
    var label = document.getElementById('pagePositionLabel');
    var positionButton = document.getElementById('pagePosition');
    if (!fromScroll) {
      positionButton.hidden = mode === 'canvas';
      document.querySelector('.book-navigation').hidden = mode === 'canvas';
      document.getElementById('bookCorners').hidden = mode !== 'spread';
    }
    if (mode === 'canvas') return;
    var pageCount = note.pageHeight / PAGE_HEIGHT;
    if (mode === 'book') {
      var scale = pageScale(), stride = PAGE_WIDTH + PAGE_GAP;
      var left = (canvasScroller.scrollLeft - pageSheet.offsetLeft) * scale;
      var right = left + canvasScroller.clientWidth * scale;
      var centre = app.pageIndex * stride + PAGE_WIDTH / 2;
      if (app.pageIndex >= pageCount || centre < left || centre > right) {
        app.pageIndex = Math.max(0, Math.min(pageCount - 1, Math.round(left / stride)));
      }
    } else if (mode !== 'spread') {
      var paperY = (canvasScroller.scrollTop - pageSheet.offsetTop + 8) * pageScale();
      app.pageIndex = paperPageAt(paperY, note.pageHeight);
    }
    var first = mode === 'spread' ? sheetGeometry().first : app.pageIndex;
    var text = (first + 1) + (mode === 'spread' && first + 1 < pageCount ? '–' + (first + 2) : '') + ' of ' + pageCount;
    if (fromScroll && label.textContent === text) return;
    var book = mode === 'spread', nextExists = first + (book ? 2 : 1) < pageCount;
    var offerPage = book && !nextExists && canAddBookPage();
    var previous = document.getElementById('previousLeaf'), next = document.getElementById('nextLeaf');
    previous.disabled = first <= 0;
    next.disabled = !nextExists && !offerPage;
    var previousLabel = book ? 'Previous spread' : 'Previous page';
    var nextLabel = offerPage ? 'Add a page' : book ? 'Next spread' : 'Next page';
    previous.setAttribute('aria-label', previousLabel);
    next.setAttribute('aria-label', nextLabel);
    previous.title = previousLabel;
    next.title = nextLabel;
    next.querySelector('use').setAttribute('href', offerPage ? '#i-plus' : '#i-next');
    if (book) {
      var backCorner = document.querySelector('[data-book-turn="-1"]');
      var nextCorner = document.querySelector('[data-book-turn="1"]');
      backCorner.hidden = previous.disabled;
      nextCorner.hidden = next.disabled;
      nextCorner.toggleAttribute('data-add-page', offerPage);
      nextCorner.setAttribute('aria-label', offerPage ? nextLabel : 'Turn to next spread');
      updateBookCornerLabels();
    }
    positionButton.setAttribute('aria-label','Pages '+text+'. Page actions');
    if (label.textContent !== text) {
      label.textContent = text;
      studio?.markPage();
      refreshInkIndicator();
    }
  }

  function visiblePageIndices() {
    var height = currentNote().pageHeight, total = height / PAGE_HEIGHT;
    if (app.printing) return Array.from({ length: total }, function (_, index) { return index; });
    var book = displayMode() === 'book', scale = pageScale();
    if (displayMode() === 'spread') return NotesPaperGeometry.visible(sheetGeometry(), (canvasScroller.scrollLeft-pageSheet.offsetLeft)*scale,
      (canvasScroller.scrollTop-pageSheet.offsetTop)*scale, canvasScroller.clientWidth*scale, canvasScroller.clientHeight*scale, 150*scale);
    var start = book ? canvasScroller.scrollLeft - pageSheet.offsetLeft : canvasScroller.scrollTop - pageSheet.offsetTop;
    var span = book ? canvasScroller.clientWidth : canvasScroller.clientHeight;
    var stride = book ? PAGE_WIDTH + PAGE_GAP : PAGE_STRIDE;
    var first = Math.max(0, Math.min(total - 1, Math.floor((start - 100) * scale / stride)));
    var last = Math.min(total - 1, Math.floor((start + span + 160) * scale / stride));
    return Array.from({ length: Math.max(1, last - first + 1) }, function (_, index) { return first + index; });
  }

  function samePages(a, b) {
    return a.length === b.length && a.every(function (page, i) { return page === b[i]; });
  }

  function canvasTiles(layer, indices) {
    var wanted = new Set(indices.map(String));
    Array.from(layer.children).forEach(function (item) {
      if (!wanted.has(item.dataset.tile)) item.remove();
    });
    var scale = 1 / pageScale(), infinite = displayMode() === 'canvas';
    // Printing draws every page at once, so the resolution steps down for long notebooks to stay within memory.
    var pages = currentNote().pageHeight / PAGE_HEIGHT;
    // Printed pages get about 2400px across for short notebooks (about 300 dpi on A4), stepping down for long ones to stay in memory.
    // The width respects a memory budget of about 28 million pixels across every page's ink and PDF canvases (about 110 MB), because a
    // browser quietly leaves canvases blank once there are too many large ones; the 5.21 resolution (up to 2400px) did exactly that and
    // printed all-white pages. About 1900px across (about 230 dpi on A4) for a few pages, less for many.
    var printWidth = Math.max(700, Math.min(1900, Math.sqrt(28e6 / (2 * Math.max(1, pages)) / (PAGE_HEIGHT / PAGE_WIDTH))));
    var density = app.printing ? Math.max(1, printWidth / Math.max(1, PAGE_WIDTH * scale)) : Math.min(2, window.devicePixelRatio || 1);
    return indices.map(function (index) {
      var tile = layer.querySelector('[data-tile="' + index + '"]');
      if (!tile) {
        tile = document.createElement('canvas');
        tile.dataset.tile = index;
        tile.className = 'paper-tile';
        layer.appendChild(tile);
      }
      var position = infinite ? { x: 0, y: 0 } : paperPosition(0, index * PAGE_HEIGHT);
      var w = infinite ? canvasScroller.clientWidth : PAGE_WIDTH * scale;
      var h = infinite ? canvasScroller.clientHeight : PAGE_HEIGHT * scale;
      var cssW = infinite ? w + 'px' : '100cqw';
      var cssH = infinite ? h + 'px' : (PAGE_HEIGHT / PAGE_WIDTH * 100) + 'cqw';
      var layoutKey = [position.x, position.y, PAGE_WIDTH, cssW, cssH].join('/');
      if (tile.layoutKey !== layoutKey) {
        tile.style.left = (position.x / PAGE_WIDTH * 100) + 'cqw';
        tile.style.top = (position.y / PAGE_WIDTH * 100) + 'cqw';
        tile.style.width = cssW;
        tile.style.height = cssH;
        tile.layoutKey = layoutKey;
      }
      var rasterWidth = Math.max(1, Math.round(w * density));
      var rasterHeight = Math.max(1, Math.round(h * density));
      if (tile.width !== rasterWidth || tile.height !== rasterHeight) {
        if (tile.width !== rasterWidth) tile.width = rasterWidth;
        if (tile.height !== rasterHeight) tile.height = rasterHeight;
        tile.renderKey = null;
      }
      return tile;
    });
  }

  var pageLimitCache = new WeakMap();
  function requiredPageHeight(note) {
    var cached = pageLimitCache?.get(note);
    if (cached && cached.strokes === note.strokes && cached.objects === note.objects &&
        cached.options === note.pageOptions && cached.pdf === note.pdfPages) return cached.height;
    var occupied = lastPdfPage(note);
    Object.keys(note.pageOptions || {}).forEach(function (index) { occupied = Math.max(occupied, Number(index) + 1); });
    note.strokes.forEach(function (stroke) {
      if (stroke.mode === 'erase') return;
      stroke.points.forEach(function (point) { occupied = Math.max(occupied, Math.floor(point.y / PAGE_HEIGHT) + 1); });
    });
    note.objects.forEach(function (object) { occupied = Math.max(occupied, Math.floor(object.y / PAGE_HEIGHT) + 1); });
    var height = Math.max(0, occupied) * PAGE_HEIGHT;
    pageLimitCache?.set(note, { strokes: note.strokes, objects: note.objects, options: note.pageOptions, pdf: note.pdfPages, height: height });
    return height;
  }

  function trailingPageLimit(note) { return requiredPageHeight(note) + TRAILING_PAGES * PAGE_HEIGHT; }

  function updateBookCornerLabels() {
    var top = !document.getElementById('writingStrip').hidden;
    var showHints = !studioPrefs.mutePrompts && studioPrefs.toolPrompts;
    document.querySelectorAll('[data-book-turn]').forEach(function (corner) {
      corner.dataset.corner = top ? 'top' : 'bottom';
      var hint = corner.hasAttribute('data-add-page') ? 'Add a page' : 'Drag the corner or click to turn';
      if (showHints) corner.title = hint;
      else corner.removeAttribute('title');
    });
  }

  function canAddBookPage() {
    var note = currentNote();
    return !app.readOnly && note.pageHeight + PAGE_HEIGHT <= trailingPageLimit(note);
  }

  function addBookPage() {
    if (!canAddBookPage() || bookTurn.busy() || app.drawing || app.drag || app.selectionGesture) return;
    var index = currentNote().pageHeight / PAGE_HEIGHT;
    if (!extendCanvas(true)) return;
    if (index % 2 === 0 && bookTurn.step(1)) return;
    jumpToPage(index);
  }

  function extendCanvas(record) {
    var note = currentNote();
    if (note.pageHeight + PAGE_HEIGHT > trailingPageLimit(note)) {
      if (record) showToast('There are already five blank pages at the end.', 'hint');
      return false;
    }
    if (record) checkpoint(true);
    setCanvasHeight(note.pageHeight + PAGE_HEIGHT);
    drawAll();
    if (app.selection.rect) updateSelectionFrame(app.selection.rect);
    updatePagePosition();
    saveSoon();
    return true;
  }

  function pdfPageKey(note, index) {
    return note.pdfPages?.[index];
  }

  function lastPdfPage(note) {
    return Object.keys(note.pdfPages || {}).reduce(function (last, index) {
      return Math.max(last, Number(index) + 1);
    }, 0);
  }

  function shiftPageEntries(entries, page, count) {
    return Object.fromEntries(Object.entries(entries || {}).flatMap(function ([index, value]) {
      index = Number(index);
      if (count < 0 && index >= page && index < page - count) return [];
      return [[index >= page ? index + count : index, value]];
    }));
  }

  var pdfWords = new Map(), pdfTextSelection = null, scanQueue = Promise.resolve();
  var pdfHighlights = document.getElementById('pdfHighlights');
  var pdfCopy = document.getElementById('copyPdfText');

  function canSelectPdfText() {
    return app.pdfTextSelect && app.tool === 'select' && app.selectMode === 'object' && !app.printing;
  }

  function warmPdfText(note, indices) {
    if (!canSelectPdfText()) return;
    indices.slice().sort(function (a, b) { return Math.abs(a - app.pageIndex) - Math.abs(b - app.pageIndex); }).forEach(function (index) {
      var key = pdfPageKey(note, index);
      if (pdfWords.has(key)) return;
      var request = { loading: true };
      pdfWords.set(key, request);
      loadPdfPage(key).then(function (page) {
        if (pdfWords.get(key) !== request) return;
        if (!page) { pdfWords.set(key, { words: [] }); return; }
        if (page.words?.length || page.scanned) {
          pdfWords.set(key, { words: page.words || [] });
          return;
        }
        scanQueue = scanQueue.then(async function () {
          if (pdfWords.get(key) !== request) return;
          if (!canSelectPdfText() || note !== currentNote() || !visiblePageIndices().includes(index) || pdfPageKey(note, index) !== key) {
            pdfWords.delete(key);
            return;
          }
          var hint = document.getElementById('pdfScanStatus');
          hint.hidden = false;
          try {
            var words = await window.MathpadPdf.scan(page.dataUrl);
            if (pdfWords.get(key) === request) pdfWords.set(key, { words: words });
            if (app.notes.includes(note)) await savePdfPage(key, Object.assign({}, page, { words: words, scanned: true }));
          } catch (error) {
            if (pdfWords.get(key) === request) {
              pdfWords.set(key, { error: true });
              if (canSelectPdfText() && note === currentNote()) showToast('Text recognition could not read this PDF page.');
            }
          } finally { hint.hidden = true; }
        });
      }).catch(function () { if (pdfWords.get(key) === request) pdfWords.set(key, { error: true }); });
    });
  }

  function pdfWordAt(point) {
    if (!point || !canSelectPdfText() || displayMode() === 'canvas') return null;
    var page = Math.floor(point.y / PAGE_HEIGHT);
    var key = pdfPageKey(currentNote(), page), words = pdfWords.get(key)?.words;
    if (!words?.length) return null;
    var index = words.findIndex(function (word) {
      return window.MathpadPdf.wordDistance(word, point.x, point.y - page * PAGE_HEIGHT) === 0;
    });
    return index < 0 ? null : { page: page, key: key, words: words, index: index };
  }

  function clearPdfTextSelection() {
    if (!pdfTextSelection) return;
    pdfTextSelection = null;
    pdfHighlights.replaceChildren();
    updateSelectionCommands();
  }

  function selectedPdfWords() {
    if (!pdfTextSelection || !canSelectPdfText()) return [];
    var { words, index, end } = pdfTextSelection;
    return words.slice(Math.min(index, end), Math.max(index, end) + 1);
  }

  function renderPdfTextSelection() {
    var selected = pdfTextSelection;
    if (!selected) return;
    var origin = paperPosition(0, selected.page * PAGE_HEIGHT);
    var layer = document.createDocumentFragment();
    for (var word of selectedPdfWords()) {
      var mark = document.createElement('span');
      mark.style.left = (origin.x + word.x) / PAGE_WIDTH * 100 + 'cqw';
      mark.style.top = (origin.y + word.y) / PAGE_WIDTH * 100 + 'cqw';
      mark.style.width = word.w / PAGE_WIDTH * 100 + 'cqw';
      mark.style.height = word.h / PAGE_WIDTH * 100 + 'cqw';
      if (word.angle) mark.style.transform = 'rotate(' + word.angle + 'rad)';
      layer.appendChild(mark);
    }
    pdfHighlights.replaceChildren(layer);
  }

  function selectPdfText(selection) {
    pdfTextSelection = selection;
    app.selection = { strokeIds: [], objectIds: [], rect: null };
    app.dockOpen = true;
    renderSelectionOverlay();
    renderPdfTextSelection();
    refreshToolDocks();
  }

  function beginPdfTextSelection(event, point) {
    var match = event.target === canvas && !isPenButtonHeld(event) && pdfWordAt(point);
    if (!match) return false;
    event.preventDefault();
    canvas.setPointerCapture(event.pointerId);
    selectPdfText(Object.assign(match, { end: match.index, pointer: event.pointerId }));
    return true;
  }

  function selectPdfWordsInBox(rect, start) {
    if (!canSelectPdfText() || displayMode() === 'canvas') return false;
    var page = Math.floor(start.y / PAGE_HEIGHT);
    var key = pdfPageKey(currentNote(), page), words = pdfWords.get(key)?.words;
    if (!words?.length) return false;
    var box = rectangleOutline(Object.assign({}, rect, { y: rect.y - page * PAGE_HEIGHT }));
    var selected = [];
    words.forEach(function (word) {
      var outline = window.MathpadPdf.wordOutline(word);
      if (lassoHitsPolyline(outline.concat(outline[0]), box) ||
          box.some(function (point) { return window.MathpadPdf.wordDistance(word, point.x, point.y) === 0; })) {
        selected.push(Object.assign({}, word));
      }
      if (word.breakAfter && selected.length) selected.at(-1).breakAfter = true;
    });
    if (!selected.length) return false;
    selectPdfText({ page: page, key: key, words: selected, index: 0, end: selected.length - 1, pointer: null });
    return true;
  }

  function movePdfTextSelection(event) {
    var selected = pdfTextSelection;
    if (selected?.pointer !== event.pointerId) return false;
    event.preventDefault();
    var point = getPoint(event, null, true);
    if (!point || Math.floor(point.y / PAGE_HEIGHT) !== selected.page) return true;
    var closest = -1, distance = Infinity, y = point.y - selected.page * PAGE_HEIGHT;
    selected.words.forEach(function (word, index) {
      var gap = window.MathpadPdf.wordDistance(word, point.x, y);
      if (gap < distance) { distance = gap; closest = index; }
    });
    if (closest >= 0 && distance <= selected.words[closest].h * .7 && closest !== selected.end) {
      selected.end = closest;
      renderPdfTextSelection();
    }
    return true;
  }

  function endPdfTextSelection(event) {
    if (pdfTextSelection?.pointer !== event.pointerId) return false;
    if (event.type === 'pointercancel') clearPdfTextSelection();
    else pdfTextSelection.pointer = null;
    return true;
  }

  function selectedPdfText() {
    return selectedPdfWords().map(function (word) {
      return word.text + (word.breakAfter ? '\n' : ' ');
    }).join('').trim();
  }

  pdfCopy.addEventListener('click', async function () {
    var text = selectedPdfText();
    if (!text) return;
    try { await navigator.clipboard.writeText(text); showToast('PDF text copied.','action'); }
    catch (error) { showToast('Press Ctrl+C (⌘C on a Mac) to copy the selected text.'); }
  });

  document.addEventListener('copy', function (event) {
    if (document.querySelector('dialog[open]') || event.target.closest?.('input, textarea, [contenteditable]')) return;
    var text = selectedPdfText();
    if (text && event.clipboardData) {
      event.clipboardData.setData('text/plain', text);
      event.preventDefault();
    }
  });

  // Share in-flight reads between scrolling, warming and printing. An old
  // read must never replace a newer image after switching books or eviction.
  var pdfOwner, pdfWarmTimer, preparingPrint;
  function readRaster(key) {
    var cache = app.pdfCache;
    if (cache[key]) return Promise.resolve(cache[key]);
    var pending = loadPdfRaster(key).then(async function (src) {
      if (!src || cache[key] !== pending) return null;
      var image = new Image();
      image.src = src;
      try { await image.decode(); }
      catch {
        if (!image.complete) await new Promise(function (done) { image.onload = image.onerror = done; });
      }
      return image.naturalWidth ? image : null;
    }).catch(function () { return null; }).then(function (image) {
      if (cache !== app.pdfCache || cache[key] !== pending) return null;
      if (!image) { delete cache[key]; return null; }
      cache[key] = image;
      if (paintedPdfPages.some(function (index) { return pdfPageKey(pdfOwner, index) === key; })) queuePdfFrame();
      return image;
    });
    cache[key] = pending;
    return pending;
  }

  function setPdfOwner(note) {
    if (pdfOwner === note) return;
    pdfOwner = note;
    app.pdfCache = Object.create(null);
    pdfWords.clear();
    clearTimeout(pdfWarmTimer);
    // A small import can stay ready for the browser's native print command.
    var keys = Object.values(note?.pdfPages || {});
    if (!keys.length || keys.length > 80) return;
    var cache = app.pdfCache;
    pdfWarmTimer = setTimeout(async function next() {
      if (cache !== app.pdfCache || !keys.length) return;
      await readRaster(keys.shift());
      if (cache === app.pdfCache) pdfWarmTimer = setTimeout(next, 50);
    }, 1200);
  }

  function trimPdfCache(note, indices) {
    if (app.printing || preparingPrint || !note) return;
    var keys = Object.keys(app.pdfCache);
    if (keys.length <= 12 && pdfWords.size <= 12) return;
    var visible = new Set(indices.map(function (i) { return pdfPageKey(note, i); }));
    // Keep a small buffer for backtracking without retaining every decoded
    // page of a textbook. The print path explicitly prepares the whole book.
    if (keys.length > 12 && Object.keys(note.pdfPages || {}).length > 80) {
      var extra = keys.length - Math.max(12, visible.size);
      for (var key of keys) {
        if (extra <= 0) break;
        if (!visible.has(key)) { delete app.pdfCache[key]; extra--; }
      }
    }
    for (var id of pdfWords.keys()) {
      if (pdfWords.size <= 12) break;
      if (!visible.has(id)) pdfWords.delete(id);
    }
  }

  var pdfFrame = 0, paintedPdfPages = [];
  function queuePdfFrame() {
    if (!pdfFrame) pdfFrame = requestAnimationFrame(function () { drawPdfBackgrounds(); });
  }

  function drawPdfBackgrounds(visible) {
    cancelAnimationFrame(pdfFrame);
    pdfFrame = 0;
    var note = currentNote();
    setPdfOwner(note);
    paintedPdfPages = note && displayMode() !== 'canvas' ? (visible || visiblePageIndices()) : [];
    var indices = paintedPdfPages.filter(function (index) { return pdfPageKey(note, index); });
    var tiles = canvasTiles(pdfCanvas, indices);
    trimPdfCache(note, indices);
    warmPdfText(note, indices);
    tiles.forEach(function (tile, index) {
      var key = pdfPageKey(note, indices[index]);
      var cached = app.pdfCache[key];
      var imageToDraw = cached && cached.complete && cached.naturalWidth ? cached : null;
      if (tile.renderKey !== imageToDraw) {
        var context = tile.getContext('2d');
        context.clearRect(0, 0, tile.width, tile.height);
        if (imageToDraw) context.drawImage(imageToDraw, 0, 0, tile.width, tile.height);
        tile.renderKey = imageToDraw;
      }
      if (!cached) readRaster(key);
    });
  }

  var inkRenderer = window.NotesInkRenderer.create({
    state: app, layers: { canvas, markerCanvas, inkPreview, markerPreview },
    pageHeight: PAGE_HEIGHT, pageRadius: PAGE_RADIUS,
    currentNote, isInfinite: function () { return displayMode() === 'canvas'; },
    visiblePageIndices, canvasTiles, inkPageAt, objectBounds, inkForPaper, afterDraw: drawWritingStrip,
    viewForPage: function (index, infinite) {
      if (infinite) {
        var scale = pageScale();
        return { x: app.camera.x, y: app.camera.y, w: canvasScroller.clientWidth * scale, h: canvasScroller.clientHeight * scale };
      }
      return { x: 0, y: index * PAGE_HEIGHT, w: PAGE_WIDTH, h: PAGE_HEIGHT };
    }
  });
  var { drawAll, queueInkFrame, drawInkRegion, inkBounds, cachedInkBounds, animateFill } = inkRenderer;

  function recordShapeCuts(note, eraser) {
    var eraseBounds = strokeBounds(eraser);
    note.objects = note.objects.map(function (shape) {
      if (shape.type !== 'shape' || !boxesIntersect(objectBounds(shape), eraseBounds)) return shape;
      var radius = (eraser.width * (eraser.brush === 'square' ? Math.SQRT2 : 1) + (shape.lineWidth || 4)) / 2;
      var paths = shapePaths(shape);
      var hit = eraser.points.some(function (to, index) {
        var from = eraser.points[Math.max(0, index - 1)];
        return paths.some(function (path) { return pathHitsSweep(path, from, to, radius); });
      });
      if (!hit) return shape;
      var cut = {
        w: shape.w, h: shape.h, width: eraser.width, brush: eraser.brush,
        points: eraser.points.map(function (point) {
          var x = point.x - shape.x, y = point.y - shape.y;
          return { x: shape.flipX ? shape.w - x : x, y: shape.flipY ? shape.h - y : y };
        })
      };
      return Object.assign({}, shape, { cuts: (shape.cuts || []).concat(cut) });
    });
  }

  function snapshot(pageChanged) {
    var note = currentNote();
    var state = { strokes: note.strokes, objects: note.objects };
    if (pageChanged) {
      state.deletedPages = note.deletedPages || [];
      state.pageHeight = note.pageHeight;
      state.pageOptions = note.pageOptions;
      state.pdfPages = note.pdfPages;
      state.pdfFileName = note.pdfFileName;
      state.pdfText = note.pdfText;
    }
    return state;
  }

  function checkpoint(pageChanged) {
    app.undoStack.push(snapshot(pageChanged));
    if (app.undoStack.length > 60) app.undoStack.shift();
    app.redoStack = [];
    updateHistory();
  }

  function updateHistory() {
    document.getElementById('undo').disabled = !app.undoStack.length;
    document.getElementById('redo').disabled = !app.redoStack.length;
  }

  function penButtonContact(event) {
    if (event.pointerType !== 'pen') return false;
    var buttonMask = (event.buttons & 2) !== 0 || (event.buttons & 4) !== 0 || (event.buttons & 32) !== 0;
    var buttonPressed = event.type === 'pointerdown' && (event.button === 1 || event.button === 2 || event.button === 5);
    return buttonMask || buttonPressed;
  }

  function isPenButtonHeld(event) {
    return app.penButtonMode !== 'off' && penButtonContact(event);
  }

  function penButtonTool() {
    return app.penButtonMode === 'erase' ? app.defaultEraser : app.penButtonMode;
  }

  function showPenButtonState(active, tool) {
    app.penButtonActive = active;
    document.body.classList.toggle('pen-button-active', active);
    var badge = document.getElementById('penButtonState');
    badge.classList.toggle('active', active);
    badge.hidden = !active;
    var labels = { 'stroke-eraser': 'Release to erase', eraser: 'Precision eraser', select: 'Select', scroll: 'Scroll' };
    badge.textContent = active ? labels[tool] || '' : '';
    updateToolButtons(active ? tool : app.tool);
  }

  function collectObjectEraseHits(from, to, radius, hits) {
    var bounds = app.eraseObjectBounds || (app.eraseObjectBounds = new Map());
    currentNote().objects.forEach(function (object) {
      if (hits.has(object.id) || object.type === 'shape' || object.type === 'reveal') return;
      if (!bounds.has(object.id)) bounds.set(object.id, objectBounds(object));
      if (!eraserHitsBox(bounds.get(object.id), from, to, radius)) return;
      hits.add(object.id);
      objectElements.get(object.id)?.element.classList.add('erase-pending');
    });
  }

  function clearErasePreview() {
    app.penEraseHits.forEach(function (id) { objectElements.get(id)?.element.classList.remove('erase-pending'); });
    app.penEraseHits = [];
    app.eraseObjectBounds = null;
    app.strokeEraseLastPoint = null;
    app.strokeErasePreview = false;
  }

  function eraseSweepStart(previous, point) {
    if (!previous || displayMode() !== 'canvas' && Math.floor(previous.y / PAGE_HEIGHT) !== Math.floor(point.y / PAGE_HEIGHT)) return point;
    return previous;
  }

  function updateStrokeErasePreview(point) {
    if (!point) { app.strokeEraseLastPoint = null; return; }
    var note = currentNote(), radius = app.strokeEraserWidth / 2;
    var previous = eraseSweepStart(app.strokeEraseLastPoint, point);
    var hits = new Set(app.penEraseHits), sweep = sweepBounds(previous, point, radius);
    note.strokes.forEach(function (stroke) {
      if (hits.has(stroke.id) || stroke.mode === 'erase') return;
      if (boxesIntersect(cachedInkBounds(stroke), sweep) && strokeHitsSweep(stroke, previous, point, radius)) hits.add(stroke.id);
    });
    note.objects.forEach(function (object) {
      if (object.type !== 'shape' || hits.has(object.id)) return;
      var limit = radius + (object.lineWidth || 4) / 2;
      if (boxesIntersect(cachedInkBounds(object), sweep) && shapePaths(object).some(function (path) {
        return pathHitsSweep(path, previous, point, limit);
      })) hits.add(object.id);
    });
    collectObjectEraseHits(previous, point, radius, hits);
    if (hits.size !== app.penEraseHits.length) {
      app.penEraseHits = Array.from(hits);
      queueInkFrame();
    }
    app.strokeEraseLastPoint = point;
  }

  function commitStrokeErasePreview() {
    var hitIds = app.penEraseHits;
    clearErasePreview();
    if (!deleteItems(hitIds, hitIds)) drawAll();
  }

  function previewPrecisionErase(stroke, fromIndex) {
    var hits = new Set(app.penEraseHits);
    var radius = stroke.width / 2 * (stroke.brush === 'square' ? Math.SQRT2 : 1);
    for (var i = fromIndex; i < stroke.points.length; i += 1) {
      var point = stroke.points[i];
      collectObjectEraseHits(eraseSweepStart(stroke.points[i - 1], point), point, radius, hits);
    }
    app.penEraseHits = Array.from(hits);
  }

  function objectBounds(object) {
    if (object.type === 'shape') {
      var points = shapePaths(object).flat();
      var xs = points.map(function (point) { return point.x; });
      var ys = points.map(function (point) { return point.y; });
      var pad = Math.max(6, (object.lineWidth || 4) / 2);
      var left = Math.min.apply(null, xs), top = Math.min.apply(null, ys);
      var right = Math.max.apply(null, xs), bottom = Math.max.apply(null, ys);
      if (object.label || object.shape === 'angle') {
        var halfLabel = (object.label?.length || 4) * 4.5;
        var centre = object.x + object.w / 2;
        left = Math.min(left, centre - halfLabel);
        right = Math.max(right, centre + halfLabel);
        top = Math.min(top, object.y - 23);
      }
      return { x: left - pad, y: top - pad, w: right - left + pad * 2, h: bottom - top + pad * 2 };
    }
    var element = objectsLayer.querySelector('[data-object-id="' + object.id + '"]');
    if (element) {
      var rect = element.getBoundingClientRect();
      return { x: object.x, y: object.y,
        w: rect.width * pageScale(), h: rect.height * pageScale() };
    }
    return { x: object.x || 0, y: object.y || 0, w: object.w || 80, h: object.h || 36 };
  }

  function selectionBounds() {
    var note = currentNote();
    var boxes = selectedStrokes(note).map(strokeBounds);
    note.objects.forEach(function (object) {
      if (app.selection.objectIds.indexOf(object.id) !== -1) boxes.push(objectBounds(object));
    });
    boxes = boxes.filter(Boolean);
    if (!boxes.length) return null;
    var left = Math.min.apply(null, boxes.map(function (box) { return box.x; }));
    var top = Math.min.apply(null, boxes.map(function (box) { return box.y; }));
    var right = Math.max.apply(null, boxes.map(function (box) { return box.x + box.w; }));
    var bottom = Math.max.apply(null, boxes.map(function (box) { return box.y + box.h; }));
    return { x: left, y: top, w: Math.max(2, right - left), h: Math.max(2, bottom - top) };
  }

  function renderSelectionOverlay() {
    selectionLayer.innerHTML = '';
    var rect = app.selection.rect;
    var hasSelection = updateSelectionCommands();
    var selecting = app.tool === 'select' || app.buttonSelecting;
    if (app.selectionDrawing && app.selectionPath?.length > 1) {
      var trace = svgElement('svg', {class: 'lasso-trace', width: '100%', height: '100%'});
      var projected = app.selectionPath.map(function (point) {
        var paper = paperPosition(point.x, point.y), scale = pageScale();
        return (paper.x / scale).toFixed(1) + ',' + (paper.y / scale).toFixed(1);
      });
      trace.appendChild(svgElement('polyline', { points: projected.join(' ') }));
      selectionLayer.appendChild(trace);
      return;
    }
    if (textEdit || !rect || (!hasSelection && !app.selectionDrawing) || !selecting) return;
    var frame = document.createElement('div');
    frame.className = 'selection-frame' + (app.selectionDrawing ? ' draft' : '');
    var singleObject = app.selection.strokeIds.length === 0 && app.selection.objectIds.length === 1 &&
      currentNote().objects.find(function (object) { return object.id === app.selection.objectIds[0]; });
    if (singleObject && ['graph', 'study', 'text'].includes(singleObject.type)) frame.classList.add('pass-through');
    if (singleObject) frame.dataset.singleBox = 'true';
    if (singleObject?.type === 'shape') frame.classList.add('shape-selection');
    positionSelectionFrame(frame, rect);
    if (!app.selectionDrawing) {
      var endpoints = singleObject?.type === 'shape' && ['line', 'arrow'].includes(singleObject.shape);
      var angle = singleObject?.type === 'shape' && ['angle', 'right-angle'].includes(singleObject.shape);
      var flow = singleObject?.type === 'text';
      var handles = endpoints ? ['start','end'] : angle ? ['first', 'vertex', 'second'] : flow ? ['w','e'] : ['nw','n','ne','e','se','s','sw','w'];
      handles.forEach(function (direction, index) {
        var handle = document.createElement('button');
        handle.type = 'button';
        handle.className = 'selection-handle ' + direction;
        handle.dataset.handle = direction;
        var label = angle ? 'Move angle ' + (direction === 'vertex' ? 'vertex' : direction + ' arm') :
          endpoints ? 'Move line ' + direction : flow ? 'Change box width' : 'Resize selection ' + direction;
        handle.setAttribute('aria-label', label);
        if (endpoints || angle) {
          handle.classList.add(angle ? 'angle-point' : 'line-end');
          placeGeometryHandle(handle, shapePaths(singleObject)[0][index], rect);
        }
        frame.appendChild(handle);
      });
      attachSelectionGesture(frame);
    }
    selectionLayer.appendChild(frame);
  }

  function placeGeometryHandle(handle, point, rect) {
    handle.style.left = ((point.x - rect.x) * 100 / rect.w) + '%';
    handle.style.top = ((point.y - rect.y) * 100 / rect.h) + '%';
  }

  function selectInsertedObject(object) {
    if (!object) return;
    var item = currentNote().objects.find(function (entry) { return entry.id === object.id; }) || object;
    app.selection = { strokeIds: [], objectIds: [item.id], rect: objectBounds(item) };
    app.dockOpen = true;
    setTool('select');
  }

  function positionSelectionFrame(frame, rect) {
    var start = paperPosition(rect.x, rect.y);
    var mode = displayMode();
    var renderedHeight = frame.dataset.singleBox || mode !== 'vertical' ? rect.h :
      paperPosition(rect.x, rect.y + rect.h).y - start.y;
    frame.style.left = (start.x / PAGE_WIDTH * 100) + 'cqw';
    frame.style.top = (start.y / PAGE_WIDTH * 100) + 'cqw';
    frame.style.width = (rect.w / PAGE_WIDTH * 100) + 'cqw';
    frame.style.height = (renderedHeight / PAGE_WIDTH * 100) + 'cqw';
  }

  function beginSelection(event, point, temporary) {
    event.preventDefault();
    if (event.target !== writingInk) canvas.setPointerCapture(event.pointerId);
    app.selectionDrawing = true;
    app.buttonSelecting = Boolean(temporary);
    app.activePointerId = event.pointerId;
    app.selectionStart = point;
    app.selectionPath = app.selectMode === 'lasso' ? [point] : null;
    app.selection = { strokeIds: [], objectIds: [], rect: { x: point.x, y: point.y, w: 1, h: 1 } };
    renderSelectionOverlay();
  }

  function getSelectionPoint(event) {
    var point = pointOnBookPage(getPoint(event), app.selectionStart);
    if (!app.selectionPath || displayMode() !== 'vertical') return point;
    var top = Math.floor(app.selectionStart.y / PAGE_HEIGHT) * PAGE_HEIGHT;
    return { x: point.x, y: Math.max(top, Math.min(top + PAGE_HEIGHT - .01, point.y)) };
  }

  function selectedStrokes(note) {
    var fragments = app.selection.fragments;
    return app.selection.strokeIds.flatMap(function (id) {
      return fragments?.get(id)?.inside || note.strokes.filter(function (stroke) { return stroke.id === id; });
    });
  }

  function clippedStroke(stroke, outline) {
    var runs = [], points = stroke.points, current;
    if (points.length < 2) return { inside: insideSelection(points[0], outline) ? [stroke] : [], outside: [] };
    function append(a, b, inside) {
      if (current?.inside !== inside) {
        current = { inside: inside, points: [a] };
        runs.push(current);
      }
      current.points.push(b);
    }
    for (var i = 1; i < points.length; i += 1) {
      var a = points[i - 1], b = points[i], dx = b.x - a.x, dy = b.y - a.y;
      if (Math.abs(dx) + Math.abs(dy) < 1e-7) continue;
      var split = [0, 1];
      outline.forEach(function (q, j) {
        var p = outline[(j + outline.length - 1) % outline.length];
        var ux = q.x - p.x, uy = q.y - p.y, denom = dx * uy - dy * ux;
        if (Math.abs(denom) < 1e-10) return;
        var px = p.x - a.x, py = p.y - a.y;
        var t = (px * uy - py * ux) / denom, u = (px * dy - py * dx) / denom;
        if (t > 1e-7 && t < 1 - 1e-7 && u >= -1e-7 && u <= 1 + 1e-7) split.push(t);
      });
      split.sort(function (first, second) { return first - second; });
      function at(t) {
        if (t === 0) return a;
        if (t === 1) return b;
        return { x: a.x + t * dx, y: a.y + t * dy };
      }
      for (var j = 1; j < split.length; j += 1) {
        var start = split[j - 1], end = split[j];
        if (end - start > 1e-7) append(at(start), at(end), insideSelection(at((start + end) / 2), outline));
      }
    }
    if (!runs.length) return { inside: insideSelection(points[0], outline) ? [stroke] : [], outside: [] };
    if (runs.length === 1) return { inside: runs[0].inside ? [stroke] : [], outside: [] };
    var result = { inside: [], outside: [] };
    runs.forEach(function (run) {
      result[run.inside ? 'inside' : 'outside'].push(Object.assign({}, stroke, { id: makeId(), points: run.points }));
    });
    return result;
  }

  function commitStrokeFragments(note) {
    var fragments = app.selection.fragments;
    if (!fragments?.size) return;
    note.strokes = note.strokes.flatMap(function (stroke) {
      var cut = fragments.get(stroke.id);
      return cut ? cut.outside.concat(cut.inside) : [stroke];
    });
    note.objects = note.objects.filter(function (object) {
      var cut = fragments.get(object.id);
      if (!cut?.shape) return true;
      note.strokes.push(...cut.outside, ...cut.inside);
      return false;
    });
    app.selection.strokeIds = app.selection.strokeIds.flatMap(function (id) {
      return fragments.get(id)?.inside.map(function (part) { return part.id; }) || [id];
    });
    app.selection.fragments = null;
  }

  function nearestSelectable(point, note) {
    var tolerance = app.autoLock ? 12 * pageScale() : 0;
    for (var object of note.objects.slice().reverse()) {
      if (object.type === 'reveal') continue;
      if (object.type !== 'shape') {
        var box = objectBounds(object);
        var gap = Math.hypot(Math.max(box.x - point.x, 0, point.x - box.x - box.w),
          Math.max(box.y - point.y, 0, point.y - box.y - box.h));
        if (gap <= tolerance) return { objectIds: [object.id], strokeIds: [] };
      } else if (app.autoLock && shapePaths(object).some(function (points) { return pathHitsSweep(points, point, point, tolerance); })) {
        return { objectIds: [object.id], strokeIds: [] };
      }
    }
    var stroke = app.autoLock && note.strokes.slice().reverse().find(function (item) {
      return item.mode !== 'erase' && strokeHitsSweep(item, point, point, tolerance);
    });
    return stroke ? { objectIds: [], strokeIds: [stroke.id] } : null;
  }

  function pointOnBookPage(point, start) {
    if (!point || !start || !['book','spread'].includes(displayMode())) return point;
    var top = Math.floor(start.y / PAGE_HEIGHT) * PAGE_HEIGHT;
    var y = point.y - Math.floor(point.y / PAGE_HEIGHT) * PAGE_HEIGHT;
    if (point.y >= top + PAGE_HEIGHT) point.x = PAGE_WIDTH;
    else if (point.y < top) point.x = 0;
    return { x: point.x, y: top + y };
  }

  function finishSelection(event) {
    var point = getSelectionPoint(event);
    var start = app.selectionStart || point;
    var rect = selectionRect(start, point), path = app.selectionPath;
    var temporary = app.buttonSelecting;
    app.selectionDrawing = app.buttonSelecting = false;
    app.activePointerId = null;
    app.selectionStart = app.selectionPath = null;
    var note = currentNote(), found;
    if (path?.length > 2) {
      path.push(point);
      var xs = path.map(function (p) { return p.x; }), ys = path.map(function (p) { return p.y; });
      rect = { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
    }
    if (rect.w < 5 && rect.h < 5) {
      found = nearestSelectable(point, note);
    } else if (!path || path.length > 3) {
      var outline = path || rectangleOutline(rect), fragments = new Map(), strokeIds = [];
      note.strokes.forEach(function (stroke) {
        if (stroke.mode === 'erase' || !stroke.points.length || !boxesIntersect(strokeBounds(stroke), rect)) return;
        if (app.autoLock) {
          if (lassoHitsPolyline(stroke.points, outline) || stroke.points.length === 1 && insideSelection(stroke.points[0], outline)) {
            strokeIds.push(stroke.id);
          }
        } else {
          var cut = clippedStroke(stroke, outline);
          if (!cut.inside.length) return;
          strokeIds.push(stroke.id);
          if (cut.outside.length) fragments.set(stroke.id, cut);
        }
      });
      var objectIds = note.objects.filter(function (object) {
        var box = objectBounds(object);
        if (object.type === 'shape' && !app.autoLock) {
          if (!boxesIntersect(box, rect)) return false;
          var cut = { inside: [], outside: [], shape: true };
          shapePaths(object).forEach(function (points) {
            var stroke = { mode: 'pen', color: object.color, width: object.lineWidth || 4,
              inkOrder: object.inkOrder, style: object.style, smoothing: 0, points: points };
            var visible = [stroke];
            (object.cuts || []).forEach(function (mask) {
              var radius = mask.width / 2;
              mask.points.forEach(function (end, index) {
                var start = mask.points[Math.max(0, index - 1)];
                var angle = Math.atan2(end.y - start.y, end.x - start.x);
                var outline = Array.from({ length: 26 }, function (_, i) {
                  var centre = i < 13 ? end : start;
                  var theta = angle - Math.PI / 2 + (i % 13) * Math.PI / 12 + (i < 13 ? 0 : Math.PI);
                  var x = (centre.x + radius * Math.cos(theta)) * object.w / mask.w;
                  var y = (centre.y + radius * Math.sin(theta)) * object.h / mask.h;
                  return { x: object.x + (object.flipX ? object.w - x : x),
                    y: object.y + (object.flipY ? object.h - y : y) };
                });
                visible = visible.flatMap(function (part) { return clippedStroke(part, outline).outside; });
              });
            });
            visible.forEach(function (part) {
              var pieces = clippedStroke(part, outline);
              cut.inside.push(...pieces.inside);
              cut.outside.push(...pieces.outside);
            });
          });
          if (cut.inside.length) {
            strokeIds.push(object.id);
            fragments.set(object.id, cut);
          }
          return false;
        }
        return object.type !== 'reveal'  && boxesIntersect(box, rect) && (!path ||
          lassoHitsPolyline(rectangleOutline(box).concat({ x: box.x, y: box.y }), path) || path.some(function (p) {
            return p.x >= box.x && p.x <= box.x + box.w && p.y >= box.y && p.y <= box.y + box.h;
          }));
      }).map(function (object) { return object.id; });
      found = { strokeIds: strokeIds, objectIds: objectIds, fragments: fragments };
    }
    if (!temporary && !path && !(found?.strokeIds.length || found?.objectIds.length) &&
        selectPdfWordsInBox(rect, start)) return;
    app.selection = found || { strokeIds: [], objectIds: [] };
    app.selection.rect = selectionBounds();
    if (temporary) {
      showPenButtonState(false);
      if (app.selection.rect) setTool('select');
    }
    renderSelectionOverlay();
  }

  function updateSelectionCommands() {
    var hasSelection = app.tool === 'select' && !textEdit && !app.selectionDrawing &&
      Boolean(app.selection.strokeIds.length || app.selection.objectIds.length);
    var hasPdfText = Boolean(pdfTextSelection && canSelectPdfText());
    var object = hasSelection && singleSelectedObject();
    var ink = hasSelection && conversionStrokes().length;
    document.getElementById('toolbarDelete').hidden = !hasSelection;
    document.getElementById('toolbarConvert').hidden = !ink && !hasPdfText;
    document.getElementById('quickInk').hidden = !ink && !hasPdfText;
    pdfCopy.hidden = !hasPdfText;
    document.getElementById('toolbarMath').hidden = object?.type !== 'math';
    var equation = object?.type === 'math' && !hasPdfText;
    document.getElementById('selectionStudyActions').hidden = !(ink && !hasPdfText) && !equation;
    document.getElementById('selectionReadMath').hidden = !ink || hasPdfText;
    document.getElementById('selectionPlot').hidden = !equation;
    document.getElementById('selectionDifferentiate').hidden = !equation;
    document.getElementById('selectionEdit').hidden = !object || !['math', 'graph', 'table', 'text'].includes(object.type) &&
      !(object.type === 'shape' && app.geometry);
    document.getElementById('selectionCopy').hidden = !hasSelection;
    document.getElementById('selectionCut').hidden = !hasSelection;
    document.getElementById('selectionPaste').hidden = !noteClipboard;
    return hasSelection;
  }

  function singleSelectedObject() {
    if (app.selection.strokeIds.length || app.selection.objectIds.length !== 1) return null;
    return currentNote().objects.find(function (object) { return object.id === app.selection.objectIds[0]; });
  }

  function attachSelectionGesture(frame) {
    frame.addEventListener('pointerdown', function (event) {
      if (event.button !== 0 || isPenButtonHeld(event)) return;
      event.preventDefault();
      event.stopPropagation();
      var handle = event.target.closest('.selection-handle');
      var rect = selectionBounds();
      if (!rect) return;
      frame.setPointerCapture(event.pointerId);
      var note = currentNote();
      app.selectionGesture = {
        pointerId: event.pointerId,
        type: handle?.classList.contains('angle-point') ? 'angle-point' :
          handle?.classList.contains('line-end') ? 'endpoint' : handle ? 'resize' : 'move',
        handle: handle?.dataset.handle || '',
        start: getPoint(event), startRect: rect, startPaper: paperPointer(event),
        screenX: event.clientX, screenY: event.clientY,
        changed: false,
        inkOrders: new Map(),
        strokes: [],
        objects: structuredClone(note.objects.filter(function (object) { return app.selection.objectIds.includes(object.id); })),
        boxes: new Map(note.objects.filter(function (object) { return app.selection.objectIds.includes(object.id); })
          .map(function (object) { return [object.id, objectBounds(object)]; }))
      };
    });
    frame.addEventListener('pointermove', moveSelectionGesture);
    frame.addEventListener('pointerup', finishSelectionGesture);
    frame.addEventListener('pointercancel', finishSelectionGesture);
    frame.addEventListener('lostpointercapture', finishSelectionGesture);
  }

  function moveSelectionGesture(event) {
    if (!app.selectionGesture || event.pointerId !== app.selectionGesture.pointerId) return;
    event.preventDefault();
    var gesture = app.selectionGesture;
    var point = getPoint(event);
    var note = currentNote();
    var dx = point.x - gesture.start.x, dy = point.y - gesture.start.y;
    var paper = paperPointer(event);
    var paperDx = paper.x - gesture.startPaper.x, paperDy = paper.y - gesture.startPaper.y;
    if (displayMode() === 'book') { dx = paperDx; dy = paperDy; }
    if (gesture.type === 'move' && !event.fromDragScroll) startDragScroll(event, moveSelectionGesture);
    if (!gesture.changed) {
      if (Math.hypot(dx, dy) < 2) return;
      checkpoint();
      commitStrokeFragments(note);
      gesture.strokes = structuredClone(selectedStrokes(note));
      gesture.changed = true;
      gesture.objects.forEach(function (object) {
        if (object.type === 'shape') gesture.inkOrders.set(object.id, note.nextInkOrder++);
      });
    }
    if (['endpoint', 'angle-point'].includes(gesture.type)) {
      moveShapeHandle(note, gesture, dx, dy, event.shiftKey);
      return;
    }
    var nextRect = Object.assign({}, gesture.startRect);
    var sx = 1, sy = 1;
    var item = gesture.objects.length === 1 && !gesture.strokes.length && gesture.objects[0];
    if (gesture.type === 'move') {
      nextRect.x += dx; nextRect.y += dy;
    } else {
      var dir = gesture.handle;
      if (app.gridSnap) {
        // Snap to grid also applies to resizing: the edge being dragged lands on a grid line.
        var start = gesture.startRect;
        var edgeX = dir.includes('e') ? start.x + start.w + dx : dir.includes('w') ? start.x + dx : null;
        var edgeY = dir.includes('s') ? start.y + start.h + dy : dir.includes('n') ? start.y + dy : null;
        var probe = { x: edgeX ?? start.x, y: edgeY ?? start.y };
        var snapped = snapPaperPoint(probe, note);
        if (edgeX !== null) dx += snapped.x - probe.x;
        if (edgeY !== null) dy += snapped.y - probe.y;
        showGridMarker({ x: edgeX !== null ? snapped.x : start.x, y: edgeY !== null ? snapped.y : start.y });
      }
      if (dir.indexOf('w') !== -1) { nextRect.x += dx; nextRect.w -= dx; }
      if (dir.indexOf('e') !== -1) nextRect.w += dx;
      if (dir.indexOf('n') !== -1) { nextRect.y += dy; nextRect.h -= dy; }
      if (dir.indexOf('s') !== -1) nextRect.h += dy;
      var minWidth = Math.min(30, gesture.startRect.w), minHeight = Math.min(30, gesture.startRect.h);
      var mirror = item?.type === 'shape';
      var flipX = mirror && nextRect.w < 0, flipY = mirror && nextRect.h < 0;
      var width = Math.max(minWidth, mirror ? Math.abs(nextRect.w) : nextRect.w);
      var height = Math.max(minHeight, mirror ? Math.abs(nextRect.h) : nextRect.h);
      sx = width / gesture.startRect.w;
      sy = height / gesture.startRect.h;
      // Corners keep proportions. A graph keeps them from the sides too: its plot has a fixed shape, so stretching one
      // way only left empty bands beside the plot.
      if (dir.length === 2 || item?.type === 'graph') {
        var scale = Math.abs(sx - 1) >= Math.abs(sy - 1) ? sx : sy;
        var minScale = Math.max(minWidth / gesture.startRect.w, minHeight / gesture.startRect.h);
        if (item?.type === 'graph') minScale = Math.max(minScale, Math.min(1, 260 / item.w), Math.min(1, 195 / item.h));
        sx = sy = Math.max(minScale, scale);
      }
      if (flipX) sx *= -1;
      if (flipY) sy *= -1;
      nextRect.w = gesture.startRect.w * sx;
      nextRect.h = gesture.startRect.h * sy;
      nextRect.x = gesture.startRect.x + (dir.includes('w') ? gesture.startRect.w - nextRect.w : 0);
      nextRect.y = gesture.startRect.y + (dir.includes('n') ? gesture.startRect.h - nextRect.h : 0);
    }
    if (gesture.type === 'move') {
      var destination = translatedBox(gesture.startRect, paperDx, paperDy, note, item);
      showGridMarker(item ? { x: destination.x + item.x - gesture.startRect.x, y: destination.y + item.y - gesture.startRect.y } : destination);
      dx = destination.x - gesture.startRect.x;
      dy = destination.y - gesture.startRect.y;
      note.strokes = note.strokes.map(function (stroke) {
        var original = gesture.strokes.find(function (item) { return item.id === stroke.id; });
        if (!original) return stroke;
        return Object.assign({}, original, { points: original.points.map(function (p) { return { x: p.x + dx, y: p.y + dy }; }) });
      });
      note.objects = note.objects.map(function (object) {
        var original = gesture.objects.find(function (item) { return item.id === object.id; });
        if (!original) return object;
        var moved = Object.assign({}, original, { x: original.x + dx, y: original.y + dy });
        if (object.type === 'shape') moved.inkOrder = gesture.inkOrders.get(object.id);
        var box = gesture.boxes.get(object.id);
        if (keepObjectOnPage(moved)) Object.assign(moved, confinedPosition(moved, box.w, box.h));
        return moved;
      });
    } else {
      note.strokes = note.strokes.map(function (stroke) {
        var original = gesture.strokes.find(function (item) { return item.id === stroke.id; });
        if (!original) return stroke;
        return Object.assign({}, stroke, { points: original.points.map(function (p) { return { x: nextRect.x + (p.x - gesture.startRect.x) * sx, y: nextRect.y + (p.y - gesture.startRect.y) * sy }; }) });
      });
      note.objects = note.objects.map(function (object) {
        var original = gesture.objects.find(function (item) { return item.id === object.id; });
        if (!original) return object;
        var updated = Object.assign({}, object, {
          x: nextRect.x + (original.x - gesture.startRect.x) * sx,
          y: nextRect.y + (original.y - gesture.startRect.y) * sy
        });
        if (object.type === 'shape') {
          return Object.assign(scaleShape(original, updated.x, updated.y, sx, sy), { inkOrder: gesture.inkOrders.get(object.id) });
        }
        if (['graph', 'image', 'study'].includes(object.type)) {
          var minW = object.type === 'graph' ? 260 : 1;
          var minH = object.type === 'graph' ? 195 : 1;
          updated.w = Math.max(Math.min(minW, original.w), original.w * sx);
          updated.h = Math.max(Math.min(minH, original.h), original.h * sy);
          if (gesture.handle.includes('w')) updated.x += original.w * sx - updated.w;
          if (gesture.handle.includes('n')) updated.y += original.h * sy - updated.h;
        } else if (['text', 'table'].includes(object.type)) {
          var width = flowWidth(original), cap = object.type === 'table' && displayMode() !== 'canvas' ? PAGE_WIDTH - 12 : Infinity;
          updated.w = Math.min(cap, Math.max(Math.min(65, width), width * sx));
          if (object.type === 'table') {
            if (gesture.handle.length === 2) {
              var scale = updated.w / width;
              var bounds = gesture.boxes.get(updated.id), maxScale = displayMode() === 'canvas' ? Infinity : (PAGE_HEIGHT - 12) / bounds.h;
              scale = Math.min(maxScale, scale);
              updated.w = width * scale;
              updated.tableScale = (original.tableScale || 1) * scale;
            } else if (gesture.handle === 's' || gesture.handle === 'n') {
              updated.rowHeights = original.rows.map(function (_, i) {
                return Math.max(18, (original.rowHeights?.[i] || 36) * sy);
              });
            }
          }
          if (gesture.handle.includes('w')) updated.x += width * sx - updated.w;
        } else {
          updated.scaleX = (original.scaleX || 1) * sx;
          updated.scaleY = (original.scaleY || 1) * sy;
        }
        if (keepObjectOnPage(updated)) {
          var bounds = gesture.boxes.get(updated.id);
          var w = updated.type === 'graph' ? updated.w : bounds.w * sx;
          var h = updated.type === 'graph' ? updated.h : bounds.h * sy;
          if (updated.type === 'table') {
            w = updated.w;
            if (gesture.handle.length === 2) h = bounds.h * (updated.tableScale || 1) / (original.tableScale || 1);
          }
          if (displayMode() !== 'canvas') {
            if (updated.type === 'graph') {
              if (gesture.handle.length === 2) {
                var limit = Math.min(1, (PAGE_WIDTH - 12) / w, (PAGE_HEIGHT - 12) / h);
                updated.w = w *= limit;
                updated.h = h *= limit;
              } else {
                updated.w = w = Math.min(w, PAGE_WIDTH - 12);
                updated.h = h = Math.min(h, PAGE_HEIGHT - 12);
              }
            } else if (updated.type === 'math') {
              var cap = Math.min(1, (PAGE_WIDTH - 12) / w, (PAGE_HEIGHT - 12) / h);
              if (gesture.handle.length === 2 || w > PAGE_WIDTH && h > PAGE_HEIGHT) {
                updated.scaleX *= cap; updated.scaleY *= cap; w *= cap; h *= cap;
              } else if (cap < 1) {
                if (w > PAGE_WIDTH) { updated.scaleX *= cap; w *= cap; }
                if (h > PAGE_HEIGHT) { updated.scaleY *= cap; h *= cap; }
              }
            }
          }
          Object.assign(updated, confinedPosition(updated, w, h, Math.floor(original.y / PAGE_HEIGHT)));
        }
        return updated;
      });
    }
    app.selection.rect = nextRect;
    queueInkFrame();
    note.objects.forEach(function (object) {
      if (!app.selection.objectIds.includes(object.id)) return;
      var element = objectElements.get(object.id)?.element;
      if (element) { positionObject(element, object); trackObjectPosition(object); }
    });
    app.selection.rect = selectionBounds() || nextRect;
    updateSelectionFrame(app.selection.rect);
  }

  function updateSelectionFrame(rect) {
    var frame = selectionLayer.querySelector('.selection-frame');
    if (frame) positionSelectionFrame(frame, rect);
  }

  function finishSelectionGesture(event) {
    if (!app.selectionGesture || event.pointerId !== app.selectionGesture.pointerId) return;
    var changed = app.selectionGesture.changed;
    showGridMarker(null);
    app.selectionGesture = null;
    stopDragScroll();
    app.selection.rect = selectionBounds() || app.selection.rect;
    renderSelectionOverlay();
    if (changed) {
      drawAll();
      saveSoon();
    }
  }

  var noteClipboard = null;
  function copySelection(cut) {
    var note = currentNote(), rect = app.selection.rect;
    if (!rect) return;
    var strokes = selectedStrokes(note);
    var objects = note.objects.filter(function (object) { return app.selection.objectIds.includes(object.id); });
    if (!strokes.length && !objects.length) return;
    var images = new Map();
    objects.filter(function (object) { return object.type === 'image'; }).forEach(function (object) {
      var key = note.id + ':' + object.id;
      images.set(object.id, Promise.resolve(app.imageCache[key] || loadImageRaster(key)).catch(function () { return null; }));
    });
    noteClipboard = { rect: rect, strokes: structuredClone(strokes), objects: structuredClone(objects), images: images };
    if (!strokes.length && objects.length === 1 && ['text', 'math'].includes(objects[0].type)) {
      navigator.clipboard?.writeText(objects[0].text || objects[0].latex || '').catch(function () {});
    }
    if (cut) deleteSelection();
    else renderSelectionOverlay();
    showToast(cut ? 'Selection cut.' : 'Selection copied.','action');
  }

  async function pasteSelection() {
    var note = currentNote(), source = noteClipboard;
    if (!source) return;
    var copies = new Map(source.objects.concat(source.strokes).map(function (item) { return [item.id, makeId()]; }));
    try {
      await Promise.all(Array.from(source.images, async function ([id, raster]) {
        var image = await raster;
        if (!image) throw new Error('Could not copy this image.');
        var key = note.id + ':' + copies.get(id);
        await saveImageRaster(key, image);
        app.imageCache[key] = image;
      }));
    } catch (error) { showToast('Could not paste the selected images.'); return; }
    if (note !== currentNote()) return;
    var box = source.rect;
    // Paste lands straight away, just below and right of the original (a little further each time), already selected
    // so it can be dragged; if the original is on another page, it lands in view. Undo removes it.
    var pasteW = Math.min(box.w, PAGE_WIDTH - 24), pasteH = Math.min(box.h, PAGE_HEIGHT - 24);
    var commit = function (position) {
    if (note !== currentNote()) return;
      var dx = position.x - box.x, dy = position.y - box.y;
      var ink = source.strokes.concat(source.objects.filter(function (object) { return object.type === 'shape'; }))
        .sort(function (a, b) { return a.inkOrder - b.inkOrder; });
      var order = new Map(ink.map(function (item) { return [item.id, note.nextInkOrder++]; }));
      var strokes = source.strokes.map(function (stroke) {
        return Object.assign({}, stroke, { id: copies.get(stroke.id), inkOrder: order.get(stroke.id),
          points: stroke.points.map(function (p) { return { x: p.x + dx, y: p.y + dy }; }) });
      });
      var objects = source.objects.map(function (object) {
        var copy = Object.assign({}, object, { id: copies.get(object.id), x: object.x + dx, y: object.y + dy });
        if (object.type === 'shape') copy.inkOrder = order.get(object.id);
        if (object.sourceEquationId) copy.sourceEquationId = copies.get(object.sourceEquationId) || null;
        if (object.graphId) copy.graphId = copies.get(object.graphId) || null;
        return copy;
      });
      checkpoint(true);
      note.strokes = note.strokes.concat(strokes);
      note.objects = note.objects.concat(objects);
      if (displayMode() !== 'canvas') setCanvasHeight(Math.max(note.pageHeight, requiredPageHeight(note)));
      app.selection = { strokeIds: strokes.map(function (stroke) { return stroke.id; }),
        objectIds: objects.map(function (object) { return object.id; }), rect: null };
      app.selection.rect = selectionBounds();
      app.dockOpen = true;
      setTool('select');
      drawAll(); renderObjects(); saveSoon();
    };
    // With manual placement (Settings → Notebook) a pasted selection is carried like any insert: press, drag, let go.
    // With automatic placement it lands just beside the original, a little further each time, already selected.
    if (app.insertPlacement === 'manual') { previewPlacement('Paste', pasteW, pasteH, null, commit); return; }
    source.pastes = (source.pastes || 0) + 1;
    var step = 24 * source.pastes, onThisPage = displayMode() === 'canvas' || inkPageAt(box.y, note.pageHeight) === app.pageIndex;
    commit(onThisPage ? confinedPosition({ x: box.x + step, y: box.y + step }, pasteW, pasteH) : placeObject(pasteW, pasteH, null));
  }

  function openSelectionEditor() {
    var object = singleSelectedObject();
    if (!object) return;
    if (object.type === 'math') openEquationDialog(object);
    if (object.type === 'graph') openGraphDialog(object.spec, object.id);
    if (object.type === 'table') openTableEditor(object);
    if (object.type === 'text') openTextEditor(object);
    if (object.type === 'shape') openShapeLabel(object);
  }

  function deleteSelection() {
    deleteItems(app.selection.strokeIds, app.selection.objectIds, app.selection.fragments);
  }

  function deleteItems(strokeIds, objectIds, fragments) {
    if (!strokeIds.length && !objectIds.length) return false;
    var note = currentNote();
    var ids = new Set(strokeIds);
    var strokes = note.strokes.flatMap(function (stroke) {
      return ids.has(stroke.id) ? fragments?.get(stroke.id)?.outside || [] : [stroke];
    });
    var objects = note.objects.filter(function (object) {
      var cut = ids.has(object.id) && fragments?.get(object.id);
      if (cut?.shape) strokes.push(...cut.outside);
      return !cut?.shape && !objectIds.includes(object.id);
    });
    if (!note.strokes.some(function (stroke) { return ids.has(stroke.id); }) && objects.length === note.objects.length) return false;
    checkpoint();
    note.strokes = strokes;
    note.objects = objects;
    app.selection.strokeIds = app.selection.strokeIds.filter(function (id) { return !strokeIds.includes(id); });
    ids.forEach(function (id) { app.selection.fragments?.delete(id); });
    app.selection.objectIds = app.selection.objectIds.filter(function (id) { return !objectIds.includes(id); });
    app.selection.rect = selectionBounds();
    drawAll();
    renderObjects();
    saveSoon();
    return true;
  }

  function deleteMathObject(id, label) {
    if (!id || !deleteItems([], [id])) return;
    document.getElementById('undo').focus({ preventScroll: true });
    showToast(label + ' deleted. Undo to restore it.','action');
  }

  // A stroke whose pointer has ended without the page hearing (a pen that left the screen's range, a lost capture) would otherwise block
  // every later stroke, so that the pen seemed to stop working until something else reset it (5.28.2).
  function releaseDeadPointer(event) {
    if (app.activePointerId === null) return;
    var newContact = event.type === 'pointerdown' && event.button === 0 && event.pointerId === app.activePointerId;
    if (event.pointerId === app.activePointerId && !newContact) return;
    var alive = false;
    try { alive = canvas.hasPointerCapture(app.activePointerId) || writingInk.hasPointerCapture(app.activePointerId); } catch (error) { alive = false; }
    if (alive && !newContact) return;
    if (window.NotesTouchDebug) window.NotesTouchDebug.note('pointer-reset', 'dead active pointer id' + app.activePointerId + ' released for id' + event.pointerId);
    var dead = app.activePointerId;
    endStroke({ type: 'pointercancel', pointerId: dead });
    if (app.activePointerId === dead) { app.activePointerId = null; app.drawing = false; }
  }

  var lastStrokeDown = null;
  function beginStroke(event) {
    if (lastStrokeDown === event) return;
    if (event.type === 'pointerdown') lastStrokeDown = event;
    releaseDeadPointer(event);
    if (window.NotesTouchDebug && event.pointerType === 'pen' && (app.readOnly || app.tool === 'laser' || app.activePointerId !== null)) {
      window.NotesTouchDebug.note('pen-skipped', 'id' + event.pointerId + ' readOnly ' + app.readOnly + ' tool ' + app.tool + ' activePointer ' + app.activePointerId);
    }
    if (app.readOnly || app.tool === 'laser' || app.activePointerId !== null || (event.pointerType === 'mouse' && event.button !== 0)) return;
    if (textEdit) finishTextEdit();
    var barrelHeld = isPenButtonHeld(event);
    var pointerTool = barrelHeld ? penButtonTool() : app.tool;
    if (pdfTextSelection?.pointer != null || pointerTool === 'scroll' || app.panKey) return;
    if (event.target === writingInk && !['pen', 'highlighter', 'eraser', 'stroke-eraser'].includes(pointerTool)) return;
    var point = getPoint(event, null, true);
    if (!point) return;
    if (['book','spread'].includes(displayMode())) {
      app.pageIndex = inkPageAt(point.y, currentNote().pageHeight);
      updatePagePosition();
    }
    if (pointerTool === 'select' && beginPdfTextSelection(event, point)) return;
    clearPdfTextSelection();
    if (app.readOnly || event.pointerType === 'touch' && app.penOnly) return;
    if (pointerTool === 'select') {
      if (barrelHeld) showPenButtonState(true, 'select');
      beginSelection(event, point, barrelHeld);
      return;
    }
    if (!barrelHeld && pointerTool === 'text') return;
    if (!barrelHeld && pointerTool === 'shape') {
      event.preventDefault();
      if (isAngleTool()) {
        beginAnglePoint(event, point);
        return;
      }
      (event.target === writingInk ? writingInk : canvas).setPointerCapture(event.pointerId);
      app.drawing = true;
      refreshPageIntro();
      app.activePointerId = event.pointerId;
      app.activePointerTool = 'shape';
      point = snapGeometryPoint(point);
      showGridMarker(point);
      app.shapePreview = { kind: app.shapeKind, start: point, end: point, color: app.color, lineWidth: app.size, style: app.penStyle };
      return;
    }
    if (pointerTool !== 'pen' && pointerTool !== 'highlighter' && pointerTool !== 'eraser' && pointerTool !== 'stroke-eraser') return;
    event.preventDefault();
    (event.target === writingInk ? writingInk : canvas).setPointerCapture(event.pointerId);
    app.drawing = true;
    refreshPageIntro();
    app.activePointerId = event.pointerId;
    app.activePointerTool = pointerTool;
    app.pointerBaseTool = app.tool;
    if (barrelHeld) showPenButtonState(true, pointerTool);
    if (pointerTool === 'stroke-eraser') {
      clearErasePreview();
      app.strokeErasePreview = true;
      updateStrokeErasePreview(point);
      return;
    }
    startInkStroke(point, pointerTool);
    updatePrecisionCursor(event);
    app.inkTapStart = pointerTool === 'pen' && event.target === canvas && !barrelHeld ?
      { x: event.clientX, y: event.clientY, at: performance.now() } : null;
    armShapeHold(point, paperInputScale(event));
  }

  function moveStroke(event) {
    if (movePdfTextSelection(event)) return;
    updatePrecisionCursor(event);
    if (isAngleTool() && app.activePointerId === null && event.target === canvas && !isPenButtonHeld(event)) {
      if (event.pointerType !== 'touch' || anglePointer === event.pointerId) {
        drawAnglePreview(getPoint(event, null, true));
      }
      if (anglePointer === event.pointerId) return;
    }
    if (app.tool === 'select' && app.activePointerId === null && event.target === canvas) {
      canvas.style.cursor = pdfWordAt(getPoint(event, null, true)) ? 'text' : 'var(--page-cursor, crosshair)';
    }
    if (app.selectionDrawing && event.pointerId === app.activePointerId) {
      if (app.buttonSelecting && !isPenButtonHeld(event)) {
        finishSelection(event);
        return;
      }
      if (!app.buttonSelecting && isPenButtonHeld(event) && penButtonTool() !== 'select') {
        app.selectionDrawing = false;
        app.selectionStart = null;
        app.selection = { strokeIds: [], objectIds: [], rect: null };
        renderSelectionOverlay();
        app.drawing = true;
        refreshPageIntro();
        app.pointerBaseTool = app.tool;
        app.activePointerTool = app.tool;
      } else {
        event.preventDefault();
        var selectionPoint = getSelectionPoint(event);
        var latest = app.selectionPath?.at(-1);
        if (latest && Math.hypot(selectionPoint.x - latest.x, selectionPoint.y - latest.y) > 2 * pageScale()) {
          app.selectionPath.push(selectionPoint);
        }
        app.selection.rect = selectionRect(app.selectionStart, selectionPoint);
        if (!app.selectionFrame) app.selectionFrame = requestAnimationFrame(function () {
          app.selectionFrame = 0;
          if (app.selectionDrawing) renderSelectionOverlay();
        });
        return;
      }
    }
    if (!app.drawing || event.pointerId !== app.activePointerId) return;
    event.preventDefault();
    var held = isPenButtonHeld(event);
    if (held !== app.penButtonActive && app.penButtonMode !== 'off') {
      app.inkTapStart = null;
      if (held) {
        if (app.activeStroke) finishActiveStroke();
        clearShapeHold();
        app.shapePreview = null;
        app.pointerBaseTool = app.tool;
        app.activePointerTool = penButtonTool();
        showPenButtonState(true, app.activePointerTool);
        if (app.activePointerTool === 'stroke-eraser') {
          clearErasePreview();
          app.strokeErasePreview = true;
        }
        else if (app.activePointerTool === 'eraser') startInkStroke(getPoint(event), 'eraser');
        else if (app.activePointerTool === 'select') {
          app.drawing = false;
          beginSelection(event, getPoint(event), true);
          return;
        } else if (app.activePointerTool === 'scroll') app.barrelPan = { x: event.clientX, y: event.clientY };
      } else {
        if (app.activePointerTool === 'stroke-eraser') commitStrokeErasePreview();
        else if (app.activeStroke) finishActiveStroke();
        app.activePointerTool = app.pointerBaseTool || app.tool;
        app.barrelPan = null;
        clearErasePreview();
        showPenButtonState(false);
        if ((event.buttons & 1) && (app.activePointerTool === 'pen' || app.activePointerTool === 'highlighter' ||
            app.activePointerTool === 'eraser')) {
          var restart = getPoint(event);
          startInkStroke(restart, app.activePointerTool);
          armShapeHold(restart, paperInputScale(event));
        }
      }
    }
    if (app.activePointerTool === 'scroll' && app.barrelPan) {
      dragBoard(app.barrelPan, event.clientX - app.barrelPan.x, event.clientY - app.barrelPan.y);
      app.barrelPan.x = event.clientX;
      app.barrelPan.y = event.clientY;
      return;
    }
    if (app.activePointerTool === 'stroke-eraser') {
      app.strokeErasePreview = true;
      updateStrokeErasePreview(getPoint(event, null, true));
      return;
    }
    if (app.activePointerTool === 'shape') {
      if (app.shapePreview) app.shapePreview.end = shapeEnd(pointOnBookPage(getPoint(event), app.shapePreview.start), app.shapePreview, event.shiftKey);
      queueInkFrame();
      return;
    }
    if (!app.activeStroke) return;
    if (app.heldShape) {
      resizeHeldShape(event);
      queueInkFrame();
      return;
    }
    var previousCount = app.activeStroke.points.length;
    var changed = addInkSamples(event);
    if (changed && app.activeStroke.mode === 'erase') previewPrecisionErase(app.activeStroke, previousCount);
    if (app.holdAnchor) {
      var raw = pointOnBookPage(getPoint(event, null, true), app.activeStroke.points[0]);
      // A pen resting on glass drifts a few pixels; a mouse does not. Movement inside this radius counts as holding still.
      var still = event.pointerType === 'pen' ? 8 : event.pointerType === 'touch' ? 10 : app.heldHighlight ? 4.5 : 3.4;
      var tolerance = still * paperInputScale(event);
      if (raw && Math.hypot(raw.x - app.holdAnchor.x, raw.y - app.holdAnchor.y) > tolerance) {
        app.heldHighlight = null;
        armShapeHold(raw, paperInputScale(event));
        changed = true;
      }
    }
    if (changed) queueInkFrame();
  }

  function paperInputScale(event) {
    if (event.target === writingInk && writingRegion) return writingRegion.w / Math.max(1, writingInk.clientWidth);
    return pageScale();
  }

  function addInkSamples(event) {
    var samples = [event];
    try {
      var coalesced = event.getCoalescedEvents?.();
      if (coalesced?.length) samples = Array.from(coalesced).concat(event);
    } catch (error) { /* Coalesced events are optional; the single event is enough. */ }
    var points = app.activeStroke.points, rect = pageSheet.getBoundingClientRect();
    var scale = paperInputScale(event);
    var changed = false;
    var level = app.activeStroke.mode === 'pen' ? app.stabilization : 'off';
    var landing = event.type === 'pointerup';
    samples.forEach(function (sample, sampleIndex) {
      var point = event.target === writingInk ? pointInWritingStrip(sample) : getPoint(sample, rect, true, scale);
      point = pointOnBookPage(point, points[0]);
      if (!point) return;
      if (app.shapeSamples) {
        var rawLast = app.shapeSamples.at(-1);
        if (Math.hypot(point.x - rawLast.x, point.y - rawLast.y) > .55 * scale) app.shapeSamples.push(point);
      }
      point = NotesInkGeometry.filterSample(inkFilter, point, sample.timeStamp, level, scale, landing && sampleIndex === samples.length - 1);
      var last = points.at(-1);
      if (Math.hypot(point.x-last.x, point.y-last.y) < (landing ? .03 : .22)*scale) return;
      points.push(storedInkPoint(point));
      changed = true;
    });
    return changed;
  }

  // Paper units are about a pixel at 100%, so a hundredth of one is far below anything drawn or hit-tested; keeping more digits only
  // makes every saved, backed-up and synced stroke about half again as large.
  function storedInkPoint(point) {
    var y = Math.round(point.y * 100) / 100;
    // Book pages are clamped a hair inside their bottom edge; rounding must never carry a point over onto the next page.
    if (Math.floor(y / PAGE_HEIGHT) !== Math.floor(point.y / PAGE_HEIGHT)) y = point.y;
    return { x: Math.round(point.x * 100) / 100, y: y };
  }

  function startInkStroke(point, tool) {
    inkFilter = { raw:point, output:point, time:performance.now(), vx:0, vy:0 };
    var mode = tool === 'highlighter' ? 'highlight' : tool === 'eraser' ? 'erase' : tool;
    var width = tool === 'highlighter' ? app.highlightWidth : tool === 'eraser' ? app.precisionEraserWidth : app.size;
    var color = tool === 'highlighter' ? app.highlightColor : app.color;
    app.activeStroke = { id: makeId(), mode: mode, style: tool === 'pen' ? app.penStyle : 'ballpoint',
      color: color, width: width, points: [storedInkPoint(point)], smooth: app.smoothing };
    app.shapeSamples = mode === 'pen' && app.holdShape || mode === 'highlight' && app.straightHighlight ? [point] : null;
    if (mode === 'erase') {
      clearErasePreview();
      app.activeStroke.brush = app.eraserBrush;
      previewPrecisionErase(app.activeStroke, 0);
    }
    if (mode === 'highlight') {
      app.activeStroke.opacity = app.highlightOpacity / 100;
      app.activeStroke.flat = true;
    }
    queueInkFrame();
  }

  function finishActiveStroke() {
    if (!app.activeStroke) return;
    clearShapeHold();
    checkpoint();
    var note = currentNote();
    if (app.activeStroke.mode === 'erase') {
      var last = app.activeStroke.points.length - 1;
      previewPrecisionErase(app.activeStroke, Math.max(0, last));
      var erased = new Set(app.penEraseHits);
      clearErasePreview();
      recordShapeCuts(note, app.activeStroke);
      if (erased.size) {
        note.objects = note.objects.filter(function (object) { return !erased.has(object.id); });
        app.selection.objectIds = app.selection.objectIds.filter(function (id) { return !erased.has(id); });
        app.selection.rect = selectionBounds();
        renderObjects();
      }
    }
    app.activeStroke.inkOrder = note.nextInkOrder++;
    var previous = note.strokes;
    note.strokes = previous.concat(app.activeStroke);
    inkRenderer.appended(note, previous, app.activeStroke);
    // Pen and marker strokes do not change searchable text. Precision
    // erasing may remove an object, so it still invalidates the index.
    var inkOnly = app.activeStroke.mode !== 'erase';
    app.activeStroke = null;
    saveSoon(note, { inkOnly: inkOnly });
  }

  function finishShape() {
    var preview = app.shapePreview;
    if (!preview) return;
    app.shapePreview = null;
    showGridMarker(null);
    if (Math.hypot(preview.end.x - preview.start.x, preview.end.y - preview.start.y) < 8) return drawAll();
    checkpoint();
    var note = currentNote();
    var object = Object.assign(shapeFromDrag(preview), { id: makeId(), inkOrder: note.nextInkOrder++ });
    note.objects = note.objects.concat([object]);
    drawAll();
    renderObjects(); selectInsertedObject(object); saveSoon();
  }

  function endStroke(event) {
    if (endPdfTextSelection(event) || finishAnglePoint(event)) return;
    if (event.type === 'pointercancel' || event.pointerType === 'touch') precisionCursor.hidden = true;
    if (app.selectionDrawing && event.pointerId === app.activePointerId) {
      if (event.type === 'pointercancel') {
        app.selectionDrawing = false;
        app.selectionStart = app.selectionPath = null;
        app.activePointerId = null;
        if (app.buttonSelecting) showPenButtonState(false);
        app.buttonSelecting = false;
        app.selection = { strokeIds: [], objectIds: [], rect: null };
        renderSelectionOverlay();
      } else finishSelection(event);
      return;
    }
    if (!app.drawing || event.pointerId !== app.activePointerId) return;
    app.drawing = false;
    showGridMarker(null);
    refreshPageIntro();
    clearTimeout(app.shapeHoldTimer);
    if (event.type === 'pointercancel') {
      app.activeStroke = null;
    } else if (app.activePointerTool === 'stroke-eraser') {
      updateStrokeErasePreview(getPoint(event, null, true));
      commitStrokeErasePreview();
    } else if (app.activePointerTool === 'shape' && app.shapePreview) {
      app.shapePreview.end = shapeEnd(pointOnBookPage(getPoint(event), app.shapePreview.start), app.shapePreview, event.shiftKey);
      finishShape();
    } else if (app.heldShape) {
      resizeHeldShape(event);
      var note = currentNote();
      checkpoint();
      var shape = Object.assign(app.heldShape, { id: makeId(), inkOrder: note.nextInkOrder++, fromInk: true });
      note.objects = note.objects.concat([shape]);
      app.activeStroke = null;
      renderObjects();
      saveSoon();
    } else if (app.heldHighlight) {
      app.activeStroke = app.heldHighlight;
      finishActiveStroke();
    } else if (app.activeStroke) {
      var lastCount = app.activeStroke.points.length;
      addInkSamples(event);
      if (app.activeStroke.mode === 'erase') previewPrecisionErase(app.activeStroke, lastCount);
      if (app.activeStroke.mode === 'pen' && openTappedText(event)) app.activeStroke = null;
      else finishActiveStroke();
    }
    app.inkTapStart = null;
    app.barrelPan = null;
    clearShapeHold();
    app.activePointerId = null;
    app.activePointerTool = null;
    app.shapePreview = null;
    clearErasePreview();
    if (app.penButtonActive) showPenButtonState(false);
    if (event.type === 'pointerup' && event.pointerType !== 'touch') updatePrecisionCursor(event);
    drawAll();
  }

  function setTool(name) {
    if (textEdit && name !== 'select' && name !== 'text') finishTextEdit();
    if (app.readOnly && name !== 'scroll') return;
    if (name !== 'shape' && isAngleTool()) resetAngleDraft();
    precisionCursor.hidden = true;
    if (name !== app.tool) {
      var previousDock = toolDockFor(app.tool);
      if (toolDockFor(name) !== previousDock) app.dockOpen = app.dockAutoOpen;
      if (app.tool === 'select') app.autoLock = app.defaultAutoLock;
    }
    if (name !== 'select') clearPdfTextSelection();
    app.tool = name;
    if (name === 'select') drawPdfBackgrounds();
    if (name === 'pen' || name === 'highlighter') app.inkTool = name;
    pageSheet.dataset.canvasTool = name;
    canvasScroller.classList.toggle('placing-angle', isAngleTool());
    updateToolButtons(name);
    studio?.toolChanged(name);
    canvas.style.cursor = name === 'eraser' ? 'none' : name === 'stroke-eraser' ? 'cell' : name === 'text' ? 'text' : name === 'scroll' ? 'grab' : name === 'select' ? 'var(--page-cursor, crosshair)' : 'var(--page-cursor, crosshair)';
    canvas.style.touchAction = 'none';
    var hints = {
      pen: 'Pen',
      highlighter: 'Highlighter',
      eraser: 'Precision eraser',
      'stroke-eraser': 'Stroke eraser',
      scroll: 'Scroll',
      text: 'Tap the page to add text',
      select: 'Select',
      shape: 'Drag to draw a ' + app.shapeKind.replace('-', ' ')
    };
    document.getElementById('toolHint').textContent = isAngleTool() ? angleInstruction() : hints[name] || '';
    updateInkColour();
    updateEraserDock();
    refreshToolDocks();
    renderSelectionOverlay();
  }

  function updateToolButtons(name) {
    document.querySelectorAll('[data-tool]').forEach(function (button) {
      var selected = button.dataset.tool === name;
      button.classList.toggle('selected', selected);
      button.setAttribute('aria-pressed', selected ? 'true' : 'false');
    });
    [['shapeMenuToggle', name === 'shape'],
      ['eraserMenuToggle', name === 'eraser' || name === 'stroke-eraser'], ['selectMenuToggle', name === 'select']].forEach(function (item) {
      var button = document.getElementById(item[0]);
      button.classList.toggle('selected', item[1]);
      button.setAttribute('aria-pressed', String(item[1]));
    });
  }

  function toolDockFor(tool) {
    if (['pen', 'highlighter'].includes(tool)) return 'inkMenu';
    if (['eraser', 'stroke-eraser'].includes(tool)) return 'eraserMenu';
    return tool === 'select' ? 'selectMenu' : tool === 'laser' ? 'laserOptions' : '';
  }

  function refreshToolDocks() {
    var dock = app.dockOpen && !app.dockFolded && !textEdit ? toolDockFor(app.tool) : '';
    var layer = document.getElementById('floatingTools');
    var positionChanged = layer.dataset.position !== app.toolbarPosition || layer.dataset.folded !== String(app.dockFolded) ||
      layer.dataset.labels !== String(app.dockLabels) || layer.dataset.opposite !== String(app.dockOpposite);
    layer.dataset.position = app.toolbarPosition;
    if(positionChanged && studio && ['book','spread'].includes(displayMode()))requestAnimationFrame(function(){ensureScrollRoom();positionNoteObjects();drawAll();drawPdfBackgrounds();});
    layer.dataset.folded = String(app.dockFolded);
    layer.dataset.labels = String(app.dockLabels);
    var fold = document.getElementById('foldTools'), foldLabel = app.dockFolded ? 'Show toolbar' : 'Hide toolbar';
    fold.setAttribute('aria-expanded', String(!app.dockFolded));
    fold.setAttribute('aria-label', foldLabel);
    fold.title = foldLabel + ' (F8)';
    fold.querySelector('span').textContent = foldLabel;
    var active = document.getElementById('activeToolDock');
    layer.dataset.opposite = String(app.dockOpposite);
    active.inert = active.hidden = !dock;
    if (dock) {
      active.dataset.options = dock;
      document.getElementById('laserOptions').hidden = dock !== 'laserOptions';
    }
    [['inkMenu', 'inkMenuToggle'], ['eraserMenu', 'eraserMenuToggle'], ['selectMenu', 'selectMenuToggle']].forEach(function ([id, toggle]) {
      if (dock) document.getElementById(id).hidden = dock !== id;
      var separateHighlighter = toggle === 'inkMenuToggle' && app.tool === 'highlighter' && studioPrefs.dock.includes('highlight');
      document.getElementById(toggle).setAttribute('aria-expanded', String(dock === id && !separateHighlighter));
    });
    layer.querySelector('[data-slot="highlight"]')?.setAttribute('aria-expanded', String(dock === 'inkMenu' && app.tool === 'highlighter'));
    layer.querySelector('[data-slot="laser"]')?.setAttribute('aria-expanded', String(dock === 'laserOptions'));
    var lasso = app.selectMode === 'lasso';
    pageSheet.dataset.selectMode = app.selectMode;
    document.querySelectorAll('button[data-select-mode]').forEach(function (button) {
      button.setAttribute('aria-pressed', String(button.dataset.selectMode === app.selectMode));
    });
    document.getElementById('selectAutoLock').checked = app.autoLock;
    placeSideDock();
  }

  // With the toolbar at the side, tool options open beside it, level with the active tool, instead of along the
  // bottom of the page.
  function placeSideDock() {
    var layer = document.getElementById('floatingTools'), dock = document.getElementById('activeToolDock');
    // Every size is read before anything is written, so placing the options costs one layout, not three (8.6).
    var layerW = layer.offsetWidth, layerH = layer.offsetHeight, dockW = dock.offsetWidth, dockH = dock.offsetHeight;
    if (!dock.hidden && ['left', 'right'].includes(app.toolbarPosition)) {
      var bar = layer.querySelector('.toolbar').getBoundingClientRect(), box = layer.getBoundingClientRect();
      var x = (app.toolbarPosition === 'left' ? bar.right - box.left : box.right - bar.left) + 8;
      var y = bar.top - box.top + (bar.height - dockH) / 2;
      y = Math.max(8, Math.min(box.height - dockH - 8, y));
      if (layer.style.getPropertyValue('--side-dock-x') !== x + 'px') layer.style.setProperty('--side-dock-x', x + 'px');
      if (layer.style.getPropertyValue('--side-dock-y') !== y + 'px') layer.style.setProperty('--side-dock-y', y + 'px');
    }
    window.NotesMotion?.surface(dock, [app.toolbarPosition, layerW, layerH, dockW, dockH,
      layer.style.getPropertyValue('--side-dock-x'), layer.style.getPropertyValue('--side-dock-y')].join('/'), overviewMap?.update);
    if (overviewMap) overviewMap.update();
  }
  var dockPlacementFrame = 0;
  var dockSizeObserver = new ResizeObserver(function () {
    if (dockPlacementFrame) return;
    dockPlacementFrame = requestAnimationFrame(function () { dockPlacementFrame = 0; placeSideDock(); });
  });
  dockSizeObserver.observe(document.getElementById('activeToolDock'));
  dockSizeObserver.observe(document.querySelector('#floatingTools .toolbar'));

  function bindToolDock(id, pickTool) {
    document.getElementById(id).addEventListener('click', function (event) {
      closePanel();
      var next = pickTool();
      var same = next === app.tool;
      setTool(next);
      app.dockOpen = same ? !app.dockOpen : app.dockAutoOpen;
      refreshToolDocks();
      if (event.detail === 0 && app.dockOpen) {
        document.querySelector('#activeToolDock:not([hidden]) .tool-options:not([hidden]) button:not([hidden])')?.focus();
      }
    });
  }

  function closeSubdock() {
    closePanel();
    app.dockOpen = false;
    refreshToolDocks();
    var tool = document.querySelector('#floatingTools .toolbar .tool-button[aria-pressed="true"]') ||
      document.querySelector('#floatingTools .toolbar [data-slot="more"]') || canvasScroller;
    tool.focus({ preventScroll: true });
  }

  function flowWidth(object) {
    var fallback = object.type === 'table' ? 480 : Math.min(630, 335 * (object.scaleX || 1));
    return boundedNumber(object.w, 60, 3000, fallback);
  }

  function objectTextSize(object) {
    return boundedNumber(object.fontSize, 10, 72, Math.round(Math.max(10, Math.min(72, 21 * (object.scaleY || 1)))));
  }

  var textDock = document.getElementById('textDock');
  var textFont = document.getElementById('textFont');
  var textSize = document.getElementById('textSize');
  var textMarks = { bold: 'textBold', italic: 'textItalic', underline: 'textUnderline', strike: 'textStrike' };
  var textStyle = document.getElementById('textStyle');
  var textAlign = document.getElementById('textAlign');
  var textList = document.getElementById('textList');
  var textColour = document.getElementById('textColour');
  var textEdit = null, textLayoutFrame = 0;
  var nativeTextSizing = window.CSS?.supports('field-sizing', 'content');

  function addTextAt(x, y) {
    var width = Math.min(PAGE_WIDTH-24,340);
    if (app.gridSnap) {
      var position = placedPosition({ x: x, y: y }, width, app.textSize * 1.7);
      openTextEditor(null, { x: position.x, y: position.y, w: width });
      return;
    }
    if (displayMode() !== 'canvas') {
      x = Math.max(9, Math.min(PAGE_WIDTH - width - 9, x));
      var top = inkPageAt(y, currentNote().pageHeight) * PAGE_HEIGHT;
      y = Math.min(y, top + PAGE_HEIGHT - app.textSize * 1.7);
    }
    openTextEditor(null, { x: x, y: y, w: width });
  }

  function positionTextDock() {
    if (!textEdit || !textEdit.element.isConnected) return;
    var scroller = canvasScroller.getBoundingClientRect();
    textDock.hidden = false;
    // With the toolbar on a side, the text options stand up beside it like the pen options do, instead of lying along the bottom (5.32).
    var sideToolbar = ['left', 'right'].includes(app.toolbarPosition) && !app.dockFolded && scroller.width >= 560;
    textDock.classList.toggle('side-text-dock', sideToolbar);
    if (sideToolbar) {
      var bar = document.querySelector('#floatingTools .toolbar').getBoundingClientRect();
      if (bar.width) {
        var dockWidth = textDock.offsetWidth, dockHeight = textDock.offsetHeight;
        var x = app.toolbarPosition === 'left' ? bar.right + 8 : bar.left - dockWidth - 8;
        var y = Math.max(scroller.top + 8, Math.min(bar.top + bar.height / 2 - dockHeight / 2, window.innerHeight - dockHeight - 8));
        textDock.style.left = Math.max(4, x) + 'px';
        textDock.style.top = y + 'px';
        return;
      }
    }
    var width = Math.max(160, Math.min(scroller.width - 16, window.innerWidth - 16));
    textDock.style.setProperty('--text-dock-limit', width + 'px');
    textDock.classList.toggle('compact-text-dock', width < 700);
    textDock.style.left = (scroller.left + scroller.width/2) + 'px';
    var main = document.querySelector('#floatingTools .toolbar').getBoundingClientRect();
    var atBottom = app.toolbarPosition === 'bottom' ? !app.dockOpposite : app.toolbarPosition === 'top' ? app.dockOpposite : !app.dockOpposite;
    var top = atBottom ? scroller.bottom - textDock.offsetHeight - 10 : scroller.top + 10;
    if (!app.dockFolded && !app.dockOpposite && main.height && ['top','bottom'].includes(app.toolbarPosition)) {
      top = atBottom ? main.top - textDock.offsetHeight - 6 : main.bottom + 6;
    }
    textDock.style.top = Math.max(scroller.top, top) + 'px';
  }

  function scheduleTextLayout() {
    if (textLayoutFrame) return;
    textLayoutFrame = requestAnimationFrame(function () {
      textLayoutFrame = 0;
      if (!textEdit) return;
      var field = textEdit.field;
      if (!nativeTextSizing) {
        field.style.height = 'auto';
        field.style.height = field.scrollHeight + 'px';
      }
      positionTextDock();
    });
  }

  function textFormat() {
    var format = { font: textFont.value, fontSize: Math.round(boundedNumber(textSize.valueAsNumber, 10, 72, app.textSize)),
      textStyle: textStyle.value, align: textAlign.value, list: textList.value, color: textColour.value };
    Object.entries(textMarks).forEach(function ([mark, id]) { format[mark] = document.getElementById(id).getAttribute('aria-pressed') === 'true'; });
    if(!document.getElementById('stickyTintRow').hidden)format.sticky=document.getElementById('stickyTint').value;
    return format;
  }

  function updateTextLook(element, object, note) {
    if(object.sticky)element.style.setProperty('--sticky-colour',object.sticky);
    element.dataset.font = object.font || 'sans';
    for (var mark in textMarks) element.dataset[mark] = String(Boolean(object[mark]));
    var style = object.textStyle || 'body';
    var sizes = { body: 1, title: 1.7, heading: 1.42, subheading: 1.16 };
    var pdf = note.layout !== 'canvas' && pdfPageKey(note, Math.floor(object.y / PAGE_HEIGHT));
    var dark = object.sticky ? NotesPalette.darkPaper(object.sticky) : (app.paperDark ?? app.darkMode) && !app.printing && !pdf;
    element.style.setProperty('--note-text-colour', inkForPaper(object.color || '#202b49', dark));
    element.dataset.textStyle = style;
    element.style.setProperty('--type-align', object.align || 'left');
    element.style.setProperty('--type-multiplier', sizes[style] || 1);
    element.style.setProperty('--note-type-size', (objectTextSize(object) * 100 / PAGE_WIDTH) + 'cqw');
  }

  function renderNoteText(content, object) {
    if (!['bullet', 'number'].includes(object.list)) {
      content.textContent = object.text || '';
      return;
    }
    var list = document.createElement(object.list === 'bullet' ? 'ul' : 'ol');
    (object.text || '').split('\n').forEach(function (line) {
      var item = document.createElement('li');
      item.textContent = line || ' ';
      list.appendChild(item);
    });
    content.appendChild(list);
  }

  function updateTextFormat() {
    if (!textEdit) return;
    updateTextLook(textEdit.element, Object.assign({}, textEdit.base, textFormat()), currentNote());
    textColour.parentElement.style.setProperty('--type-colour', textColour.value);
    scheduleTextLayout();
  }

  function openTappedText(event) {
    if (app.tool !== 'text' || app.readOnly) return false;
    var tap = app.inkTapStart, points = app.activeStroke.points;
    if (!tap || !document.createRange || performance.now() - tap.at > 380 ||
        Math.hypot(event.clientX - tap.x, event.clientY - tap.y) > 3 ||
        points.some(function (point) { return Math.hypot(point.x - points[0].x, point.y - points[0].y) > 3 * pageScale(); })) return false;
    var objects = currentNote().objects;
    for (var i = objects.length - 1; i >= 0; i -= 1) {
      var object = objects[i];
      if (object.type !== 'text' || !object.text) continue;
      var element = objectElements.get(object.id)?.element?.querySelector('.note-text');
      if (!element) continue;
      var rect = element.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) continue;
      var range = document.createRange();
      range.selectNodeContents(element);
      var hit = Array.from(range.getClientRects()).some(function (line) {
        return event.clientX >= line.left - 2 && event.clientX <= line.right + 2 &&
          event.clientY >= line.top - 2 && event.clientY <= line.bottom + 2;
      });
      if (hit) {
        openTextEditor(object, null, event);
        return true;
      }
    }
    return false;
  }

  function openTextEditor(object, position, event) {
    if (app.readOnly) return;
    var note = currentNote();
    var existing = object && note.objects.find(function (item) { return item.id === object.id; });
    if (object && !existing) return;
    if (existing && textEdit?.base.id === existing.id) return;
    finishTextEdit();
    closePanel();
    var base = existing || Object.assign({ type: 'text', id: makeId(), font: app.font, fontSize: app.textSize }, position);
    var element = existing ? objectElements.get(base.id)?.element : makeNoteObject(note, base);
    if (!element) return;

    // Locate the caret before replacing the display text with the input.
    var caret = (base.text || '').length;
    if (event && existing) {
      var hit = document.caretPositionFromPoint?.(event.clientX, event.clientY);
      var range = !hit && document.caretRangeFromPoint?.(event.clientX, event.clientY);
      var node = hit?.offsetNode || range?.startContainer;
      if (node && node.nodeType === 3 && element.contains(node)) caret = hit?.offset ?? range.startOffset;
    }
    var content = element.querySelector('.note-text');
    var field = document.createElement('textarea');
    field.className = 'inline-text-field';
    field.setAttribute('aria-label', 'Note text');
    field.placeholder = 'Type here…';
    field.rows = 1;
    field.maxLength = 10000;
    field.value = base.text || '';
    field.addEventListener('input', scheduleTextLayout);
    field.addEventListener('keydown', function (key) {
      if (key.isComposing) return;
      if (key.key === 'Escape' || key.key === 'Enter' && (key.ctrlKey || key.metaKey)) {
        key.preventDefault();
        key.stopPropagation();
        // Escape keeps what was typed (it used to discard it); Undo removes a box you did not want.
        finishTextEdit(false, true);
      }
    });

    document.getElementById('stickyTintRow').hidden=!base.sticky;
    if(base.sticky)document.getElementById('stickyTint').value=base.sticky;
    textFont.value = base.font || app.font;
    textSize.value = objectTextSize(base);
    Object.entries(textMarks).forEach(function ([mark, id]) {
      document.getElementById(id).setAttribute('aria-pressed', String(Boolean(base[mark])));
    });
    textStyle.value = base.textStyle || 'body';
    textAlign.value = base.align || 'left';
    textList.value = base.list || 'none';
    textColour.value = base.color || '#202b49';
    textEdit = { noteId: note.id, base: base, existing: existing, element: element, content: content, field: field };
    refreshPageIntro();
    content.replaceWith(field);
    element.classList.add('editing-text');
    if (!existing) objectsLayer.appendChild(element);
    app.selection = existing ? { strokeIds: [], objectIds: [base.id], rect: objectBounds(base) } : { strokeIds: [], objectIds: [], rect: null };
    setTool('select');
    textDock.hidden = false;
    field.focus({ preventScroll: true });
    field.setSelectionRange(caret, caret);
    updateTextFormat();
    positionTextDock();
  }

  function finishTextEdit(cancel, returnFocus) {
    if (!textEdit) return;
    var edit = textEdit, note = app.notes.find(function (item) { return item.id === edit.noteId; });
    textEdit = null;
    refreshPageIntro();
    textDock.hidden = true;
    refreshToolDocks();
    edit.element.classList.remove('editing-text');
    if (edit.existing) {
      edit.field.replaceWith(edit.content);
      if (note) updateTextLook(edit.element, edit.base, note);
    } else edit.element.remove();

    var object, text = edit.field.value.trimEnd(), format = textFormat();
    var defaultFormat = { font: 'sans', fontSize: objectTextSize(edit.base), bold: false, italic: false,
      underline: false, strike: false, textStyle: 'body', align: 'left', list: 'none', color: '#202b49' };
    var changed = !edit.existing || text !== (edit.base.text || '') || Object.keys(format).some(function (key) {
      return format[key] !== (edit.base[key] ?? defaultFormat[key]);
    });
    if (!cancel && changed && note && (edit.existing || text.trim())) {
      object = Object.assign({}, edit.base, format, { text: text, w: flowWidth(edit.base) });
      if (note === currentNote()) checkpoint();
      if (edit.existing) note.objects = note.objects.map(function (item) { return item.id === object.id ? object : item; });
      else note.objects = note.objects.concat(object);
      if (note === currentNote()) {
        app.selection = { strokeIds: [], objectIds: [object.id], rect: null };
        renderObjects();
        app.selection.rect = objectBounds(object);
      }
      saveSoon(note);
    } else if (edit.existing) {
      app.selection.rect = objectBounds(edit.base);
    }
    renderSelectionOverlay();
    if (returnFocus) canvasScroller.focus({ preventScroll: true });
  }

  Object.values(textMarks).forEach(function (id) {
    var button = document.getElementById(id);
    button.addEventListener('click', function () {
      button.setAttribute('aria-pressed', String(button.getAttribute('aria-pressed') !== 'true'));
      updateTextFormat();
      textEdit?.field.focus({ preventScroll: true });
    });
  });
  [textFont, textStyle, textAlign, textList].forEach(function (field) { field.addEventListener('change', updateTextFormat); });
  textSize.addEventListener('input', updateTextFormat);
  textColour.addEventListener('input', updateTextFormat);
  document.getElementById('stickyTint').addEventListener('input', function(e){studioPrefs.sticky=e.target.value;window.NotesStudio.save(studioPrefs);updateTextFormat();});
  document.getElementById('finishText').addEventListener('click', function () { finishTextEdit(false, true); });
  function finishTextOnOutside(event) {
    if (textEdit && !textEdit.element.contains(event.target) && !textDock.contains(event.target)) finishTextEdit();
  }
  document.addEventListener('pointerdown', finishTextOnOutside, true);
  document.addEventListener('focusin', finishTextOnOutside);

  function commitNoteBox(dialog, draft, changes, anchor = app.selection.rect) {
    var note = currentNote();
    if (!draft || draft.noteId !== note.id) return;
    var initial = draft.item;
    var index = initial.id ? note.objects.findIndex(function (item) { return item.id === initial.id; }) : -1;
    if (initial.id && index < 0) return;
    var object = Object.assign({}, index >= 0 ? note.objects[index] : initial, changes);
    object.id = initial.id || makeId();
    dialog.close();
    function commit(position) {
      checkpoint();
      Object.assign(object, position);
      if (index >= 0) note.objects = note.objects.map(function (item, i) { return i === index ? object : item; });
      else note.objects = note.objects.concat([object]);
      renderObjects();
      selectInsertedObject(object);
      bringObjectIntoView(object);
      saveSoon();
    }
    if (index >= 0) commit({ x: object.x, y: object.y });
    else {
      var height = 42 + object.rows.reduce(function (sum, _, i) { return sum + (object.rowHeights[i] || 40); }, 0);
      previewPlacement('Table', object.w, Math.min(PAGE_HEIGHT - 12, height), anchor, commit);
    }
  }

  var tableDialog = document.getElementById('tableDialog');
  var rowField = document.getElementById('tableRows'), columnField = document.getElementById('tableColumns');
  var tableHeader = document.getElementById('tableHeader');
  var tableDraft;

  function columnFractions(count, saved) {
    var weights = Array.from({ length: count }, function (_, index) { return boundedNumber(saved?.[index], .01, 1, 1 / count); });
    var total = weights.reduce(function (sum, weight) { return sum + weight; }, 0);
    return weights.map(function (weight) { return weight / total; });
  }

  function plainColour(colour) { return /^#[0-9a-f]{6}$/i.test(colour || ''); }

  function paintTableCell(cell, style) {
    var fill = style?.fill;
    cell.style.backgroundColor = plainColour(fill) || style?.section && fill === 'var(--surface-muted)' ? fill : '';
    cell.classList.toggle('graph-summary-section', Boolean(style?.section));
    cell.style.textAlign = ['left', 'center', 'right'].includes(style?.align) ? style.align : '';
    var rgb = plainColour(fill) ? [1, 3, 5].map(function (at) { return parseInt(fill.slice(at, at + 2), 16); }) : null;
    cell.style.color = rgb ? ((rgb[0] * .2126 + rgb[1] * .7152 + rgb[2] * .0722) > 139 ? '#222032' : '#fff') : '';
  }

  function paintTableBorders(table, style) {
    table.dataset.borders = style?.borders || 'grid';
    if (plainColour(style?.borderColour)) table.style.setProperty('--table-border', style.borderColour);
    else table.style.removeProperty('--table-border');
  }

  function makeNoteTable(rows, columns, header, editable, style) {
    var table = document.createElement('table'), group = document.createElement('colgroup');
    columns.forEach(function (width) {
      var column = document.createElement('col');
      column.style.width = (100 * width) + '%';
      group.appendChild(column);
    });
    table.appendChild(group);
    paintTableBorders(table, style);
    table.classList.toggle('graph-summary-table', rows[0]?.[0] === 'Graph information' && Boolean(style?.cellStyles?.['1:0']?.section));
    var body = table.createTBody();
    rows.forEach(function (row, r) {
      var line = body.insertRow();
      if (editable && style?.rowHeights?.[r]) line.style.height = style.rowHeights[r] + 'px';
      row.forEach(function (value, c) {
        var section = style?.cellStyles?.[r + ':0']?.section;
        if (section && c > 0) return;
        var cell = document.createElement(section || header && r === 0 || table.classList.contains('graph-summary-table') && c === 0 ? 'th' : 'td');
        if (cell.tagName === 'TH') cell.scope = section ? 'rowgroup' : r === 0 ? 'col' : 'row';
        if (section) cell.colSpan = columns.length;
        paintTableCell(cell, style?.cellStyles?.[r + ':' + c]);
        if (editable) {
          var field = document.createElement('textarea');
          field.rows = 1;
          field.maxLength = 400;
          field.value = value;
          field.setAttribute('aria-label', 'Row ' + (r + 1) + ', column ' + (c + 1));
          field.dataset.row = r;
          field.dataset.column = c;
          cell.appendChild(field);
        } else cell.textContent = value || '\u00a0';
        line.appendChild(cell);
      });
    });
    return table;
  }

  function tableEditorCounts() {
    return [
      Math.round(boundedNumber(rowField.valueAsNumber, 1, Number(rowField.max) || 18, 3)),
      Math.round(boundedNumber(columnField.valueAsNumber, 1, 8, 3))
    ];
  }

  function gridRows(count, columns) {
    return Array.from({ length: count }, function (_, r) {
      return Array.from({ length: columns }, function (_, c) { return tableDraft.rows[r]?.[c] || ''; });
    });
  }

  function refreshTableEditor() {
    var [rowCount, columnCount] = tableEditorCounts();
    var box = document.getElementById('tableGrid');
    if (tableDraft.widths?.length !== columnCount) tableDraft.widths = columnFractions(columnCount, tableDraft.widths);
    var widths = tableDraft.widths;
    var rail = document.createElement('div');
    rail.className = 'table-width-rail';
    var preview = makeNoteTable(gridRows(rowCount, columnCount), widths, tableHeader.checked, true, tableDraft);
    var columns = preview.querySelectorAll('col');
    var redraw = 0;
    function refreshDividers() {
      redraw = 0;
      columns.forEach(function (column, index) { column.style.width = widths[index] * 100 + '%'; });
      var cumulative = 0;
      Array.from(rail.children).forEach(function (divider, index) {
        cumulative += widths[index];
        divider.style.left = (100 * cumulative) + '%';
        divider.setAttribute('aria-valuenow', String(Math.round(100 * cumulative)));
        divider.setAttribute('aria-valuemin', '0');
        divider.setAttribute('aria-valuemax', '100');
      });
    }
    for (let c = 0; c < columnCount - 1; c += 1) {
      var divider = document.createElement('button');
      divider.type = 'button';
      divider.className = 'column-divider';
      divider.setAttribute('role', 'slider');
      divider.setAttribute('aria-label', 'Column ' + (c + 1) + ' width divider');
      divider.title = 'Drag or use the arrow keys';
      let drag;
      function changeBoundary(delta, left, right) {
        var min = Math.min(.07, (left + right) / 2);
        var move = Math.min(right - min, Math.max(min - left, delta));
        widths[c] = left + move;
        widths[c + 1] = right - move;
        if (!redraw) redraw = requestAnimationFrame(refreshDividers);
      }
      divider.addEventListener('pointerdown', function (event) {
        if (event.button !== 0) return;
        event.preventDefault();
        this.setPointerCapture(event.pointerId);
        drag = { id: event.pointerId, x: event.clientX, width: rail.clientWidth, left: widths[c], right: widths[c + 1] };
      });
      divider.addEventListener('pointermove', function (event) {
        if (drag?.id !== event.pointerId) return;
        if (drag.width) changeBoundary((event.clientX - drag.x) / drag.width, drag.left, drag.right);
      });
      divider.addEventListener('lostpointercapture', function () { drag = null; });
      divider.addEventListener('keydown', function (event) {
        if (!['ArrowLeft','ArrowRight'].includes(event.key)) return;
        event.preventDefault();
        changeBoundary(event.key === 'ArrowLeft' ? -.02 : .02, widths[c], widths[c + 1]);
      });
      rail.appendChild(divider);
    }
    box.replaceChildren(rail, preview);
    addRowDividers(box, preview);
    updateTableCellFields();
    refreshDividers();
  }

  function addRowDividers(box, table) {
    Array.from(table.tBodies[0].rows).forEach(function (row, index) {
      var grip = document.createElement('button');
      grip.type = 'button';
      grip.className = 'table-row-handle';
      grip.setAttribute('aria-label', 'Resize row ' + (index + 1));
      box.appendChild(grip);
      function align() { grip.style.top = (row.offsetTop + table.offsetTop + row.offsetHeight) + 'px'; }
      grip.alignRow = align;
      var start;
      function resize(height) {
        tableDraft.rowHeights[index] = Math.max(36, Math.min(240, Math.round(height)));
        row.style.height = tableDraft.rowHeights[index] + 'px';
        alignTableRows();
      }
      grip.addEventListener('pointerdown', function (event) {
        event.preventDefault();
        grip.setPointerCapture(event.pointerId);
        start = { y: event.clientY, h: row.offsetHeight };
      });
      grip.addEventListener('pointermove', function (event) { if (start) resize(start.h + event.clientY - start.y); });
      grip.addEventListener('lostpointercapture', function () { start = null; });
      grip.addEventListener('keydown', function (event) {
        if (!['ArrowUp', 'ArrowDown'].includes(event.key)) return;
        event.preventDefault();
        resize(row.offsetHeight + (event.key === 'ArrowUp' ? -5 : 5));
      });
    });
    requestAnimationFrame(alignTableRows);
  }

  function alignTableRows() {
    tableGrid.querySelectorAll('.table-row-handle').forEach(function (grip) { grip.alignRow(); });
  }

  function updateTableCellFields() {
    var row = Math.min(tableDraft.cell[0], tableEditorCounts()[0] - 1), col = Math.min(tableDraft.cell[1], tableEditorCounts()[1] - 1);
    tableDraft.cell = [row, col];
    var style = tableDraft.cellStyles[row + ':' + col] || {};
    document.getElementById('tableCellLabel').textContent = 'Cell ' + (row + 1) + ', ' + (col + 1);
    document.getElementById('tableCellFill').value = style.fill || '#e8dfff';
    document.getElementById('tableCellAlign').value = style.align || 'left';
    document.getElementById('tableClearFill').disabled = !style.fill;
    document.getElementById('tableBorders').value = tableDraft.borders;
    document.getElementById('tableBorderColour').value = tableDraft.borderColour || '#a29ab8';
  }

  function changeTableCellStyle(key, value) {
    var [row, col] = tableDraft.cell;
    var style = tableDraft.cellStyles[row + ':' + col] ||= {};
    style[key] = value;
    var cell = tableGrid.querySelector('table')?.tBodies[0].rows[row]?.cells[col];
    if (cell) paintTableCell(cell, style);
    updateTableCellFields();
  }

  function openTableEditor(object) {
    var note = currentNote();
    var existing = object && note.objects.find(function (item) { return item.id === object.id; });
    if (object && !existing) return;
    tableDraft = { noteId: note.id, item: existing || { w: 500 },
      rows: existing?.rows.map(function (row) { return row.slice(); }) || [],
      widths: existing?.columns.slice(), rowHeights: existing?.rowHeights?.slice() || [],
      cell: [0, 0], cellStyles: structuredClone(existing?.cellStyles || {}), borders: existing?.borders || 'grid',
      borderColour: existing?.borderColour || '' };
    rowField.max = existing?.cellStyles?.['1:0']?.section ? Math.max(18, existing.rows.length) : 18;
    rowField.value = existing?.rows.length || 3;
    columnField.value = existing?.columns.length || 3;
    tableHeader.checked = existing ? existing.header : true;
    document.getElementById('tableDialogTitle').textContent = existing ? 'Edit table' : 'Add a table';
    document.getElementById('saveTable').textContent = existing ? 'Save table' : 'Add table';
    refreshTableEditor();
    if (!tableDialog.open) tableDialog.showModal();
    document.querySelector('#tableGrid textarea')?.focus({ preventScroll: true });
  }

  var tableGrid = document.getElementById('tableGrid');
  new ResizeObserver(alignTableRows).observe(tableGrid);
  tableGrid.addEventListener('focusin', function (event) {
    if (event.target.tagName !== 'TEXTAREA') return;
    tableDraft.cell = [Number(event.target.dataset.row), Number(event.target.dataset.column)];
    updateTableCellFields();
  });
  document.getElementById('tableCellFill').addEventListener('change', function (event) { changeTableCellStyle('fill', event.target.value); });
  document.getElementById('tableClearFill').addEventListener('click', function () { changeTableCellStyle('fill', ''); });
  document.getElementById('tableCellAlign').addEventListener('change', function (event) { changeTableCellStyle('align', event.target.value); });
  [['tableBorders', 'borders'], ['tableBorderColour', 'borderColour']].forEach(function ([id, key]) {
    document.getElementById(id).addEventListener('change', function (event) {
      tableDraft[key] = event.target.value;
      paintTableBorders(tableGrid.querySelector('table'), tableDraft);
    });
  });
  tableGrid.addEventListener('input', function (event) {
    var field = event.target;
    if (!tableDraft || field.tagName !== 'TEXTAREA') return;
    var r = Number(field.dataset.row), c = Number(field.dataset.column);
    if (!tableDraft.rows[r]) tableDraft.rows[r] = [];
    tableDraft.rows[r][c] = field.value;
  });
  tableGrid.addEventListener('paste', function (event) {
    if (!tableDraft || event.target.tagName !== 'TEXTAREA') return;
    var text = event.clipboardData?.getData('text/plain');
    if (!text || !text.includes('\t')) return;
    event.preventDefault();
    var rowStart = Number(event.target.dataset.row), colStart = Number(event.target.dataset.column);
    var [rows, columns] = tableEditorCounts();
    var pasted = text.replace(/\r\n/g, '\n').replace(/\n$/, '').split('\n', 18 - rowStart);
    pasted.forEach(function (line, i) {
      var row = rowStart + i, fields = line.split('\t', 8 - colStart);
      var current = tableDraft.rows[row] || (tableDraft.rows[row] = []);
      fields.forEach(function (value, j) { current[colStart + j] = value.slice(0, 400); });
      rows = Math.max(rows, row + 1);
      columns = Math.max(columns, colStart + fields.length);
    });
    rowField.value = rows;
    columnField.value = columns;
    refreshTableEditor();
    tableGrid.querySelector('[data-row="' + rowStart + '"][data-column="' + colStart + '"]')?.focus({ preventScroll: true });
  });
  tableGrid.addEventListener('keydown', function (event) {
    if (event.target.tagName !== 'TEXTAREA' || event.isComposing) return;
    var moves = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] };
    var move = event.key === 'Enter' && !event.shiftKey ? [1, 0] : event.altKey && moves[event.key];
    if (!move) return;
    event.preventDefault();
    var row = Number(event.target.dataset.row) + move[0], col = Number(event.target.dataset.column) + move[1];
    tableGrid.querySelector('[data-row="' + row + '"][data-column="' + col + '"]')?.focus();
  });
  [rowField, columnField, tableHeader].forEach(function (field) { field.addEventListener('change', refreshTableEditor); });
  document.getElementById('insertTable').addEventListener('click', function () { closePanel(); if (studyDialog.open) studyDialog.close(); openTableEditor(); });
  document.getElementById('tableForm').addEventListener('submit', function (event) {
    event.preventDefault();
    var [rows, columns] = tableEditorCounts();
    commitNoteBox(tableDialog, tableDraft, {
      type: 'table', rows: gridRows(rows, columns), columns: columnFractions(columns, tableDraft.widths), header: tableHeader.checked,
      rowHeights: tableDraft.rowHeights.slice(0, rows), cellStyles: tableDraft.cellStyles,
      borders: tableDraft.borders, borderColour: tableDraft.borderColour
    });
  });

  function addImageFile(file) {
    if (!file) return;
    if (!file.type || file.type.indexOf('image/') !== 0) {
      showToast('Choose an image file.', 'hint');
      return;
    }
    if (file.size > 25000000) {
      showToast('That image is very large. Try one under 25 MB.');
      return;
    }
    var targetNoteId = currentNote().id;
    var sourceUrl = URL.createObjectURL(file);
    var source = new Image();
    source.onload = function () {
      URL.revokeObjectURL(sourceUrl);
      var maximum = 1800;
      var scale = Math.min(1, maximum / Math.max(source.naturalWidth, source.naturalHeight));
      var raster = document.createElement('canvas');
      raster.width = Math.max(1, Math.round(source.naturalWidth * scale));
      raster.height = Math.max(1, Math.round(source.naturalHeight * scale));
      var rasterContext = raster.getContext('2d');
      rasterContext.drawImage(source, 0, 0, raster.width, raster.height);
      var outputType = file.type === 'image/jpeg' || file.type === 'image/webp' ? file.type : 'image/png';
      var dataUrl = raster.toDataURL(outputType, 0.86);
      raster.width = 1;
      raster.height = 1;
      var note = app.notes.find(function (item) { return item.id === targetNoteId; });
      if (!note) return;
      if (!currentNote() || currentNote().id !== targetNoteId) {
        showToast('Image not added. Open the picker from the notebook you want it in.', 'hint');
        return;
      }
      var noteId = targetNoteId;
      var objectId = makeId();
      var w = Math.min(440, PAGE_WIDTH - 140, source.naturalWidth);
      var h = w * source.naturalHeight / source.naturalWidth;
      if (h > 520) { w *= 520 / h; h = 520; }
      previewPlacement('Image', w, h, app.selection.rect, function (position) {
        var imageObject = { id: objectId, type: 'image', name: file.name || 'Inserted image', x: position.x, y: position.y, w: w, h: h };
        checkpoint();
        note.objects = note.objects.concat([imageObject]);
        app.imageCache[noteId + ':' + objectId] = dataUrl;
        renderObjects();
        selectInsertedObject(imageObject);
        saveSoon();
        saveImageRaster(noteId + ':' + objectId, dataUrl).catch(function () {
          var activeNote = app.notes.find(function (item) { return item.id === noteId; });
          if (activeNote) activeNote.objects = activeNote.objects.filter(function (item) { return item.id !== objectId; });
          delete app.imageCache[noteId + ':' + objectId];
          if (currentNote() && currentNote().id === noteId) { renderObjects(); }
          saveSoon();
          showToast('Could not save that image in this browser.');
        });
      });
    };
    source.onerror = function () {
      URL.revokeObjectURL(sourceUrl);
      showToast('Could not read that image.');
    };
    source.src = sourceUrl;
  }

  // An equation on the page is set at 2.6% of the page width (12 to 24px). New equations start at the size the
  // dialog previewed them, as a scale on the object, so what you saw is what lands on the page.
  function equationBaseSize() { return Math.min(24, Math.max(12, .026 * pageSheet.clientWidth)); }
  function previewEquationScale() {
    var shown = parseFloat(getComputedStyle(equationPreview.querySelector('mjx-container') || equationPreview).fontSize) || 0;
    return Math.round(Math.min(2.5, Math.max(1, shown / equationBaseSize())) * 100) / 100;
  }
  function equationGhost(latex, scale) {
    return function (ghost) {
      var math = document.createElement('span');
      math.className = 'math-content';
      math.style.fontSize = equationBaseSize() * scale + 'px';
      math.textContent = '\\(' + latex + '\\)';
      ghost.appendChild(math);
      if (window.MathJax?.typesetPromise) window.MathJax.typesetPromise([math]).then(function () {
        if (!placement || placement.ghost !== ghost) return;
        var rect = math.getBoundingClientRect(), unit = PAGE_WIDTH / pageSheet.clientWidth;
        placement.w = Math.max(40, (rect.width + 12) * unit); placement.h = Math.max(24, (rect.height + 8) * unit);
        updatePlacement();
      }).catch(function () {});
    };
  }

  function addEquation(latex, expression) {
    var note = currentNote();
    var previous = note.objects.find(function (item) { return item.id === app.equationEditId; });
    var scale = previous ? 1 : previewEquationScale();
    var width = Math.max(150, Math.min(540, latex.length * 10 * scale)), height = 64 * scale;
    var anchor = app.selection.rect;
    closeEquationDialog();
    function commit(position) {
      checkpoint();
      var object = previous ? Object.assign({}, previous, { latex: latex }) : {
        id: makeId(), type: 'math', x: position.x, y: position.y, latex: latex, scaleX: scale, scaleY: scale
      };
      if (expression) object.expression = expression;
      else delete object.expression;
      note.objects = previous ? note.objects.map(function (item) { return item.id === object.id ? object : item; }) : note.objects.concat([object]);
      if (previous) note.objects = linkedPlotsAfterEdit(note.objects, object);
      renderObjects();
      selectInsertedObject(object);
      saveSoon();
    }
    if (previous) commit(previous);
    else previewPlacement('Equation', width, height, anchor, commit, equationGhost(latex, scale));
  }

  function placeObject(width, height, anchor) {
    var note = currentNote(), infinite = displayMode() === 'canvas';
    var viewport = canvasScroller.getBoundingClientRect(), rect = pageSheet.getBoundingClientRect(), scale = pageScale();
    var centre = getPoint({ clientX: viewport.left + viewport.width / 2, clientY: viewport.top + (viewport.height - 54) / 2 });
    var index = infinite ? 0 : inkPageAt(anchor?.y ?? centre.y, note.pageHeight);
    var edge = paperPosition(0, index * PAGE_HEIGHT);
    var visible = {
      x0: (viewport.left - rect.left) * scale - edge.x,
      x1: (viewport.right - rect.left) * scale - edge.x,
      y0: (viewport.top - rect.top) * scale - edge.y + index * PAGE_HEIGHT,
      y1: (viewport.bottom - 64 - rect.top) * scale - edge.y + index * PAGE_HEIGHT
    };
    if (infinite) {
      visible.x0 += app.camera.x + edge.x;
      visible.x1 += app.camera.x + edge.x;
      visible.y0 += app.camera.y + edge.y;
      visible.y1 += app.camera.y + edge.y;
    }
    var minX = infinite ? visible.x0 + 10 : Math.max(12, visible.x0 + 12);
    var maxX = (infinite ? visible.x1 : Math.min(PAGE_WIDTH, visible.x1)) - width - 12;
    var minY = infinite ? visible.y0 + 10 : Math.max(index * PAGE_HEIGHT + 12, visible.y0 + 12);
    var maxY = (infinite ? visible.y1 : Math.min((index + 1) * PAGE_HEIGHT, visible.y1)) - height - 12;
    if (maxX < minX && !infinite) { minX = 12; maxX = PAGE_WIDTH - width - 12; }
    if (maxY < minY && !infinite) { minY = index * PAGE_HEIGHT + 12; maxY = (index + 1) * PAGE_HEIGHT - height - 12; }
    if (maxX < minX) maxX = minX;
    if (maxY < minY) maxY = minY;
    var preferredX = anchor?.x ?? (minX + maxX) / 2;
    var preferredY = anchor ? anchor.y + anchor.h + 18 : (minY + maxY) / 2;
    var occupied = note.objects.map(objectBounds).concat(note.strokes.filter(function (stroke) {
      return stroke.mode !== 'erase';
    }).map(strokeBounds)).filter(Boolean);
    var limit = function (n, lo, hi) { return Math.max(lo, Math.min(hi, n)); };
    var limits = { minX: minX, maxX: maxX, minY: minY, maxY: maxY };
    var preferred = snapPaperPoint({ x: limit(preferredX, minX, maxX), y: limit(preferredY, minY, maxY) }, note, index, limits);
    var x = preferred.x, bestY = preferred.y;
    var ys = [bestY, minY, maxY];
    if (anchor) ys.push(limit(anchor.y - height - 18, minY, maxY));
    occupied.forEach(function (box) {
      if (box.x < x + width + 8 && box.x + box.w + 8 > x) ys.push(box.y - height - 12, box.y + box.h + 12);
    });
    if (app.gridSnap) {
      // Check both grid neighbours before testing clearance against existing content.
      var half = gridInterval(note, index) / 2;
      ys = Array.from(new Set(ys.flatMap(function (y) {
        return [y - half, y, y + half].map(function (candidate) {
          return snapPaperPoint({ x: x, y: candidate }, note, index, limits).y;
        });
      })));
    }
    ys.sort(function (a, b) { return Math.abs(a - preferredY) - Math.abs(b - preferredY); });
    var y = ys.find(function (top) {
      return top >= minY && top <= maxY && occupied.every(function (box) {
        return !boxesIntersect(box, { x: x - 4, y: top - 4, w: width + 8, h: height + 8 });
      });
    });
    return { x: x, y: y ?? bestY };
  }

  var placement = null;
  // fill(ghost), when given, draws the real object in the ghost (an equation at the size it will have) instead of a word.
  function previewPlacement(label, width, height, anchor, commit, fill) {
    cancelPlacement();
    var position = placeObject(width, height, anchor);
    if (app.insertPlacement === 'auto') {
      commit(position);
      return;
    }
    var ghost = document.createElement('div');
    ghost.className = 'placement-preview';
    ghost.setAttribute('aria-hidden', 'true');
    pageSheet.appendChild(ghost);
    // Filled once it is on the page, so MathJax can measure the surrounding text and size the maths as it will be placed.
    if (fill) { ghost.classList.add('has-content'); fill(ghost); } else ghost.textContent = label;
    // The next press on the page picks the preview up, dragging moves it, and letting go places it: no extra button.
    // A tap places it where you tap. Arrow keys nudge it and Enter places it; Escape or Cancel gives up.
    var controls = document.createElement('div');
    controls.className = 'placement-controls';
    controls.setAttribute('role', 'status');
    controls.setAttribute('aria-label', 'Placing ' + label.toLowerCase());
    var hint = document.createElement('span');
    hint.className = 'placement-hint';
    hint.id = 'placementHint';
    hint.textContent = 'Drag it where you want it, then let go';
    var cancel = document.createElement('button');
    cancel.type = 'button'; cancel.className = 'quiet-button'; cancel.textContent = 'Cancel';
    controls.append(hint, cancel);
    document.body.appendChild(controls);
    placement = { ghost: ghost, controls: controls, commit: commit, w: width, h: height, position: position, drag: null };
    cancel.addEventListener('click', cancelPlacement);
    refreshPageIntro();
    updatePlacement();
    canvasScroller.focus({ preventScroll: true });
  }

  function updatePlacement() {
    if (!placement) return;
    showGridMarker(placement.position);
    var paper = paperPosition(placement.position.x, placement.position.y);
    var ghost = placement.ghost;
    ghost.style.left = (paper.x * 100 / PAGE_WIDTH) + 'cqw';
    ghost.style.top = (paper.y * 100 / PAGE_WIDTH) + 'cqw';
    ghost.style.width = (placement.w * 100 / PAGE_WIDTH) + 'cqw';
    ghost.style.height = (placement.h * 100 / PAGE_WIDTH) + 'cqw';
    var workspace = canvasScroller.getBoundingClientRect(), controls = placement.controls;
    controls.style.left = Math.max(6, (workspace.left + workspace.right - controls.offsetWidth) / 2) + 'px';
    var toolBar = document.querySelector('.floating-tools .toolbar').getBoundingClientRect();
    var dock = document.getElementById('activeToolDock');
    var dockAtTop = app.dockOpposite ? app.toolbarPosition === 'bottom' : app.toolbarPosition === 'top';
    var dockEdge = dockAtTop && !dock.hidden ? dock.getBoundingClientRect().bottom : workspace.top;
    var top = Math.max(app.toolbarPosition === 'top' ? toolBar.bottom : workspace.top, dockEdge) + 7;
    controls.style.top = top + 'px';
  }

  function cancelPlacement() {
    if (!placement) return;
    showGridMarker(null);
    placement.ghost.remove(); placement.controls.remove();
    placement = null;
    refreshPageIntro();
  }

  function confirmPlacement() {
    if (!placement) return;
    var draft = placement;
    cancelPlacement();
    draft.commit(draft.position);
    // Leave focus where the commit put it: a sticky note opens its text field, and taking focus
    // back to the page here closed that field and discarded the empty note.
    var active = document.activeElement;
    var editing = active && (active.isContentEditable || /^(INPUT|TEXTAREA)$/.test(active.tagName));
    if (!placement && !editing) canvasScroller.focus({ preventScroll: true });
  }

  function nudgePlacement(event) {
    if (!placement || event.altKey || event.ctrlKey || event.metaKey || event.target !== canvasScroller) return;
    var vector = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
    if (!vector) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    var note = currentNote(), position = placement.position;
    var index = inkPageAt(position.y, note.pageHeight);
    var step = (app.gridSnap ? gridInterval(note, index) : 1) * (event.shiftKey ? 5 : 1);
    placement.position = placedPosition({ x: position.x + vector[0] * step, y: position.y + vector[1] * step },
      placement.w, placement.h, index);
    updatePlacement();
  }

  function movePlacement(event) {
    if (!placement || event.button !== 0 && event.type === 'pointerdown') return;
    if (event.type === 'pointerdown') {
      if (event.target.closest?.('.placement-controls')) return;
      placement.drag = event.pointerId;
      try { canvasScroller.setPointerCapture(event.pointerId); } catch (error) { /* the press still works without capture */ }
    } else if (placement.drag !== event.pointerId) return;
    var point = getPoint(event, null, true);
    if (!point) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    var index = inkPageAt(point.y, currentNote().pageHeight);
    placement.position = placedPosition({ x: point.x - placement.w / 2, y: point.y - placement.h / 2 }, placement.w, placement.h, index);
    updatePlacement();
  }
  function releasePlacement(event) {
    if (!placement || placement.drag !== event.pointerId) return;
    placement.drag = null;
    event.stopImmediatePropagation();
    if (event.type === 'pointerup') confirmPlacement();
  }

  canvasScroller.addEventListener('pointerdown', movePlacement, true);
  canvasScroller.addEventListener('pointermove', movePlacement, true);
  canvasScroller.addEventListener('pointerup', releasePlacement, true);
  canvasScroller.addEventListener('pointercancel', releasePlacement, true);
  canvasScroller.addEventListener('keydown', nudgePlacement, true);

  function positionObject(element, object, note, previewView) {
    var box = object.type === 'shape' ? objectBounds(object) : object;
    note = note || currentNote();
    var position = previewView ? { x: box.x - previewView.x, y: box.y - previewView.y } : paperPosition(box.x, box.y);
    element.classList.toggle('on-pdf-page', note.layout !== 'canvas' && Boolean(pdfPageKey(note, Math.floor(object.y / PAGE_HEIGHT))));
    var leafIndex = Math.floor((box.y || 0) / PAGE_HEIGHT);
    element.classList.toggle('off-spread', !previewView && displayMode() === 'spread' && Math.floor(leafIndex/2) !== Math.floor(app.pageIndex/2));
    var unit = previewView?.w || PAGE_WIDTH;
    element.style.left = (position.x / unit * 100) + 'cqw';
    element.style.top = (position.y / unit * 100) + 'cqw';
    if (['text', 'table'].includes(object.type)) {
      var width = flowWidth(object);
      if (object.type === 'table' && displayMode() !== 'canvas') width = Math.min(width, PAGE_WIDTH - 12);
      element.style.width = (width / unit * 100) + 'cqw';
      if (object.type === 'table') {
        element.style.setProperty('--table-available', (PAGE_HEIGHT - 12) / PAGE_WIDTH * 100);
        element.style.setProperty('--table-scale', object.tableScale || 1);
        if (element.querySelector('.graph-summary-table')) setGraphSummaryScale(element, unit, object.tableScale || 1);
        element.querySelectorAll('tbody tr').forEach(function (row, index) {
          row.style.height = object.rowHeights?.[index] ? (object.rowHeights[index] * (object.tableScale || 1) / unit * 100) + 'cqw' : '';
        });
      }
      if (object.type === 'text') {
        updateTextLook(element, object, note);
        if (previewView) element.style.setProperty('--note-type-size', (objectTextSize(object) / unit * 100) + 'cqw');
        if (textEdit?.element === element) updateTextLook(element, Object.assign({}, object, textFormat()), note);
      }
    } else if (['shape', 'graph', 'image', 'study'].includes(object.type)) {
      element.style.width = ((box.w || 120) / unit * 100) + 'cqw';
      var renderedHeight = !previewView && object.type === 'shape' && displayMode() === 'vertical' ?
        paperPosition(box.x, box.y + box.h).y - position.y : (box.h || 80);
      element.style.height = (renderedHeight / unit * 100) + 'cqw';
      var plot = object.type === 'graph' && element.querySelector('.graph-plot');
      if (plot) updateGraphLabels(plot);
    } else {
      element.style.transform = 'scale(' + (object.scaleX || 1) + ', ' + (object.scaleY || 1) + ')';
      element.style.transformOrigin = 'top left';
    }
  }

  function loadObjectImage(noteId, object, imageElement, objectElement) {
    var key = noteId + ':' + object.id;
    var cached = app.imageCache[key];
    if (typeof cached === 'string') {
      imageElement.src = cached;
      objectElement.classList.remove('image-loading');
      return;
    }
    var pending = cached && typeof cached.then === 'function' ? cached : loadImageRaster(key);
    app.imageCache[key] = pending;
    pending.then(function (dataUrl) {
      if (!dataUrl) throw new Error('Image data is missing.');
      app.imageCache[key] = dataUrl;
      if (objectElement.isConnected) {
        imageElement.src = dataUrl;
        objectElement.classList.remove('image-loading');
      }
    }).catch(function () {
      delete app.imageCache[key];
      if (objectElement.isConnected) {
        imageElement.alt = 'Image could not be loaded';
        objectElement.classList.remove('image-loading');
        objectElement.classList.add('image-error');
      }
    });
  }

  function makeNoteObject(note, object, previewView) {
    var element = document.createElement('div');
    var kinds = { math: 'math', graph: 'graph', shape: 'shape', image: 'image', study: 'study', table: 'table', text: 'text' };
    element.className = 'note-object ' + (kinds[object.type] || 'text') + '-object';
    element.dataset.objectId = object.id;
    positionObject(element, object, note, previewView);

    if (object.type === 'math') {
      var math = document.createElement('span');
      math.className = 'math-content';
      math.textContent = '\\(' + object.latex + '\\)';
      element.appendChild(math);
      if (!previewView) element.addEventListener('dblclick', function () { openEquationDialog(object); });
    } else if (object.type === 'graph') {
      renderGraphCard(element, note.id, object, Boolean(previewView));
    } else if (object.type === 'image') {
      element.classList.add('image-loading');
      var image = document.createElement('img');
      image.alt = object.alt || object.name || 'Inserted image';
      image.draggable = false;
      element.appendChild(image);
      loadObjectImage(note.id, object, image, element);
    } else if (object.type === 'study') {
      renderStudyObject(element, object, note);
    } else if (object.type === 'text') {
      var content = document.createElement('span');
      content.className = 'note-text';
      renderNoteText(content, object);
      element.appendChild(content);
      if (!previewView) element.addEventListener('click', function (event) {
        if (app.tool === 'text' && !(event.pointerType === 'touch' && app.penOnly)) openTextEditor(object, null, event);
      });
    } else if (object.type === 'table') {
      element.appendChild(makeNoteTable(object.rows, object.columns, object.header, false, object));
      positionObject(element, object, note, previewView);
      if (!previewView) element.addEventListener('dblclick', function () { openTableEditor(object); });
    }
    if (object.sticky) {
      element.classList.add('sticky-note');
      element.style.setProperty('--sticky-colour', object.sticky);
    }
    if (previewView) element.inert = true;
    else attachDrag(element, object);
    return element;
  }

  var objectElements = new Map();
  // Objects added to or removed from the notebook that is already open (inserted, pasted, deleted, undone) fade and scale in or
  // out (8.6). Opening a notebook, switching notebooks and re-rendering an object that changed show it at once.
  var renderedObjectsNote = null;
  function animateObjectEntry(element) {
    element.animate([{ opacity: 0, scale: .94 }, { opacity: 1, scale: 1 }], { duration: 200, easing: 'cubic-bezier(.23, 1, .32, 1)' });
  }
  function animateObjectExit(element) {
    element.style.pointerEvents = 'none';
    element.removeAttribute('data-object-id');
    objectsLayer.appendChild(element);
    var exit = element.animate([{ opacity: 1, scale: 1 }, { opacity: 0, scale: .96 }], { duration: 150, easing: 'cubic-bezier(.23, 1, .32, 1)', fill: 'forwards' });
    exit.onfinish = exit.oncancel = function () { element.remove(); };
  }
  function renderObjects() {
    var note = currentNote();
    if (!note) return;
    var remaining = new Set(objectElements.keys()), typeset = [], removed = [];
    var animate = renderedObjectsNote === note.id && boardMotionEnabled() && !app.printing && !document.hidden, entries = 0;
    renderedObjectsNote = note.id;
    note.objects.forEach(function (object) {
      if (object.type === 'reveal') return;
      remaining.delete(object.id);
      var record = objectElements.get(object.id);
      if (record?.object === object && record.noteId === note.id) return;
      var element = makeNoteObject(note, object);
      if (record) {
        removed.push(record.element);
        record.element.replaceWith(element);
      } else {
        objectsLayer.appendChild(element);
        if (animate && entries++ < 24) animateObjectEntry(element);
      }
      objectElements.set(object.id, { noteId: note.id, object: object, element: element });
      if (object.type === 'graph') updateGraphLabels(element.querySelector('.graph-plot'));
      if (['graph', 'math', 'study'].includes(object.type) || object.mixedMath) typeset.push(element);
    });
    var exits = 0;
    remaining.forEach(function (id) {
      var record = objectElements.get(id);
      removed.push(record.element);
      if (animate && record.noteId === note.id && exits++ < 24) animateObjectExit(record.element);
      else record.element.remove();
      objectElements.delete(id);
    });
    confineRenderedObjects(note);
    if (removed.length && window.MathJax?.typesetClear) window.MathJax.typesetClear(removed);
    if (typeset.length && window.MathJax?.typesetPromise) {
      window.MathJax.typesetPromise(typeset).then(function () {
        confineRenderedObjects(note);
        if (note === currentNote() && !textEdit && !app.selectionGesture && app.selection.objectIds.length) {
          app.selection.rect = selectionBounds();
          renderSelectionOverlay();
        }
      }).catch(function () {});
    }
    if (!app.selectionGesture) renderSelectionOverlay();
    renderReviewMasks();
  }

  function confineRenderedObjects(note) {
    if (note !== currentNote() || displayMode() === 'canvas' || app.printing || app.drag || app.selectionGesture) return;
    var changed = false, scale = pageScale();
    note.objects.forEach(function (object) {
      if (!keepObjectOnPage(object)) return;
      var element = objectElements.get(object.id)?.element;
      if (!element) return;
      var box = element.getBoundingClientRect(), w = box.width * scale, h = box.height * scale;
      if (!w || !h) return;
      var maxScale = Math.min(1, (PAGE_WIDTH - 12) / w, (PAGE_HEIGHT - 12) / h);
      var sized = object;
      if (maxScale < .999 && object.type === 'math') {
        sized = Object.assign({}, object, { scaleX: (object.scaleX || 1) * maxScale, scaleY: (object.scaleY || 1) * maxScale });
        w *= maxScale; h *= maxScale;
      } else if (maxScale < .999 && object.type === 'graph') {
        sized = Object.assign({}, object, { w: w * maxScale, h: h * maxScale });
        w = sized.w; h = sized.h;
      }
      var position = confinedPosition(sized, w, h);
      if (sized === object && Math.abs(position.x - object.x) < .4 && Math.abs(position.y - object.y) < .4) return;
      var fitted = Object.assign({}, sized, position);
      note.objects = note.objects.map(function (item) { return item.id === fitted.id ? fitted : item; });
      positionObject(element, fitted);
      trackObjectPosition(fitted);
      changed = true;
    });
    if (changed && app.selection.rect) app.selection.rect = selectionBounds();
  }

  function trackObjectPosition(object) {
    var record = objectElements.get(object.id);
    if (record) record.object = object;
  }

  function svgElement(name, attributes, text) {
    var node = document.createElementNS('http://www.w3.org/2000/svg', name);
    Object.keys(attributes || {}).forEach(function (key) { node.setAttribute(key, String(attributes[key])); });
    if (text !== undefined) node.textContent = String(text);
    return node;
  }

  function makeIcon(name, className) {
    var icon = svgElement('svg', { class: 'icon ' + (className || ''), 'aria-hidden': 'true' });
    icon.appendChild(svgElement('use', { href: '#i-' + name }));
    return icon;
  }

  function refreshGraphReadouts() {
    document.querySelectorAll('.graph-object').forEach(function (card) {
      card.dispatchEvent(new Event('refresh-graph-values'));
    });
    if (graphDialog.open) updateGraphPreview();
  }

  // When the maths engine arrives, graphs in the second notebook and the Pages panel are drawn again too.
  document.addEventListener('mathengine', function () {
    redrawWaitingGraphs();
    if (!doublePane.hidden) renderDoubleNote(true);
    studio?.rail?.(true);
  });
  // Graph cards drawn before the maths engine arrived are rebuilt once it has.
  function redrawWaitingGraphs() {
    var waiting = false;
    objectElements.forEach(function (record, id) {
      if (record.element.classList.contains('graph-waiting')) { objectElements.delete(id); record.element.remove(); waiting = true; }
    });
    if (waiting) renderObjects();
  }

  function renderGraphCard(card, noteId, object, preview, expanded) {
    if (!window.math) {
      // The maths engine loads on first use; the card draws itself once it has arrived.
      card.classList.add('graph-waiting');
      card.textContent = preview ? '' : 'Loading graph…';
      MathpadEngine.load().then(redrawWaitingGraphs).catch(function () { card.textContent = 'Graph tools could not load.'; });
      return;
    }
    var spec = graphDefaults(object.spec);
    var header = document.createElement('div');
    header.className = 'graph-header';
    var formula = document.createElement('span');
    formula.className = 'graph-formula';
    var plot = document.createElement('div');
    plot.className = 'graph-plot';
    plot.tabIndex = preview ? -1 : 0;
    header.title = preview || expanded ? '' : 'Drag to move the graph';
    plot.setAttribute('role', 'group');
    plot.setAttribute('aria-label', 'Interactive graph for ' + spec.expression);
    plot.setAttribute('aria-description', 'Drag or use arrow keys to pan. Scroll or use plus and minus to zoom. Hover near the curve or tap a point to inspect it. Use Shift and an arrow key to step along the curve. Escape clears the reading.');
    var footer = document.createElement('div');
    footer.className = 'graph-footer';
    var readout = document.createElement('span');
    readout.className = 'graph-readout';
    var areaReadout = document.createElement('div');
    areaReadout.className = 'graph-area-result';
    areaReadout.hidden = true;
    var controls = document.createElement('div');
    controls.className = 'graph-controls';
    var addPoint = document.createElement('button');
    addPoint.className = 'graph-text-button graph-add-point';
    addPoint.type = 'button';
    addPoint.textContent = '+ Point';
    addPoint.setAttribute('aria-label', 'Insert pinned coordinates');
    addPoint.hidden = true;
    addPoint.addEventListener('click', function () {
      var latest = currentNote().objects.find(function (item) { return item.id === object.id; });
      if (pinned && latest) insertStudyEquation('\\left(' + formatCoordinate(pinned.x, true) + ',\\,' + formatCoordinate(pinned.y, true) + '\\right)', latest);
    });
    controls.appendChild(addPoint);
    var trace = document.createElement('button');
    trace.className = 'graph-text-button trace-button';
    trace.type = 'button';
    trace.textContent = 'Trace';
    trace.setAttribute('aria-pressed', 'false');
    var tangent = document.createElement('button');
    tangent.type = 'button'; tangent.className = 'graph-text-button';
    tangent.textContent = 'Tangent'; tangent.title = 'Tangent at inspected point';
    tangent.setAttribute('aria-label', 'Tangent at inspected point');
    tangent.setAttribute('aria-pressed', String(Boolean(spec.hoverTangent)));
    tangent.addEventListener('click', function () {
      if (preview) return;
      if (applyView(Object.assign({}, spec, { hoverTangent: !spec.hoverTangent }), true)) {
        tangent.setAttribute('aria-pressed', String(spec.hoverTangent));
      }
    });
    var edit = document.createElement('button');
    edit.className = 'graph-text-button';
    edit.type = 'button';
    edit.textContent = 'Edit';
    edit.setAttribute('aria-label', 'Edit graph');
    edit.addEventListener('click', function () { openGraphDialog(spec, object.id); });
    var remove = document.createElement('button');
    remove.className = 'graph-icon-button graph-delete';
    remove.type = 'button';
    remove.setAttribute('aria-label', 'Delete graph');
    remove.appendChild(makeIcon('trash'));
    remove.addEventListener('click', function () {
      if (currentNote().id === noteId) deleteMathObject(object.id, 'Graph');
    });
    header.append(makeIcon('hand', 'graph-move-mark icon'), formula, trace, tangent, edit, remove);
    if (expanded) {
      edit.hidden = remove.hidden = true;
      header.firstElementChild.remove();
    }
    footer.append(areaReadout, readout, controls);
    card.append(header, plot, footer);

    var model, view, indicator, tangentLine, pinned = null, tracing = false, frame = 0;
    var inspection = window.MathpadGraphInspection;
    var hoverFrame = 0, hoverEvent = null;
    function clearHover() {
      if (hoverFrame) cancelAnimationFrame(hoverFrame);
      hoverFrame = 0;
      hoverEvent = null;
    }
    function queueHover(event) {
      hoverEvent = event;
      if (hoverFrame) return;
      hoverFrame = requestAnimationFrame(function () {
        hoverFrame = 0;
        if (!plot.isConnected || pointers.size || frame || !hoverEvent) return;
        showReading(inspect(graphPointer(view.svg, hoverEvent)) || pinned);
      });
    }
    var pointers = new Map(), gestureChanged = false, wheelUntil = 0;
    var centre = { x: GRAPH_PLOT.x + GRAPH_PLOT.w / 2, y: GRAPH_PLOT.y + GRAPH_PLOT.h / 2 };

    function drawView() {
      frame = 0;
      if (!card.isConnected && view) return;
      view = makeGraphVisualization(spec, model);
      clearHover();
      tangentLine = svgElement('line', { class: 'graph-hover-tangent', visibility: 'hidden' });
      indicator = svgElement('circle', { r: 4.6, class: 'graph-indicator', visibility: 'hidden' });
      view.svg.append(tangentLine, indicator);
      plot.replaceChildren(view.svg);
      if (freshGraphs.delete(object.id)) drawGraphIn(view.svg);
      showReading(pinned);
    }

    function showReading(point) {
      if (!indicator) return;
      addPoint.hidden = expanded || !pinned;
      var show = point && point.x >= spec.xMin && point.x <= spec.xMax && point.y >= spec.yMin && point.y <= spec.yMax;
      indicator.setAttribute('visibility', show ? 'visible' : 'hidden');
      if (show) {
        indicator.setAttribute('cx', view.px(point.x));
        indicator.setAttribute('cy', view.py(point.y));
      }
      var direction = show && spec.hoverTangent ? inspection.tangentAt(model, point, spec) : null;
      var ends = direction && inspection.clipLine(point, direction, spec);
      tangentLine.setAttribute('visibility', ends ? 'visible' : 'hidden');
      if (ends) {
        tangentLine.setAttribute('x1', view.px(ends[0].x)); tangentLine.setAttribute('y1', view.py(ends[0].y));
        tangentLine.setAttribute('x2', view.px(ends[1].x)); tangentLine.setAttribute('y2', view.py(ends[1].y));
      }
      if (point) {
        var coordinate = function (value) { return point.approximate ? Number(value.toPrecision(6)) : formatCoordinate(value, false, 6); };
        var coordinates = (point.approximate ? '≈ ' : '') + '(' + coordinate(point.x) + ', ' + coordinate(point.y) + ')';
        if (spec.hoverTangent) coordinates += direction ? (direction.dx === 0 ? ' · Vertical tangent' :
          ' · Slope ≈ ' + Number((direction.dy / direction.dx).toPrecision(5))) : ' · Tangent undefined';
        readout.textContent = coordinates;
        readout.setAttribute('aria-label', point.labels.join(', ') + ' ' + coordinates);
        readout.classList.toggle('pinned', point === pinned);
        readout.dataset.pointLabel = point.labels.join(' · ');
      } else {
        readout.classList.remove('pinned');
        plot.setAttribute('aria-label', 'Interactive graph for ' + spec.expression);
        readout.removeAttribute('aria-label');
        readout.dataset.pointLabel = '';
        var inspectHint = matchMedia('(hover: hover)').matches ? 'Hover to inspect' : 'Tap to inspect';
        readout.textContent = tracing ? 'Trace on' : spec.hoverInspect ? inspectHint : 'Drag to pan';
      }
    }

    function inspect(point) {
      if (!inGraphPlot(point)) return null;
      var nearest = null, radius = 16 / point.scale;
      view.markers.forEach(function (marker) {
        var distance = Math.hypot(view.px(marker.x) - point.x, view.py(marker.y) - point.y);
        if (distance < radius) { radius = distance; nearest = marker; }
      });
      if (nearest || !tracing && !spec.hoverInspect) return nearest;
      if (model.relation) {
        var refined = inspection.refineRelation(nearestRelationPoint(point, view), spec, model.relation);
        if (refined) refined.approximate = true;
        return refined;
      }
      var x = spec.xMin + (point.x - GRAPH_PLOT.x) / GRAPH_PLOT.w * (spec.xMax - spec.xMin);
      var y = model.fn(x);
      if (!Number.isFinite(y) || y < spec.yMin || y > spec.yMax) return null;
      if (!tracing && Math.abs(view.py(y) - point.y) * point.scale > 20) return null;
      return { x: x, y: y, labels: ['Curve'], approximate: true };
    }

    function applyView(next, record) {
      if (!validGraphRange(next)) return false;
      if (next.xMin === spec.xMin && next.xMax === spec.xMax && next.yMin === spec.yMin && next.yMax === spec.yMax && next.hoverTangent === spec.hoverTangent) return false;
      var note = currentNote();
      if (note.id !== noteId) return false;
      if (record) checkpoint();
      spec = Object.assign({}, next, { viewFitVersion: 2 });
      note.objects = note.objects.map(function (item) {
        if (item.id !== object.id) return item;
        var updated = Object.assign({}, item, { spec: spec });
        trackObjectPosition(updated);
        return updated;
      });
      if (!frame) frame = window.requestAnimationFrame(drawView);
      saveSoon();
      return true;
    }

    function fitView() { applyView(fitGraphRanges(spec, model), true); }
    function chartButton(icon, label, action) {
      var button = document.createElement('button');
      button.type = 'button';
      button.className = 'graph-icon-button';
      button.setAttribute('aria-label', label);
      button.title = label;
      button.appendChild(makeIcon(icon));
      button.addEventListener('click', action);
      controls.appendChild(button);
      return button;
    }

    try {
      model = prepareGraph(spec);
      if (object.sourceProblem && app.notes.find(function (note) { return note.id === noteId; })?.objects.some(function (item) {
        return item.id === object.sourceEquationId;
      })) {
        throw new Error(object.sourceProblem);
      }
      formula.textContent = spec.displayName || '\\(' + graphFormulaLatex(spec, model) + '\\)';
      if (spec.viewFitVersion !== 2 && !model.relation && legacyAutoRange(spec, model)) {
        var next = fitGraphRanges(spec, model);
        // Preserve the on-page graph's size and refresh its default view.
        if (!preview) {
          object.spec = next;
          spec = next;
        } else spec = next;
      }
      if (model.area) {
        areaReadout.hidden = false;
        footer.classList.add('has-area');
      }
      refreshReadouts();
      card.addEventListener('refresh-graph-values', refreshReadouts);
    } catch (error) {
      formula.textContent = spec.expression;
      plot.classList.add('graph-object-error');
      plot.textContent = error.message || 'This graph could not be drawn.';
      trace.hidden = tangent.hidden = true;
      return;
    }

    function refreshReadouts() {
      if (model.area) areaReadout.textContent = graphAreaSummary(model.area, model.areaBounds).join(' · ');
      drawView();
    }

    if (preview) return;
    chartButton('info', 'Graph information', function () {
      openGraphInformation(spec, object.id, model.compiled, pinned?.x);
    }).setAttribute('aria-haspopup', 'dialog');
    if (!expanded) chartButton('expand', 'Expand graph', function () { openExpandedGraph(object.id); });
    if (!expanded && !model.relation) chartButton('table', 'Table of values', function () {
      var latest = currentNote().objects.find(function (item) { return item.id === object.id; });
      if (latest) openValuesDialog(latest);
    });
    chartButton('minus', 'Zoom graph out', function () { applyView(zoomGraphSpec(spec, centre, 1.3), true); });
    chartButton('plus', 'Zoom graph in', function () { applyView(zoomGraphSpec(spec, centre, 1 / 1.3), true); });
    chartButton('fit', 'Fit key points', fitView);
    trace.addEventListener('click', function () {
      tracing = !tracing;
      plot.dataset.tracing = String(tracing);
      trace.setAttribute('aria-pressed', String(tracing));
      pinned = null;
      showReading(null);
    });
    plot.addEventListener('pointerdown', function (event) {
      if (!expanded && graphDragsObject(event, tracing)) return;
      if (event.button !== 0 || pointers.size === 2) return;
      var point = graphPointer(view.svg, event);
      if (!inGraphPlot(point)) return;
      event.preventDefault();
      event.stopPropagation();
      if (!pointers.size) {
        gestureChanged = false;
        plot.focus({ preventScroll: true });
      }
      pointers.set(event.pointerId, { x: point.x, y: point.y, startX: point.x, startY: point.y });
      plot.setPointerCapture(event.pointerId);
    });
    plot.addEventListener('pointermove', function (event) {
      var before = pointers.get(event.pointerId);
      if (!before) {
        if (!pointers.size && !frame) queueHover(event);
        return;
      }
      var point = graphPointer(view.svg, event);
      if (!point) return;
      if (!gestureChanged && pointers.size === 1 && Math.hypot(point.x - before.startX, point.y - before.startY) * point.scale < 4) return;
      var next;
      if (pointers.size === 2) {
        var other = Array.from(pointers.entries()).find(function (entry) { return entry[0] !== event.pointerId; })[1];
        var mid = { x: (other.x + before.x) / 2, y: (other.y + before.y) / 2 };
        var span = Math.hypot(other.x - before.x, other.y - before.y);
        var newSpan = Math.hypot(other.x - point.x, other.y - point.y);
        var zoomed = zoomGraphSpec(spec, mid, Math.max(5, span) / Math.max(5, newSpan));
        next = panGraphSpec(zoomed, (point.x - before.x) / 2, (point.y - before.y) / 2);
      } else {
        next = panGraphSpec(spec, point.x - before.x, point.y - before.y);
      }
      before.x = point.x;
      before.y = point.y;
      if (applyView(next, !gestureChanged)) {
        gestureChanged = true;
        plot.classList.add('panning');
      }
    });
    function pinPoint(event) {
      var hit = inspect(graphPointer(view.svg, event));
      pinned = hit && !(pinned && hit.x === pinned.x && hit.y === pinned.y) ? hit : null;
      showReading(pinned);
    }
    plot.addEventListener('read-point', function (event) { pinPoint(event.detail); });
    function releaseGraphPointer(event) {
      if (!pointers.has(event.pointerId)) return;
      var singleTap = pointers.size === 1 && !gestureChanged && event.type === 'pointerup';
      pointers.delete(event.pointerId);
      if (pointers.size) {
        gestureChanged = true;
        return;
      }
      plot.classList.remove('panning');
      if (singleTap) pinPoint(event);
    }
    plot.addEventListener('pointerup', releaseGraphPointer);
    plot.addEventListener('pointercancel', releaseGraphPointer);
    plot.addEventListener('lostpointercapture', releaseGraphPointer);
    plot.addEventListener('pointerleave', function () { clearHover(); if (!pointers.size) showReading(pinned); });
    plot.addEventListener('wheel', function (event) {
      var point = graphPointer(view.svg, event);
      if (!inGraphPlot(point) || pointers.size || event.ctrlKey || event.metaKey) return;
      event.preventDefault();
      var unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 240 : 1;
      var now = Date.now(), next;
      if (event.shiftKey || Math.abs(event.deltaX) > Math.abs(event.deltaY)) {
        next = panGraphSpec(spec, -(event.deltaX || event.deltaY) * unit / point.scale, 0);
      } else {
        var factor = Math.exp(Math.max(-500, Math.min(500, event.deltaY * unit)) * .002);
        next = zoomGraphSpec(spec, point, factor);
      }
      if (applyView(next, now > wheelUntil)) wheelUntil = now + 300;
    }, { passive: false });
    plot.addEventListener('keydown', function (event) {
      var shifts = { ArrowLeft: [50, 0], ArrowRight: [-50, 0], ArrowUp: [0, 40], ArrowDown: [0, -40] };
      if (event.shiftKey && Object.hasOwn(shifts, event.key) && (spec.hoverInspect || tracing)) {
        if (model.relation) {
          var samples = view.relationSegments.flat();
          if (samples.length) {
            var start = pinned || { x: (spec.xMin + spec.xMax) / 2, y: (spec.yMin + spec.yMax) / 2 };
            var horizontal = event.key === 'ArrowRight' || event.key === 'ArrowLeft';
            var sign = event.key === 'ArrowRight' || event.key === 'ArrowUp' ? 1 : -1;
            var best = null, distance = Infinity;
            samples.forEach(function (sample) {
              var dx = view.px(sample.x) - view.px(start.x), dy = view.py(start.y) - view.py(sample.y);
              if (pinned && (horizontal ? dx : dy) * sign < 1) return;
              var d = dx * dx + dy * dy;
              if (d < distance) { best = sample; distance = d; }
            });
            var refined = best && inspection.refineRelation(best, spec, model.relation);
            if (refined) pinned = Object.assign(refined, { labels: ['Relation'], approximate: true });
          }
        } else {
          var delta = (event.key === 'ArrowLeft' || event.key === 'ArrowDown' ? -1 : 1) * (spec.xMax - spec.xMin) / 100;
          var x = pinned ? Math.max(spec.xMin, Math.min(spec.xMax, pinned.x + delta)) : (spec.xMin + spec.xMax) / 2;
          for (var step = 0; step <= 100 && x >= spec.xMin && x <= spec.xMax; step++, x += delta) {
            var y = model.fn(x);
            if (!Number.isFinite(y) || y < spec.yMin || y > spec.yMax) continue;
            pinned = { x: x, y: y, labels: ['Curve'], approximate: true };
            break;
          }
        }
        showReading(pinned);
        plot.setAttribute('aria-label', 'Interactive graph for ' + spec.expression + '. ' + readout.textContent);
      } else if (Object.hasOwn(shifts, event.key)) {
        applyView(panGraphSpec(spec, shifts[event.key][0], shifts[event.key][1]), true);
      } else if (event.key === '+' || event.key === '=') {
        applyView(zoomGraphSpec(spec, centre, 1 / 1.3), true);
      } else if (event.key === '-') {
        applyView(zoomGraphSpec(spec, centre, 1.3), true);
      } else if (event.key === 'Home') {
        fitView();
      } else if (event.key === 'Escape' && pinned) {
        pinned = null;
        showReading(null);
      } else return;
      event.preventDefault();
      event.stopPropagation();
    });
  }

  function openExpandedGraph(id) {
    var note = currentNote(), object = note.objects.find(function (item) { return item.id === id; });
    if (!object) return;
    var dialog = document.getElementById('graphFocus'), card = document.getElementById('expandedGraphCard');
    card.replaceChildren();
    dialog.showModal();
    renderGraphCard(card, note.id, object, false, true);
    if (window.MathJax?.typesetPromise) window.MathJax.typesetPromise([card]).catch(function () {});
    card.querySelector('.graph-plot')?.focus({ preventScroll: true });
    dialog.addEventListener('close', function () {
      if (window.MathJax?.typesetClear) window.MathJax.typesetClear([card]);
      card.replaceChildren();
      var latest = currentNote().objects.find(function (item) { return item.id === id; });
      if (note.id === app.currentId && latest && latest !== object) {
        var record = objectElements.get(id);
        if (record) record.object = null;
        renderObjects();
        objectElements.get(id)?.element.querySelector('[aria-label="Expand graph"]')?.focus({ preventScroll: true });
      }
    }, { once: true });
  }

  var graphFlags = ['derivative', 'secondDerivative', 'roots', 'yIntercept', 'turning', 'inflection', 'tangent', 'area', 'hoverInspect', 'hoverTangent'];
  var graphEditSpec = null;

  function graphSpecFromControls() {
    var spec = graphDefaults(graphEditSpec);
    var curves = splitGraphCurves(document.getElementById('graphExpression').value);
    spec.expression = curves[0] || '';
    if (curves.length > 4) throw new Error('Plot up to four curves at a time.');
    if (curves.length > 1) spec.also = curves.slice(1); else delete spec.also;
    graphFlags.forEach(function (key) {
      spec[key] = document.getElementById('graph' + key.charAt(0).toUpperCase() + key.slice(1)).checked;
    });
    ['tangentX', 'areaFrom', 'areaTo'].forEach(function (key) {
      spec[key] = document.getElementById(key).valueAsNumber;
    });
    spec.areaLeftInfinite = document.getElementById('areaLeftInfinite').checked;
    spec.areaRightInfinite = document.getElementById('areaRightInfinite').checked;
    graphDialog.querySelectorAll('[data-parameter]').forEach(function (slider) {
      spec.params[slider.dataset.parameter] = Number(slider.value);
    });
    return spec;
  }

  // Curves are separated by semicolons outside brackets, so min(x, 2) and log(x, 2) stay whole (8.7).
  function splitGraphCurves(value) {
    var parts = [], depth = 0, current = '';
    for (var i = 0; i < value.length; i += 1) {
      var character = value[i];
      if ('([{'.includes(character)) depth += 1;
      if (')]}'.includes(character)) depth -= 1;
      if (character === ';' && depth <= 0) { parts.push(current); current = ''; } else current += character;
    }
    parts.push(current);
    return parts.map(function (part) { return part.trim(); }).filter(Boolean);
  }

  function setGraphControls(spec) {
    document.getElementById('graphExpression').value = [spec.expression].concat(spec.also || []).join('; ');
    graphFlags.forEach(function (key) {
      document.getElementById('graph' + key.charAt(0).toUpperCase() + key.slice(1)).checked = Boolean(spec[key]);
    });
    ['tangentX', 'areaFrom', 'areaTo'].forEach(function (key) {
      document.getElementById(key).value = spec[key];
    });
    document.getElementById('areaLeftInfinite').checked = Boolean(spec.areaLeftInfinite);
    document.getElementById('areaRightInfinite').checked = Boolean(spec.areaRightInfinite);
    updateGraphBoundsControls();
    graphDialog.querySelectorAll('[data-parameter]').forEach(function (slider) {
      slider.value = spec.params[slider.dataset.parameter];
      slider.nextElementSibling.textContent = Number(slider.value).toFixed(1);
    });
  }

  function updateGraphBoundsControls() {
    document.getElementById('areaFrom').disabled = document.getElementById('areaLeftInfinite').checked;
    document.getElementById('areaTo').disabled = document.getElementById('areaRightInfinite').checked;
  }

  function prepareGraphDraft() {
    var spec = graphSpecFromControls();
    var compiled = compileGraphExpression(spec.expression, true);
    if (!compiled.relation && spec.tangent && !Number.isFinite(spec.tangentX)) throw new Error('Enter the x coordinate for the tangent.');
    if (!compiled.relation && spec.area && (!spec.areaLeftInfinite && !Number.isFinite(spec.areaFrom) ||
        !spec.areaRightInfinite && !Number.isFinite(spec.areaTo))) throw new Error('Enter both integral bounds.');
    var model = prepareGraph(spec, compiled);
    spec.expression = spec.expression.trim();
    if (!graphEditSpec || spec.expression.trim() !== graphEditSpec.expression.trim() || String(spec.also || '') !== String(graphEditSpec.also || '') || !validGraphRange(spec)) {
      spec = fitGraphRanges(spec, model);
    }
    return { spec: spec, model: model };
  }

  var graphPreviewTimer;
  function queueGraphPreview() {
    clearTimeout(graphPreviewTimer);
    graphPreviewTimer = setTimeout(updateGraphPreview, 90);
  }

  function updateGraphPreview() {
    var preview = document.getElementById('graphPreview');
    var result = document.getElementById('graphResult');
    var formula = document.getElementById('graphFormulaPreview');
    var insert = document.getElementById('insertGraph');
    var information = document.getElementById('previewGraphInformation');
    try {
      var draft = prepareGraphDraft();
      var graph = makeGraphVisualization(draft.spec, draft.model);
      preview.replaceChildren(graph.svg);
      renderMathPreview(formula, graphFormulaLatex(draft.spec, draft.model), false);
      graphDialog.dataset.relation = String(Boolean(draft.model.relation));
      result.classList.remove('input-error');
      renderGraphFacts(result, graph.summary);
      insert.disabled = information.disabled = false;
      document.getElementById('previewSignTest').disabled = !draft.model.fn;
      document.getElementById('previewSignTest').hidden = !draft.model.fn;
    } catch (error) {
      document.getElementById('previewSignTest').disabled = true;
      preview.replaceChildren();
      renderMathPreview(formula, '', false);
      graphDialog.dataset.relation = 'false';
      result.classList.add('input-error');
      result.textContent = error.message || 'Check the function.';
      insert.disabled = information.disabled = true;
    }
  }

  // The graph summary as label/value rows; the colon stays in the text for screen readers and copying (8.8).
  function renderGraphFacts(element, summary) {
    element.replaceChildren();
    String(summary || '').split('\n').filter(Boolean).forEach(function (line) {
      var fact = /^([^:()]{2,28}): (.+)$/.exec(line), row = document.createElement('div');
      if (fact) {
        row.className = 'graph-fact';
        var label = document.createElement('span'), separator = document.createElement('span'), value = document.createElement('span');
        label.className = 'graph-fact-label'; label.textContent = fact[1];
        separator.className = 'graph-fact-sep'; separator.textContent = ': ';
        label.appendChild(separator);
        value.textContent = fact[2];
        row.append(label, value);
      } else { row.className = 'graph-note'; row.textContent = line; }
      if (element.firstChild) element.appendChild(document.createTextNode('\n'));
      element.appendChild(row);
    });
    var relation = graphDialog.dataset.relation === 'true';
    var on = [...graphDialog.querySelectorAll('.graph-options input[type="checkbox"]')].filter(function (box) { return box.checked && !(relation && box.closest('[data-function-option]')); }).length;
    var count = document.getElementById('graphFeatureCount');
    if (count) count.textContent = on ? '· ' + on + ' on' : '';
  }

  function openGraphDialog(spec, id) {
    if (!window.math) { var args = arguments; MathpadEngine.load().then(function () { openGraphDialog.apply(null, args); }).catch(function () { showToast('Maths tools could not load. Check your connection and try again.'); }); return; }
    app.graphEditId = id || null;
    document.getElementById('deleteGraph').hidden = !id;
    graphEditSpec = id && spec ? graphDefaults(spec) : null;
    setGraphControls(graphDefaults(spec));
    document.getElementById('graphTitle').textContent = id ? 'Edit graph' : 'Plot a graph';
    document.getElementById('insertGraph').textContent = id ? 'Update graph' : 'Add graph';
    graphDialog.showModal();
    updateGraphPreview();
    var input = document.getElementById('graphExpression');
    var source = id && currentNote().objects.find(function (item) { return item.id === id; })?.sourceEquationId;
    var linked = Boolean(source && currentNote().objects.some(function (item) { return item.id === source; }));
    input.readOnly = linked;
    if (folded.graphPalette) { folded.graphPalette.linked = linked; syncKeypad('graphPalette'); } else document.getElementById('graphPalette').hidden = linked;
    document.getElementById('graphLinkHint').hidden = !linked;
    document.getElementById('graphInputHint').hidden = document.getElementById('graphExamples').hidden = linked;
    input.focus();
    if (!linked) input.select();
  }

  function closeGraphDialog() { graphDialog.close(); }

  var graphInformation = document.getElementById('graphInformation');
  var graphInformationDraft;

  function setGraphSummaryScale(element, width, scale = 1) {
    var tokens = getComputedStyle(document.documentElement);
    [['--graph-summary-value', '--fs-sm'], ['--graph-summary-label', '--fs-xs'], ['--graph-summary-space', '--sp-1']]
      .forEach(function ([property, token]) {
        var value = tokens.getPropertyValue(token).trim();
        var pixels = parseFloat(value) * (value.endsWith('rem') ? parseFloat(tokens.fontSize) : 1);
        element.style.setProperty(property, pixels * scale / width * 100 + 'cqw');
      });
  }

  function graphInformationLabel(row) {
    return row.label === 'Stationary inflections (SPOI)' ? 'Stationary (SPOI)' :
      row.label === 'Other inflections (POI)' ? 'Other (POI)' : row.label;
  }

  function graphInformationValue(cell, row) {
    var lines = row.latexLines || (row.latex ? row.latex.split(/\\,\\cup\\,/) : row.text.split('\n'));
    lines.forEach(function (line, index) {
      var value = document.createElement('span');
      value.className = 'graph-information-value' + (row.latex && !row.latexLines ? ' is-piece' : '');
      value.textContent = row.latex || row.latexLines ? '\\(' + (index && row.latex ? '\\cup\\, ' : '') + line + '\\)' : row.empty ? 'None' : line;
      cell.appendChild(value);
    });
    if (row.approximate) {
      var marker = document.createElement('small');
      marker.className = 'graph-information-approx';
      marker.textContent = '≈ approximate';
      cell.appendChild(marker);
    }
  }

  var openSignTest = window.NotesSignTest.mount({
    graphView: makeGraphVisualization, plot: GRAPH_PLOT, pointFromEvent: graphPointer,
    insertTable: function (dialog, state) {
      var note = currentNote();
      if (app.readOnly || note.id !== state.noteId) return;
      var graph = note.objects.find(function (item) { return item.id === state.graphId; });
      var width = Math.min(PAGE_WIDTH - 24, 540);
      var table = { type: 'table', w: width, rows: state.rows, columns: [.19,.27,.27,.27], header: true,
        borders: 'grid', rowHeights: [42,42,42,42], cellStyles: {} };
      if (graphInformation.open) graphInformation.close();
      if (graphDialog.open) closeGraphDialog();
      var expanded = document.getElementById('graphFocus');
      if (expanded.open) expanded.close();
      commitNoteBox(dialog, { noteId: note.id, item: { w: width } }, table, graph ? objectBounds(graph) : app.selection.rect);
    }
  });
  document.getElementById('previewSignTest').addEventListener('click', function () {
    try {
      var draft = prepareGraphDraft();
      var model = prepareGraph(Object.assign({}, draft.spec, { derivative: true, secondDerivative: true, area: false }), draft.model.compiled);
      openSignTest(draft.spec, model, currentNote().id, app.graphEditId, null, app.readOnly);
    } catch (error) { updateGraphPreview(); }
  });

  function openGraphInformation(spec, graphId, compiled, centre) {
    try {
      var model = prepareGraph(Object.assign({}, spec, { derivative: true, secondDerivative: true, area: false }), compiled);
      var rows = window.NotesGraphAnalysis.report(spec, model);
      var signButton = document.getElementById('infoSignTest');
      signButton.hidden = !model.fn;
      signButton.onclick = function () { openSignTest(spec, model, note.id, graphId, centre, app.readOnly); };
      var note = currentNote();
      var parameters = ['a', 'b', 'c'].filter(function (name) {
        return new RegExp('\\b' + name + '\\b').test(model.expression);
      }).map(function (name) { return name + ' = ' + formatCoordinate(model.params[name], false, 6); });
      var parameterText = parameters.length ? ' · ' + parameters.join(', ') : '';
      var expressionText = model.compiled.relation ?
        model.compiled.relation.map(function (part) { return window.NotesGraphAnalysis.unicodeFormula(part.node); }).join(' = ') :
        'f(x) = ' + window.NotesGraphAnalysis.unicodeFormula(model.compiled.node);
      graphInformationDraft = { noteId: note.id, graphId, rows, expression: expressionText + parameterText };
      var body = document.getElementById('graphInformationRows');
      var expression = document.getElementById('graphInformationExpression');
      window.MathJax?.typesetClear?.([body, expression]);
      var columns = document.createElement('colgroup');
      [.34, .66].forEach(function (width) { var column = document.createElement('col'); column.style.width = (width * 100) + '%'; columns.appendChild(column); });
      body.replaceChildren(columns);
      var currentSection, group;
      rows.filter(function (row) { return !row.empty; }).forEach(function (row, index) {
        if (row.section !== currentSection) {
          currentSection = row.section;
          group = document.createElement('tbody');
          var titleRow = document.createElement('tr'), title = document.createElement('th');
          title.scope = 'rowgroup'; title.colSpan = 2; title.textContent = currentSection;
          title.id = 'graph-information-section-' + index;
          titleRow.className = 'graph-information-section';
          titleRow.appendChild(title); group.appendChild(titleRow); body.appendChild(group);
        }
        var line = document.createElement('tr'), heading = document.createElement('th'), value = document.createElement('td');
        heading.scope = 'row'; heading.textContent = graphInformationLabel(row);
        heading.id = 'graph-information-label-' + index;
        if (row.description) {
          var description = document.createElement('small');
          description.className = 'graph-information-description';
          description.textContent = row.description; heading.appendChild(description);
        }
        value.setAttribute('headers', heading.id);
        graphInformationValue(value, row);
        line.append(heading, value); group.appendChild(line);
      });
      expression.textContent = '\\(' + graphFormulaLatex(spec, model) + '\\)' + parameterText;
      var approximate = rows.some(function (row) { return row.approximate; });
      var disclaimer = document.getElementById('graphInformationNote');
      disclaimer.textContent = approximate ? 'Numerical searches can miss closely spaced or oscillating features.' : '';
      disclaimer.hidden = !approximate;
      document.getElementById('insertGraphInformation').hidden = app.readOnly;
      graphInformation.querySelector('.dialog-actions').hidden = app.readOnly;
      graphInformation.showModal();
      graphInformation.scrollTop = 0;
      window.MathJax?.typesetPromise?.([body, expression])?.catch(function () { /* Plain maths remains available when typesetting is unavailable. */ });
    } catch (error) {
      if (graphDialog.open) document.getElementById('graphResult').textContent = 'Graph information could not be calculated.';
      else showToast('Graph information could not be calculated.');
    }
  }

  document.getElementById('previewGraphInformation').addEventListener('click', function () {
    try {
      var { spec, model } = prepareGraphDraft();
      openGraphInformation(spec, app.graphEditId, model.compiled);
    } catch (error) { updateGraphPreview(); }
  });

  function measureGraphSummary(object) {
    var host = document.createElement('div'), element = document.createElement('div');
    host.className = 'graph-summary-measure'; host.style.width = PAGE_WIDTH + 'px'; host.inert = true;
    element.className = 'table-object'; element.style.width = object.w + 'px';
    setGraphSummaryScale(element, PAGE_WIDTH);
    var table = makeNoteTable(object.rows, object.columns, true, false, object);
    element.appendChild(table); host.appendChild(element); document.body.appendChild(host);
    var heights = Array.from(table.rows, function (row) { return Math.ceil(row.getBoundingClientRect().height); });
    host.remove();
    return heights;
  }

  document.getElementById('insertGraphInformation').addEventListener('click', function () {
    var data = graphInformationDraft, note = currentNote();
    if (!data || data.noteId !== note.id || app.readOnly) return;
    var graph = note.objects.find(function (object) { return object.id === data.graphId; });
    var rows = [['Graph information', data.expression]], cellStyles = {}, section;
    data.rows.filter(function (row) { return !row.empty; }).forEach(function (row) {
      if (row.section !== section) {
        section = row.section;
        cellStyles[rows.length + ':0'] = { fill: 'var(--surface-muted)', align: 'left', section: true, span: 2 };
        rows.push([section, '']);
      }
      var label = graphInformationLabel(row) + (row.description ? '\n' + row.description : '') + (row.approximate ? '\n≈ approximate' : '');
      rows.push([label, row.text]);
    });
    var object = { type: 'table', w: Math.min(620, PAGE_WIDTH - 24), rows, columns: [.34, .66], header: true,
      borders: 'rows', cellStyles };
    object.rowHeights = measureGraphSummary(object);
    if (graphDialog.open) closeGraphDialog();
    var expanded = document.getElementById('graphFocus');
    if (expanded.open) expanded.close();
    commitNoteBox(graphInformation, { noteId: note.id, item: { w: object.w } }, object,
      graph ? objectBounds(graph) : app.selection.rect);
  });
  graphInformation.addEventListener('close', function () { if (!graphInformation.open) graphInformationDraft = null; });

  function insertGraphObject(spec, equation, useCheckpoint, position) {
    var width = 620, height = 342;
    var note = currentNote();
    position = position || placeObject(width, height, equation && objectBounds(equation));
    if (useCheckpoint !== false) checkpoint();
    var graph = { id: makeId(), type: 'graph', x: position.x, y: position.y, w: width, h: height, spec: spec };
    if (equation) graph.sourceEquationId = equation.id;
    note.objects = note.objects.concat([graph]);
    return graph;
  }

  // A newly placed graph draws its curves along the axes, then its markers appear (8.7). Only on insertion, never on redraws.
  var freshGraphs = new Set();
  function drawGraphIn(svg) {
    requestAnimationFrame(function () {
      if (!svg.isConnected) return;
      svg.querySelectorAll('path[stroke]').forEach(function (path) {
        var length = path.getTotalLength?.() || 0;
        if (!length || path.getAttribute('fill') !== 'none' || path.getAttribute('stroke-dasharray')) return;
        path.animate([{ strokeDasharray: length + ' ' + length, strokeDashoffset: length }, { strokeDasharray: length + ' ' + length, strokeDashoffset: 0 }],
          { duration: 520, easing: 'cubic-bezier(.65,0,.35,1)' });
      });
      svg.querySelectorAll('.graph-marker').forEach(function (marker, i) {
        marker.style.transformBox = 'fill-box'; marker.style.transformOrigin = 'center';
        marker.animate([{ opacity: 0, transform: 'scale(.6)' }, { opacity: 1, transform: 'none' }],
          { duration: 200, delay: 380 + i * 30, easing: 'cubic-bezier(.23,1,.32,1)', fill: 'backwards' });
      });
    });
  }

  function showGraphChange(graph) {
    app.selection = { strokeIds: [], objectIds: [], rect: null };
    renderObjects();
    if (graph) selectInsertedObject(graph);
    saveSoon();
  }

  function addOrUpdateGraph() {
    var spec;
    try { spec = prepareGraphDraft().spec; }
    catch (error) { updateGraphPreview(); return; }
    var note = currentNote();
    var selectedGraph;
    if (app.graphEditId) {
      checkpoint();
      note.objects = note.objects.map(function (object) { return object.id === app.graphEditId ? Object.assign({}, object, { spec: spec }) : object; });
      selectedGraph = note.objects.find(function (object) { return object.id === app.graphEditId; });
      showGraphChange(selectedGraph);
      closeGraphDialog();
    } else {
      var anchor = app.selection.rect;
      closeGraphDialog();
      previewPlacement('Graph', 620, 342, anchor, function (position) {
        var graph = insertGraphObject(spec, null, true, position);
        if (boardMotionEnabled()) freshGraphs.add(graph.id);
        showGraphChange(graph);
      });
    }
  }

  // Different simplifiers give different shapes for the same answer; show the shortest (8.7). A rational answer
  // also has its denominator factorised, so (x−1)² is not shown expanded.
  function shortestTex(node, opts, variable) {
    variable = variable || 'x';
    var math = window.math, utils = window.MathpadMath, shown = actionTex(node, opts);
    function size(tex) { return tex.replace(/\\left|\\right|[{}]/g, '').length; }
    function factorDenominator(part) {
      var negative = part.isOperatorNode && part.op === '-' && part.args.length === 1, body = negative ? part.args[0] : part;
      if (!body.isOperatorNode || body.op !== '/') return part;
      var form = utils.polynomialForm(body.args[1], false, true);
      if (!form?.factored) return part;
      var result = new math.OperatorNode('/', 'divide', [body.args[0], form.node]);
      return negative ? new math.OperatorNode('-', 'unaryMinus', [result]) : result;
    }
    // (a/2 + b/4)/3 becomes a/6 + b/12.
    function distribute(part) {
      while (part.isParenthesisNode) part = part.content;
      if (part.isOperatorNode && part.op === '/' && !utils.variables(part.args[1]).length) {
        var top = part.args[0];
        while (top.isParenthesisNode) top = top.content;
        if (top.isOperatorNode && ['+', '-'].includes(top.op) && top.args.length === 2) {
          return new math.OperatorNode(top.op, top.fn, top.args.map(function (term) {
            return distribute(new math.OperatorNode('/', 'divide', [term, part.args[1]]));
          }));
        }
        return utils.simplifyExact(part);
      }
      if (part.isOperatorNode && ['+', '-'].includes(part.op)) return new math.OperatorNode(part.op, part.fn, part.args.map(distribute));
      return part;
    }
    [function () { return math.simplify(node); }, function () { return window.MathpadSolve.trigIdentities(node); }, function () { return distribute(node); },
      function () { return factorDenominator(math.simplify(math.rationalize(node))); },
      function () { return factorDenominator(math.rationalize(node)); }].forEach(function (make) {
      try {
        var candidate = make(), other = actionTex(candidate, opts);
        if (size(other) < size(shown) && !(/\d\.\d/.test(other) && !/\d\.\d/.test(shown)) && Math.abs(utils.evaluateReal(candidate.compile(), variable, 0.7317) - utils.evaluateReal(node.compile(), variable, 0.7317)) < 1e-7) shown = other;
      } catch (error) { /* Keep the current form. */ }
    });
    return shown;
  }

  function mathsActionAnswer(parsed, action, fields) {
    var math = window.math, utils = window.MathpadMath, opts = { handler: formatEquationNode, parenthesis: 'auto' };
    if ((parsed.inequality || parsed.system) && action !== 'solve') throw new Error(parsed.system ? 'Use Solve for simultaneous equations.' : 'Use Solve for an inequality.');
    if (action === 'calculate') return calculateMath(parsed, opts, fields);
    if (action === 'simplify') return simplifyMath(parsed, opts, fields);
    var solver = window.MathpadSolve;
    // Every real root of sides[0] = sides[1] in x: exact where the solver can be sure, numerical otherwise (8.7).
    function rootsOf(sides) {
      var exact = fields.format?.value !== 'decimal' ? solver.exactSolve(sides) : null;
      if (exact?.complete) return { roots: exact.roots, approximate: exact.approximate, message: exact.roots.length ? '' : 'No real solutions' };
      var numeric = utils.realRoots(sides[0], sides[1], 'x', function (fn) {
        return [[-1000, -10], [-10, 10], [10, 1000]].flatMap(function (interval) { return findRoots(fn, interval[0], interval[1]); });
      }, [-1000, 1000]);
      var roots = (numeric.values || []).map(function (value) {
        var match = exact?.roots.find(function (root) { return Math.abs(root.value - value) <= 1e-7 * Math.max(1, Math.abs(value)); });
        if (match) return match;
        var known = fields.format?.value !== 'decimal' && !numeric.approximate && utils.exactNumber(value);
        return { value: value, latex: known?.latex || mathAnswerNumber(value), node: math.parse(String(value)) };
      });
      exact?.roots.forEach(function (root) { if (!roots.some(function (r) { return Math.abs(r.value - root.value) <= 1e-7 * Math.max(1, Math.abs(root.value)); })) roots.push(root); });
      roots.sort(function (a, b) { return a.value - b.value; });
      var approximate = numeric.approximate && !exact?.roots.length;
      return { roots: roots, approximate: approximate, message: roots.length ? '' : numeric.message || 'No real solutions',
        info: approximate ? 'Numerical search from −1000 to 1000. Some roots may be missed.' : '' };
    }
    if (action === 'solve' && parsed.system) {
      return solver.solveSystem(parsed.system, function (equation, name) {
        var renamed = equation.transform(function (part) { return part.isSymbolNode && part.name === name ? new math.SymbolNode('x') : part; });
        return rootsOf([angleInput(renamed, fields), math.parse('0')]);
      });
    }
    if (action === 'solve' && parsed.inequality) {
      var letters = Array.from(new Set(parsed.inequality.flatMap(function (part) { return part.sides.flatMap(utils.variables); })));
      if (letters.length > 1) throw new Error('Use one letter in an inequality, such as x.');
      var letter = letters[0] || 'x';
      var constraints = parsed.inequality.map(function (part) {
        return { op: part.op, sides: part.sides.map(function (side) {
          return angleInput(side.transform(function (node) { return node.isSymbolNode && node.name === letter ? new math.SymbolNode('x') : node; }), fields);
        }) };
      });
      return solver.solveInequality(constraints, new math.SymbolNode(letter).toTex(opts));
    }
    var declaration = declaredFunction(parsed);
    var node = parsed.wrapper?.args[0] || declaration?.body || parsed.node;
    if (action === 'solve') {
      if (parsed.wrapper) throw new Error('Use an equation or expression in x.');
      var left=parsed.sides && unwrappedGraphNode(parsed.sides[0]);
      var sides = !parsed.sides || declaration && (left.isFunctionNode || left.name==='y') ? [node, math.parse('0')] : parsed.sides;
      var unknowns=Array.from(new Set(sides.flatMap(utils.variables)));
      var solveVariable=fields.variable?.value?.trim() ? utils.variableName(fields.variable.value) : (unknowns.includes('x')?'x':unknowns[0]||'x');
      if(fields.variable)fields.variable.placeholder=solveVariable;
      if(!utils.variableName(solveVariable)||['e','i'].includes(solveVariable))throw new Error('Choose a variable such as x, t or theta.');
      if(solveVariable!=='x'){
        var solveTex=new math.SymbolNode(solveVariable).toTex(opts);
        var symbolicSide=sides.findIndex(function(side){var plain=unwrappedGraphNode(side);return plain.isSymbolNode&&plain.name===solveVariable;});
        if(symbolicSide>=0&&!utils.dependsOn(sides[1-symbolicSide],solveVariable)&&utils.variables(sides[1-symbolicSide]).length)
          return {latex:solveTex+'='+actionTex(sides[1-symbolicSide],opts)};
        if(unknowns.includes('x'))throw new Error('Give the other letters a value before solving numerically.');
        var normalised=sides.map(function(side){return side.transform(function(part){return part.isSymbolNode&&part.name===solveVariable?new math.SymbolNode('x'):part;});});
        var rel=new math.OperatorNode('==','equal',normalised);
        var converted=mathsActionAnswer({sides:normalised,node:rel},'solve',Object.assign({},fields,{variable:{value:'x'}}));
        converted.latex=converted.latex.replace(/\bx(?==)/g,function(){return solveTex;});converted.variable=solveTex;return converted;
      }
      var angleSides = sides.map(function (side) { return angleInput(side, fields); });
      // a·sin(bx + c) + d = k and the cos and tan forms give every solution as a family (8.7).
      var general = solver.trigFamilies(angleSides, fields);
      if (general) return general;
      var family = trigSolutions(sides, fields, opts);
      if (family) return family;
      var other = sides.flatMap(utils.variables).filter(function (name) { return name !== 'x'; });
      if (other.length) throw new Error('Use one unknown, x, and give any other letters a value.');
      var found = rootsOf(angleSides);
      if (found.message) return { latex: '\\text{' + found.message + '}', info: found.info };
      var shown = found.roots, info = found.info || (found.approximate ? 'Some roots are decimals.' : '');
      if (shown.length > 10) {
        // A periodic equation has a root every period; list the ones nearest zero instead of hundreds.
        shown = shown.slice().sort(function (a, b) { return Math.abs(a.value) - Math.abs(b.value); }).slice(0, 8)
          .sort(function (a, b) { return a.value - b.value; });
        info = 'Showing the 8 solutions nearest 0 of ' + found.roots.length + ' found between −1000 and 1000.';
      }
      return { latex: shown.map(function (root) { return 'x=' + root.latex; }).join(',\\;'), info: info };

    }
    if (parsed.sides && !declaration) throw new Error('Enter a single expression or a function such as y = sin(x).');
    var symbols = utils.variables(node);
    var inferred = parsed.wrapper?.args[1]?.name || declaration?.variable || (symbols.includes('x') ? 'x' : symbols[0] || 'x');
    var variable = fields.variable.value.trim() ? utils.variableName(fields.variable.value) : inferred;
    fields.variable.placeholder = inferred;
    if (!utils.variableName(variable) || ['e', 'i'].includes(variable)) throw new Error('Use a variable such as x, t or theta.');
    if (action === 'differentiate') {
      // Higher derivatives: differentiate again and again (up to the 10th), simplifying each time so the expressions stay small.
      var stages = [];
      var derivative = node, order = Math.max(1, Math.min(10, Number(fields.order.value) || 1)), done = 0;
      try {
        for (var turn = 0; turn < order; turn += 1) {
          derivative = simplifyMathNode(math.derivative(derivative, variable, { simplify: false }), fields.format?.value === 'decimal' && turn === order - 1);
          done += 1;
          stages.push(actionTex(derivative, opts));
          if (derivative.isConstantNode && Number(derivative.value) === 0) break; // every later derivative is zero too
        }
      } catch (error) { throw new Error(order > 1 && done ? 'The ' + fields.order.selectedOptions[0].text.replace(' derivative', '') + ' derivative could not be worked out; the ' + (done === 1 ? '1st' : done + 'th') + ' was reached.' : 'Differentiation is unavailable for this expression.'); }
      return { latex: fields.format?.value === 'decimal' ? actionTex(derivative, opts) : shortestTex(derivative, opts, variable),
        stages: stages, variable: variable, expression: derivative.toString({ implicit: 'show' }),
        info: order > 1 ? fields.order.selectedOptions[0].text : '' };
    }
    var embeddedBounds = parsed.wrapper?.fn.name === 'integral' && parsed.wrapper.args.length === 4;
    var rawBounds = embeddedBounds ? parsed.wrapper.args.slice(2).map(function (part) { return part.toString(); }) :
      fields.integral.map(function (field) { return field.value.trim(); });
    if (rawBounds.filter(Boolean).length === 1) throw new Error('Enter both bounds, or leave both empty for an antiderivative.');
    var primitive;
    try {
      primitive = utils.primitive(node, variable);
      if (primitive) primitive = simplifyMathNode(primitive, false);
    } catch (error) { /* No antiderivative found; below, that is an error without bounds or a numeric integral with them. */ }
    if (!rawBounds.some(Boolean)) {
      if (!primitive) throw new Error('An antiderivative is unavailable for this expression. Add bounds to try a definite integral.');
      if (fields.format?.value === 'decimal') return { latex: actionTex(simplifyMathNode(primitive, true), opts) + '+C' };
      return { latex: shortestTex(primitive, opts, variable) + '+C' };
    }
    if (symbols.some(function (name) { return name !== variable; })) throw new Error('Give other variables a value before integrating between bounds.');
    var ends = rawBounds.map(mathsActionBound);
    var result = definiteMathIntegral(node, variable, ends, primitive);
    var exact = fields.format?.value === 'decimal' ? null : result.rational ? fractionLatex(result.rational) : result.exact ? actionTex(result.exact, opts) : result.known && utils.exactNumber(result.value)?.latex;
    var expression = '\\int\\nolimits_{' + ends[0].node.toTex(opts) + '}^{' + ends[1].node.toTex(opts) + '} ' +
      actionTex(node, opts) + '\\,\\mathrm{d}' + new math.SymbolNode(variable).toTex(opts);
    return { latex: expression + (exact ? '=' + exact : '\\approx ' + mathAnswerNumber(result.value, 9)),
      info: exact ? '' : 'Numerical integral' };
  }

  // The keypad filled most of the Equation and Graph dialogs, so it starts folded away behind a "Maths keypad" button;
  // the choice is remembered on this device (5.19). The maths actions dialog keeps its own button.
  var KEYPAD_KEY = '_notes-keypad-open';
  function keypadWanted() { try { return localStorage.getItem(KEYPAD_KEY) === '1'; } catch (error) { return false; } }
  var folded = {};
  function foldKeypad(paletteId) {
    var palette = document.getElementById(paletteId);
    if (!palette || folded[paletteId]) return;
    var toggle = document.createElement('button');
    toggle.type = 'button'; toggle.className = 'quiet-button math-keypad-toggle';
    toggle.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#i-keyboard"/></svg><span>Maths keypad</span>';
    toggle.setAttribute('aria-controls', paletteId);
    palette.before(toggle);
    folded[paletteId] = { toggle: toggle, linked: false };
    toggle.addEventListener('click', function () {
      var open = palette.hidden;
      try { localStorage.setItem(KEYPAD_KEY, open ? '1' : '0'); } catch (error) { /* not remembered */ }
      Object.keys(folded).forEach(syncKeypad);
    });
    syncKeypad(paletteId);
  }
  function syncKeypad(paletteId) {
    var item = folded[paletteId], palette = document.getElementById(paletteId), open = keypadWanted() && !item.linked;
    palette.hidden = !open; item.toggle.hidden = item.linked;
    item.toggle.setAttribute('aria-expanded', String(open)); item.toggle.classList.toggle('is-open', open);
  }

  function openMathActions(equation, anchor, initialAction) {
    if (!window.math) { var args = arguments; MathpadEngine.load().then(function () { openMathActions.apply(null, args); }).catch(function () { showToast('Maths tools could not load. Check your connection and try again.'); }); return; }
    studyHeading('Maths actions', true);
    var noteId = currentNote().id;
    var inputCard = document.createElement('div');
    inputCard.className = 'math-action-input';
    studyBody.appendChild(inputCard);
    var source = studyField(inputCard, 'Expression or equation', { rows: 2, max: 1200,
      value: equation?.expression || equation?.latex || '', placeholder: 'e.g. 2x + 3x or x² = 82' });
    source.autocapitalize = 'off';
    // What you typed, set as maths, so a typo shows before you choose an action.
    var inputPreview = document.createElement('div');
    inputPreview.className = 'math-input-preview';
    inputPreview.setAttribute('aria-live', 'polite');
    inputCard.appendChild(inputPreview);
    var keypadToggle = document.createElement('button');
    keypadToggle.type = 'button';
    keypadToggle.className = 'quiet-button math-keypad-toggle';
    keypadToggle.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#i-keyboard"/></svg><span>Maths keypad</span>';
    keypadToggle.setAttribute('aria-expanded', 'false');
    keypadToggle.setAttribute('aria-controls', 'actionPalette');
    var keypad = document.createElement('div');
    keypad.id = 'actionPalette';
    keypad.className = 'math-keypad';
    keypad.hidden = true;
    // The typed preview and the keypad switch share one line, so the actions sit closer to the input (8.8).
    var inputMeta = document.createElement('div');
    inputMeta.className = 'math-input-meta';
    inputMeta.append(inputPreview, keypadToggle);
    inputCard.append(inputMeta, keypad);
    buildMathPalette(keypad.id, source, 'plain', queueResult);
    keypadToggle.addEventListener('click', function () {
      keypad.hidden = !keypad.hidden;
      keypadToggle.setAttribute('aria-expanded', String(!keypad.hidden));
    });

    // Starter examples while the box is empty (5.38); since 8.8 each action offers its own, written as maths reads.
    var MATH_EXAMPLES = {
      calculate: ['3/4 + 5/6', 'sqrt(72)', '2^10 - 1000', 'sin(pi/6)'],
      simplify: ['2x + 3x', '(x^2 - 1)/(x - 1)', 'sin(x)^2 + cos(x)^2'],
      solve: ['x^2 - 5x + 6 = 0', '2x + 3 < 11', 'x + y = 5; x - y = 1'],
      differentiate: ['x^3 sin(x)', 'e^(2x)', 'ln(x^2 + 1)'],
      integrate: ['x^2', 'cos(x)^2', 'x e^x']
    };
    var examples = document.createElement('div');
    examples.className = 'equation-examples math-examples';
    examples.setAttribute('role', 'group');
    examples.setAttribute('aria-label', 'Examples to try');
    var examplesFor = '';
    function showExamples(action) {
      if (examplesFor === action) return;
      examplesFor = action;
      var label = document.createElement('span');
      label.className = 'math-examples-label';
      label.textContent = 'Try';
      examples.replaceChildren(label);
      (MATH_EXAMPLES[action] || MATH_EXAMPLES.calculate).forEach(function (text) {
        var chip = document.createElement('button');
        chip.type = 'button'; chip.className = 'example-chip'; chip.textContent = readableMaths(text);
        chip.setAttribute('aria-label', 'Try ' + text);
        chip.addEventListener('click', function () {
          chosen = action;
          revealNext = true;
          source.value = text;
          source.dispatchEvent(new Event('input', { bubbles: true }));
          compute();
          source.focus({ preventScroll: true });
        });
        examples.appendChild(chip);
      });
      examples.appendChild(examplesDismiss());
    }
    inputMeta.insertBefore(examples, inputPreview);
    document.querySelector('#studyDialog .dialog-mark use')?.setAttribute('href', '#i-maths');

    var choices = document.createElement('div');
    choices.className = 'math-action-choices';
    choices.setAttribute('role', 'group');
    choices.setAttribute('aria-label', 'Maths operation');
    studyBody.appendChild(choices);
    var actionHelp = document.createElement('p');
    actionHelp.className = 'math-action-help';
    actionHelp.setAttribute('aria-live', 'polite');
    studyBody.appendChild(actionHelp);
    var ACTION_HELP = {
      calculate: 'Works out a number, such as 3/4 + 5/6.',
      simplify: 'Tidies an expression, such as 2x + 3x into 5x.',
      solve: 'Finds the values that make an equation true.',
      differentiate: 'Finds the derivative with respect to a variable.',
      integrate: 'Finds an antiderivative, or the area between two bounds.'
    };
    // What the chosen action needs, then the less used options, on one strip (8.8).
    var settings = document.createElement('div');
    settings.className = 'math-action-settings';
    studyBody.appendChild(settings);
    var calculus = studyRow(settings), integration = studyRow(settings);
    var optionsBox = document.createElement('details');
    optionsBox.className = 'math-options';
    var optionsSummary = document.createElement('summary');
    optionsSummary.textContent = 'Options';
    optionsBox.appendChild(optionsSummary);
    settings.appendChild(optionsBox);
    var options = studyRow(optionsBox);
    var fields = {
      variable: studyField(calculus, 'With respect to', { placeholder: 'x', max: 8 }),
      order: studyField(calculus, 'Order', { choices: ['1st derivative', '2nd derivative', '3rd derivative', '4th derivative', '5th derivative', '6th derivative', '7th derivative', '8th derivative', '9th derivative', '10th derivative'].map(function (label, index) { return [label, String(index + 1)]; }), value: '1' }),
      integral: [studyField(integration, 'Lower bound', { placeholder: 'Optional' }), studyField(integration, 'Upper bound', { placeholder: 'Optional' })],
      angle: studyField(options, 'Angle unit', { choices: [['Radians', 'rad'], ['Degrees', 'deg']], value: 'rad' }),
      format: studyField(options, 'Result format', { choices: [['Exact', 'exact'], ['Decimal', 'decimal']], value: 'exact' }),
      samples: studyField(studyBody, 'Sample solutions', { type: 'range', value: 4 })
    };
    var factorise = document.createElement('label');
    factorise.className = 'factorise-option';
    fields.factorise = document.createElement('input');
    fields.factorise.type = 'checkbox';
    factorise.append(fields.factorise, 'Factorise');
    options.appendChild(factorise);
    fields.factorise.addEventListener('change', compute);
    decorateSelect(fields.angle, 'angle-unit');
    decorateSelect(fields.format, 'format');
    fields.samples.min = 1;
    fields.samples.max = 12;
    fields.samples.value = 4;
    var hint = studyFeedback(settings);
    var resultCard = document.createElement('section');
    resultCard.className = 'math-action-card';
    resultCard.setAttribute('aria-label', 'Result');
    var heading = document.createElement('h3');
    heading.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#i-result"/></svg><span>Result</span>';
    var resultAction = document.createElement('span');
    resultAction.className = 'math-result-action';
    heading.appendChild(resultAction);
    var preview = document.createElement('div'), samplePreview = document.createElement('div');
    preview.className = 'math-action-result';
    preview.setAttribute('aria-live', 'polite');
    samplePreview.className = 'math-action-samples';
    resultCard.append(heading, preview, fields.samples.parentElement, samplePreview);
    studyBody.appendChild(resultCard);
    var feedback = studyFeedback(resultCard), chosen = initialAction, result, timer, revealNext = false;
    var copyResult = document.createElement('button');
    copyResult.type = 'button'; copyResult.className = 'quiet-button result-copy';
    copyResult.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#i-copy"/></svg><span>Copy LaTeX</span>';
    // Everything you can do with the answer sits under it: copy, or carry it on into the equation or graph editor (8.8).
    var resultTools = document.createElement('div');
    resultTools.className = 'math-result-tools';
    resultTools.append(copyResult, document.getElementById('mathActionEquation'), document.getElementById('mathActionGraph'));
    document.getElementById('mathLaunchers').hidden = true;
    resultCard.appendChild(resultTools);
    var derivativeSteps = document.createElement('details');
    derivativeSteps.className = 'calculus-steps';
    feedback.before(derivativeSteps);
    var previousCalculation;
    function resultButton(text, run) {
      var button = document.createElement('button');
      button.type = 'button'; button.className = 'quiet-button'; button.textContent = text;
      button.hidden = true; button.onclick = run;
      resultTools.append(button);
      return button;
    }
    var solveDerivative = resultButton('Set derivative to zero', function () {
      if (!result?.expression || result.expression.length + 4 > source.maxLength) return;
      previousCalculation = { expression: source.value, variable: fields.variable.value, order: fields.order.value, angle: fields.angle.value };
      source.value = result.expression + ' = 0';
      fields.variable.value = result.variable;
      fields.angle.value = 'rad';
      chosen = 'solve'; compute();
    });
    var backToFunction = resultButton('Back to derivative', function () {
      if (!previousCalculation) return;
      source.value = previousCalculation.expression;
      fields.variable.value = previousCalculation.variable;
      fields.order.value = previousCalculation.order;
      fields.angle.value = previousCalculation.angle;
      previousCalculation = null;
      chosen = 'differentiate'; compute();
    });
    var plotDerivative = resultButton('Plot derivative', function () {
      if (!result?.expression) return;
      var expression = result.expression;
      studyDialog.close();
      openGraphDialog({ expression: expression });
    });
    function showCalculus() {
      var steps = result?.stages || [];
      derivativeSteps.hidden = steps.length < 2;
      derivativeSteps.replaceChildren();
      if (steps.length > 1) {
        var title = document.createElement('summary');
        title.textContent = 'Successive derivatives';
        derivativeSteps.append(title);
        steps.forEach(function (latex, index) {
          var line = document.createElement('div');
          var name = document.createElement('span');
          name.textContent = fields.order.options[index].text;
          var formula = document.createElement('div');
          line.append(name, formula); derivativeSteps.append(line);
          renderMathPreview(formula, latex, false);
        });
      }
      backToFunction.hidden = !previousCalculation;
      solveDerivative.hidden = !steps.length || result.expression.length + 4 > source.maxLength;
      plotDerivative.hidden = !steps.length || result.variable !== 'x' || result.expression.length > 320;
      if (!plotDerivative.hidden) {
        try { compileGraphExpression(result.expression, true); } catch { plotDerivative.hidden = true; }
      }
    }
    var copyFallback = document.createElement('textarea');
    copyFallback.readOnly = true; copyFallback.hidden = true; copyFallback.setAttribute('aria-label', 'Result LaTeX to copy');
    resultCard.appendChild(copyFallback);
    copyResult.addEventListener('click', async function () {
      if (!result) return;
      var latex = result.latex;
      try {
        await navigator.clipboard.writeText(latex);
        if (result?.latex === latex) { feedback.hidden = false; feedback.textContent = 'Result LaTeX copied.'; }
      } catch (error) {
        if (result?.latex !== latex) return;
        copyFallback.hidden = false; copyFallback.value = latex; copyFallback.focus(); copyFallback.select();
        feedback.hidden = false; feedback.textContent = 'Copy the selected LaTeX using your keyboard or the selection menu.';
      }
    });

    function editorDraft() {
      var value = source.value.trim();
      if (!value) return null;
      try {
        var node = parseMathAction(value).node;
        return { expression: node.toString().replace(/==/g, '='), latex: actionTex(node, { handler: formatEquationNode, parenthesis: 'auto' }) };
      } catch (error) {
        return /\\(?:[a-z]+|[[(])/i.test(value) ? { latex: value } : { expression: value };
      }
    }
    document.getElementById('mathActionEquation').onclick = function () {
      var draft = editorDraft();
      studyDialog.close();
      openEquationDialog(null, draft);
    };
    document.getElementById('mathActionGraph').onclick = function () {
      var draft = editorDraft(), spec;
      if (draft) {
        try { spec = equationGraphOptions(draft); }
        catch (error) { spec = { expression: draft.expression || graphInputFromLatex(draft.latex) }; }
      }
      studyDialog.close();
      openGraphDialog(spec);
    };
    studyButton('Close', function () { studyDialog.close(); });
    var insert = studyButton('Insert result', function () {
      if (!result || noteId !== currentNote().id) return;
      var latex = result.latex;
      studyDialog.close();
      previewPlacement('Result', 365, 65, anchor, function (position) {
        checkpoint();
        var item = insertMathAt(latex, position.x, position.y);
        renderObjects();
        selectInsertedObject(item);
        saveSoon();
      });
    }, true);

    function updateControls(action, parsed) {
      var embedded = parsed?.wrapper?.fn.name === 'integral' && parsed.wrapper.args.length === 4;
      integration.hidden = action !== 'integrate' || embedded;
      fields.angle.parentElement.hidden = !['solve', 'calculate'].includes(action);
      factorise.hidden = action !== 'simplify';
      calculus.hidden = !['integrate', 'differentiate','solve'].includes(action);
      fields.variable.previousElementSibling.textContent=action==='solve'?'Solve for':'With respect to';
      fields.order.parentElement.hidden = action !== 'differentiate';
      hint.textContent = action === 'integrate' && !embedded ? 'Leave both bounds empty to find an antiderivative.' : '';
      hint.hidden = !hint.textContent;
      var suggesting = !chosen && Boolean(source.value.trim());
      actionHelp.textContent = (suggesting ? 'Suggested: ' : '') + (ACTION_HELP[action] || '');
      choices.querySelectorAll('button').forEach(function (button) {
        button.setAttribute('aria-pressed', String(button.dataset.mathAction === action));
        button.classList.toggle('is-suggested', suggesting && button.dataset.mathAction === action);
      });
    }

    function compute() {
      clearTimeout(timer);
      if (!studyDialog.open || !studyBody.contains(source)) return;
      var reveal = revealNext;
      revealNext = false;
      var action = chosen || 'calculate';
      result = null;
      var typed = source.value.trim(), typedLatex = '';
      try { typedLatex = typed && (/\\/.test(typed) ? typed : plainEquationToLatex(typed)); } catch (error) { /* Not readable yet while typing; the preview stays empty. */ }
      examples.hidden = Boolean(typed);
      if (!typed) showExamples(chosen || 'calculate');
      optionsSummary.textContent = 'Options · ' + (fields.angle.value === 'deg' ? 'Degrees' : 'Radians') + ' · ' + (fields.format.value === 'decimal' ? 'Decimal' : 'Exact') + (fields.factorise.checked ? ' · factorised' : '');
      renderMathPreview(inputPreview, typedLatex || '', false, '');
      try {
        if (source.value.trim()) {
          var parsed = parseMathAction(source.value);
          action = chosen || inferMathAction(parsed);
          updateControls(action, parsed);
          result = mathsActionAnswer(parsed, action, fields);
        } else updateControls(action);
        feedback.textContent = result?.info || '';
      } catch (error) {
        feedback.textContent = error.message || 'Check the expression and try again.';
      }
      feedback.hidden = !feedback.textContent;
      renderMathPreview(preview, result?.latex || '', true, typed ? 'No result yet' : 'Type something above, or try an example');
      resultAction.textContent = result ? ((actions.find(function (entry) { return entry[0] === action; }) || [])[1] || '') : '';
      resultCard.classList.toggle('has-result', Boolean(result));
      // A pressed action's answer rises into place; live results while typing change without motion (8.7).
      if (reveal && result?.latex && boardMotionEnabled()) {
        preview.animate([{ opacity: 0, transform: 'translateY(5px)' }, { opacity: 1, transform: 'none' }], { duration: 220, easing: 'cubic-bezier(.23,1,.32,1)' });
      }
      fields.samples.parentElement.hidden = !result?.samples?.length;
      fields.samples.previousElementSibling.textContent = 'Sample solutions · ' + fields.samples.value;
      samplePreview.hidden = !result?.samples?.length;
      if (result?.samples?.length) {
        renderMathPreview(samplePreview, result.samples.map(function (value) { return (result.variable||'x')+'=' + value; }).join(',\\;'), false);
      }
      copyFallback.hidden = true;
      copyResult.disabled = insert.disabled = !result;
      solveDerivative.disabled = plotDerivative.disabled = false;
      showCalculus();
    }

    var actions = [['calculate', 'Calculate', '='], ['simplify', 'Simplify', '≡'], ['solve', 'Solve', 'x'],
      ['differentiate', 'Differentiate', 'd/dx'], ['integrate', 'Integrate', '∫']];
    actions.forEach(function ([action, label, symbol]) {
      var button = document.createElement('button');
      button.type = 'button';
      button.dataset.mathAction = action;
      var icon = document.createElement('span');
      icon.className = 'math-action-symbol';
      icon.setAttribute('aria-hidden', 'true');
      icon.textContent = symbol;
      button.append(icon, label);
      button.addEventListener('click', function () {
        chosen = action;
        updateControls(action);
        revealNext = true;
        compute();
      });
      choices.appendChild(button);
    });
    function queueResult() {
      clearTimeout(timer);
      solveDerivative.disabled = plotDerivative.disabled = true;
      copyResult.disabled = insert.disabled = true;
      copyFallback.hidden = true;
      timer = setTimeout(compute, 140);
    }
    [source, fields.variable, fields.order, ...fields.integral, fields.angle, fields.format, fields.samples].forEach(function (field) {
      field.addEventListener('input', queueResult);
      field.addEventListener('keydown', function (event) {
        if (event.key !== 'Enter' || event.shiftKey || event.isComposing) return;
        event.preventDefault();
        compute();
      });
    });
    updateControls(chosen || 'calculate');
    compute();
    source.focus({ preventScroll: true });
  }

  function linkedPlotsAfterEdit(objects, equation) {
    if (!objects.some(function (item) { return item.sourceEquationId === equation.id; })) return objects;
    var options, problem;
    try { options = equationGraphOptions(equation); }
    catch (error) { problem = 'The source equation could not be plotted. ' + error.message; }
    return objects.map(function (item) {
      if (item.sourceEquationId !== equation.id) return item;
      if (problem) return Object.assign({}, item, { sourceProblem: problem });
      var spec = graphDefaults(Object.assign({}, item.spec, options));
      try { return Object.assign({}, item, { spec: fitGraphRanges(spec, prepareGraph(spec)), sourceProblem: null }); }
      catch (error) { return Object.assign({}, item, { sourceProblem: 'This expression could not be plotted.' }); }
    });
  }

  function plotEquation(equation, settings) {
    var spec;
    try {
      spec = graphDefaults(equationGraphOptions(equation));
      spec = fitGraphRanges(spec, prepareGraph(spec));
    } catch (error) {
      showToast(error.message || 'Check the expression before plotting.');
      return false;
    }
    if (settings === false) showGraphChange(insertGraphObject(spec, equation, false));
    else previewPlacement('Graph', 620, 342, objectBounds(equation), function (position) {
      showGraphChange(insertGraphObject(spec, equation, true, position));
    });
    return true;
  }

  function keepObjectOnPage(object) {
    return ['math', 'graph', 'table'].includes(object.type);
  }

  function confinedPosition(point, width, height, index) {
    var note = currentNote();
    if (displayMode() === 'canvas') return { x: point.x, y: point.y };
    var page = index ?? inkPageAt(point.y, note.pageHeight), top = page * PAGE_HEIGHT, margin = 6;
    return { x: Math.max(margin, Math.min(PAGE_WIDTH - width - margin, point.x)),
      y: Math.max(top + margin, Math.min(top + PAGE_HEIGHT - height - margin, point.y)) };
  }

  function paperPointer(event) {
    var rect = pageSheet.getBoundingClientRect(), scale = pageScale();
    return { x: (event.clientX - rect.left) * scale, y: (event.clientY - rect.top) * scale };
  }

  function translatedBox(box, dx, dy, note, anchor) {
    // A shape's selection bounds include padding. Align its artwork, not that padding.
    var offsetX = anchor ? anchor.x - box.x : 0, offsetY = anchor ? anchor.y - box.y : 0;
    if (displayMode() === 'canvas') {
      return placedPosition({ x: box.x + dx, y: box.y + dy }, box.w, box.h, 0, offsetX, offsetY);
    }
    var start = paperPosition(box.x, box.y);
    var x = start.x + dx, y = start.y + dy;
    if (displayMode() === 'spread') {
      var board = sheetGeometry(), centre = NotesPaperGeometry.paperToInk(board, x + box.w/2, y + box.h/2, false);
      var index = inkPageAt(centre.y, note.pageHeight), origin = NotesPaperGeometry.origin(board, index);
      return placedPosition({ x: x-origin.x, y: index*PAGE_HEIGHT+y-origin.y }, box.w, box.h, index, offsetX, offsetY);
    }
    var book = displayMode() === 'book';
    var stride = book ? PAGE_WIDTH + PAGE_GAP : PAGE_STRIDE;
    // Keep the destination on the page under the centre of the moving box.
    var axis = book ? x + box.w / 2 : y + box.h / 2;
    var page = Math.max(0, Math.min(note.pageHeight / PAGE_HEIGHT - 1, Math.floor((axis + PAGE_GAP / 2) / stride)));
    return placedPosition({ x: book ? x - page * stride : x, y: page * PAGE_HEIGHT + (book ? y : y - page * stride) },
      box.w, box.h, page, offsetX, offsetY);
  }

  var dragScrollFrame = 0, dragScrollPointer, dragScrollAction;
  function startDragScroll(event, move) {
    dragScrollPointer = { clientX: event.clientX, clientY: event.clientY, pointerId: event.pointerId,
      shiftKey: event.shiftKey, preventDefault: function () {}, fromDragScroll: true };
    dragScrollAction = move;
    if (!dragScrollFrame && displayMode() !== 'canvas') dragScrollFrame = requestAnimationFrame(scrollWhileDragging);
  }

  function stopDragScroll() {
    cancelAnimationFrame(dragScrollFrame);
    dragScrollFrame = 0;
    dragScrollPointer = dragScrollAction = null;
  }

  function scrollWhileDragging() {
    dragScrollFrame = 0;
    if (!dragScrollPointer) return;
    var event = dragScrollPointer, rect = canvasScroller.getBoundingClientRect();
    function speed(p, min, max) {
      if (p < min + 36) return Math.max(-21, (p - min - 36) / 2.8);
      if (p > max - 36) return Math.min(21, (p - max + 36) / 2.8);
      return 0;
    }
    var x = canvasScroller.scrollLeft, y = canvasScroller.scrollTop;
    canvasScroller.scrollLeft += speed(event.clientX, rect.left, rect.right);
    canvasScroller.scrollTop += speed(event.clientY, rect.top, rect.bottom);
    if (x === canvasScroller.scrollLeft && y === canvasScroller.scrollTop) return;
    dragScrollAction(event);
    dragScrollFrame = requestAnimationFrame(scrollWhileDragging);
  }

  function graphDragsObject(event, tracing) {
    return app.tool === 'pen' && !tracing ||
      app.tool === 'select' && (event.pointerType === 'pen' || event.pointerType === 'touch' && !tracing);
  }

  function attachDrag(element, object) {
    element.addEventListener('pointerdown', function (event) {
      if (app.readOnly) return;
      var selecting = app.tool === 'select' && app.selectMode === 'object';
      var inkMove = app.tool === 'pen' && ['graph', 'table'].includes(object.type);
      var plot = event.target.closest('.graph-plot');
      if (textEdit?.element === element || !selecting && !inkMove || isPenButtonHeld(event) ||
          event.button !== 0 || app.drag || app.selectionGesture ||
          event.target.closest('button, input, .study-object-content') ||
          plot && !graphDragsObject(event, plot.dataset.tracing === 'true')) return;
      event.preventDefault();
      event.stopPropagation();
      var current = currentNote().objects.find(function (item) { return item.id === object.id; });
      if (!current) return;
      var box = objectBounds(current);
      if (selecting) {
        app.selection = { strokeIds: [], objectIds: [object.id], rect: box };
        renderSelectionOverlay();
      }
      element.setPointerCapture(event.pointerId);
      app.drag = { id: object.id, pointerId: event.pointerId, screenX: event.clientX, screenY: event.clientY,
        start: paperPointer(event), box: box, original: current, moved: false, plot: plot };
    });

    function move(event) {
      var drag = app.drag;
      if (!drag || drag.id !== object.id || drag.pointerId !== event.pointerId) return;
      var note = currentNote();
      if (!drag.moved) {
        if (Math.hypot(event.clientX - drag.screenX, event.clientY - drag.screenY) < 3) return;
        checkpoint();
        drag.moved = true;
        element.classList.add('is-moving');
        if (object.type === 'shape') drag.inkOrder = note.nextInkOrder++;
      }
      event.preventDefault();
      if (!event.fromDragScroll) startDragScroll(event, move);
      var paper = paperPointer(event), dx = paper.x - drag.start.x, dy = paper.y - drag.start.y;
      var position = translatedBox(drag.box, dx, dy, note, drag.original);
      var current = Object.assign({}, drag.original, {
        x: position.x + drag.original.x - drag.box.x, y: position.y + drag.original.y - drag.box.y
      });
      showGridMarker(current);
      if (object.type === 'shape') current.inkOrder = drag.inkOrder;
      note.objects = note.objects.map(function (item) { return item.id === object.id ? current : item; });
      positionObject(element, current);
      trackObjectPosition(current);
      if (object.type === 'shape') queueInkFrame();
      if (app.tool === 'select' && app.selection.objectIds.includes(object.id)) {
        app.selection.rect = objectBounds(current);
        updateSelectionFrame(app.selection.rect);
      }
    }

    function finish(event) {
      var drag = app.drag;
      if (!drag || drag.id !== object.id || drag.pointerId !== event.pointerId) return;
      app.drag = null;
      showGridMarker(null);
      stopDragScroll();
      element.classList.remove('is-moving');
      if (app.tool === 'select' && app.selection.objectIds.includes(object.id)) {
        app.selection.rect = selectionBounds();
        renderSelectionOverlay();
      }
      if (drag.moved) saveSoon();
      else if (event.type === 'pointerup' && object.type === 'text' && app.tool === 'text') openTextEditor(object, null, event);
      else if (event.type === 'pointerup' && drag.plot) drag.plot.dispatchEvent(new CustomEvent('read-point', { detail: event }));
    }

    element.addEventListener('pointermove', move);
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (name) { element.addEventListener(name, finish); });
  }

  function setGrid(value, note) {
    note.grid = value;
    if (note.id === app.currentId) {
      canvasScroller.dataset.grid = value;
      pageSheet.className = 'page-sheet ' + value;
      if (displayMode() === 'canvas') requestCameraUpdate();
      rebuildPageBreaks(note.pageHeight);
    }
    renderDoubleNote();
    saveSoon(note);
  }

  // Kinds: 'tool' and 'hint' (guidance such as "select some handwriting first") follow Tool tips, 'action' follows Action
  // confirmations, and all three stay silent under Disable all prompts. Untagged messages are problems you need to know about (8.8.2).
  function promptMuted(kind) {
    if (kind !== 'tool' && kind !== 'hint' && kind !== 'action') return false;
    return studioPrefs.mutePrompts || (kind === 'action' ? !studioPrefs.actionPrompts : !studioPrefs.toolPrompts);
  }
  function showToast(message, kind) {
    if (promptMuted(kind)) return;
    var toast = document.getElementById('toast');
    toast.textContent = message;
    toast.dataset.kind=kind || 'status';toast.classList.add('visible');
    if (studio) studio.placeNotice();
    clearTimeout(app.toastTimer);
    app.toastTimer = setTimeout(function () { toast.classList.remove('visible'); }, 2300);
  }

  var equationMode = 'plain';
  var equationDrafts = { plain: '', latex: '' };

  function openEquationDialog(object, draft) {
    if (!window.math) { var args = arguments; MathpadEngine.load().then(function () { openEquationDialog.apply(null, args); }).catch(function () { showToast('Maths tools could not load. Check your connection and try again.'); }); return; }
    app.equationEditId = object ? object.id : null;
    document.getElementById('deleteEquation').hidden = !object;
    draft = draft || object;
    equationDrafts = { plain: draft?.expression || '', latex: draft?.latex || '' };
    showEquationFormat(equationDrafts.latex && !equationDrafts.plain ? 'latex' : 'plain');
    document.getElementById('equationTitle').textContent = object ? 'Edit equation' : 'Insert an equation';
    document.getElementById('confirmEquation').textContent = object ? 'Update equation' : 'Insert equation';
    equationDialog.showModal();
    equationInput.focus({ preventScroll: true });
  }

  function closeEquationDialog() { equationDialog.close(); }

  // A few starting points under an empty equation field; they disappear once something is typed (5.34).
  var EQUATION_EXAMPLES = {
    plain: [['Fraction', '(x + 1) / (x - 1)'], ['Power', 'x^2 + 1'], ['Root', 'sqrt(x^2 + y^2)']],
    latex: [['Fraction', '\\frac{x+1}{x-1}'], ['Power', 'x^{2}+1'], ['Root', '\\sqrt{x^{2}+y^{2}}']]
  };
  function renderEquationExamples() {
    var box = document.getElementById('equationExamples');
    box.replaceChildren.apply(box, EQUATION_EXAMPLES[equationMode].map(function (example) {
      var chip = document.createElement('button');
      chip.type = 'button'; chip.className = 'example-chip'; chip.textContent = example[0]; chip.title = example[1];
      chip.addEventListener('click', function () {
        equationInput.value = example[1];
        equationInput.dispatchEvent(new Event('input', { bubbles: true }));
        equationInput.focus({ preventScroll: true });
      });
      return chip;
    }));
    box.appendChild(examplesDismiss());
    box.hidden = Boolean(equationInput.value.trim());
  }
  equationInput.addEventListener('input', function () { document.getElementById('equationExamples').hidden = Boolean(equationInput.value.trim()); });

  function showEquationFormat(format) {
    equationMode = format;
    equationFormat.value = format;
    equationInput.value = equationDrafts[format];
    renderEquationExamples();
    equationInput.placeholder = format === 'latex' ? '\\frac{x^2}{2}' : 'y = (x^2 + 1) / 2';
    buildMathPalette('equationPalette', equationInput, format, queueEquationPreview);
    foldKeypad('equationPalette'); syncKeypad('equationPalette');
    updateEquationPreview();
  }

  function changeEquationFormat() {
    var format = equationFormat.value;
    var input = equationInput.value;
    if (format === 'latex' && input.trim() && (input !== equationDrafts.plain || !equationDrafts.latex)) {
      try { equationDrafts.latex = plainEquationToLatex(input.trim()); } catch (error) { /* Not valid yet while typing; the preview keeps the last good LaTeX. */ }
    }
    equationDrafts[equationMode] = input;
    showEquationFormat(format);
  }

  // Example chips in the maths, graph and equation dialogs can be switched off from the row itself or in Settings → Maths (8.8.1).
  function applyMathExamples() { document.body.dataset.mathExamples = app.mathExamples === false ? 'off' : 'on'; }
  function examplesDismiss() {
    var button = document.createElement('button');
    button.type = 'button'; button.className = 'icon-button examples-dismiss';
    button.setAttribute('aria-label', 'Hide examples'); button.title = 'Hide examples';
    button.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#i-close"/></svg>';
    button.addEventListener('click', function () {
      var dialog = button.closest('dialog'), field = dialog && dialog.querySelector('textarea:not([hidden]), input[type="text"]:not([hidden])');
      app.mathExamples = false;
      applyMathExamples();
      savePreferences();
      showToast('Examples hidden. Turn them back on in Settings → Maths.', 'hint');
      field?.focus({ preventScroll: true });
    });
    return button;
  }

  // Plain maths input as it reads on paper, for example chips: x^2 → x², sqrt(72) → √(72), - → − (8.8).
  function readableMaths(text) {
    var powers = { 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };
    return String(text)
      .replace(/\^(\d+)/g, function (all, digits) { return digits.split('').map(function (d) { return powers[d]; }).join(''); })
      .replace(/sqrt/g, '√').replace(/\bpi\b/g, 'π').replace(/<=/g, '≤').replace(/>=/g, '≥')
      .replace(/\*/g, '·').replace(/ - /g, ' − ').replace(/^-/, '−');
  }

  function renderMathPreview(element, latex, display, empty) {
    if (element.dataset.latex === latex) return;
    element.dataset.latex = latex;
    if (window.MathJax && window.MathJax.typesetClear) window.MathJax.typesetClear([element]);
    element.textContent = latex ? (display ? '\\[' + latex + '\\]' : '\\(' + latex + '\\)') : (empty || '');
    if (latex && window.MathJax && window.MathJax.typesetPromise) window.MathJax.typesetPromise([element]).catch(function () {});
  }

  var previewTimer;
  function queueEquationPreview() {
    clearTimeout(previewTimer);
    previewTimer = setTimeout(updateEquationPreview, 115);
  }

  function updateEquationPreview() {
    clearTimeout(previewTimer);
    var source = equationInput.value.trim();
    var latex = '', message = '';
    if (source) {
      try { latex = equationMode === 'latex' ? integralSideLimits(source) : plainEquationToLatex(source); }
      catch (error) { message = error.message; }
    }
    var feedback = document.getElementById('equationError');
    feedback.textContent = message;
    feedback.hidden = !message;
    equationInput.setAttribute('aria-invalid', String(Boolean(message)));
    document.getElementById('confirmEquation').disabled = !latex;
    renderMathPreview(equationPreview, latex, true, 'Your equation will appear here');
    return latex;
  }

  function insertEquationFromEditor() {
    var latex = updateEquationPreview();
    if (latex) addEquation(latex, equationMode === 'plain' ? equationInput.value.trim() : null);
  }

  var mathKeys = [
    ['Trig', [
      ['sin', 'sin(¦)', '\\sin\\left(¦\\right)'], ['cos', 'cos(¦)', '\\cos\\left(¦\\right)'],
      ['tan', 'tan(¦)', '\\tan\\left(¦\\right)'], ['sec', 'sec(¦)', '\\sec\\left(¦\\right)'],
      ['csc', 'csc(¦)', '\\csc\\left(¦\\right)'], ['cot', 'cot(¦)', '\\cot\\left(¦\\right)'],
      ['sin⁻¹', 'asin(¦)', '\\sin^{-1}\\left(¦\\right)'], ['cos⁻¹', 'acos(¦)', '\\cos^{-1}\\left(¦\\right)'],
      ['tan⁻¹', 'atan(¦)', '\\tan^{-1}\\left(¦\\right)'], ['sinh', 'sinh(¦)', '\\sinh\\left(¦\\right)'],
      ['cosh', 'cosh(¦)', '\\cosh\\left(¦\\right)'], ['tanh', 'tanh(¦)', '\\tanh\\left(¦\\right)']
    ]],
    ['Functions', [
      ['eˣ', 'e^(¦)', 'e^{¦}'], ['ln', 'ln(¦)', '\\ln\\left(¦\\right)'],
      ['log₁₀', 'log10(¦)', '\\log_{10}\\left(¦\\right)'], ['log₂', 'log2(¦)', '\\log_{2}\\left(¦\\right)'],
      ['∛', 'cbrt(¦)', '\\sqrt[3]{¦}'], ['floor', 'floor(¦)', '\\left\\lfloor¦\\right\\rfloor'],
      ['ceil', 'ceil(¦)', '\\left\\lceil¦\\right\\rceil'], ['min', 'min(¦,)', '\\min\\left(¦,\\right)'],
      ['max', 'max(¦,)', '\\max\\left(¦,\\right)'], ['sign', 'sign(¦)', '\\operatorname{sgn}\\left(¦\\right)'],
      ['round', 'round(¦)', '\\operatorname{round}\\left(¦\\right)'], ['n!', 'factorial(¦)', '¦!']
    ]],
    ['Notation', [
      ['a/b', null, '\\frac{¦}{}', '(¦)/()'], ['xₙ', null, 'x_{¦}', 'x_(¦)'],
      ['±', null, '\\pm ', ' ± '], ['≤', null, '\\leq ', ' <= '], ['≥', null, '\\geq ', ' >= '],
      ['θ', null, '\\theta ', 'theta'], ['∞', null, '\\infty ', '∞'],
      ['d/dx', null, '\\frac{d}{dx}', 'derivative(¦, x)'],
      ['f′(x)', null, "f'(¦)", "f'(¦)"], ['f″(x)', null, "f''(¦)", "f''(¦)"],
      ['lim', null, '\\lim_{x\\to ¦}', 'lim(¦, x, 0)'],
      ['∫', null, '\\int ¦\\,\\mathrm{d}x', 'integral(¦, x)'],
      ['∫ₐᵇ', null, '\\int\\nolimits_{0}^{1}¦\\,\\mathrm{d}x', 'integral(¦, x, 0, 1)'],
      ['Σ', null, '\\sum_{n=1}^{k}¦', 'sum(¦, n, 1, k)']
    ]]
  ];

  function buildMathPalette(id, input, format, onInput) {
    var palette = document.getElementById(id);
    var categories = document.createElement('div');
    categories.className = 'keypad-categories';
    var keys = document.createElement('div');
    keys.className = 'keypad-keys';
    var numbers = document.createElement('div');
    numbers.className = 'keypad-numbers';
    var editing = document.createElement('div');
    editing.className = 'keypad-edit';
    palette.replaceChildren(editing, numbers, categories, keys);
    var tabs = [];

    function snippetFor(item) {
      if (format === 'latex') return item[2] || item[1];
      if (format === 'plain') return item[3] || item[1];
      return item[1];
    }

    function key(parent, label, action, description) {
      var button = document.createElement('button');
      button.type = 'button';
      button.textContent = label;
      if (description) { button.setAttribute('aria-label', description); button.title = description; }
      button.addEventListener('pointerdown', function (event) { event.preventDefault(); });
      button.addEventListener('click', function () { if (!input.readOnly) action(); });
      parent.appendChild(button);
      return button;
    }

    function insert(snippet) {
      var start = input.selectionStart ?? input.value.length, end = input.selectionEnd ?? start;
      var caret = snippet.indexOf('¦');
      var selectedText = input.value.slice(start, end);
      var value = snippet.replace('¦', function () { return selectedText; });
      if (input.maxLength > 0 && input.value.length - (end - start) + value.length > input.maxLength) return;
      input.setRangeText(value, start, end, 'end');
      input.focus({ preventScroll: true });
      if (caret >= 0) input.setSelectionRange(start + caret + selectedText.length, start + caret + selectedText.length);
      onInput();
    }

    function setCursor(where) {
      input.focus({ preventScroll: true });
      input.setSelectionRange(where, where);
    }

    key(editing, '←', function () { setCursor(Math.max(0, input.selectionStart - 1)); }, 'Move caret left');
    key(editing, '→', function () { setCursor(Math.min(input.value.length, input.selectionEnd + 1)); }, 'Move caret right');
    key(editing, 'Next', function () {
      var start = input.selectionEnd;
      var next = /[)\]},]\s*(?:\/?\s*[{(](?=[})]))?/.exec(input.value.slice(start));
      setCursor(next ? start + next.index + next[0].length : input.value.length);
    }, 'Move to the next argument or out of brackets');
    key(editing, '⌫', function () {
      var start = input.selectionStart, end = input.selectionEnd;
      input.setRangeText('', start === end ? Math.max(0, start - 1) : start, end, 'end');
      input.focus({ preventScroll: true });
      onInput();
    }, 'Backspace');
    key(editing, 'Clear', function () {
      input.value = '';
      setCursor(0);
      onInput();
    }, 'Clear expression');
    var keyboard = key(editing, 'Keyboard', function () {
      var enabled = input.inputMode === 'none';
      input.inputMode = enabled ? 'text' : 'none';
      input.blur();
      input.focus({ preventScroll: true });
      keyboard.setAttribute('aria-pressed', String(enabled));
    }, 'Show or hide the device keyboard');
    keyboard.setAttribute('aria-pressed', String(input.inputMode !== 'none'));

    var numKeys = [['7','7'], ['8','8'], ['9','9'], ['÷','/','\\div '], ['(','('], ['x','x'],
      ['4','4'], ['5','5'], ['6','6'], ['×','*','\\times '], [')',')'], ['y','y'],
      ['1','1'], ['2','2'], ['3','3'], ['−','-'], ['^','^'], ['=','='],
      ['0','0'], ['.','.'], [',',','], ['+','+'], ['π','π','\\pi '], ['e','e']];
    numKeys.forEach(function (item) {
      var button = key(numbers, item[0], function () { insert(snippetFor(item)); });
      if (!/^[0-9.]$/.test(item[0])) button.classList.add('operator');
    });

    function showGroup(group, selected) {
      tabs.forEach(function (tab) { tab.setAttribute('aria-pressed', String(tab === selected)); });
      keys.replaceChildren();
      group[1].forEach(function (item) {
        var snippet = snippetFor(item);
        if (snippet) key(keys, item[0], function () { insert(snippet); });
      });
    }

    var primary = [['f(x)','f(¦)'], ['a','a'], ['b','b'], ['c','c'],
      ['x²','x^2','x^{2}'], ['□²','^2','^{2}'], ['^□','^(¦)','^{¦}'],
      ['√','sqrt(¦)','\\sqrt{¦}'], ['|□|','abs(¦)','\\left|¦\\right|'],
      ['Fraction','(¦)/()','\\frac{¦}{}'], ['( )','(¦)','\\left(¦\\right)']];
    if (format === 'graph') primary[0] = ['f(x)=','f(x)='];
    else primary.push(['New line', '\n', '\n'], ['Space', ' ']);
    var groups = [['Basics', primary]].concat(mathKeys);
    if (format !== 'graph') {
      groups.push(['Letters', Array.from('abcdefghijklmnopqrstuvwxyzαβγδελμπσφω', function (letter) {
        var greek = { α: 'alpha', β: 'beta', γ: 'gamma', δ: 'delta', ε: 'epsilon', λ: 'lambda', μ: 'mu',
          π: 'pi', σ: 'sigma', φ: 'phi', ω: 'omega' };
        return [letter, letter, greek[letter] ? '\\' + greek[letter] + ' ' : letter];
      })]);
    }
    groups.forEach(function (group) {
      if (!group[1].some(snippetFor)) return;
      var tab = key(categories, group[0], function () { showGroup(group, tab); });
      tabs.push(tab);
    });
    showGroup(groups[0], tabs[0]);
  }

  function createNote(layout) {
    saveCamera();
    if (app.saveTimer) saveNow();
    var isCanvas = layout === 'canvas';
    var note = makeNote(isCanvas ? 'Untitled canvas' : 'Untitled notebook');
    if (isCanvas) note.layout = 'canvas';
    if (app.folderFilter) note.folder = app.folderFilter;
    searchInput.value = '';
    app.notes.unshift(note);
    activateNote(note);
    studio?.enter();
    beginTitleEdit();
    savePreferences();
    saveSoon();
    if (app.drawerOpen) setDrawerOpen(false);
  }

  async function clearPage() {
    var note = currentNote();
    var pageIndex = app.pageIndex;
    var start = pageIndex * PAGE_HEIGHT, end = start + PAGE_HEIGHT;
    function inPage(object) { return object.y >= start && object.y < end; }
    function strokeInPage(stroke) {
      var middleY = stroke.points.reduce(function (sum, point) { return sum + point.y; }, 0) / Math.max(1, stroke.points.length);
      return middleY >= start && middleY < end;
    }
    if (!note.strokes.some(strokeInPage) && !note.objects.some(inPage)) {
      showToast('This page is already clear.', 'hint');
      return;
    }
    if (!await confirmAction('Clear page ' + (pageIndex + 1) + '?', 'Everything on this page is removed. Undo brings it back.', 'Clear page')) return;
    checkpoint();
    note.strokes = note.strokes.filter(function (stroke) { return !strokeInPage(stroke); });
    note.objects = note.objects.filter(function (object) { return !inPage(object); });
    app.selection = { strokeIds: [], objectIds: [], rect: null };
    drawAll();
    renderObjects();
    saveSoon();
  }

  async function deleteNote(note) {
    return deleteNotes([note]);
  }

  async function deleteNotes(notes) {
    var targets = Array.from(new Map((notes || []).filter(function (note) { return note && app.notes.includes(note); })
      .map(function (note) { return [note.id, note]; })).values());
    if (!targets.length) return false;
    var single = targets.length === 1;
    var title = single ? 'Delete “' + noteName(targets[0]) + '”?' : 'Delete ' + targets.length + ' notebooks?';
    var message = single ? 'The notebook and its pages move to Recently deleted, where you can restore them.' :
      'These notebooks and their pages move to Recently deleted, where you can restore them.';
    if (!await confirmAction(title, message, single ? 'Delete notebook' : 'Delete notebooks')) return false;

    var originalNotes = app.notes, originalArchives = archivedNotes, originalCurrent = app.currentId;
    var originalUndo = app.undoStack, originalRedo = app.redoStack;
    var ids = new Set(targets.map(function (note) { return note.id; })), deletedAt = new Date().toISOString();
    archivedNotes = archivedNotes.concat(targets.map(function (note) { return Object.assign({}, note, { deletedAt: deletedAt }); }));
    app.notes = app.notes.filter(function (note) { return !ids.has(note.id); });
    var currentDeleted = ids.has(app.currentId);
    if (currentDeleted) {
      app.currentId = app.notes[0]?.id || '';
      app.undoStack = []; app.redoStack = [];
      renderCurrentNote();
    }
    if (!await saveNow()) {
      app.notes = originalNotes; archivedNotes = originalArchives; app.currentId = originalCurrent;
      app.undoStack = originalUndo; app.redoStack = originalRedo;
      renderCurrentNote(); studio?.refresh();
      return false;
    }
    targets.forEach(function (note) { noteSessions.delete(note.id); MathpadNotebook.forgetView(note.id); });
    if (!doublePane.hidden && (ids.has(doubleNoteId) || currentDeleted && app.notes[0]?.id === doubleNoteId)) closeDoubleNote();
    savePreferences();
    studio?.home({quiet:true});
    showToast(single ? 'Notebook moved to Recently deleted.' : targets.length + ' notebooks moved to Recently deleted.','action');
    return true;
  }

  // Moves page `from` to position `to`. Everything on the page goes with it: ink, inserted
  // objects, the PDF page and its text, the bookmark and the page's paper. Undo puts it back.
  function movePage(from, to) {
    var note = currentNote();
    if (!note || app.readOnly || note.layout === 'canvas') return false;
    var count = Math.max(1, Math.ceil(note.pageHeight / PAGE_HEIGHT));
    from = Math.max(0, Math.min(count - 1, from | 0));
    to = Math.max(0, Math.min(count - 1, to | 0));
    if (from === to) return false;
    finishTextEdit();
    cancelPlacement();
    checkpoint(true);
    clearPdfTextSelection();
    var order = Array.from({ length: count }, function (_, index) { return index; });
    order.splice(to, 0, order.splice(from, 1)[0]);
    var target = [];
    order.forEach(function (old, index) { target[old] = index; });
    function pageAt(y) { return Math.max(0, Math.min(count - 1, Math.floor(y / PAGE_HEIGHT))); }
    function remap(entries) {
      return Object.fromEntries(Object.entries(entries || {}).map(function ([index, value]) {
        index = Number(index);
        return [index < count ? target[index] : index, value];
      }));
    }
    note.strokes = note.strokes.map(function (stroke) {
      var middle = stroke.points.reduce(function (sum, point) { return sum + point.y; }, 0) / Math.max(1, stroke.points.length);
      var page = pageAt(middle), shift = (target[page] - page) * PAGE_HEIGHT;
      return shift ? Object.assign({}, stroke, { points: stroke.points.map(function (point) {
        return Object.assign({}, point, { y: point.y + shift });
      }) }) : stroke;
    });
    note.objects = note.objects.map(function (object) {
      var page = pageAt(object.y), shift = (target[page] - page) * PAGE_HEIGHT;
      return shift ? Object.assign({}, object, { y: object.y + shift }) : object;
    });
    note.pdfPages = remap(note.pdfPages);
    note.pageOptions = remap(note.pageOptions);
    var textLength = note.pdfText.length;
    var text = Array.from({ length: Math.max(count, note.pdfText.length) }, function (_, index) { return note.pdfText[index] || ''; });
    note.pdfText = text.map(function (_, index) { return index < count ? text[order[index]] : text[index]; });
    while (note.pdfText.length > textLength && !note.pdfText[note.pdfText.length - 1]) note.pdfText.pop();
    note.updatedAt = new Date().toISOString();
    app.selection = { strokeIds: [], objectIds: [], rect: null };
    drawAll(); renderObjects();
    jumpToPage(to);
    updatePagePosition(); saveSoon();
    return true;
  }

  async function deleteVisiblePage() {
    var note = currentNote();
    if (!note) return;
    var pageIndex = app.pageIndex;
    var pageCount = Math.max(1, Math.ceil(note.pageHeight / PAGE_HEIGHT));
    var message = pageCount === 1 ? 'Its contents move to Recently deleted and the notebook keeps one blank page.' : 'The page and everything on it move to Recently deleted, where you can restore them.';
    if (!await confirmAction('Delete page ' + (pageIndex + 1) + '?', message, 'Delete page')) return;
    if (note !== currentNote()) return;
    checkpoint(true);
    var archived = { id: makeId(), index: pageIndex, wasOnly: pageCount === 1, date: new Date().toISOString(), pdf: pdfPageKey(note, pageIndex),
      text: note.pdfText[pageIndex], file: note.pdfFileName, options: note.pageOptions?.[pageIndex],
      strokes: [], objects: [] };
    note.deletedPages = (note.deletedPages || []).concat(archived);
    note.pdfPages = shiftPageEntries(note.pdfPages, pageIndex, -1);
    note.pdfText = note.pdfText.slice();
    note.pdfText.splice(pageIndex, 1);
    if (!lastPdfPage(note)) note.pdfFileName = '';
    clearPdfTextSelection();
    var start = pageIndex * PAGE_HEIGHT, end = start + PAGE_HEIGHT;
    note.strokes = note.strokes.reduce(function (result, stroke) {
      var middleY = stroke.points.reduce(function (sum, point) { return sum + point.y; }, 0) / Math.max(1, stroke.points.length);
      if (middleY >= start && middleY < end) { archived.strokes.push(stroke); return result; }
      if (middleY >= end) {
        result.push(Object.assign({}, stroke, { points: stroke.points.map(function (point) { return { x: point.x, y: point.y - PAGE_HEIGHT }; }) }));
      } else result.push(stroke);
      return result;
    }, []);
    note.objects = note.objects.reduce(function (result, object) {
      if (object.y >= start && object.y < end) { archived.objects.push(object); return result; }
      result.push(object.y >= end ? Object.assign({}, object, { y: object.y - PAGE_HEIGHT }) : object);
      return result;
    }, []);
    note.pageHeight = Math.max(PAGE_HEIGHT, note.pageHeight - PAGE_HEIGHT);
    note.pageOptions = shiftPageEntries(note.pageOptions, pageIndex, -1);
    if (note !== currentNote()) { saveNow(); return; }
    app.selection = { strokeIds: [], objectIds: [], rect: null };
    setCanvasHeight(note.pageHeight); drawAll(); renderObjects();
    if (displayMode() === 'book') jumpToPage(Math.min(pageIndex, note.pageHeight / PAGE_HEIGHT - 1));
    else canvasScroller.scrollTop = Math.min(canvasScroller.scrollTop, Math.max(0, pageSheet.clientHeight - canvasScroller.clientHeight));
    updatePagePosition(); saveSoon();
    showToast('Page moved to Recently deleted.','action');
  }

  function insertPdfPages(note, first, keys, pageText, fileName) {
    var count = keys.length, start = first * PAGE_HEIGHT, delta = count * PAGE_HEIGHT;
    var active = note === currentNote();
    if (active) {
      finishTextEdit();
      cancelPlacement();
      if (app.activePointerId !== null) endStroke({ pointerId: app.activePointerId, type: 'pointercancel' });
      checkpoint(true);
      clearPdfTextSelection();
    } else {
      noteSessions.delete(note.id); // Old undo entries refer to the layout before the insertion.
    }
    var beforePage = rectangleOutline({ x: 0, y: 0, w: PAGE_WIDTH, h: start });
    function shiftStroke(stroke) {
      return Object.assign({}, stroke, { points: stroke.points.map(function (point) {
        return { x: point.x, y: point.y + delta };
      }) });
    }
    note.strokes = note.strokes.flatMap(function (stroke) {
      if (stroke.points.every(function (point) { return point.y < start; })) return [stroke];
      if (stroke.points.every(function (point) { return point.y >= start; })) return [shiftStroke(stroke)];
      var parts = clippedStroke(stroke, beforePage);
      return parts.inside.concat(parts.outside.map(shiftStroke));
    });
    note.objects = note.objects.map(function (object) {
      return object.y < start ? object : Object.assign({}, object, { y: object.y + delta });
    });
    note.pageOptions = shiftPageEntries(note.pageOptions, first, count);
    note.pdfPages = shiftPageEntries(note.pdfPages, first, count);
    note.pdfText = Array.from({ length: Math.max(first, note.pdfText.length) }, function (_, index) {
      return note.pdfText[index] || '';
    });
    keys.forEach(function (key, offset) { if (key) note.pdfPages[first + offset] = key; });
    note.pdfText.splice(first, 0, ...pageText);
    note.pdfFileName = fileName;
    note.pageHeight = Math.max(note.pageHeight, start) + delta;
    note.updatedAt = new Date().toISOString();
    if (active) {
      app.selection = { strokeIds: [], objectIds: [], rect: null };
      setCanvasHeight(note.pageHeight);
      renderObjects();
      jumpToPage(first);
      renderNotes();
    }
  }

  async function importPdfFile(file, options) {
    if (!file) return;
    if (!window.pdfjsLib) {
      showToast('PDF tools are still loading. Try again in a moment.', 'hint');
      return;
    }
    var importButton = document.getElementById('importPdf');
    if (importButton.disabled) { showToast('A PDF is already being imported.', 'hint'); return; }
    options = options || {};
    var target = options.into, first = options.at || 0;
    importButton.disabled = true;
    var note = target || makeNote(file.name.replace(/\.pdf$/i, '') || 'Imported PDF');
    var pdf, pageText = [], keys = [], storedText = 0;
    if (!target) {
      note.folder = options.folder || app.folderFilter || note.folder;
      if (note.layout === 'canvas') note.layout = 'vertical';
    }
    try {
      await openAssetStorage();
      pdf = await window.pdfjsLib.getDocument({ data: await file.arrayBuffer(), isEvalSupported: false }).promise;
      for (var pageIndex = 0; pageIndex < pdf.numPages; pageIndex += 1) {
        setStatus('Importing page ' + (pageIndex + 1) + ' of ' + pdf.numPages, true);
        var pdfPage = await pdf.getPage(pageIndex + 1);
        var original = pdfPage.getViewport({ scale: 1 });
        var pdfWidth = NotesPaperGeometry.logicalWidth(note);
        var fit = Math.min(pdfWidth / original.width, PAGE_HEIGHT / original.height);
        var viewport = pdfPage.getViewport({ scale: fit });
        // Rendered at up to 3× the page width so the page stays crisp when you zoom in (it was 1.5–2×, which blurred
        // from about 2× zoom). Long PDFs step down to keep storage and memory reasonable. Word positions stay in page
        // units; only the stored image has more pixels.
        var density = pdf.numPages <= 30 ? 3 : pdf.numPages <= 80 ? 2.5 : 2;
        var raster = document.createElement('canvas');
        raster.width = Math.round(pdfWidth * density);
        raster.height = Math.round(PAGE_HEIGHT * density);
        var rasterContext = raster.getContext('2d', { alpha: false });
        rasterContext.fillStyle = '#fff';
        rasterContext.fillRect(0, 0, raster.width, raster.height);
        var left = (pdfWidth - viewport.width) / 2;
        var top = (PAGE_HEIGHT - viewport.height) / 2;
        var words = undefined, extracted = '';
        try {
          var content = await pdfPage.getTextContent();
          extracted = content.items.map(function (item) { return item.str || ''; }).join(' ');
          words = window.MathpadPdf.words(content, viewport, left, top, rasterContext);
        } catch (error) { /* No text layer (a scan); the page is kept without searchable text. */ }
        var searchable = extracted.slice(0, Math.max(0, Math.min(4000, 300000 - storedText)));
        pageText.push(searchable);
        storedText += searchable.length;
        await pdfPage.render({ canvasContext: rasterContext, viewport: pdfPage.getViewport({ scale: fit * density }),
          transform: [1, 0, 0, 1, left * density, top * density] }).promise;
        var key = note.id + ':' + makeId();
        // Encode off the input path. Keep the existing data URL on disk for backups and older clients.
        var jpeg = await new Promise(function (resolve, reject) {
          raster.toBlob(function (blob) { if (blob) resolve(blob); else reject(new Error('PDF page encoding failed.')); },
            'image/jpeg', density >= 3 ? .86 : .88);
        });
        await savePdfPage(key, { dataUrl: await window.NotesNotebookAssets.blobToDataUrl(jpeg), words: words });
        keys.push(key);
        raster.width = raster.height = 1;
        pdfPage.cleanup();
      }
      if (target) {
        if (!app.notes.includes(target) || target.layout === 'canvas') throw new Error('The destination note is unavailable.');
        insertPdfPages(target, first, keys, pageText, file.name);
      } else {
        note.pdfPages = Object.fromEntries(keys.map(function (key, index) { return [index, key]; }));
        note.pdfFileName = file.name;
        note.pdfText = pageText;
        note.pageHeight = Math.max(MIN_PAGE_HEIGHT, keys.length * PAGE_HEIGHT);
        app.notes.unshift(note);
        if (options.second && !doublePane.hidden) selectSecondNote(note, options.at || 0);
        else if (!options.second) {
          activateNote(note);
          studio?.enter();
          if (app.drawerOpen) setDrawerOpen(false);
        }
      }
      saveNow();
      showToast(target ? 'PDF inserted at page ' + (first + 1) + '.' :
        'Imported ' + keys.length + ' PDF page' + (keys.length === 1 ? '' : 's') + '.','action');
      return note;
    } catch (error) {
      if (keys.length && !keys.some(function (key) { return Object.values(note.pdfPages).includes(key); })) {
        await removeAssets(keys).catch(function () {});
      }
      setStatus('Import failed', true);
      showToast('Could not import that PDF.');
    } finally {
      if (pdf) pdf.destroy().catch(function () {});
      importButton.disabled = false;
      document.getElementById('pdfFileInput').value = '';
    }
  }

  function readNotebookImage(key) {
    var cached = app.imageCache[key];
    return typeof cached === 'string' ? cached : loadImageRaster(key);
  }

  function buildBackup() {
    return notebookTransfer.buildBackup(app.notes, app.folders, readNotebookImage);
  }

  async function backupNotes() {
    try {
      var backup = await buildBackup();
      var data = JSON.stringify(backup);
      var blob = new Blob([data], { type: 'application/json' });
      var url = URL.createObjectURL(blob);
      var link = document.createElement('a');
      link.href = url;
      link.download = '_notes-backup.json';
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      showToast('Notes, pages and images backed up.','action');
    } catch (error) {
      showToast('Could not prepare the backup. Try again.');
    }
  }

  // Restore from a backup (a file, or a copy in Google Drive). Notebooks you already have are never overwritten:
  // a backup notebook is added only when no notebook with the same id exists here.
  async function restoreBackup(backup) {
    if (!backup || backup.app !== 'Mathpad' || !Array.isArray(backup.notes)) throw new Error('This is not a _notes backup.');
    var have = new Set(app.notes.concat(archivedNotes).map(function (item) { return item.id; }));
    var added = 0, kept = 0;
    for (var raw of backup.notes) {
      if (!raw || typeof raw.id !== 'string' || !raw.id || have.has(raw.id)) { kept += 1; continue; }
      var note = normalizeNote(raw);
      delete note.deletedAt;
      await notebookTransfer.restoreAssets(backup, note);
      app.notes.push(note);
      have.add(note.id);
      added += 1;
    }
    (Array.isArray(backup.folders) ? backup.folders : []).forEach(function (folder) {
      if (folder && typeof folder.name === 'string' && folder.name && !app.folders.some(function (item) { return item.name === folder.name; })) {
        app.folders.push({ name: folder.name, colour: Object.hasOwn(NOTE_COLOURS, folder.colour) ? folder.colour : 'iris' });
      }
    });
    app.folders = readFoldersFrom(app.folders);
    if (!await saveNow()) throw new Error('library_unavailable');
    return { added: added, kept: kept };
  }

  function readFoldersFrom(list) {
    var seen = new Map([[DEFAULT_FOLDER, { name: DEFAULT_FOLDER, colour: 'iris' }]]);
    list.forEach(function (folder) { if (folder && folder.name) seen.set(folder.name, folder); });
    app.notes.forEach(function (note) { if (!seen.has(note.folder)) seen.set(note.folder, { name: note.folder, colour: 'iris' }); });
    return Array.from(seen.values());
  }

  async function restoreFromFile(file) {
    if (!file) return;
    try {
      var result = await restoreBackup(JSON.parse(await file.text()));
      showToast(restoreMessage(result), 'action');
    } catch (error) {
      showToast(error.message === 'library_unavailable' ? 'Could not save the restored notebooks on this device. Keep the backup file.' :
        'That file is not a _notes backup, so nothing was changed.');
    }
  }

  function restoreMessage(result) {
    if (!result.added) return 'Everything in the backup is already here, so nothing was added.';
    return 'Restored ' + result.added + (result.added === 1 ? ' notebook' : ' notebooks') + (result.kept ? '. ' + result.kept + ' you already had stayed as they were.' : '.');
  }

  // ---- Syncing between devices (used by drive.js) ----
  function syncAllNotes() { return app.notes.concat(archivedNotes); }
  function syncFind(id) { return syncAllNotes().find(function (item) { return item.id === id; }); }
  function syncPlace(note) {
    // Puts a normalised notebook where it belongs (the Library, or Recently deleted), replacing any with the same id.
    app.notes = app.notes.filter(function (item) { return item.id !== note.id; });
    archivedNotes = archivedNotes.filter(function (item) { return item.id !== note.id; });
    (note.deletedAt ? archivedNotes : app.notes).push(note);
    MathpadNotebook.invalidate(note);
  }
  function syncMergeFolder(folder, noteFolder) {
    var name = folder?.name || noteFolder;
    if (name && !app.folders.some(function (item) { return item.name === name; })) {
      app.folders.push({ name: name, colour: Object.hasOwn(NOTE_COLOURS, folder?.colour) ? folder.colour : 'iris' });
    }
  }
  function syncOpenNoteId() { return document.body.classList.contains('gallery-open') ? '' : app.currentId; }
  var syncApi = {
    snapshot: function () {
      return syncAllNotes().map(function (note) { return { id: note.id, hash: noteFingerprint(note), untouched: untouchedNote(note), deleted: !!note.deletedAt, title: note.title }; });
    },
    flush: flushLibrary,
    fingerprint: noteFingerprint,
    openId: syncOpenNoteId,
    hashOf: function (id) { var note = syncFind(id); return note ? noteFingerprint(note) : null; },
    export: function (id) {
      var note = syncFind(id); if (!note) return null;
      return { note: JSON.parse(JSON.stringify(note)), folder: app.folders.find(function (item) { return item.name === note.folder; }) || null };
    },
    assets: function (note) { return notebookTransfer.driveAssets(note, readNotebookImage); },
    // Replace (or add) a notebook with the version from another device. Its assets are fetched by the caller first.
    apply: function (payload) {
      var note = normalizeNote(payload.note);
      var wasCurrent = note.id === app.currentId;
      syncPlace(note); syncMergeFolder(payload.folder, note.folder);
      if (wasCurrent && note.deletedAt) app.currentId = app.notes[0]?.id || '';
      return noteFingerprint(note);
    },
    // Keep both versions: the other device's notebook becomes a new notebook here, with its own id and storage keys.
    copy: async function (payload, assetText, label, canApply) {
      var note = normalizeNote(await notebookTransfer.copyWithAssets(payload.note, makeId(), label, assetText));
      if (canApply && !canApply()) return null;
      syncPlace(note);
      syncMergeFolder(payload.folder, note.folder);
      return { id: note.id, hash: noteFingerprint(note) };
    },
    trash: function (id) {
      var note = syncFind(id); if (!note || note.deletedAt) return;
      note.deletedAt = new Date().toISOString(); syncPlace(note);
      if (id === app.currentId) app.currentId = app.notes[0]?.id || '';
    },
    purge: function (id) {
      app.notes = app.notes.filter(function (item) { return item.id !== id; });
      archivedNotes = archivedNotes.filter(function (item) { return item.id !== id; });
    },
    commit: function () { app.folders = readFoldersFrom(app.folders); return saveNow('drive'); }
  };

  window.NotesBackup = { build: buildBackup, restore: restoreBackup, toast: showToast, message: restoreMessage, sync: syncApi, confirm: confirmAction };

  function placePanel() {
    if (!app.activePanel) return;
    var panel = app.activePanel.panel, anchor = app.activePanel.anchor.getBoundingClientRect();
    var gutter = 10;
    var x = app.activePanel.start ? anchor.left : anchor.right - panel.offsetWidth;
    if (app.activePanel.center) x = (anchor.left + anchor.right - panel.offsetWidth) / 2;
    if (app.activePanel.side && anchor.right + panel.offsetWidth + 8 < window.innerWidth - gutter) x = anchor.right + 6;
    x = Math.max(gutter, Math.min(x, window.innerWidth - panel.offsetWidth - gutter));
    var toolbar = app.activePanel.anchor.closest('.floating-tools');
    var position = toolbar?.dataset.position;
    if (position === 'left' || position === 'right') {
      // Side toolbar: open beside the bar, level with the tool, and below the header (5.12.1).
      var barRect = toolbar.querySelector('.toolbar')?.getBoundingClientRect() || anchor;
      var headerBottom = document.querySelector('.notebook-mast')?.getBoundingClientRect().bottom || 0;
      var minTop = Math.max(gutter, headerBottom + 8);
      panel.style.maxHeight = Math.max(80, window.innerHeight - minTop - gutter) + 'px';
      var sx = position === 'left' ? barRect.right + 8 : barRect.left - panel.offsetWidth - 8;
      var sy = barRect.top + (barRect.height - panel.offsetHeight) / 2;
      panel.style.left = Math.max(gutter, Math.min(sx, window.innerWidth - panel.offsetWidth - gutter)) + 'px';
      panel.style.top = Math.max(minTop, Math.min(sy, window.innerHeight - panel.offsetHeight - gutter)) + 'px';
      panel.classList.remove('opens-above');
      setPanelOrigin(panel, anchor);
      window.NotesMotion?.surface(panel, [panel.style.left, panel.style.top, panel.offsetWidth, panel.offsetHeight].join('/'));
      return;
    }
    var top = anchor.top, bottom = anchor.bottom;
    var dock = document.getElementById('activeToolDock');
    if (toolbar && !dock.hidden && !app.dockOpposite) {
      var rect = dock.getBoundingClientRect();
      if (rect.right > x && rect.left < x + panel.offsetWidth) {
        top = Math.min(top, rect.top);
        bottom = Math.max(bottom, rect.bottom);
      }
    }
    var below = window.innerHeight - bottom - gutter, above = top - gutter;
    var openAbove = position && ['top','bottom'].includes(position) ? position === 'bottom' : app.activePanel.above || (below < panel.offsetHeight + 8 && above > below);
    panel.style.maxHeight = Math.max(80, (openAbove ? above : below) - 8) + 'px';
    var y = openAbove ? top - panel.offsetHeight - 8 : bottom + 8;
    panel.style.left = x + 'px';
    panel.style.top = Math.max(gutter, Math.min(y, window.innerHeight - panel.offsetHeight - gutter)) + 'px';
    panel.classList.toggle('opens-above', openAbove);
    setPanelOrigin(panel, anchor);
    window.NotesMotion?.surface(panel, [panel.style.left, panel.style.top, panel.offsetWidth, panel.offsetHeight].join('/'));
  }

  // 5.42: a menu grows out of the button that opened it, wherever placement put it.
  function setPanelOrigin(panel, anchor) {
    // From the layout box, not getBoundingClientRect(), which is scaled while the menu is still growing.
    var left = parseFloat(panel.style.left) || 0, top = parseFloat(panel.style.top) || 0;
    var ox = Math.max(0, Math.min(panel.offsetWidth, (anchor.left + anchor.right) / 2 - left));
    var oy = Math.max(0, Math.min(panel.offsetHeight, (anchor.top + anchor.bottom) / 2 - top));
    panel.style.transformOrigin = Math.round(ox) + 'px ' + Math.round(oy) + 'px';
  }

  function closePanel(focusAnchor) {
    if (!app.activePanel) return;
    var item = app.activePanel, noteId = app.noteMenuId;
    app.activePanel = null;
    app.noteMenuId = null;
    item.panel.inert = item.panel.hidden = true;
    window.NotesMotion?.surface(item.panel);
    item.anchor.setAttribute('aria-expanded', 'false');
    var anchor = item.anchor;
    if (app.noteListDirty) {
      renderNotes();
      anchor = notesList.querySelector('[data-note-id="' + noteId + '"] .note-row-menu') || anchor;
    }
    if (focusAnchor && anchor.isConnected) anchor.focus({ preventScroll: true });
  }

  function openPanel(anchor, panel, options) {
    if (app.dockOpen && anchor.closest('#floatingTools .toolbar')) {
      app.dockOpen = false;
      refreshToolDocks();
    }
    app.activePanel = { anchor: anchor, panel: panel, above: options.above, start: options.start,
      center: options.center, side: options.side };
    panel.style.maxHeight = '';
    panel.inert = panel.hidden = false;
    anchor.setAttribute('aria-expanded', 'true');
    placePanel();
    panel.tabIndex = -1;
    panel.focus({ preventScroll: true });
  }

  var libraryPanelFrame = 0;
  document.getElementById('gallery').addEventListener('scroll', function () {
    if (libraryPanelFrame || !app.activePanel?.anchor.closest('#gallery')) return;
    libraryPanelFrame = requestAnimationFrame(function () {
      libraryPanelFrame = 0;
      var anchor = app.activePanel?.anchor;
      if (!anchor?.closest('#gallery')) return;
      var rect = anchor.getBoundingClientRect();
      var header = document.querySelector('.gallery-header').getBoundingClientRect();
      if (rect.bottom <= header.bottom || rect.top >= innerHeight) closePanel();
      else placePanel();
    });
  }, { passive: true });

  function bindPanel(anchorId, panelId, options) {
    var anchor = document.getElementById(anchorId);
    var panel = document.getElementById(panelId);
    anchor.addEventListener('click', function () {
      if (app.activePanel?.anchor === anchor) { closePanel(true); return; }
      closePanel();
      if (options.beforeOpen) options.beforeOpen();
      openPanel(anchor, panel, options);
    });
  }

  document.addEventListener('focusin', function (event) {
    var item = app.activePanel;
    if (item && !item.anchor.contains(event.target) && !item.panel.contains(event.target)) closePanel();
  });

  function refreshSidebar() {
    var compact = drawerLayout.matches;
    var visible = compact ? app.drawerOpen : !app.sidebarCollapsed;
    sidebar.classList.toggle('drawer-open', compact && visible);
    document.body.classList.toggle('sidebar-collapsed', !compact && !visible);
    sidebarVeil.hidden = !compact || !visible;
    sidebar.inert = !visible;
    sidebarToggle.setAttribute('aria-expanded', String(visible));
    sidebarToggle.setAttribute('aria-label', visible ? 'Hide notebook' : 'Show notebook');
  }

  function setDrawerOpen(open, returnFocus) {
    app.drawerOpen = open;
    closePanel();
    refreshSidebar();
    if (returnFocus) sidebarToggle.focus();
  }

  function toggleSidebar() {
    if (drawerLayout.matches) {
      setDrawerOpen(!app.drawerOpen, app.drawerOpen);
      if (app.drawerOpen) document.getElementById('collapseSidebar').focus();
    } else {
      app.sidebarCollapsed = !app.sidebarCollapsed;
      refreshSidebar();
      sidebarToggle.focus();
      savePreferences();
    }
  }

  function menuNote() {
    return app.notes.find(function (note) { return note.id === app.noteMenuId; }) || currentNote();
  }

  function updateNoteMenu() {
    var note = menuNote();
    document.getElementById('noteAccent').style.background = NOTE_COLOURS[currentNote().colour][0];
    document.getElementById('currentNoteMenuLabel').textContent = noteName(note);
    document.getElementById('noteTags').value = note.tags.join(', ');
    document.getElementById('noteFolder').value = note.folder;
    document.getElementById('gridSelect').value = note.grid;
    document.getElementById('noteLayoutRow').hidden = note.layout === 'canvas';
    var inLibrary = document.body.classList.contains('gallery-open');
    var menu = document.getElementById('noteMenu'), details = menu.querySelector('.notebook-details');
    if (!app.activePanel) details.open = false;
    var layoutFields = menu.querySelector(inLibrary ? '.notebook-details .menu-fields' : '.menu-view-fields');
    layoutFields.prepend(document.getElementById('noteLayoutRow'));
    if (!app.activePanel) menu.scrollTop = 0;
    document.getElementById('pageLayout').value = !inLibrary && app.readOnly && app.readLayout || note.layout;
    document.getElementById('openDoubleNote').setAttribute('aria-pressed', String(Boolean(note.doubleView?.enabled)));
    var pin = document.getElementById('pinNote');
    pin.querySelector('span').textContent = note.pinned ? 'Unpin notebook' : 'Pin notebook';
    pin.setAttribute('aria-pressed', String(note.pinned));
  }

  // 5.41: opening or closing "Notebook details" re-places the menu, so it keeps hugging its trigger and
  // stays inside the viewport (scrolling inside itself when the page is short).
  document.querySelector('#noteMenu .notebook-details').addEventListener('toggle', function () {
    if (app.activePanel && app.activePanel.panel.id === 'noteMenu') { app.activePanel.panel.style.maxHeight = ''; placePanel(); }
  });
  // Keep the menu against its trigger throughout a disclosure's height transition.
  var panelSizes = new ResizeObserver(function (entries) {
    if (app.activePanel && entries.some(function (entry) { return entry.target === app.activePanel.panel; })) placePanel();
  });
  document.querySelectorAll('.panel').forEach(function (panel) { panelSizes.observe(panel); });

  var folderBeingRenamed = null;
  function openFolderDialog(folder) {
    closePanel(true);
    folderBeingRenamed = folder;
    var dialog = document.getElementById('folderDialog');
    var input = document.getElementById('folderName');
    document.getElementById('folderDialogTitle').textContent = folder ? 'Rename folder' : 'New folder';
    document.getElementById('saveFolder').textContent = folder ? 'Save name' : 'Create folder';
    input.setCustomValidity('');
    input.value = folder ? folder.name : '';
    dialog.showModal();
    input.focus();
    input.select();
  }

  function saveFolder(event) {
    event.preventDefault();
    var input = document.getElementById('folderName');
    var name = input.value.trim();
    if (!name || app.folders.some(function (folder) {
      return folder !== folderBeingRenamed && folder.name.toLowerCase() === name.toLowerCase();
    })) {
      input.setCustomValidity(name ? 'A folder already has this name.' : 'Enter a folder name.');
      input.reportValidity();
      return;
    }
    if (folderBeingRenamed) {
      var oldName = folderBeingRenamed.name;
      folderBeingRenamed.name = name;
      app.notes.forEach(function (note) { if (note.folder === oldName) note.folder = name; });
    } else app.folders.push({ name: name, colour: 'iris' });
    app.folderFilter = name;
    renderFolderControls();
    saveNow();
    document.getElementById('folderDialog').close();
  }

  // Removes a folder and moves its notebooks to Unsorted. Used by the notebook editor's folder menu and by the Library's folder menu.
  function deleteFolderNamed(name) {
    if (!name || name === DEFAULT_FOLDER) return;
    app.notes.forEach(function (note) { if (note.folder === name) note.folder = DEFAULT_FOLDER; });
    app.folders = app.folders.filter(function (folder) { return folder.name !== name; });
    if (app.folderFilter === name) app.folderFilter = '';
    renderFolderControls();
    saveNow();
  }

  async function deleteFolder() {
    var name = app.folderFilter;
    if (!name || name === DEFAULT_FOLDER) return;
    if (!await confirmAction('Delete “' + name + '”?', 'Notebooks in this folder move to Unsorted.', 'Delete folder')) return;
    deleteFolderNamed(name);
  }

  function confirmAction(title, message, action) {
    var dialog = document.getElementById('confirmDialog');
    document.getElementById('confirmTitle').textContent = title;
    document.getElementById('confirmMessage').textContent = message;
    document.getElementById('confirmAction').textContent = action;
    dialog.returnValue = '';
    dialog.showModal();
    return new Promise(function (resolve) {
      dialog.addEventListener('close', function () { resolve(dialog.returnValue === 'confirm'); }, { once: true });
    });
  }

  // 5.42: the page arrows glide to the next page (about a page away at most) instead of jumping, so you can see
  // which way you went. Further jumps, and reduced motion, stay instant. Any touch, wheel or zoom stops the glide.
  var pageGlideFrame = 0, pageGlideIndex = 0;
  function stopPageGlide() { if (pageGlideFrame) cancelAnimationFrame(pageGlideFrame); pageGlideFrame = 0; }
  function glidePage(axis, target, index) {
    var start = canvasScroller[axis], distance = target - start;
    var page = (axis === 'scrollTop' ? PAGE_STRIDE : PAGE_WIDTH + PAGE_GAP) / pageScale();
    if (!boardMotionEnabled() || !distance || Math.abs(distance) > page * 1.6) return false;
    var begun = performance.now(), duration = 260;
    pageGlideIndex = index;
    function settle() {
      pageGlideFrame = 0;
      if (axis === 'scrollTop') lastScroll = canvasScroller.scrollTop; else lastHorizontalScroll = canvasScroller.scrollLeft;
      updatePagePosition(); drawPdfBackgrounds(); queueInkFrame();
    }
    function frame(now) {
      var t = Math.min(1, Math.max(0, now - begun) / duration), eased = 1 - Math.pow(1 - t, 3);
      canvasScroller[axis] = start + distance * eased;
      if (t < 1) pageGlideFrame = requestAnimationFrame(frame); else settle();
    }
    pageGlideFrame = requestAnimationFrame(frame);
    return true;
  }
  function jumpToPage(index, immediate) {
    commitLiveZoom();
    stopBoardMotion();
    index = Math.max(0, Math.min(currentNote().pageHeight / PAGE_HEIGHT - 1, index));
    if (displayMode() === 'spread') {
      var changed = sheetGeometry().first !== 2*Math.floor(index/2);
      if(changed){
        finishTextEdit();cancelPlacement();app.selection={strokeIds:[],objectIds:[],rect:null};clearPdfTextSelection();
      }
      app.pageIndex = index;
      if(changed){rebuildPageBreaks(currentNote().pageHeight);positionNoteObjects();renderSelectionOverlay();drawAll();}
      canvasScroller.scrollTop=0; canvasScroller.scrollLeft=0;
    } else if (displayMode() === 'book') {
      app.pageIndex = index;
      if (!immediate && glidePage('scrollLeft', index * (PAGE_WIDTH + PAGE_GAP) / pageScale(), index)) return;
      canvasScroller.scrollLeft = index * (PAGE_WIDTH + PAGE_GAP) / pageScale();
      lastHorizontalScroll = canvasScroller.scrollLeft;
    } else {
      if (!immediate && glidePage('scrollTop', pageSheet.offsetTop + index * PAGE_STRIDE / pageScale(), index)) return;
      canvasScroller.scrollTop = pageSheet.offsetTop + index * PAGE_STRIDE / pageScale();
      lastScroll = canvasScroller.scrollTop;
    }
    updatePagePosition();
    drawPdfBackgrounds();
    queueInkFrame();
  }

  function pagePaperFor(note, index) {
    var paper = note.pageOptions?.[index]?.paper;
    return ['grid', 'lined', 'dots', 'blank', 'cornell'].includes(paper) ? paper : note.grid;
  }

  function setPageOption(field, value, index = app.pageIndex) {
    var note = currentNote();
    var options = Object.assign({}, note.pageOptions);
    options[index] = Object.assign({}, options[index], { [field]: value });
    if (!options[index].paper && !options[index].bookmarked && !options[index].title) delete options[index];
    note.pageOptions = options;
    rebuildPageBreaks(note.pageHeight);
    buildPageMenu();
    saveSoon();
  }

  function buildPageMenu() {
    // Page actions belong to the destination even when the menu is opened
    // before an animated page jump has finished.
    if (pageGlideFrame) jumpToPage(pageGlideIndex, true);
    var note = currentNote(), pages = Math.ceil(note.pageHeight / PAGE_HEIGHT);
    var jumps = document.getElementById('pageJumps');
    jumps.replaceChildren();
    var filter = document.getElementById('pageBookmarksOnly');
    var bookmarks = MathpadNotebook.bookmarkedPages(note.pageOptions, pages);
    filter.textContent = 'Bookmarks (' + bookmarks.length + ')';
    var bookmarkedOnly = filter.getAttribute('aria-pressed') === 'true';
    var pageIndexes = bookmarkedOnly ? bookmarks : MathpadNotebook.nearbyPages(app.pageIndex, pages);
    var target = document.getElementById('jumpNumber');
    target.max = String(pages);
    target.value = String(app.pageIndex + 1);
    if (!pageIndexes.length) jumps.textContent = 'No bookmarked pages yet.';
    pageIndexes.forEach(function (index) {
      if (index === null) {
        var gap = document.createElement('span');
        gap.textContent = '…';
        gap.setAttribute('aria-hidden', 'true');
        jumps.appendChild(gap);
        return;
      }
      var button = document.createElement('button');
      var bookmarked = note.pageOptions?.[index]?.bookmarked;
      button.type = 'button';
      button.className = 'page-jump' + (bookmarked ? ' is-bookmarked' : '');
      button.textContent = String(index + 1);
      button.setAttribute('aria-label', 'Page ' + (index + 1) + (bookmarked ? ', bookmarked' : ''));
      button.title = bookmarked ? 'Bookmarked page ' + (index + 1) : 'Page ' + (index + 1);
      if (index === app.pageIndex) button.setAttribute('aria-current', 'page');
      button.addEventListener('click', function () { jumpToPage(index); closePanel(true); });
      jumps.appendChild(button);
    });
    var pageOptions = note.pageOptions?.[app.pageIndex] || {};
    var paper = document.getElementById('pagePaper');
    paper.value = pageOptions.paper || '';
    paper.disabled = Boolean(pdfPageKey(note, app.pageIndex));
    var title = document.getElementById('pageTitle');
    title.disabled = app.readOnly;
    if (document.activeElement !== title) {
      title.value = pageOptions.title || '';
      title.dataset.page = app.pageIndex;
      title.dataset.note = note.id;
    }
    var bookmark = document.getElementById('bookmarkPage');
    bookmark.setAttribute('aria-pressed', String(Boolean(pageOptions.bookmarked)));
    bookmark.querySelector('span').textContent = pageOptions.bookmarked ? 'Remove bookmark' : 'Bookmark this page';
  }

  var pageTitleField = document.getElementById('pageTitle');
  pageTitleField.addEventListener('keydown', function (event) {
    if (event.key === 'Enter' && !event.isComposing) { event.preventDefault(); this.blur(); closePanel(true); }
  });
  pageTitleField.addEventListener('change', function () {
    if (app.readOnly || this.dataset.note !== currentNote()?.id) return;
    var index = Number(this.dataset.page);
    if (index < 0 || index >= currentNote().pageHeight / PAGE_HEIGHT) return;
    setPageOption('title', this.value.trim(), index);
    studio?.rail(true);
  });
  document.getElementById('jumpForm').addEventListener('submit', function (event) {
    event.preventDefault();
    var input = document.getElementById('jumpNumber');
    if (input.reportValidity()) { jumpToPage(input.valueAsNumber - 1); closePanel(true); }
  });
  document.getElementById('pageBookmarksOnly').addEventListener('click', function () {
    this.setAttribute('aria-pressed', String(this.getAttribute('aria-pressed') !== 'true'));
    buildPageMenu();
  });

  function setColor(color) {
    if (app.inkTool === 'highlighter') app.highlightColor = color;
    else app.color = color;
    updateInkColour();
    savePreferences();
  }

  function updateInkColour() {
    var marker = app.inkTool === 'highlighter', activeColor = marker ? app.highlightColor : app.color;
    var menu = document.getElementById('inkMenu');
    menu.dataset.marker = String(marker);
    document.getElementById('inkHeading').textContent = marker ? 'Highlighter' : 'Pen';
    document.querySelectorAll('[data-ink-tool]').forEach(function (button) {
      button.setAttribute('aria-pressed', String(button.dataset.inkTool === (marker ? 'highlighter' : 'pen')));
    });
    var picker = document.getElementById('customColor');
    picker.value = activeColor;
    picker.setAttribute('aria-label', marker ? 'Choose highlighter colour' : 'Choose pen colour');
    refreshInkIndicator();
    document.querySelectorAll('.color-swatch').forEach(function (button) {
      var active = button.dataset.color.toLowerCase() === activeColor;
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', String(active));
    });
    var size = document.getElementById('strokeSize');
    size.min = marker ? 8 : 1;
    size.max = marker ? 60 : 16;
    size.step = marker ? 1 : .5;
    size.value = marker ? app.highlightWidth : app.size;
    document.getElementById('sizeValue').value = size.value;
    document.getElementById('opacityRow').hidden = !marker;
    document.getElementById('penStyleRow').hidden = marker;
    document.getElementById('highlightOpacity').value = app.highlightOpacity;
    document.getElementById('opacityValue').value = app.highlightOpacity + '%';
    var sample = document.getElementById('inkDemoStroke');
    sample.style.height = (marker ? Math.min(36, app.highlightWidth) : strokePaintWidth({ width: app.size, style: app.penStyle })) + 'px';
    var colour = marker ? activeColor : inkForPaper(activeColor, inkPreviewUsesDarkPaper());
    sample.style.setProperty('--sample-colour', colour);
    sample.dataset.pattern = !marker && ['dotted', 'dashed'].includes(app.penStyle) ? app.penStyle : 'solid';
    sample.style.opacity = marker ? app.highlightOpacity / 100 : 1;
  }

  function inkPreviewUsesDarkPaper() {
    var note = currentNote();
    return (app.paperDark ?? app.darkMode) && !app.printing && (!note || note.layout === 'canvas' || !pdfPageKey(note, app.pageIndex));
  }

  function refreshInkIndicator() {
    var darkPaper = inkPreviewUsesDarkPaper();
    var marker = app.tool === 'highlighter' && !studioPrefs.dock.includes('highlight');
    var colour = marker ? app.highlightColor : inkForPaper(app.color, darkPaper);
    var button = document.getElementById('inkMenuToggle');
    var selected = app.tool === 'pen' || marker;
    button.classList.toggle('selected', selected);
    button.setAttribute('aria-pressed', String(selected));
    button.style.setProperty('--current-ink', colour);
    button.title = marker ? 'Highlighter (H) · ink settings' : 'Pen (P) · ink settings';
    document.getElementById('inkToolIcon').setAttribute('href', marker ? '#i-highlight' : '#i-pen');
    document.getElementById('inkToolLabel').textContent = marker ? 'Highlighter' : 'Pen';
    button.setAttribute('aria-label', marker ? 'Highlighter' : 'Pen');
    document.getElementById('inkMenu').style.setProperty('--auto-ink', darkPaper ? '#fff' : '#202b49');
    document.getElementById('inkMenu').classList.toggle('light-paper-preview', !darkPaper);
    studio?.penPreview();
  }

  function updateEraserDock() {
    var precision = app.tool === 'eraser';
    var input = document.getElementById('eraserSize');
    input.min = precision ? 3 : 6;
    input.max = precision ? 52 : 60;
    input.value = precision ? app.precisionEraserWidth : app.strokeEraserWidth;
    document.getElementById('eraserSizeValue').value = input.value;
    document.getElementById('eraserBrushRow').hidden = !precision;
    document.getElementById('eraserBrush').value = app.eraserBrush;
    var sample = document.getElementById('eraserSample');
    sample.style.setProperty('--eraser-preview-size', Math.min(38, Number(input.value)) + 'px');
    sample.classList.toggle('square', precision && app.eraserBrush === 'square');
    document.querySelectorAll('[data-erase-tool]').forEach(function (button) {
      button.setAttribute('aria-pressed', String(button.dataset.eraseTool === (precision ? 'eraser' : 'stroke-eraser')));
    });
  }

  function revertHistory(from, to) {
    if (!from.length) return;
    clearTimeout(app.toastTimer);
    document.getElementById('toast').classList.remove('visible');
    var entry = from.pop(), note = currentNote();
    to.push(snapshot(entry.pageHeight !== undefined));
    note.strokes = entry.strokes;
    note.objects = entry.objects;
    if (entry.pageHeight !== undefined) {
      note.deletedPages = entry.deletedPages || [];
      note.pageOptions = entry.pageOptions;
      if (entry.pdfPages) {
        note.pdfPages = entry.pdfPages;
        note.pdfFileName = entry.pdfFileName;
        note.pdfText = entry.pdfText;
        clearPdfTextSelection();
        drawPdfBackgrounds();
      }
    }
    if (displayMode() !== 'canvas') {
      var height = Math.max(entry.pageHeight || note.pageHeight, requiredPageHeight(note));
      if (height !== note.pageHeight) setCanvasHeight(height);
      else if (entry.pageHeight !== undefined) rebuildPageBreaks(height);
    }
    app.selection = { strokeIds: [], objectIds: [], rect: null };
    drawAll();
    renderObjects();
    updatePagePosition();
    updateHistory();
    saveSoon();
  }

  var studyDialog = document.getElementById('studyDialog');
  var studyBody = document.getElementById('studyBody');
  var studyActions = document.getElementById('studyActions');
  var openNoteId = null;
  var noteSessions = new Map();
  var doublePane = document.getElementById('doubleNotePane');
  var doublePicker = document.getElementById('doubleNotePicker');
  var doubleReader = document.getElementById('doubleNoteReader');
  var doubleSheet = document.getElementById('doubleNoteSheet');
  var doubleInk = document.getElementById('doubleNoteInk');
  var doubleObjects = document.getElementById('doubleNoteObjects');
  var doublePdf = document.getElementById('doubleNotePdf');
  var doubleNoteId = '', doubleIndex = 0, previewPaper, previewRequest = 0;
  var secondPdfTarget = false, pdfInsertTarget = null;
  var reviewCount = null;

  function studyButton(label, action, primary) {
    var button = document.createElement('button');
    button.type = 'button';
    button.className = primary ? 'insert-button' : 'quiet-button';
    button.textContent = label;
    button.addEventListener('click', action);
    studyActions.appendChild(button);
    return button;
  }

  function studyField(parent, label, options) {
    options = options || {};
    var wrapper = document.createElement('label');
    wrapper.className = 'study-field';
    var caption = document.createElement('span');
    caption.textContent = label;
    var field = document.createElement(options.choices ? 'select' : options.rows ? 'textarea' : 'input');
    if (options.choices) {
      options.choices.forEach(function (option) { field.add(new Option(option[0], option[1] || option[0])); });
    } else if (options.rows) field.rows = options.rows;
    else field.type = options.type || 'text';
    if (field.type === 'number') field.step = 'any';
    field.maxLength = options.max || (options.rows ? 16000 : 160);
    field.spellcheck = false;
    field.autocomplete = 'off';
    field.value = options.value ?? '';
    field.placeholder = options.placeholder || '';
    wrapper.append(caption, field);
    parent.appendChild(wrapper);
    return field;
  }

  function studyRow(parent) {
    var row = document.createElement('div');
    row.className = 'study-fields';
    parent.appendChild(row);
    return row;
  }

  function studyFeedback(parent) {
    var feedback = document.createElement('div');
    feedback.className = 'study-feedback';
    feedback.setAttribute('role', 'status');
    parent.appendChild(feedback);
    return feedback;
  }

  function studyHeading(title, maths) {
    document.getElementById('studyTitle').textContent = title;
    // Maths actions borrows the two launchers for its result card; bring them home before the body is cleared (8.8).
    var launchers = document.getElementById('mathLaunchers');
    ['mathActionEquation', 'mathActionGraph'].forEach(function (id) { var button = document.getElementById(id); if (button && button.parentElement !== launchers) launchers.appendChild(button); });
    launchers.hidden = !maths;
    studyDialog.classList.toggle('math-actions-dialog', Boolean(maths));
    studyBody.replaceChildren();
    studyActions.replaceChildren();
    if (!studyDialog.open) studyDialog.showModal();
  }

  function numberFields(inputs) {
    var values = inputs.map(function (input) { return input.valueAsNumber; });
    if (!values.every(Number.isFinite)) throw new Error('Enter a number in each field.');
    return values;
  }

  function insertStudyObject(kind, data, near) {
    var sizes = { values: [420, 288], scatter: [600, 360], moles: [605, 235], vectors: [400, 310], forces: [400, 330] };
    var labels = { values: 'Table', scatter: 'Scatter plot', moles: 'Mole table', vectors: 'Vector diagram', forces: 'Force diagram' };
    var [w, h] = sizes[kind];
    var note = currentNote();
    if (studyDialog.open) studyDialog.close();
    previewPlacement(labels[kind], w, h, near?.type ? objectBounds(near) : near, function (position) {
      checkpoint();
      var item = { id: makeId(), type: 'study', kind: kind, x: position.x, y: position.y, w: w, h: h, data: data };
      note.objects = note.objects.concat([item]);
      renderObjects();
      selectInsertedObject(item);
      bringObjectIntoView(item);
      saveSoon();
    });
  }

  function insertMathAt(latex, x, y, expression) {
    var note = currentNote();
    var object = { id: makeId(), type: 'math', x: x, y: y, latex: latex };
    if (expression) object.expression = expression;
    note.objects = note.objects.concat([object]);
    return object;
  }

  function insertStudyEquation(latex, near) {
    if (studyDialog.open) studyDialog.close();
    previewPlacement('Equation', near ? 280 : 420, 50, near?.type ? objectBounds(near) : near, function (position) {
      checkpoint();
      var item = insertMathAt(latex, position.x, position.y);
      renderObjects();
      selectInsertedObject(item);
      bringObjectIntoView(item);
      saveSoon();
    }, equationGhost(latex, 1));
  }

  function valuesForGraph(object, range, note) {
    note = note || currentNote();
    var linked = note.objects.find(function (item) { return item.id === object.graphId && item.type === 'graph'; });
    var spec = graphDefaults(linked?.spec || object.spec);
    if (linked?.sourceProblem && note.objects.some(function (item) { return item.id === linked.sourceEquationId; })) {
      throw new Error(linked.sourceProblem);
    }
    var model = prepareGraph(spec);
    if (model.relation) throw new Error('A table of values needs a single y value for each x.');
    return window.MathpadStudy.evenlySpaced(range[0], range[1], range[2]).map(function (x) { return [x, model.fn(x)]; });
  }

  function tableElement(headers) {
    var table = document.createElement('table');
    table.className = 'study-table';
    var header = table.createTHead().insertRow();
    headers.forEach(function (label) {
      var cell = document.createElement('th');
      cell.scope = 'col';
      cell.textContent = label;
      header.appendChild(cell);
    });
    return table;
  }

  function showValuesTable(parent, rows) {
    var table = tableElement(['x', 'f(x)']);
    var body = table.createTBody();
    rows.forEach(function (row) {
      var tr = body.insertRow();
      row.forEach(function (value) { tr.insertCell().textContent = Number.isFinite(value) ? formatCoordinate(value) : 'Undefined'; });
    });
    parent.replaceChildren(table);
  }

  function openValuesDialog(graph, existing) {
    studyHeading(existing ? 'Edit values table' : 'Table of values');
    var row = studyRow(studyBody);
    var initial = existing?.data.range || [-3, 3, 1];
    var inputs = ['From x', 'To x', 'Step'].map(function (label, i) {
      return studyField(row, label, { type: 'number', value: initial[i] });
    });
    var output = studyFeedback(studyBody);
    output.classList.add('table-preview');
    var linked = existing?.data || { graphId: graph.id, spec: graph.spec };
    function update() {
      try {
        var range = numberFields(inputs);
        showValuesTable(output, valuesForGraph(linked, range));
        return range;
      } catch (error) { output.textContent = error.message; return null; }
    }
    studyButton(existing ? 'Update table' : 'Insert table', function () {
      var range = update();
      if (!range) return;
      var data = Object.assign({}, linked, { range: range });
      if (!existing) { insertStudyObject('values', data, graph); return; }
      checkpoint();
      currentNote().objects = currentNote().objects.map(function (item) { return item.id === existing.id ? Object.assign({}, item, { data: data }) : item; });
      studyDialog.close();
      renderObjects(); saveSoon();
    }, true);
    inputs.forEach(function (input) { input.addEventListener('input', update); });
    update();
  }

  function compareAlgebra(first, second) {
    var lhs = compileGraphExpression(first), rhs = compileGraphExpression(second);
    var params = { a: 1, b: 0, c: 0 };
    var samples = [0, 1, -1, 2, -2, .5, -.5, 3, -3, 4, -4, 10, -10, Math.PI / 2, Math.PI, Math.E];
    [lhs.node, rhs.node].forEach(function (tree) {
      tree.traverse(function (node) {
        if (node.isConstantNode && typeof node.value === 'number') samples.push(node.value, -node.value);
        if (node.isSymbolNode && ['a', 'b', 'c'].includes(node.name)) throw new Error('Use x as the variable when checking a step.');
        var boundary = node.isOperatorNode && node.op === '/' ? node.args[1] :
          node.isFunctionNode && ['sqrt', 'log'].includes(node.fn.name) ? node.args[0] : null;
        if (!boundary) return;
        var fn = boundary.compile();
        findRoots(function (x) { return evaluateCompiled(fn, x, params); }, -20, 20, 400).forEach(function (x) {
          var nearest = Math.round(x * 1e9) / 1e9;
          samples.push(nearest, nearest - .0001, nearest + .0001);
        });
      });
    });
    for (var i = 0; i < 80; i += 1) samples.push(-16 + .4 * i, -1 + i / 40);
    function value(code, x) {
      try {
        var result = code.evaluate({ x: x, pi: Math.PI, e: Math.E, tau: Math.PI * 2 });
        return typeof result === 'number' && Number.isFinite(result) ? result : NaN;
      } catch (error) { return NaN; }
    }
    var count = 0;
    for (var x of new Set(samples)) {
      var left = value(lhs.code, x), right = value(rhs.code, x);
      var a = Number.isFinite(left), b = Number.isFinite(right);
      var at = 'At x = ' + formatCoordinate(x) + ', ';
      if (a !== b) return at + 'the ' + (a ? 'right' : 'left') + ' expression is undefined and the other is ' + formatCoordinate(a ? left : right) + '. The domains differ.';
      if (!a) continue;
      count += 1;
      if (Math.abs(left - right) > 1e-8 * Math.max(1, Math.abs(left), Math.abs(right))) {
        return at + 'the left side is ' + formatCoordinate(left) + ' and the right side is ' + formatCoordinate(right) + '.';
      }
    }
    return count ? 'The expressions agree at ' + count + ' tested values where both are defined. This is a numerical check, so equivalence is unproven.' :
      'No tested values gave a real number for both expressions.';
  }

  function openAlgebraTool() {
    studyHeading('Check an algebra step');
    var first = studyField(studyBody, 'Before', { placeholder: 'sqrt(x^2)' });
    var second = studyField(studyBody, 'After', { placeholder: 'x' });
    var output = studyFeedback(studyBody);
    function check() {
      try { output.textContent = compareAlgebra(first.value, second.value); }
      catch (error) { output.textContent = error.message || 'Enter two expressions in x.'; }
    }
    studyButton('Check step', check, true);
    [first, second].forEach(function (field) {
      field.addEventListener('keydown', function (event) { if (event.key === 'Enter') check(); });
    });
    first.focus();
  }

  function openDataTool() {
    studyHeading('Plot from data');
    var row = studyRow(studyBody);
    var xLabel = studyField(row, 'Horizontal axis', { placeholder: 'Time (s)', max: 36 });
    var yLabel = studyField(row, 'Vertical axis', { placeholder: 'Distance (m)', max: 36 });
    var data = studyField(studyBody, 'Measurements · one x, y pair per line', { rows: 6, placeholder: '0, 0\n1, 2.1\n2, 3.9\n3, 6' });
    var option = document.createElement('label'), fit = document.createElement('input');
    option.className = 'study-fit-option'; fit.type = 'checkbox'; fit.checked = true;
    option.append(fit, 'Show linear best fit'); studyBody.appendChild(option);
    var chart = studyFeedback(studyBody);
    function update() {
      try {
        var sheet = MathpadStudy.measurementSheet(data.value);
        var result = { pairs: sheet.pairs, xLabel: xLabel.value.trim() || sheet.headers[0] || 'x',
          yLabel: yLabel.value.trim() || sheet.headers[1] || 'y', showFit: fit.checked };
        chart.replaceChildren(makeScatter(result));
        insert.disabled = false;
        return result;
      } catch (error) { chart.textContent = error.message; insert.disabled = true; return null; }
    }
    var insert = studyButton('Insert scatter plot', function () { var result = update(); if (result) insertStudyObject('scatter', result); }, true);
    insert.disabled = true;
    chart.textContent = 'Paste two columns, with optional axis names in the first row.';
    var pending = 0;
    [data, xLabel, yLabel, fit].forEach(function (field) {
      field.addEventListener('input', function () {
        clearTimeout(pending);
        pending = setTimeout(function () { if (chart.isConnected) update(); }, 100);
      });
    });
    data.focus();
  }

  function makeScatter(data) {
    var width = 520, height = 276, left = 76, top = 17, w = 416, h = 208;
    var svg = svgElement('svg', { viewBox: '0 0 ' + width + ' ' + height, role: 'img', 'aria-label': 'Scatter plot of ' + data.yLabel + ' by ' + data.xLabel });
    var xs = data.pairs.map(function (p) { return p[0]; });
    var ys = data.pairs.map(function (p) { return p[1]; });
    function extent(values) {
      var min = Math.min(...values), max = Math.max(...values), padding = (max - min) * .08 || Math.max(1, Math.abs(min) * .1);
      return [min - padding, max + padding];
    }
    var [minX, maxX] = extent(xs), [minY, maxY] = extent(ys);
    function px(x) { return left + (x - minX) * w / (maxX - minX); }
    function py(y) { return top + h - (y - minY) * h / (maxY - minY); }
    function line(x1, y1, x2, y2, colour, extra) {
      svg.appendChild(svgElement('line', Object.assign({ x1: x1, y1: y1, x2: x2, y2: y2, stroke: colour }, extra)));
    }
    for (var i = 0; i <= 4; i += 1) {
      var x = minX + i * (maxX - minX) / 4, y = minY + i * (maxY - minY) / 4;
      line(px(x), top, px(x), top + h, 'var(--plot-grid)');
      line(left, py(y), left + w, py(y), 'var(--plot-grid)');
      svg.append(svgElement('text', { x: px(x), y: top + h + 17, 'text-anchor': 'middle' }, formatMeasurement(x)),
        svgElement('text', { x: left - 7, y: py(y) + 4, 'text-anchor': 'end' }, formatMeasurement(y)));
    }
    line(left, top + h, left + w, top + h, 'var(--plot-axis)');
    line(left, top, left, top + h, 'var(--plot-axis)');
    var fit = data.showFit !== false && window.MathpadStudy.regression(data.pairs);
    if (fit) {
      var start = Math.min(...xs), end = Math.max(...xs);
      if (fit.slope) {
        var edge = [(minY - fit.intercept) / fit.slope, (maxY - fit.intercept) / fit.slope].sort(function (a, b) { return a - b; });
        start = Math.max(start, edge[0]); end = Math.min(end, edge[1]);
      }
      if (start <= end) line(px(start), py(fit.slope * start + fit.intercept), px(end), py(fit.slope * end + fit.intercept),
        'var(--plot-tangent)', { 'stroke-width': 2.2 });
    }
    data.pairs.forEach(function (p) {
      var dot = svgElement('circle', { cx: px(p[0]), cy: py(p[1]), r: 4.2, fill: 'var(--plot-primary)' });
      dot.appendChild(svgElement('title', {}, '(' + p.join(', ') + ')'));
      svg.appendChild(dot);
    });
    svg.append(svgElement('text', { x: left + w / 2, y: height - 9, 'text-anchor': 'middle', class: 'study-axis-title' }, data.xLabel),
      svgElement('text', { transform: 'translate(15 ' + (top + h / 2) + ') rotate(-90)', 'text-anchor': 'middle', class: 'study-axis-title' }, data.yLabel));
    var chart = document.createElement('div');
    chart.className = 'study-chart';
    chart.appendChild(svg);
    var summary = document.createElement('small');
    summary.textContent = data.pairs.length + ' measurements';
    chart.appendChild(summary);
    if (fit) {
      summary.textContent += ' · Best fit  y ≈ ' + formatMeasurement(fit.slope) + 'x ' + (fit.intercept < 0 ? '− ' : '+ ') +
        formatMeasurement(Math.abs(fit.intercept)) + (fit.rSquared === null ? '' : '   ·   R² = ' + formatMeasurement(fit.rSquared));
    } else if (data.showFit !== false) summary.textContent += ' · A linear fit is unavailable for these x values.';
    return chart;
  }

  function formatMeasurement(value) {
    return Number(value.toPrecision(4)).toString().replace(/-/g, '−');
  }

  function openChemistryTool() {
    studyHeading('Chemistry tools');
    var type = studyField(studyBody, 'Tool', { choices: [['Equation balancer', 'balance'], ['Mole calculation table', 'moles']], value: 'balance' });
    var panel = document.createElement('div');
    var result = document.createElement('div');
    panel.className = 'study-body';
    studyBody.append(panel, result);
    var equation = studyField(panel, 'Neutral chemical equation', { placeholder: 'Fe + O2 -> Fe2O3', max: 240 });
    var feedback = studyFeedback(panel);
    var balance = studyButton('Balance', function () { calculate(); });
    var insert = studyButton('Insert balanced equation', function () { var answer = calculate(); if (answer) insertStudyEquation(answer.latex); }, true);
    var insertMoles = studyButton('Insert mole table', function () { insertStudyObject('moles', { rows: Array.from({ length: 3 }, function () { return ['', '', '', '']; }) }); }, true);
    function calculate() {
      try {
        var balanced = window.MathpadStudy.balanceEquation(equation.value);
        feedback.textContent = balanced.text;
        return balanced;
      } catch (error) { feedback.textContent = error.message; return null; }
    }
    function switchTool() {
      var mole = type.value === 'moles';
      panel.hidden = balance.hidden = insert.hidden = mole;
      insertMoles.hidden = result.hidden = !mole;
      result.textContent = mole ? 'Enter two of mass, molar mass and amount to calculate the third.' : '';
    }
    equation.addEventListener('keydown', function (event) { if (event.key === 'Enter') calculate(); });
    type.addEventListener('change', switchTool);
    switchTool();
  }

  function openPhysicsTool() {
    studyHeading('Physics diagrams and graphs');
    var kind = studyField(studyBody, 'Tool', { choices: [['Free-body diagram', 'forces'], ['Vector components', 'vectors'], ['Motion graph', 'motion']], value: 'forces' });
    var panel = studyRow(studyBody);
    var output = studyFeedback(studyBody), fields = {};
    function setup() {
      panel.replaceChildren();
      output.replaceChildren();
      if (kind.value === 'forces') {
        fields = {};
        [['Up', 'Normal'], ['Down', 'Weight'], ['Left', 'Friction'], ['Right', 'Applied force']].forEach(function (pair) {
          fields[pair[0]] = studyField(panel, pair[0] + ' force', { placeholder: pair[1], max: 36 });
        });
        fields.Up.value = 'Normal';
        fields.Down.value = 'Weight';
      } else if (kind.value === 'vectors') {
        fields = { magnitude: studyField(panel, 'Magnitude', { type: 'number', value: 10 }),
          angle: studyField(panel, 'Angle from +x (°)', { type: 'number', value: 35 }),
          units: studyField(panel, 'Units', { placeholder: 'N', max: 12 }) };
      } else {
        fields = { quantity: studyField(panel, 'Quantity', { choices: [['Displacement', 's'], ['Velocity', 'v'], ['Acceleration', 'a']], value: 's' }),
          position: studyField(panel, 'Initial displacement (m)', { type: 'number', value: 0 }),
          speed: studyField(panel, 'Initial velocity (m/s)', { type: 'number', value: 4 }),
          acceleration: studyField(panel, 'Acceleration (m/s²)', { type: 'number', value: 2 }) };
      }
    }
    setup();
    kind.addEventListener('change', setup);
    studyButton('Insert', function () {
      try {
        if (kind.value === 'forces') {
          var labels = Object.fromEntries(Object.entries(fields).map(function (entry) { return [entry[0], entry[1].value.trim()]; }));
          if (!Object.values(labels).some(Boolean)) throw new Error('Name at least one force.');
          insertStudyObject(kind.value, { labels: labels });
        } else if (kind.value === 'vectors') {
          var [magnitude, angle] = numberFields([fields.magnitude, fields.angle]);
          if (magnitude < 0) throw new Error('Magnitude must be zero or positive.');
          insertStudyObject(kind.value, { magnitude: magnitude, angle: angle, units: fields.units.value.trim() });
        } else {
          var [origin, speed, acceleration] = numberFields([fields.position, fields.speed, fields.acceleration]);
          var type = fields.quantity.value;
          var expressions = { s: '(' + origin + ')+(' + speed + ')*x+(' + acceleration / 2 + ')*x^2',
            v: '(' + speed + ')+(' + acceleration + ')*x', a: String(acceleration) };
          var title = { s: 'Displacement (m)', v: 'Velocity (m/s)', a: 'Acceleration (m/s²)' }[type];
          var spec = graphDefaults({ expression: expressions[type], timeAxis: true, displayName: title, turning: false, roots: false });
          spec = fitGraphRanges(spec, prepareGraph(spec));
          var graph = insertGraphObject(spec);
          studyDialog.close();
          showGraphChange(graph);
        }
      } catch (error) { output.textContent = error.message; }
    }, true);
  }

  function makePhysicsDiagram(kind, data) {
    var svg = svgElement('svg', { viewBox: '0 0 360 243', role: 'img', 'aria-label': kind === 'vectors' ? 'Vector with horizontal and vertical components' : 'Free-body diagram' });
    var w = 360, h = 243, cx = w / 2, cy = h / 2;
    function arrow(x1, y1, x2, y2, colour, dashed) {
      var angle = Math.atan2(y2 - y1, x2 - x1), head = 11;
      var points = [[x2 - head * Math.cos(angle - .52), y2 - head * Math.sin(angle - .52)], [x2, y2],
        [x2 - head * Math.cos(angle + .52), y2 - head * Math.sin(angle + .52)]];
      svg.append(svgElement('line', { x1: x1, y1: y1, x2: x2, y2: y2, stroke: colour, 'stroke-width': 2.8, 'stroke-dasharray': dashed ? '5 4' : 'none' }),
        svgElement('polyline', { points: points.map(function (point) { return point.join(','); }).join(' '), fill: 'none', stroke: colour, 'stroke-width': 2.8 }));
    }
    function label(x, y, text, anchor) {
      svg.appendChild(svgElement('text', { x: x, y: y, 'text-anchor': anchor || 'middle' }, text));
    }
    if (kind === 'forces') {
      var directions = { Up: [0, -72], Down: [0, 72], Left: [-83, 0], Right: [83, 0] };
      Object.entries(data.labels).forEach(function (entry) {
        if (!entry[1]) return;
        var [dx, dy] = directions[entry[0]];
        arrow(cx, cy, cx + dx, cy + dy, 'var(--plot-primary)', false);
        label(cx + dx, cy + dy + (entry[0] === 'Down' ? 24 : -13), entry[1]);
      });
      svg.appendChild(svgElement('rect', { x: cx - 12, y: cy - 12, width: 24, height: 24, rx: 4, fill: 'var(--iris-soft)', stroke: 'var(--plot-primary)', 'stroke-width': 2 }));
    } else {
      var angle = data.angle * Math.PI / 180;
      var vx = Math.cos(angle), vy = Math.sin(angle);
      var x = data.magnitude ? cx + vx * 84 : cx, y = data.magnitude ? cy - vy * 84 : cy;
      svg.append(svgElement('line', { x1: 25, y1: cy, x2: 335, y2: cy, stroke: 'var(--plot-axis)' }),
        svgElement('line', { x1: cx, y1: 31, x2: cx, y2: 211, stroke: 'var(--plot-axis)' }));
      if (data.magnitude) {
        if (Math.abs(vx) > .0001) arrow(cx, cy, x, cy, 'var(--plot-tangent)', true);
        if (Math.abs(vy) > .0001) arrow(x, cy, x, y, 'var(--plot-tangent)', true);
        arrow(cx, cy, x, y, 'var(--plot-primary)', false);
      }
      label(180, 20, 'θ = ' + formatMeasurement(data.angle) + '°');
      label(180, 231, 'x = ' + formatMeasurement(vx * data.magnitude) + '   ·   y = ' + formatMeasurement(vy * data.magnitude) + (data.units ? ' ' + data.units : ''));
    }
    return svg;
  }

  function renderMoles(content, object) {
    var table = tableElement(['Substance', 'Mass (g)', 'Molar mass (g/mol)', 'Amount (mol)']);
    var tbody = table.createTBody();
    object.data.rows.forEach(function (row, rowIndex) {
      var tr = tbody.insertRow();
      var inputs = row.map(function (value, index) {
        var cell = tr.insertCell(), input = document.createElement('input');
        input.type = index ? 'number' : 'text';
        if (index) { input.step = 'any'; input.min = '0'; }
        else input.maxLength = 30;
        input.value = value;
        input.setAttribute('aria-label', table.tHead.rows[0].cells[index].textContent + ', row ' + (rowIndex + 1));
        cell.appendChild(input);
        return input;
      });
      inputs.forEach(function (input, editedIndex) {
        input.addEventListener('change', function () {
          if (!input.reportValidity()) return;
          var note = currentNote(), live = note.objects.find(function (item) { return item.id === object.id; });
          if (!live) return;
          var derived = live.data.derived?.slice() || [];
          var calculated = derived[rowIndex];
          var next = inputs.map(function (field) { return field.value; });
          if (editedIndex === calculated && next[calculated]) calculated = null;
          var missing = [1, 2, 3].filter(function (index) { return next[index] === ''; });
          if (missing.length === 1) calculated = missing[0];
          if (calculated) {
            var values = next.slice(1).map(function (value) { return value === '' ? NaN : Number(value); });
            var [mass, molar, amount] = values;
            var result = calculated === 1 ? molar * amount :
              calculated === 2 && amount > 0 ? mass / amount : calculated === 3 && molar > 0 ? mass / molar : NaN;
            next[calculated] = Number.isFinite(result) && result >= 0 ? String(Number(result.toPrecision(7))) : '';
            inputs[calculated].value = next[calculated];
          }
          if (calculated === derived[rowIndex] && next.every(function (value, index) { return value === live.data.rows[rowIndex][index]; })) return;
          checkpoint();
          derived[rowIndex] = calculated || null;
          var data = {
            rows: live.data.rows.map(function (values, index) { return index === rowIndex ? next : values; }),
            derived: derived
          };
          note.objects = note.objects.map(function (item) { return item === live ? Object.assign({}, live, { data: data }) : item; });
          saveSoon();
        });
      });
    });
    content.appendChild(table);
  }

  function renderStudyObject(element, object, note) {
    var header = document.createElement('div'), content = document.createElement('div');
    header.className = 'study-object-heading';
    content.className = 'study-object-content';
    var title = document.createElement('strong');
    title.textContent = { values: 'Values table', scatter: 'Scatter plot', moles: 'Mole calculations', forces: 'Free-body diagram', vectors: 'Vector components' }[object.kind];
    header.appendChild(title);
    if (object.kind === 'values') {
      var edit = document.createElement('button');
      edit.type = 'button'; edit.className = 'graph-text-button'; edit.textContent = 'Edit';
      edit.setAttribute('aria-label', 'Edit values table');
      edit.addEventListener('click', function () { openValuesDialog(null, object); });
      header.appendChild(edit);
      try { showValuesTable(content, valuesForGraph(object.data, object.data.range, note)); }
      catch (error) { content.textContent = 'The linked function could not be evaluated.'; }
    } else if (object.kind === 'scatter') content.appendChild(makeScatter(object.data));
    else if (object.kind === 'moles') renderMoles(content, object);
    else content.appendChild(makePhysicsDiagram(object.kind, object.data));
    element.append(header, content);
  }

  function markReviewSelection() {
    var rect = app.selection.rect;
    if (!rect || !app.selection.strokeIds.length && !app.selection.objectIds.length) {
      showToast('Select a line of working first.', 'hint');
      return;
    }
    var note = currentNote();
    checkpoint();
    note.objects = note.objects.concat([{ id: makeId(), type: 'reveal', x: rect.x - 4, y: rect.y - 4, w: rect.w + 8, h: rect.h + 8 }]);
    saveSoon();
    showToast('Working step saved.','action');
  }

  function renderReviewMasks() {
    var layer = document.getElementById('reviewLayer');
    layer.replaceChildren();
    var next = document.getElementById('nextReviewStep');
    next.hidden = true;
    if (reviewCount === null || !currentNote()) return;
    var steps = currentNote().objects.filter(function (item) { return item.type === 'reveal'; });
    next.hidden = reviewCount >= steps.length;
    if (!next.hidden) next.textContent = 'Reveal ' + (reviewCount + 1) + '/' + steps.length;
    steps.slice(reviewCount).forEach(function (step, index) {
      if(displayMode()==='spread' && Math.floor(step.y/(2*PAGE_HEIGHT))!==Math.floor(app.pageIndex/2))return;
      var cover = document.createElement('div');
      cover.className = 'review-mask';
      var pos = paperPosition(step.x, step.y);
      cover.style.left = (pos.x / PAGE_WIDTH * 100) + 'cqw';
      cover.style.top = (pos.y / PAGE_WIDTH * 100) + 'cqw';
      cover.style.width = (step.w / PAGE_WIDTH * 100) + 'cqw';
      cover.style.height = (step.h / PAGE_WIDTH * 100) + 'cqw';
      cover.textContent = 'Step ' + (index + reviewCount + 1);
      layer.appendChild(cover);
    });
  }

  document.getElementById('nextReviewStep').addEventListener('click', function () {
    if (reviewCount === null) return;
    reviewCount += 1;
    renderReviewMasks();
  });

  function openReviewTool() {
    studyHeading('Reveal working');
    var note = currentNote();
    var steps = note.objects.filter(function (item) { return item.type === 'reveal'; });
    var output = studyFeedback(studyBody);
    output.textContent = steps.length ? steps.length + ' saved ' + (steps.length === 1 ? 'step' : 'steps') : 'Use Select to box a line of working, then add it here as a step.';
    if (app.selection.rect && (app.selection.strokeIds.length || app.selection.objectIds.length)) {
      studyButton('Save selected step', function () { markReviewSelection(); openReviewTool(); });
    }
    if (!steps.length) return;
    var list = document.createElement('div');
    list.className = 'review-steps';
    steps.forEach(function (step, index) {
      var row = document.createElement('div');
      row.className = 'setting-row';
      var name = document.createElement('span'); name.textContent = 'Step ' + (index + 1);
      var remove = document.createElement('button');
      remove.className = 'quiet-button'; remove.type = 'button'; remove.textContent = 'Remove mask';
      remove.addEventListener('click', function () { deleteItems([], [step.id]); openReviewTool(); });
      row.append(name, remove);
      list.appendChild(row);
    });
    studyBody.appendChild(list);
    function setCount(next) { reviewCount = next; renderReviewMasks(); studyDialog.close(); }
    if (reviewCount !== null) {
      studyButton('Show all working', function () { setCount(null); });
      if (reviewCount < steps.length) studyButton('Reveal next step', function () { setCount(reviewCount + 1); }, true);
    }
    studyButton('Hide all steps', function () { setCount(0); }, reviewCount === null);
  }

  function openShapeLabel(object) {
    studyHeading('Shape label');
    var input = studyField(studyBody, 'Label', { value: object.label || '', placeholder: 'e.g. 5 cm', max: 36 });
    studyButton('Save label', function () {
      checkpoint();
      var note = currentNote();
      note.objects = note.objects.map(function (item) {
        return item.id === object.id ? Object.assign({}, item, { label: input.value.trim() }) : item;
      });
      drawAll(); renderObjects(); saveSoon(); studyDialog.close();
    }, true);
    input.focus();
  }



  function restorePageView(view, openAt) {
    if (displayMode() !== 'canvas') {
      if (openAt !== undefined || app.rememberPage && view && (displayMode() === 'spread' || view.mode && view.mode !== displayMode())) {
        jumpToPage(openAt ?? view.index);
      } else if (app.rememberPage && view) {
        app.pageIndex = Math.min(view.index, Math.ceil(currentNote().pageHeight / PAGE_HEIGHT) - 1);
        canvasScroller.scrollTop = view.y / pageScale();
        canvasScroller.scrollLeft = view.x / pageScale();
        rememberViewportScroll();
        updatePagePosition();
        drawPdfBackgrounds();
        queueInkFrame();
      }
    }
  }

  function rememberNoteView(note) {
    if (!note || note === emptyDesk) return;
    commitLiveZoom();
    stopBoardMotion();
    if (scrollFrame) updatePagePosition(true);
    saveCamera();
    var scale = pageScale();
    noteSessions.delete(note.id);
    noteSessions.set(note.id, {
      index: app.pageIndex, mode: displayMode(), zoom: app.pageZoom,
      x: canvasScroller.scrollLeft * scale, y: canvasScroller.scrollTop * scale,
      undo: app.undoStack, redo: app.redoStack
    });
    if (app.rememberPage) MathpadNotebook.writeView(note.id, noteSessions.get(note.id));
    if (noteSessions.size > 4) noteSessions.delete(noteSessions.keys().next().value);
  }

  function activateNote(note, openAt, skipRemember) {
    if (!note || !app.notes.includes(note) || app.currentId === note.id) return;
    finishTextEdit();
    var previous = currentNote();
    if (!skipRemember) rememberNoteView(previous);
    if (app.saveTimer) saveNow();
    if (!doublePane.hidden && doubleNoteId === note.id) {
      openAt = doubleIndex;
      doubleNoteId = previous.id;
      doubleIndex = app.pageIndex;
      var workspace = doublePane.parentElement;
      workspace.dataset.split = workspace.dataset.split === 'left' ? 'right' : 'left';
      note.doubleView = { enabled: true, noteId: previous.id, index: doubleIndex, side: workspace.dataset.split };
    }
    var view = noteSessions.get(note.id) || MathpadNotebook.readView(note.id);
    app.currentId = note.id;
    studio?.rememberActiveNotebook(note.id);
    app.undoStack = view?.undo || [];
    app.redoStack = view?.redo || [];
    renderCurrentNote();
    restorePageView(view, openAt);
    savePreferences();
  }

  function selectSecondNote(note, at, keepPicker) {
    if (!note || note.id === app.currentId || !app.notes.includes(note)) return;
    var wasClosed = doublePane.hidden;
    doublePane.hidden = false;
    if (wasClosed) {
      doublePane.parentElement.dataset.split = 'left';
      document.getElementById('openDoubleNote').setAttribute('aria-pressed', 'true');
    }
    doubleNoteId = note.id;
    doubleIndex = at ?? noteSessions.get(note.id)?.index ?? 0;
    saveDoubleView();
    renderDoubleNote(keepPicker);
  }

  function saveDoubleView() {
    currentNote().doubleView = { enabled: !doublePane.hidden, noteId: doubleNoteId, index: doubleIndex, side: doublePane.parentElement.dataset.split || 'left' };
    saveSoon();
  }

  function restoreDoubleNote(note) {
    var view = note.doubleView;
    closeDoubleNote();
    if (!view?.enabled) return;
    doubleNoteId = view.noteId || '';
    doubleIndex = view.index || 0;
    doublePane.hidden = false;
    doublePane.parentElement.dataset.split = view.side === 'right' ? 'right' : 'left';
    document.getElementById('openDoubleNote').setAttribute('aria-pressed', 'true');
    renderDoubleNote();
  }

  function toggleDoubleNote() {
    if (!doublePane.hidden) { closeDoubleNote(); saveDoubleView(); return; }
    var note = app.notes.find(function (item) { return item.id === doubleNoteId && item.id !== app.currentId; });
    // With no earlier choice for this notebook, open the most recently edited other notebook.
    if (!note) note = app.notes.filter(function (item) { return item.id !== app.currentId; })
      .sort(function (a, b) { return new Date(b.updatedAt) - new Date(a.updatedAt); })[0];
    if (note) selectSecondNote(note);
    else {
      doublePane.hidden = false;
      doublePane.parentElement.dataset.split = 'left';
      document.getElementById('openDoubleNote').setAttribute('aria-pressed', 'true');
      renderDoubleNote();
    }
    saveDoubleView();
    doublePicker.focus({ preventScroll: true });
  }

  function closeDoubleNote() {
    doublePane.hidden = true;
    delete doublePane.parentElement.dataset.split;
    document.getElementById('openDoubleNote').setAttribute('aria-pressed', 'false');
    previewRequest += 1;
    previewPaper = null;
    if (window.MathJax?.typesetClear) window.MathJax.typesetClear([doubleObjects]);
    doubleObjects.replaceChildren();
    doubleInk.width = doubleInk.height = 1;
    doublePdf.removeAttribute('src');
  }

  function updateDoublePicker(note) {
    var previous = doublePicker.value;
    doublePicker.replaceChildren(new Option('Choose a notebook…', ''));
    app.notes.forEach(function (item) {
      if (item.id !== app.currentId) doublePicker.add(new Option(noteName(item) + (lastPdfPage(item) ? ' · PDF' : ''), item.id));
    });
    var saved = Object.entries(currentNote().references || {});
    if (saved.length) {
      var legacy = document.createElement('optgroup');
      legacy.label = 'Earlier split-view PDFs';
      saved.forEach(function ([kind, reference]) {
        legacy.appendChild(new Option('Import ' + (reference.name || kind), 'legacy:' + kind));
      });
      doublePicker.appendChild(legacy);
    }
    doublePicker.value = note?.id || (previous.startsWith('legacy:') ? previous : '');
    if (!doublePicker.value) doublePicker.selectedIndex = 0;
  }

  function paintDoubleInk() {
    if (!previewPaper || doublePane.hidden) return;
    var density = Math.min(2, window.devicePixelRatio || 1);
    var width = Math.max(1, Math.round(doubleSheet.clientWidth * density));
    var height = Math.max(1, Math.round(doubleSheet.clientHeight * density));
    if (doubleInk.width !== width) doubleInk.width = width;
    if (doubleInk.height !== height) doubleInk.height = height;
    var { view, items, hasPdf, infinite } = previewPaper;
    drawInkRegion(doubleInk, view, items, null, (app.paperDark ?? app.darkMode) && !hasPdf, !infinite);
    doubleObjects.querySelectorAll('.graph-plot').forEach(updateGraphLabels);
  }

  function renderDoubleNote(keepPicker) {
    if (!doublePane || doublePane.hidden) return;
    var note = app.notes.find(function (item) { return item.id === doubleNoteId && item.id !== app.currentId; });
    if (!keepPicker) updateDoublePicker(note);
    document.getElementById('editSecondNote').disabled = !note;
    document.getElementById('doubleNoteEmpty').hidden = Boolean(note);
    document.getElementById('doubleNotePages').hidden = !note || note.layout === 'canvas';
    doubleSheet.hidden = !note;
    if (!note) {
      previewPaper = null;
      previewRequest += 1;
      return;
    }

    var infinite = note.layout === 'canvas';
    var count = Math.ceil(note.pageHeight / PAGE_HEIGHT);
    doubleIndex = Math.max(0, Math.min(doubleIndex, count - 1));
    document.getElementById('secondPosition').textContent = 'Page ' + (doubleIndex + 1) + ' of ' + count;
    document.getElementById('secondPrevious').disabled = doubleIndex === 0;
    document.getElementById('secondNext').disabled = doubleIndex >= count - 1;
    var index = doubleIndex;
    var camera = note.camera || { x: 0, y: 0, zoom: 1 };
    var zoom = boundedNumber(camera.zoom, .1, 8, 1);
    var secondWidth = NotesPaperGeometry.logicalWidth(note);
    doubleSheet.style.aspectRatio = secondWidth + ' / ' + PAGE_HEIGHT;
    var view = infinite ? { x: camera.x, y: camera.y, w: secondWidth / zoom, h: PAGE_HEIGHT / zoom } :
      { x: 0, y: index * PAGE_HEIGHT, w: secondWidth, h: PAGE_HEIGHT };
    var hasPdf = !infinite && pdfPageKey(note, index);
    var pageKey = pdfPageKey(note, index) || note.id + ':paper:' + index;
    var changedPage = previewPaper?.pageKey !== pageKey;
    var paper = infinite ? note.grid : pagePaperFor(note, index);
    doubleSheet.className = 'double-note-sheet ' + paper + (hasPdf ? ' is-pdf' : '');
    var cell = window.MathpadPaperGrid.cellSize(paper);
    if (['grid', 'dots', 'lined'].includes(paper) && !hasPdf) {
      doubleSheet.style.backgroundSize = cell / view.w * 100 + '% ' + cell / view.h * 100 + '%';
      doubleSheet.style.backgroundPosition = infinite
        ? (-view.x % cell) / (view.w - cell) * 100 + '% ' + (-view.y % cell) / (view.h - cell) * 100 + '%'
        : '0 0';
    } else {
      doubleSheet.style.backgroundSize = '';
      doubleSheet.style.backgroundPosition = '';
    }
    doubleSheet.setAttribute('aria-label', noteName(note) + (infinite ? ' canvas' : ', page ' + (index + 1)));
    if (window.MathJax?.typesetClear) window.MathJax.typesetClear([doubleObjects]);
    doubleObjects.replaceChildren();
    note.objects.forEach(function (object) {
      if (object.type === 'shape' || object.type === 'reveal') return;
      var box = { x: object.x, y: object.y, w: object.w || 560, h: object.h || 75 };
      if (boxesIntersect(box, view)) doubleObjects.appendChild(makeNoteObject(note, object, view));
    });
    if (window.MathJax?.typesetPromise) window.MathJax.typesetPromise([doubleObjects]).catch(function () {});
    var items = note.strokes.concat(note.objects.filter(function (object) { return object.type === 'shape'; }));
    items.sort(function (a, b) { return a.inkOrder - b.inkOrder; });
    previewPaper = { view: view, items: items, hasPdf: hasPdf, infinite: infinite, pageKey: pageKey };
    paintDoubleInk();
    if (changedPage) doubleReader.scrollTop = 0;
    var request = ++previewRequest;
    if (!hasPdf || changedPage) {
      doublePdf.hidden = true;
      doublePdf.removeAttribute('src');
    }
    if (hasPdf) loadPdfRaster(pageKey).then(function (dataUrl) {
      if (request !== previewRequest || !dataUrl) return;
      doublePdf.src = dataUrl;
      doublePdf.hidden = false;
    }).catch(function () {});
  }

  async function importLegacyReference(kind) {
    var note = currentNote(), entry = note.references?.[kind];
    if (!entry || doublePane.hidden) return;
    var existing = app.notes.find(function (item) { return item.id === entry.noteId; });
    if (existing) { selectSecondNote(existing, (entry.page || 1) - 1); return; }
    doublePicker.disabled = true;
    try {
      var blob = await loadImageRaster(referenceStorageKey(note, kind));
      if (!(blob instanceof Blob)) throw new Error('Missing saved PDF');
      var pdf = new File([blob], entry.name || 'Reference.pdf', { type: 'application/pdf' });
      var imported = await importPdfFile(pdf, { second: true, folder: note.folder, at: (entry.page || 1) - 1 });
      if (imported) { entry.noteId = imported.id; saveNow(); }
    } catch (error) {
      showToast('The PDF for the second notebook could not be opened.');
    } finally {
      doublePicker.disabled = false;
      renderDoubleNote();
    }
  }

  new ResizeObserver(paintDoubleInk).observe(doubleSheet);
  document.getElementById('openDoubleNote').addEventListener('click', function () {
    var note = menuNote();
    closePanel();
    if (note !== currentNote()) activateNote(note);
    if(document.body.classList.contains('gallery-open')) studio.enter();
    toggleDoubleNote();
  });
  document.getElementById('closeDoubleNote').addEventListener('click', function () {
    closeDoubleNote();
    saveDoubleView();
    document.getElementById('currentNoteOptions').focus({ preventScroll: true });
  });
  doublePicker.addEventListener('change', function () {
    var value = doublePicker.value;
    if (value.startsWith('legacy:')) importLegacyReference(value.slice(7));
    else if (value) selectSecondNote(app.notes.find(function (item) { return item.id === value; }), undefined, true);
  });
  document.getElementById('editSecondNote').addEventListener('click', function () {
    activateNote(app.notes.find(function (item) { return item.id === doubleNoteId; }));
    canvasScroller.focus({ preventScroll: true });
  });
  document.getElementById('createSecondNote').addEventListener('click', function () {
    var note = makeNote('Untitled notebook');
    note.folder = currentNote().folder;
    app.notes.unshift(note);
    selectSecondNote(note, 0);
    saveNow();
    activateNote(note);
    beginTitleEdit();
  });
  document.getElementById('importSecondPdf').addEventListener('click', function () {
    secondPdfTarget = true;
    pdfInsertTarget = null;
    document.getElementById('pdfFileInput').click();
  });
  document.getElementById('secondPrevious').addEventListener('click', function () { doubleIndex -= 1; renderDoubleNote(); saveDoubleView(); });
  document.getElementById('secondNext').addEventListener('click', function () { doubleIndex += 1; renderDoubleNote(); saveDoubleView(); });

  bindPanel('openStudy', 'studyMenu', { above: true });
  document.getElementById('studyReview').addEventListener('click', function () { closePanel(true); openReviewTool(); });
  var studyTools = { algebra: openAlgebraTool, physics: openPhysicsTool, chemistry: openChemistryTool, data: openDataTool };
  document.querySelectorAll('[data-study]').forEach(function (button) {
    button.addEventListener('click', function () { closePanel(true); studyTools[button.dataset.study](); });
  });

  var convertDialog = document.getElementById('convertDialog');
  var convertResult = document.getElementById('convertResult');
  var convertMode = 'math';
  var convertStatus = document.getElementById('convertStatus');
  var convertCanvas = document.getElementById('convertInkPreview');
  var convertPdfSource = document.getElementById('convertPdfSource');
  var convertCandidate = document.getElementById('convertCandidate');
  var retryInk = document.getElementById('retryInk');
  var inkDraft;

  function conversionStrokes() {
    var objects = new Set(app.selection.objectIds);
    var note = currentNote();
    var lines = note.objects.filter(function (item) {
      return objects.has(item.id) && item.shape === 'line' && item.fromInk && !item.cuts?.length;
    }).map(function (item) {
      return { id: item.id, mode: 'pen', inkOrder: item.inkOrder, width: item.lineWidth, points: shapePaths(item)[0] };
    });
    return selectedStrokes(note).filter(function (stroke) { return stroke.mode === 'pen'; }).concat(lines);
  }

  // Corrective strokes (5.39). Handwriting that has been scribbled out or struck through is not part of what the person means, but the
  // reader used to see it as ink and tried to read it. A scribble is a dense zigzag that covers earlier strokes; a strike is a long, nearly
  // level line drawn through the middle of earlier strokes. Both, and what they cover, are left out of the reading and removed with it.
  function splitCorrections(strokes) {
    var pens = strokes.filter(function (stroke) { return stroke.points && stroke.points.length > 1; });
    var boxes = new Map(pens.map(function (stroke) { return [stroke, strokeBounds(stroke)]; }));
    var ignored = new Set();
    function overlapShare(inner, outer) {
      var w = Math.min(inner.x + inner.w, outer.x + outer.w) - Math.max(inner.x, outer.x);
      var h = Math.min(inner.y + inner.h, outer.y + outer.h) - Math.max(inner.y, outer.y);
      return w <= 0 || h <= 0 ? 0 : (w * h) / Math.max(1, inner.w * inner.h);
    }
    function reversals(points) {
      var count = 0, lastSign = 0, lastX = points[0].x;
      for (var i = 1; i < points.length; i += 1) {
        var dx = points[i].x - lastX;
        if (Math.abs(dx) < 1.5) continue;
        var sign = dx > 0 ? 1 : -1;
        if (lastSign && sign !== lastSign) count += 1;
        lastSign = sign; lastX = points[i].x;
      }
      return count;
    }
    pens.slice().sort(function (a, b) { return b.inkOrder - a.inkOrder; }).forEach(function (stroke) {
      if (ignored.has(stroke)) return;
      var box = boxes.get(stroke), earlier = pens.filter(function (other) { return other !== stroke && !ignored.has(other) && other.inkOrder < stroke.inkOrder; });
      if (!earlier.length || box.w < 8) return;
      var length = 0;
      for (var i = 1; i < stroke.points.length; i += 1) length += Math.hypot(stroke.points[i].x - stroke.points[i - 1].x, stroke.points[i].y - stroke.points[i - 1].y);
      var diagonal = Math.max(1, Math.hypot(box.w, box.h));
      var covered;
      if (length / diagonal >= 3.2 && reversals(stroke.points) >= 4 && box.h > 4) {
        // A scribble: dense back-and-forth that sits on top of earlier strokes.
        covered = earlier.filter(function (other) { return overlapShare(boxes.get(other), box) >= .6; });
      } else if (box.h <= box.w * .22 && length / diagonal < 1.6) {
        // A strike: a long level line through the middle of earlier strokes.
        var mid = box.y + box.h / 2;
        covered = earlier.filter(function (other) {
          var o = boxes.get(other);
          if (o.h < 6 || o.w < 3) return false;
          var across = Math.min(o.x + o.w, box.x + box.w) - Math.max(o.x, box.x);
          var inside = mid > o.y + o.h * .28 && mid < o.y + o.h * .72;
          return inside && across >= o.w * .8 && box.w >= o.w * 1.15;
        });
        // A line through only one narrow mark beside other marks is a minus or a bar, not a strike.
        var span = covered.length ? Math.max.apply(null, covered.map(function (c) { return boxes.get(c).x + boxes.get(c).w; })) - Math.min.apply(null, covered.map(function (c) { return boxes.get(c).x; })) : 0;
        if (covered.length < 2 && !(covered.length === 1 && boxes.get(covered[0]).w >= 10 && box.w >= span * 1.2 && box.w <= span * 2.4 && earlier.length > covered.length)) covered = [];
        if (covered.length === 1 && earlier.length === 1) covered = [];
      }
      if (covered && covered.length) { ignored.add(stroke); covered.forEach(function (other) { ignored.add(other); }); }
    });
    var kept = strokes.filter(function (stroke) { return !ignored.has(stroke); });
    return kept.length ? { kept: kept, ignored: strokes.filter(function (stroke) { return ignored.has(stroke); }) } : { kept: strokes, ignored: [] };
  }

  // The maths reader works best on thin, even lines at a fixed size. The selection is drawn again straight from the strokes at the size
  // the reader will see, with every line the same width whatever pen the writing was done with (5.39).
  function rasteriseMath(strokes, box, alternate) {
    var width = Math.max(18, box.w), height = Math.max(18, box.h);
    var target = width < height * 1.6 ? (alternate ? 146 : 116) : (alternate ? 152 : 126);
    var finalScale = Math.min(target / height, (1024 - 12) / width);
    var scale = Math.min(4, Math.max(finalScale, 1));
    var pad = 12, lineWidth = Math.max(1.4 / scale, (alternate ? 4.2 : 3.2) / finalScale);
    var canvas = document.createElement('canvas');
    canvas.width = Math.ceil(width * scale) + pad * 2; canvas.height = Math.ceil(height * scale) + pad * 2;
    var context = canvas.getContext('2d', { willReadFrequently: true });
    context.fillStyle = '#fff'; context.fillRect(0, 0, canvas.width, canvas.height);
    context.save();
    context.translate(pad - box.x * scale, pad - box.y * scale);
    context.scale(scale, scale);
    context.lineCap = context.lineJoin = 'round';
    context.strokeStyle = '#000';
    var erasers = currentNote().strokes.filter(function (stroke) { return stroke.mode === 'erase' && boxesIntersect(strokeBounds(stroke), box); });
    strokes.concat(erasers).sort(function (a, b) { return a.inkOrder - b.inkOrder; }).forEach(function (stroke) {
      var erase = stroke.mode === 'erase';
      context.globalCompositeOperation = erase ? 'destination-out' : 'source-over';
      context.lineWidth = erase ? strokePaintWidth(stroke) : lineWidth;
      paintInkPath(context, stroke.points, stroke.smooth);
    });
    context.restore();
    context.globalCompositeOperation = 'destination-over';
    context.fillStyle = '#fff'; context.fillRect(0, 0, canvas.width, canvas.height);
    return canvas;
  }

  function rasteriseSelection(strokes, box) {
    var height = Math.max(18, box.h), width = Math.max(18, box.w);
    var scale = Math.min(3, 1100 / Math.max(width, height));
    var pad = 12;
    convertCanvas.width = Math.ceil(width * scale) + pad * 2;
    convertCanvas.height = Math.ceil(height * scale) + pad * 2;
    var context = convertCanvas.getContext('2d', { willReadFrequently: true });
    context.save();
    context.translate(pad - box.x * scale, pad - box.y * scale);
    context.scale(scale, scale);
    context.lineCap = context.lineJoin = 'round';
    context.strokeStyle = context.fillStyle = '#000';
    var erasers = currentNote().strokes.filter(function (stroke) {
      return stroke.mode === 'erase' && boxesIntersect(strokeBounds(stroke), box);
    });
    strokes.concat(erasers).sort(function (a, b) { return a.inkOrder - b.inkOrder; }).forEach(function (stroke) {
      context.globalCompositeOperation = stroke.mode === 'erase' ? 'destination-out' : 'source-over';
      context.lineCap = stroke.mode === 'erase' && stroke.brush === 'square' ? 'square' : 'round';
      context.lineWidth = stroke.mode === 'erase' ? strokePaintWidth(stroke) : Math.max(1.75, strokePaintWidth(stroke));
      paintInkPath(context, stroke.points, stroke.smooth);
    });
    context.restore();
    context.globalCompositeOperation = 'destination-over';
    context.fillStyle = '#fff';
    context.fillRect(0, 0, convertCanvas.width, convertCanvas.height);
    context.globalCompositeOperation = 'source-over';
  }

  function convertedOutput() {
    return inkDraft?.readings[convertMode]?.output || (convertMode === 'math' ? 'math' : 'text');
  }

  function updateConversionControls() {
    var output = convertedOutput(), isMath = output === 'math';
    var isPdf = inkDraft?.source === 'pdf';
    document.getElementById('convertInputLabel').textContent = isPdf ? (isMath ? 'LaTeX' : 'Text to insert') :
      isMath ? 'Recognised LaTeX' : output === 'mixed' ? 'Recognised writing and maths' : 'Recognised writing';
    convertPdfSource.hidden = !isPdf || !isMath;
    document.getElementById('convertFontRow').hidden = isMath;
    document.getElementById('convertMathPreview').hidden = !isMath;
    document.getElementById('copyLatex').hidden = !isMath;
    document.getElementById('plotInk').hidden = !isMath;
    document.getElementById('inkMathActions').hidden = !isMath;
    document.getElementById('insertInkResult').textContent = isMath ? 'Insert equation' : 'Insert text';
    convertResult.placeholder = isPdf && isMath ? 'Enter or correct the formula' : 'Review and correct the reading';
  }

  function showInkMode() {
    document.querySelectorAll('[data-convert-mode]').forEach(function (button) {
      button.setAttribute('aria-pressed', String(button.dataset.convertMode === convertMode));
      if (button.dataset.convertMode === 'auto') button.hidden = !app.autoRecognition || inkDraft.source === 'pdf';
    });
    updateConversionControls();
    paintInkReading(true);
    recogniseSelectedInk(false);
  }

  function paintInkReading(updateValue) {
    var reading = inkDraft?.readings[convertMode];
    if (!reading) return;
    if (updateValue) convertResult.value = reading.value;
    updateConversionControls();
    convertStatus.textContent = reading.status || '';
    convertStatus.classList.toggle('reading', reading.running);
    retryInk.hidden = reading.running || !(reading.failed || reading.candidates.length && !reading.retried);
    convertCandidate.replaceChildren(new Option('Choose a reading…', ''));
    reading.candidates.forEach(function (candidate) {
      var label = candidate.replace(/\n/g, ' / ');
      convertCandidate.add(new Option(label.length > 160 ? label.slice(0, 157) + '…' : label, candidate));
    });
    if (reading.candidates.includes(reading.value)) convertCandidate.value = reading.value;
    else convertCandidate.value = '';
    document.getElementById('convertAlternatives').hidden = reading.candidates.length < 2;
    refreshInkResult();
  }

  var correctionsBox = document.getElementById('inkCorrections');
  function correctionButtons() {
    var reading = inkDraft?.readings[convertMode];
    var value = convertResult.value;
    correctionsBox.replaceChildren();
    correctionsBox.hidden = true;
    if (!reading || convertedOutput() !== 'math' || !convertDialog.open) return;
    var alternatives = window.MathpadInkReading.corrections(value);
    var label = function (token) { return token.trim().replace('\\theta','θ').replace('\\ln','ln'); };
    function add(label, help, next) {
      var button = document.createElement('button');
      button.type = 'button'; button.className = 'quiet-button';
      button.textContent = label; button.title = help; button.setAttribute('aria-label', help);
      button.addEventListener('click', function () {
        var keyboard = document.activeElement === button;
        next();
        updateConvertedInput();
        if (keyboard) correctionsBox.querySelector('button')?.focus({ preventScroll: true });
      });
      correctionsBox.append(button);
    }
    if (reading.undoCorrection && reading.undoCorrection.after === value) {
      add('Undo change', 'Undo last symbol change', function () {
        convertResult.value = reading.undoCorrection.before;
        reading.undoCorrection = null;
      });
    }
    for (const item of alternatives) {
      if (convertResult.maxLength >= 0 && item.value.length > convertResult.maxLength) continue;
      var repeated = alternatives.some(function (other) { return other !== item && other.token === item.token; });
      var from = repeated ? item.context : label(item.token);
      add(from + ' → ' + label(item.to), 'Replace ' + label(item.token) + ' with ' + label(item.to) + ' at character ' + (item.start + 1), function () {
        reading.undoCorrection = { before: value, after: item.value };
        convertResult.setRangeText(item.to, item.start, item.end, 'select');
      });
      if (correctionsBox.childElementCount >= 7) break;
    }
    correctionsBox.hidden = !correctionsBox.childElementCount;
  }

  function refreshInkResult() {
    correctionButtons();
    var value = convertResult.value.trim();
    var isMath = convertedOutput() === 'math';
    document.getElementById('inkMathActions').disabled = !value;
    document.getElementById('insertInkResult').disabled = !value;
    document.getElementById('copyLatex').disabled = !value;
    if (isMath) {
      renderMathPreview(document.getElementById('convertTypeset'), integralSideLimits(value), true, 'Your equation will appear here');
      var canPlot = false;
      try { canPlot = Boolean(value && equationGraphOptions({ latex: value })); } catch (error) { /* Not plottable; the Plot button stays off. */ }
      document.getElementById('plotInk').disabled = !canPlot;
    }
  }

  function showConversionDialog() {
    var isPdf = inkDraft.source === 'pdf';
    document.getElementById('convertTitle').textContent = isPdf ? 'Convert PDF text' : 'Convert handwriting';
    document.getElementById('convertFont').value = app.font;
    var keep = document.getElementById('keepInk');
    keep.checked = true;
    keep.parentElement.hidden = isPdf;
    convertCanvas.hidden = isPdf;
    convertPdfSource.textContent = isPdf ? inkDraft.readings.text.value : '';
    convertDialog.showModal();
    showInkMode();
    if (inkDraft.ignoredCount) showToast('Left out ' + inkDraft.ignoredCount + ' crossed-out ' + (inkDraft.ignoredCount === 1 ? 'stroke' : 'strokes') + '.', 'hint');
    document.querySelector('[data-convert-mode="' + convertMode + '"]').focus({ preventScroll: true });
  }

  function pdfLatex(text) {
    var options = { handler: formatEquationNode, parenthesis: 'auto' };
    function toLatex(value) { return actionTex(parseMathAction(value).node, options); }
    try { return toLatex(text.replace(/\s*\n\s*/g, ' ')); }
    catch (error) {
      var lines = text.split(/\s*\n\s*/).filter(Boolean);
      if (lines.length < 2 || lines.length > 8) return '';
      try { return '\\begin{gathered}' + lines.map(toLatex).join(' \\\\ ') + '\\end{gathered}'; }
      catch (error) { return ''; }
    }
  }

  function openPdfConversion(text, forcedMode) {
    var page = pdfTextSelection.page;
    var box = selectedPdfWords().reduce(function (bounds, word) {
      window.MathpadPdf.wordOutline(word).forEach(function (point) {
        bounds.left = Math.min(bounds.left, point.x);
        bounds.top = Math.min(bounds.top, point.y);
        bounds.right = Math.max(bounds.right, point.x);
        bounds.bottom = Math.max(bounds.bottom, point.y);
      });
      return bounds;
    }, { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity });
    var words = selectedPdfWords(), layout = window.MathpadPdf.reflow(words) || text;
    var value = layout.slice(0,1200);
    var latex = layout.length <= 1200 ? pdfLatex(layout) : '';
    function reading(output, seed) { return { output:output,value:seed,candidates:seed?[seed]:[],started:false,running:false,edited:false }; }
    inkDraft = {source:'pdf',noteId:currentNote().id, key:pdfTextSelection.key, selectedWords:words, textSeed:value, mathSeed:latex,
      previewBox:box, paperWidth:PAGE_WIDTH, strokeIds:[], fragments:new Map(),
      box:{x:box.left,y:page*PAGE_HEIGHT+box.top,w:box.right-box.left,h:box.bottom-box.top},
      readings:{text:reading('text',value),math:reading('math',latex)}};
    convertMode = forcedMode || (latex && app.recognitionPreference === 'math' ? 'math' : 'text');
    if (forcedMode) return startQuickReading(inkDraft);
    showConversionDialog();
  }

  async function pdfReadingImage(draft) {
    if (!draft.rasterPromise) draft.rasterPromise = (async function () {
      var src = await loadPdfRaster(draft.key);
      if (!src) throw new Error('Page image unavailable.');
      var img = new Image(); img.src = src; await img.decode();
      var box = draft.previewBox, pad=4, sx=img.width/draft.paperWidth, sy=img.height/PAGE_HEIGHT;
      var x=Math.max(0,(box.left-pad)*sx), y=Math.max(0,(box.top-pad)*sy);
      var w=Math.min(img.width-x,(box.right-box.left+2*pad)*sx), h=Math.min(img.height-y,(box.bottom-box.top+2*pad)*sy);
      var scale=Math.min(3,1450/Math.max(w,h));
      var region=document.createElement('canvas');region.width=Math.max(1,Math.ceil(w*scale));region.height=Math.max(1,Math.ceil(h*scale));
      var g=region.getContext('2d');g.fillStyle='#ffffff';g.fillRect(0,0,region.width,region.height);
      g.drawImage(img,x,y,w,h,0,0,region.width,region.height);
      return region;
    })().catch(function(e){draft.rasterPromise=null;throw e;});
    return draft.rasterPromise;
  }

  function startQuickReading(draft) {
    draft.quick=true;
    draft.originalStrokes=currentNote().strokes;draft.originalObjects=currentNote().objects;
    showToast(convertMode === 'math' ? 'Reading selected maths…' : 'Reading selected text…', 'hint');
    return recogniseSelectedInk(false);
  }

  function openConversion(startWithMaths, forcedMode) {
    if (!window.math) { var args = arguments; MathpadEngine.load().then(function () { openConversion.apply(null, args); }).catch(function () { showToast('Maths tools could not load. Check your connection and try again.'); }); return; }
    var pdf = selectedPdfText();
    if (pdf) { openPdfConversion(pdf, forcedMode); return; }
    var allStrokes = conversionStrokes();
    if (!allStrokes.length) { showToast('Select or lasso some handwriting first.', 'hint'); return; }
    var split = splitCorrections(allStrokes), strokes = split.kept;
    var bounds = strokes.map(strokeBounds);
    var x = Math.min(...bounds.map(function (box) { return box.x; }));
    var y = Math.min(...bounds.map(function (box) { return box.y; }));
    var w = Math.max(...bounds.map(function (box) { return box.x + box.w; })) - x;
    var h = Math.max(...bounds.map(function (box) { return box.y + box.h; })) - y;
    if (h > PAGE_HEIGHT || w > PAGE_WIDTH * 3) {
      showToast('Select a smaller area of handwriting to convert.', 'hint');
      return;
    }
    function reading(output) { return { value: '', candidates: [], started: false, running: false, edited: false, output: output }; }
    convertMode = forcedMode || (startWithMaths ? 'math' : app.autoRecognition ? 'auto' : app.recognitionPreference);
    inkDraft = { noteId: currentNote().id, strokeIds: allStrokes.map(function (stroke) { return stroke.id; }), readStrokes: strokes, ignoredCount: split.ignored.length,
      box: { x: x, y: y, w: w, h: h }, endsWithCross: inkEndsWithCross(strokes), justEquals: inkLooksLikeEquals(strokes),
      endsWithUpright: inkEndsWithUpright(strokes), endsWithBang: inkEndsWithBang(strokes), hasTheta: inkHasTheta(strokes),
      hasEquals: inkHasEquals(strokes), proofSymbol: inkProofSymbol(strokes),
      fragments: new Map(app.selection.fragments),
      readings: { auto: reading('text'), math: reading('math'), text: reading('text') } };
    rasteriseSelection(strokes, inkDraft.box);
    if (forcedMode) return startQuickReading(inkDraft);
    showConversionDialog();
  }

  function inkLooksLikeEquals(strokes) {
    if (strokes.length !== 2) return false;
    var lines = strokes.map(function (stroke) { return window.MathpadStudy.fitLine(stroke.points, pointSegmentDistance, 6, 1.4); });
    if (lines.some(function (line) { return !line || Math.abs(line.end.y - line.start.y) > Math.abs(line.end.x - line.start.x) * .17; })) return false;
    var spans = lines.map(function (line) {
      return { left: Math.min(line.start.x, line.end.x), right: Math.max(line.start.x, line.end.x), y: (line.start.y + line.end.y) / 2 };
    });
    var [a, b] = spans;
    var overlap = Math.min(a.right, b.right) - Math.max(a.left, b.left);
    var longer = Math.max(a.right - a.left, b.right - b.left);
    var gap = Math.abs(a.y - b.y);
    if (overlap < longer * .71 || gap < Math.max(2, longer * .09) || gap > longer * .59) return false;
    var order = Math.min(strokes[0].inkOrder, strokes[1].inkOrder);
    return !currentNote().strokes.some(function (stroke) {
      return stroke.mode === 'erase' && stroke.inkOrder > order && lines.some(function (line) {
        return pathHitsSweep(stroke.points, line.start, line.end, strokePaintWidth(stroke) / 2 + 1);
      });
    });
  }

  function inkHasEquals(strokes) {
    var lines = strokes.filter(function (stroke) {
      var box = strokeBounds(stroke);
      return box && box.w > 9 && box.h / box.w < .35;
    }).slice(0, 24);
    return lines.some(function (stroke, i) {
      return lines.slice(i + 1).some(function (other) { return inkLooksLikeEquals([stroke, other]); });
    });
  }

  function mathRecognitionChoices(candidates, draft) {
    var originals = candidates.map(integralSideLimits);
    var revised = originals.map(cleanRecognisedMath);
    var first = revised[0], choices = revised.slice();
    if (!first) return originals.filter(Boolean);
    var unbalanced = (first.match(/\(/g) || []).length > (first.match(/\)/g) || []).length;
    var mistakenLog = /(^|[=+*\-])\s*(?:\\left\s*)?\(\s*n\s*(?=[(xyabte0-9]|\\theta)/;
    if (unbalanced && mistakenLog.test(first)) {
      choices.unshift(cleanHandwrittenLog(first.replace(mistakenLog, '$1\\ln ')));
    }
    if (draft.hasEquals && !choices[0].includes('=')) {
      var equation = choices.slice(1, 4).find(function (candidate) { return candidate.includes('=') && likelyEquation(candidate); });
      if (equation) choices.unshift(equation);
    }
    if (draft.endsWithCross && /\\infty\s*$/.test(first)) choices.unshift(first.replace(/\\infty\s*$/, 'x'));
    if (draft.endsWithUpright && /(?:^|[=+\-*/(]\s*)7$/.test(first)) choices.unshift(first.replace(/7$/, '1'));
    if (draft.endsWithBang && /(?:\(|l|1|\|)\s*$/.test(first)) choices.unshift(first.replace(/(?:\(|l|1|\|)\s*$/, '!'));
    var logReading = revised.find(function (candidate) { return /\\ln\s*\(/.test(candidate) && likelyEquation(candidate); });
    if (logReading && draft.endsWithCross && /^[nx()\s]+$/.test(first)) choices.unshift(logReading);
    var substitutes = { '1': '7', '7': '1', '9': 'q', q: '9' };
    var alternatives = Array.from(first.matchAll(/(?<![A-Za-z.\d\\])[179q](?![A-Za-z.\d])/g)).slice(-4).map(function (match) {
      return first.slice(0, match.index) + substitutes[match[0]] + first.slice(match.index + 1);
    });
    if (draft.endsWithCross && /^(?:n\s*x|[l1I|]\s*m\s*x|[l1I|]\s*n\s*×)$/.test(first)) alternatives.unshift('\\ln(x)');
    if (/^[0oO]$/.test(first)) {
      if (draft.hasTheta) choices.unshift('\\theta');
      else alternatives.push('\\theta');
    } else if (draft.hasTheta && /(?:\\emptyset|\\varnothing|\\phi|\b0)\s*$/.test(first)) {
      alternatives.unshift(first.replace(/(?:\\emptyset|\\varnothing|\\phi|\b0)\s*$/, '\\theta'));
    }
    if (/[A-Za-z0-9)}]\($/.test(first) || first === '(') alternatives.push(first.slice(0, -1) + '!');
    if (first.endsWith('!')) alternatives.push(first.slice(0, -1) + '(');
    // Prefer a supported equation from the model's own alternatives when the primary maths reading cannot be parsed.
    if (draft.hasEquals && choices[0].includes('=') && !likelyEquation(choices[0])) {
      var valid = revised.slice(1, 4).find(function (candidate) { return candidate.includes('=') && likelyEquation(candidate); });
      if (valid) choices.unshift(valid);
    }
    // In general, prefer one of the model's next readings when the first cannot be worked as maths and the other can,
    // and the two are a similar length (8.7).
    if (!parsesAsMaths(choices[0])) {
      var workable = revised.slice(1, 5).find(function (candidate) {
        return candidate && Math.abs(candidate.length - choices[0].length) <= Math.max(3, choices[0].length * .3) && parsesAsMaths(candidate);
      });
      if (workable) choices.unshift(workable);
    }
    return Array.from(new Set([choices[0], originals[0]].concat(choices.slice(1), alternatives, originals.slice(1)).filter(Boolean)));
  }

  function parsesAsMaths(candidate) {
    if (!candidate || !window.math) return false;
    try { parseMathAction(candidate); return true; } catch (error) { return false; }
  }

  function typesetProof(text) {
    // Transform confident equation spans while keeping the surrounding sentence as text.
    var atom = /\d+(?:\.\d+)?|[xyabctnθ](?![a-z])|(?:sin|cos|tan|ln|log)(?:\s*\([^)]+\)|\s*[xyθ0-9]+)|f\s*\(\s*x\s*\)/.source;
    var piece = '(?:' + atom + ')(?:\\s*\\^\\s*[\\dxy-]+)?';
    var expression = new RegExp('(?<![\\w.])' + piece + '\\s*[=≤≥+×÷−]\\s*' + piece +
      '(?:\\s*[+×÷*−/\\-]\\s*' + piece + ')*(?![\\w])', 'gi');
    return text.replace(expression, function (segment) {
      try { return '\\(' + plainEquationToLatex(segment) + '\\)'; } catch (error) { return segment; }
    });
  }

  function likelyEquation(candidate) {
    if (!candidate || !/(?:[=+^!<>]|\\(?:int|sum|theta|frac|sqrt|sin|cos|tan|ln)\b)/.test(candidate)) return false;
    try { parseMathAction(candidate); return true; }
    catch (error) { return /(?:^|[=+])\s*\\(?:int|sum|theta)\b/.test(candidate); }
  }

  async function recogniseSelectedInk(alternate) {
    var draft = inkDraft, mode = convertMode, reading = draft?.readings[mode];
    if (!reading || reading.running || reading.started && !alternate) return;
    var recogniser = window.MathpadHandwriting;
    reading.started = reading.running = true;
    reading.failed = false;
    reading.status = mode === 'math' ? 'Reading your maths…' : 'Reading your handwriting…';
    if (!draft.quick) paintInkReading(false);
    function live() { return inkDraft === draft && currentNote().id === draft.noteId && !app.readOnly && (draft.quick || convertDialog.open); }
    function isVisible() { return live() && mode === convertMode && !draft.quick; }
    var image = document.createElement('canvas');
    image.width = convertCanvas.width; image.height = convertCanvas.height;
    image.getContext('2d').drawImage(convertCanvas, 0, 0);
    // The maths reader is given the strokes redrawn at its own size with even thin lines; crossed-out marks were already left out.
    function mathImage(alt) { return draft.readStrokes && draft.readStrokes.length ? rasteriseMath(draft.readStrokes, draft.box, alt) : image; }
    async function readMath() {
      if (draft.justEquals) return ['='];
      if (draft.endsWithBang && (draft.readStrokes || draft.strokeIds).length === 2) return ['!'];
      if (draft.proofSymbol) return [draft.proofSymbol[0], draft.proofSymbol[1]];
      var results = await recogniser.recogniseMath(mathImage(alternate), alternate);
      if (!alternate && !results.length && isVisible()) results = await recogniser.recogniseMath(mathImage(true), true);
      return results.length ? mathRecognitionChoices(results, draft) : [];
    }
    async function readWriting() {
      if (draft.proofSymbol) return draft.proofSymbol.slice(1);
      var results = await recogniser.recogniseText(image, function () {
        reading.status = 'Downloading the English handwriting model for first use…';
        if (isVisible()) convertStatus.textContent = reading.status;
      }, alternate);
      return writingChoices(results);
    }
    try {
      var candidates, output = mode;
      var fallback = false;
      if (draft.source === 'pdf') {
        var seed = mode === 'math' ? draft.mathSeed : draft.textSeed;
        try {
          var crop = await pdfReadingImage(draft);
          if (!live()) return;
          if (mode === 'math') {
            var visual = await recogniser.recogniseMath(crop, alternate);
            candidates = visual.filter(function (s) { return typeof s==='string' && !!s.trim(); });
            if (seed && !alternate) candidates.unshift(seed);
          } else {
            var printed = await window.MathpadPdf.scan(crop.toDataURL('image/png'));
            var readingText = window.MathpadPdf.reflow(printed);
            candidates = readingText ? [readingText] : [];
          }
        } catch (err) { candidates=[]; fallback=true; }
        if (seed) candidates.push(seed);
      } else if (mode === 'math') candidates = await readMath();
      else if (mode === 'text') candidates = await readWriting();
      else {
        var short = draft.box.w < draft.box.h * 4.8 && (draft.readStrokes || draft.strokeIds).length < 24;
        var math = (short || draft.hasEquals || draft.endsWithBang) ? await readMath().catch(function () { return []; }) : [];
        if (draft.justEquals || draft.proofSymbol || draft.endsWithBang && (draft.readStrokes || draft.strokeIds).length === 2 ||
            (short || draft.hasEquals) && math.length && (likelyEquation(math[0]) || /^\d+(?:\.\d+)?$/.test(math[0]))) {
          candidates = math;
          output = 'math';
        } else {
          try {
            candidates = await readWriting();
            var mixed = candidates.map(typesetProof);
            if (mixed[0]?.includes('\\(')) {
              output = 'mixed';
              candidates = mixed.concat(candidates);
            } else output = 'text';
          } catch (error) {
            if (!math.length || !likelyEquation(math[0])) throw error;
            candidates = math;
            output = 'math';
          }
        }
      }
      if (!live()) return;
      if (!candidates.length) throw new Error('No visible handwriting recognised.');
      reading.output = output;
      reading.candidates = Array.from(new Set(candidates.concat(reading.candidates))).slice(0, 12);
      if (!reading.edited) reading.value = reading.candidates[0].slice(0, 1200);
      reading.retried = alternate || draft.justEquals;
      if (draft.quick && live()) {
        if (draft.originalStrokes!==currentNote().strokes || draft.originalObjects!==currentNote().objects) {
          showToast('The page changed. Select the writing again.', 'hint');return;
        }
        convertResult.value=reading.value;
        insertConvertedInk(false,true);showToast(draft.source==='pdf'?'Converted PDF selection inserted.':'Handwriting replaced · Undo to restore.','action');
      }
      reading.status = fallback ? 'Visual recognition unavailable. Showing the embedded text reading.' : draft.source==='pdf' ?
        'Read the selected area. Alternative readings can be compared below.' : reading.candidates.length > 1 ? 'Check the result or choose another reading.' : 'Check the result before inserting.';
    } catch (error) {
      if (!live()) return;
      reading.failed = true;
      if (draft.quick) showToast('Could not read the selection. Your original writing is still on the page.');
      reading.status = /visible handwriting|up to eight/.test(error.message) ?
        error.message : 'Couldn’t read this selection. Try a smaller section or type the result.';
      console.warn('Handwriting recognition:', error.message);
    } finally {
      reading.running = false;
      if (isVisible()) paintInkReading(true);
    }
  }

  function insertConvertedInk(withPlot, immediate) {
    var result = convertResult.value.trim(), note = currentNote(), draft = inkDraft;
    var output = convertedOutput(), math = output === 'math';
    if (math) result = integralSideLimits(result);
    if (!result || !draft || note.id !== draft.noteId) return;
    var isPdf = draft.source === 'pdf';
    var keep = isPdf || !immediate && document.getElementById('keepInk').checked, font = immediate ? app.font : document.getElementById('convertFont').value;
    if (withPlot) {
      try { equationGraphOptions({ latex: result }); }
      catch (error) { convertStatus.textContent = error.message || 'Check the expression before plotting.'; return; }
    }
    if (convertDialog.open) convertDialog.close();
    if (isPdf) clearPdfTextSelection();
    var anchor = keep ? draft.box : Object.assign({}, draft.box, { h: -18 });
    function commit(pos) {
      checkpoint();
      if (!keep) {
        var ids = new Set(draft.strokeIds);
        note.strokes = note.strokes.flatMap(function (stroke) {
          if (ids.has(stroke.id)) return [];
          var parts = draft.fragments.get(stroke.id);
          if (parts?.inside.some(function (part) { return ids.has(part.id); })) return parts.outside;
          return [stroke];
        });
        note.objects = note.objects.filter(function (object) { return !ids.has(object.id); });
      }
      var object;
      if (math) object = insertMathAt(result, pos.x, pos.y);
      else {
        object = { id: makeId(), type: 'text', x: pos.x, y: pos.y, text: result,
          mixedMath: output === 'mixed', font: font, fontSize: app.textSize, w: 390 };
        note.objects = note.objects.concat([object]);
      }
      app.selection = { strokeIds: [], objectIds: [], rect: null };
      drawAll();
      renderObjects();
      if (withPlot) plotEquation(object, app.insertPlacement !== 'auto');
      else selectInsertedObject(object);
      saveSoon();
    }
    if (immediate) commit(placedPosition({x:draft.box.x,y:draft.box.y+(isPdf?draft.box.h+8:0)},math?330:390,50));
    else previewPlacement(math ? 'Equation' : 'Text', math ? 370 : 390, withPlot ? 66 : 55, anchor, commit);
  }

  document.getElementById('inkMathActions').addEventListener('click', function () {
    var latex = convertResult.value.trim(), anchor = inkDraft?.box;
    if (!latex) return;
    convertDialog.close();
    openMathActions({ latex: latex }, anchor);
  });

  retryInk.addEventListener('click', function () { recogniseSelectedInk(true); });
  document.querySelectorAll('[data-convert-mode]').forEach(function (button) {
    button.addEventListener('click', function () {
      if (convertMode === button.dataset.convertMode) return;
      convertMode = button.dataset.convertMode;
      showInkMode();
    });
  });
  function updateConvertedInput() {
    var reading = inkDraft?.readings[convertMode];
    if (reading) {
      reading.edited = true;
      reading.value = convertResult.value;
      convertCandidate.value = reading.candidates.includes(reading.value) ? reading.value : '';
    }
    refreshInkResult();
  }
  convertResult.addEventListener('input', updateConvertedInput);
  convertCandidate.addEventListener('change', function () {
    if (convertCandidate.value) {
      convertResult.value = convertCandidate.value.slice(0, 1200);
      updateConvertedInput();
    }
  });
  convertDialog.addEventListener('close', function () { if (!convertDialog.open) inkDraft = null; });
  document.getElementById('copyLatex').addEventListener('click', async function () {
    try {
      await navigator.clipboard.writeText(convertResult.value.trim());
      convertStatus.textContent = 'LaTeX copied.';
    } catch (error) {
      convertResult.select();
      convertStatus.textContent = 'Select Copy or press Ctrl+C to copy the LaTeX.';
    }
  });
  document.getElementById('insertInkResult').addEventListener('click', function () { insertConvertedInk(false); });
  document.getElementById('plotInk').addEventListener('click', function () { insertConvertedInk(true); });

  var writingStrip = document.getElementById('writingStrip');
  var writingInk = document.getElementById('writingInk');
  var writingFocus = document.getElementById('writingFocus');
  var writingRegion = null;
  var stripPicking = false;
  var gesturePointers = new Map(), touchPointers = new Map();
  var cameraFrame = 0, cameraDirty = false, overviewMap = null;
  var anglePoints = [], anglePointer = null, angleHover = null;
  var angleLayer = document.getElementById('angleLayer');
  var precisionCursor = document.getElementById('precisionCursor');

  function updatePrecisionCursor(event) {
    var tool = event.type === 'pointerup' ? app.tool : isPenButtonHeld(event) ? penButtonTool() : app.tool;
    if (tool !== 'eraser' || app.panKey) {
      if (!precisionCursor.hidden) precisionCursor.hidden = true;
      return;
    }
    var strip = event.target === writingInk;
    var rect = (strip ? writingInk : canvasScroller).getBoundingClientRect();
    var inBounds = event.clientX >= rect.left && event.clientX <= rect.right && event.clientY >= rect.top && event.clientY <= rect.bottom;
    var point = tool === 'eraser' && inBounds && getPoint(event, null, true);
    var visible = point && !app.panKey && (event.pointerType !== 'touch' || app.drawing);
    precisionCursor.hidden = !visible;
    if (!visible) return;
    var width = app.activeStroke?.mode === 'erase' ? app.activeStroke.width : app.precisionEraserWidth;
    var size = width / paperInputScale(event);
    precisionCursor.style.width = size + 'px';
    precisionCursor.style.height = size + 'px';
    var paper = strip ? null : paperPosition(point.x, point.y);
    var paperRect = strip ? null : pageSheet.getBoundingClientRect();
    precisionCursor.style.left = (strip ? event.clientX : paperRect.left + paper.x / pageScale()) + 'px';
    precisionCursor.style.top = (strip ? event.clientY : paperRect.top + paper.y / pageScale()) + 'px';
    precisionCursor.classList.toggle('square', (app.activeStroke?.brush || app.eraserBrush) === 'square');
  }

  [canvas, writingInk].forEach(function (surface) {
    surface.addEventListener('pointerleave', function () {
      precisionCursor.hidden = true;
      if (surface === canvas && isAngleTool()) drawAnglePreview(null);
    });
  });
  window.addEventListener('blur', function () { precisionCursor.hidden = true; });

  function positionNoteObjects() {
    currentNote().objects.forEach(function (object) {
      var element = objectElements.get(object.id)?.element;
      if (element) positionObject(element, object);
    });
    if (app.selection.rect) updateSelectionFrame(app.selection.rect);
    renderReviewMasks();
    positionWritingFocus();
    scheduleTextLayout();
  }

  function changePageLayout(layout) {
    var note = menuNote();
    if (!PAGE_LAYOUTS.includes(layout) || note.layout === 'canvas') return;
    var reading = app.readOnly && note === currentNote() && !document.body.classList.contains('gallery-open');
    if (layout === (reading && app.readLayout || note.layout)) return;
    if (note === currentNote()) {
      commitLiveZoom();
      stopBoardMotion();
    }
    bookTurn?.cancel();
    if (reading) app.readLayout = layout;
    else note.layout = layout;
    if (note.id !== app.currentId) { saveSoon(note); return; }
    var index = app.pageIndex;
    clearPdfTextSelection();
    resetAngleDraft();
    canvasScroller.scrollLeft = canvasScroller.scrollTop = 0;
    setCanvasHeight(note.pageHeight);
    lastPageWidth = pageSheet.clientWidth;
    positionNoteObjects();
    jumpToPage(index);
    if (!reading) saveSoon();
  }

  // 0 up to `from`, 1 from `to` on, and a smooth ease between them.
  function fadeBetween(value, from, to) {
    var t = Math.min(1, Math.max(0, (value - from) / (to - from)));
    return t * t * (3 - 2 * t);
  }

  function requestCameraUpdate() {
    if (cameraFrame) return;
    cameraFrame = requestAnimationFrame(function () {
      cameraFrame = 0;
      if (displayMode() !== 'canvas') return;
      pageSheet.style.setProperty('--canvas-width', (PAGE_WIDTH * app.camera.zoom) + 'px');
      // The grid has four levels, each four times the one before (every cell, every 4th, 16th and 64th), as on TLDraw's canvas. A level fades in
      // as its spacing opens to 16px and fades out once it is wider than about 1500px, so only a few levels show at any zoom: the lighter fine
      // marks fade away while the darker coarser ones stay. Zoomed out, the coarser levels take over, so the page never crowds.
      var gridKind = currentNote().grid, cell = window.MathpadPaperGrid.cellSize(gridKind), zoom = app.camera.zoom, fineSize = cell * zoom;
      for (var level = 0; level < 4; level++) {
        var size = fineSize * Math.pow(4, level);
        var shift = gridKind === 'dots' ? (fineSize - size) / 2 : 0;   // dot centres stay on the fine grid
        var alpha = fadeBetween(size, 8, 16) * (1 - fadeBetween(size, 1500, 3000));
        canvasScroller.style.setProperty('--canvas-size-' + level, size + 'px');
        canvasScroller.style.setProperty('--canvas-x-' + level, (((shift - app.camera.x * zoom)) % size) + 'px');
        canvasScroller.style.setProperty('--canvas-y-' + level, (((shift - app.camera.y * zoom)) % size) + 'px');
        canvasScroller.style.setProperty('--canvas-a-' + level, alpha.toFixed(3));
      }
      canvasScroller.style.setProperty('--canvas-dot', Math.min(3.2, Math.max(.7, zoom * 1.05)).toFixed(2) + 'px');
      canvasScroller.style.setProperty('--canvas-dot-major', Math.min(4.2, Math.max(.9, zoom * 1.45)).toFixed(2) + 'px');
      document.getElementById('resetCanvas').textContent = Math.round(app.camera.zoom * 100) + '%';
      positionNoteObjects();
      drawAll();
      if (overviewMap) overviewMap.update();
    });
  }

  function saveCamera() {
    if (!cameraDirty || displayMode() !== 'canvas') return;
    cameraDirty = false;
    currentNote().camera = Object.assign({}, app.camera);
    saveSoon();
  }

  function saveCameraAfterPan() {
    clearTimeout(app.cameraTimer);
    app.cameraTimer = setTimeout(saveCamera, 240);
  }

  function zoomPaper(factor, cx, cy) {
    if (!Number.isFinite(factor) || factor <= 0 || !Number.isFinite(cx) || !Number.isFinite(cy)) return;
    if (cameraGlide) { cancelAnimationFrame(cameraGlide.frame); cameraGlide = null; }
    var camera = app.camera, from = camera.zoom;
    var to = Math.min(8, Math.max(.1, from * factor));
    camera.x += cx / from - cx / to;
    camera.y += cy / from - cy / to;
    camera.zoom = to;
    cameraDirty = true;
    requestCameraUpdate();
    saveCameraAfterPan();
  }

  function rememberViewportScroll() {
    lastScroll = canvasScroller.scrollTop;
    lastHorizontalScroll = canvasScroller.scrollLeft;
  }

  function pinchLayersReady() {
    if (inkRenderer.pending || pdfFrame) return false;
    var visible = visiblePageIndices(), view = canvasScroller.getBoundingClientRect();
    if (!samePages(visible, inkRenderer.paintedPages) || !samePages(visible, paintedPdfPages)) return false;
    return Array.from(pdfCanvas.children).every(function (tile) {
      if (tile.renderKey) return true;
      var box = tile.getBoundingClientRect();
      return box.bottom <= view.top || box.top >= view.bottom || box.right <= view.left || box.left >= view.right;
    });
  }

  var paperViewport = window.NotesPaperViewport.create({
    canvasScroller, pageSheet, zoomLabel: document.getElementById('resetCanvas'), displayMode,
    getZoom: function () { return app.pageZoom; },
    getPageWidth: function () { return app.pagedWidthPx; },
    setZoom: function (zoom) {
      app.pageZoom = zoom;
      currentNote().pageZoom = zoom;
      ensureScrollRoom();
    },
    zoomCanvasAt: zoomPaper,
    stopPan: function () { stopGlide(); stopWheelPan(); },
    scrollChanged: rememberViewportScroll,
    rememberWidth: function (width) { lastPageWidth = width || lastPageWidth; },
    repaint: function () {
      updatePageZoomControls();
      updatePagePosition();
      queueInkFrame();
      drawPdfBackgrounds();
      if (app.selection.rect) updateSelectionFrame(app.selection.rect);
      renderPdfTextSelection();
      if (isAngleTool()) drawAnglePreview(angleHover);
      updatePlacement();
    },
    paintReady: pinchLayersReady,
    finishPaint: function () { if (inkRenderer.pending) drawAll(); },
    save: saveSoon
  });
  var {
    zoomAtScreen, liveZoomBy, settleLiveZoom, commitLiveZoom, releaseZoomPin,
    zoomPinActive, pinToAnchor, pinchHandoffAffectsInput
  } = paperViewport;

  // Overview map (5.37): a small picture of the whole infinite canvas, with the visible part outlined.
  function centreCamera(x, y, glide) {
    var zoom = glide ? cameraTarget().zoom : app.camera.zoom;
    var to = { x: x - canvasScroller.clientWidth / zoom / 2, y: y - canvasScroller.clientHeight / zoom / 2, zoom: zoom };
    if (glide) { glideCamera(to); return; }
    if (cameraGlide) { cancelAnimationFrame(cameraGlide.frame); cameraGlide = null; }   // dragging the overview's frame follows the finger directly
    app.camera = to;
    cameraDirty = true;
    requestCameraUpdate();
    saveCameraAfterPan();
  }
  function fitCameraTo(box) {
    var width = Math.max(40, box.x1 - box.x0), height = Math.max(40, box.y1 - box.y0), w = canvasScroller.clientWidth, h = canvasScroller.clientHeight;
    var zoom = Math.min(8, Math.max(.1, Math.min(w / (width * 1.15), h / (height * 1.15))));
    glideCamera({ x: (box.x0 + box.x1) / 2 - w / zoom / 2, y: (box.y0 + box.y1) / 2 - h / zoom / 2, zoom: zoom });
  }
  if (window.NotesOverviewMap) {
    overviewMap = window.NotesOverviewMap.create({
      note: currentNote,
      camera: function () { return app.camera; },
      viewport: function () { return { w: canvasScroller.clientWidth, h: canvasScroller.clientHeight }; },
      visible: function () { return displayMode() === 'canvas' && !document.body.classList.contains('gallery-open') && !app.printing && Boolean(currentNote()); },
      area: function () { return canvasScroller.getBoundingClientRect(); },
      toolbar: function () {
        var bar = document.querySelector('#floatingTools .toolbar');
        if (!bar?.getClientRects().length) return null;
        var box = bar.getBoundingClientRect(), dock = document.getElementById('activeToolDock');
        if (!dock.hidden) {
          var options = window.NotesMotion?.bounds(dock) || dock.getBoundingClientRect();
          return {left: Math.min(box.left, options.left), top: Math.min(box.top, options.top),
            right: Math.max(box.right, options.right), bottom: Math.max(box.bottom, options.bottom)};
        }
        return box;
      },
      toolbarSide: function () { return document.getElementById('floatingTools')?.dataset.position === 'bottom' ? 'bottom' : 'side'; },
      ink: function (colour) { return inkForPaper(colour, inkPreviewUsesDarkPaper()); },
      objectBox: function (object) { try { return objectBounds(object); } catch (error) { return null; } },
      zoom: function (factor) { zoomFromCentre(factor); },
      centre: centreCamera,
      fit: fitCameraTo,
      reset: function () { document.getElementById('resetCanvas').click(); }
    });
  }

  // Camera glide (8.6): the zoom buttons, 100%, the overview picture and "bring into view" move the infinite canvas's camera
  // over about a quarter of a second instead of jumping. The view centre moves in a straight line and the zoom changes at an
  // even rate on a log scale, so zooming from the centre keeps the centre still. Any touch, pen, wheel or key input stops it.
  var cameraGlide = null;
  function stopCameraGlide() {
    if (!cameraGlide) return;
    cancelAnimationFrame(cameraGlide.frame);
    cameraGlide = null;
    saveCamera();
  }
  function cameraTarget() { return cameraGlide ? cameraGlide.to : app.camera; }
  function glideCamera(to) {
    var w = canvasScroller.clientWidth, h = canvasScroller.clientHeight;
    to = { x: to.x, y: to.y, zoom: Math.min(8, Math.max(.1, to.zoom)) };
    if (cameraGlide) { cancelAnimationFrame(cameraGlide.frame); cameraGlide = null; }
    var from = { x: app.camera.x, y: app.camera.y, zoom: app.camera.zoom };
    var moves = Math.abs(Math.log(to.zoom / from.zoom)) > .001 || Math.hypot((to.x - from.x) * from.zoom, (to.y - from.y) * from.zoom) > .5;
    if (!boardMotionEnabled() || !w || !moves || document.hidden) {
      app.camera = to; cameraDirty = true; requestCameraUpdate(); saveCamera();
      return;
    }
    var c0 = { x: from.x + w / from.zoom / 2, y: from.y + h / from.zoom / 2 }, c1 = { x: to.x + w / to.zoom / 2, y: to.y + h / to.zoom / 2 };
    var glide = cameraGlide = { to: to, begun: performance.now(), duration: 280, frame: 0 };
    function frame(now) {
      if (cameraGlide !== glide) return;
      if (displayMode() !== 'canvas' || document.body.classList.contains('gallery-open')) { cameraGlide = null; return; }
      var t = Math.min(1, Math.max(0, now - glide.begun) / glide.duration), eased = 1 - Math.pow(1 - t, 4);
      var zoom = t === 1 ? to.zoom : from.zoom * Math.pow(to.zoom / from.zoom, eased);
      var cx = c0.x + (c1.x - c0.x) * eased, cy = c0.y + (c1.y - c0.y) * eased;
      app.camera = t === 1 ? { x: to.x, y: to.y, zoom: to.zoom } : { x: cx - w / zoom / 2, y: cy - h / zoom / 2, zoom: zoom };
      cameraDirty = true;
      requestCameraUpdate();
      if (t < 1) glide.frame = requestAnimationFrame(frame);
      else { cameraGlide = null; saveCamera(); }
    }
    glide.frame = requestAnimationFrame(frame);
  }
  ['pointerdown', 'wheel', 'touchstart', 'keydown'].forEach(function (type) {
    window.addEventListener(type, function (event) {
      if ((!cameraGlide && !pagedZoom) || event.target.closest?.('#zoomCanvasIn, #zoomCanvasOut, #resetCanvas, .overview-map')) return;
      stopCameraGlide();
      stopPagedZoom();
    }, { capture: true, passive: true });
  });

  function zoomFromCentre(factor, target) {
    if (displayMode() === 'canvas' && target === undefined) {
      // Repeated presses add up from where the glide is heading, not from where it has got to.
      var aim = cameraTarget(), w = canvasScroller.clientWidth, h = canvasScroller.clientHeight;
      var zoom = Math.min(8, Math.max(.1, aim.zoom * factor));
      glideCamera({ x: aim.x + w / aim.zoom / 2 - w / zoom / 2, y: aim.y + h / aim.zoom / 2 - h / zoom / 2, zoom: zoom });
      return;
    }
    var rect = canvasScroller.getBoundingClientRect();
    if (target === undefined && displayMode() !== 'canvas' && boardMotionEnabled() && !document.hidden) {
      glidePagedZoom(factor, rect.left + rect.width / 2, rect.top + rect.height / 2);
      return;
    }
    stopPagedZoom();
    zoomAtScreen(factor, rect.left + rect.width / 2, rect.top + rect.height / 2, target);
    if (displayMode() === 'canvas') saveCamera();
    else saveSoon();
  }

  // Paged notebooks (8.6): the zoom buttons scale the page as a preview, as a pinch does, then lay it out once at the end.
  var pagedZoom = null;
  function glidePagedZoom(factor, x, y) {
    var now = performance.now();
    if (pagedZoom) { pagedZoom.from = pagedZoom.applied; pagedZoom.target *= factor; pagedZoom.begun = now; return; }
    var glide = pagedZoom = { applied: 1, from: 1, target: factor, begun: now, frame: 0 };
    function frame(time) {
      if (pagedZoom !== glide) return;
      var t = Math.min(1, Math.max(0, time - glide.begun) / 240), eased = 1 - Math.pow(1 - t, 3);
      var want = glide.from * Math.pow(glide.target / glide.from, eased);
      liveZoomBy(want / glide.applied, x, y);
      glide.applied = want;
      if (t < 1) { glide.frame = requestAnimationFrame(frame); return; }
      pagedZoom = null;
      settleLiveZoom();
    }
    glide.frame = requestAnimationFrame(frame);
  }
  function stopPagedZoom() {
    if (!pagedZoom) return;
    cancelAnimationFrame(pagedZoom.frame);
    pagedZoom = null;
    settleLiveZoom();
  }

  function bringObjectIntoView(object) {
    if (displayMode() === 'canvas') {
      var point = paperPosition(object.x, object.y);
      var w = canvasScroller.clientWidth * pageScale(), h = canvasScroller.clientHeight * pageScale();
      var box = objectBounds(object);
      var to = { x: app.camera.x, y: app.camera.y, zoom: app.camera.zoom };
      if (point.x < 16 || point.x + box.w > w - 16) to.x = object.x - 20;
      if (point.y < 16 || point.y + box.h > h - 16) to.y = object.y - 20;
      glideCamera(to);
      return;
    }
    if(displayMode()==='spread'){
      var objectPage=inkPageAt(object.y,currentNote().pageHeight);
      if(Math.floor(objectPage/2)!==Math.floor(app.pageIndex/2))jumpToPage(objectPage);
    }
    var element = objectsLayer.querySelector('[data-object-id="' + object.id + '"]');
    if (element) {
      element.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      rememberViewportScroll();
      updatePagePosition();
    }
  }

  var touchScene = null;
  function rememberTouchScene() {
    var active = app.activePointerId ?? app.selectionGesture?.pointerId ?? app.drag?.pointerId;
    if (active != null && !touchPointers.has(active)) return null;
    var note = currentNote(), selection = app.selection;
    return { id: note.id, strokes: note.strokes, objects: note.objects, nextInkOrder: note.nextInkOrder,
      undo: app.undoStack.slice(), redo: app.redoStack.slice(),
      selection: Object.assign({}, selection, { strokeIds: selection.strokeIds.slice(), objectIds: selection.objectIds.slice(),
        rect: selection.rect && Object.assign({}, selection.rect) }) };
  }

  function takeOverTouchForPinch() {
    var active = app.activePointerId ?? app.selectionGesture?.pointerId ?? app.drag?.pointerId;
    // A second finger may interrupt the first finger's provisional edit, never a pen or mouse contact.
    if (active != null && !touchPointers.has(active)) return false;
    if (active == null) return true;
    if (app.activePointerId !== null) endStroke({ type: 'pointercancel', pointerId: app.activePointerId });
    app.selectionGesture = null;
    if (app.drag) objectElements.get(app.drag.id)?.element.classList.remove('is-moving');
    app.drag = null;
    stopDragScroll();
    showGridMarker(null);
    var note = currentNote(), changed = false;
    if (touchScene?.id === note.id) {
      changed = note.strokes !== touchScene.strokes || note.objects !== touchScene.objects;
      note.strokes = touchScene.strokes; note.objects = touchScene.objects; note.nextInkOrder = touchScene.nextInkOrder;
      app.selection = touchScene.selection; app.undoStack = touchScene.undo; app.redoStack = touchScene.redo;
    }
    if (changed) renderObjects();
    renderSelectionOverlay(); drawAll(); updateHistory();
    if (changed) saveSoon();
    return true;
  }

  function capturePaperPointer(id, position) {
    try { canvasScroller.setPointerCapture(id); } catch (error) { /* the pointer already ended; the gesture is still tracked until its end event */ }
    position.startX = position.x; position.startY = position.y; position.startT = performance.now(); // to recognise a tap
    gesturePointers.set(id, position);
    canvasScroller.classList.add('paper-panning');
  }

  function startPaperGesture(event) {
    // Once a pen has the paper, a new contact must not claim capture, interrupt
    // a selection, or turn the first palm contact into a pinch.
    if (event.pointerType === 'touch') {
      var owner = app.activePointerId ?? app.drag?.pointerId ?? app.selectionGesture?.pointerId;
      if ((owner != null && !touchPointers.has(owner)) || gesturePointers.size >= 2 && !event.isPrimary ||
          Array.from(gesturePointers.keys()).some(function (id) { return !touchPointers.has(id); })) {
        event.preventDefault();
        event.stopImmediatePropagation();
        return;
      }
    }
    var temporaryScroll = isPenButtonHeld(event) && app.penButtonMode === 'scroll';
    if (event.button !== 0 && event.button !== 1 && !temporaryScroll) return;
    var fromHandoff = event.target === canvasScroller && pinchHandoffAffectsInput();
    if (event.isPrimary || paperViewport.handingOff) {
      commitLiveZoom();
      stopBoardMotion();
    }
    if (event.pointerType === 'pen' && touchPointers.size) {
      takeOverTouchForPinch();
      resetPaperContacts();
    }
    // A press during a snapshot targets the scroller itself. Recover the paper underneath for immediate writing.
    var target = fromHandoff ? document.elementFromPoint(event.clientX, event.clientY) || event.target : event.target;
    if (fromHandoff && target === canvas && isPenButtonHeld(event) && !temporaryScroll) { beginStroke(event); return; }
    if (placement || isPenButtonHeld(event) && !temporaryScroll) return;
    var touch = event.pointerType === 'touch';
    var interactive = target.closest('button, input, textarea, select, .selection-frame, .placement-controls');
    var canvasTouch = displayMode() === 'canvas' &&
      !target.closest('button:not(.selection-handle), input, textarea, select, [contenteditable="true"], .placement-controls, .graph-plot');
    var movable = target.closest('.graph-object, .table-object');
    var noteObject = target.closest('.note-object');
    var objectTakesPointer = Boolean(movable || noteObject && app.tool === 'select');
    var empty = !interactive && (app.readOnly || !objectTakesPointer || app.tool === 'scroll' && !movable);
    // The first finger of a touch is the primary pointer: no other finger is down, so anything still remembered from an earlier
    // touch (a finger lifted somewhere the page never heard about) is stale and must not pair with this finger as a pinch (5.23.2).
    if (touch && event.isPrimary) resetPaperContacts();
    if (touch && (!interactive || canvasTouch)) {
      if (!touchPointers.size && (canvasTouch || !app.penOnly)) touchScene = rememberTouchScene();
      touchPointers.set(event.pointerId, { x: event.clientX, y: event.clientY, canvasTouch: canvasTouch });
      var canvasPinch = touchPointers.size === 2 && Array.from(touchPointers.values()).every(function (point) { return point.canvasTouch; });
      if (touchPointers.size === 2 && (canvasPinch || !app.drag && !app.selectionGesture && !movable) && takeOverTouchForPinch()) {
        event.preventDefault();
        event.stopPropagation();
        // The first finger may already have moved (and scrolled the page) before the second landed: the pinch starts from where it is now,
        // not from where it first touched, or the first change in span is measured against the wrong distance and the zoom jumps (5.23.2).
        touchPointers.forEach(function (position, id) {
          var current = gesturePointers.get(id);
          if (current) { position.x = current.x; position.y = current.y; }
          position.pinched = true;
          capturePaperPointer(id, position);
        });
        beginPaperPinch(Array.from(gesturePointers.values()));
        return;
      }
    }
    if (!app.readOnly && target === canvas && !temporaryScroll && !app.panKey && pdfWordAt(getPoint(event, null, true))) return;
    var fingersPan = touch && (app.penOnly || (app.tool === 'select' && app.selectMode === 'object'));
    var wantsPan = temporaryScroll || fingersPan || app.readOnly || app.panKey || app.tool === 'scroll' || event.button === 1 && event.pointerType !== 'pen'; // a pen that reports button 1 is still writing (5.36)
    if (fromHandoff && target === canvas && !wantsPan) { beginStroke(event); return; }
    if (!temporaryScroll && !empty || !wantsPan || app.activePointerId !== null || app.drag || app.selectionGesture) return;
    if (gesturePointers.size >= (touch ? 2 : 1)) return;
    if (textEdit) finishTextEdit();
    event.preventDefault();
    event.stopPropagation();
    canvasScroller.focus({ preventScroll: true });
    if (window.NotesTouchDebug && event.pointerType !== 'touch') window.NotesTouchDebug.note('pan', event.pointerType + ' id' + event.pointerId + ' button ' + event.button + ' buttons ' + event.buttons + ' tool ' + app.tool + ' readOnly ' + app.readOnly + ' panKey ' + app.panKey + ' barrelScroll ' + temporaryScroll);
    capturePaperPointer(event.pointerId, { x: event.clientX, y: event.clientY, temporary: temporaryScroll });
    if (temporaryScroll) showPenButtonState(true, 'scroll');
  }

  function hasVerticalRoom() {
    return app.pageZoom > 1 && canvasScroller.scrollHeight > canvasScroller.clientHeight + 2;
  }

  function extendHorizontalPaper(delta) {
    if (!app.readOnly && delta > 0 &&
        canvasScroller.scrollLeft + canvasScroller.clientWidth + Math.min(delta, 140) >= canvasScroller.scrollWidth - 1) {
      extendCanvas();
    }
  }

  function scrollBoardBy(dx, dy) {
    if (!dx && !dy) return false;
    var mode = displayMode();
    if (mode === 'canvas') {
      app.camera.x += dx / app.camera.zoom;
      app.camera.y += dy / app.camera.zoom;
      cameraDirty = true;
      requestCameraUpdate();
      saveCameraAfterPan();
      return true;
    }
    var left = canvasScroller.scrollLeft, top = canvasScroller.scrollTop;
    if (mode === 'book') extendHorizontalPaper(dx);
    canvasScroller.scrollBy({ left: dx, top: dy, behavior: 'instant' });
    return left !== canvasScroller.scrollLeft || top !== canvasScroller.scrollTop;
  }

  function dragBoard(drag, dx, dy) {
    // Fitted horizontal pages accept either kind of swipe. Pick the axis once so diagonal
    // jitter cannot change direction partway through the drag. Zoomed paper pans in both axes.
    if (drag.axis === undefined) {
      drag.axis = displayMode() === 'book' && !hasVerticalRoom() ? (Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y') : null;
    }
    var delta = { x: drag.axis === 'y' ? -dy : -dx, y: drag.axis ? 0 : -dy };
    scrollBoardBy(delta.x, delta.y);
    return delta;
  }

  var pinchAnchor = null;
  function resetPaperContacts() {
    touchPointers.clear();
    gesturePointers.clear();
    pinchAnchor = touchScene = null;
    canvasScroller.classList.remove('paper-panning');
  }

  function beginPaperPinch(points) {
    if (displayMode() !== 'canvas') {
      pinchAnchor = {
        x: (points[0].x + points[1].x) / 2, y: (points[0].y + points[1].y) / 2,
        span: Math.max(10, Math.hypot(points[1].x - points[0].x, points[1].y - points[0].y)),
        scaling: false
      };
      return;
    }
    var board = canvasScroller.getBoundingClientRect();
    var x = (points[0].x + points[1].x) / 2 - board.left;
    var y = (points[0].y + points[1].y) / 2 - board.top;
    pinchAnchor = {
      span: Math.max(10, Math.hypot(points[1].x - points[0].x, points[1].y - points[0].y)), zoom: app.camera.zoom,
      x: app.camera.x + x / app.camera.zoom, y: app.camera.y + y / app.camera.zoom,
      startX: x, startY: y, intent: 'pending', touchIds: null
    };
  }

  function movePaperPinch(points) {
    if (!pinchAnchor) return;
    if (displayMode() !== 'canvas') {
      var start = pinchAnchor;
      var distance = Math.max(10, Math.hypot(points[1].x - points[0].x, points[1].y - points[0].y));
      if (!start.scaling && Math.abs(distance - start.span) < 3) return;
      start.scaling = true;
      liveZoomBy(distance / start.span, start.x, start.y, 0);
      start.span = distance;
      return;
    }
    var board = canvasScroller.getBoundingClientRect(), anchor = pinchAnchor;
    var x = (points[0].x + points[1].x) / 2 - board.left;
    var y = (points[0].y + points[1].y) / 2 - board.top;
    var span = Math.max(10, Math.hypot(points[1].x - points[0].x, points[1].y - points[0].y));
    // A two-finger pan naturally changes the span a little. Decide its intent before scaling the writing.
    var change = Math.abs(span - anchor.span), threshold = Math.max(4, Math.min(12, anchor.span * .06));
    if (anchor.intent === 'pending') {
      if (change >= threshold) anchor.intent = 'zoom';
      else if (Math.hypot(x - anchor.startX, y - anchor.startY) >= 4) anchor.intent = 'pan';
      else return;
    } else if (anchor.intent === 'pan' && change >= Math.max(8, threshold * 2)) anchor.intent = 'zoom';
    var requestedZoom = anchor.intent === 'zoom' ? anchor.zoom * span / anchor.span : anchor.zoom;
    var zoom = Math.min(8, Math.max(.1, requestedZoom));
    if (zoom !== requestedZoom) { anchor.zoom = zoom; anchor.span = span; }
    app.camera.x = anchor.x - x / zoom;
    app.camera.y = anchor.y - y / zoom;
    app.camera.zoom = zoom;
    cameraDirty = true;
    requestCameraUpdate();
    saveCameraAfterPan();
  }

  // Native touch events carry both contacts from the same sample. Pointer moves arrive separately and can describe
  // a half-updated midpoint/span. Keep pointer capture for tool takeover, but use the coherent pair for the camera.
  window.addEventListener('touchstart', function (event) {
    if (gesturePointers.size !== 2 || !pinchAnchor || pinchAnchor.touchIds || event.touches.length !== 2) return;
    var points = Array.from(event.touches);
    beginPaperPinch(points.map(function (point) { return { x: point.clientX, y: point.clientY }; }));
    pinchAnchor.touchIds = points.map(function (point) { return point.identifier; });
  }, { capture: true, passive: true });

  window.addEventListener('touchmove', function (event) {
    if (gesturePointers.size !== 2 || !pinchAnchor?.touchIds || app.activePointerId !== null) return;
    var points = pinchAnchor.touchIds.map(function (id) { return Array.from(event.touches).find(function (point) { return point.identifier === id; }); });
    if (points.some(function (point) { return !point; })) return;
    if (event.cancelable) event.preventDefault();
    movePaperPinch(points.map(function (point) { return { x: point.clientX, y: point.clientY }; }));
  }, { capture: true, passive: false });

  function movePaperGesture(event) {
    var touch = touchPointers.get(event.pointerId);
    if (touch && !gesturePointers.has(event.pointerId)) Object.assign(touch, { x: event.clientX, y: event.clientY });
    var before = gesturePointers.get(event.pointerId);
    if (!before || app.activePointerId !== null) return;
    if (before.temporary && !isPenButtonHeld(event)) { endPaperGesture(event); return; }
    event.preventDefault();
    var dx = event.clientX - before.x, dy = event.clientY - before.y;
    var other = Array.from(gesturePointers.values()).find(function (point) { return point !== before; });
    if (other) {
      // Native touch events have a coherent pair. Use individual events only on pointer-only devices.
      if (!pinchAnchor?.touchIds) movePaperPinch([other, { x: event.clientX, y: event.clientY }]);
      before.pinched = other.pinched = true;
      before.x = event.clientX; before.y = event.clientY;
      return;
    }
    if (before.pinched) { before.x = event.clientX; before.y = event.clientY; return; } // the finger left after a pinch does not scroll
    before.x = event.clientX;
    before.y = event.clientY;
    if (!before.dragged) {
      dx = before.x - before.startX;
      dy = before.y - before.startY;
      if (Math.hypot(dx, dy) < (event.pointerType === 'touch' ? 6 : 4)) return;
      before.dragged = true;
    }
    var delta = dragBoard(before, dx, dy);
    if (event.pointerType === 'touch') trackFlick(before, delta.x, delta.y, event.timeStamp);
  }

  var glideFrame = 0;
  function stopGlide() { cancelAnimationFrame(glideFrame); glideFrame = 0; }
  function boardMotionEnabled() {
    return app.interfaceMotion && !matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function trackFlick(point, dx, dy, time) {
    var dt = Math.max(6, time - (point.t ?? time - 16));
    var weight = 1 - Math.exp(-dt / 30);
    point.vx = (1 - weight) * (point.vx || 0) + weight * dx / dt;
    point.vy = (1 - weight) * (point.vy || 0) + weight * dy / dt;
    point.t = time;
  }

  function startGlide(point) {
    var speed = Math.hypot(point.vx || 0, point.vy || 0);
    // Gliding after a flick is what every touch screen does when you scroll, not decoration, so it follows the app's own motion setting
    // and not the system's reduced-motion preference; with that preference on (Windows turns it on with animations off), flicks stopped dead (5.28.2).
    if (speed < .25 || !app.interfaceMotion) return;
    var limit = Math.min(1, 3.5 / speed);
    var vx = point.vx * limit, vy = point.vy * limit, last = performance.now();
    var step = function (now) {
      glideFrame = 0;
      var dt = Math.min(40, Math.max(1, now - last));
      last = now;
      var decay = Math.exp(-dt / 240);
      vx *= decay;
      vy *= decay;
      if (Math.hypot(vx, vy) < .05 || !scrollBoardBy(vx * dt, vy * dt)) return;
      glideFrame = requestAnimationFrame(step);
    };
    glideFrame = requestAnimationFrame(step);
  }

  function endPaperGesture(event) {
    // Transferring capture from ink to the scroller also emits lostpointercapture.
    if (event.type === 'lostpointercapture' && event.target !== canvasScroller) return;
    touchPointers.delete(event.pointerId);
    if (!touchPointers.size) touchScene = null;
    var position = gesturePointers.get(event.pointerId);
    if (!position) return;
    gesturePointers.delete(event.pointerId);
    if (gesturePointers.size < 2) {
      pinchAnchor = null;
      if (event.type === 'pointerup') settleLiveZoom();
      else commitLiveZoom();
    }
    if (position.temporary) showPenButtonState(false);
    // A finger tap on empty page deselects, as a click does with a mouse or pen. A finger that moved is a scroll, not a tap.
    if (!gesturePointers.size && event.type === 'pointerup' && event.pointerType === 'touch' && !position.pinched && !position.dragged &&
        performance.now() - position.startT < 400 && Math.hypot(event.clientX - position.startX, event.clientY - position.startY) < 12 &&
        (app.selection.strokeIds.length || app.selection.objectIds.length || app.selection.rect) && !event.target.closest?.('.selection-frame, .note-object')) {
      app.selection = { strokeIds: [], objectIds: [], rect: null };
      renderSelectionOverlay(); refreshPageIntro();
    }
    if (!gesturePointers.size && event.type === 'pointerup' && event.pointerType === 'touch' && !position.pinched &&
        position.dragged && event.timeStamp - position.t < 120) startGlide(position);
    if (gesturePointers.size) return;
    canvasScroller.classList.remove('paper-panning');
  }

  // 5.36 A pen that touches down on any part of the page the browser treats as scrollable (the desk around a sheet, a text or image
  // object) is taken as a scroll: the page drags and nothing is written. Whether a press scrolls is decided at the moment it lands, and a
  // pen is seen hovering just before it touches, so while a pen is near the whole page stops accepting native scroll. Fingers get it back
  // as soon as one lands without a pen having been near for a moment.
  var penNearTimer = 0;
  function penNear(on) {
    clearTimeout(penNearTimer);
    document.body.classList.toggle('pen-near', on);
    if (on) penNearTimer = setTimeout(function () { document.body.classList.remove('pen-near'); }, 1800);
  }
  window.addEventListener('pointermove', function (event) { if (event.pointerType === 'pen') penNear(true); }, { capture: true, passive: true });
  window.addEventListener('pointerdown', function (event) { if (event.pointerType === 'pen') penNear(true); else if (event.pointerType === 'touch' && !app.drawing) penNear(false); }, true);
  window.addEventListener('pointerup', function (event) { if (event.pointerType === 'pen') penNear(true); }, true);
  canvasScroller.addEventListener('pointerdown', startPaperGesture, true);
  canvasScroller.addEventListener('pointermove', movePaperGesture);
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (type) {
    canvasScroller.addEventListener(type, endPaperGesture);
  });
  // A finger can lift where the page never hears of it (over a menu, or after another element took the pointer). It is forgotten
  // here as well, so it cannot wait as a phantom second finger and turn the next single touch into a pinch (5.23.2).
  ['pointerup', 'pointercancel'].forEach(function (type) {
    window.addEventListener(type, function (event) {
      if (event.pointerType === 'touch' && (touchPointers.has(event.pointerId) || gesturePointers.has(event.pointerId))) endPaperGesture(event);
    }, true);
  });
  var wheelPanFrame = 0, wheelPanDelta = 0, wheelPanTime = 0;
  function stopWheelPan() {
    cancelAnimationFrame(wheelPanFrame);
    wheelPanFrame = wheelPanDelta = 0;
  }

  function stopBoardMotion() {
    stopCameraGlide();
    stopPagedZoom();
    stopPageGlide();
    stopGlide();
    stopWheelPan();
    releaseZoomPin();
  }

  function advanceWheelPan(now) {
    wheelPanFrame = 0;
    var dt = Math.min(40, Math.max(1, now - wheelPanTime));
    wheelPanTime = now;
    var remaining = Math.round(Math.abs(wheelPanDelta));
    if (!remaining) return;
    var step = Math.sign(wheelPanDelta) * Math.min(remaining, Math.max(1, Math.round(remaining * (1 - Math.exp(-dt / 40)))));
    if (!scrollBoardBy(step, 0) || Math.abs(step) === remaining) {
      wheelPanDelta = 0;
      return;
    }
    wheelPanDelta -= step;
    if (Math.abs(wheelPanDelta) >= .5) wheelPanFrame = requestAnimationFrame(advanceWheelPan);
  }

  function scrollSidewaysWithWheel(delta) {
    if (!boardMotionEnabled()) {
      stopWheelPan();
      scrollBoardBy(delta, 0);
      return;
    }
    if (Math.sign(wheelPanDelta) !== Math.sign(delta)) wheelPanDelta = 0;
    wheelPanDelta += delta;
    if (!wheelPanFrame) {
      wheelPanTime = performance.now();
      wheelPanFrame = requestAnimationFrame(advanceWheelPan);
    }
  }

  // A fresh wheel gesture takes over from a finger flick or a settling pinch, including
  // when the browser handles the scroll itself.
  var handoffWheels = new WeakSet();
  canvasScroller.addEventListener('wheel', function (event) {
    stopGlide();
    if (event.ctrlKey || event.metaKey) stopWheelPan();
    else {
      if (event.cancelable && pinchHandoffAffectsInput()) handoffWheels.add(event);
      commitLiveZoom();
      releaseZoomPin();
    }
  }, { capture: true, passive: true });

  canvasScroller.addEventListener('wheel', function (event) {
    if (event.defaultPrevented) return;
    var mode = displayMode(), units = event.deltaMode;
    var unitX = units === 1 ? 16 : units === 2 ? canvasScroller.clientWidth : 1;
    var unitY = units === 1 ? 16 : units === 2 ? canvasScroller.clientHeight : 1;
    var dx = event.deltaX * unitX, dy = event.deltaY * unitY;
    if (event.ctrlKey || event.metaKey) {
      event.preventDefault();
      var factor = Math.exp(-Math.max(-480, Math.min(480, dy)) * .002);
      liveZoomBy(factor, event.clientX, event.clientY, 140);
      if (mode === 'canvas') saveCameraAfterPan();
    } else if (mode === 'canvas') {
      event.preventDefault();
      scrollBoardBy(event.shiftKey ? dx || dy : dx, event.shiftKey ? 0 : dy);
    } else if (mode === 'book') {
      var remap = event.shiftKey || !hasVerticalRoom() && Math.abs(event.deltaY) > Math.abs(event.deltaX);
      if (remap && (dx || dy)) {
        event.preventDefault();
        scrollSidewaysWithWheel(event.shiftKey ? dx || event.deltaY * unitX : event.deltaY * unitX);
      } else {
        stopWheelPan();
        if (handoffWheels.has(event)) {
          event.preventDefault();
          scrollBoardBy(dx, dy);
        } else extendHorizontalPaper(dx);
      }
    } else if (handoffWheels.has(event)) {
      // The compositor picked its wheel target while the snapshot was still up.
      // Apply this delta directly so interrupting it does not lose the first scroll.
      event.preventDefault();
      scrollBoardBy(event.shiftKey ? dx || dy : dx, event.shiftKey ? 0 : dy);
    }
  }, { passive: false });

  canvasScroller.addEventListener('keydown', function (event) {
    if (event.target !== canvasScroller || event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey ||
        !['ArrowUp', 'ArrowDown', 'ArrowRight', 'ArrowLeft', 'PageDown', 'PageUp', 'Home', 'End', ' '].includes(event.key)) return;
    commitLiveZoom();
    stopBoardMotion();
    if (displayMode() !== 'book') return;
    var direction = { ArrowRight: 1, ArrowLeft: -1, PageDown: 1, PageUp: -1 }[event.key];
    if (!direction) return;
    event.preventDefault();
    scrollBoardBy(direction * (PAGE_WIDTH + PAGE_GAP) / pageScale(), 0);
  });
  document.addEventListener('keydown', function (event) {
    if (event.code !== 'Space' || displayMode() !== 'canvas' || document.querySelector('dialog[open]') ||
        event.target.isContentEditable || event.target.closest('button, a, input, select, textarea, .graph-plot')) return;
    event.preventDefault();
    app.panKey = true;
    canvasScroller.classList.add('space-pan');
  });
  document.addEventListener('keyup', function (event) {
    if (event.code === 'Space') {
      app.panKey = false;
      canvasScroller.classList.remove('space-pan');
    }
  });
  window.addEventListener('blur', function () {
    app.panKey = false;
    canvasScroller.classList.remove('space-pan');
    commitLiveZoom();
    stopBoardMotion();
  });
  document.getElementById('zoomCanvasOut').addEventListener('click', function () { zoomFromCentre(.8); });
  document.getElementById('zoomCanvasIn').addEventListener('click', function () { zoomFromCentre(1.25); });
  document.getElementById('resetCanvas').addEventListener('click', function () {
    if (displayMode() === 'canvas') glideCamera({ x: 0, y: 0, zoom: 1 });
    else zoomFromCentre(1, 1);
  });
  document.getElementById('fitPage').addEventListener('click', function () {
    var index = app.pageIndex;
    var fit = boardFitWidth();
    var ratio = (canvasScroller.clientHeight - 90) * PAGE_WIDTH / PAGE_HEIGHT / fit.width;
    zoomFromCentre(1, Math.max(.3, Math.min(1, ratio)));
    jumpToPage(index);
  });

  function positionWritingFocus() {
    if (!writingRegion) return;
    var pos = paperPosition(writingRegion.x, writingRegion.y);
    writingFocus.style.left = (pos.x / PAGE_WIDTH * 100) + 'cqw';
    writingFocus.style.top = (pos.y / PAGE_WIDTH * 100) + 'cqw';
    writingFocus.style.width = (writingRegion.w / PAGE_WIDTH * 100) + 'cqw';
    writingFocus.style.height = (writingRegion.h / PAGE_WIDTH * 100) + 'cqw';
  }

  function placeWritingStrip(x, y, reveal) {
    var mode = displayMode();
    var targetWidth = Math.min(340, Math.max(68, writingInk.clientWidth * pageScale() / 2.65));
    var targetHeight = Math.max(18, targetWidth * writingInk.clientHeight / Math.max(1, writingInk.clientWidth));
    if (mode !== 'canvas') {
      var pageTop = inkPageAt(y, currentNote().pageHeight) * PAGE_HEIGHT;
      x = Math.min(PAGE_WIDTH - targetWidth - 10, Math.max(10, x));
      y = Math.max(pageTop + 8, Math.min(pageTop + PAGE_HEIGHT - targetHeight - 8, y));
    }
    writingRegion = { x: x, y: y, w: targetWidth, h: targetHeight };
    positionWritingFocus();
    if (reveal && mode !== 'canvas') {
      writingFocus.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      rememberViewportScroll();
    }
    drawAll();
  }

  function pointInWritingStrip(event) {
    if (!writingRegion) return null;
    var rect = writingInk.getBoundingClientRect();
    var x = Math.min(1, Math.max(0, (event.clientX - rect.left) / Math.max(1, rect.width)));
    var y = Math.min(1, Math.max(0, (event.clientY - rect.top) / Math.max(1, rect.height)));
    return { x: writingRegion.x + x * writingRegion.w, y: writingRegion.y + y * writingRegion.h };
  }

  function drawWritingStrip(items) {
    if (!writingRegion || writingStrip.hidden) return;
    var ratio = Math.min(2, window.devicePixelRatio || 1);
    var w = Math.max(1, Math.round(writingInk.clientWidth * ratio));
    var h = Math.max(1, Math.round(writingInk.clientHeight * ratio));
    if (writingInk.width !== w) writingInk.width = w;
    if (writingInk.height !== h) writingInk.height = h;
    var active = app.heldShape || app.heldHighlight || app.activeStroke;
    var darkPaper = (app.paperDark ?? app.darkMode) && !app.printing;
    drawInkRegion(writingInk, writingRegion, items, active, darkPaper, false);
  }

  function openWritingStrip() {
    writingStrip.hidden = false;
    updateBookCornerLabels();
    writingFocus.hidden = false;
    var rect = canvasScroller.getBoundingClientRect();
    var point = getPoint({ clientX: rect.left + rect.width * .24, clientY: rect.top + rect.height * .42 });
    if (!['pen', 'highlighter', 'eraser', 'stroke-eraser'].includes(app.tool)) setTool('pen');
    placeWritingStrip(point.x, point.y, true);
  }

  function closeWritingStrip() {
    writingStrip.hidden = true;
    updateBookCornerLabels();
    writingFocus.hidden = true;
    writingRegion = null;
    stripPicking = false;
    document.getElementById('focusWriting').setAttribute('aria-pressed', 'false');
  }

  document.getElementById('studyWriting').addEventListener('click', function () {
    closePanel(true);
    if (writingStrip.hidden) openWritingStrip();
    else closeWritingStrip();
  });
  document.getElementById('closeWriting').addEventListener('click', closeWritingStrip);
  document.getElementById('focusWriting').addEventListener('click', function (event) {
    stripPicking = !stripPicking;
    event.currentTarget.setAttribute('aria-pressed', String(stripPicking));
    if (stripPicking) showToast('Tap where you want to write on the page.','tool');
  });
  ['writingLeft', 'writingRight', 'writingNewLine'].forEach(function (id, index) {
    document.getElementById(id).addEventListener('click', function () {
      if (!writingRegion) return;
      var nextLine = index === 2;
      var x = nextLine && displayMode() !== 'canvas' ? 32 : writingRegion.x + (index === 0 ? -.65 : index === 1 ? .65 : 0) * writingRegion.w;
      placeWritingStrip(x, writingRegion.y + (nextLine ? writingRegion.h * .9 : 0), true);
    });
  });
  canvas.addEventListener('pointerdown', function (event) {
    if (!stripPicking || event.pointerType === 'touch' && app.penOnly) return;
    var point = getPoint(event, null, true);
    if (!point) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    stripPicking = false;
    document.getElementById('focusWriting').setAttribute('aria-pressed', 'false');
    placeWritingStrip(point.x, point.y, true);
  }, true);
  writingInk.addEventListener('pointerdown', beginStroke);
  writingInk.addEventListener('pointermove', moveStroke);
  writingInk.addEventListener('pointerup', endStroke);
  writingInk.addEventListener('pointercancel', endStroke);
  writingInk.addEventListener('contextmenu', function (event) { event.preventDefault(); });

  function snapPaperStyle(note, page) {
    if (note.layout === 'canvas') return note.grid;
    return pdfPageKey(note, page) ? 'blank' : pagePaperFor(note, page);
  }

  function gridInterval(note, page) {
    return window.MathpadPaperGrid.cellSize(snapPaperStyle(note, page)) / app.gridDivisions;
  }

  function snapPaperPoint(point, note, page, bounds) {
    if (!app.gridSnap || !point) return point;
    var infinite = note.layout === 'canvas';
    var index = infinite ? 0 : page ?? inkPageAt(point.y, note.pageHeight);
    var top = index * PAGE_HEIGHT;
    var limits = bounds || (infinite ? null : { minX: 0, maxX: PAGE_WIDTH, minY: top, maxY: top + PAGE_HEIGHT - .001 });
    return window.MathpadPaperGrid.align(point, snapPaperStyle(note, index), top, app.gridDivisions, limits);
  }

  function placedPosition(point, width, height, page, offsetX = 0, offsetY = 0) {
    if (!app.gridSnap) return confinedPosition(point, width, height, page);
    var note = currentNote(), infinite = note.layout === 'canvas';
    var index = infinite ? 0 : page ?? inkPageAt(point.y, note.pageHeight);
    var top = index * PAGE_HEIGHT;
    var bounds = infinite ? null : {
      minX: 6 + offsetX, maxX: Math.max(6, PAGE_WIDTH - width - 6) + offsetX,
      minY: top + 6 + offsetY, maxY: top + Math.max(6, PAGE_HEIGHT - height - 6) + offsetY
    };
    var target = snapPaperPoint({ x: point.x + offsetX, y: point.y + offsetY }, note, index, bounds);
    return { x: target.x - offsetX, y: target.y - offsetY };
  }

  var gridMarker = document.getElementById('gridSnapMarker');
  function showGridMarker(point) {
    if (!point || !app.gridSnap || !app.showSnapMarker) {
      gridMarker.hidden = true;
      return;
    }
    var paper = paperPosition(point.x, point.y);
    gridMarker.style.left = paper.x * 100 / PAGE_WIDTH + 'cqw';
    gridMarker.style.top = paper.y * 100 / PAGE_WIDTH + 'cqw';
    gridMarker.hidden = false;
  }

  function snapGeometryPoint(point, excludeId) {
    if (!point || !app.gridSnap && !app.geometry) return point;
    var note = currentNote(), index = note.layout === 'canvas' ? 0 : inkPageAt(point.y, note.pageHeight);
    var best = snapPaperPoint(point, note, index);
    if (!app.geometry) return best;
    var radius = 12 * pageScale();
    var bestDistance = app.gridSnap ? Math.min(radius, Math.hypot(best.x - point.x, best.y - point.y)) : radius;
    if (!bestDistance) return best;
    // Reject by model bounds before constructing any paths. Ellipses have only five snap anchors.
    note.objects.forEach(function (object) {
      if (object.type !== 'shape' || object.id === excludeId ||
          point.x < object.x - radius || point.x > object.x + object.w + radius ||
          point.y < object.y - radius || point.y > object.y + object.h + radius) return;
      var anchors;
      if (object.shape === 'circle' || object.shape === 'ellipse') {
        var cx = object.x + object.w / 2, cy = object.y + object.h / 2;
        anchors = [{ x: cx, y: cy }, { x: cx, y: object.y }, { x: cx, y: object.y + object.h },
          { x: object.x, y: cy }, { x: object.x + object.w, y: cy }];
      } else anchors = shapePaths(object)[0];
      anchors.forEach(function (anchor) {
        if (note.layout !== 'canvas' && inkPageAt(anchor.y, note.pageHeight) !== index) return;
        var distance = Math.hypot(anchor.x - point.x, anchor.y - point.y);
        if (distance < bestDistance) { best = anchor; bestDistance = distance; }
      });
    });
    return best;
  }

  function snapLineAngle(start, end, force) {
    if (!force && !app.lineAxisLock) return end;
    var dx = end.x - start.x, dy = end.y - start.y;
    return Math.abs(dx) >= Math.abs(dy) ? { x: end.x, y: start.y } : { x: start.x, y: end.y };
  }

  function shapeEnd(point, drag, shiftKey) {
    if (!point) return drag.end;
    var end = snapGeometryPoint(point);
    if (['line', 'arrow'].includes(drag.kind)) end = snapLineAngle(drag.start, end, shiftKey);
    showGridMarker(end);
    return end;
  }

  function clearShapeHold() {
    clearTimeout(app.shapeHoldTimer);
    app.holdAnchor = null;
    app.heldShape = null;
    app.heldShapeSeed = null;
    app.heldHighlight = null;
    app.shapeSamples = null;
    document.getElementById('snapHint').hidden = true;
    showGridMarker(null);
  }

  function armShapeHold(point, inputScale) {
    clearTimeout(app.shapeHoldTimer);
    var ink = app.activeStroke;
    var highlight = ink?.mode === 'highlight' && app.straightHighlight;
    if (!ink || !point || (!highlight && !(app.holdShape && ink.mode === 'pen')) || app.activePointerId === null) {
      app.holdAnchor = null;
      return;
    }
    app.holdAnchor = point;
    var samples = app.shapeSamples || ink.points;
    var lastMovingSample = samples.length;
    app.shapeHoldTimer = setTimeout(function () {
      if (!app.drawing || app.activeStroke !== ink || app.penButtonActive) return;
      // Ignore stationary jitter after the drawing gesture has come to rest.
      var outline = samples.slice(0, lastMovingSample);
      if (outline.length > 1 && Math.hypot(point.x - outline.at(-1).x, point.y - outline.at(-1).y) > .35 * inputScale) {
        outline.push(point);
      }
      var fit = highlight ? window.MathpadStudy.fitLine(outline, pointSegmentDistance, 24 * inputScale, ink.width * .25) :
        window.MathpadStudy.fitShape(outline, pointSegmentDistance, inputScale, app.rightAngleSnap);
      if (!fit) return;
      if (highlight) {
        app.heldHighlight = Object.assign({}, ink, { points: [fit.start, fit.end], smooth: false });
      } else {
        fit.color = ink.color;
        fit.lineWidth = strokePaintWidth(ink);
        fit.style = ink.style;
        if (fit.kind === 'line') {
          fit.start = snapGeometryPoint(fit.start);
          fit.end = shapeEnd(fit.end, fit, false);
        }
        if (app.rightAngleSnap && fit.kind !== 'line') fit = window.MathpadStudy.snapShapeOrientation(fit);
        var shape = shapeFromDrag(fit);
        if (fit.vertices) shape.vertices = fit.vertices.map(function (p) {
          return [(p.x - shape.x) / shape.w, (p.y - shape.y) / shape.h];
        });
        app.heldShape = shape;
        app.heldShapeSeed = { shape: shape, anchor: point, start: fit.start, end: fit.end };
        var hint = document.getElementById('snapHint');
        var label = shape.shape.replace('-', ' ');
        hint.textContent = label[0].toUpperCase() + label.slice(1) + ' snapped · drag to resize';
        hint.hidden = false;
      }
      queueInkFrame();
    }, highlight ? 370 : app.holdDelay);
  }

  function resizeHeldShape(event) {
    var seed = app.heldShapeSeed;
    if (!seed) return;
    var point = pointOnBookPage(getPoint(event), app.activeStroke.points[0]);
    if (!point) return;
    var dx = point.x - seed.anchor.x, dy = point.y - seed.anchor.y;
    if (Math.hypot(dx, dy) < 1.8 * paperInputScale(event)) {
      app.heldShape = seed.shape;
      return;
    }
    var shape = seed.shape;
    if (shape.shape === 'line') {
      var end = { x: seed.end.x + dx, y: seed.end.y + dy };
      if (displayMode() !== 'canvas') {
        var top = Math.floor(seed.start.y / PAGE_HEIGHT) * PAGE_HEIGHT;
        end = { x: Math.max(0, Math.min(PAGE_WIDTH, end.x)), y: Math.max(top, Math.min(top + PAGE_HEIGHT - .001, end.y)) };
      }
      end = shapeEnd(end, { kind: 'line', start: seed.start }, event.shiftKey);
      app.heldShape = shapeFromDrag({ kind: 'line', start: seed.start, end: end, color: shape.color,
        lineWidth: shape.lineWidth, style: shape.style });
      return;
    }
    var cx = shape.x + shape.w / 2, cy = shape.y + shape.h / 2;
    var radius = Math.hypot(seed.anchor.x - cx, seed.anchor.y - cy);
    var factor = 1 + (Math.hypot(point.x - cx, point.y - cy) - radius) / Math.max(8, radius);
    var flipX = Math.abs(seed.anchor.x - cx) > shape.w * .09 && (point.x - cx) * (seed.anchor.x - cx) < 0;
    var flipY = Math.abs(seed.anchor.y - cy) > shape.h * .09 && (point.y - cy) * (seed.anchor.y - cy) < 0;
    var max = 12;
    if (displayMode() !== 'canvas') {
      var pageTop = Math.floor(app.activeStroke.points[0].y / PAGE_HEIGHT) * PAGE_HEIGHT;
      max = Math.max(1, Math.min((PAGE_WIDTH - cx) * 2 / shape.w, cx * 2 / shape.w,
        (pageTop + PAGE_HEIGHT - cy) * 2 / shape.h, (cy - pageTop) * 2 / shape.h));
    }
    factor = Math.max(.18, Math.min(max, factor));
    var sx = flipX ? -factor : factor, sy = flipY ? -factor : factor;
    app.heldShape = scaleShape(shape, cx - shape.w * sx / 2, cy - shape.h * sy / 2, sx, sy);
  }

  function moveShapeHandle(note, gesture, dx, dy, shift) {
    var original = gesture.objects[0];
    var points = shapePaths(original)[0];
    var isAngle = gesture.type === 'angle-point';
    var index = isAngle ? ['first', 'vertex', 'second'].indexOf(gesture.handle) : gesture.handle === 'end' ? 1 : 0;
    var moving = points[index];
    var target = snapGeometryPoint({ x: moving.x + dx, y: moving.y + dy }, original.id);
    var style = { color: original.color, lineWidth: original.lineWidth, style: original.style };
    var shape;
    if (isAngle) {
      var [first, vertex, second] = points;
      target = onAnglePage(target, vertex);
      if (original.shape === 'right-angle') {
        if (index === 1) {
          var shiftX = target.x - vertex.x, shiftY = target.y - vertex.y;
          if (displayMode() !== 'canvas') {
            var left = Math.min(first.x, vertex.x, second.x), right = Math.max(first.x, vertex.x, second.x);
            var top = Math.floor(vertex.y / PAGE_HEIGHT) * PAGE_HEIGHT;
            var low = Math.min(first.y, vertex.y, second.y), high = Math.max(first.y, vertex.y, second.y);
            shiftX = Math.max(-left, Math.min(PAGE_WIDTH - right, shiftX));
            shiftY = Math.max(top - low, Math.min(top + PAGE_HEIGHT - .001 - high, shiftY));
          }
          [first, vertex, second] = points.map(function (p) { return { x: p.x + shiftX, y: p.y + shiftY }; });
        } else if (index === 0) {
          var length = Math.hypot(second.x - vertex.x, second.y - vertex.y);
          var orientation = (first.x - vertex.x) * (second.y - vertex.y) - (first.y - vertex.y) * (second.x - vertex.x);
          var side = Math.sign(orientation) || 1;
          first = target;
          second = rightAngleArm(vertex, first, { x: vertex.x - (first.y - vertex.y) * side,
            y: vertex.y + (first.x - vertex.x) * side }, length);
        } else second = rightAngleArm(vertex, first, target);
      } else {
        points[index] = target;
        [first, vertex, second] = points;
      }
      if ([first, second].some(function (p) { return Math.hypot(p.x - vertex.x, p.y - vertex.y) < 8; })) return;
      shape = angleShape(original.shape, [vertex, first, second], style);
    } else {
      var fixed = points[1 - index];
      target = snapLineAngle(fixed, onAnglePage(target, fixed), shift);
      points[index] = target;
      shape = Object.assign(shapeFromDrag(Object.assign({ kind: original.shape, start: points[0], end: points[1] }, style)),
        { flipX: false, flipY: false });
    }
    var updated = Object.assign({}, original, shape, { inkOrder: gesture.inkOrders.get(original.id) });
    note.objects = note.objects.map(function (object) { return object.id === original.id ? updated : object; });
    var box = app.selection.rect = selectionBounds();
    var element = objectsLayer.querySelector('[data-object-id="' + original.id + '"]');
    if (element) positionObject(element, updated);
    var path = shapePaths(updated)[0];
    showGridMarker(path[index]);
    selectionLayer.querySelectorAll(isAngle ? '.angle-point' : '.line-end').forEach(function (handle, i) {
      placeGeometryHandle(handle, path[i], box);
    });
    updateSelectionFrame(box);
    queueInkFrame();
  }

  function isAngleTool() {
    return app.tool === 'shape' && ['angle', 'right-angle'].includes(app.shapeKind);
  }

  function angleInstruction() {
    return ['Place the angle vertex', 'Place the first arm', 'Place the second arm'][anglePoints.length];
  }

  function resetAngleDraft() {
    showGridMarker(null);
    anglePoints = [];
    anglePointer = angleHover = null;
    angleLayer.replaceChildren();
  }

  function onAnglePage(point, vertex) {
    if (displayMode() === 'canvas') return point;
    var top = Math.floor(vertex.y / PAGE_HEIGHT) * PAGE_HEIGHT;
    return { x: Math.max(0, Math.min(PAGE_WIDTH, point.x)),
      y: Math.max(top, Math.min(top + PAGE_HEIGHT - .001, point.y)) };
  }

  function rightAngleArm(vertex, first, toward, length) {
    var x = first.x - vertex.x, y = first.y - vertex.y, radius = Math.hypot(x, y);
    if (radius < 1) return vertex;
    var nx = -y / radius, ny = x / radius;
    var offset = (toward.x - vertex.x) * nx + (toward.y - vertex.y) * ny;
    var travel = length === undefined ? offset : (Math.sign(offset) || 1) * length;
    var tip = { x: vertex.x + nx * travel, y: vertex.y + ny * travel };
    var clamped = onAnglePage(tip, vertex);
    var allowed = Math.min(1, nx && travel ? Math.abs((clamped.x - vertex.x) / (nx * travel)) : 1,
      ny && travel ? Math.abs((clamped.y - vertex.y) / (ny * travel)) : 1);
    return { x: vertex.x + nx * travel * allowed, y: vertex.y + ny * travel * allowed };
  }

  function anglePosition(point) {
    if (!point) return null;
    var vertex = anglePoints[0];
    var target = snapGeometryPoint(point);
    if (!vertex) return target;
    if (displayMode() !== 'canvas' && Math.floor(point.y / PAGE_HEIGHT) !== Math.floor(vertex.y / PAGE_HEIGHT)) return null;
    return onAnglePage(target, vertex);
  }

  function drawAnglePreview(raw) {
    angleHover = raw;
    if (!isAngleTool() || app.printing) { angleLayer.replaceChildren(); return; }
    var point = anglePosition(raw);
    var points = point ? anglePoints.concat(point) : anglePoints.slice();
    if (!points.length) { angleLayer.replaceChildren(); return; }
    var [vertex, first, second] = points;
    var style = { lineWidth: app.size, color: app.color, style: app.penStyle };
    if (second && app.shapeKind === 'right-angle') {
      second = rightAngleArm(vertex, first, second);
      points[2] = second;
    }
    showGridMarker(raw && points.at(-1));
    var paths = second ? shapePaths(angleShape(app.shapeKind, points, style)) : first ? [[vertex, first]] : [];
    var loc = paperPosition(vertex.x, vertex.y);
    var all = points.concat(paths.flat());
    var minX = Math.min(...all.map(function (p) { return p.x; })) - 23;
    var maxX = Math.max(...all.map(function (p) { return p.x; })) + 23;
    var minY = Math.min(...all.map(function (p) { return p.y; })) - 23;
    var maxY = Math.max(...all.map(function (p) { return p.y; })) + 23;
    var w = maxX - minX, h = maxY - minY;
    var svg = svgElement('svg', { viewBox: [minX, minY, w, h].join(' '), class: 'angle-preview' });
    svg.style.left = (loc.x + minX - vertex.x) / PAGE_WIDTH * 100 + 'cqw';
    svg.style.top = (loc.y + minY - vertex.y) / PAGE_WIDTH * 100 + 'cqw';
    svg.style.width = w / PAGE_WIDTH * 100 + 'cqw';
    svg.style.height = h / PAGE_WIDTH * 100 + 'cqw';
    paths.forEach(function (path, index) {
      svg.appendChild(svgElement('polyline', { points: path.map(function (p) { return p.x + ',' + p.y; }).join(' '),
        'stroke-width': index ? 1.6 : Math.max(1.6, app.size), class: 'angle-ghost-stroke' }));
    });
    points.forEach(function (p, index) {
      svg.appendChild(svgElement('circle', { cx: p.x, cy: p.y, r: index === 0 ? 5 : 4, class: 'angle-ghost-point' }));
    });
    if (second && Math.hypot(second.x - vertex.x, second.y - vertex.y) >= 8) {
      var a = Math.atan2(first.y - vertex.y, first.x - vertex.x), b = Math.atan2(second.y - vertex.y, second.x - vertex.x);
      var turn = Math.atan2(Math.sin(b - a), Math.cos(b - a)), middle = a + turn / 2;
      var mark = paths[1][0], measureOffset = Math.hypot(mark.x - vertex.x, mark.y - vertex.y) + 18;
      svg.appendChild(svgElement('text', { x: vertex.x + Math.cos(middle) * measureOffset,
        y: vertex.y + Math.sin(middle) * measureOffset, class: 'angle-measure' }, Math.round(Math.abs(turn) * 180 / Math.PI) + '°'));
    }
    angleLayer.replaceChildren(svg);
  }

  function beginAnglePoint(event, point) {
    if (anglePointer !== null || !anglePosition(point)) return;
    anglePointer = event.pointerId;
    canvas.setPointerCapture(event.pointerId);
    drawAnglePreview(point);
  }

  function finishAnglePoint(event) {
    if (anglePointer !== event.pointerId) return false;
    anglePointer = null;
    var point = event.type === 'pointerup' ? anglePosition(getPoint(event, null, true)) : null;
    var [vertex, first] = anglePoints;
    if (point && vertex && first && app.shapeKind === 'right-angle') point = rightAngleArm(vertex, first, point);
    if (point && (!vertex || Math.hypot(point.x - vertex.x, point.y - vertex.y) >= 8)) anglePoints.push(point);
    if (anglePoints.length === 3) {
      var note = currentNote();
      var object = angleShape(app.shapeKind, anglePoints, { lineWidth: app.size, color: app.color, style: app.penStyle });
      checkpoint();
      object.id = makeId();
      object.inkOrder = note.nextInkOrder++;
      note.objects = note.objects.concat(object);
      resetAngleDraft();
      drawAll();
      renderObjects();
      selectInsertedObject(object);
      saveSoon();
    } else {
      document.getElementById('toolHint').textContent = angleInstruction();
      drawAnglePreview(null);
    }
    return true;
  }

  function refreshSettings() {
    settingsFields.forEach(function (field) { document.getElementById(field[0]).checked = app[field[1]]; });
    document.getElementById('quickPolygonAxis').checked = app.rightAngleSnap;
    document.getElementById('quickLineAxis').checked = app.lineAxisLock;
    document.documentElement.dataset.motion = app.interfaceMotion ? 'auto' : 'off';
    document.getElementById('finderKeys').hidden = !app.finderKey;
    refreshPageIntro();
    // One setting, shown where it matters: Select's options, Shapes' options and Settings.
    document.getElementById('quickGridSnap').checked = document.getElementById('selectGridSnap').checked = app.gridSnap;
    document.getElementById('gridDivisions').value = String(app.gridDivisions);
    document.getElementById('gridDivisions').disabled = !app.gridSnap;
    document.getElementById('showSnapMarker').disabled = !app.gridSnap;
    if (!app.gridSnap || !app.showSnapMarker) showGridMarker(null);
    document.getElementById('holdDelay').disabled = !app.holdShape;
    pageSheet.dataset.pageNumbers = String(app.pageNumbers);
    document.querySelectorAll('[data-geometry]').forEach(function (button) { button.hidden = !app.geometry; });
    canvas.style.touchAction = 'none';
    applyFingerMode();
    applyLabs();
    document.getElementById('fingerMode').value = app.fingerMode;
    document.getElementById('labsEnabled').checked = app.labs;
    document.getElementById('labsFeatures').classList.toggle('is-off', !app.labs);
    labFields.forEach(function ([id, key]) { var box = document.getElementById(id); box.checked = app.labChoice[key]; box.disabled = !app.labs; });
    ['palmMode', 'palmDelay'].forEach(function (id) { document.getElementById(id).disabled = !app.palmRejection; });
    document.getElementById('extraStudyTools').hidden = !app.betaTools;
    document.getElementById('algebraTool').hidden = !app.betaTools;
    if (!app.betaTools && reviewCount !== null) { reviewCount = null; renderReviewMasks(); }
  }

  // Fingers scroll and zoom instead of writing unless the setting is Draw.
  function applyFingerMode() { app.penOnly = app.fingerMode !== 'draw'; }
  // A Labs feature is active only while Labs is on; switching Labs off keeps the choices for next time.
  var labFields = [['showBetaTools', 'betaTools'], ['autoRecognition', 'autoRecognition'], ['pdfTextSelect', 'pdfTextSelect'], ['palmRejection', 'palmRejection']];
  function applyLabs() { labFields.forEach(function ([, key]) { app[key] = app.labs && app.labChoice[key]; }); }

  var settingsSearch = document.getElementById('searchSettings');
  var settingsTab = 'all';
  var settingsTabs = Array.from(document.querySelectorAll('[data-settings]'));
  var settingsSections = Array.from(document.querySelectorAll('[data-settings-section]'));
  var settingsExpansion = new Map();

  function showSettingsSection() {
    var query = settingsSearch.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    var tabs = document.querySelector('.settings-index');
    tabs.hidden = false;
    settingsTabs.forEach(function (tab) {
      tab.setAttribute('aria-pressed', String(tab.dataset.settings === settingsTab));
    });
    var matches = 0;
    settingsSections.forEach(function (section) {
      var category = settingsTabs.find(function (tab) { return tab.dataset.settings === section.dataset.settingsSection; });
      var group = category.textContent + ' ' + section.querySelector('legend').textContent;
      var visible = false;
      section.querySelectorAll('.setting-row, button.menu-action, .theme-search-row').forEach(function (row) {
        var description = row.nextElementSibling?.matches('.setting-note') ? row.nextElementSibling : null;
        var disclosure = row.closest('.setting-group')?.querySelector('summary');
        var label = [group, disclosure?.textContent, row.textContent, row.dataset.settingSearch, description?.textContent].join(' ').toLowerCase();
        var match = query.every(function (word) { return label.includes(word); });
        row.hidden = !match;
        if (description) description.hidden = !match;
        visible ||= match;
      });
      section.querySelectorAll('.setting-group').forEach(function (details) {
        if (query.length) {
          if (!settingsExpansion.has(details)) settingsExpansion.set(details, details.open);
          var hasMatch = Boolean(details.querySelector('.setting-row:not([hidden]), button.menu-action:not([hidden])'));
          details.open = hasMatch;
          details.hidden = !hasMatch;
        } else {
          details.hidden = false;
          if (settingsExpansion.has(details)) {
            details.open = settingsExpansion.get(details);
            settingsExpansion.delete(details);
          }
        }
      });
      section.hidden = query.length ? !visible : settingsTab !== 'all' && section.dataset.settingsSection !== settingsTab;
      if (!section.hidden) matches += 1;
    });
    var empty = document.getElementById('settingsNoMatches');
    empty.hidden = matches > 0;
    document.getElementById('resetAllPreferences').hidden = query.length > 0;
    if (!empty.hidden) document.getElementById('settingsPane').scrollTop = 0;
  }

  function openSettings() {
    closePanel();
    refreshSettings();
    updateStorageInfo();
    document.getElementById('defaultLayout').value = app.defaultLayout;
    document.getElementById('defaultFont').value = app.font;
    document.getElementById('defaultTextSize').value = app.textSize;
    document.getElementById('strokeStabilizer').value = app.stabilization;
    document.getElementById('holdDelay').value = app.holdDelay;
    settingsChoices.forEach(function ([id, field]) { document.getElementById(id).value = app[field]; });
    settingsSearch.value = '';
    settingsTab = 'all';
    showSettingsSection();
    document.getElementById('settingsPane').scrollTop = 0;
    studio?.settings();
    document.getElementById('settingsDialog').showModal();
    document.querySelector('[data-settings][aria-pressed="true"]').focus({ preventScroll: true });
  }

  var settingsFields = [['visiblePageNumbers', 'pageNumbers'],
    ['smoothInk', 'smoothing'], ['holdShape', 'holdShape'], ['geometryTools', 'geometry'], ['rememberPage', 'rememberPage'],
    ['dockAutoOpen', 'dockAutoOpen'], ['dockLabels', 'dockLabels'], ['interfaceMotion', 'interfaceMotion'],
    ['pageIntroEnabled', 'pageIntro'], ['finderKeyEnabled', 'finderKey'],
    ['gridSnap', 'gridSnap'], ['showSnapMarker', 'showSnapMarker'],
    ['straightHighlight', 'straightHighlight'], ['rightAngleSnap', 'rightAngleSnap'], ['lineAxisLock', 'lineAxisLock'],
    ['dockOpposite', 'dockOpposite'],
    ['highlightOverlap', 'highlightOverlap'], ['defaultAutoLock', 'defaultAutoLock'], ['exactValues', 'exactValues'], ['mathExamplesEnabled', 'mathExamples']];
  document.getElementById('fingerMode').addEventListener('change', function (event) {
    app.fingerMode = event.target.value; refreshSettings(); savePreferences();
  });
  document.getElementById('labsEnabled').addEventListener('change', function (event) {
    app.labs = event.target.checked; refreshSettings(); refreshToolDocks(); savePreferences();
  });
  labFields.forEach(function ([id, key]) {
    document.getElementById(id).addEventListener('change', function (event) {
      app.labChoice[key] = event.target.checked; refreshSettings(); refreshToolDocks(); savePreferences();
    });
  });
  settingsFields.forEach(function (field) {
    document.getElementById(field[0]).addEventListener('change', function (event) {
      app[field[1]] = event.target.checked;
      if (field[1] === 'defaultAutoLock') app.autoLock = app.defaultAutoLock;
      if (field[1] === 'dockAutoOpen') app.dockOpen = app.dockAutoOpen;
      if (['defaultAutoLock', 'dockOpposite', 'dockLabels', 'dockAutoOpen'].includes(field[1])) {
        refreshToolDocks();
        updatePlacement();
      }
      if (field[1] === 'highlightOverlap') { drawAll(); paintDoubleInk(); }
      if (field[1] === 'exactValues') refreshGraphReadouts();
      if (field[1] === 'mathExamples') applyMathExamples();
      if (field[1] === 'pdfTextSelect') {
        clearPdfTextSelection();
        pdfWords.forEach(function (entry, key) { if (entry.error) pdfWords.delete(key); });
        drawPdfBackgrounds();
      }
      refreshSettings();
      savePreferences();
    });
  });
  document.getElementById('pageLayout').addEventListener('change', function (event) { changePageLayout(event.target.value); });
  bindPanel('currentNoteOptions', 'noteMenu', { beforeOpen: updateNoteMenu });
  window.NotesPenCheck.mount({app, drawInkRegion, penButtonContact});
  var settingsChoices = [['toolbarPosition', 'toolbarChoice'], ['writingHand', 'writingHand'], ['penButtonMode', 'penButtonMode'],
    ['defaultEraser', 'defaultEraser'], ['recognitionPreference', 'recognitionPreference'], ['insertPlacement', 'insertPlacement']];
  settingsChoices.forEach(function ([id, field]) {
    document.getElementById(id).addEventListener('change', function (event) {
      app[field] = event.target.value;
      if (field === 'toolbarChoice' || field === 'writingHand') applyToolbarPlacement();
      refreshToolDocks();
      placePanel();
      updatePlacement();
      savePreferences();
    });
  });
  settingsSearch.addEventListener('input', function () {
    document.getElementById('settingsPane').scrollTop = 0;
    showSettingsSection();
  });
  document.getElementById('clearSettingsSearch').addEventListener('click', function () {
    settingsSearch.value = '';
    settingsSearch.dispatchEvent(new Event('input'));
    settingsSearch.focus();
  });
  // 5.41: in "All settings" the list marks the category you are reading, so a long page still says where you are.
  (function () {
    var frame = 0;
    function spy() {
      frame = 0;
      var pane = document.querySelector('.settings-pane');
      if (!pane) return;
      var reading = settingsTab === 'all' && !settingsSearch.value.trim();
      var current = null;
      if (reading) {
        var line = pane.getBoundingClientRect().top + 28;
        settingsSections.forEach(function (section) {
          if (!section.hidden && section.getBoundingClientRect().top <= line) current = section.dataset.settingsSection;
        });
        current = current || settingsSections.find(function (section) { return !section.hidden; })?.dataset.settingsSection;
      }
      settingsTabs.forEach(function (tab) {
        if (reading && tab.dataset.settings === current) tab.setAttribute('aria-current', 'location');
        else tab.removeAttribute('aria-current');
      });
    }
    var queue = function () { if (!frame) frame = requestAnimationFrame(spy); };
    document.getElementById('settingsDialog').addEventListener('scroll', queue, { capture: true, passive: true });
    settingsSearch.addEventListener('input', queue);
    settingsTabs.forEach(function (tab) { tab.addEventListener('click', queue); });
    document.getElementById('settingsDialog').addEventListener('toggle', queue, true);
    new MutationObserver(queue).observe(document.getElementById('settingsDialog'), { attributes: true, attributeFilter: ['open'] });
  })();
  settingsTabs.forEach(function (button) {
    button.addEventListener('click', function () {
      settingsTab = button.dataset.settings;
      settingsSearch.value = '';
      document.querySelector('.settings-body').scrollTop = 0;
      var settingsPane=document.querySelector('.settings-pane');if(settingsPane)settingsPane.scrollTop=0;
      showSettingsSection();
      // the new category's settings fade in, so the switch reads as a change of page, not a flicker.
      if (settingsPane) window.NotesMotion?.reveal(settingsPane);
    });
  });
  document.getElementById('defaultLayout').addEventListener('change', function (event) { app.defaultLayout = event.target.value; savePreferences(); });
  document.getElementById('defaultFont').addEventListener('change', function (event) { app.font = event.target.value; savePreferences(); });
  document.getElementById('topSettings').addEventListener('click', openSettings);
  document.getElementById('openSaveSettings').addEventListener('click', function () {
    openSettings();
    var account = document.querySelector('[data-settings="account"]');
    account.click();
    account.focus({ preventScroll: true });
  });
  document.getElementById('backupFromSettings').addEventListener('click', backupNotes);
  document.getElementById('gridDivisions').addEventListener('change', function (event) {
    app.gridDivisions = window.MathpadPaperGrid.divisions(Number(event.target.value));
    savePreferences();
  });
  [['quickGridSnap', 'gridSnap'], ['selectGridSnap', 'gridSnap'], ['quickPolygonAxis', 'rightAngleSnap'], ['quickLineAxis', 'lineAxisLock']].forEach(function ([id, field]) {
    document.getElementById(id).addEventListener('change', function (event) {
      app[field] = event.target.checked;
      refreshSettings();
      savePreferences();
    });
  });
  document.getElementById('holdDelay').addEventListener('change', function (event) {
    app.holdDelay = Number(event.target.value);
    savePreferences();
  });
  document.getElementById('strokeStabilizer').addEventListener('change', function (event) {
    app.stabilization = event.target.value;
    savePreferences();
  });
  document.getElementById('defaultTextSize').addEventListener('change', function (event) {
    app.textSize = boundedNumber(event.target.valueAsNumber, 10, 72, app.textSize);
    event.target.value = app.textSize;
    savePreferences();
  });
  document.getElementById('openGuide').addEventListener('click', function () {
    closePanel();
    document.getElementById('guideDialog').showModal();
  });
  var guideTabs = Array.from(document.querySelectorAll('[data-guide]'));
  // The guide's sections are tabs: one Tab stop, arrow keys, Home and End move between them.
  function showGuideTab(button, focus) {
    guideTabs.forEach(function (tab) {
      var active = tab === button, pane = document.getElementById(tab.dataset.guide), opening = active && pane.hidden;
      tab.setAttribute('aria-selected', String(active));
      tab.tabIndex = active ? 0 : -1;
      pane.hidden = !active;
      if (opening) window.NotesMotion?.reveal(pane, 4, 180);   // the new section settles in (8.6)
    });
    if (focus) button.focus();
  }
  guideTabs.forEach(function (button, index) {
    button.addEventListener('click', function () { showGuideTab(button); });
    button.addEventListener('keydown', function (event) {
      var next = { ArrowRight: index + 1, ArrowLeft: index - 1, Home: 0, End: guideTabs.length - 1 }[event.key];
      if (next === undefined) return;
      event.preventDefault();
      showGuideTab(guideTabs[(next + guideTabs.length) % guideTabs.length], true);
    });
  });
  document.getElementById('toolbarDelete').addEventListener('click', deleteSelection);
  document.getElementById('toolbarConvert').addEventListener('click', function () { openConversion(); });
  document.getElementById('selectionReadMath').addEventListener('click', function () { openConversion(true); });
  document.getElementById('selectionDifferentiate').addEventListener('click', function () {
    var object = singleSelectedObject();
    if (object?.type === 'math') openMathActions(object, objectBounds(object), 'differentiate');
  });
  document.getElementById('selectionPlot').addEventListener('click', function () {
    var object = singleSelectedObject();
    if (object?.type === 'math') plotEquation(object);
  });
  document.getElementById('selectionEdit').addEventListener('click', openSelectionEditor);
  document.getElementById('toolbarMath').addEventListener('click', function () {
    var object = singleSelectedObject();
    if (object?.type === 'math') openMathActions(object, objectBounds(object));
  });
  bindPanel('mathMenuToggle', 'mathMenu', { above: true, center: true });
  document.getElementById('openMathActions').addEventListener('click', function () {
    closePanel(true);
    var object = singleSelectedObject();
    openMathActions(object?.type === 'math' ? object : null, app.selection.rect);
  });
  document.getElementById('selectionCopy').addEventListener('click', function () { copySelection(false); });
  document.getElementById('selectionCut').addEventListener('click', function () { copySelection(true); });
  document.getElementById('selectionPaste').addEventListener('click', pasteSelection);
  document.getElementById('newCanvas').addEventListener('click', function () { closePanel(true); createNote('canvas'); });

  canvas.addEventListener('pointerdown', beginStroke);
  canvas.addEventListener('pointermove', moveStroke);
  canvas.addEventListener('pointerup', endStroke);
  canvas.addEventListener('pointercancel', endStroke);
  canvas.addEventListener('lostpointercapture', function (event) {
    if (event.pointerId === app.activePointerId || event.pointerId === pdfTextSelection?.pointer || event.pointerId === anglePointer) {
      endStroke({ pointerId: event.pointerId, type: 'pointercancel' });
    }
  });
  pageSheet.addEventListener('pointerdown', function (event) {
    if (event.target === canvas || app.activePointerId !== null) return;
    if (isPenButtonHeld(event)) {
      beginStroke(event);
      if (event.pointerId === app.activePointerId) event.stopPropagation();
    }
  }, true);
  pageSheet.addEventListener('contextmenu', function (event) {
    if (!event.target.isContentEditable) event.preventDefault();
  });

  var lastScroll = 0, lastHorizontalScroll = 0, scrollFrame = 0;
  function paintScrolledPages() {
    scrollFrame = 0;
    if (app.printing || !canvasScroller.clientHeight) return;
    var top = canvasScroller.scrollTop, left = canvasScroller.scrollLeft, layout = displayMode();
    var previousTop = lastScroll, previousLeft = lastHorizontalScroll;
    lastScroll = top;
    lastHorizontalScroll = left;
    // A page glide (5.42) is the app scrolling, not you: it must not add a page at the end (5.42.1).
    if (!app.readOnly && !paperViewport.previewing && !zoomPinActive() && !pageGlideFrame) {
      if (layout === 'vertical' && top > previousTop &&
          top + canvasScroller.clientHeight >= canvasScroller.scrollHeight - 180) extendCanvas();
      if (layout === 'book' && left > previousLeft &&
          left + canvasScroller.clientWidth >= canvasScroller.scrollWidth - 3) extendCanvas();
    }
    updatePagePosition(true);
    if (textEdit) scheduleTextLayout();
    if (placement) updatePlacement();
    if (layout === 'canvas') return;
    // The browser moves the already painted paper. Only refresh tiles when pages enter
    // or leave the viewport, or when their content or size changes elsewhere.
    var pages = visiblePageIndices();
    if (!samePages(paintedPdfPages, pages)) drawPdfBackgrounds(pages);
    if (!samePages(inkRenderer.paintedPages, pages)) drawAll();
  }
  canvasScroller.addEventListener('scroll', function () {
    if (!scrollFrame) scrollFrame = requestAnimationFrame(paintScrolledPages);
  }, { passive: true });
  var lastPageWidth = pageSheet.clientWidth, lastBoardSize = null;
  function keepCanvasCentre() {
    var width = canvasScroller.clientWidth, height = canvasScroller.clientHeight;
    if (!width || !height || displayMode() !== 'canvas' || app.printing) { lastBoardSize = null; return; }
    var old = lastBoardSize;
    lastBoardSize = { width: width, height: height };
    if (!old || (old.width > old.height) === (width > height)) return;
    // The world point in the middle of the display stays in the middle through a rotation.
    app.camera.x += (old.width - width) / (2 * app.camera.zoom);
    app.camera.y += (old.height - height) / (2 * app.camera.zoom);
    cameraDirty = true;
    requestCameraUpdate();
    saveCameraAfterPan();
  }
  var canvasLayout = new ResizeObserver(function () {
    if (paperViewport.previewing) return;
    ensureScrollRoom();
    keepCanvasCentre();
    var width = pageSheet.clientWidth;
    if (!width) return;
    if (zoomPinActive()) {
      // A zoom in progress: keep the point under the fingers, not the proportional scroll below (5.23.6).
      pinToAnchor();
    } else if (lastPageWidth && !app.printing && width !== lastPageWidth) {
      bookTurn?.cancel();
      if (displayMode() === 'book') {
        canvasScroller.scrollTop = 0;
        canvasScroller.scrollLeft = canvasScroller.scrollLeft * width / lastPageWidth;
      } else if (displayMode() === 'vertical') {
        canvasScroller.scrollTop = canvasScroller.scrollTop * width / lastPageWidth;
      }
    }
    lastPageWidth = width;
    rememberViewportScroll();
    queueInkFrame();
    drawPdfBackgrounds();
    objectsLayer.querySelectorAll('.graph-plot').forEach(updateGraphLabels);
    if (textEdit) scheduleTextLayout();
    if (app.selection.rect && !app.selectionGesture && !app.selectionDrawing) {
      app.selection.rect = selectionBounds();
      if (app.selection.rect) updateSelectionFrame(app.selection.rect);
      else renderSelectionOverlay();
    }
    updatePagePosition();
  });
  canvasLayout.observe(pageSheet);
  canvasLayout.observe(canvasScroller);
  function finishPaperNavigation() {
    commitLiveZoom();
    stopBoardMotion();
    resetPaperContacts();
  }
  window.addEventListener('blur', finishPaperNavigation);
  window.matchMedia('(orientation: portrait)').addEventListener('change', finishPaperNavigation);
  window.addEventListener('resize', function () {
    var before = app.toolbarPosition;
    applyToolbarPlacement();
    if (app.toolbarPosition !== before) refreshToolDocks(); // rotating the laptop moves an automatic toolbar
    placePanel(); updatePlacement(); placeSideDock();
  });
  window.addEventListener('pagehide', function () { finishTextEdit(); rememberNoteView(currentNote()); if (app.saveTimer) saveNow(); });
  document.addEventListener('visibilitychange', function () { if (document.hidden && app.saveTimer) saveNow(); });
  pageSheet.addEventListener('click', function (event) {
    if (app.tool !== 'text' || event.target !== canvas || event.pointerType === 'touch' && app.penOnly) return;
    var point = getPoint(event, null, true);
    if (point) {
      closePanel();
      addTextAt(point.x, point.y);
    }
  });

  document.querySelectorAll('[data-tool]').forEach(function (button) {
    button.addEventListener('click', function () { closePanel(); setTool(button.dataset.tool); });
  });
  document.querySelectorAll('.color-swatch').forEach(function (button) {
    button.addEventListener('click', function () { setColor(button.dataset.color); });
  });
  document.getElementById('customColor').addEventListener('input', function (event) { setColor(event.target.value); });
  document.getElementById('strokeSize').addEventListener('input', function (event) {
    if (app.inkTool === 'highlighter') app.highlightWidth = event.target.valueAsNumber;
    else app.size = event.target.valueAsNumber;
    updateInkColour();
  });
  document.getElementById('strokeSize').addEventListener('change', savePreferences);
  document.getElementById('highlightOpacity').addEventListener('input', function (event) {
    app.highlightOpacity = event.target.valueAsNumber;
    updateInkColour();
  });
  document.getElementById('highlightOpacity').addEventListener('change', savePreferences);
  document.querySelectorAll('[data-ink-tool]').forEach(function (button) {
    button.addEventListener('click', function () { setTool(button.dataset.inkTool); placePanel(); });
  });
  document.getElementById('penStyle').addEventListener('change', function (event) {
    app.penStyle = event.target.value;
    updateInkColour();
    savePreferences();
  });
  document.querySelectorAll('[data-erase-tool]').forEach(function (button) {
    button.addEventListener('click', function () { setTool(button.dataset.eraseTool); placePanel(); });
  });
  document.getElementById('eraserSize').addEventListener('input', function (event) {
    var width = event.target.valueAsNumber;
    if (app.tool === 'eraser') app.precisionEraserWidth = width;
    else app.strokeEraserWidth = width;
    updateEraserDock();
  });
  document.getElementById('eraserSize').addEventListener('change', savePreferences);
  document.getElementById('eraserBrush').addEventListener('change', function (event) {
    app.eraserBrush = event.target.value;
    updateEraserDock();
    savePreferences();
  });
  bindPanel('shapeMenuToggle', 'shapeMenu', { above: true, center: true });
  bindToolDock('inkMenuToggle', function () {
    return app.tool === 'highlighter' && !studioPrefs.dock.includes('highlight') ? 'highlighter' : 'pen';
  });
  bindToolDock('eraserMenuToggle', function () { return toolDockFor(app.tool) === 'eraserMenu' ? app.tool : app.defaultEraser; });
  bindToolDock('selectMenuToggle', function () { return 'select'; });
  document.querySelectorAll('button[data-select-mode]').forEach(function (button) {
    button.addEventListener('click', function () {
      app.selectMode = button.dataset.selectMode;
      clearPdfTextSelection();
      if (app.selectMode === 'object') drawPdfBackgrounds();
      refreshToolDocks();
      renderSelectionOverlay();
    });
  });
  document.getElementById('selectAutoLock').addEventListener('change', function (event) {
    app.autoLock = event.target.checked;
  });
  bindPanel('folderMenuToggle', 'folderMenu', { beforeOpen: renderFolderControls });
  bindPanel('addMenuToggle', 'addMenu', { start: true });
  bindPanel('noteMenuToggle', 'notebookMenu', { start: true });
  bindPanel('pagePosition', 'pageMenu', { above: false, beforeOpen: buildPageMenu });
  document.querySelectorAll('[data-shape]').forEach(function (button) {
    button.addEventListener('click', function () {
      app.shapeKind = button.dataset.shape;
      resetAngleDraft();
      setTool('shape');
      closePanel(true);
    });
  });
  document.getElementById('insertImage').addEventListener('click', function () {
    closePanel(true);
    document.getElementById('imageFileInput').click();
  });
  document.addEventListener('pointerdown', function (event) {
    if (!app.activePanel) return;
    if (!app.activePanel.panel.contains(event.target) && !app.activePanel.anchor.contains(event.target)) closePanel();
  }, true);

  document.getElementById('newNote').addEventListener('click', function () { closePanel(); createNote(); });
  document.getElementById('addFolder').addEventListener('click', function () { openFolderDialog(null); });
  document.getElementById('pagePaper').addEventListener('change', function (event) { setPageOption('paper', event.target.value); });
  document.getElementById('bookmarkPage').addEventListener('click', function () {
    setPageOption('bookmarked', this.getAttribute('aria-pressed') !== 'true');
  });
  document.getElementById('renameNote').addEventListener('click', function () {
    var note = menuNote();
    closePanel();
    activateNote(note);
    if (document.body.classList.contains('gallery-open')) studio.enter();
    if (app.drawerOpen) setDrawerOpen(false);
    beginTitleEdit();
  });
  document.getElementById('pinNote').addEventListener('click', function () {
    var note = menuNote();
    note.pinned = !note.pinned;
    updateNoteMenu();
    renderNotes();
    saveSoon(note);
  });

  document.getElementById('deleteNote').addEventListener('click', function () { var note = menuNote(); closePanel(true); deleteNote(note); });
  document.getElementById('deletePage').addEventListener('click', function () { closePanel(true); deleteVisiblePage(); });
  document.getElementById('clearPage').addEventListener('click', function () { closePanel(true); clearPage(); });
  document.getElementById('addPage').addEventListener('click', function () {
    closePanel(true);
    var index = Math.ceil(currentNote().pageHeight / PAGE_HEIGHT);
    if (extendCanvas(true)) jumpToPage(index);
  });
  document.getElementById('importPdf').addEventListener('click', function () {
    closePanel(true);
    secondPdfTarget = false;
    pdfInsertTarget = null;
    document.getElementById('pdfFileInput').click();
  });
  function draggedFiles(event) {
    return Array.from(event.dataTransfer?.types || []).includes('Files');
  }

  // Only the writing surface inserts a file. Other file drops must not navigate away.
  document.addEventListener('dragover', function (event) { if (draggedFiles(event)) event.preventDefault(); });
  document.addEventListener('drop', function (event) { if (draggedFiles(event)) event.preventDefault(); });
  canvasScroller.addEventListener('dragover', function (event) {
    if (!draggedFiles(event)) return;
    event.preventDefault();
    var canImport = displayMode() !== 'canvas' && !document.getElementById('importPdf').disabled;
    event.dataTransfer.dropEffect = canImport ? 'copy' : 'none';
    canvasScroller.classList.toggle('pdf-drop-ready', canImport);
  });
  canvasScroller.addEventListener('dragleave', function (event) {
    if (!canvasScroller.contains(event.relatedTarget)) canvasScroller.classList.remove('pdf-drop-ready');
  });
  canvasScroller.addEventListener('drop', async function (event) {
    canvasScroller.classList.remove('pdf-drop-ready');
    if (!draggedFiles(event)) return;
    event.preventDefault();
    var files = Array.from(event.dataTransfer.files).filter(function (file) {
      return file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
    });
    if (!files.length) { showToast('Drop a PDF file to insert pages.', 'hint'); return; }
    if (displayMode() === 'canvas') { showToast('Open a notebook with pages to insert PDF pages.', 'hint'); return; }
    var note = currentNote(), index = app.pageIndex;
    for (var file of files) {
      var before = Object.keys(note.pdfPages).length;
      var inserted = await importPdfFile(file, { into: note, at: index });
      if (!inserted) break;
      index += Object.keys(note.pdfPages).length - before;
    }
  });
  document.getElementById('insertPdfHere').addEventListener('click', function () {
    closePanel(true);
    pdfInsertTarget = { into: currentNote(), at: app.pageIndex };
    secondPdfTarget = false;
    document.getElementById('pdfFileInput').click();
  });
  document.getElementById('pdfFileInput').addEventListener('cancel', function () {
    pdfInsertTarget = null;
    secondPdfTarget = false;
  });
  document.getElementById('pdfFileInput').addEventListener('change', function (event) {
    var second = secondPdfTarget, destination = pdfInsertTarget;
    secondPdfTarget = false;
    pdfInsertTarget = null;
    importPdfFile(event.target.files[0], destination || { second: second, folder: second ? currentNote().folder : undefined });
  });
  document.getElementById('imageFileInput').addEventListener('change', function (event) {
    addImageFile(event.target.files[0]);
    event.target.value = '';
  });
  document.getElementById('backupNotes').addEventListener('click', function () { closePanel(true); backupNotes(); });
  document.getElementById('restoreFromFile')?.addEventListener('click', function () { document.getElementById('backupFileInput').click(); });
  document.getElementById('backupFileInput')?.addEventListener('change', function (event) { restoreFromFile(event.target.files[0]); event.target.value = ''; });
  document.getElementById('printNote').addEventListener('click', async function () {
    var note = menuNote();
    closePanel(); finishTextEdit();
    if (note !== currentNote()) activateNote(note);
    if (document.body.classList.contains('gallery-open')) studio.enter();
    if (app.drawerOpen) setDrawerOpen(false);
    if (preparingPrint) return;
    if (!lastPdfPage(note)) { window.print(); return; }
    preparingPrint = note;
    showToast('Preparing the PDF pages…', 'hint');
    try {
      var missing = await loadAllPdfPages(note);
      if (note !== currentNote() || document.body.classList.contains('gallery-open')) return;
      if (missing) {
        showToast('Could not prepare '+missing+(missing === 1 ? ' page' : ' pages')+'. Printing cancelled to avoid blank pages. Try again.');
        return;
      }
      window.print();
    } finally {
      preparingPrint = null;
      if (!app.printing) queuePdfFrame();
    }
  });
  // Ctrl+P and ⌘P go through the same preparation as the menu item, so PDF pages are never left out.
  document.addEventListener('keydown', function (event) {
    if (!(event.ctrlKey || event.metaKey) || event.altKey || event.key.toLowerCase() !== 'p') return;
    if (document.body.classList.contains('gallery-open') || !lastPdfPage(currentNote())) return;
    event.preventDefault();
    app.noteMenuId = currentNote().id;
    document.getElementById('printNote').click();
  });
  // Printing and Save as PDF: one notebook page per sheet. The pages are stacked on screen with a gap between them and
  // everything on them (ink, objects, PDF pages) is positioned in that stack, so each sheet is made exactly as tall as one
  // page plus its gap and the stack is scaled to fit the sheet. Every page then starts at the top of its own sheet instead of
  // running on to the next one (5.16). Runs for every print, including the browser's own Print command.
  var printStyle = null;
  function preparePrint() {
    removePrintStyle();
    if (document.body.classList.contains('gallery-open')) return;
    var note = currentNote(); if (!note || note.layout === 'canvas') return;
    // One notebook page per sheet, whatever paper is chosen and however the notebook is laid out on screen: the page stack is
    // sized so that one page plus its gap is exactly one sheet tall (100vh is the sheet's height in print), and the sheet
    // keeps the page margins at zero. Everything on a page scales with its width, as it does on narrower screens.
    var period = (PAGE_HEIGHT + PAGE_GAP) / NotesPaperGeometry.logicalWidth(note);
    printStyle = document.createElement('style');
    printStyle.textContent = '@media print {' +
      '@page { margin: 0; }' +
      'html, body, .app-shell, .main-shell, .workspace, .canvas-scroller { width: 100% !important; min-width: 0 !important; margin: 0 !important; padding: 0 !important; height: auto !important; }' +
      '.canvas-scroller .page-sheet { width: min(100vw, calc(100vh / ' + period.toFixed(5) + ')) !important; max-width: none !important; margin: 0 auto !important; --paged-width: min(100vw, calc(100vh / ' + period.toFixed(5) + ')) !important; }' +
      // The print engine drops the imported PDF page underneath a canvas drawn over it, so a page with writing came out as the
      // writing alone. Multiplying the ink and highlighter layers onto the page keeps both (5.23.1).
      '#inkCanvas .paper-tile, #markerCanvas .paper-tile { mix-blend-mode: multiply !important; }' +
      '}';
    document.head.appendChild(printStyle);
  }
  function removePrintStyle() { if (printStyle) { printStyle.remove(); printStyle = null; } }

  // Every page of a PDF notebook, loaded and ready to draw. A page that fails to decode falls back to the plainly loaded
  // image, and a page that still cannot be prepared is reported instead of printing blank without a word (5.21).
  async function loadAllPdfPages(note) {
    setPdfOwner(note);
    var cache = app.pdfCache;
    var missing = Object.values(note.pdfPages || {});
    // Limit retries as well as the first pass to three concurrent decodes.
    for (var attempt = 0; attempt < 2 && missing.length; attempt++) {
      var queue = missing, next = 0;
      var work = async function () {
        while (cache === app.pdfCache && note === currentNote() && next < queue.length) {
          await readRaster(queue[next++]);
        }
      };
      await Promise.all([work(), work(), work()]);
      missing = queue.filter(function (key) { return !cache[key]?.naturalWidth; });
    }
    return missing.length;
  }

  var titleAtStart='';
  function beginTitleEdit() {
    titleAtStart=currentNote().title;
    if (app.readOnly) return;
    var display = document.getElementById('displayTitle');
    closePanel(); display.hidden = true; titleInput.hidden = false;
    titleInput.focus(); titleInput.select();
  }
  document.getElementById('displayTitle').addEventListener('click', beginTitleEdit);
  titleInput.addEventListener('input', function () {
    currentNote().title = titleInput.value;
    renderNotes();
    saveSoon();
  });
  titleInput.addEventListener('blur', function () {
    titleInput.value = noteName(currentNote()); titleInput.hidden = true;
    var display = document.getElementById('displayTitle'); display.hidden = false; display.textContent = titleInput.value;
    if (!document.body.classList.contains('gallery-open')) document.title=titleInput.value+' · _notes';
  });
  titleInput.addEventListener('keydown', function (event) {
    if(event.key==='Escape'){currentNote().title=titleAtStart;renderNotes();saveSoon();}
    if (event.key === 'Enter' || event.key === 'Escape') {titleInput.blur();document.getElementById('displayTitle').focus();}
  });
  searchInput.addEventListener('input', renderNotes);
  document.getElementById('folderFilter').addEventListener('change', function (event) {
    app.folderFilter = event.target.value;
    renderFolderControls();
    renderNotes();
  });
  document.getElementById('newFolder').addEventListener('click', function () { openFolderDialog(null); });
  document.getElementById('renameFolder').addEventListener('click', function () {
    var folder = app.folders.find(function (item) { return item.name === app.folderFilter; });
    if (folder && folder.name !== DEFAULT_FOLDER) openFolderDialog(folder);
  });
  document.getElementById('deleteFolder').addEventListener('click', function () { closePanel(true); deleteFolder(); });
  document.getElementById('folderName').addEventListener('input', function (event) { event.target.setCustomValidity(''); });
  document.getElementById('folderForm').addEventListener('submit', saveFolder);
  document.querySelectorAll('[data-close-dialog]').forEach(function (button) {
    button.addEventListener('click', function () { button.closest('dialog').close(); });
  });
  document.getElementById('noteFolder').addEventListener('change', function (event) {
    var note = menuNote();
    note.folder = event.target.value || DEFAULT_FOLDER;
    renderNotes();
    saveSoon(note);
  });
  document.getElementById('noteTags').addEventListener('input', function (event) {
    var note = menuNote();
    note.tags = event.target.value.split(',').map(function (tag) { return tag.trim().slice(0, 28); }).filter(Boolean).slice(0, 12);
    renderNotes();
    saveSoon(note);
  });
  document.getElementById('gridSelect').addEventListener('change', function (event) { setGrid(event.target.value, menuNote()); });

  document.getElementById('insertEquation').addEventListener('click', function () { closePanel(); if (studyDialog.open) studyDialog.close(); openEquationDialog(); });
  document.getElementById('closeEquation').addEventListener('click', closeEquationDialog);
  document.getElementById('cancelEquation').addEventListener('click', closeEquationDialog);
  document.getElementById('deleteEquation').addEventListener('click', function () {
    var id = app.equationEditId;
    closeEquationDialog();
    deleteMathObject(id, 'Equation');
  });
  document.getElementById('confirmEquation').addEventListener('click', insertEquationFromEditor);
  equationDialog.addEventListener('close', function () { app.equationEditId = null; clearTimeout(previewTimer); });
  equationFormat.addEventListener('change', changeEquationFormat);
  equationInput.addEventListener('input', queueEquationPreview);
  equationInput.addEventListener('keydown', function (event) {
    if (event.key !== 'Enter' || event.isComposing || event.shiftKey) return;
    if (equationMode === 'plain' || event.ctrlKey || event.metaKey) {
      event.preventDefault();
      insertEquationFromEditor();
    }
  });
  var graphExpression = document.getElementById('graphExpression');
  buildMathPalette('graphPalette', graphExpression, 'graph', queueGraphPreview);
  foldKeypad('graphPalette');
  document.getElementById('openGraph').addEventListener('click', function () { closePanel(); if (studyDialog.open) studyDialog.close(); openGraphDialog(); });
  document.getElementById('closeGraph').addEventListener('click', closeGraphDialog);
  document.getElementById('cancelGraph').addEventListener('click', closeGraphDialog);
  document.getElementById('deleteGraph').addEventListener('click', function () {
    var id = app.graphEditId;
    closeGraphDialog();
    deleteMathObject(id, 'Graph');
  });
  document.getElementById('insertGraph').addEventListener('click', addOrUpdateGraph);
  graphDialog.addEventListener('close', function () {
    app.graphEditId = null;
    graphEditSpec = null;
    clearTimeout(graphPreviewTimer);
  });
  graphDialog.querySelectorAll('input').forEach(function (input) {
    input.addEventListener('input', function () {
      updateGraphBoundsControls();
      if (input.dataset.parameter) input.nextElementSibling.textContent = Number(input.value).toFixed(1);
      queueGraphPreview();
    });
  });
  graphExpression.addEventListener('keydown', function (event) {
    if (event.key === 'Enter') addOrUpdateGraph();
  });
  // Starting points for the graph editor (8.8): one function, a trig curve, two curves to compare, a circle and an asymptote.
  ['x^2 - 4', 'sin(x)', 'x^2; x + 2', 'x^2 + y^2 = 9', '1/x'].forEach(function (text) {
    var chip = document.createElement('button');
    chip.type = 'button'; chip.className = 'example-chip'; chip.textContent = readableMaths(text);
    chip.setAttribute('aria-label', 'Plot ' + text);
    chip.addEventListener('click', function () {
      if (graphExpression.readOnly) return;
      graphExpression.value = text;
      graphExpression.dispatchEvent(new Event('input', { bubbles: true }));
      graphExpression.focus({ preventScroll: true });
    });
    document.getElementById('graphExamples').appendChild(chip);
  });
  document.getElementById('graphExamples').appendChild(examplesDismiss());

  sidebarToggle.addEventListener('click', toggleSidebar);
  window.addEventListener('beforeprint', function () {
    app.printing = true;
    setCanvasHeight(currentNote().pageHeight);
    positionNoteObjects();
    drawAll();
    preparePrint();
  });
  // The browser can rebuild its print preview from the page after this event (when you change the paper size or margins in the
  // preview), so the print state is kept until you use the page again; putting the screen view back at once left that
  // preview with only the pages near the screen drawn and the print sizing gone (5.21).
  var printWaiting = false;
  function endPrint() {
    if (!printWaiting) return;
    printWaiting = false;
    ['pointerdown', 'pointermove', 'keydown', 'touchstart', 'wheel'].forEach(function (type) { window.removeEventListener(type, endPrint, true); });
    clearTimeout(endPrint.timer);
    removePrintStyle();
    app.printing = false;
    setCanvasHeight(currentNote().pageHeight);
    positionNoteObjects();
    drawAll();
  }
  window.addEventListener('afterprint', function () {
    if (!app.printing || printWaiting) return;
    printWaiting = true;
    // Ignore the events that follow the dialog closing for a moment, then end print state on the next real use.
    setTimeout(function () {
      if (!printWaiting) return;
      ['pointerdown', 'pointermove', 'keydown', 'touchstart', 'wheel'].forEach(function (type) { window.addEventListener(type, endPrint, true); });
    }, 600);
    endPrint.timer = setTimeout(endPrint, 180000);
  });
  document.getElementById('collapseSidebar').addEventListener('click', toggleSidebar);
  sidebarVeil.addEventListener('click', function () { setDrawerOpen(false, true); });
  drawerLayout.addEventListener('change', function () { setDrawerOpen(false); });
  document.getElementById('undo').addEventListener('click', function () { revertHistory(app.undoStack, app.redoStack); });
  document.getElementById('redo').addEventListener('click', function () { revertHistory(app.redoStack, app.undoStack); });

  document.addEventListener('keydown', function (event) {
    if (document.querySelector('dialog[open]') || document.body.classList.contains('gallery-open') || app.readOnly) return;
    if (placement && (event.key === 'Escape' || event.key === 'Enter' && event.target === canvasScroller)) {
      event.preventDefault();
      if (event.key === 'Escape') cancelPlacement();
      else confirmPlacement();
      return;
    }
    if (event.key === 'Escape' && app.activePanel) { closePanel(true); return; }
    if (event.key === 'Escape' && app.drawerOpen) { setDrawerOpen(false, true); return; }
    if (event.key === 'Escape' && event.target.closest('#activeToolDock')) {
      event.preventDefault();
      closeSubdock();
      return;
    }
    if (event.target.isContentEditable || event.target.closest('input, textarea, select')) return;
    if (!event.altKey && !event.ctrlKey && !event.metaKey && !app.activePanel && !app.drawing && !app.drawerOpen) {
      if (!event.shiftKey && /^[1-4]$/.test(event.key) && !placement && !app.drag && !app.selectionGesture) {
        event.preventDefault();
        if (!event.repeat) studio.choosePen(Number(event.key)-1);
        return;
      }
      var tool = { p: 'pen', v: 'select', h: 'highlighter', e: event.shiftKey ? (app.defaultEraser === 'eraser' ? 'stroke-eraser' : 'eraser') : app.defaultEraser, t: 'text' }[event.key.toLowerCase()];
      if (tool) { event.preventDefault(); setTool(tool); }
    }
    if (event.key === 'Escape' && isAngleTool() && anglePoints.length) {
      resetAngleDraft();
      document.getElementById('toolHint').textContent = angleInstruction();
      return;
    }
    if (event.key === 'Escape' && pdfTextSelection) { clearPdfTextSelection(); return; }
    if (event.key === 'Delete' && app.tool === 'select') deleteSelection();
    if (app.tool === 'select' && (event.ctrlKey || event.metaKey)) {
      var letter = event.key.toLowerCase();
      if (['c', 'x'].includes(letter) && app.selection.rect) {
        event.preventDefault();
        copySelection(letter === 'x');
      } else if (letter === 'v' && noteClipboard) {
        event.preventDefault();
        pasteSelection();
      }
    }
    if (event.key === 'Escape' && !app.selection.rect && app.dockOpen && toolDockFor(app.tool)) {
      app.dockOpen = false;
      refreshToolDocks();
    }
    if (event.key === 'Escape' && app.selection.rect && app.tool === 'select') {
      app.selection = { strokeIds: [], objectIds: [], rect: null };
      renderSelectionOverlay();
    }
    if (event.key === '/') {
      event.preventDefault();
      studio.home({search:true});
    }
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') {
      event.preventDefault();
      document.getElementById(event.shiftKey ? 'redo' : 'undo').click();
    }
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'y') {
      event.preventDefault();
      document.getElementById('redo').click();
    }
  });

  function decorateSelect(select, kind) {
    if (!select || select.classList.contains('visual-select') ||
        !window.CSS?.supports('appearance', 'base-select') || !CSS.supports('selector(select::picker(select))')) return;
    select.classList.add('visual-select');
    var display = document.createElement('button');
    display.type = 'button';
    display.appendChild(document.createElement('selectedcontent'));
    select.prepend(display);
    Array.from(select.options).forEach(function (option) {
      var value = option.value;
      var label = document.createElement('span');
      label.textContent = option.text;
      label.className = 'visual-option-label';
      option.value = value;
      option.replaceChildren(label);
      if (kind === 'font') {
        label.dataset.font = value;
        return;
      }
      if (kind === 'pen') {
        var sample = svgElement('svg', { viewBox: '0 0 40 16', class: 'pen-option-sample', 'aria-hidden': 'true',
          'data-pen': value });
        sample.appendChild(svgElement('path', { d: 'M3 12C11 12 12 4 19 5s9 8 18 1' }));
        option.prepend(sample);
        return;
      }
      var glyph = document.createElement('span');
      glyph.className = 'visual-option-sample';
      glyph.dataset.preview = kind;
      glyph.dataset.value = value || 'default';
      glyph.setAttribute('aria-hidden', 'true');
      if (kind === 'text-style') glyph.textContent = 'Aa';
      if (kind === 'list') glyph.textContent = ({ none: '–', bullet: '•', number: '1.' })[value];
      if (kind === 'format') glyph.textContent = value === 'exact' ? '√2' : '1.41';
      if (kind === 'angle-unit') glyph.textContent = value === 'deg' ? '°' : 'π';
      if (kind === 'align') {
        var lines = svgElement('svg', { viewBox: '0 0 24 18', class: 'align-option-sample' });
        var positions = { left: [4, 14], center: [7, 17], right: [10, 20], justify: [4, 20] }[value];
        lines.appendChild(svgElement('path', { d: 'M4 4H20M' + positions[0] + ' 9H' + positions[1] + 'M4 14H20' }));
        glyph.appendChild(lines);
      }
      var icon = kind === 'tool' ? { erase: '#i-erase', select: '#i-select', scroll: '#i-hand',
        'stroke-eraser': '#i-stroke', eraser: '#i-erase', off: '#i-minus' }[value] :
        kind === 'layout' ? { vertical: '#i-page', book: '#i-split', spread: '#i-book-open', canvas: '#i-canvas' }[value] : null;
      if (icon) {
        var svg = svgElement('svg', { class: 'icon' });
        svg.appendChild(svgElement('use', { href: icon }));
        glyph.appendChild(svg);
      }
      option.prepend(glyph);
    });
  }

  var visualSelects = {
    font: ['defaultFont', 'textFont', 'convertFont'],
    pen: ['penStyle'],
    brush: ['eraserBrush'],
    paper: ['gridSelect', 'pagePaper', 'tableBorders'],
    layout: ['pageLayout', 'defaultLayout','coverLayout'],
    align: ['textAlign', 'tableCellAlign'],
    list: ['textList'],
    'text-style': ['textStyle'],
    toolbar: ['toolbarPosition'],
    tool: ['penButtonMode', 'defaultEraser']
  };
  Object.entries(visualSelects).forEach(function ([kind, ids]) {
    ids.forEach(function (id) { decorateSelect(document.getElementById(id), kind); });
  });

  try { migrateInbox = localStorage.getItem(FOLDER_REVISION_KEY) !== 'true'; } catch (error) {}
  var savedLibrary;
  try {
    savedLibrary = await notebookStorage.load();
    app.notes = savedLibrary.notes?.map(normalizeNote) ?? [makeNote('Untitled notebook')];
  } catch (error) {
    libraryUnavailable = true;
    notebookStorage.block();
    saveProblem = 'Saved notebooks unavailable';
    lastLibrarySave = Promise.resolve(false);
    showToast('Could not open your saved notebooks. Reload before making changes.');
  }
  archivedNotes = app.notes.filter(function (item) { return item.deletedAt; });
  app.notes = app.notes.filter(function (item) { return !item.deletedAt; });
  app.folders = readFolders(savedLibrary?.folders);
  app.currentId = app.notes[0]?.id || '';
  readPreferences();
  refreshSettings();
  function foldTools() {
    closePanel();
    app.dockFolded = !app.dockFolded;
    refreshToolDocks(); updatePlacement(); savePreferences();
  }
  function runWorkspaceAction(id) {
    if (app.readOnly && !['pagePosition','topSettings','openGuide','scroll','fitPage','showPages','readingMode','returnGallery','openDoubleNote'].includes(id)) { showToast('You’re reading. Choose Edit to make changes.', 'hint'); return; }
    if(id==='studioSticky'){previewPlacement('Sticky note',230,150,app.selection.rect,function(pos){openTextEditor(null,Object.assign({w:230,sticky:studioPrefs.sticky},pos));});return;}
    if(id==='studioLaser'){setTool('laser');return;}
    if (['pen', 'highlighter', 'text', 'select', 'scroll', 'stroke-eraser'].includes(id)) { setTool(id); return; }
    var action = id.startsWith('[') ? document.querySelector(id) : document.getElementById(id);
    if (action && !action.disabled) action.click();
  }
  MathpadWorkspace.bind({
    icon: makeIcon, run: runWorkspaceAction, fold: foldTools, keyboard: function () { return app.finderKey; },
    available: function (item) {
      if (app.readOnly && !['pagePosition','topSettings','openGuide','scroll','fitPage','showPages','readingMode','returnGallery','openDoubleNote'].includes(item[2])) return false;
      if (item[1] === 'Study tools' && !app.betaTools) return false;
      if (item[2] === 'pagePosition' && displayMode() === 'canvas') return false;
      return !document.getElementById(item[2])?.disabled;
    },
    beforeOpen: function () { closePanel(); finishTextEdit(); }
  });
  document.getElementById('foldTools').addEventListener('click', foldTools);
  document.querySelectorAll('[data-insert-shortcut]').forEach(function (button) {
    button.addEventListener('click', function () { runWorkspaceAction(button.dataset.insertShortcut); });
  });
  document.getElementById('dismissPageIntro').addEventListener('click', function () {
    var note = currentNote();
    if (note) dismissIntro(note);
    refreshPageIntro();
  });
  document.getElementById('resetWorkspace').addEventListener('click', function () {
    Object.assign(app, { dockAutoOpen: true, dockLabels: false, dockFolded: false, dockOpposite: false, dockOpen: false,
      dockFavourite: 'openGraph', toolbarChoice: 'auto', writingHand: 'right', interfaceMotion: true, finderKey: true, pageIntro: true });
    applyToolbarPlacement();
    refreshSettings(); refreshToolDocks(); updatePlacement();
    settingsChoices.forEach(function ([id, field]) { document.getElementById(id).value = app[field]; });
    savePreferences(); showToast('Toolbar settings reset. Your tools keep their order.','action');
  });
  document.getElementById('resetSnapping').addEventListener('click', function () {
    Object.assign(app, { gridSnap: false, gridDivisions: 1, showSnapMarker: true });
    refreshSettings(); savePreferences(); showToast('Grid snapping reset.','action');
  });
  document.getElementById('finderKeys').textContent = /Mac|iPhone|iPad/.test(navigator.platform || '') ? '⌘ K' : 'Ctrl K';
  var toolTips = { pen: 'Pen (P)', highlighter: 'Highlighter (H)', 'stroke-eraser': 'Stroke eraser (E)',
    eraser: 'Precision eraser (Shift+E)', select: 'Select (V)', text: 'Text box (T)', scroll: 'Pan and scroll' };
  document.querySelectorAll('button[aria-label], .tool-button').forEach(function (button) {
    button.title = toolTips[button.dataset.tool] || button.getAttribute('aria-label') || button.textContent.trim();
    if (button.classList.contains('tool-button') && !button.hasAttribute('aria-label')) button.setAttribute('aria-label', button.textContent.trim());
  });
  function archiveEntries() {
    var notebooks=archivedNotes.map(function(note){return {type:'note',id:note.id,name:noteName(note),date:note.deletedAt};});
    var pages=app.notes.flatMap(function(note){return (note.deletedPages||[]).map(function(page){
      return {type:'page',id:page.id,noteId:note.id,name:noteName(note)+' · Page '+(page.index+1),date:page.date};
    });});
    return notebooks.concat(pages).sort(function(a,b){return new Date(b.date)-new Date(a.date);});
  }
  async function purgeArchive(entries) {
    if (!entries.length) return false;
    var single = entries.length === 1;
    var title = single ? 'Delete this ' + (entries[0].type === 'note' ? 'notebook' : 'page') + ' forever?' : 'Empty recently deleted?';
    var name = single ? '“' + entries[0].name + '”' : 'These ' + entries.length + ' items';
    if (!await confirmAction(title, name + ' will be deleted from this device. This can’t be undone.', 'Delete forever')) return false;
    var notesToRemove = new Set(), pagesToRemove = new Map();
    for (var entry of entries) {
      if (entry.type === 'note') notesToRemove.add(entry.id);
      else {
        if (!pagesToRemove.has(entry.noteId)) pagesToRemove.set(entry.noteId, new Set());
        pagesToRemove.get(entry.noteId).add(entry.id);
      }
    }
    var kept = archivedNotes.filter(note => !notesToRemove.has(note.id));
    var updates = new Map();
    app.notes.forEach(note => {
      var ids = pagesToRemove.get(note.id);
      if (ids) updates.set(note,(note.deletedPages || []).filter(page => !ids.has(page.id)));
    });
    // Commit the whole notebook collection first. A storage failure leaves the
    // restore list and its files intact.
    try {
      var next = app.notes.map(note => updates.has(note) ? Object.assign({},note,{deletedPages:updates.get(note)}) : note);
      archiveWrite = notebookStorage.save(next.concat(kept), app.folders);
      await archiveWrite;
    } catch {
      showToast('Could not save this change. Your deleted items are still available.');return false;
    } finally { archiveWrite = null; }
    var pages = new Set(), images = new Set();
    function collect(note, page, removing) {
      var keys = page ? [page.pdf] : Object.values(note.pdfPages || {});
      keys.filter(Boolean).forEach(key => removing ? pages.add(key) : pages.delete(key));
      (page?.objects || note.objects || []).filter(o => o.type==='image').forEach(o => {
        var key=note.id+':'+o.id;if(removing)images.add(key);else images.delete(key);
      });
    }
    archivedNotes.filter(note => notesToRemove.has(note.id)).forEach(note => {
      collect(note,null,true);(note.deletedPages || []).forEach(page => collect(note,page,true));
    });
    for (var [owner, remaining] of updates) {
      owner.deletedPages.filter(page => pagesToRemove.get(owner.id).has(page.id)).forEach(page => collect(owner,page,true));
      owner.deletedPages=remaining;noteSessions.delete(owner.id);
      if (owner===currentNote()) {app.undoStack=[];app.redoStack=[];updateHistory();}
    }
    archivedNotes=kept;
    window.dispatchEvent(new Event('notes:saved'));
    // Imported files can be shared between a restored page and another entry.
    app.notes.concat(kept).forEach(note => {
      collect(note,null,false);(note.deletedPages || []).forEach(page => collect(note,page,false));
    });
    if (pages.size || images.size) {
      try {
        await removeAssets(pages, images);
        pages.forEach(key => { delete app.pdfCache[key]; pdfWords.delete(key); });
        images.forEach(key => { delete app.imageCache[key]; });
      } catch {showToast('Items deleted. Some attachment storage could not be released.','action');return true;}
    }
    showToast(single?'Item permanently deleted.':'Recently deleted is empty.','action');return true;
  }
  function restoreArchive(entry) {
    if(entry.type==='note'){
      var note=archivedNotes.find(function(n){return n.id===entry.id;});
      if(!note)return;
      archivedNotes=archivedNotes.filter(function(n){return n!==note;}); delete note.deletedAt;
      app.notes.unshift(note);
      if (!app.currentId) {app.currentId=note.id;renderCurrentNote();savePreferences();}
      saveNow();showToast('Notebook restored.','action');return;
    }
    var owner=app.notes.find(function(n){return n.id===entry.noteId;});
    var page=owner?.deletedPages?.find(function(p){return p.id===entry.id;});if(!page)return;
    var index=Math.min(page.index,Math.ceil(owner.pageHeight/PAGE_HEIGHT));
    var onlyBlank=page.wasOnly&&owner.pageHeight===PAGE_HEIGHT&&!owner.strokes.length&&!owner.objects.length&&!lastPdfPage(owner)&&!Object.keys(owner.pageOptions||{}).length;
    if(onlyBlank){
      index=0;if(owner===currentNote())checkpoint(true);else noteSessions.delete(owner.id);
      owner.pdfPages=page.pdf?{0:page.pdf}:{};owner.pdfText=[page.text||''];owner.pdfFileName=page.file||'';
    }else insertPdfPages(owner,index,[page.pdf],[page.text||''],owner.pdfFileName||page.file||'');
    var delta=(index-page.index)*PAGE_HEIGHT;
    owner.strokes=owner.strokes.concat(page.strokes.map(function(s){return Object.assign({},s,{points:s.points.map(function(p){return Object.assign({},p,{y:p.y+delta});})});}));
    owner.objects=owner.objects.concat(page.objects.map(function(o){return Object.assign({},o,{y:o.y+delta});}));
    if(page.options)owner.pageOptions=Object.assign({},owner.pageOptions,{[index]:page.options});
    owner.deletedPages=owner.deletedPages.filter(function(p){return p.id!==entry.id;});
    if(owner===currentNote()){setCanvasHeight(owner.pageHeight);renderObjects();drawAll();updateHistory();}
    saveSoon(owner);saveNow();showToast('Page restored to '+noteName(owner)+'.','action');
  }
  function fillAt(point,colour) {
    if(app.readOnly||!/^#[a-f0-9]{6}$/i.test(colour))return false;
    var note=currentNote(),infinite=displayMode()==='canvas';
    var view = infinite ? {x:app.camera.x,y:app.camera.y,w:canvasScroller.clientWidth*pageScale(),h:canvasScroller.clientHeight*pageScale()} :
      {x:0,y:Math.floor(point.y/PAGE_HEIGHT)*PAGE_HEIGHT,w:PAGE_WIDTH,h:PAGE_HEIGHT};
    if(!view.w||!view.h)return false;
    var items=(!infinite && inkRenderer.pageItems(note,Math.floor(point.y/PAGE_HEIGHT))) || note.strokes.concat(note.objects.filter(function(o){return o.type==='shape';})).sort(function(a,b){return a.inkOrder-b.inkOrder;});
    // Rasterise outlines independent of paper, imported PDFs, zoom level and earlier fills.
    var enclosed = note.objects.filter(function(o){
      return o.type==='shape' && !o.cuts?.length && !['region','line','arrow','angle','right-angle'].includes(o.shape);
    });
    var containing = enclosed.filter(function(o){return pointInLasso(point,shapePaths(o)[0]);})
      .sort(function(a,b){return b.inkOrder-a.inkOrder;})[0];
    var ink = items.filter(function(o){return o.shape!=='region';}).map(function(o){
      if(o.type==='shape' && (o.fill || enclosed.includes(o) && ['dotted','dashed'].includes(o.style)))
        return Object.assign({},o,{fill:null,style:'solid'});
      return o;
    });
    var scale=Math.min(1.25,1080/Math.max(view.w,view.h)), mask=document.createElement('canvas');
    mask.width=Math.max(1,Math.round(view.w*scale));mask.height=Math.max(1,Math.round(view.h*scale));
    drawInkRegion(mask,view,ink,null,false,false);
    var sx=mask.width/view.w,sy=mask.height/view.h,region=NotesInkGeometry.closedRegion(mask.getContext('2d').getImageData(0,0,mask.width,mask.height).data,
      mask.width,mask.height,(point.x-view.x)*sx,(point.y-view.y)*sy,true,30,1);
    if(!region && !containing)return false;
    var x=region?view.x+region.x/sx:0,y=region?view.y+region.y/sy:0,w=region?region.w/sx:0,h=region?region.h/sy:0;
    // Trace the region again, zoomed to just its box, so its edge follows the outline closely; then keep a smooth
    // outline instead of pixel boxes (8.8). A small gap that the coarse view bridged can leak at the finer scale,
    // and then the coarse region is kept.
    if(region){
      var pad=8, fine={x:x-pad,y:y-pad,w:w+pad*2,h:h+pad*2};
      var fineScale=Math.min(4,1600/Math.max(fine.w,fine.h),Math.sqrt(1500000/(fine.w*fine.h)));
      if(fineScale>Math.max(sx,sy)*1.15){
        var fineMask=document.createElement('canvas');
        fineMask.width=Math.max(1,Math.round(fine.w*fineScale));fineMask.height=Math.max(1,Math.round(fine.h*fineScale));
        drawInkRegion(fineMask,fine,ink,null,false,false);
        var fx=fineMask.width/fine.w,fy=fineMask.height/fine.h;
        var detailed=NotesInkGeometry.closedRegion(fineMask.getContext('2d').getImageData(0,0,fineMask.width,fineMask.height).data,
          fineMask.width,fineMask.height,(point.x-fine.x)*fx,(point.y-fine.y)*fy,true,30,Math.max(1,Math.round(fineScale*.8)));
        if(detailed&&detailed.w/fx<=w+pad&&detailed.h/fy<=h+pad){region=detailed;sx=fx;sy=fy;view=fine;x=view.x+region.x/sx;y=view.y+region.y/sy;w=region.w/sx;h=region.h/sy;}
      }
      region.outline=NotesInkGeometry.regionOutline(region.boxes,region.w,region.h);
    }
    // Keep enclosed islands and intersecting strokes as holes instead of flooding their whole parent shape.
    var shape=containing;
    if(shape && region){
      var inner={x:shape.x+3,y:shape.y+3,w:Math.max(0,shape.w-6),h:Math.max(0,shape.h-6)};
      if(Math.abs(shape.x-x)>8||Math.abs(shape.y-y)>8||Math.abs(shape.w-w)>16||Math.abs(shape.h-h)>16||
        ink.some(function(o){return o.id!==shape.id&&boxesIntersect(inkBounds(o),inner);}))shape=null;
    }
    checkpoint();
    var filled;
    if(shape){filled=Object.assign({},shape,{fill:colour});note.objects=note.objects.map(function(o){return o===shape?filled:o;});}
    else{
      var previous=note.objects.find(function(o){return o.shape==='region'&&Math.abs(o.x-x)<1.4&&Math.abs(o.y-y)<1.4&&Math.abs(o.w-w)<2&&Math.abs(o.h-h)<2;});
      var object={id:previous?.id||makeId(),type:'shape',shape:'region',x:x,y:y,w:w,h:h,regionW:region.w,regionH:region.h,
        fill:colour,inkOrder:previous?.inkOrder??note.nextInkOrder++};
      if(region.outline?.length)object.outline=region.outline;else object.boxes=region.boxes;
      filled=object;note.objects=previous?note.objects.map(function(o){return o===previous?object:o;}):note.objects.concat(object);
    }
    // The ripple confirms the fill; a toast is kept for drops that miss a closed outline (8.7).
    animateFill(filled,point);drawAll();renderObjects();saveSoon();return true;
  }
  async function thumbnail(note,index,target) {
    var generation=(target.thumbnailGeneration||0)+1;target.thumbnailGeneration=generation;
    function current(){return target.isConnected&&target.thumbnailGeneration===generation;}
    var pw=NotesPaperGeometry.logicalWidth(note), view={x:0,y:index*PAGE_HEIGHT,w:pw,h:PAGE_HEIGHT};
    var width=target.width,height=target.height,g=target.getContext('2d'), style=getComputedStyle(document.documentElement);
    var key=pdfPageKey(note,index), dark=Boolean(app.paperDark && !key);
    function paintPaper(){
      var grid=pagePaperFor(note,index);g.fillStyle=key?'#ffffff':style.getPropertyValue('--paper').trim();g.fillRect(0,0,width,height);
      g.strokeStyle=style.getPropertyValue('--paper-grid').trim();g.lineWidth=.5;
      if(['lined','grid','dots','cornell'].includes(grid)){
        var step=Math.max(3,Math.round(34*width/pw));g.beginPath();
        if(grid==='dots'){g.fillStyle=style.getPropertyValue('--paper-dots').trim();for(var y=step;y<height;y+=step)for(var x=step;x<width;x+=step)g.fillRect(x,y,1,1);}
        else{for(var y=step;y<height;y+=step){g.moveTo(0,y);g.lineTo(width,y);}if(grid==='grid')for(var x=step;x<width;x+=step){g.moveTo(x,0);g.lineTo(x,height);}g.stroke();}
      }
    }
    paintPaper();
    if (key) {
      try {
        var img = app.pdfCache[key];
        if (!img?.naturalWidth) {
          var data = await loadPdfRaster(key);
          if (!current() || !data) return;
          img = new Image();
          img.src = data;
          await img.decode();
        }
        if (!current()) return;
        g.drawImage(img, 0, 0, width, height);
      } catch { /* Keep the annotations available if the underlying PDF could not load. */ }
    }
    if(!current())return;
    var layer=document.createElement('canvas');layer.width=width;layer.height=height;
    var items=inkRenderer.pageItems(note,index) || note.strokes.concat(note.objects.filter(function(o){return o.type==='shape';})).sort(function(a,b){return a.inkOrder-b.inkOrder;});
    drawInkRegion(layer,view,items,null,dark,false);g.drawImage(layer,0,0);
    g.save();g.scale(width/pw,height/PAGE_HEIGHT);g.translate(0,-view.y);
    note.objects.filter(function(o){return o.type!=='shape'&&Math.floor(o.y/PAGE_HEIGHT)===index;}).forEach(function(o){
      g.fillStyle=inkForPaper(o.color || '#202b49',dark);g.strokeStyle=g.fillStyle;g.lineWidth=4;g.font='24px sans-serif';
      if(o.sticky){g.fillStyle=o.sticky;g.fillRect(o.x,o.y,o.w||220,105);g.fillStyle=inkForPaper(o.color || '#202b49',NotesPalette.darkPaper(o.sticky));}
      if(o.type==='graph'||o.type==='table'||o.type==='image'){
        var w=o.w||350,h=o.h||130;g.strokeRect(o.x,o.y,w,h);
        if(o.type==='image'){var im=new Image();loadImageRaster(note.id+':'+o.id).then(function(src){if(typeof src!=='string'||!current())return;im.onload=function(){if(!current())return;g.drawImage(im,o.x*width/pw,(o.y-view.y)*height/PAGE_HEIGHT,w*width/pw,h*height/PAGE_HEIGHT);};im.src=src;}).catch(function(){});}
        else if(o.type==='table'){for(var i=1;i<Math.min(7,o.rows?.length||3);i++)g.strokeRect(o.x,o.y,w,h*i/(o.rows?.length||3));}
        else g.fillText(String(o.expression||o.spec?.expression||'Graph').slice(0,32),o.x+6,o.y+30);
      }else String(o.text||o.latex||o.title||'').split('\n').slice(0,8).forEach(function(line,j){g.fillText(line.slice(0,48),o.x,o.y+25+j*26,o.w||pw-o.x);});
    });g.restore();
  }
  function pickPanel(anchor,panel) {
    if(app.activePanel?.anchor===anchor&&app.activePanel.panel===panel){closePanel(true);return;}
    closePanel();openPanel(anchor,panel,{center:!!anchor.closest('.floating-tools'),above:app.toolbarPosition==='bottom'});
  }
  studio=window.NotesStudio.mount({
    app:app,prefs:studioPrefs,icon:makeIcon,disposeSelection:clearPdfTextSelection,current:currentNote,name:noteName,date:formatDate,
    folders:readFolders,folder:function(){openFolderDialog(null);},renameFolder:function(folder){openFolderDialog(folder);},deleteFolderNamed:deleteFolderNamed,folderOptions:function(el){renderFolderControls();pickPanel(el,document.getElementById('folderMenu'));},menuNote:menuNote,settings:openSettings,save:saveSoon,saveMany:saveManySoon,make:makeNote,makeSample:makeSampleNote,
    archives:archiveEntries,restore:restoreArchive,purge:purgeArchive,deleteNotes:deleteNotes,thumbnail:thumbnail,fill:fillAt,point:function(e){return getPoint(e,null,true);},
    toast:showToast,confirm:confirmAction,savePen:savePreferences,setColour:setColor,displayColour:function(c){return inkForPaper(c,inkPreviewUsesDarkPaper());},
    noteOptions:function(n,el){closePanel();app.noteMenuId=n.id;updateNoteMenu();openPanel(el,document.getElementById('noteMenu'),{});},
    redrawCurrent:renderCurrentNote,flush:function(){if(app.saveTimer)saveNow();},remember:function(){rememberNoteView(currentNote());},
    close:closePanel,finish:finishTextEdit,activate:activateNote,pick:setTool,docks:refreshToolDocks,panel:pickPanel,action:runWorkspaceAction,
    updateInkButton:refreshInkIndicator,
    focusCanvas:function(){canvasScroller.focus({preventScroll:true});},
    resize:function(){setCanvasHeight(currentNote().pageHeight);positionNoteObjects();drawAll();updatePagePosition();},
    clearEdit:function(){closePanel();cancelPlacement();clearPdfTextSelection();app.selection={strokeIds:[],objectIds:[],rect:null};renderSelectionOverlay();
      if(!document.getElementById('writingStrip').hidden)document.getElementById('closeWriting').click();},
    sticky:function(colour){previewPlacement('Sticky note',230,150,app.selection.rect,function(pos){
      openTextEditor(null,Object.assign({w:230,sticky:colour},pos));
    });},
    quick:function(mode){openConversion(false,mode);},jump:jumpToPage,movePage:movePage,
    bookmark:function(index,on){if(app.readOnly)return;jumpToPage(index);app.pageIndex=index;setPageOption('bookmarked',on);},
    prompts:function(){refreshPageIntro();updateBookCornerLabels();},
    repaint:function(){if(currentNote()){updateInkColour();positionNoteObjects();drawAll();renderDoubleNote(true);}},
    reset:function(){localStorage.removeItem(PREFS_KEY);}
  });

  function makeTurningLeaf(index, width, height) {
    var note=currentNote(), art=document.createElement('div'), total=note.pageHeight/PAGE_HEIGHT;
    art.className='turn-art';art.style.width=width+'px';art.style.height=height+'px';
    var paper=document.createElement('div'), real=index>=0 && index<total;
    var style=real?pagePaperFor(note,index):'endpaper';
    paper.className='page-card '+style;paper.style.setProperty('--paper-cell',MathpadPaperGrid.cellSize(style)*100/PAGE_WIDTH+'cqw');
    if(note.pageOptions?.[index]?.bookmarked)paper.classList.add('marked-leaf');
    art.append(paper);if(!real)return art;
    var view={x:0,y:index*PAGE_HEIGHT,w:PAGE_WIDTH,h:PAGE_HEIGHT};
    var key=pdfPageKey(note,index);
    if (key) {
      paper.classList.add('pdf-page');
      var raster = new Image();
      raster.className = 'turn-raster';
      paper.append(raster);
      var cached = app.pdfCache[key];
      if (cached?.src) raster.src = cached.src;
      else loadPdfRaster(key).then(function (src) { if (src) raster.src = src; }).catch(function () {});
    }
    var canvas=document.createElement('canvas'),density=Math.min(1.5,window.devicePixelRatio||1);
    canvas.width=Math.max(1,Math.round(width*density));canvas.height=Math.max(1,Math.round(height*density));canvas.className='turn-ink';
    var items=inkRenderer.pageItems(note,index) || note.strokes.concat(note.objects.filter(function(o){return o.type==='shape';})).sort(function(a,b){return a.inkOrder-b.inkOrder;});
    drawInkRegion(canvas,view,items,null,Boolean(app.paperDark&&!key),false);art.append(canvas);
    note.objects.forEach(function(o){
      if(o.type==='shape'||Math.floor(o.y/PAGE_HEIGHT)!==index)return;
      var source=objectElements.get(o.id)?.element;if(!source)return;
      var copy=source.cloneNode(true);copy.removeAttribute('id');copy.querySelectorAll('[id]').forEach(function(n){n.removeAttribute('id');});
      copy.querySelectorAll('canvas').forEach(function(c,i){var old=source.querySelectorAll('canvas')[i];if(old)c.getContext('2d')?.drawImage(old,0,0);});
      copy.classList.remove('editing','selected');positionObject(copy,o,note,view);
      art.append(copy);
    });
    if(app.pageNumbers){var folio=document.createElement('span');folio.className='turn-folio';folio.dataset.side=index%2?'right':'left';folio.textContent=index+1;art.append(folio);}
    return art;
  }
  bookTurn=NotesBookTurn.mount({
    surface: canvasScroller, root: document.querySelector('.workspace'), corners: document.getElementById('bookCorners'),
    pages:function(){return currentNote().pageHeight/PAGE_HEIGHT;},
    first:function(){return sheetGeometry().first;}, render:makeTurningLeaf,
    fitView:function(){return app.pageZoom<=1;}, addPage:addBookPage,
    enabled:function(){return !document.body.classList.contains('gallery-open') && displayMode()==='spread';},
    canSwipe:function(){return app.pageZoom<=1 && (app.readOnly||app.tool==='scroll'||app.penOnly);},
    canStart:function(){return !app.drawing && !app.drag && !app.selectionGesture && !placement && !textEdit;},
    motion:boardMotionEnabled,
    go:function(index){jumpToPage(index);rememberNoteView(currentNote());}
  });
  function stepLeaf(direction){
    if (displayMode() === 'spread') {
      if (direction > 0 && sheetGeometry().first + 2 >= currentNote().pageHeight / PAGE_HEIGHT) addBookPage();
      else bookTurn.step(direction);
    } else jumpToPage((pageGlideFrame ? pageGlideIndex : app.pageIndex) + direction);
  }
  document.getElementById('previousLeaf').onclick=function(){stepLeaf(-1);};
  document.getElementById('nextLeaf').onclick=function(){stepLeaf(1);};
  document.getElementById('viewArrange').onclick=function(){closePanel();document.getElementById('arrangeDock').click();};
  document.getElementById('closeSubdock').onclick=closeSubdock;
  updateInkColour();
  refreshSidebar();
  setTool('pen');
  renderCurrentNote();
  restorePageView(MathpadNotebook.readView(app.currentId));
  // Give the starter notebook a stable identity. Even a reload before the
  // first stroke must be able to reopen the same #note address.
  if (!libraryUnavailable && savedLibrary.notes == null) await saveNow();
  document.body.inert = false;
})();
