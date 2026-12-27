"""End-to-end test driver against a Chrome exposed on localhost:9440 (test profile only)."""
import asyncio, json, sys, urllib.request, base64
import websockets

PORT = 9440
EXT_PATH = sys.argv[1] if len(sys.argv) > 1 else None
TEST_URL = sys.argv[2] if len(sys.argv) > 2 else "https://en.wikipedia.org/wiki/PDF"
OUT = sys.argv[3] if len(sys.argv) > 3 else "/tmp/cpp_shot.png"


class CDP:
    def __init__(self, ws):
        self.ws, self.n, self.pending, self.events = ws, 0, {}, []

    async def reader(self):
        async for raw in self.ws:
            m = json.loads(raw)
            if "id" in m and m["id"] in self.pending:
                self.pending.pop(m["id"]).set_result(m)
            else:
                self.events.append(m)

    async def call(self, method, params=None, session=None, timeout=60):
        self.n += 1
        msg = {"id": self.n, "method": method, "params": params or {}}
        if session:
            msg["sessionId"] = session
        fut = asyncio.get_event_loop().create_future()
        self.pending[self.n] = fut
        await self.ws.send(json.dumps(msg))
        r = await asyncio.wait_for(fut, timeout)
        if "error" in r:
            raise RuntimeError(f"{method}: {r['error']}")
        return r["result"]


async def main():
    ver = json.load(urllib.request.urlopen(f"http://localhost:{PORT}/json/version"))
    async with websockets.connect(ver["webSocketDebuggerUrl"], max_size=2**28) as ws:
        c = CDP(ws)
        asyncio.create_task(c.reader())
        r = await c.call("Extensions.loadUnpacked", {"path": EXT_PATH})
        print("loaded extension id:", r["id"])
        t = await c.call("Target.createTarget", {"url": TEST_URL})
        page = t["targetId"]
        ps = (await c.call("Target.attachToTarget", {"targetId": page, "flatten": True}))["sessionId"]
        await asyncio.sleep(6)
        title = (await c.call("Runtime.evaluate", {"expression": "document.title", "returnByValue": True}, ps))["result"]["value"]
        print("page title:", title)
        # find service worker
        sw = None
        for _ in range(20):
            tg = (await c.call("Target.getTargets"))["targetInfos"]
            sw = next((x for x in tg if x["type"] == "service_worker" and r["id"] in x["url"]), None)
            if sw:
                break
            await asyncio.sleep(0.5)
        ss = (await c.call("Target.attachToTarget", {"targetId": sw["targetId"], "flatten": True}))["sessionId"]
        expr = """(async()=>{const tabs=await chrome.tabs.query({});const t=tabs.sort((a,b)=>b.id-a.id)[0];
          return JSON.stringify(await __copyPage({id:t.id,title:%s,url:%s}));})()""" % (json.dumps(title), json.dumps(TEST_URL))
        res = await c.call("Runtime.evaluate", {"expression": expr, "awaitPromise": True, "returnByValue": True}, ss, timeout=120)
        print("copyPage result:", res["result"].get("value"), res.get("exceptionDetails", ""))

        # paste probe page
        probe = """<html><body><div id=e contenteditable style='border:1px solid;height:200px'>paste here</div><script>
          window.__r=null;document.getElementById('e').addEventListener('paste',ev=>{ev.preventDefault();
          const fs=[...ev.clipboardData.files].map(f=>({name:f.name,type:f.type,size:f.size}));
          const items=[...ev.clipboardData.items].map(i=>i.kind+':'+i.type);window.__r={files:fs,items};
          const f=ev.clipboardData.files[0]; if(f) f.arrayBuffer().then(b=>{window.__head=new TextDecoder().decode(new Uint8Array(b).slice(0,8));});});
          document.getElementById('e').focus();</script></body></html>"""
        url = "data:text/html;base64," + base64.b64encode(probe.encode()).decode()
        await c.call("Page.navigate", {"url": url}, ps)
        await asyncio.sleep(1.5)
        await c.call("Page.bringToFront", {}, ps)
        await c.call("Runtime.evaluate", {"expression": "document.getElementById('e').focus()"}, ps)
        await c.call("Input.dispatchKeyEvent", {"type": "rawKeyDown", "key": "v", "code": "KeyV", "windowsVirtualKeyCode": 86, "modifiers": 4, "commands": ["paste"]}, ps)
        await c.call("Input.dispatchKeyEvent", {"type": "keyUp", "key": "v", "code": "KeyV", "windowsVirtualKeyCode": 86, "modifiers": 4}, ps)
        await asyncio.sleep(1.5)
        v = (await c.call("Runtime.evaluate", {"expression": "JSON.stringify({r:window.__r,head:window.__head})", "returnByValue": True}, ps))["result"]["value"]
        print("paste event saw:", v)

        # ChatGPT composer
        await c.call("Page.navigate", {"url": "https://chatgpt.com/"}, ps)
        await asyncio.sleep(8)
        await c.call("Runtime.evaluate", {"expression": "(document.querySelector('#prompt-textarea')||document.querySelector('[contenteditable]')||{focus(){}}).focus()"}, ps)
        await c.call("Input.dispatchKeyEvent", {"type": "rawKeyDown", "key": "v", "code": "KeyV", "windowsVirtualKeyCode": 86, "modifiers": 4, "commands": ["paste"]}, ps)
        await c.call("Input.dispatchKeyEvent", {"type": "keyUp", "key": "v", "code": "KeyV", "windowsVirtualKeyCode": 86, "modifiers": 4}, ps)
        await asyncio.sleep(6)
        shot = await c.call("Page.captureScreenshot", {"format": "png"}, ps)
        open(OUT, "wb").write(base64.b64decode(shot["data"]))
        print("chatgpt screenshot:", OUT)


if __name__ == "__main__":
    asyncio.run(main())
