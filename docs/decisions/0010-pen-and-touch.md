# 0010 Pen and touch on a touch-screen laptop

Date: 28 Nov 2026 · Status: accepted

## Context
The main device is a Lenovo Yoga 7 2-in-1 (14", touch screen, active pen), used as a laptop and as a tablet in both orientations. Testing on it found that fingers drew instead of scrolling, sliders stopped after the first touch of the pen, dialogs brought up the on-screen keyboard, the hold-to-snap gesture failed because the pen drifts on glass, and palms could write.

## Decision
- **Fingers** has three settings: *Scroll once a pen is used* (new default), *Always scroll and zoom*, *Write and draw*. The first pen contact on the device switches fingers to scrolling and zooming, and says so once. Existing palm rejection (ignore touches while the pen is down or hovering, for a short delay after it lifts, and large contact patches) then covers resting hands.
- **Sliders** are driven by `pen-touch.js` for pen and touch: the value follows the pointer from the first contact and fires the usual input and change events. Mouse and keyboard keep the browser's own behaviour. Sliders have `touch-action: none` so the browser does not start a scroll.
- **Dialogs** opened by pen or touch focus the dialog, not its first text field, so the system keyboard stays down until the field is tapped. Mouse and keyboard users still land in the field.
- **Hold to snap** treats movement within 8px (pen) or 10px (finger) as holding still; a mouse keeps 3.4px.
- The suite gains the Yoga 7's two orientations (1280×800 and 800×1280, touch, 1.5× pixels) and checks driven by real touch and pen input through the DevTools protocol (`tests/browser/t8-pen-touch.mjs`).

## Consequences
- People who wrote with a finger on a device that also has a pen now scroll with fingers after the first pen use; Settings → Pen → Fingers → Write and draw brings back finger writing.
- `pen-touch.js` patches `HTMLDialogElement.prototype.showModal` to know when a dialog has just opened. It changes focus only when the last input was a pen or a finger.
