"""Small CDP helper for the CWS personal profile (port 9245). usage: cws.py open URL | eval TARGET EXPR | shot TARGET PATH"""
import asyncio,json,urllib.request,websockets,sys,base64
sys.path.insert(0,__file__.rsplit('/',1)[0]); from cdp_e2e import CDP
PORT=9245
async def m():
    v=json.load(urllib.request.urlopen(f"http://127.0.0.1:{PORT}/json/version"))
    async with websockets.connect(v["webSocketDebuggerUrl"],max_size=2**28) as ws:
        c=CDP(ws);asyncio.create_task(c.reader())
        cmd=sys.argv[1]
        if cmd=="open":
            r=await c.call("Target.createTarget",{"url":sys.argv[2],"newWindow":True}); print(r["targetId"]); return
        s=(await c.call("Target.attachToTarget",{"targetId":sys.argv[2],"flatten":True}))["sessionId"]
        if cmd=="eval":
            r=await c.call("Runtime.evaluate",{"expression":sys.argv[3],"returnByValue":True,"awaitPromise":True},s,timeout=120)
            print(r["result"].get("value",r))
        elif cmd=="shot":
            r=await c.call("Page.captureScreenshot",{"format":"png"},s); open(sys.argv[3],"wb").write(base64.b64decode(r["data"])); print("ok")
        elif cmd=="nav":
            await c.call("Page.navigate",{"url":sys.argv[3]},s); print("ok")
        elif cmd=="clicksel":
            r=await c.call("Runtime.evaluate",{"expression":"(()=>{const e=document.querySelector(%s);e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()"%json.dumps(sys.argv[3]),"returnByValue":True},s)
            x,y=r["result"]["value"]
            for t in ("mouseMoved","mousePressed","mouseReleased"):
                await c.call("Input.dispatchMouseEvent",{"type":t,"x":x,"y":y,"button":"left","clickCount":1},s)
                await asyncio.sleep(0.3)
            print("clicked",x,y)
        elif cmd=="clickxy":
            x,y=float(sys.argv[3]),float(sys.argv[4])
            for t in ("mouseMoved","mousePressed","mouseReleased"):
                await c.call("Input.dispatchMouseEvent",{"type":t,"x":x,"y":y,"button":"left","clickCount":1},s)
                await asyncio.sleep(0.2)
            print("clicked")
        elif cmd=="type":
            await c.call("Runtime.evaluate",{"expression":sys.argv[3]},s)
            await c.call("Input.insertText",{"text":open(sys.argv[4]).read()},s); print("typed")
        elif cmd=="files":
            doc=await c.call("DOM.getDocument",{"depth":-1,"pierce":True},s)
            qa=await c.call("DOM.querySelectorAll",{"nodeId":doc["root"]["nodeId"],"selector":sys.argv[3].split('#')[0]},s)
            idx=int(sys.argv[3].split('#')[1]) if '#' in sys.argv[3] else 0
            q={"nodeId":qa["nodeIds"][idx]}
            await c.call("DOM.setFileInputFiles",{"nodeId":q["nodeId"],"files":sys.argv[4:]},s); print("set")
asyncio.run(m())
