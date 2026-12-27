import asyncio,json,urllib.request,websockets,sys
sys.path.insert(0,__file__.rsplit('/',1)[0]); from cdp_e2e import CDP
async def m():
    v=json.load(urllib.request.urlopen("http://localhost:9440/json/version"))
    async with websockets.connect(v["webSocketDebuggerUrl"]) as ws:
        c=CDP(ws);asyncio.create_task(c.reader())
        tg=(await c.call("Target.getTargets"))["targetInfos"]
        p=next(x for x in tg if x['type']=='page' and 'wikipedia' in x['url'])
        s=(await c.call("Target.attachToTarget",{"targetId":p["targetId"],"flatten":True}))["sessionId"]
        await c.call("Page.bringToFront",{},s)
        await c.call("Runtime.evaluate",{"expression":"setTimeout(()=>window.print(),50)","userGesture":True},s)
        await asyncio.sleep(7)
        print([(x['type'],x['url'][:40]) for x in (await c.call("Target.getTargets"))["targetInfos"]])
asyncio.run(m())
