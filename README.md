# bench.

A small, local-first collection of file tools. Built with Next.js, Tailwind CSS, and a healthy
distrust of upload buttons.

## Live deployment

- **Production:** https://bench-beta-nine.vercel.app
- **Project:** `bench` on Vercel
- **Deploy again:** `npx vercel@latest deploy --prod --yes`
- Optional SauceNAO support uses the `SAUCENAO_API_KEY` environment variable in the Vercel project.

The reverse-search route is configured for a 90-second function duration because IQDB can queue.
A Vercel plan whose function limit is lower will clamp or time out slow IQDB requests.

## The workbench

| Tool | What it does |
| --- | --- |
| **Image to PDF** | Drop images, arrange the exact page order, and export one PDF. |
| **Word to PDF** | Render a `.docx` page by page into a layout-preserving PDF. |
| **PDF to Word** | Extract selectable PDF text into an editable `.docx` file. |
| **PDF to Images** | Export PDF pages as PNG or JPG files in one ZIP. |
| **PDF Merge** | Combine PDFs, then drag, rotate, and remove pages before export. |
| **Batch Resize** | Fit or crop a folder of images to one frame and download a ZIP. |
| **Text Cleanup** | Strip HTML, fix spacing, unwrap lines, and export plain text. |
| **Video Converter** | Trim a clip, then export a looping GIF or an MP4 with the original audio. |
| **Pixiv Finder** | Look up a Pixiv artwork by ID, or reverse-search an image with IQDB or SauceNAO. |

Eight tools run entirely in the browser. Pixiv Finder is the deliberate exception: it calls Pixiv,
IQDB, or SauceNAO only when you press search, through small server routes that do not store files or
history. There are no accounts or analytics. The dashboard at `/dashboard` puts all nine apps on one
searchable screen.

## Theme and language

The interface uses white surfaces with `#92a2ca` periwinkle highlights and ink `#1c2433`. It is
built for normal-text contrast: #566da1 for accent text, #5b667a for muted copy, and dark ink on the
#92a2ca highlight. Chinese typography falls back to PingFang SC, Microsoft YaHei, or Noto Sans SC.

The app is bilingual English/Chinese. A first visit defaults to Chinese; the EN/中文 switch is in
the desktop header and the mobile menu, and the choice persists in `localStorage("bench-lang")`.
Translations live in `lib/i18n/zh-auto.json` with curated overrides and polish rules in
`lib/i18n/zh.ts`. A DOM pass translates server-rendered labels, form attributes, and dynamically
added tool output after hydration; editable text and extracted document text are deliberately
skipped so the user's content is never rewritten.

## Image to PDF

- JPG, PNG, WebP, GIF, BMP, and AVIF inputs (subject to browser decoding support)
- Drag rows or use the arrow buttons to set page order
- A4, US Letter, or fit-to-image page sizes
- Auto, portrait, or landscape orientation
- Four margin presets
- Up to 100 images per export; images are downscaled to a 3200px long edge

