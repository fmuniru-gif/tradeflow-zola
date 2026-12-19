// Actual shipped app, staff login, storage/outbox, receipt HTML and PDF. Synthetic records only.
const {test,after}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http'),crypto=require('node:crypto');
const playwright=require(process.env.PLAYWRIGHT_CORE_PATH||'playwright-core'),root=path.resolve(__dirname,'..'),password='synthetic-barcode-password',salt=Buffer.alloc(16,7);
let browser;
const server=http.createServer((req,res)=>{const name=new URL(req.url,'http://local').pathname.slice(1)||'index.html',file=path.resolve(root,name);if(!file.startsWith(root+path.sep)||!fs.existsSync(file)){res.writeHead(404);return res.end();}res.setHeader('Content-Type',name.endsWith('.html')?'text/html':name.endsWith('.js')?'application/javascript':'application/octet-stream');res.end(fs.readFileSync(file));});
after(async()=>{if(browser)await browser.close();if(server.listening)await new Promise(r=>server.close(r));});
async function fixture(role='OWNER',width=1280){
 if(!server.listening)await new Promise(r=>server.listen(0,'127.0.0.1',r));if(!browser)browser=await playwright.chromium.launch({headless:true,executablePath:process.env.CHROME_PATH});
 const context=await browser.newContext({serviceWorkers:'block',viewport:{width,height:900}}),page=await context.newPage();await context.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
 await page.goto('http://127.0.0.1:'+server.address().port+'/index.html');await page.waitForFunction(()=>window.ZEZMS?.barcodes&&window.ZEZMS?.staffAuth);await page.evaluate(()=>ZEZMS.cloudSync.waitUntilReady(10000));
 const user={id:'synthetic-barcode-staff',name:'Synthetic '+role,role,active:true,signatureFile:'',passwordAlgorithm:'PBKDF2-SHA256',passwordIterations:210000,passwordSalt:salt.toString('base64'),passwordHash:crypto.pbkdf2Sync(password,salt,210000,32,'sha256').toString('base64'),createdAt:'2026-11-01T00:00:00Z',updatedAt:'2026-11-01T00:00:00Z'};
 await page.evaluate(user=>{const db=JSON.parse(JSON.stringify(DB));db.sharedDeviceAuth={version:1,enabled:true,businessId:'synthetic-business',users:[user],audit:[]};db.sharedDeviceDirectory={version:1,enabled:true,businessId:'synthetic-business',users:[user]};const now=new Date();db.selectedYear=now.getFullYear();db.selectedMonth=now.getMonth()+1;db.monthRollovers=[{id:'synthetic-current-month',targetYear:db.selectedYear,targetMonth:db.selectedMonth}];localStorage.setItem(DB_KEY,JSON.stringify(db));localStorage.setItem('zezms_cloud_sync_m4_state',JSON.stringify({...ZEZMS.cloudSync.getState(),deviceAccessMode:'OWNER',deviceLifecycleState:'ACTIVE',businessId:'synthetic-business',syncOwnerId:'synthetic-cloud-owner',initialized:true,liveSyncEnabled:false,configurationVerificationRequired:false,oldClientDetected:false}));},user);
 await page.reload();await page.waitForFunction(()=>window.ZEZMS?.barcodes&&document.getElementById('sharedLoginUser'));await page.locator('#sharedLoginUser').selectOption(user.id);await page.locator('#sharedLoginPassword').fill(password);await page.evaluate(()=>ZEZMS.staffAuth.signInFromLogin());await page.waitForFunction(()=>!!ZEZMS.staffAuth.getContext().user);await page.waitForTimeout(700);assert.equal(await page.evaluate(()=>ZEZMS.bootstrapStartupGuard.allowsBusinessTransactions()),true,'synthetic fixture must be an established trading device');
 await page.evaluate(()=>{const p=getLatestMonth();DB.products=[{id:'P1',name:'Synthetic TV',category:'TV',uPrice:100,barcodes:['5901234123457']},{id:'P2',name:'Other TV',category:'TV',uPrice:120}];DB.stockRows=[{id:'R1',productId:'P1',productName:'Synthetic TV',category:'TV',year:p.year,month:p.month,qtyIn:5,qtyOut:0,rStock:5,uCost:60,uPrice:100,tSales:0,profit:0,disc:0,aPrice:0}];DB.customers=[{customerId:'C1',name:'Synthetic Customer',phone:'0200000000'}];DB.sales=[];DB.receipts=[];DB.inventoryTxns=[];saveDB();});
 return {page,context};
}
async function business(page){return page.evaluate(()=>JSON.stringify(Object.fromEntries(['products','stockRows','sales','receipts','inventoryTxns','cashBalances','invoices','quotations','purchaseOrders'].map(k=>[k,DB[k]]))));}
async function scan(page,id){await page.waitForSelector('#barcodeInput-'+id);await page.locator('#barcodeInput-'+id).fill('5901234123457');await page.locator('#barcodeInput-'+id).press('Enter');await page.waitForFunction(id=>document.getElementById('barcodeStatus-'+id).textContent.startsWith('Selected'),id);}
test('Daily Gross Profit uses actual FIFO evidence, updates for reversals and is read-only',async()=>{const f=await fixture();try{
 await f.page.evaluate(()=>{const at=new Date().toISOString();DB.sales=[{id:'S1',receiptNo:'S1',date:at,status:'ACTIVE',subtotal:95,total:110,vatAmount:15,lines:[{product:'Synthetic TV',qty:1,amount:95,fifo:[{qty:1,uCost:60}]}]}];DB.receipts=[{receiptNo:'S1',date:at,status:'ACTIVE',total:110}];nav('dashboard');});
 const card=f.page.locator('.kpi').filter({has:f.page.locator('h3',{hasText:'Daily Gross Profit'})});await card.waitFor();assert.match(await card.innerText(),/35.00/);const before=await business(f.page);await f.page.evaluate(()=>{for(let i=0;i<8;i++)render();});assert.equal(await business(f.page),before);await f.page.evaluate(()=>{DB.sales[0].status='UNDONE';DB.receipts[0].status='VOID';render();});assert.match(await card.innerText(),/0.00/);
 }finally{await f.context.close();}});
