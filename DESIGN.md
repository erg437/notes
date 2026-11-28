# _notes design system

The tokens live at the top of `site/ui.css`. Components use these names, never raw values.

## Principles
- The page is the hero. It is the one place with real depth (`--paper-lift`); everything else is quiet.
- One scale for everything: space, type, radius, control size, shadow, motion.
- Warm paper palette with a single accent (`--iris`, the clay red). One serif for titles, one sans for the interface.
- Accessible by default: 4.5:1 text contrast, visible focus (2px ring), 40px controls (44px on touch), reduced motion respected.

## Tokens
| Group | Tokens | Use |
|---|---|---|
| Space | `--sp-1` 4, `--sp-2` 8, `--sp-3` 12, `--sp-4` 16, `--sp-5` 24, `--sp-6` 32 | gaps and padding |
| Radius | `--r-sm` 8, `--r-md` 12, `--r-lg` 16, `--r-xl` 24 | inputs and buttons, menus, panels, dialogs. A nested shape's radius is its parent's minus the padding. |
| Controls | `--ctl-sm` 32, `--ctl-md` 40, `--ctl-lg` 44 | button and field heights (md becomes 44 on touch) |
| Type | `--fs-xs` 12, `--fs-sm` 14, `--fs-md` 16; `--font-title` serif | meta text, interface, body; titles |
| Elevation | `--elev-1`, `--elev-2`, `--elev-3` | resting, floating (toolbar, menus), overlay (dialogs) |
| Motion | `--ease-out`, `--dur-1` .12s, `--dur-2` .18s | press and hover feedback; transform and opacity only |

Colours come from the palettes in `themes.css` (`--ink`, `--panel`, `--chrome`, `--iris`, `--primary`, ...). Do not add raw hex values to components.

## Files
- `ui.css` tokens and shared components (top bar, menus, panels, dialogs, fields, Pages panel).
- `toolbar.css` / `toolbar.js` the toolbar.
- `legacy.css` the original stylesheets, loaded into a low-priority cascade layer. Anything unlayered wins over them by order, so new rules never need `!important`. Move rules into `ui.css` and delete them from the old files over time.
