const {chromium}=require('C:/Program Files/WindowsApps/OpenAI.CodexPrimaryRuntime.v26-1201-1055-0_26.1201.1055.0_x64__3k8sg7r9htsxt/dependencies/node/node_modules/playwright')
const assert=require('node:assert/strict')
;(async()=>{
const b=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']})
try{
 const p=await b.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce',deviceScaleFactor:1})
 const errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
 if(process.argv.includes('--portable'))await p.context().setOffline(true)
 await p.goto(process.argv.includes('--portable')?require('node:url').pathToFileURL(require('node:path').resolve('outputs/Jouer-CHRONOS.html')).href:'http://127.0.0.1:5174/',{waitUntil:'networkidle'});await p.screenshot({path:'work/chronos-desktop.png',fullPage:true})
 for(const width of [1024,768,540,390,320]){await p.setViewportSize({width,height:844});await p.evaluate(()=>document.fonts.ready);assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Débordement '+width);if(width===390)await p.screenshot({path:'work/chronos-mobile.png',fullPage:true})}
 await p.setViewportSize({width:390,height:844});await p.getByRole('button',{name:'Commencer l’aventure'}).click()
 await p.locator('canvas.ready').waitFor({timeout:25000});await p.screenshot({path:'work/chronos-foyer-mobile.png'})
 await p.getByRole('button',{name:'Examiner le noyau',exact:true}).click();await p.getByRole('button',{name:'Commencer la mission'}).click();await p.getByRole('button',{name:'Explorer les ailes'}).click();await p.getByRole('button',{name:'Nord Le télescope Kepler'}).click()
 await p.getByRole('button',{name:'Examiner la vitrine'}).click();await p.getByRole('button',{name:'Ouvrir le tiroir des archives'}).click();await p.getByRole('button',{name:'Retour à la vitrine'}).click();
 await p.getByRole('button',{name:'Réparer le mécanisme'}).click();await p.screenshot({path:'work/chronos-puzzle-mobile.png'});await p.getByRole('button',{name:'Fermer',exact:true}).click()
 await p.setViewportSize({width:1360,height:850});await p.locator('canvas.ready').waitFor();await p.waitForTimeout(300);await p.screenshot({path:'work/chronos-galerie.png'})
 await p.getByRole('button',{name:'Accueil',exact:true}).click();await p.reload();await p.getByRole('button',{name:'Reprendre',exact:true}).waitFor()
 console.log('Responsive layouts, 3D, intro, first exhibit, mobile puzzle and reload verified. Errors:',errors);assert.deepEqual(errors,[])
}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
