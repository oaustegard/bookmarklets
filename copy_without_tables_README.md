# Copy Without Tables

Copies the current selection, or the whole page when nothing is selected, with every table removed. The clipboard gets two formats at once: the cleaned HTML (`text/html`) and a Markdown version (`text/plain`).

## Purpose

Tables are often the noise in a copy: data grids, layout tables, comparison charts you don't need in a note, a prompt, or an email. This bookmarklet drops them so the copied prose pastes cleanly. Rich editors (Docs, Gmail, Word) take the HTML; plain-text targets (chat boxes, code editors, Markdown notes) take the Markdown.

## Features

- Works on the selection, or on the full page when nothing is selected
- Removes whole tables and the table fragments a partial selection cuts out (rows, cells, captions)
- Drops scripts, styles, iframes and hidden elements from the copy
- Rewrites relative links and image URLs as absolute ones
- Writes HTML and Markdown to the clipboard in one copy
- Markdown via an embedded Turndown 7.1.2 (ATX headings, fenced code, `-` bullets), so it works on sites with a strict CSP
- Shows a short confirmation toast with the number of tables removed

## Installation

### Easy Mode
[Bookmarklet Installer](https://austegard.com/web-utilities/bookmarklet-installer.html?bookmarklet=copy_without_tables.js)

### Hard Mode
Open the [generic installer](https://austegard.com/web-utilities/bookmarklet-installer.html) and paste the source from [`copy_without_tables.js`](https://github.com/oaustegard/bookmarklets/blob/main/copy_without_tables.js).

## Usage

1. Optionally select the part of the page you want. With no selection, the whole page is used.
2. Click the bookmarklet.
3. Paste. Rich-text targets get the HTML; plain-text targets get the Markdown.

A selection that lies entirely inside one table has nothing left after removal, so the bookmarklet reports that instead of copying.

## How It Works

1. Clones each selected range (`Range.cloneContents`), or every child of `<body>`, into a detached container. The live page is never modified.
2. Skips any range whose common ancestor sits inside a `<table>`.
3. Removes `table, caption, colgroup, col, thead, tbody, tfoot, tr, th, td`, plus scripts, styles, iframes, `[hidden]` and `[aria-hidden="true"]` elements.
4. Resolves `href` and `src` against `document.baseURI` and drops `srcset`.
5. Takes the container's `innerHTML` as the HTML and runs Turndown on it for the Markdown.
6. Copies both through a capture-phase `copy` listener and `execCommand('copy')`, falling back to `navigator.clipboard.write` with a `ClipboardItem`.

## Technical Notes

- Content hidden only by CSS (not by `hidden` or `aria-hidden`) is still copied, because the clone has no computed styles.
- On very large pages the full-page copy includes navigation and footers; select the article for a cleaner result.

## Source Code

[https://github.com/oaustegard/bookmarklets/blob/main/copy_without_tables.js](https://github.com/oaustegard/bookmarklets/blob/main/copy_without_tables.js)

## License

MIT

## Author

Concept and edits by [Oskar Austegard](https://austegard.com). Code and README by Claude.
