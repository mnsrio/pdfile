# pdfile

**25 free PDF tools that run entirely in your browser. Your files never leave your device.**

[**Open pdfile →**](https://mnsrio.github.io/pdfile/)

![pdfile home page](public/howto/home.gif)

- **Private.** Nothing is uploaded. Every tool works on your own computer or phone. The site has no server, no account and no tracking.
- **Works offline.** After your first visit you can install pdfile as an app (PWA), and it keeps working without the internet.
- **Free, no limits.** No sign-up, no watermarks, no daily quota.
- **Three languages.** The interface is in Azerbaijani, English and Russian.

## Contents

- [Getting started](#getting-started)
- [Pages](#pages): Merge PDF, Split PDF, Organize pages, Crop PDF, Pages per sheet
- [Convert](#convert): File → PDF, PDF → File, Image & scan → PDF, PDF → Image, Create PDF, PDF to PDF/A
- [Edit & sign](#edit--sign): Edit PDF, Sign PDF, Forms, Page numbers, Watermark
- [Security](#security): Password, Redact PDF, Privacy
- [Optimize & check](#optimize--check): Compress PDF, OCR PDF, Repair PDF, Flatten PDF, Compare PDF, Workflow
- [How it works](#how-it-works) · [Development](#development) · [License](#license)

## Getting started

Every tool follows the same four steps:

1. **Open a tool** from the home page. Tools are grouped by what they do, and the search box finds one quickly: type, for example, "word" or "password".
2. **Add your files.** Click the button or drop files onto the page. Most tools take several files at once.
3. **Choose options** in the panel on the right. A preview shows the pages.
4. **Click the red button.** When it says **Done!**, click **Download**. Several result files come as one ZIP.

![All tools on the home page](docs/images/home.webp)

Tips:

- **Install as an app.** In Chrome or Edge, click the install icon in the address bar. On a phone, use *Add to Home Screen*.
- **Change the language** with the language menu in the top bar. Switch between light and dark mode with the moon icon.
- **See how a tool works**: every tool shows a short animation when you open it. Press **Don't show again** under it to hide it for that tool. The info icon in the top bar brings all the animations back.
- **Long jobs can be cancelled.** Heavy work runs in the background, so the page stays responsive and **Cancel** stops it at once.
- **Large files.** pdfile warns you when a file may be too big for your device's memory, which matters most on phones.

---

## Pages

### Merge PDF

The tabs at the top switch between the two modes and keep your files.

#### In sequence

Combine PDF, Word, Excel, PowerPoint and image files into one PDF. HTML, text, Markdown, CSV and EPUB files work too.

![Merge PDF](public/howto/merge.gif)

1. Add two or more files, in any mix. Everything that is not a PDF is converted as it loads.
2. In **Arrange files**, drag the cards into the order you want.
3. To go further, open **Arrange pages**: all pages of all files are on one screen. Drag them into any order, or point at a page to rotate or delete it. The colour under a page shows which file it comes from. **Reset** brings everything back.
4. Click **Merge into one PDF**.

#### Alternating

You scanned the fronts of the pages into one PDF and the backs into another. This tool merges them in the right order: front 1, back 1, front 2, back 2 …

![Alternate & mix](public/howto/alternate-mix.gif)

1. Add the fronts file first, then the backs file.
2. Turn on **Reverse the second file** if the backs were scanned last page first.
3. Click **Mix**.

### Split PDF

Cut one PDF into several files.

![Split PDF](public/howto/split.gif)

1. Add a PDF and choose a **Split mode**:
   - **Ranges**: type ranges such as `1-3, 5, 8-10`. Each range becomes a file.
   - **Every N pages**, or **Every page**.
   - **By bookmarks**: one file per chapter, named after the bookmark.
   - **By size**: files no bigger than the size you set.
   - **By text**: a new file starts on each page that contains your text, for example "Invoice".
   - **In half**: cuts two-page book scans into single pages.
2. The panel shows how many files will be made. Click **Split PDF**.

### Organize pages

Reorder, rotate, delete and extract pages, or add blank ones, all on one screen.

![Organize pages](public/howto/organize.gif)

1. Drag the pages into the order you want. Each page has buttons to rotate it, insert a blank page after it, or delete it.
2. To select pages, click them or type ranges such as `5-6`.
3. **All left** and **All right** rotate every page. When some pages are selected, they rotate only those.
4. **Remove selected pages** deletes the selection. You cannot remove every page.
5. **Extract selected pages** downloads the selection right away. Turn on **Save each page as a separate file** if you want one file per page.
6. **Reset** undoes all changes. Click **Apply changes** to download.

### Crop PDF

Trim page margins.

![Crop PDF](public/howto/crop.gif)

Enter how many millimetres to cut from each side. The dashed frame in the preview shows what remains. Apply it to all pages or to selected ones.

### Pages per sheet

Print 2, 4, 6, 9 or 16 pages on each sheet to save paper.

![Pages per sheet](public/howto/pages-per-sheet.gif)

1. Choose **Pages per sheet**, the paper size and the orientation.
2. Set the margin, the gap between pages, the order (row by row or column by column) and an optional border.
3. Click **Arrange on sheets**.

---

## Convert

In this group, the still pictures of tools that make a PDF from documents or pictures show the tool on the left and the real PDF it produced on the right.

### File → PDF

Converts Word, Excel, PowerPoint, HTML, EPUB, TXT, Markdown and CSV files to PDF.

![File to PDF](public/howto/file-to-pdf.gif)

Drop the files onto one area, even a mix of types in one go. The type is detected from each file. Click **Convert to PDF**. Several results come as one ZIP.

#### Word → PDF

Converts DOCX and DOC. Headers, footers, page numbers, columns, tables, lists, pictures and text boxes are kept.

![Word to PDF](docs/images/word-to-pdf.webp)

Fonts are replaced by the closest Noto font of the same kind (serif, sans or mono). In old `.doc` files, pictures and text boxes are left out. Choose **Auto**, **Portrait** or **Landscape**.

#### Excel → PDF

Converts XLSX and XLS. Visible sheets keep their column widths, cell colours, fonts and alignment. Pictures and charts (column, line, area, pie, scatter) are drawn as vectors.

![Excel to PDF](docs/images/excel-to-pdf.webp)

In old `.xls` files, charts and pictures are left out.

#### PowerPoint → PDF

Converts PPTX and PPT, one page per slide. Text, shapes, pictures, tables, charts, SmartArt, shadows and transparency are drawn. In old `.ppt` files, charts and embedded objects are left out.

![PowerPoint to PDF](docs/images/powerpoint-to-pdf.webp)

#### HTML → PDF

Turns a saved web page (`.html`) into a readable PDF.

![HTML to PDF](docs/images/html-to-pdf.webp)

For privacy, external images, styles and scripts are not loaded. Only images embedded in the file are used.

#### EPUB → PDF

Turns an EPUB book into a PDF for printing.

![EPUB to PDF](docs/images/epub-to-pdf.webp)

Chapters are laid out on A4 in order, each starting on a new page, and pictures are kept. Books with DRM protection cannot be opened.

#### Text → PDF

Turns TXT, Markdown and CSV files into a tidy PDF.

![Text to PDF](docs/images/text-to-pdf.webp)

Markdown keeps headings, lists, tables and code. CSV becomes a table, and a wide CSV gets a landscape page.

### PDF → File

The tabs at the top switch between the formats and keep your files.

The Word, Excel, PowerPoint, HTML, EPUB and CSV tabs can **recognize text on scanned pages** (OCR). Leave the switch on and pick the document's languages.

![PDF to File: the tabs keep your file](public/howto/pdf-to-file.gif)

#### Word

Creates an editable DOCX. Text comes across as headings, paragraphs and lists.

![PDF to Word](docs/images/pdf-to-word.webp)

Complex layouts are simplified. Turn on **Also add page pictures** to keep a picture of each page as well.

#### Excel

Moves tables from a PDF into XLSX columns. Choose **A sheet per page** or **All on one sheet**. Text that looks like a number is stored as a number.

![PDF to Excel](docs/images/pdf-to-excel.webp)

#### PowerPoint

Turns every page into a PPTX slide. Each page is placed on the slide as a picture, and its text goes into the slide notes.

![PDF to PowerPoint](docs/images/pdf-to-powerpoint.webp)

#### HTML

Writes one HTML file with headings, paragraphs and lists. It opens in any browser.

![PDF to HTML](docs/images/pdf-to-html.webp)

#### EPUB

Makes an EPUB book that reads well on phones and e-readers. Each page becomes a section, and the table of contents comes from the headings.

![PDF to EPUB](docs/images/pdf-to-epub.webp)

#### CSV

Copies the tables in a PDF into a CSV file (UTF-8, opens in Excel). A blank row separates pages.

![PDF to CSV](docs/images/pdf-to-csv.webp)

#### Text

Extracts all text as **Markdown** (with headings and lists) or **Plain text**.

![PDF to text](docs/images/pdf-to-text.webp)

### Image & scan → PDF

The tabs at the top switch between the two modes and keep your files.

#### Images

Supports JPG, PNG, WebP, GIF, BMP, TIFF, SVG, HEIC (iPhone photos) and JFIF.

![Image to PDF](public/howto/image-to-pdf.gif)

1. Add images and drag them into order.
2. Choose the page size (**Same as image**, A4 or Letter), the orientation and the margin.
3. Click **Convert to PDF**.

#### Scan

Turn paper documents into a PDF with your phone's camera.

![Scan to PDF](public/howto/scan.gif)

1. Click **Open camera** and capture each page, or use **Take or choose photos**.
2. Pick a **Filter**: Original, Grayscale or Black & white for crisp text.
3. Reorder or delete shots, then click **Create PDF**.

### PDF → Image

The tabs at the top switch between the two modes and keep your files.

#### Pages

![PDF to image](public/howto/pdf-to-image.gif)

1. Choose the format: **JPG**, **PNG** or **TIFF**. TIFF makes one multi-page file.
2. Choose the resolution: 72 DPI for screen, 150 standard or 300 for print. For JPG, also set the quality.
3. Convert all pages or only the ones you select.

#### Pictures inside

Downloads the original images inside a PDF at full quality. JPEG images stay JPEG, others are saved as PNG.

![Extract images](public/howto/extract-images.gif)

### Create PDF

Write a document from scratch.

![Create PDF](public/howto/create-pdf.gif)

1. Type or paste your text. Use the toolbar for headings, bold, italic, underline, lists and pictures.
2. Choose portrait or landscape.
3. Click **Create PDF and download**. The first heading becomes the file name.

The draft is saved in your browser, so you can close the tab and come back.

### PDF to PDF/A

Makes a PDF/A-2b file for long-term archiving.

![PDF to PDF/A](public/howto/pdf-to-pdfa.gif)

1. Choose the resolution: 150, 200 or 300 DPI.
2. Click **Convert to PDF/A**.

Each page is stored as an image with its text as a hidden layer, so search and copy still work. Links, forms and comments are not kept.

---

## Edit & sign

### Edit PDF

Change existing text, and add text, images, shapes and highlights.

![Edit PDF](public/howto/edit.gif)

1. Pick a tool in the toolbar:
   - **Edit text**: click a line of existing text and retype it. The PDF's own font is used, or the closest Noto font.
   - **Text** and **Image**: add new text or a picture.
   - **Rectangle**, **Ellipse**, **Line** and **Highlight**: draw on the page.
   - **White-out**: cover something with white.
2. Drag on the page to draw. With **Select**, you can move an element, resize it from its corner, or delete it with the Delete key.
3. Click **Save and download**.

### Sign PDF

Place your signature on any page.

![Sign PDF](public/howto/sign.gif)

1. Create a signature: **Draw** it with the mouse or your finger, **Type** your name in a handwriting font, or upload an **Image** of it. For an image, **Make white background transparent** removes the paper, even in uneven light.
2. Click **Use this signature**, then drag it into place and resize it. Go to other pages and add it again if needed.
3. Click **Sign and download**.

This is a picture of a signature, not a legal electronic (certificate) signature.

### Forms

The tabs at the top switch between the two modes and keep your files.

#### Fill in

Fill in a PDF form in the browser.

![PDF forms](public/howto/forms.gif)

Type into text fields, tick checkboxes and pick from dropdowns. Turn on **Flatten** to make the values permanent. Then click **Fill and download**.

#### Create

Turn any PDF into a fillable form.

![Create form](public/howto/create-form.gif)

1. Choose a field type: **Text**, **Checkbox** or **Dropdown**.
2. Draw the field on the page, or click to place it.
3. Click a field to change its name, or its choices for a dropdown. Text fields can be multi-line. Then click **Create form and download**. The fields work in any PDF reader.

### Page numbers

Add page numbers, a header and footer, or Bates numbers.

![Page numbers](public/howto/page-numbers.gif)

1. Choose what to add: **Numbers**, **Header / footer** or **Bates**.
2. For numbers, pick the position, the first number, the format (for example `Page {n} of {total}`), the font size, the colour and the distance from the edge. For a header and footer, type into the three top and three bottom boxes. You can use `{page}`, `{total}`, `{date}` and `{file}`.
3. Click **Add page numbers**.

Bates numbers have a prefix, a suffix and zero-padded digits (for example `CASE-000001`). With several files, the numbering continues from one file to the next.

### Watermark

Stamp text or an image over the pages.

![Watermark](public/howto/watermark.gif)

Set the text (or choose an image), the font size, colour, opacity and angle. Choose a single **Centre** stamp or a **Tiled** pattern, then click **Add watermark**.

---

## Security

### Password

The tabs at the top switch between the two modes. Files are not carried over between them.

#### Add password

Encrypts a PDF with AES-256. Nobody can open it without the password.

![Protect PDF](public/howto/protect.gif)

1. Type the password twice.
2. Optionally choose what people who open it may do: print, copy text, edit, or comment and fill forms.
3. Click **Protect PDF**.

If you forget the password, the file cannot be opened. Nobody can recover it.

#### Remove password

Removes the password from a PDF whose password **you know**. Files that only have restrictions (no printing, no copying) are unlocked without a password.

![Unlock PDF](public/howto/unlock.gif)

### Redact PDF

The tabs at the top switch between the two modes and keep your files.

#### Redact

Permanently removes sensitive information.

![Redact PDF](public/howto/redact.gif)

1. **Find sensitive data automatically**: tick e-mail addresses, phone numbers, card numbers (Luhn-checked), IBANs (checksum-checked) and Azerbaijani ID (FIN) codes, then click **Find and mark**.
2. You can also search for any text with **Find text**, or drag a rectangle over each area by hand.
3. Check the marked areas and click **Redact and download**.

Marked pages are turned into images, and the original content is deleted from the file, so the hidden text is truly gone. It is not just covered with a black box. **Also remove metadata, bookmarks, comments and attachments** is on by default. On the result screen, you can make the pages searchable again with OCR.

#### Check

Someone sent you a "redacted" PDF. Is the data really gone? This tool finds text that is still in the file under black or white boxes.

![Redaction check](public/howto/redaction-check.gif)

If hidden text is found, **Remove hidden text and download** deletes it properly.

### Privacy

The tabs at the top switch between the two modes and keep your files.

#### Check and clean

Finds hidden data: author and app names, dates, JavaScript, attached files, older versions of the document, comments, external links, hidden layers and thumbnail images.

![Privacy check](public/howto/privacy-check.gif)

Tick what to remove and click **Clean and download**. The cleaned file is rewritten from scratch, so older versions and deleted content do not survive.

#### Metadata

Change the title, author, subject, keywords, app names and dates. **Remove all** clears every field, the XMP packet and hidden metadata on pages.

![Edit metadata](public/howto/metadata.gif)

---

## Optimize & check

### Compress PDF

The tabs at the top switch between the two modes and keep your files.

#### Compress

![Compress PDF](public/howto/compress.gif)

1. Choose a level:
   - **Light**: no loss of quality, only the file structure is optimized.
   - **Recommended**: images are reduced to 150 DPI.
   - **Strong**: images are reduced to 100 DPI.
   - **Target size**: type a size, for example `1 MB`. Images are compressed step by step until the file fits.
2. Click **Compress PDF**. The result screen shows how much smaller the file is.

#### Size analysis

Why is the file so big? See how much space images, page content, fonts and structure take, and which images are the largest.

![Size analyzer](public/howto/size-analyzer.gif)

A tip tells you which tool will help most. For example, if images take most of the space, use **Compress**.

### OCR PDF

Make scanned pages searchable and copyable. A hidden text layer is added under the page image.

![OCR PDF](public/howto/ocr.gif)

1. Add a scanned PDF and tick the languages of the document. Azerbaijani (Latin and Cyrillic), English, Russian and Turkish are listed first. **More languages** adds 11 others, including Chinese, Spanish, Arabic, Hindi and German.
2. Choose the output: a **Searchable PDF** or plain **Text (.txt)**.
3. **Skip pages that already have text** saves time on mixed documents.
4. Click **Run OCR**.

Language data is loaded from pdfile itself, not from a third party. **Download for offline** keeps it on your device.

### Repair PDF

Rebuilds a damaged PDF that will not open: the broken file table is reconstructed and unreadable parts are dropped. Add the file and click **Repair**. The original is not changed.

![Repair PDF](public/howto/repair.gif)

### Flatten PDF

Makes form fields and comments part of the page and removes JavaScript, so the file can no longer be changed. Each of these three can be switched on or off.

![Flatten PDF](public/howto/flatten.gif)

### Compare PDF

See what changed between two versions of a document.

![Compare PDF](public/howto/compare.gif)

1. Add the original first, then the new version, and click **Compare**.
2. The summary shows how many pages differ and how many words were added or removed. Changed words are highlighted in the text.
3. Browse page by page in **Differences** view (red means removed or changed, green means added) or **Side by side**.
4. **Download** saves a PDF report with the differences.

Inserted or deleted pages are detected, so one new page does not mark every later page as changed.

### Workflow

Run several tools in a row on one or many files, for example: number the pages, add a watermark, compress and encrypt.

![Workflow](public/howto/workflow.gif)

1. Add your files.
2. Pick a step in the **Add** list and click **Add**. The available steps are: rotate, page numbers, watermark, pages per sheet, flatten, remove metadata, compress, and protect with a password. Reorder steps with the arrows. Each step works on the result of the one before.
3. Click **Run workflow**. Each file is processed, and several results come as a ZIP.

Your steps are remembered in the browser for next time. Passwords are not.

---

## How it works

pdfile is a static website (Vite + React + TypeScript) hosted on GitHub Pages. All processing happens in your browser:

| Part | Used for |
|---|---|
| [pdf-lib](https://github.com/Hopding/pdf-lib) | Building and changing PDFs: merge, split, edit, forms, page numbers, … |
| [pdf.js](https://github.com/mozilla/pdf.js) | Page previews, text extraction and rendering |
| [qpdf](https://github.com/qpdf/qpdf) (WebAssembly) | Compression, AES-256 encryption, repair and clean rewrites |
| [Tesseract.js](https://github.com/naptha/tesseract.js) | OCR. Language data is served by pdfile itself |
| Own readers and writers | DOCX, XLSX, PPTX, DOC, XLS, PPT, EPUB and HTML in and out, with a small page-layout engine |
| [libheif](https://github.com/strukturag/libheif) | HEIC photos. Loaded only when needed |

Heavy work runs in a Web Worker, so the page never freezes, and **Cancel** stops the worker. A strict Content-Security-Policy allows the site to load only its own files, and a service worker makes it work offline.

## Development

```bash
npm install
npm run dev        # http://localhost:5173/pdfile/
npm test           # unit tests (Vitest)
npm run build      # production build in dist/
npm run smoke      # end-to-end browser test of the build (Playwright)
```

The project is organized like this:

- `src/tools/registry.ts` has two lists. `tools` is every tool page, with its path and icon. `cards` is what the home page shows: each card has a group, its `modes` (the tabs on the tool page) and `aliases`, so old links such as `/word-to-pdf` still work. A new tool is a folder in `src/tools/`, one line in `tools` and a place in `cards`.
- `src/lib/` holds the pure processing functions (PDF, office formats, images, text). They are tested in Node.
- `src/workers/pdf.worker.ts` exposes those functions to the UI through a Web Worker (Comlink).
- `src/components/tool/ToolShell.tsx` is the flow every tool shares: select, options, process, download.
- `src/i18n/locales/` holds the translations (az, en, ru).

To regenerate the screenshots and GIFs in this README, run `npm run build`, then `node scripts/screenshots.mjs`. The GIFs are in `public/howto`, because the site shows the same files as its how-to animations. The sample documents are made by `scripts/demo-assets.mjs`, and all of their content is invented.

Pushing to `main` runs `.github/workflows/deploy.yml`: tests, build, smoke test, then deploy to GitHub Pages.

## License

[MIT](LICENSE). The dependencies are under MIT, Apache-2.0, BSD or ISC, with no AGPL. The one exception is the HEIC decoder (libheif, LGPL-3.0). It is shipped as a separate file that is loaded only when you open a HEIC photo, and its licence is in `public/vendor/libheif/`. The fonts (Noto, Caveat, Marck Script) are under the SIL Open Font License 1.1.
