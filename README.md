# Anykit

**Your files. Your device. Your control.**

Anykit is a lightweight, privacy-first web app with PDF and image tools. Every file is processed **inside your browser**. Nothing is uploaded, nothing is stored on a server, and there is no database, account, analytics or tracking.

| Tool            | Input                  | Output                      |
| --------------- | ---------------------- | --------------------------- |
| Compress PDF    | PDF                    | PDF                         |
| Merge PDF       | 2+ PDFs                | PDF                         |
| Split PDF       | PDF                    | PDF, or ZIP of single pages |
| Sign PDF        | PDF + drawn/PNG/JPG    | PDF                         |
| Compress Image  | JPG, PNG, WebP (batch) | JPG, PNG, WebP (+ ZIP)      |
| Image Converter | JPG, PNG, WebP (batch) | JPG, PNG, WebP (+ ZIP)      |

## Screenshots

<p align="center">
  <img src="docs/screenshots/home.png" alt="Anykit home page" width="820">
</p>

| PDF tools | Image tools |
| --- | --- |
| <img src="docs/screenshots/pdf-tools.png" alt="PDF tools overview" width="400"> | <img src="docs/screenshots/image-tools.png" alt="Image tools overview" width="400"> |

| Dark theme (Midnight) | Mobile |
| --- | --- |
| <img src="docs/screenshots/home-dark.png" alt="Home page in the Midnight dark theme" width="520"> | <img src="docs/screenshots/home-mobile.png" alt="Home page on a phone" width="240"> |

