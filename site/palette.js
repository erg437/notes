/* A palette owns the paper and interface. Resolve it before the first paint. */
(function () {
  'use strict';
  const presets = {
    paper: ['Paper', 'paper', 'light'], fern: ['Fern', 'fern', 'light'], blueprint: ['Blueprint', 'blueprint', 'light'],
    graphite: ['Graphite', 'graphite', 'dark'], navy: ['Navy', 'navy', 'dark'], midnight: ['Midnight', 'midnight', 'dark'], black: ['Black', 'black', 'dark'],
    dusk: ['Dusk', 'paper', 'dark'], woodland: ['Woodland', 'fern', 'dark'], inkstone: ['Inkstone', 'blueprint', 'dark'],
    chalk: ['Chalk', 'graphite', 'light'], coast: ['Coast', 'navy', 'light']
  };
  function read(key) { try { return JSON.parse(localStorage.getItem(key) || '{}') || {}; } catch { return {}; } }
  function darkPaper(hex) {
    const rgb = /^#[0-9a-f]{6}$/i.test(hex) ? [1,3,5].map(i => parseInt(hex.slice(i,i+2),16)/255) : [1,1,1];
    const [r,g,b] = rgb.map(c => c<=.04045 ? c/12.92 : ((c+.055)/1.055)**2.4);
    return .2126*r+.7152*g+.0722*b < .179;
  }
  const saved = read('_notes-studio-v5'), old = read('mathpad-preferences-v1');
  const legacyTone = ['light','dark'].includes(old.theme) ? old.theme : matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  let choice = saved.palette;
  if (!saved.paletteEdition && choice && choice!=='custom' && choice!=='midnight') {
    choice = Object.keys(presets).find(id => presets[id][1]===choice && presets[id][2]===legacyTone);
  }
  if (choice !== 'custom' && !Object.hasOwn(presets,choice)) choice = legacyTone==='dark' ? 'graphite' : 'paper';
  const custom = saved.custom || {}, customBase = saved.customBase==='dark' || saved.customBase==='light' ? saved.customBase : legacyTone;
  const initialCustom = custom.values || custom[customBase] || {};
  function apply(id, panel) {
    const [,base,tone] = presets[id] || ['Custom','paper',darkPaper(panel) ? 'dark' : 'light'];
    const root=document.documentElement;
    root.dataset.palette=base;root.dataset.theme=tone;
    return tone;
  }
  apply(choice, initialCustom.panel || (customBase==='dark'?'#252321':'#faf8f2'));
  window.NotesPalette={presets,choice,customBase,initialCustom,darkPaper,apply};
})();
