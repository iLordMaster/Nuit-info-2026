const {chromium}=require('C:/Program Files/WindowsApps/OpenAI.CodexPrimaryRuntime.v26-1201-1055-0_26.1201.1055.0_x64__3k8sg7r9htsxt/dependencies/node/node_modules/playwright');
const A=require('node:assert/strict'),fs=require('node:fs');
const url='http://127.0.0.1:8766/';
(async()=>{
 const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
 const page=await browser.newPage({viewport:{width:1360,height:850},reducedMotion:'reduce'}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));await page.goto(url);await page.waitForTimeout(500);await page.screenshot({path:'work/desktop.png'});
 const click=id=>page.locator('#'+id).click(),txt=id=>page.locator('#'+id).innerText();
 await click('scanBtn');
 for(const [i,label] of ['Information étayée','Information trompeuse','Difficile à vérifier'].entries()){
   await click('sample'+i);await click('analyse');await page.locator('#result .score').waitFor();
   const report=await txt('result');A(report.includes(label),report);A(report.includes('MiniLM'),report);
 }
 await page.locator('#docText').fill('Le premier faisceau a circulé au CERN en septembre 2008.');await click('analyse');await page.locator('#result .score').waitFor();
 A((await txt('result')).includes('appui sémantique'));await click('close');
 await click('interviewBtn');await click('quit');A(!(await page.locator('dialog').isVisible()));await click('interviewBtn');
 const firstRun=['Je vois une ombre sous la semelle.','Sur Mars','Je comparerais la cote du cliché au registre.','Sur la Lune','Il manque la signature du régisseur.','Je pourrais me tromper sur le moulage.'];
 for(const answer of firstRun){await page.locator('#reply').fill(answer);await click('send');}
 A((await txt('panelTag')).includes('VERDICT'));A((await txt('body')).includes('Sur Mars'));A((await txt('body')).includes('Sur la Lune'));
 await click('retry');for(let i=0;i<6;i++){await click('bot');A((await page.locator('#reply').inputValue()).length>20);await click('send');}
 A((await txt('panelTag')).includes('VERDICT'));await click('close');
 async function lab06(p){await p.click('#plate0');A((await p.innerText('#benchMsg')).length>10);await p.click('#plate1');}
 async function lab46(p){await p.selectOption('#missingItem','M-17');await p.selectOption('#missingStep',{index:2});await p.click('#checkFlow');}
 await click('start');await click('goPast');await page.keyboard.down('w');await page.waitForTimeout(250);await page.keyboard.up('w');await click('inspectRoom');await lab06(page);await click('choice0');A((await txt('cluefeedback')).includes('cote'));await click('choice1');await click('otherEra');await click('inspectRoom');await lab46(page);await click('choice0');await click('close');await click('leaveWalk');
 await click('finalBtn');await page.check('input[name=action][value="0"]');await page.check('input[name=basis][value="0"]');await page.locator('#decisionForm button').click();A((await txt('finalMsg')).includes('Objection'));
 await page.check('input[name=action][value="1"]');await page.check('input[name=basis][value="2"]');await page.locator('#decisionForm button').click();A((await txt('body')).includes('Droit au doute'));A.equal(await txt('xp'),'80 XP');await click('close');
 await page.setViewportSize({width:390,height:844});await page.screenshot({path:'work/mobile.png'});await click('interviewBtn');A(await page.locator('dialog').isVisible());A(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await click('close');await page.setViewportSize({width:1040,height:760});await page.reload();
 const guest=await browser.newPage();guest.on('pageerror',e=>errors.push(e.message));await guest.goto(url);await click('coopBtn');await guest.click('#coopBtn');await click('invite');await page.waitForFunction(()=>document.querySelector('#offerOut').value.length>0);
 await guest.locator('summary').filter({hasText:'Rejoindre une table'}).click();await guest.fill('#offerIn',await page.inputValue('#offerOut'));await guest.click('#accept');await guest.waitForFunction(()=>document.querySelector('#answerOut').value.length>0);await page.fill('#answerIn',await guest.inputValue('#answerOut'));await click('connect');await page.waitForFunction(()=>TableLink.count===1);await guest.waitForFunction(()=>TableLink.count===1);
 await click('pastTable');await click('inspectRoom');await lab06(page);await click('choice1');await guest.click('#lateTable');await guest.click('#inspectRoom');await lab46(guest);await guest.click('#choice0');await page.waitForFunction(()=>TableLink.pins.size===2);await guest.waitForFunction(()=>TableLink.pins.size===2);
 await click('scanHere');await click('sample1');await click('analyse');await page.locator('#result .score').waitFor();await click('close');await click('finalBtn');await click('reserve');await click('r1');await page.check('input[name=action][value="1"]');await page.check('input[name=basis][value="2"]');await page.locator('#decisionForm button').click();await guest.waitForFunction(()=>TableLink.sealed);A((await guest.innerText('#body')).includes('Droit au doute'));A.deepEqual(errors,[]);
 console.log('PASS three reports + new French paraphrase (actual MiniLM), six human and six agent answers, early exit, cited contradictions, walking, two puzzles, final decision, XP, mobile, two-peer WebRTC drawer.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
