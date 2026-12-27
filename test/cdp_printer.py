"""Probe: does the virtual printer show in Chrome's Cmd+P dialog, and does printing to it copy the PDF?"""
import asyncio, json, sys, urllib.request, base64
import websockets
sys.path.insert(0, __file__.rsplit("/", 1)[0])
from cdp_e2e import CDP

PORT = 9440
EXT_PATH = sys.argv[1]
SHOT = sys.argv[2]

DEEP = """(()=>{function all(root){let out=[];const w=document.createTreeWalker(root,NodeFilter.SHOW_ELEMENT);
let n;while((n=w.nextNode())){out.push(n);if(n.shadowRoot)out=out.concat(all(n.shadowRoot));}return out;}
window.__all=()=>all(document);return true;})()"""


async def main():
    ver = json.load(urllib.request.urlopen(f"http://localhost:{PORT}/json/version"))
    async with websockets.connect(ver["webSocketDebuggerUrl"], max_size=2**28) as ws:
        c = CDP(ws); asyncio.create_task(c.reader())
        ext = (await c.call("Extensions.loadUnpacked", {"path": EXT_PATH}))["id"]
        print("ext", ext)
        page = (await c.call("Target.createTarget", {"url": "https://en.wikipedia.org/wiki/Clipboard_(computing)"}))["targetId"]
        ps = (await c.call("Target.attachToTarget", {"targetId": page, "flatten": True}))["sessionId"]
        await asyncio.sleep(5)
        await c.call("Page.bringToFront", {}, ps)
        await c.call("Runtime.evaluate", {"expression": "setTimeout(()=>window.print(),100)"}, ps)
        await asyncio.sleep(5)
        tg = (await c.call("Target.getTargets"))["targetInfos"]
        pv = [x for x in tg if x["url"].startswith("chrome://print")]
        print("print targets:", [(x["type"], x["url"]) for x in pv])
        if not pv:
            return
        s = (await c.call("Target.attachToTarget", {"targetId": pv[0]["targetId"], "flatten": True}))["sessionId"]
        await c.call("Runtime.evaluate", {"expression": DEEP}, s)
        # open "See more..." destination dialog
        js = """(()=>{const els=__all();const sel=els.find(e=>e.tagName==='SELECT'&&[...e.options].some(o=>/See more/i.test(o.text)));
          if(!sel)return 'no select: '+els.filter(e=>e.tagName.startsWith('PRINT-PREVIEW-DEST')).map(e=>e.tagName).join(',');
          const opts=[...sel.options].map(o=>o.value+'|'+o.text);const o=[...sel.options].find(o=>/See more/i.test(o.text));
          sel.value=o.value;sel.dispatchEvent(new Event('change',{bubbles:true}));return JSON.stringify(opts);})()"""
        print("dest select:", (await c.call("Runtime.evaluate", {"expression": js, "returnByValue": True}, s))["result"].get("value"))
        await asyncio.sleep(4)
        js2 = """(()=>{const items=__all().filter(e=>e.tagName==='PRINT-PREVIEW-DESTINATION-LIST-ITEM');
          return JSON.stringify(items.map(i=>i.shadowRoot?i.shadowRoot.textContent.replace(/\\s+/g,' ').trim():i.textContent));})()"""
        print("dest list:", (await c.call("Runtime.evaluate", {"expression": js2, "returnByValue": True}, s))["result"].get("value"))
        shot = await c.call("Page.captureScreenshot", {"format": "png"}, s)
        open(SHOT, "wb").write(base64.b64decode(shot["data"]))
        js3 = """(()=>{const it=__all().filter(e=>e.tagName==='PRINT-PREVIEW-DESTINATION-LIST-ITEM').find(i=>/Copy PDF to Clipboard/.test(i.shadowRoot.textContent));
          if(!it)return 'not found';it.click();return 'clicked';})()"""
        print("select printer:", (await c.call("Runtime.evaluate", {"expression": js3, "returnByValue": True}, s))["result"].get("value"))
        await asyncio.sleep(4)
        js4 = """(()=>{const b=__all().find(e=>e.tagName==='CR-BUTTON'&&e.classList.contains('action-button'));
          if(!b)return 'no button';const t=b.textContent.trim();b.click();return 'clicked '+t;})()"""
        print("print button:", (await c.call("Runtime.evaluate", {"expression": js4, "returnByValue": True}, s))["result"].get("value"))
        await asyncio.sleep(8)


asyncio.run(main())
