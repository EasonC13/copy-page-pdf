// Copy Page as Text — copies everything the user can see on the page (as text) to the clipboard.
// No helper, no network. Works only on the tab you invoke it on (activeTab).

function setBadge(tabId, text, color) {
  chrome.action.setBadgeText({ tabId, text });
  if (color) chrome.action.setBadgeBackgroundColor({ tabId, color });
}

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

async function copyPage(tab) {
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

chrome.action.onClicked.addListener((tab) => { copyPage(tab); });
self.__copyPage = copyPage; // test hook