test('handheld barcode input selects products in stock, sales, invoice, quotation, proforma, waybill and PO without posting',async()=>{const f=await fixture();try{
 const before=await business(f.page);
 for(const [route,id]of [['pos','posProduct'],['stockin','siProduct'],['invoices','invProduct'],['waybills','wbProduct'],['purchaseorders','poProduct']]){await f.page.evaluate(route=>nav(route),route);await scan(f.page,id);assert.equal(await f.page.locator('#'+id).inputValue(),id==='poProduct'?'P1':'Synthetic TV');}
 await f.page.evaluate(()=>ZEZMS.salesPipeline.openQuotationForm());await scan(f.page,'quoteProductSearch');assert.equal(await f.page.locator('#quoteProductSearch').inputValue(),'P1');await f.page.evaluate(()=>closeModal());
 await f.page.evaluate(()=>{nav('proforma-invoices');ZEZMS.proformaInvoiceR67W.newDraft();});await scan(f.page,'pfiProductId');assert.equal(await f.page.locator('#pfiProductId').inputValue(),'P1');assert.equal(await business(f.page),before);
 }finally{await f.context.close();}});
test('Dashboard shows Weekly Gross Profit alongside daily profit and reflects a sale reversal',async()=>{
 const f=await fixture();
 try{
  await f.page.evaluate(()=>{
   const now=new Date().toISOString();
   DB.sales=[{id:'S1',receiptNo:'S1',date:now,subtotal:95,total:110,vatAmount:15,lines:[{qty:1,amount:95,fifo:[{qty:1,uCost:60}]}]}];
   DB.receipts=[{receiptNo:'S1',date:now,total:110}];
   nav('dashboard');
  });
  const card=f.page.locator('.kpi').filter({has:f.page.getByRole('heading',{name:'Weekly Gross Profit',exact:true})});
  assert.match(await card.innerText(),/(?:^|\s)₵\s*35\.00/);
  assert.match(await card.innerText(),/Mon–Sun/);
  assert.ok(await f.page.getByRole('heading',{name:'Daily Gross Profit',exact:true}).isVisible());
  const handle=card.getByRole('button',{name:'Reorder weekly gross profit',exact:true});
  assert.ok(await handle.isVisible());
  await handle.press('End');
  assert.equal(await f.page.locator('.dashboard-kpi-grid .kpi').last().getAttribute('data-zezms-kpi-id'),'weekly-gross-profit');
  await f.page.evaluate(()=>{DB.sales[0].status='UNDONE';DB.receipts[0].status='VOID';render();});
  assert.match(await card.innerText(),/(?:^|\s)₵\s*0\.00/);
  assert.equal(await f.page.locator('.dashboard-kpi-grid .kpi').last().getAttribute('data-zezms-kpi-id'),'weekly-gross-profit');
 }finally{await f.context.close();}
});
test('mobile Stock In finds existing catalog products by partial name and ID without posting',async()=>{
 const f=await fixture('OWNER',390);
 try{
  await f.page.evaluate(()=>nav('stockin'));
  const search=f.page.getByRole('searchbox',{name:'Search existing products'});
  const results=f.page.getByRole('group',{name:'Matching products'});
  const product=f.page.getByLabel('Existing product',{exact:true});
  const before=await business(f.page);
  await f.page.locator('#siQty').fill('3');
  await search.fill('tv');
  assert.equal(await results.getByRole('button').count(),2);
  await search.press('Enter');
  assert.equal(await product.inputValue(),'');
  await results.getByRole('button',{name:/Synthetic TV/}).click();
  assert.equal(await product.inputValue(),'Synthetic TV');
  await search.fill('p2');
  await search.press('Enter');
  assert.equal(await product.inputValue(),'Other TV');
  await search.fill('no such product');
  assert.equal(await results.getByRole('status').textContent(),'No existing product matches.');
  assert.equal(await product.inputValue(),'Other TV');
  await scan(f.page,'siProduct');
  assert.equal(await product.inputValue(),'Synthetic TV');
  assert.equal(await search.inputValue(),'');
  assert.equal(await f.page.locator('#siQty').inputValue(),'3');
  const right=await search.evaluate(el=>el.getBoundingClientRect().right);
  assert.ok(right<=390);
  assert.equal(await business(f.page),before);
 }finally{await f.context.close();}
});
test('mobile Owner can map a barcode with visible text; duplicates and unknown scans fail safely',async()=>{const f=await fixture('OWNER',390);try{
 await f.page.evaluate(()=>nav('products'));await f.page.waitForSelector('#barcodeMappingCard');await f.page.locator('#barcodeMapProduct').selectOption('P1');await f.page.locator('#barcodeMapCode').fill('00000999');await f.page.getByRole('button',{name:'Link barcode',exact:true}).click();await f.page.waitForFunction(()=>DB.products[0].barcodes.includes('00000999'));assert.equal(await f.page.evaluate(()=>ZEZMS.cloudSync.getOutbox().some(op=>op.patches.some(p=>p.collection==='products'))),true);
 await f.page.locator('#barcodeMapProduct').selectOption('P2');await f.page.getByRole('button',{name:'Link barcode',exact:true}).click();assert.match(await f.page.locator('#barcodeMapStatus').innerText(),/belongs/);
 await f.page.evaluate(()=>nav('pos'));await f.page.waitForSelector('#barcodeInput-posProduct');const colors=await f.page.locator('#barcodeInput-posProduct').evaluate(e=>({fg:getComputedStyle(e).color,bg:getComputedStyle(e).backgroundColor}));assert.equal(colors.fg,'rgb(248, 250, 252)');assert.equal(colors.bg,'rgb(8, 18, 33)');await f.page.locator('#barcodeInput-posProduct').fill('UNKNOWN');await f.page.locator('#barcodeInput-posProduct').press('Enter');assert.match(await f.page.locator('#barcodeStatus-posProduct').innerText(),/No product/);assert.equal(await f.page.locator('#posProduct').inputValue(),'');
 }finally{await f.context.close();}});
