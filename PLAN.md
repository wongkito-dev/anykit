# ANYKIT

## Product Development Plan

Version: 1.0  
Project Type: Privacy-First Web Application  
Architecture: Client-Side Processing  
Deployment: Vercel / Self-Hosted  
Primary Language: TypeScript

---

# 1. PROJECT OVERVIEW

## 1.1 About Anykit

Anykit is a lightweight, privacy-first web application that provides essential PDF and Image processing tools.

The main objective is to provide users with useful document and image utilities without requiring them to upload their files to third-party servers.

Anykit is designed for:

- Individual users.
- Developers.
- Freelancers.
- Small businesses.
- Enterprise environments.
- Organizations with strict data privacy requirements.

## 1.2 Core Philosophy

**Your files. Your device. Your control.**

Anykit follows a privacy-first architecture.

Core principles:

1. No user file uploads to application servers.
2. No permanent or temporary server-side file storage.
3. No database.
4. No user accounts or authentication requirements.
5. No third-party file processing services.
6. No analytics or tracking scripts.
7. No external APIs for file processing.
8. All file processing happens locally inside the user's browser.
9. Users retain control of their original files and processed results.

The server is only responsible for delivering the application and its static assets.

## 1.3 Security & Compliance Direction

Anykit must be developed with security principles aligned with ISO/IEC 27001:2022.

Important considerations:

- Confidentiality.
- Integrity.
- Availability.
- Data minimization.
- Privacy by design.
- Least privilege.
- Secure development lifecycle.
- Secure configuration.
- Risk-based security controls.

IMPORTANT:

Do not claim that Anykit is ISO/IEC 27001:2022 certified.

The application should support privacy and security practices aligned with the standard. Organizational certification requires a separate Information Security Management System (ISMS), implementation evidence, and an appropriate certification audit.

---

# 2. TECHNOLOGY STACK

Keep the stack lightweight. Avoid unnecessary frameworks, dependencies, and abstractions.

## 2.1 Core Technologies

| Technology | Purpose                                    |
| ---------- | ------------------------------------------ |
| HTML5      | Application structure                      |
| CSS3       | Styling and Neobrutalism design            |
| TypeScript | Application logic and type safety          |
| Node.js    | Development environment and build tooling  |
| Vite       | Lightweight development server and bundler |
| npm        | Package management                         |

Use Vanilla TypeScript without React or Vue.

The application should remain lightweight and easy to maintain.

## 2.2 Recommended Dependencies

### PDF Processing

- `pdf-lib`: PDF creation, merging, splitting, and embedding signatures.
- `pdfjs-dist`: PDF rendering and page previews.

### Image Processing

Use native browser capabilities wherever possible:

- Canvas API.
- ImageBitmap API.
- HTMLCanvasElement.
- Blob API.
- File API.

Do not install image-processing libraries unless a specific feature cannot reasonably be implemented with native browser APIs.

### Testing

- Vitest: Unit testing.
- Playwright: Browser-based integration and end-to-end testing.

Only add dependencies that provide meaningful value.

## 2.3 Architecture Decision

Anykit must use a static frontend architecture.

```text
User's Browser
      |
      v
Anykit Web Application
      |
      v
Local File Processing
      |
      +---- PDF Processing
      |
      +---- Image Processing
      |
      v
Browser Memory (RAM)
      |
      v
Download Result to User's Device
```

No document or image data should be transmitted to the application server.

Node.js and Vercel are used to build and serve the application, not to process user files.

---

# 3. APPLICATION FEATURES

## 3.1 PDF TOOLS

Create a dedicated PDF tools section.

### A. Compress PDF

Purpose:
Reduce PDF file size.

Requirements:

- Accept PDF files.
- Support drag-and-drop.
- Support file selection.
- Display original file size.
- Allow users to choose compression settings where supported.
- Display processed file size.
- Display compression percentage.
- Allow users to download the compressed PDF.

