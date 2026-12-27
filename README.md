# Copy Page as PDF

Turn the current web page into a PDF and put the **file** on your clipboard, so you can paste it straight into ChatGPT, Claude, Gemini, Slack, Mail, Finder, etc. with Cmd+V.

Two ways to use it:

- **Print dialog:** press Cmd+P → Destination → *See more…* → **Copy PDF to Clipboard** → Print. Chrome remembers the choice, so next time it is just Cmd+P → Print. Page range, layout, margins and scale work as usual.
- **One click:** click the toolbar icon, or press Option+Shift+P (Alt+Shift+P). A ✓ badge means the PDF is on your clipboard.

## Install the clipboard helper

Browsers do not let extensions put files on the clipboard, so a tiny local helper does that one step. Install it once (macOS or Linux):

```bash
curl -fsSL https://raw.githubusercontent.com/EasonC13/copy-page-pdf/main/install.sh | bash
```

It installs one Perl script (`~/Library/Application Support/CopyPagePDF` on macOS, `~/.local/share/copy-page-pdf` on Linux) and registers it for Chrome, Brave, Edge, Arc and Chromium. No admin rights, no background process: Chrome starts it only when you copy a page. Linux needs `xclip`.

Uninstall: `curl -fsSL https://raw.githubusercontent.com/EasonC13/copy-page-pdf/main/install.sh | bash -s -- --uninstall`

Without the helper, the extension falls back to downloading the PDF.

Windows is not supported yet.

## Notes

- The one-click mode briefly shows Chrome's "started debugging this browser" bar. That is the permission used to run Chrome's own print-to-PDF engine on the tab; it detaches immediately afterwards. The print-dialog mode does not use it.
- PDFs are written to `~/Library/Caches/CopyPagePDF` (macOS) or `~/.cache/copy-page-pdf` (Linux) and deleted after 2 days.
- Nothing is uploaded anywhere. See [PRIVACY.md](PRIVACY.md).

## Development

Load `extension/` with chrome://extensions → Developer mode → Load unpacked, then run `bash install.sh` from this folder.

---

### 中文說明

一鍵把網頁轉成 PDF 檔並放進剪貼簿，到 ChatGPT 直接 Cmd+V 就是附件。

- 列印對話框：Cmd+P →「目的地」→「查看更多」→ 選「Copy PDF to Clipboard」→ 列印。之後 Chrome 會記住。
- 一鍵：點工具列圖示，或按 Option+Shift+P。

第一次使用前，在終端機執行上面那行 `curl ... | bash` 安裝剪貼簿小幫手（瀏覽器不允許擴充功能直接把檔案放進剪貼簿）。