test('bundled camera fallback decodes a real synthetic EAN13 frame and releases the stream',async()=>{const f=await fixture();try{
 await f.page.evaluate(async()=>{window.BarcodeDetector=undefined;const image=new Image();image.src='/tests/fixtures/ean13-5901234123457.png';await image.decode();const canvas=document.createElement('canvas');canvas.width=image.width;canvas.height=image.height;canvas.getContext('2d').drawImage(image,0,0);window.__scanCanvas=canvas;window.__scanFrames=0;window.__frameTimer=setInterval(()=>{canvas.getContext('2d').drawImage(image,0,0);__scanFrames++;},80);navigator.mediaDevices.getUserMedia=async()=>{window.__scanStream=canvas.captureStream(10);return __scanStream;};nav('pos');});await f.page.waitForSelector('#barcodeInput-posProduct');await f.page.locator('[data-barcode-target=posProduct] [data-action=camera]').click();await f.page.waitForFunction(()=>document.getElementById('posProduct').value==='Synthetic TV').catch(async error=>{console.log('CAMERA_DIAGNOSTIC '+JSON.stringify(await f.page.evaluate(()=>({decoder:typeof window.ZXingBrowser,frames:window.__scanFrames,status:document.querySelector('.tf-barcode-camera p')?.textContent,video:document.querySelector('.tf-barcode-camera video')?{width:document.querySelector('.tf-barcode-camera video').videoWidth,height:document.querySelector('.tf-barcode-camera video').videoHeight,ready:document.querySelector('.tf-barcode-camera video').readyState,paused:document.querySelector('.tf-barcode-camera video').paused}:null,barcodeStatus:document.getElementById('barcodeStatus-posProduct')?.textContent}))));throw error;});await f.page.evaluate(()=>clearInterval(__frameTimer));assert.equal(await f.page.locator('.tf-barcode-camera').count(),0);assert.equal(await f.page.evaluate(()=>__scanStream.getTracks().every(t=>t.readyState==='ended')),true);
 }finally{await f.context.close();}});
