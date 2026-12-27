# Copy Page as PDF

一鍵把目前網頁轉成 PDF，並以「檔案」形式放進剪貼簿 → 到 ChatGPT / Claude 直接 Cmd+V 就是附件。

## 安裝（macOS，一次）
1. 解壓縮到一個固定位置（例如 ~/Applications/copy-page-pdf，之後別移動）。
2. 終端機執行：`bash install.sh`（安裝剪貼簿小幫手，支援 Chrome/Brave/Edge/Arc/Chromium）。
3. Chrome 開 chrome://extensions → 右上「開發人員模式」→「載入未封裝項目」→ 選 `extension` 資料夾。
4. 建議把擴充功能釘選到工具列。

## 使用
方法 A（列印對話框）：Cmd+P →「目的地」選「查看更多 / See more」→ 選「Copy PDF to Clipboard」→ 按「列印」。
第一次選過之後，Chrome 會記住，下次 Cmd+P 預設就是它，直接按「列印」即可。頁數、版面、邊界等設定照常可調。

方法 B（一鍵）：點工具列圖示，或按 Option+Shift+P。圖示出現 ✓ 就代表 PDF 已在剪貼簿。
- 方法 B 執行時 Chrome 上方會閃一下「已開始對這個瀏覽器進行偵錯」：這是用 Chrome 內建列印引擎產生 PDF 的必要權限，產完立即中斷。
- 若沒裝小幫手，會改成直接下載 PDF（圖示顯示 ↓）。
- PDF 暫存在 ~/Library/Caches/CopyPagePDF，超過 2 天自動清。

移除：`bash install.sh --uninstall`，再到 chrome://extensions 移除擴充功能。
