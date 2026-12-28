# Privacy Policy — Copy Page as PDF

Last updated: 2026-12-28

Copy Page as PDF does not collect, transmit, sell or share any data. It makes no network requests and contains no analytics or remote code.

- **Copy as PDF:** renders the tab you invoked it on with Chrome's built-in print engine and hands the PDF to the local helper on your own computer, which saves it in your cache folder (deleted after 2 days) and puts the file on your clipboard. Without the helper the PDF is downloaded instead.
- **Copy as text:** reads the visible text of the tab you invoked it on and writes it to your clipboard.

Permissions: `debugger` (Page.printToPDF on the invoked tab, then detach), `activeTab` + `scripting` (read the invoked tab's text), `clipboardWrite` (write text), `nativeMessaging` (hand the PDF to the local helper), `printerProvider` (the "Copy PDF to Clipboard" print destination), `downloads` (fallback), `notifications` (status), `contextMenus` (right-click actions).

Contact: https://github.com/EasonC13/copy-page-pdf/issues
