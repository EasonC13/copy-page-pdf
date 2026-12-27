# Privacy Policy — Copy Page as PDF

Last updated: 2026-12-27

Copy Page as PDF does not collect, transmit, sell or share any personal data.

- **What it processes:** when you click the toolbar button, use its keyboard shortcut, or choose "Copy PDF to Clipboard" in the print dialog, the extension renders the current tab into a PDF using Chrome's built-in print engine.
- **Where it goes:** the PDF is passed only to the local clipboard helper on your own computer (via Chrome native messaging), which saves it in your user cache folder and puts the file on your system clipboard. If the helper is missing, the PDF is downloaded through Chrome's normal download manager instead.
- **No network:** the extension and helper make no network requests and contain no analytics, tracking or remote code.
- **Retention:** cached PDFs are deleted automatically after 2 days. You can delete them anytime from `~/Library/Caches/CopyPagePDF` (macOS) or `~/.cache/copy-page-pdf` (Linux).
- **Permissions:** `debugger` (run Chrome's print-to-PDF on the tab you clicked, then detach), `printerProvider` (add the "Copy PDF to Clipboard" destination to the print dialog), `nativeMessaging` (hand the PDF to the local helper), `activeTab` (act only on the tab you invoke it on), `downloads` (fallback when the helper is not installed), `notifications` (show success/failure).

Contact: open an issue at https://github.com/EasonC13/copy-page-pdf/issues
