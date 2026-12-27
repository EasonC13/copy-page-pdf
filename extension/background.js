// Copy Page as PDF — background service worker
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
// test hook (only reachable from this extension's own pages / devtools)
self.__copyPage = copyPage;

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
