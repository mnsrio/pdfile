# pdfile

Brauzerdə işləyən pulsuz PDF alətləri (iLovePDF kimi), serversiz: fayllar
istifadəçinin kompüterindən çıxmır.

- Dizayn sənədi: `docs/superpowers/specs/2026-12-10-pdf-tool-design.md`.
  İşə başlamazdan əvvəl onu oxu, qərarlar orada qeyd olunub.
- İstifadəçi ilə Azərbaycan dilində danış.
- Stack: Vite + React + TypeScript, Tailwind + shadcn/ui, pdf-lib, pdfjs-dist,
  tesseract.js, qpdf (WASM), react-i18next (az/en/ru), GitHub Pages.
- Qaydalar: fayl məzmunu heç vaxt şəbəkəyə getmir; AGPL asılılıqlar yoxdur;
  ağır işlər Web Worker-də; OCR dil faylları saytın öz `public/` qovluğundan.
- Vəziyyət: 7 mərhələnin hamısı qurulub (23 alət, PWA), üstəlik əlavə alətlər
  (bərpa, PDF/A, Office ↔ PDF, HTML/Mətn/EPUB → PDF, PDF → HTML/EPUB/CSV, gizlətmə
  yoxlaması, form yaratmaq, iş axını və s.; cəmi 47 alət). Ana səhifədə onlar 5 başlıqda
  25 kartdır (`src/tools/registry.ts`: `cards`); köhnə linklərin hamısı işləməlidir. İcra qeydi:
  `docs/superpowers/plans/2026-12-10-phases3-7-record.md`. HEIC üçün libheif (LGPL)
  istisnadır: ayrıca, lazım olanda yüklənən fayldır. Yoxlama: `npm test`,
  `npm run build`, `npm run smoke` (tez: `node scripts/smoke-dev.mjs`), UI auditi: build-dən sonra `npm run audit:ui` (~25 dəq; `-- merge ocr` yalnız o alətlər). README (ingiliscə) şəkil və
  GIF-ləri: build-dən sonra `node scripts/screenshots.mjs` → `docs/images/` (şəkillər) və
  `public/howto/` (GIF-lər; saytda da how-to kimi göstərilir, yeni alətə biri mütləqdir: `src/lib/howto.ts`).