Compression implementation:

Use PDF.js to render pages and Canvas to create optimized image-based PDF output when users select raster compression.

Use pdf-lib for PDF document manipulation.

IMPORTANT:

- Provide a clear warning that raster compression can remove selectable text, links, forms, and vector quality.
- Do not silently rasterize PDFs.
- Preserve original files.
- Explain when compression cannot significantly reduce file size.
- Do not claim lossless compression when the output is lossy.

### B. Merge PDF

Purpose:
Combine multiple PDF documents into one PDF.

Requirements:

- Accept multiple PDF files.
- Allow drag-and-drop.
- Display selected files.
- Allow users to reorder documents.
- Allow users to remove selected documents.
- Merge documents in the selected order.
- Display the resulting file size.
- Download the merged PDF.

Implementation:
Use pdf-lib.

### C. Split PDF

Purpose:
Extract selected pages from a PDF document.

Requirements:

- Accept PDF files.
- Display PDF page count.
- Allow users to select individual pages.
- Support page ranges.

Examples:

- Pages 1-5.
- Pages 2, 4, 6.
- Pages 1-3, 7, 9-12.

- Generate a separate PDF containing selected pages.
- Support extracting all pages as individual PDFs.
- Allow users to download results.

Implementation:
Use pdf-lib and PDF.js for previewing.

### D. Sign PDF

Purpose:
Allow users to add a visual signature to PDF documents.

Requirements:

- Accept PDF files.
- Display document preview.
- Provide a signature drawing area.
- Allow mouse and touchscreen drawing.
- Allow users to clear and redraw signatures.
- Support signature positioning on PDF pages.
- Support signature resizing.
- Allow users to navigate between pages.
- Embed the signature into the PDF.
- Download the signed document.

Implementation:

- Use HTML Canvas for drawing signatures.
- Use pdf-lib to embed signatures into PDF pages.

IMPORTANT:
This feature provides visual electronic signatures. It does not provide certificate-based cryptographic digital signatures or independently verify signer identity.

---

## 3.2 IMAGE TOOLS

Create a dedicated Image tools section.

### A. Compress Image

Purpose:
Reduce image file size while maintaining acceptable visual quality.

Supported formats:

- JPEG / JPG.
- PNG.
- WebP.

Requirements:

- Accept image files.
- Support drag-and-drop.
- Display image preview.
- Display original file size.
- Allow users to select compression quality.
- Display estimated or actual output size.
- Display compression percentage.
- Allow users to download the compressed image.

Compression options:

- Low compression.
- Balanced compression.
- High compression.
- Custom quality slider.

Implementation:
Use native browser Canvas and Blob APIs.

IMPORTANT:

- Explain that lossy compression may reduce image quality.
- PNG compression should not be presented as equivalent to JPEG/WebP quality compression.
- Preserve transparency when the selected output format supports it.

### B. Image Converter

Purpose:
Convert images from one format to another.

Supported conversions:

- PNG to JPG.
- PNG to WebP.
- JPG to PNG.
- JPG to WebP.
- WebP to PNG.
- WebP to JPG.

Requirements:

- Accept image files.
- Preview the original image.
- Select the output format.
- Display output file extension.
- Preserve image dimensions unless users explicitly request resizing.
- Download the converted image.

Implementation:
Use Canvas API and Blob conversion.

IMPORTANT:

- Explain that converting transparent PNG images to JPG requires a background color.
- Preserve transparency when supported.
- Do not silently change image dimensions.
- Validate actual image MIME types rather than relying only on file extensions.

---

# 4. USER INTERFACE & DESIGN SYSTEM

## 4.1 Design Direction

Use a modern Neobrutalism design style.

The interface should feel:

- Bold.
- Minimal.
- Functional.
- Modern.
- Distinctive.
- Professional.

Avoid:

- Excessive gradients.
- Glassmorphism.
- Unnecessary animations.
- Excessive decorative elements.
- Emoji.
- Overcomplicated layouts.

