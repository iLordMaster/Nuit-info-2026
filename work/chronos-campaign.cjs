const {chromium}=require('C:/Program Files/WindowsApps/OpenAI.CodexPrimaryRuntime.v26-1201-1055-0_26.1201.1055.0_x64__3k8sg7r9htsxt/dependencies/node/node_modules/playwright')
const assert=require('node:assert/strict')
;(async()=>{
 const {eras,exhibits,relics,getEra,directions,anomalies}=await import('../src/data.js')
 const b=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--disable-webgl']})
 const p=await b.newPage({viewport:{width:390,height:844},reducedMotion:'reduce',isMobile:true,hasTouch:true});p.setDefaultTimeout(8000)
 const errors=[];p.on('pageerror',e=>errors.push(e.message))
 const button=(name,exact=false)=>p.getByRole('button',{name,exact}),click=(name,exact=false)=>button(name,exact).click()
 const saved=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('chronos.musee.solo.v1')))
 const close=()=>click('Fermer',true),back=()=>click('Retour',true),row=name=>p.locator('dialog .action-row').filter({has:p.getByText(name,{exact:true})}).click()
 async function travel(i){await click('Voyager',true);await click(eras[i].name+' · '+eras[i].period,true);await p.getByRole('heading',{name:'Le Conservateur',exact:true}).waitFor();await close()}
 async function room(id){await click('Plan du musée',true);await click(directions[id%4]+' '+exhibits[id].name,true);await click('Examiner la vitrine',true)}
 async function hall(){await click('Plan du musée',true);await click('Centre Hall central',true);await click('Le Conservateur',true)}
 try{
 await p.goto(process.argv.includes('--portable')?require('node:url').pathToFileURL(require('node:path').resolve('outputs/Jouer-CHRONOS.html')).href:'http://127.0.0.1:5174/',{waitUntil:'networkidle'});await click('Commencer l’aventure',true);await click('Rencontrer le Conservateur',true);await click('Commencer la mission',true);await p.getByRole('heading',{name:'Le Conservateur',exact:true}).waitFor();await close()
 for(let era=0;era<4;era++){
   if(era)await travel(era)
   for(let w=0;w<4;w++){
     const id=era*4+w,e=exhibits[id],a=relics.find(a=>a.from===id)
     await room(id);await row('Ouvrir le tiroir des archives');await click('Retour à la vitrine',true)
     await row('Fouiller la réserve');if(a)await click('Prendre l’objet',true)
     if([0,7,11,15].includes(id))await click('Examiner une gravure sous le socle',true)
     await click('Refermer la réserve',true)
     await row('Réparer le mécanisme')
     if(id===0){await click('Tester le montage');await click('Demander un indice')}
     if(e.type==='dial')for(let i=0;i<3;i++)for(let j=0;j<e.values[i];j++)await click('Augmenter '+e.labels[i],true)
     if(e.type==='order')for(const step of e.steps)await p.locator('.stock').getByRole('button',{name:step,exact:true}).click()
     if(e.type==='tiles')for(const [i,k] of [3,1,2,3].entries())for(let j=0;j<k;j++)await p.locator('.tiles button').nth(i).click()
     if(e.type==='maze')for(const move of (id===11?['Droite','Bas','Bas','Droite','Droite','Bas','Droite','Bas']:['Droite','Bas','Droite','Droite','Bas','Bas','Droite','Bas']))await p.locator('.maze-controls').getByRole('button',{name:move,exact:true}).click()
     await click('Tester le montage',true);await row('Corriger le cartel');if(id===3){await p.getByLabel('Année du cartel').focus();await p.keyboard.press('Home');for(let k=0;k<7;k++)await p.keyboard.press('ArrowRight');await click('Graver cette date',true)}else{await p.locator('.choices button').nth(e.correct).click();await click('Sceller le cartel',true)}
     if(!relics.some(a=>a.to===id)){await click('Restaurer l’exposition',true);await p.getByRole('heading',{name:/restaurée/}).waitFor()}
     await close()
     if(a){await click('Inventaire',true);await row(a.name);if(id===0)await click(eras[(getEra(a.to)+1)%4].period,true);await click(eras[getEra(a.to)].period,true);await close()}
   }
   await hall();await row('Archive suspecte');await row('Consulter le dossier de contrôle');await click(anomalies[era][2],true);await close()
   console.log('Époque',era+1,'archives, manipulations, transferts et anomalie vérifiés')
 }
 const midway=await saved();assert.equal(midway.notes.length,16);assert.equal(Object.values(midway.items).filter(i=>i==='sent').length,8)
 await p.reload();await click('Reprendre',true)
 for(let era=0;era<4;era++){
  await travel(era);await click('Inventaire',true)
  const list=relics.filter(a=>getEra(a.to)===era)
  for(const a of list)await p.locator('dialog .action-row').filter({hasText:a.name}).filter({hasText:'Récupérer le colis'}).click()
  await close()
  for(const a of list){await room(a.to);await row(a.name);await click('Restaurer l’exposition',true);if(era===3&&a===list.at(-1))break;await close()}
 }
 await p.getByRole('heading',{name:'La dernière vitrine'}).waitFor();await click('Découvrir le bilan');assert.equal((await saved()).restored.length,16)
 await click('La salle secrète');for(const e of eras)await click(e.symbol,true);await row('Le Dernier Témoin')
 await p.getByText('La planche-contact de 2006',{exact:true}).click();await click('Le cliché documente une empreinte lunaire.',true)
 await p.getByText('Le bordereau de 2046',{exact:true}).click();await click('Le transfert du prélèvement au dépôt reste sans preuve.',true)
 await click('Scanner',true);await click('Notice photographique',true);await click('Comparer au fonds local');await p.getByRole('heading',{name:'Information étayée'}).waitFor()
 await click('Vigie',true);for(let j=0;j<6;j++){await click('Suggérer une réponse');await click('Répondre à Vigie')}
 await click('Dossier',true);await click('Signer le cartel corrigé');const end=await saved();assert(end.bonus&&end.secret&&end.ended);assert.equal(end.symbols.length,4);assert.deepEqual(errors,[])
 console.log('Campagne mobile terminée, 16 expositions, 8 objets installés, 4 anomalies, 4 sceaux, salle secrète et enquête annexe vérifiés.')
 }catch(e){console.error('État au blocage',await p.locator('body').innerText(),errors);throw e}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