The PDF is assembled with [jsPDF](https://github.com/parallax/jsPDF). Transparent areas are
flattened onto white, and animated images use their first frame.

## Word to PDF

- One `.docx` at a time, up to 50 pages and 50 MB
- Standard, High, and Print render quality
- Page size and orientation follow the document
- Layout, tables, and images are preserved by rendering each page
- The output PDF is image-based: its text is not selectable

Rendering uses [docx-preview](https://github.com/VolodymyrBaydalka/docxjs) and
[html2canvas-pro](https://github.com/yorickshan/html2canvas-pro), with jsPDF assembling the pages.
Legacy `.doc` files are not supported.

## PDF to Word

- One text-based PDF at a time, up to 200 pages and 100 MB
- Extracted lines are grouped into paragraphs in reading order
- Optional heading detection based on relative font size
- Output opens in Word, Pages, Google Docs, and other `.docx` editors

This is a text conversion, not OCR. Scanned or image-only PDFs are rejected with a clear message.
Images, charts, stamps, and precise positioning are not copied, and complex columns or tables may
reflow.

## PDF to Images

- PNG or JPG output at 72, 150, or 300 DPI
- Optional page range such as `1-3,5`
- One image per page, plus a ZIP containing every selected page
- Up to 100 pages and 100 MB per PDF
- Oversized canvases are capped to a safe side length and area

Pages are rendered with [PDF.js](https://mozilla.github.io/pdf.js/) and zipped with
[JSZip](https://stuk.github.io/jszip/).

## PDF Merge

- Drop up to 20 PDFs, with 200 pages and 100 MB total
- Drag pages to reorder, or use the earlier/later buttons
- Rotate any page in 90° steps and remove individual pages or whole source files
- Pages are copied from the originals, so text and images keep their quality
- Exports one merged PDF

Outlines, bookmarks, forms, and links are not carried into the merged file. Password-protected
PDFs must be unlocked first. Page operations and the final merge use
[pdf-lib](https://github.com/Hopding/pdf-lib).

## Batch Resize

- Up to 100 images per batch, 25 MB each
- Target width and height from 16 to 8,000px, capped at 40 megapixels
- Fit inside (keep the whole frame) or Crop to fill (exact size, center crop)
- Output as Match source, JPG, PNG, or WebP
- JPEG/WebP quality from 50 to 95
- Optional “Don’t enlarge” behavior for Fit inside
- One ZIP plus individual download links for every output

Match source keeps JPG and WebP, while GIF, BMP, and AVIF are saved as PNG because browsers do not
encode those formats. Animated GIFs are flattened to their first frame. Resizing is done through the
browser’s image engine, so EXIF rotation is applied.

## Text Cleanup

- Seven independent rules: collapse spaces/tabs, trim lines, remove blank lines, join wrapped lines,
  straighten smart quotes and dashes, strip HTML, and fix punctuation spacing
- Live word, character, line, and reading-time counts
- Clean, copy, clear, load a sample, or download as `.txt`
- `Ctrl`/`Cmd` + `Enter` cleans the editor

This is a find-and-fix pass over whitespace, punctuation, quotes, and markup. Words are never
rewritten, summarized, or spell-corrected. With every rule off, line endings and invisible characters
are still normalized.

## Video Converter

- MP4, WebM, MOV, and M4V inputs supported by the browser, up to 200 MB
- Trim any window with draggable start/end handles, or type exact times. GIF clips are capped at 20 seconds; MP4 can use the full video.
- **GIF:** widths of 240, 360, or 480px; 8/12/15 FPS; 128/192/256 colors; optional looping
- **MP4:** original resolution and audio preserved; browser-recorded in real time
- One file, generated and downloaded locally

GIF frames are decoded by a hidden `<video>` element, drawn to a canvas, quantized, and assembled with
[gifenc](https://github.com/mattdesl/gifenc). MP4 export uses the browser's `MediaRecorder` with
`captureStream()`; Chrome and Edge support H.264/AAC MP4 recording, while Firefox and Safari may not.
MP4 recording happens in real time, so a five-minute clip takes about five minutes. There is no
20-second cap for MP4. The converter keeps the preview silent while recording but still captures the
source audio track.

## Pixiv Finder

- **By artwork ID:** up to six numeric IDs or `pixiv.net/artworks/...` links at once
- **Reverse image search:** upload an image and search IQDB, or SauceNAO when a key is configured
- R-18 previews start blurred; reveal them deliberately
- Proxy routes keep Pixiv's image CDN working without exposing the browser to its referrer rules
- IQDB is keyless but can queue; allow up to roughly 75 seconds
- SauceNAO requires `SAUCENAO_API_KEY`; anonymous API access is refused by SauceNAO

Artwork-ID lookups send only the numeric ID to Pixiv's public AJAX endpoint. Reverse searches resize
the chosen image to at most 1600px, convert it to JPEG in the browser, and send it through
`/api/reverse-search` to the selected provider. Bench keeps no file or search history. Pixiv, IQDB,
and SauceNAO log requests under their own policies. This tool needs the network; the rest of the
bench does not.

Set the optional key in `.env.local` and restart:

```bash
SAUCENAO_API_KEY=your_key_here
```

The dashboard and tool page report whether SauceNAO is configured. Without a key, IQDB remains
available.

## Dashboard

`/dashboard` is a client-side launcher over the same tool registry. It includes live search, filters
for PDF, Images, Text, Video, and Art, tool counts, and the latest addition callout. It links to the
same tool pages and adds no storage or server-side behavior.

## Run it locally

```bash
npm install
npm run dev
```

Open <http://localhost:3000>.

```bash
npm run typecheck   # TypeScript
npm run build       # production build
npm run start       # serve the production build
```

Node.js 20.9 or newer is required by Next.js 16. Set `NEXT_PUBLIC_SITE_URL` when deploying so
metadata resolves against the public origin (it defaults to `http://localhost:3000`). The
reverse-search route allows a 90-second request on a self-hosted Node server because IQDB can queue;
a hosting platform with a shorter function limit can cut IQDB off earlier. Copy `.env.example` to
`.env.local` if you want to add the optional SauceNAO key.

## Structure

```
app/
  page.tsx                       landing page
  dashboard/page.tsx             nine-app dashboard
  tools/page.tsx                 workbench index
  api/pixiv/route.ts             Pixiv artwork metadata lookup
  api/pixiv/image/route.ts       allow-listed Pixiv image proxy
  api/reverse-search/route.ts    IQDB / SauceNAO reverse search
  tools/image-to-pdf/page.tsx    Image to PDF page and FAQ
  tools/docx-to-pdf/page.tsx     Word to PDF page and FAQ
  tools/pdf-to-docx/page.tsx     PDF to Word page and FAQ
  tools/pdf-to-images/page.tsx   PDF to Images page and FAQ
  tools/pdf-merge/page.tsx       PDF Merge page and FAQ
  tools/batch-resize/page.tsx    Batch Resize page and FAQ
  tools/text-cleanup/page.tsx    Text Cleanup page and FAQ
  tools/video-to-gif/page.tsx    Video Converter page and FAQ
  tools/pixiv-finder/page.tsx    Pixiv Finder page and FAQ
components/
  image-to-pdf/                  ordered image-to-PDF tool
  docx-to-pdf/                   Word document renderer and PDF assembly
  pdf-to-docx/                   text extraction and Word generation
  pdf-to-images/                 page renderer and ZIP export
  pdf-merge/                     page workspace, reordering, and PDF assembly
  batch-resize/                  image resizing and ZIP export
  text-cleanup/                  text editor, rules, and plain-text export
  video-to-gif/                  video trimmer, GIF encoder, and MediaRecorder MP4 export
  pixiv-finder/                  Pixiv ID lookup and reverse-image search UI
  dashboard/                     search, filters, and app launcher
  tools/                         shared dropzone, hero, FAQ, and download card
  site-header.tsx                sticky nav + mobile menu
  site-footer.tsx
  hero-preview.tsx               CSS-only product mock
  tool-card.tsx                  live tool cards
lib/
  tools.ts                       tool registry
  tool-icons.ts                  shared tool icon map
  reverse-search.ts              IQDB parser and SauceNAO normalizer
  pdf.ts                         PDF.js loading and canvas helpers
  download.ts                    filename cleanup and download helpers
  utils.ts                       class names, byte formatting, filename cleanup
types/
  gifenc.d.ts                    local typings for gifenc
```

## Privacy

Eight tools have no server routes, analytics, accounts, or file uploads. Their files are read into
browser memory, processed locally, and discarded when the tab is closed or refreshed. Object URLs are
created per file and revoked when a file is removed, replaced, or the list is cleared.

Pixiv Finder is the intentional exception. An ID lookup sends only the numeric ID to Pixiv. A reverse
search sends the prepared JPEG through `/api/reverse-search` to IQDB or SauceNAO only after you press
search. The proxy fetches Pixiv images without exposing them to the page directly. Bench writes no
files or history; the third-party service may log the request.

## Known limits

- Browser memory is the ceiling. Very large documents, high-DPI page exports, or big image batches
  can fail on low-memory devices.
- Word to PDF rasterizes pages, so its PDF text is not selectable and very unusual fonts may shift.
- PDF to Word does not perform OCR and does not recreate images or exact layout.
- PDF Merge does not preserve outlines, bookmarks, forms, or links.
- PDF to Images caps oversized canvases to avoid browser crashes; the exported resolution may be
  lower than requested for very large pages.
- Batch Resize does not reorder images; outputs follow upload order.
- GIF output is capped at 20 seconds and 240 frames, and has no audio. MP4 can use the full video,
  preserves audio, uses `MediaRecorder`, and needs Chrome or Edge. Recording is real time, so a long
  clip takes as long as it plays and the tab must stay visible; unusual codecs may not decode.
- Pixiv Finder needs network access. Pixiv's public endpoint cannot see private, deleted,
  region-locked, or login-only works. IQDB can queue for up to roughly 75 seconds. SauceNAO is only
  available with a server-side API key; without one, IQDB remains available.
- Reverse-image results are similarity suggestions, not authoritative attribution. Third-party
  results can include adult material; NSFW previews start blurred.