## 4.2 Color System

The color palette must be configurable through CSS variables.

Default suggested palette:

| Role       | Color   |
| ---------- | ------- |
| Background | #F5F1E8 |
| Surface    | #FFFFFF |
| Primary    | #B8E0D2 |
| Secondary  | #FFD6A5 |
| Accent     | #FF8FA3 |
| Text       | #1F1F1F |
| Border     | #1F1F1F |

Use the following CSS variable architecture:

```css
:root {
  --color-background: #f5f1e8;
  --color-surface: #ffffff;
  --color-primary: #b8e0d2;
  --color-secondary: #ffd6a5;
  --color-accent: #ff8fa3;
  --color-text: #1f1f1f;
  --color-border: #1f1f1f;

  --border-width: 2px;
  --border-radius: 8px;
  --shadow-offset: 4px;
  --shadow-color: #1f1f1f;
}
```

All components must reference CSS variables instead of hardcoding colors.

Changing the variables should allow the entire application palette to be customized.

## 4.3 Neobrutalism Components

Implement reusable styles for:

- Buttons.
- Cards.
- File upload areas.
- Navigation.
- Input fields.
- Select dropdowns.
- Range sliders.
- Dialogs.
- Notifications.
- Progress indicators.
- File information panels.

Visual characteristics:

- Thick dark borders.
- Solid color backgrounds.
- Hard offset shadows.
- Clear typography.
- High contrast.
- Simple geometric shapes.

Example button:

```css
.button {
  border: var(--border-width) solid var(--color-border);
  border-radius: var(--border-radius);
  background: var(--color-primary);
  color: var(--color-text);
  box-shadow: var(--shadow-offset) var(--shadow-offset) 0 var(--shadow-color);
  font-weight: 700;
  transition:
    transform 120ms ease,
    box-shadow 120ms ease;
}

.button:active {
  transform: translate(3px, 3px);
  box-shadow: 1px 1px 0 var(--shadow-color);
}
```

## 4.4 Theme Customization

Provide a configurable color palette.

Requirements:

- Use CSS custom properties.
- Support at least three predefined color themes.
- Allow users to switch themes.
- Provide a default theme.
- Make it easy for self-hosting users to customize colors through CSS variables.
- Theme selection may be stored locally as a non-sensitive UI preference.

Do not store user documents or processing data in LocalStorage.

---

# 5. APPLICATION PAGES

## 5.1 Home Page

The homepage must communicate Anykit's privacy-first value proposition.

Suggested content:

Hero title:
"Your Files. Your Device. Your Control."

Subtitle:
"Simple PDF and image tools. Process your files locally without uploading them to a server."

Display:

- PDF tools.
- Image tools.
- Privacy explanation.
- Supported formats.
- How it works.

Include a clear privacy statement explaining that file processing happens in the browser.

## 5.2 PDF Tools Page

Display all available PDF tools:

- Compress PDF.
- Merge PDF.
- Split PDF.
- Sign PDF.

Each tool should have:

- Tool title.
- Short description.
- File upload interface.
- Processing interface.
- Download result interface.

## 5.3 Image Tools Page

Display:

- Compress Image.
- Image Converter.

Each tool should have:

- Tool title.
- Short description.
- File upload interface.
- Preview.
- Processing settings.
- Download result interface.

## 5.4 Privacy Page

Create a dedicated privacy and security explanation page.

Explain:

- Files are processed locally in the browser.
- Files are not uploaded to Anykit servers.
- No database is used.
- No user file storage is implemented.
- No third-party processing services are used.
- Processing data exists temporarily in browser memory.
- Users can close the page to terminate the processing session.

Be transparent about browser limitations and the fact that browser memory and downloaded files remain under the user's device and browser management.

---

# 6. SECURITY & PRIVACY REQUIREMENTS

Security is a core product requirement, not an optional enhancement.

