"""Evaluate JS in a target whose URL starts with argv[1]; argv[2]=expression. Optional argv[3] screenshot path."""
import asyncio, json, sys, urllib.request, base64
import websockets
sys.path.insert(0, __file__.rsplit("/", 1)[0])
from cdp_e2e import CDP

DEEP = """(()=>{function all(root){let out=[];const w=document.createTreeWalker(root,NodeFilter.SHOW_ELEMENT);
let n;while((n=w.nextNode())){out.push(n);if(n.shadowRoot)out=out.concat(all(n.shadowRoot));}return out;}
window.__all=()=>all(document);return true;})()"""


async def main():
    ver = json.load(urllib.request.urlopen("http://localhost:9440/json/version"))
    async with websockets.connect(ver["webSocketDebuggerUrl"], max_size=2**28) as ws:
        c = CDP(ws); asyncio.create_task(c.reader())
        tg = (await c.call("Target.getTargets"))["targetInfos"]
        t = next(x for x in tg if x["url"].startswith(sys.argv[1]))
        s = (await c.call("Target.attachToTarget", {"targetId": t["targetId"], "flatten": True}))["sessionId"]
        await c.call("Runtime.evaluate", {"expression": DEEP}, s)
        r = await c.call("Runtime.evaluate", {"expression": sys.argv[2], "returnByValue": True, "awaitPromise": True}, s)
        print(r["result"].get("value", r))
        if len(sys.argv) > 3:
            shot = await c.call("Page.captureScreenshot", {"format": "png"}, s)
            open(sys.argv[3], "wb").write(base64.b64decode(shot["data"]))

asyncio.run(main())