test('cancelled camera permission/late stream cannot reopen camera or change products; Cashier cannot manage mappings',async()=>{const f=await fixture();try{
 await f.page.evaluate(()=>{window.__stops=0;navigator.mediaDevices.getUserMedia=()=>new Promise(resolve=>window.__resolveMedia=()=>{const stream=new MediaStream();stream.getTracks=()=>[{stop(){__stops++;}}];resolve(stream);});nav('pos');});await f.page.waitForSelector('#barcodeInput-posProduct');await f.page.locator('[data-barcode-target=posProduct] [data-action=camera]').click();await f.page.getByRole('button',{name:'Close camera',exact:true}).click();await f.page.evaluate(()=>__resolveMedia());await f.page.waitForFunction(()=>__stops===1);assert.equal(await f.page.locator('.tf-barcode-camera').count(),0);assert.equal(await f.page.locator('#posProduct').inputValue(),'');
 }finally{await f.context.close();}
 const staff=await fixture('CASHIER');try{assert.equal(await staff.page.evaluate(()=>{try{ZEZMS.barcodes.setBarcode('P1','TEST');return true;}catch(_){return false;}}),false);}finally{await staff.context.close();}});
test('mobile Stock In scans a new barcode and saves product, alias and stock together through the native action',async()=>{const f=await fixture('OWNER',390);try{
 await f.page.evaluate(()=>nav('stockin'));await f.page.waitForSelector('#barcodeInput-siNewName');const layout=await f.page.locator('[data-barcode-target=siNewName]').evaluate(e=>({top:e.getBoundingClientRect().top,idBottom:document.getElementById('siNewId').getBoundingClientRect().bottom,right:e.getBoundingClientRect().right,width:innerWidth}));assert.ok(layout.top>=layout.idBottom&&layout.right<=layout.width,'new barcode field is below both product identity inputs and fits the mobile screen');const before=await business(f.page);
 await f.page.locator('#barcodeInput-siProduct').fill('0000693213513488');await f.page.locator('#barcodeInput-siProduct').press('Enter');assert.match(await f.page.locator('#barcodeStatus-siProduct').innerText(),/No product/);
 await f.page.locator('[data-barcode-target=siProduct] [data-action=new]').click();assert.equal(await f.page.locator('#barcodeInput-siNewName').inputValue(),'0000693213513488');assert.equal(await business(f.page),before);assert.equal(await f.page.locator('#siNewId').inputValue(),'');
 await f.page.locator('#siNewName').fill('Synthetic new appliance');await f.page.locator('#siNewId').fill('NEW-1');await f.page.locator('#siCat').fill('TV');await f.page.locator('#siQty').fill('2');await f.page.locator('#siCost').fill('60');await f.page.locator('#siPrice').fill('100');await f.page.getByRole('button',{name:'Record Stock In',exact:true}).click();
 await f.page.waitForFunction(()=>DB.products.some(p=>p.id==='NEW-1'),null,{timeout:5000}).catch(async error=>{console.log('NEW_PRODUCT_DIAGNOSTIC '+JSON.stringify(await f.page.evaluate(()=>({allowed:ZEZMS.bootstrapStartupGuard.allowsBusinessTransactions(),sessionRole:session.role,inputs:Array.from(document.querySelectorAll('#viewRoot input,#viewRoot select')).map(e=>({id:e.id,value:e.value})),text:document.body.innerText.slice(-1800)}))));throw error;});const saved=await f.page.evaluate(()=>{const p=DB.products.find(p=>p.id==='NEW-1'),r=DB.stockRows.find(r=>r.productId==='NEW-1'),durable=ZEZMS.db.load(DB_KEY),op=ZEZMS.cloudSync.getOutbox().find(op=>op.patches.some(x=>x.collection==='products'&&x.value&&x.value.id==='NEW-1'));return {p,r,durable:typeof durable==='string'?JSON.parse(durable):durable,op};});
 assert.deepEqual(saved.p.barcodes,['0000693213513488']);assert.equal(saved.r.qtyIn,2);assert.equal(saved.r.uCost,60);assert.deepEqual(saved.durable.products.find(p=>p.id==='NEW-1').barcodes,['0000693213513488']);assert.ok(saved.op,'native outbox contains new product');assert.ok(saved.op.patches.some(x=>x.collection==='stockRows'),'product and stock use the same native operation');
 await f.page.evaluate(()=>nav('pos'));await f.page.waitForSelector('#barcodeInput-posProduct');await f.page.locator('#barcodeInput-posProduct').fill('0000693213513488');await f.page.locator('#barcodeInput-posProduct').press('Enter');assert.equal(await f.page.locator('#posProduct').inputValue(),'Synthetic new appliance');
 }finally{await f.context.close();}});
