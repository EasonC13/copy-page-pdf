import asyncio,json,urllib.request,websockets,sys
sys.path.insert(0,__file__.rsplit('/',1)[0]); from cdp_e2e import CDP
async def m(url):
    v=json.load(urllib.request.urlopen("http://localhost:9440/json/version"))
    async with websockets.connect(v["webSocketDebuggerUrl"],max_size=2**26) as ws:
        c=CDP(ws);asyncio.create_task(c.reader())
        tg=(await c.call("Target.getTargets"))["targetInfos"]
        eid=(await c.call("Extensions.loadUnpacked",{"path":"/Users/eason/hermes-tests/cpt-test"}))["id"]; await asyncio.sleep(2)
        sw=[x for x in (await c.call("Target.getTargets"))["targetInfos"] if x["type"]=="service_worker" and eid in x["url"]]
        p=(await c.call("Target.createTarget",{"url":url}))["targetId"]
        ps=(await c.call("Target.attachToTarget",{"targetId":p,"flatten":True}))["sessionId"]
        await asyncio.sleep(10); await c.call("Page.bringToFront",{},ps)
        await c.call("Emulation.setFocusEmulationEnabled",{"enabled":True},ps)
        s=(await c.call("Target.attachToTarget",{"targetId":sw[0]["targetId"],"flatten":True}))["sessionId"]
        r=await c.call("Runtime.evaluate",{"expression":"(async()=>{const [t]=await chrome.tabs.query({active:true,lastFocusedWindow:true});return JSON.stringify(await __copyPage(t))})()","awaitPromise":True,"returnByValue":True},s,timeout=60)
        print(r["result"].get("value",r))
asyncio.run(m(sys.argv[1]))