## 6.1 Data Handling

STRICT REQUIREMENTS:

- Never upload user files to the server.
- Never store user files on the server.
- Never create temporary server-side file storage.
- Never implement database functionality.
- Never send file contents to external APIs.
- Never log file contents.
- Never log sensitive document metadata unnecessarily.
- Never implement analytics or tracking scripts.
- Never implement session recording.
- Never collect unnecessary personal information.

All processing must happen locally in browser memory.

## 6.2 Browser Memory Management

- Use object URLs for previews where appropriate.
- Revoke object URLs when no longer needed.
- Release references to processed buffers when possible.
- Clear temporary processing state after completion or cancellation.
- Prevent unnecessary file copies.
- Avoid retaining document contents after the user leaves the tool.
- Handle browser memory limitations gracefully.

Do not claim guaranteed secure memory erasure because browser and JavaScript memory management is controlled by the runtime.

## 6.3 Input Validation

Validate:

- File MIME types.
- File extensions.
- File signatures where applicable.
- File sizes.
- PDF validity.
- Image dimensions.
- Unsupported formats.

Never trust the file extension alone.

Handle:

- Corrupted PDFs.
- Password-protected PDFs.
- Invalid image files.
- Very large files.
- Unsupported formats.
- Malformed input.

## 6.4 Application Security

Implement:

- Content Security Policy (CSP).
- Strict security headers.
- Safe DOM manipulation.
- No unsafe HTML rendering.
- Dependency auditing.
- Secure default configurations.
- TypeScript strict mode.
- Error handling without exposing sensitive information.

Avoid unnecessary external connections.

Use a restrictive CSP that allows the locally bundled application and PDF worker resources required for processing.

## 6.5 Privacy Verification

Before release, verify using browser developer tools:

- No file upload requests.
- No external processing requests.
- No unexpected third-party connections.
- No file contents in application logs.
- No file contents in LocalStorage.
- No file contents in SessionStorage.
- No server-side file storage.
- No database connections.

The network tab should show only the requests necessary to load the application and its locally hosted assets.

---

# 7. SELF-HOSTING & DEPLOYMENT

Anykit must be suitable for both public access and private self-hosting.

## 7.1 Vercel Deployment

Requirements:

- Support deployment to Vercel.
- Use Vite production build.
- Serve static assets.
- Avoid unnecessary serverless functions.
- Avoid server-side file processing.
- Do not require environment variables for core functionality.
- Ensure PDF.js worker assets are bundled locally.
- Verify all routes work after deployment.

Vercel should only host and serve the application.

## 7.2 Self-Hosting

The application must be easy to self-host.

Requirements:

- No mandatory external services.
- No database installation.
- No backend configuration.
- No mandatory environment variables.
- No paid API keys.
- No third-party service dependencies.

Provide documentation for:

1. Installing Node.js.
2. Cloning or downloading the repository.
3. Installing dependencies.
4. Running the development environment.
5. Building production assets.
6. Hosting the generated static files using a web server.
7. Deploying with Vercel.

Production output must be deployable as static files.

## 7.3 Hosting Compatibility

Target:

- Vercel.
- Nginx.
- Apache.
- Static hosting providers.
- Private internal web servers.

Do not make the application dependent on Vercel-specific functionality.

---

# 8. PROJECT STRUCTURE

All application development must remain inside one project root directory:

`./anykit/`

Suggested structure:

