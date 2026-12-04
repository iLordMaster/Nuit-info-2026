const {chromium}=require('C:/Program Files/WindowsApps/OpenAI.CodexPrimaryRuntime.v26-1201-1055-0_26.1201.1055.0_x64__3k8sg7r9htsxt/dependencies/node/node_modules/playwright');
const assert=require('assert/strict');
(async()=>{
 const b=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const pages=await Promise.all(Array.from({length:4},async()=>{const p=await b.newPage();await p.goto('http://127.0.0.1:8766/');return p;})),[h,...guests]=pages;
  for(const g of guests){const offer=await h.evaluate(()=>TableLink.invite());const answer=await g.evaluate(o=>TableLink.accept(o),offer);await h.evaluate(a=>TableLink.finish(a),answer);await g.waitForFunction(()=>TableLink.count===1);}
  await h.waitForFunction(()=>TableLink.count===3);assert(await guests[0].evaluate(()=>TableLink.pin('negative')));
  await guests[0].waitForFunction(()=>TableLink.pins.size===1);
  assert.equal(await guests[0].evaluate(()=>TableLink.pin('ledger')),false);
  assert(await guests[1].evaluate(()=>TableLink.pin('ledger')));
  for(const p of pages)await p.waitForFunction(()=>TableLink.pins.size===2);
  assert(await h.evaluate(()=>TableLink.sign()));for(const p of pages)await p.waitForFunction(()=>TableLink.sealed);console.log('4 browsers shared both evidence items and received the same ending; one visitor cannot deposit both items.');
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exit(1)});