test('new product scanning rejects duplicates and invalid stock while retaining draft details and unchanged business state',async()=>{const f=await fixture();try{
 await f.page.evaluate(()=>nav('stockin'));await f.page.waitForSelector('#barcodeInput-siNewName');const before=await business(f.page);await f.page.locator('#siNewName').fill('Synthetic draft');await f.page.locator('#siNewId').fill('NEW-2');await f.page.locator('#siQty').fill('2');await f.page.locator('#siCost').fill('60');await f.page.locator('#siPrice').fill('100');await f.page.locator('#barcodeInput-siNewName').fill('5901234123457');await f.page.locator('#barcodeInput-siNewName').press('Enter');assert.match(await f.page.locator('#barcodeStatus-siNewName').innerText(),/already belongs/);await f.page.getByRole('button',{name:'Record Stock In',exact:true}).click();assert.equal(await business(f.page),before);assert.equal(await f.page.locator('#siNewName').inputValue(),'Synthetic draft');
 await f.page.locator('#barcodeInput-siNewName').fill('0693213513488');await f.page.locator('#siQty').fill('-1');await f.page.getByRole('button',{name:'Record Stock In',exact:true}).click();assert.equal(await business(f.page),before);assert.equal(await f.page.locator('#barcodeInput-siNewName').inputValue(),'0693213513488');
 const colors=await f.page.locator('#barcodeInput-siNewName').evaluate(e=>({fg:getComputedStyle(e).color,bg:getComputedStyle(e).backgroundColor}));assert.equal(colors.fg,'rgb(248, 250, 252)');assert.equal(colors.bg,'rgb(8, 18, 33)');
 }finally{await f.context.close();}});
