// Copy Page as PDF — background service worker
const HOST = "com.eason.copy_page_pdf";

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
    notify("PDF downloaded (not copied)", "Clipboard helper not found: " + e.message + ". Run install.sh to enable copying.");
    return { ok: false, downloaded: true, error: e.message };
  }
}

chrome.action.onClicked.addListener((tab) => { copyPage(tab); });
// test hook (only reachable from this extension's own pages / devtools)
self.__copyPage = copyPage;
