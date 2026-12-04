const {chromium}=require('C:/Program Files/WindowsApps/OpenAI.CodexPrimaryRuntime.v26-1201-1055-0_26.1201.1055.0_x64__3k8sg7r9htsxt/dependencies/node/node_modules/playwright')
const assert=require('node:assert/strict'),{pathToFileURL}=require('node:url'),path=require('node:path')
;(async()=>{
 const b=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']})
 try{
 const p=await b.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,reducedMotion:'reduce'}),errors=[]
 p.on('pageerror',e=>errors.push(e.message));p.on('requestfailed',r=>errors.push(r.url().slice(0,100)));await p.context().setOffline(true)
 await p.goto(pathToFileURL(path.resolve('outputs/Jouer-CHRONOS.html')).href)
 const tap=(name)=>p.getByRole('button',{name,exact:true}).tap()
 await tap('Commencer l’aventure');await p.locator('canvas.ready').waitFor();await tap('Examiner le noyau');await tap('Commencer la mission')
 await p.getByRole('heading',{name:'Le Conservateur',exact:true}).waitFor();await tap('Fermer')
 const {eras,exhibits}=await import('../src/data.js')
 const client=await p.context().newCDPSession(p)
 for(let i=0;i<4;i++){
   if(i){await tap('Voyager');await tap(eras[i].name+' · '+eras[i].period);await p.getByRole('heading',{name:'Le Conservateur',exact:true}).waitFor();await tap('Fermer')}
   await p.locator('canvas.ready').waitFor();await tap('Plan du musée');await tap('Nord '+exhibits[i*4].name);await p.locator('canvas.ready').waitFor()
   const pos=await p.getByRole('button',{name:'Gauche',exact:true}).boundingBox(),canvas=p.locator('canvas.ready');await p.waitForTimeout(200)
   const before=await canvas.screenshot()
   await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:pos.x+pos.width/2,y:pos.y+pos.height/2}]});await p.waitForTimeout(450)
   await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await p.waitForTimeout(160);assert(!before.equals(await canvas.screenshot()),'Mouvement tactile '+i)
 }
 await p.setViewportSize({width:844,height:390});assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 await tap('Pause');await p.getByRole('heading',{name:'Visite en pause',exact:true}).waitFor();await p.waitForTimeout(300);const saved=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('chronos.musee.solo.v1')).elapsed);const first=await saved();await p.waitForTimeout(1150);assert.equal(first,await saved());await tap('Fermer')
 await p.locator('canvas').focus();await p.keyboard.press('e');await p.locator('dialog[open]').getByRole('heading',{name:exhibits[12].name,exact:true}).waitFor();await p.keyboard.press('Escape')
 assert.deepEqual(errors,[]);console.log('Hors connexion : rendu WebGL des quatre musées, mouvement tactile, paysage, pause, interaction clavier et chargements locaux vérifiés.')
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