```text
anykit/
├── public/
│   └── favicon.svg
│
├── src/
│   ├── components/
│   │   ├── Header.ts
│   │   ├── Footer.ts
│   │   ├── Button.ts
│   │   ├── FileDropzone.ts
│   │   ├── FilePreview.ts
│   │   ├── ProgressBar.ts
│   │   └── Notification.ts
│   │
│   ├── tools/
│   │   ├── pdf/
│   │   │   ├── compress.ts
│   │   │   ├── merge.ts
│   │   │   ├── split.ts
│   │   │   └── sign.ts
│   │   │
│   │   └── image/
│   │       ├── compress.ts
│   │       └── convert.ts
│   │
│   ├── utils/
│   │   ├── file-validation.ts
│   │   ├── file-size.ts
│   │   ├── download.ts
│   │   └── memory.ts
│   │
│   ├── styles/
│   │   ├── main.css
│   │   ├── variables.css
│   │   ├── components.css
│   │   ├── layout.css
│   │   └── responsive.css
│   │
│   ├── pages/
│   │   ├── home.ts
│   │   ├── pdf.ts
│   │   ├── image.ts
│   │   └── privacy.ts
│   │
│   ├── app.ts
│   └── main.ts
│
├── tests/
│   ├── unit/
│   └── e2e/
│
├── index.html
├── package.json
├── package-lock.json
├── tsconfig.json
├── vite.config.ts
├── vercel.json
├── .gitignore
├── README.md
├── PLAN.md
└── CLAUDE.md
```

Keep the structure modular but avoid unnecessary abstraction.

Do not create multiple repositories, separate applications, or unrelated project directories.

All source code, configuration, documentation, and tests must stay inside the Anykit project root.

---

# 9. DEVELOPMENT BEST PRACTICES

## 9.1 TypeScript

- Enable strict mode.
- Avoid `any` whenever possible.
- Define reusable interfaces and types.
- Use clear function names.
- Avoid unnecessary type assertions.
- Handle nullable values explicitly.
- Use proper error types.
- Keep functions focused and maintainable.

## 9.2 Code Organization

- Separate UI from processing logic.
- Keep PDF and Image processing modules independent.
- Reuse common file validation and download utilities.
- Avoid duplicated code.
- Avoid unnecessary global state.
- Avoid oversized files.
- Use clear naming conventions.
- Write comments for complex processing logic.

## 9.3 Performance

- Use lazy loading for tool modules.
- Avoid loading PDF processing libraries until necessary.
- Use Web Workers for expensive processing when appropriate.
- Keep the initial application bundle lightweight.
- Avoid blocking the main UI thread.
- Provide processing progress when technically possible.
- Handle large files without freezing the interface.

## 9.4 Accessibility

- Support keyboard navigation.
- Use semantic HTML.
- Provide accessible labels.
- Maintain adequate color contrast.
- Provide clear focus states.
- Do not rely on color alone to communicate status.
- Support mobile touch interactions.

---

# 10. TESTING & QUALITY ASSURANCE

Every feature must be tested before being considered complete.

## 10.1 PDF Testing

- [ ] Compress PDF works.
- [ ] Compression settings work.
- [ ] Merge PDF works.
- [ ] File ordering works.
- [ ] Split PDF works.
- [ ] Page range parsing works.
- [ ] Sign PDF works.
- [ ] Signature positioning works.
- [ ] Downloaded PDFs can be opened.
- [ ] Original files remain unchanged.

## 10.2 Image Testing

- [ ] Compress Image works.
- [ ] Image quality settings work.
- [ ] PNG conversion works.
- [ ] JPG conversion works.
- [ ] WebP conversion works.
- [ ] Transparency is handled correctly.
- [ ] Image dimensions are preserved.
- [ ] Invalid files are rejected.
- [ ] Downloaded images can be opened.

## 10.3 Privacy Testing

- [ ] No file uploads.
- [ ] No database connections.
- [ ] No server-side file storage.
- [ ] No third-party processing services.
- [ ] No tracking scripts.
- [ ] No file content in LocalStorage.
- [ ] No file content in SessionStorage.
- [ ] No unexpected network requests.
- [ ] Object URLs are released appropriately.
- [ ] Temporary browser state is cleared when appropriate.

## 10.4 Deployment Testing