These screenshots come from the real app running in headless Chrome against the production build. They are regenerated with `npm run screenshots` (see [Screenshots and browser checks](#screenshots-and-browser-checks)).

## Usage

Every tool works the same way: **choose or drop a file, adjust the options, download the result.** Your original file is never changed, and nothing is uploaded.

### Merge PDF

1. Open **PDF tools → Merge PDF**.
2. Drop two or more PDFs (or click **Choose files**).
3. Put the files in order with the ↑ / ↓ buttons, or remove one with **Remove**.
4. Click **Merge N PDFs**, then **Download merged PDF**.

<img src="docs/screenshots/merge-pdf.png" alt="Merge PDF with three files and the merged result" width="720">

### Split PDF

1. Open **Split PDF** and drop one PDF. Page thumbnails appear.
2. Select pages by clicking thumbnails, or type ranges such as `1-3, 7, 9-12` or `8-` (page 8 to the end).
3. Choose **One PDF** (all selected pages together) or **Separate PDFs** (one PDF per page, in a ZIP).
4. Alternatively, click **Split every page into separate PDFs**.

<img src="docs/screenshots/split-pdf.png" alt="Split PDF with pages 1, 2 and 4 selected" width="720">

### Sign PDF

1. Open **Sign PDF** and drop the document.
2. **Draw** your signature with a mouse, pen or finger (choose ink colour and thickness), or **Upload image** with a PNG or JPG of your signature.
3. Go to the right page, then click **Place signature on this page**. Drag the signature to move it, and drag the pink corner to resize it. With the keyboard, use the arrow keys to move, `+` / `-` to resize and `Delete` to remove.
4. Use **Place on all pages** to repeat the signature on every page.
5. Click **Sign and create PDF**, then **Download signed PDF**.

> This adds a visual signature. It is not a certificate-based digital signature.

<img src="docs/screenshots/sign-pdf.png" alt="Sign PDF with a drawn signature placed on the page" width="720">

### Compress PDF

1. Open **Compress PDF** and drop a PDF.
2. Choose a method:
   - **Optimise (lossless):** keeps text, links and forms. Savings are usually small.
   - **Strong (image-based, lossy):** turns pages into compressed images. Best for scans and image-heavy PDFs. Choose **Light**, **Balanced** or **Strong**, and confirm that you understand text will no longer be selectable.
3. Click **Compress PDF**. Anykit shows the original size, the new size and the change. If the file did not get smaller, it says so.

<img src="docs/screenshots/compress-pdf.png" alt="Compress PDF: a 1.56 MB scanned brochure compressed to 77 KB" width="720">

### Compress Image

1. Open **Compress Image** and drop one or more JPG, PNG or WebP images.
2. Choose a level: **Low compression** (90%), **Balanced** (75%), **High compression** (50%) or **Custom**.
3. Optionally change the **Output format**. WebP is usually smallest and keeps transparency. You can also reduce the **Dimensions**.
4. Results update automatically. Compare the original and the result in the preview, then **Download** one image or **Download all (ZIP)**.

<img src="docs/screenshots/compress-image.png" alt="Compress Image: a 1.66 MB PNG photo compressed to a 114 KB WebP" width="720">

### Image Converter

1. Open **Image Converter** and drop images.
2. Choose **JPG**, **PNG** or **WebP**. The output file extension is shown, and the dimensions never change.
3. For JPG output of transparent images, pick the background colour that fills the transparent areas.
4. Download the converted images.

<img src="docs/screenshots/convert-image.png" alt="Image Converter: a transparent PNG converted to JPG with a white background" width="720">

### Themes

Use the **Theme** menu in the header to switch between Paper, Ocean, Citrus, Mono (high contrast) and Midnight (dark). See [Customising colours](#customising-colours) to add your own.

## Tech stack

- Vanilla **TypeScript** (strict mode), HTML5, CSS3. No UI framework.
- **Vite** for development and static production builds.
- **pdf-lib** for creating, merging, splitting and signing PDFs.
- **pdfjs-dist** (PDF.js) for page previews and image-based PDF compression.
- Native browser APIs (Canvas, `createImageBitmap`, Blob, File) for images.
- **Vitest** for unit tests.

Every PDF.js asset (worker, WebAssembly decoders, standard fonts, CMaps, ICC profile) is served from Anykit's own origin. No CDN is used.

## Requirements

- Node.js **22.13 or newer** (includes npm). Download it from the official Node.js website, or install it with your system package manager.

## Getting started

```bash
# 1. Get the code (clone the repository or download and extract the archive)
cd anykit

# 2. Install dependencies
npm install

# 3. Start the development server (http://localhost:5173)
npm run dev

# 4. Run the checks
npm run typecheck
npm test

# 5. Build the production files into dist/
npm run build

# 6. Preview the production build with the production security headers
npm run preview
```

`npm run dev` and `npm run build` first copy the PDF.js runtime assets from `node_modules/pdfjs-dist` into `public/pdfjs/` (see `scripts/copy-pdfjs-assets.mjs`). That folder is generated and is not committed.

## Deployment

`npm run build` creates a fully static site in `dist/`. Any web server that can serve static files can host it. No environment variables, backend, database or API keys are needed.

Routes use the URL hash (`#/pdf/merge`), so **no server rewrite rules are needed**, and the build uses relative paths, so it also works from a sub-folder (for example `https://intranet.example/tools/anykit/`).

### Vercel

1. Import the repository in Vercel (or run `vercel` with the Vercel CLI).
2. Vercel reads `vercel.json`: build command `npm run build`, output directory `dist`.
3. `vercel.json` sets the security headers (CSP, `X-Frame-Options`, HSTS, and more) and caching rules.

No serverless functions are used. Vercel only serves the static files.

### Nginx

Copy `dist/` to your web root and use `deploy/nginx.conf` as a starting point. It sets the security headers, the `.mjs` and `.wasm` MIME types PDF.js needs, and rejects request bodies, because Anykit never accepts uploads.

### Apache

Copy `dist/` to your web root and copy `deploy/apache.htaccess` to `dist/.htaccess`. This requires `mod_headers` and `mod_mime`.

### Other static hosts or private servers

Upload the contents of `dist/`. Make sure that:

- `.mjs` files are served as `text/javascript` and `.wasm` files as `application/wasm`;
- the security headers from `security.config.ts` are sent where possible. The production `index.html` also contains the CSP as a `<meta>` tag for hosts that cannot set headers.

## Customising colours

All colours come from CSS custom properties in `src/styles/variables.css`. Components never hard-code colours.

- Edit the `:root` block to change the default palette.
- Add a block such as `[data-theme='brand'] { --color-primary: …; }` to add a theme, then register it in `THEMES` in `src/utils/theme.ts`.

Built-in themes: **Paper** (default), **Ocean**, **Citrus**, **Mono** (high contrast) and **Midnight** (dark). Users can switch themes in the header. Only the theme name is saved, in `localStorage`.

Other design tokens: `--border-width`, `--border-radius`, `--shadow-offset`, `--shadow-color`, the spacing scale and the font stacks.

## Privacy architecture

```text
Browser ── loads static app (HTML/JS/CSS/wasm) ──▶ Web server (static files only)
   │
   ├─ File API: reads your file into browser memory
   ├─ pdf-lib / PDF.js (in-page + Web Worker) / Canvas: processing
   └─ Blob + object URL: you download the result
        (no network request carries file data)
```

- No file data leaves the browser: there is no upload code and no `fetch` with file data. The CSP `connect-src 'self'` also blocks connections to other sites.
- Files are validated by their real signature (magic bytes), not only by extension. Size and pixel limits are enforced.
- Temporary object URLs, image bitmaps and PDF.js documents are released when you leave a tool (`ResourceScope` in `src/utils/memory.ts`).
- File names are only inserted with `textContent`. There is no `innerHTML` anywhere.
- File contents are never logged or written to `localStorage` or `sessionStorage`.

Browsers manage memory themselves, so Anykit cannot guarantee secure erasure of memory.

Anykit follows privacy-by-design principles aligned with ISO/IEC 27001:2022. **Anykit is not ISO/IEC 27001 certified.** Certification applies to an organisation's information security management system, not to a piece of software.

## Limits and known limitations

| Item                      | Limit / behaviour                                                                                   |
| ------------------------- | --------------------------------------------------------------------------------------------------- |
| PDF size                  | 200 MB per file                                                                                     |
| Image size                | 60 MB and 50 megapixels per image                                                                   |
| Files per batch           | 30                                                                                                  |
| Encrypted PDFs            | Rejected with a clear message. Remove the password in your PDF app first.                           |
| Lossless PDF compression  | Restructures the file only. Savings are often small.                                                |
| Image-based PDF compression | Lossy. Removes selectable text, links, forms and bookmarks. Requires explicit consent.           |
| Sign PDF                  | Visual signature only. Not a certificate-based (PAdES) digital signature.                           |
| WebP output               | Needs a browser that can encode WebP (Chrome, Edge, Firefox; Safari 17+ may fall back). Anykit detects this and shows an error instead of saving the wrong format. |
| PNG "compression"         | PNG is lossless, so the quality setting does not apply. Choose WebP or JPG, or resize, for real savings. |
| Metadata                  | Re-encoded images lose their EXIF metadata, including GPS. Merged and split PDFs keep page content and annotations, but not bookmarks (outline); interactive form fields may not survive merging. |
| Very large files          | Limited by the device's memory. Mobile browsers have the strictest limits.                         |

## Project structure

```text
anykit/
├── deploy/                  Nginx & Apache examples
├── docs/screenshots/        README screenshots (npm run screenshots)
├── public/favicon.svg
├── scripts/
│   ├── copy-pdfjs-assets.mjs
│   └── screenshots.mjs      Headless-Chrome checks + screenshots
├── security.config.ts       Single source of truth for CSP and security headers
├── src/
│   ├── components/          Header, Footer, Button, FileDropzone, FilePreview,
│   │                        ProgressBar, Notification, SignaturePad, ToolShell
│   ├── pages/               home, pdf, image, privacy, not-found
│   ├── tools/pdf/           compress, merge, split, sign  (processing logic)
│   ├── tools/image/         compress, convert, encode     (processing logic)
│   ├── views/               Tool UIs, loaded lazily per tool
│   ├── utils/               validation, file size, download, memory, zip, …
│   ├── styles/              variables, layout, components, responsive
│   ├── app.ts               Hash router
│   └── main.ts              Entry point
├── tests/unit/              Vitest unit tests
├── vercel.json
└── vite.config.ts
```

## Scripts

| Script              | Purpose                                             |
| ------------------- | --------------------------------------------------- |
| `npm run dev`       | Development server                                  |
| `npm run build`     | Typecheck and production build into `dist/`         |
| `npm run preview`   | Serve `dist/` locally with production headers       |
| `npm test`          | Unit tests                                          |
| `npm run typecheck` | TypeScript strict type check                        |
| `npm run audit`     | `npm audit` of runtime dependencies                 |
| `npm run screenshots` | Browser checks + README screenshots (see below)   |

## Screenshots and browser checks

`npm run screenshots` (after `npm run build`) starts the preview server and a headless Google Chrome, and uses every tool with generated sample files. It then:

- saves the images in `docs/screenshots/`;
- checks that every downloaded result is valid (page counts, PDF/ZIP/WebP/JPG signatures, unchanged dimensions);
- checks that fake files are rejected and that raster compression needs consent;
- records every network request and console error. The run fails if any request leaves the app's origin, if any non-GET request (upload) is made, or if anything except the theme name is stored.

Samples, downloads and the temporary Chrome profile are kept in `.screenshots-tmp/` (git-ignored). Set `CHROME_PATH` if Chrome is not installed in the default macOS location.

## License

Anykit is free and open source under the [MIT License](LICENSE). You may use, copy, modify and distribute it, including for commercial purposes, as long as the copyright and license notice is kept.

Third-party libraries keep their own licenses: pdf-lib (MIT) and PDF.js (Apache-2.0). The license files for the PDF.js WebAssembly decoders are copied into `public/pdfjs/wasm/` by the build.
