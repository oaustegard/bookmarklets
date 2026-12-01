# Page to DocLang

Converts the main body of the current web page (or your text selection) into [DocLang](https://doclang.ai/), the AI-native XML document format from the Linux Foundation's DocLang project, and shows the result in a panel with Copy and Download buttons.

## Purpose

DocLang is a constrained XML format designed to map cleanly onto LLM tokens while keeping document structure: headings with levels, lists, tables in OTSL form, code blocks with language labels, LaTeX formulas, pictures with captions, and document-level metadata. This bookmarklet produces a DocLang file from an ordinary web page, which is useful for:

- Feeding articles, papers and docs to an LLM with structure intact instead of as flattened text or Markdown
- Building DocLang samples or test corpora from real-world pages
- Archiving a page's content in a structured, spec-validated form

## Features

- **Main-content extraction**: uses Mozilla Readability (loaded from jsDelivr with a pinned version and Subresource Integrity hash). On sites whose Content Security Policy blocks the script, it falls back to a built-in heuristic (`article`, `main`, common content selectors, then paragraph-density scoring) and strips nav, sidebars, footers, share widgets and comment sections.
- **Selection mode**: if you have more than a few words selected, only the selection is converted.
- **Document head**: `<title>`, `<author_info>`, `<date>`, `<language>` (ISO 639-3, as the spec requires), `<summary>` (from the page description), `<generated_by>`, plus custom `p2dl_source_url` and `p2dl_retrieved` elements.
- **Text**: paragraphs become `<text>`; bold, italic, underline, strikethrough, superscript and subscript map to DocLang formatting elements; links become nested `<text><href uri="…"/>…</text>` with absolute URLs; `<br>` is kept as a literal line break via `<content>`.
- **Headings**: `h1`–`h6` become `<heading level="n">`.
- **Lists**: `ul`/`ol` become `<list>` / `<list class="ordered">` with `<ldiv/>` items, nested lists, and task-list checkboxes as `<marker><checkbox class="selected|unselected"/></marker>`. Definition lists become lists with bold terms.
- **Tables**: converted to OTSL (`fcel`, `ecel`, `ched`, `rhed`, `lcel`, `ucel`, `xcel`, `nl`) with correct handling of `colspan`/`rowspan`, header rows, `scope`, captions, and padding so every row satisfies the rectangular rule. Layout tables (`role=presentation`, nested tables, single-cell tables, LaTeXML equation tables) are unwrapped instead.
- **Code**: `<pre>` blocks become `<code>` with a GitHub Linguist language label (e.g. `Python`, `JavaScript`) detected from `language-*`/`lang-*` classes or `data-language`, and whitespace preserved in `<content>` (CDATA when needed). Inline `code`/`kbd`/`samp` become inline `<code>`.
- **Math**: recovers TeX source from KaTeX annotations, MathML `alttext` (arXiv/LaTeXML), Wikipedia math elements, and MathJax 2 and 3, emitting inline or block `<formula>` elements.
- **Pictures and figures**: images become `<picture>` with `<caption>` (from `figcaption`), `<description>` (from alt text), and `<src uri>`; lazy-loaded `data-src`/`srcset` sources are resolved and placeholder `data:` URIs skipped. Figures wrapping a table or code block attach the caption to that element.
- **Block quotes**: emitted as `<group><label value="blockquote"/>…</group>`.
- **Output panel**: shows character count and a rough token estimate, auto-copies when the browser allows it, and offers Copy, Download `.dclg`, and Close (Esc or click outside also close).

Output validates against the DocLang 0.10 XSD and Schematron rules with the reference toolkit (`doclang validate`).

## Installation

1. **Easy Mode**:
    * Go to the [Bookmarklet Installer](https://austegard.com/web-utilities/bookmarklet-installer.html?bookmarklet=page_to_doclang.js)
    * Drag the generated link to your bookmarks bar.
2. **Hard Mode**:
    * Copy the entire JavaScript code from the [page_to_doclang.js file](https://github.com/oaustegard/bookmarklets/blob/main/page_to_doclang.js).
    * Go to the generic [Bookmarklet Installer](https://austegard.com/web-utilities/bookmarklet-installer.html).
    * Paste the code into the installer.
    * Name the bookmarklet (e.g., "Page → DocLang").
    * Drag the generated link to your bookmarks bar.

## Usage

1. Open the page you want to convert. Optionally select the part you want.
2. Click the bookmarklet.
3. A panel appears with the DocLang XML. It is copied to the clipboard automatically if the browser permits; otherwise click **Copy**.
4. Click **Download .dclg** to save the file (named from the page title).
5. To check the output against the spec: `pip install "doclang[schematron-saxon]"` then `doclang validate file.dclg`.

## How It Works

1. **Pre-pass on the live page**: records TeX sources (MathJax, KaTeX, MathML `alttext`, Wikipedia's Parsoid `data-mw`) and checkbox states as `data-p2dl-*` attributes on visible elements, since Readability strips scripts, inputs and hidden accessibility MathML from its copy.
2. **Extraction**: the selection if present; otherwise Readability runs on a clone of the document (`keepClasses` on, so language and math classes survive) after nav/footer/edit-link junk is removed and lone-heading wrapper divs are unwrapped, which stops Readability from pruning section headings such as Wikipedia's; otherwise the heuristic picks and cleans a content root. Titles prefer the page's `h1` when `<title>` only decorates it.
3. **Conversion**: a recursive walker splits each container into block elements and inline runs. Inline runs become `<text>` blocks (a run holding only an image becomes a block `<picture>`); list items and table cells holding a single paragraph use DocLang's "virtual text" form to save tokens. Tables are first laid out on a grid so spans become OTSL merge tokens. All text is XML-escaped and control characters that XML forbids are dropped.
4. **Assembly**: wraps the blocks in `<doclang xmlns="https://www.doclang.ai/ns/v0" version="0.10">` with the generated `<head>`. Readability demotes `h1` to `h2`, so the page title is added back as the top-level heading.
5. **Display**: the panel lives in a shadow root with styles set through the CSSOM, so page CSS does not leak in and strict CSP or Trusted Types policies do not block it.

## Limitations

- No layout geometry (`<location>`) or page breaks: a web page has no fixed pages, so the output is a flat reading-order document.
- Header cells in tables that use `<td>` instead of `<th>` (common in arXiv HTML) are emitted as regular `fcel` cells.
- Content rendered inside iframes, canvas, or closed shadow DOM is not captured.
- Readability's judgment decides what counts as the main content; select the region manually when it guesses wrong.

## Source Code

[https://github.com/oaustegard/bookmarklets/blob/main/page_to_doclang.js](https://github.com/oaustegard/bookmarklets/blob/main/page_to_doclang.js)
