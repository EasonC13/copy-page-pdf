// Copy Page as PDF — background service worker (PDF via local helper + text copy, no helper)
const HOST = "com.eason.copy_page_pdf";
const HELP_URL = "https://github.com/EasonC13/copy-page-pdf#install-the-clipboard-helper";

function setBadge(tabId, text, color) {
  chrome.action.setBadgeText({ tabId, text });
  if (color) chrome.action.setBadgeBackgroundColor({ tabId, color });
}

function safeName(title, url) {
  let base = (title || "").trim();
  if (!base) { try { base = new URL(url).hostname; } catch { base = "page"; } }
  base = base.replace(/[\/\\:*?"<>|\u0000-\u001f]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 120);
  return (base || "page") + ".pdf";
}

async function printTab(tabId) {
  const target = { tabId };
  await chrome.debugger.attach(target, "1.3");
  try {
    const { data } = await chrome.debugger.sendCommand(target, "Page.printToPDF", {
      printBackground: true,
      preferCSSPageSize: true,
      generateDocumentOutline: true,
      generateTaggedPDF: true,
    });
    return data; // base64
  } finally {
    try { await chrome.debugger.detach(target); } catch {}
  }
}

function sendToHost(msg) {
  return new Promise((resolve, reject) => {
    chrome.runtime.sendNativeMessage(HOST, msg, (resp) => {
      if (chrome.runtime.lastError) return reject(new Error(chrome.runtime.lastError.message));
      if (!resp || !resp.ok) return reject(new Error((resp && resp.error) || "host returned no result"));
      resolve(resp);
    });
  });
}

function notify(title, message) {
  chrome.notifications.create({ type: "basic", iconUrl: "icons/128.png", title, message });
}

async function copyPage(tab) {
  const tabId = tab.id;
  setBadge(tabId, "…", "#666");
  let data;
  try {
    data = await printTab(tabId);
  } catch (e) {
    setBadge(tabId, "✗", "#c00");
    notify("Copy Page as PDF failed", "This page cannot be printed (" + e.message + ")");
    return { ok: false, error: e.message };
  }
  const name = safeName(tab.title, tab.url);
  try {
    const r = await sendToHost({ name, data });
    setBadge(tabId, "✓", "#0a0");
    setTimeout(() => setBadge(tabId, ""), 3000);
    return { ok: true, path: r.path, bytes: r.bytes };
  } catch (e) {
    // Fallback: no helper installed -> download the PDF instead
    await chrome.downloads.download({ url: "data:application/pdf;base64," + data, filename: name, saveAs: false });
    setBadge(tabId, "↓", "#c80");
    notify("PDF downloaded (not copied)", "Install the small clipboard helper once to enable copying. Opening setup page…");
    chrome.tabs.create({ url: HELP_URL });
    return { ok: false, downloaded: true, error: e.message };
  }
}

chrome.action.onClicked.addListener((tab) => { copyPage(tab); });
self.__copyPage = copyPage; // test hook

// ---- Copy page as text (no helper needed) ----
// Runs inside every frame of the page: returns that frame's visible text, lightly structured.
function extractFrame() {
  const SKIP = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "TEMPLATE", "SVG", "CANVAS", "IFRAME", "FRAME"]);
  const BLOCK = /^(ADDRESS|ARTICLE|ASIDE|BLOCKQUOTE|DD|DIV|DL|DT|FIELDSET|FIGCAPTION|FIGURE|FOOTER|FORM|H[1-6]|HEADER|HR|LI|MAIN|NAV|OL|P|PRE|SECTION|TABLE|TR|UL|BR)$/;
  const out = [];
  function walk(node) {
    if (node.nodeType === 3) { const t = node.nodeValue.replace(/\s+/g, " "); if (t.trim()) out.push(t); return; }
    if (node.nodeType === 1) {
      const el = node, tag = el.tagName.toUpperCase();
      if (SKIP.has(tag)) return;
      const s = getComputedStyle(el);
      if (s.display === "none" || s.visibility === "hidden") return;
      if (s.display !== "contents" && el.getClientRects().length === 0) return;
      const r = el.getBoundingClientRect();
      if (r.width <= 1 && r.height <= 1 && s.overflow === "hidden") return;
      if (tag === "IMG") { if (el.alt && el.alt.trim()) out.push(` [image: ${el.alt.trim()}] `); return; }
      if ((tag === "INPUT" && /^(text|search|email|url|number)?$/i.test(el.getAttribute("type") || "")) || tag === "TEXTAREA") {
        if (el.value && el.value.trim()) out.push(` ${el.value.trim()} `);
      }
      if (/^H[1-6]$/.test(tag)) out.push("\n\n" + "#".repeat(+tag[1]) + " ");
      else if (tag === "LI") out.push("\n- ");
      else if (BLOCK.test(tag)) out.push("\n");
      else if (tag === "TD" || tag === "TH") out.push(" | ");
      if (el.shadowRoot) walk(el.shadowRoot);
      for (const k of el.childNodes) walk(k);
      if (BLOCK.test(tag)) out.push("\n");
      return;
    }
    if (node.nodeType === 11) for (const k of node.childNodes) walk(k);
  }
  if (!document.body) return "";
  walk(document.body);
  return out.join("").replace(/[ \t]+\n/g, "\n").replace(/\n[ \t]+/g, "\n").replace(/[ \t]{2,}/g, " ").replace(/\n-[ \n]*\n(?=\S)/g, "\n- ").replace(/\n- *(?=\n|$)/g, "").replace(/\n{3,}/g, "\n\n").trim();
}

