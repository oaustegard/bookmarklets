# Copy Without Tables

Copies the current selection, or the whole page when nothing is selected, with all table markup stripped out and the content kept. The clipboard gets two formats at once: the cleaned HTML (`text/html`) and a Markdown version (`text/plain`).

## Purpose

Many pages, HTML email above all, are laid out with tables. Copying them drags the table grid into the paste, and Markdown converters turn it into pipes and dashes or drop it. This bookmarklet removes the table structure so the text, links, headings and lists paste as ordinary flowing content. Rich editors (Docs, Gmail, Word) take the HTML; plain-text targets (chat boxes, code editors, Markdown notes) take the Markdown.

## Features

- Works on the selection, or on the full page when nothing is selected
- Unwraps every table: `table`, `thead`, `tbody`, `tfoot` and `tr` are removed, and each cell or caption becomes a plain `div` holding its original content
- Handles nested layout tables and partial selections that start or end inside a table
- Drops scripts, styles, iframes, `[hidden]` elements and empty spacer cells
- Rewrites relative links and image URLs as absolute ones
- Writes HTML and Markdown to the clipboard in one copy
- Markdown via an embedded Turndown 7.1.2 (ATX headings, fenced code, `-` bullets), so it works on sites with a strict CSP

## Installation

### Easy Mode
[Bookmarklet Installer](https://austegard.com/web-utilities/bookmarklet-installer.html?bookmarklet=copy_without_tables.js)

### Hard Mode
Open the [generic installer](https://austegard.com/web-utilities/bookmarklet-installer.html) and paste the source from [`copy_without_tables.js`](https://github.com/oaustegard/bookmarklets/blob/main/copy_without_tables.js).

## Usage

1. Optionally select the part of the page you want. With no selection, the whole page is used.
2. Click the bookmarklet.
3. Paste. Rich-text targets get the HTML; plain-text targets get the Markdown.

## How It Works

1. Clones each selected range (`Range.cloneContents`), or every child of `<body>`, into a detached container. The live page is never modified.
2. Removes scripts, styles, iframes, `colgroup`/`col` and `[hidden]` elements.
3. Replaces each `td`, `th` and `caption` with a `div` holding the same children, then unwraps `table`, `thead`, `tbody`, `tfoot` and `tr` deepest-first, so their children take their place in document order.
4. Removes `div`s left empty by spacer cells.
5. Resolves `href` and `src` against `document.baseURI` and drops `srcset`.
6. Takes the container's `innerHTML` as the HTML and runs Turndown on it for the Markdown.
7. Copies both through a capture-phase `copy` listener and `execCommand('copy')`, falling back to `navigator.clipboard.write` with a `ClipboardItem`.

## Technical Notes

- Data tables lose their grid too: each cell becomes its own block, in row order.
- Content hidden only by CSS (not by `hidden`) is still copied, because the clone has no computed styles.
- On full pages the copy includes navigation and footers; select the content for a cleaner result.

## Source Code

[https://github.com/oaustegard/bookmarklets/blob/main/copy_without_tables.js](https://github.com/oaustegard/bookmarklets/blob/main/copy_without_tables.js)

## License

MIT

## Author

Concept and edits by [Oskar Austegard](https://austegard.com). Code and README by Claude.
