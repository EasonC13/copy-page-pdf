#!/bin/bash
# Installs the clipboard helper for "Copy Page as PDF" (macOS / Linux).
# Usage: bash install.sh            (installs for Chrome, Brave, Edge, Chromium, Arc)
#        bash install.sh --uninstall
set -euo pipefail
NAME=com.eason.copy_page_pdf
# Dev (unpacked) ID and Chrome Web Store ID
EXT_IDS=(maoccdldjffgggdfdhmboflikjehljbj lmahaaejnpkocljkngnbpmgkkiepnbed)
RAW=https://raw.githubusercontent.com/EasonC13/copy-page-pdf/main
HERE="$(cd "$(dirname "${BASH_SOURCE[0]:-$0}")" 2>/dev/null && pwd || pwd)"

if [[ "$(uname)" == Darwin ]]; then
  APP="$HOME/Library/Application Support/CopyPagePDF"
  BASES=("$HOME/Library/Application Support/Google/Chrome"
         "$HOME/Library/Application Support/Google/Chrome Beta"
         "$HOME/Library/Application Support/Chromium"
         "$HOME/Library/Application Support/BraveSoftware/Brave-Browser"
         "$HOME/Library/Application Support/Microsoft Edge"
         "$HOME/Library/Application Support/Arc/User Data")
else
  APP="${XDG_DATA_HOME:-$HOME/.local/share}/copy-page-pdf"
  C="${XDG_CONFIG_HOME:-$HOME/.config}"
  BASES=("$C/google-chrome" "$C/google-chrome-beta" "$C/chromium" "$C/BraveSoftware/Brave-Browser" "$C/microsoft-edge")
  command -v xclip >/dev/null || echo "WARNING: xclip not found; install it (sudo apt install xclip)."
fi
# extra target dirs (e.g. a test profile): COPY_PDF_EXTRA_DIRS="dir1:dir2"
ALL=("${BASES[@]}")
if [[ -n "${COPY_PDF_EXTRA_DIRS:-}" ]]; then IFS=: read -r -a EXTRA <<< "$COPY_PDF_EXTRA_DIRS"; ALL+=("${EXTRA[@]}"); fi

if [[ "${1:-}" == --uninstall ]]; then
  for b in "${ALL[@]}"; do [[ -n "$b" ]] && rm -f "$b/NativeMessagingHosts/$NAME.json"; done
  rm -rf "$APP"; echo "Uninstalled."; exit 0
fi

mkdir -p "$APP"
if [[ -f "$HERE/host/copy_page_pdf_host.pl" ]]; then
  install -m 0755 "$HERE/host/copy_page_pdf_host.pl" "$APP/copy_page_pdf_host.pl"
else
  curl -fsSL "$RAW/host/copy_page_pdf_host.pl" -o "$APP/copy_page_pdf_host.pl"; chmod 0755 "$APP/copy_page_pdf_host.pl"
fi
ORIGINS=""; for id in "${EXT_IDS[@]}"; do [[ "$id" == STORE_ID_PLACEHOLDER ]] && continue; ORIGINS+="${ORIGINS:+, }\"chrome-extension://$id/\""; done
n=0
for b in "${ALL[@]}"; do
  [[ -n "$b" && -d "$b" ]] || continue
  mkdir -p "$b/NativeMessagingHosts"
  cat > "$b/NativeMessagingHosts/$NAME.json" <<JSON
{
  "name": "$NAME",
  "description": "Copy Page as PDF clipboard helper",
  "path": "$APP/copy_page_pdf_host.pl",
  "type": "stdio",
  "allowed_origins": [$ORIGINS]
}
JSON
  echo "Registered helper for: $b"; n=$((n+1))
done
[[ $n -gt 0 ]] || echo "No browser profile folder found. Open Chrome once, then re-run."
echo "Done. Restart is not needed; just use the extension."