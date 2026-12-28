import asyncio,json,urllib.request,websockets,sys
sys.path.insert(0,__file__.rsplit('/',1)[0]); from cdp_e2e import CDP
async def m():
    v=json.load(urllib.request.urlopen("http://localhost:9440/json/version"))
    async with websockets.connect(v["webSocketDebuggerUrl"],max_size=2**26) as ws:
        c=CDP(ws);asyncio.create_task(c.reader())
        eid="maoccdldjffgggdfdhmboflikjehljbj"
        print("id",eid)
        sw=[x for x in (await c.call("Target.getTargets"))["targetInfos"] if x["type"]=="service_worker" and eid in x["url"]][0]
        p=(await c.call("Target.createTarget",{"url":sys.argv[1]}))["targetId"]
        ps=(await c.call("Target.attachToTarget",{"targetId":p,"flatten":True}))["sessionId"]
        await asyncio.sleep(10); await c.call("Page.bringToFront",{},ps); await c.call("Emulation.setFocusEmulationEnabled",{"enabled":True},ps)
        s=(await c.call("Target.attachToTarget",{"targetId":sw["targetId"],"flatten":True}))["sessionId"]
        async def ev(e):
            r=await c.call("Runtime.evaluate",{"expression":e,"awaitPromise":True,"returnByValue":True},s,timeout=90); return r["result"].get("value",r)
        print("commands",await ev("chrome.commands.getAll().then(x=>JSON.stringify(x.map(c=>[c.name,c.shortcut])))"))
        print(sys.argv[2], await ev("(async()=>{const [t]=await chrome.tabs.query({active:true,lastFocusedWindow:true});return JSON.stringify(await %s(t))})()" % sys.argv[2]))
asyncio.run(m())