test('camera can capture an unknown barcode into the new-product draft without creating stock',async()=>{const f=await fixture();try{
 await f.page.evaluate(async()=>{delete DB.products[0].barcodes;window.BarcodeDetector=undefined;const image=new Image();image.src='/tests/fixtures/ean13-5901234123457.png';await image.decode();const canvas=document.createElement('canvas');canvas.width=image.width;canvas.height=image.height;canvas.getContext('2d').drawImage(image,0,0);window.__newFrames=setInterval(()=>canvas.getContext('2d').drawImage(image,0,0),80);navigator.mediaDevices.getUserMedia=async()=>{window.__newStream=canvas.captureStream(10);return __newStream;};nav('stockin');});await f.page.waitForSelector('#barcodeInput-siNewName');const before=await business(f.page);await f.page.locator('[data-barcode-target=siNewName] [data-action=camera]').click();await f.page.waitForFunction(()=>document.getElementById('barcodeInput-siNewName').value==='5901234123457');assert.equal(await business(f.page),before);assert.equal(await f.page.evaluate(()=>__newStream.getTracks().every(t=>t.readyState==='ended')),true);assert.equal(await f.page.locator('.tf-barcode-camera').count(),0);await f.page.evaluate(()=>clearInterval(__newFrames));
 }finally{await f.context.close();}});
test('ordinary Stock In still records existing and new products when optional barcode is blank',async()=>{const f=await fixture();try{
 await f.page.evaluate(()=>nav('stockin'));await f.page.waitForSelector('#barcodeInput-siNewName');await f.page.locator('#siProduct').selectOption('Synthetic TV');await f.page.locator('#siQty').fill('1');await f.page.locator('#siCost').fill('60');await f.page.locator('#siPrice').fill('100');await f.page.getByRole('button',{name:'Record Stock In',exact:true}).click();await f.page.waitForFunction(()=>DB.stockRows.find(r=>r.productId==='P1').qtyIn===6,null,{timeout:5000});
 await f.page.locator('#siNewName').fill('Synthetic without barcode');await f.page.locator('#siNewId').fill('NO-CODE');await f.page.locator('#siQty').fill('1');await f.page.locator('#siCost').fill('20');await f.page.locator('#siPrice').fill('30');await f.page.getByRole('button',{name:'Record Stock In',exact:true}).click();await f.page.waitForFunction(()=>DB.products.some(p=>p.id==='NO-CODE'));assert.equal(await f.page.evaluate(()=>DB.products.find(p=>p.id==='NO-CODE').barcodes===undefined),true);
 }finally{await f.context.close();}});