- [ ] Vite production build succeeds.
- [ ] Vercel deployment works.
- [ ] PDF worker loads correctly.
- [ ] Static hosting works.
- [ ] Application routes work.
- [ ] Responsive layout works.
- [ ] No console errors.
- [ ] No broken assets.

---

# 11. IMPLEMENTATION PHASES

Work through the following phases sequentially.

## Phase 1: Foundation & Design System

- Initialize Vite with TypeScript.
- Configure strict TypeScript.
- Create the application structure.
- Build the Neobrutalism design system.
- Implement configurable CSS variables.
- Implement navigation and responsive layouts.
- Create the homepage.

Deliverable: A functional application shell and design system.

## Phase 2: Shared File Utilities

- Implement drag-and-drop.
- Implement file selection.
- Implement file validation.
- Implement file size formatting.
- Implement file previews.
- Implement download utilities.
- Implement memory cleanup utilities.

Deliverable: Reusable file handling components.

## Phase 3: PDF Tools

Implement:

1. Merge PDF.
2. Split PDF.
3. Sign PDF.
4. Compress PDF.

Deliverable: All PDF tools operational.

## Phase 4: Image Tools

Implement:

1. Compress Image.
2. Image Converter.

Deliverable: All Image tools operational.

## Phase 5: Privacy & Security

- Implement security headers.
- Configure CSP.
- Verify local-only file processing.
- Audit network requests.
- Review dependency security.
- Verify browser memory management.
- Verify error handling.

Deliverable: Privacy and security verification report.

## Phase 6: Testing & Optimization

- Write unit tests.
- Write integration tests.
- Write end-to-end tests.
- Test large files.
- Test malformed files.
- Optimize loading performance.
- Verify mobile responsiveness.
- Verify production builds.

Deliverable: Tested production-ready application.

## Phase 7: Deployment & Documentation

- Configure Vercel deployment.
- Verify static hosting compatibility.
- Write installation documentation.
- Write self-hosting documentation.
- Document privacy architecture.
- Document supported formats and limitations.

Deliverable: Production-ready Anykit with self-hosting documentation.

---

# 12. DEFINITION OF DONE

Anykit is considered complete only when:

1. All six tools are functional.
2. All file processing occurs inside the user's browser.
3. No user files are transmitted to application servers.
4. No database is required.
5. No backend file processing is implemented.
6. No third-party processing APIs are used.
7. The application is responsive.
8. The Neobrutalism design system is consistent.
9. Color themes are configurable.
10. TypeScript strict mode is enabled.
11. Tests pass.
12. Vercel deployment works.
13. Static self-hosting works.
14. Documentation is complete.
15. Security and privacy verification is documented.

Do not consider a static UI or non-functional prototype a completed project.

All core tools must work with real user files.

---

# 13. FINAL DEVELOPMENT INSTRUCTIONS

Before starting implementation:

1. Read this PLAN.md completely.
2. Read CLAUDE.md and follow all project security restrictions.
3. Inspect only the current Anykit project directory.
4. Review the proposed architecture.
5. Identify potential technical limitations before implementation.
6. Implement the project phase by phase.

Additional instructions:

- Work exclusively inside the current Anykit project directory.
- Do not inspect or modify unrelated projects.
- Do not access any database.
- Do not install unnecessary dependencies.
- Do not introduce a backend unless explicitly authorized.
- Do not upload files to any server.
- Do not add external tracking or analytics.
- Do not claim ISO certification.
- Do not leave core features as placeholders.
- Do not stop after completing the homepage.
- Keep the code lightweight, maintainable, and production-ready.

If an implementation requirement conflicts with privacy or security principles, prioritize privacy and security and explain the trade-off.

At the end of each phase, report:

- Features completed.
- Files created or modified.
- Dependencies added.
- Tests performed.
- Known limitations.
- Remaining tasks.

Only mark a phase complete after its acceptance criteria have been verified.

**FINAL PRODUCT PRINCIPLE: Anykit should make file processing convenient without requiring users to surrender control of their files.**
