# Raking Light Text

Treats the text on any web page as raised type and lights it from above. Each light casts perspective-correct drop shadows from every text element, and the edges of the glyphs that face a light pick up its colour. The pointer moves the light, so the shadows swing around it as you move.

## Purpose

Seen straight from above, raised letters look flat; only their shadows and the light catching their edges give away their height. This bookmarklet adds those two cues to a page's existing text without changing its layout, as a toy, a way to make a page feel physical, or a quick look at how raking light reveals relief.

## Features

- **Height from size**: an element's height grows a little faster than its font size (0.22 × size × √(size / 36), up to 12 px at effect 1), so headings stand tall and throw long shadows while smaller text sits low enough to read.
- **Perspective shadows**: a light at height H casts the shadow of text of height h a distance d × h / (H − h) away from the point beneath the light, where d is the distance between that point and the element. The shadow grows with distance and softens as it lengthens.
- **Lit edges**: a thin tint in the light's colour on the side of each glyph facing the light.
- **Several lights**: press P to leave a light where the pointer is, up to four, each a different colour (warm, blue, pink, green); every light adds its own shadow.
- **Effect dial**: a slider in the corner panel, or [ and ], scales letter height, shadow strength and edge tint together, from 0 (off) through 1 (gentle) to 3 (theatrical); the default is 1.6.
- **Light falloff**: the page darkens away from the lights and takes a faint glow of each light's colour near it.
- **Adjustable height**: the panel's second slider, or + and −, raises and lowers the lights; lower means longer shadows.
- **Size cutoff**: an element whose computed font size is under 20 px keeps its original look, so body copy stays crisp while headings and display type take the light. The panel's third slider (no key) sets the cutoff from 0 px, which lights all text, to 48 px.
- **Follows the page**: shadows update on scroll and resize, and text added later (infinite scroll, single-page apps) is picked up.
- **Clean exit**: Esc, or running the bookmarklet again, restores every element's original `text-shadow`.

## Installation

### Easy Mode
Visit the [Bookmarklet Installer](https://austegard.com/web-utilities/bookmarklet-installer.html?bookmarklet=raking_text.js) and drag the generated link to your bookmarks bar.

### Hard Mode
1. Open the [Bookmarklet Installer](https://austegard.com/web-utilities/bookmarklet-installer.html).
2. Paste the source from [`raking_text.js`](https://github.com/oaustegard/bookmarklets/blob/main/raking_text.js).
3. Drag the generated link to your bookmarks bar.

## Usage

1. Open any page with text and click the bookmarklet.
2. Move the pointer (or drag a finger) to move the light; a glowing dot marks it.
3. Use the panel in the corner for effect strength, light height and the size cutoff, or the keys: **P** pins a light, **C** clears pinned lights, **[** / **]** set the effect, **+** / **−** raise or lower the lights.
4. Press **Esc**, or click the bookmarklet again, to turn it off.

A demo page with a drag-to-install link and a page of test type: [austegard.com/web-utilities/raking-text.html](https://austegard.com/web-utilities/raking-text.html).

## How It Works

- A TreeWalker finds every element that directly contains visible text, skipping code, form fields, SVG and editable areas; each element is stored with its height and its original inline `text-shadow`.
- On each animation frame after the pointer moves or the page scrolls, it reads every element's bounding box first and then writes the shadows, so the browser lays out once per frame. Elements off screen are skipped.
- Elements whose font size is below the cutoff keep their original `text-shadow`. For each light, every other element gets two `text-shadow` entries: the drop shadow, offset by (element centre − light) × h / (H − h), with blur that grows with the offset and darkness that falls with distance from the light; and a sharp tint offset slightly toward the light.
- Two fixed layers over the page do the falloff: a dark layer masked clear near every light (radial-gradient masks combined with `mask-composite: intersect`), and a `soft-light` layer of each light's colour.
- A MutationObserver rescans the page half a second after it changes.
- A page can preset the effect, the light height and the cutoff in px (defaults 1.6, 480 and 20) before running it with `window.__rakingTextOptions = { effect, height, minSize }`; while it runs, `window.__rakingText` exposes `effect`, `height`, `minSize`, `moveTo(x, y)` and `stop()`.

## Technical Notes

- The offset is computed once per element from its centre, so in a long paragraph every line shares one shadow direction. Wrapping each line or word in its own element would sharpen that, at a cost on long pages.
- At most 8,000 elements are handled.
- `text-shadow` reaches text only: images, icons and borders cast nothing.
- Pages that set their own `text-shadow` keep it, after the added shadows.

## Source Code

[`raking_text.js`](https://github.com/oaustegard/bookmarklets/blob/main/raking_text.js)

## License

MIT

## Author

Concept and edits by [Oskar Austegard](https://austegard.com). Code and README by Claude.
