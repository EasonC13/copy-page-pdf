# Copy Page as PDF

Press **Cmd+Shift+P** (Ctrl+Shift+P) and the current page, images included, is on your clipboard as a **PDF file**. Paste it into ChatGPT, Discord or any app that accepts files.

- **Copy as PDF:** Cmd+Shift+P, the toolbar icon, or Cmd+P → Destination → *See more…* → **Copy PDF to Clipboard**. Needs the one-time helper below.
- **Copy as text:** Option+Shift+C (Alt+Shift+C) or right-click the icon → *Copy page as text*. Works without the helper.

## Install the clipboard helper

Browsers do not allow extensions to put files on the clipboard, so copying a PDF needs a tiny local helper. Install it once (macOS or Linux) by pasting this into Terminal:

```bash
curl -fsSL https://raw.githubusercontent.com/EasonC13/copy-page-pdf/main/install.sh | bash
```

It installs one Perl script and registers it for Chrome, Brave, Edge, Arc and Chromium. No admin rights and no background process. Without it, Copy as PDF downloads the PDF instead. Windows is not supported yet.

Uninstall: `curl -fsSL https://raw.githubusercontent.com/EasonC13/copy-page-pdf/main/install.sh | bash -s -- --uninstall`

## Notes
- Copy as PDF briefly shows Chrome's "started debugging this browser" bar while Chrome's own print engine renders the tab.
- PDFs are kept in your cache folder for 2 days. Nothing is uploaded. See [PRIVACY.md](PRIVACY.md).

---

### 中文說明
按 Cmd+Shift+P，整頁（含圖片）變成 PDF 檔放進剪貼簿，直接貼給 ChatGPT、Discord。第一次要在終端機貼上上面那行安裝小幫手。只要文字可按 Option+Shift+C（不需小幫手）。
