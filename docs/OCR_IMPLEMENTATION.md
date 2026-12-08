# Scanned statement OCR (2026-12-08)

## Scope and architecture
- Local, English-language OCR using exact user-approved tesseract.js 7.0.0 and tesseract.js-core 7.0.0, with @tesseract.js-data/eng 1.0.0 best_int language data. Installed with lifecycle scripts disabled. Existing dependencies retain their versions; npm audit --omit=dev reported zero known vulnerabilities.
- PDF.js extracts native text as before. When a page yields no text rows, the browser lazily creates an isolated OCR supervisor and recognition worker. The worker, three selectable LSTM WASM variants and English model are versioned same-origin static assets, not CDN runtime dependencies. One worker is reused for scanned pages of a document, then terminated. No OCR-provider upload, external API, paid service or database schema change.
- Bounded at 10 OCR pages, 8 megapixels/page, 3500-pixel edge, scale <=3, 50,000 words/page, 45 seconds/page and 180 seconds total when OCR is needed. Existing 5 MiB file and 10,000-row limits remain. Cancellation, unreadable pages and unavailable engine fail safely with original retained.
- Word text, source coordinates and minimum recognition confidence remain in the extracted evidence. >=90% is a conservative review gate, not an accuracy guarantee. Uncertain or overlapping text is marked invalid rather than guessed. Native normalization, balance checks, explicit approval and audit still apply. No automatic posting.

## Verification
- Real Chrome browser / actual OCR: image-only PDF, mixed scanned/text pages, exact dates, amounts, references and balances, cancellation and blank-page rejection. No observed third-party network calls or page errors. Reproduce: node qa-independent/verify-scanned-ocr.mjs.
- Actual scanned source and OCR rows submitted through Hono API against isolated SQLite/D1 adapter: 17 requests, duplicate hash replay, preserved raw evidence, manual approval, correct reports (INR income 5000.00, net expense 250.00), and original SHA-256 match. A separate simulated low-confidence scenario (15 requests) was blocked from approval and reports. Reproduce after browser test: node qa-independent/verify-scanned-ocr-api.mjs.
- Synthetic layout unit tests and integrity tests validate source positions, confidence, ambiguous evidence, asset hashes against installed packages, and size bounds. TypeScript passed.
- Model compressed SHA-256 45b4cb346724ac1774f1c36f42f182b887bcdb28ebe63e6fff90ac41f3fcff91 independently matched the upstream naptha/tessdata gh-pages 4.0.0_best_int/eng.traineddata.gz download. License and bundled notice files are retained in public/ocr-v7. Model upstream https://github.com/naptha/tessdata and https://github.com/tesseract-ocr/tessdata_best ; engine https://github.com/naptha/tesseract.js ; core https://github.com/naptha/tesseract.js-core. Asset integrity is covered by automated unit tests; formal legal review is not claimed.

## Boundaries
OCR supports upright, English-language scanned pages that contain no native text. Recognition is not guaranteed for rotated or offset pages, image content embedded within a text page, poor-quality scans, arbitrary statement layouts, other languages or handwriting. Text-based PDF mapping retains its existing strict checks.

Compare recognized values with the original and check the balances before approving. OCR confidence measures recognition, not financial correctness. The local synthetic tests do not establish full authenticated production import acceptance. This feature is independent of the bank connectivity work.