// Runs in the top frame: writes text to the clipboard.
async function writeClipboard(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch (e) {}
  const ta = document.createElement("textarea");
  ta.value = text; ta.style.cssText = "position:fixed;left:-9999px;top:0";
  document.documentElement.appendChild(ta); ta.select();
  const ok = document.execCommand("copy"); ta.remove(); return ok;
}

async function copyText(tab) {
  const tabId = tab.id;
  setBadge(tabId, "…", "#666");
  try {
    const sel = await chrome.scripting.executeScript({ target: { tabId }, func: () => String(getSelection() || "") });
    let body = ((sel[0] && sel[0].result) || "").trim();
    let scope = "selection";
    if (!body) {
      const res = await chrome.scripting.executeScript({ target: { tabId, allFrames: true }, func: extractFrame });
      const top = res.find(r => r.frameId === 0);
      const parts = [top && top.result].concat(res.filter(r => r.frameId !== 0).map(r => r.result)).filter(t => t && t.trim());
      body = parts.join("\n\n---\n\n");
      scope = "full page";
    }
    const text = `# ${tab.title || ""}\nURL: ${tab.url}\nCopied (${scope}) on ${new Date().toISOString()}\n\n---\n\n${body}\n`;
    const [w] = await chrome.scripting.executeScript({ target: { tabId }, func: writeClipboard, args: [text] });
    if (!w || !w.result) throw new Error("clipboard write blocked");
    setBadge(tabId, "✓", "#0a0");
    setTimeout(() => setBadge(tabId, ""), 3000);
    return { ok: true, chars: text.length, scope };
  } catch (e) {
    setBadge(tabId, "✗", "#c00");
    setTimeout(() => setBadge(tabId, ""), 4000);
    return { ok: false, error: e.message };
  }
}

chrome.commands.onCommand.addListener((cmd, tab) => { if (cmd === "copy-text" && tab) copyText(tab); });
chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (!tab) return;
  if (info.menuItemId === "copy-pdf") copyPage(tab);
  if (info.menuItemId === "copy-text") copyText(tab);
});
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({ id: "copy-pdf", title: "Copy page as PDF", contexts: ["action", "page"] });
    chrome.contextMenus.create({ id: "copy-text", title: "Copy page as text", contexts: ["action", "page", "selection"] });
  });
});
self.__copyText = copyText; // test hook


// ---- Virtual printer: Cmd+P -> Destination "Copy PDF to Clipboard" ----
const PRINTER_ID = "copy-pdf-to-clipboard";
chrome.printerProvider.onGetPrintersRequested.addListener((cb) => {
  cb([{ id: PRINTER_ID, name: "Copy PDF to Clipboard", description: "Copies the PDF file so you can paste it anywhere" }]);
});
chrome.printerProvider.onGetCapabilityRequested.addListener((printerId, cb) => {
  cb({
    version: "1.0",
    printer: {
      supported_content_type: [{ content_type: "application/pdf" }],
      color: { option: [{ type: "STANDARD_COLOR", is_default: true }, { type: "STANDARD_MONOCHROME" }] },
      copies: { default: 1, max: 1 },
      page_orientation: { option: [{ type: "PORTRAIT", is_default: true }, { type: "LANDSCAPE" }, { type: "AUTO" }] },
      media_size: { option: [
        { name: "NA_LETTER", width_microns: 215900, height_microns: 279400, is_default: true, custom_display_name: "Letter" },
        { name: "ISO_A4", width_microns: 210000, height_microns: 297000, custom_display_name: "A4" },
      ] },
    },
  });
});
async function blobToBase64(blob) {
  const u8 = new Uint8Array(await blob.arrayBuffer());
  let s = "";
  for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
  return btoa(s);
}
chrome.printerProvider.onPrintRequested.addListener(async (job, cb) => {
  try {
    const data = await blobToBase64(job.document);
    await sendToHost({ name: safeName(job.title, ""), data });
    notify("PDF copied to clipboard", "Paste it anywhere with Cmd+V / Ctrl+V.");
    cb("OK");
  } catch (e) {
    notify("Copy PDF to Clipboard failed", "Install the clipboard helper (opening setup page): " + e.message);
    chrome.tabs.create({ url: HELP_URL });
    cb("FAILED");
  }
});
