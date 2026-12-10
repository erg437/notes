# Rebuilds the inline icon sprite in site/index.html from Phosphor icons (MIT, licence in site/vendor/phosphor/),
# keeping every symbol id, so markup and scripts that use <use href="#i-…"> do not change.
# Usage:  npm install @phosphor-icons/core@2.1.1   (anywhere)
#         python3 tools/icon-sprite.py <node_modules>/@phosphor-icons/core/assets/light site/index.html
# To add an icon: add its id and Phosphor name to MAP, and a <symbol id="i-…"></symbol> placeholder to the sprite.
import re, sys
D=sys.argv[1]; p=sys.argv[2]
MAP={'book-open':'book-open','sidebar':'sidebar-simple','more':'dots-three','plus':'plus','minus':'minus','close':'x','moon':'moon','sun':'sun',
'trash':'trash','search':'magnifying-glass','folder':'folder','page':'file','undo':'arrow-u-up-left','redo':'arrow-u-up-right','select':'cursor',
'pen':'pencil-simple','highlight':'highlighter','erase':'eraser','stroke':'scribble','hand':'hand','convert':'text-aa','text':'text-t',
'shapes':'shapes','equation':'sigma','graph':'chart-line','flask':'flask','settings':'gear-six','expand':'arrows-out-simple','fit':'frame-corners',
'study':'graduation-cap','keyboard':'keyboard','calculator':'calculator','maths':'math-operations','github':'github-logo','result':'equals','table':'table','pin':'push-pin','info':'info',
'split':'square-split-horizontal','chevron':'caret-down','back':'arrow-left','next':'arrow-right','bookmark':'bookmark-simple','canvas':'infinity',
'lasso':'lasso','copy':'copy','cut':'scissors','paste':'clipboard-text','layout':'layout','flip':'flip-horizontal','clock':'clock',
'align':'text-align-left','list':'list-bullets','image':'image','zoom':'magnifying-glass-plus','library':'books','read':'eye','sticky':'note',
'laser':'magic-wand','gridview':'squares-four','cover':'book','sort':'sort-ascending','upload':'upload-simple','spark':'sparkle','pages':'files',
'check':'check','sliders':'sliders-horizontal','grip':'dots-six-vertical','user':'user-circle','cloud':'cloud','link':'arrow-square-out',
# Filled versions, shown for the pressed tool in the toolbar (site/icon-states.js).
'select-fill':'cursor','pen-fill':'pencil-simple','erase-fill':'eraser','hand-fill':'hand','text-fill':'text-t','shapes-fill':'shapes','equation-fill':'sigma','laser-fill':'magic-wand','bookmark-fill':'bookmark-simple'}
s=open(p).read(); done=[]; missing=[]
def sub(m):
    name=m.group(1); ph=MAP.get(name)
    if not ph: missing.append(name); return m.group(0)
    weight='fill' if name.endswith('-fill') else 'regular' if name in ('more','grip') else 'light'  # dots need the heavier weight to stay visible
    svg=open(f'{D}/../{weight}/{ph}' + ('' if weight=='regular' else '-'+weight) + '.svg').read()
    inner=re.search(r'<svg[^>]*>(.*)</svg>',svg,re.S).group(1)
    done.append(name)
    return f'<symbol id="i-{name}" viewBox="0 0 256 256"><g fill="currentColor" stroke="none">{inner}</g></symbol>'
s=re.sub(r'<symbol id="i-([a-z-]+)"[^>]*>.*?</symbol>',sub,s,flags=re.S)
open(p,'w').write(s); print('replaced',len(done),'missing',missing)
