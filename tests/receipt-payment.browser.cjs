// Actual payment UI, native durable commit, native push/read-back and ordered receive.
// Only staff identity and the network client are synthetic. No external access.
const {test,after}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const playwright=require(process.env.PLAYWRIGHT_CORE_PATH||'playwright-core'),d=require('../tools/build-pr11-delivery.cjs'),F=require('./receipt-payment-fixture.cjs');
const root=path.resolve(__dirname,'..');let browser;
const marker='    _test: {\n      buildOperation:';
const hook=`    _test: {
      configureReceiptPaymentTest(device,preserve,override={}) {
        if(!preserve){queue=[];failedOperations=[];appliedOperations={};}
        Object.assign(state,{deviceId:device,initialized:true,syncOwnerId:'OWNER-1',businessId:'BUSINESS-1',branchId:'BRANCH-1',deviceAccessMode:device==='MAIN'?'OWNER':'PAIRED',deviceAccessStatus:device==='MAIN'?'':'ACTIVE',lifecycleState:'',deviceLifecycleState:'',lifecycle_state:'',configurationVerificationRequired:false,liveSyncEnabled:false,liveSyncDesired:false,integrityWarning:false,oldClientDetected:false,r70CapabilityBlocked:false,supabaseUrl:'https://synthetic.invalid',publishableKey:'synthetic-public-key',signedInEmail:device==='MAIN'?'synthetic@example.invalid':''},override.state||{});
        session=Object.hasOwn(override,'session')?override.session:device==='MAIN'?{user:{id:'OWNER-1',email:'synthetic@example.invalid'}}:{user:{id:'ANONYMOUS-'+device,is_anonymous:true,app_metadata:{provider:'anonymous'}}};
        function query(){const q={filters:{},single:false,select(){return q;},eq(k,v){q.filters[k]=v;return q;},gt(k,v){q.filters['gt_'+k]=v;return q;},order(){return q;},limit(){return q;},maybeSingle(){q.single=true;return q;},abortSignal(){return window.syntheticPaymentRead({filters:q.filters,single:q.single});}};return q;}
        client={from(){return query();},rpc(name,args){return {then(resolve,reject){return window.syntheticPaymentPush({name,args}).then(resolve,reject);},abortSignal(){return window.syntheticPaymentPush({name,args});}};}};
        if(override.syntheticLive) {
          client.removeChannel=()=>{};
          client.channel=()=>({on(_type,_filter,handler){window.syntheticInsert=handler;return this;},subscribe(cb){cb('SUBSCRIBED');return this;}});
          Object.assign(r70Transition,{source:'server',checkedAt:new Date().toISOString(),prepared:false});
          subscribeRealtime();
        }
        window.ZEZMS_M43_CAPABILITY_GUARD=async function(){};
        window.ZEZMS_M43_LAST_CAPABILITY={activationCursor:0};
        observedSnapshot=cleanSnapshot(getDatabase());persistState();persistQueue();persistFailedOperations();persistAppliedOperations();
        return true;
      },
      buildOperation:`;
let source=d.assembledShell(d.assetBytes('index.html').toString());assert.equal(source.split(marker).length,2);source=source.replace(marker,hook);
// Expose the same boot callback for a deterministic pointer-down race test.
// The original timer, receipt flow and refresh callback stay intact.
const cardTimer='setTimeout(initialize,500);';
assert.equal(source.split(cardTimer).length,2);
source=source.replace(cardTimer,'window.syntheticDeviceCardRefresh=initialize;'+cardTimer);
const server=http.createServer((req,res)=>{const name=new URL(req.url,'http://local').pathname.slice(1)||'payment-test.html';if(name==='payment-test.html'){res.setHeader('Content-Type','text/html');return res.end(source);}const file=path.resolve(root,name);if(!file.startsWith(root+path.sep)||!fs.existsSync(file)){res.writeHead(404);return res.end();}res.setHeader('Content-Type',name.endsWith('.js')?'application/javascript':name.endsWith('.jpg')?'image/jpeg':'application/octet-stream');res.end(fs.readFileSync(file));});
after(async()=>{if(browser)await browser.close();if(server.listening)await new Promise(r=>server.close(r));});
function backend({race=false,loseAck=false,offline=false,reject=false}={}){
 const rows=[],calls=[];let waiting=[],mode={race,loseAck,offline,reject,deviceStatus:'ACTIVE'};
 return {rows,calls,mode,async read(input){if(mode.offline)return {error:{message:'Failed to fetch'}};let found=rows.filter(r=>!input.filters.op_id||r.op_id===input.filters.op_id);if(input.filters.gt_seq!=null)found=found.filter(r=>r.seq>input.filters.gt_seq);return {data:input.single?found[0]||null:structuredClone(found),error:null};},async push(input){if(mode.offline)return {error:{message:'Failed to fetch'}};if(input.name==='zezms_m5a3_device_context')return {data:[Object.assign(mode.sparseContext?{device_status:mode.deviceStatus}:{device_id:input.args.p_device_id,owner_id:'OWNER-1',business_id:'BUSINESS-1',branch_id:'BRANCH-1',device_status:mode.deviceStatus},mode.contextOverride||{})],error:null};assert.equal(input.name,'zezms_ops_push');const op=input.args.p_operations[0];calls.push(structuredClone(op));if(mode.reject)return {error:{message:'ZEZMS_CASH_CONFLICT: synthetic server rejection'}};if(mode.race){await new Promise(resolve=>{waiting.push({op,resolve});if(waiting.length===2){const first=waiting.find(item=>item.op.deviceId===mode.preferDevice)||waiting[0];rows.push({seq:21+rows.length,op_id:first.op.opId,device_id:first.op.deviceId,payload:structuredClone(first.op),created_at:new Date().toISOString()});const pending=waiting;waiting=[];mode.race=false;pending.forEach(x=>x.resolve());}});}let row=rows.find(r=>r.op_id===op.opId);if(!row){row={seq:21+rows.length,op_id:op.opId,device_id:op.deviceId,payload:structuredClone(op),created_at:new Date().toISOString()};rows.push(row);}if(mode.loseAck){mode.loseAck=false;return {error:{message:'Failed to fetch'}};}return {data:[{op_id:row.op_id,server_seq:row.seq}],error:null};}};
}
async function fixture(backend,device='MAIN',role='OWNER',nativeStaff=false,contextOptions={}){
 if(!server.listening)await new Promise(r=>server.listen(0,'127.0.0.1',r));if(!browser)browser=process.env.TRADEFLOW_WEBKIT==='1'?await playwright.webkit.launch({headless:true}):await playwright.chromium.launch({headless:true,executablePath:process.env.CHROME_PATH});
 const context=await browser.newContext({...contextOptions,serviceWorkers:'block'}),page=await context.newPage();page.on('pageerror',error=>console.error('BROWSER',error.message));context.setDefaultTimeout(15000);await context.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
 await page.exposeFunction('syntheticPaymentRead',x=>backend.read(x));await page.exposeFunction('syntheticPaymentPush',x=>backend.push(x));
 const url='http://127.0.0.1:'+server.address().port+'/payment-test.html';await page.goto(url);await page.waitForFunction(()=>window.ZEZMS?.receiptPayments);await page.evaluate(()=>ZEZMS.cloudSync.waitUntilReady(10000));
 await page.evaluate(({data,device})=>{
  for(const [key,value]of Object.entries(data))DB[key]=value;
  ZEZMS.cloudSync._test.configureReceiptPaymentTest(device,false);
  // An established device already has the confirmed historical KPI at its sync baseline.
  // Materialize that startup record before testing the contents of the financial outbox.
  window.ZEZMSConfirmedJulySnapshot.apply();
  ZEZMS.cloudSync._test.ensureSyncIds(DB);
  ZEZMS.db.save(DB_KEY,DB);
  ZEZMS.cloudSync._test.configureReceiptPaymentTest(device,false);
 },{data:F.fixture(),device});
 async function configure(preserve=true){await page.evaluate(({device,role,preserve,nativeStaff})=>{window.__paymentRole=role;Object.defineProperty(navigator,'onLine',{configurable:true,get:()=>true});DB.sharedDeviceAuth={version:1,enabled:true,businessId:'BUSINESS-1',users:[{id:'STAFF-'+device,name:'Synthetic '+device,role,active:true,tel:''}],audit:[]};Object.assign(session,{sharedUserId:'STAFF-'+device,cashier:'Synthetic '+device,commercialRole:role,role:'ADMIN',isCashier2:false,businessId:'BUSINESS-1'});document.getElementById('loginScreen').style.display='none';document.getElementById('appShell').style.display='flex';ZEZMS.db.save(DB_KEY,DB);const a=ZEZMS.staffAuth;if(!nativeStaff)ZEZMS.staffAuth={...a,isActive:()=>true,can:action=>['OWNER','ADMIN','MANAGER'].includes(__paymentRole)||action==='VIEW_RECEIPTS',getContext:()=>({role:__paymentRole,user:{id:'STAFF-'+device,name:'Synthetic '+device,active:true}})};ZEZMS.cloudSync._test.configureReceiptPaymentTest(device,preserve);}, {device,role,preserve,nativeStaff});}
 await configure();return {page,context,url,configure};
}
async function snapshot(page){return page.evaluate(()=>({receipt:DB.receipts[0],sale:DB.sales[0],debtor:DB.debtors[0],cash:DB.cashBalances,txns:DB.accountTxns,log:DB.cashLog,outbox:ZEZMS.cloudSync.getOutbox(),failed:ZEZMS.cloudSync.getFailedOperations(),journal:ZEZMS.syncDurability.pending()}));}
async function prepare(page){return page.evaluate(()=>ZEZMS.receiptPayments.prepare('SR-SYNTHETIC'));}
async function accept(page,p,wallet='Cash in Hand'){return page.evaluate(({p,wallet})=>ZEZMS.receiptPayments.accept(p,{wallet,confirmed:true}),{p,wallet});}
test('Deposits posts one linked wallet and depositor operation, synchronizes and reprints a voided receipt', async () => {
 const cloud = backend(), main = await fixture(cloud,'MAIN'), shop = await fixture(cloud,'SHOP');
 const state = page => page.evaluate(() => ({
  depositors:DB.depositors, txns:DB.accountTxns.filter(ZEZMS.deposits.isDeposit), cash:DB.cashLog,
  balance:DB.cashBalances['Cash in Hand'], sales:DB.sales, receipts:DB.receipts
 }));
 const fill = async (page,{id,amount}) => {
  await page.evaluate(()=>nav('deposits'));
  await page.getByRole('button',{name:'Record deposit',exact:true}).click();
  if (id) {
   await page.locator('#depositAccount').selectOption(id);
   assert.equal(await page.locator('#depositName').isVisible(),false);
  } else {
   await page.locator('#depositName').fill('Synthetic depositor');
   await page.locator('#depositContact').fill('0200000000');
  }
  await page.locator('#depositAmount').fill(amount);
  await page.locator('#depositWallet').selectOption('Cash in Hand');
  await page.locator('#depositPurpose').fill('TV reservation');
  await page.getByRole('button',{name:'Save deposit',exact:true}).click();
  await page.locator('#modalBody .deposit-receipt').waitFor({timeout:3000});
 };
 try {
  await main.page.evaluate(()=>nav('deposits'));
  assert.equal(await main.page.locator('#mainNav [data-group=sales] [data-view=deposits]').count(),1);
  const before = await state(main.page);
  await fill(main.page,{amount:'250.75'});
  const first = await state(main.page), txn = first.txns[0], accountId = txn.accountID;
  const receipt = main.page.locator('#modalBody .deposit-receipt');
  assert.match(await receipt.innerText(),/APPROVED/);
  assert.ok(await receipt.evaluate(el=>{
     const stamp=el.querySelector('.deposit-stamp').getBoundingClientRect();
     const line=el.querySelector('.deposit-signature').getBoundingClientRect();
     return stamp.bottom<=line.top && Math.abs(stamp.x+stamp.width/2-line.x-line.width/2)<1;
    }));
  assert.match(await receipt.innerText(),/250\.75/);
  assert.equal(await receipt.locator('[data-zezms-website]').getAttribute('href'),'https://zolaelectronicszone.com/');
  assert.match(await receipt.locator('[data-zezms-website-qr]').getAttribute('src'),/^data:image\/png/);
  assert.equal(first.balance,before.balance+250.75);
  assert.equal(first.depositors.find(a=>a.id===accountId).balance,250.75);
  assert.equal(first.txns.length,1);
  assert.equal(first.cash[0].meta.accountTxnId,txn.id);
  assert.equal(txn.meta.cashLogId,first.cash[0].id);
  assert.deepEqual(first.sales,before.sales);
  assert.deepEqual(first.receipts,before.receipts);
  const outbox = await main.page.evaluate(()=>ZEZMS.cloudSync.getOutbox());
  assert.equal(outbox.length,1);
  assert.deepEqual(outbox[0].patches.map(p=>p.collection||p.root).sort(),['accountTxns','cashBalances','cashLog','depositors']);
  await main.page.evaluate(()=>ZEZMS.cloudSync.pushNow(false));
  await shop.page.evaluate(()=>ZEZMS.cloudSync.pullNow(false));
  const onShop = await state(shop.page);
  assert.equal(onShop.txns[0].receiptNo,txn.receiptNo);
  assert.equal(onShop.balance,first.balance);
  await shop.page.evaluate(()=>nav('deposits'));
  await shop.page.locator('#depositSearch').fill(txn.receiptNo);
  assert.match(await shop.page.locator('#depositHistory').innerText(),/Synthetic depositor/);
  await shop.page.getByRole('button',{name:'Depositor accounts',exact:true}).click();
  assert.match(await shop.page.locator('#viewRoot').innerText(),/Synthetic depositor/);
  await fill(shop.page,{id:accountId,amount:'49.25'});
  await shop.page.getByRole('button',{name:'Settle depositor account',exact:true}).click();
  assert.match(await shop.page.locator('#modalBody').innerText(),/Settle · Synthetic depositor/);
  await shop.page.evaluate(()=>{closeModal();return ZEZMS.cloudSync.pushNow(false);});
  await main.page.evaluate(()=>ZEZMS.cloudSync.pullNow(false));
  const both = await state(main.page);
  assert.equal(both.depositors.filter(a=>a.id===accountId).length,1);
  assert.equal(both.depositors.find(a=>a.id===accountId).balance,300);
  assert.equal(both.balance,before.balance+300);
  assert.equal(both.txns.length,2);
  assert.equal(both.cash.length,2);
  assert.deepEqual(both.sales,before.sales);
  assert.deepEqual(both.receipts,before.receipts);

  await main.page.evaluate(()=>{ ZEZMS.staffAuth.confirmSensitive=async()=>true; closeModal(); nav('deposits'); });
  const cancel = main.page.locator('#depositHistory tr').filter({hasText:txn.receiptNo}).getByRole('button',{name:'Cancel',exact:true});
  await cancel.click();
  assert.match(await main.page.locator('#modalBody').innerText(),/250\.75 will be deducted/);
  await main.page.getByRole('button',{name:'Keep deposit',exact:true}).click();
  assert.deepEqual(await state(main.page),both);
  await cancel.click();
  await main.page.locator('#depositCancelReason').fill('Synthetic correction');
  await main.page.getByRole('button',{name:'Confirm cancellation',exact:true}).click();
  await main.page.waitForFunction(id=>DB.accountTxns.find(t=>t.id===id).status==='UNDONE'
    && !ZEZMS.cloudSync.getOutbox().some(op=>op.opId.startsWith('DPC-')),txn.id);
  await shop.page.evaluate(()=>ZEZMS.cloudSync.pullNow(false));
  const undone = await state(shop.page);
  assert.equal(undone.depositors.find(a=>a.id===accountId).balance,49.25);
  assert.equal(undone.balance,before.balance+49.25);
  assert.equal(undone.cash.find(c=>c.id===txn.meta.cashLogId).status,'UNDONE');
  assert.equal(undone.txns.find(t=>t.id===txn.id).status,'UNDONE');
  assert.equal(undone.txns.find(t=>t.id===txn.id).undoReason,'Synthetic correction');
  await shop.page.evaluate(id=>ZEZMS.deposits.preview(id),txn.id);
  assert.match(await shop.page.locator('#modalBody').innerText(),/VOID DEPOSIT RECEIPT/);
  assert.equal(await shop.page.locator('#modalBody .deposit-stamp').innerText(),'VOID');
  assert.deepEqual(await state(shop.page),undone);
 } finally { await main.context.close(); await shop.context.close(); }
});
async function stockForDeposit(f, device) {
 await f.page.evaluate(device => {
  const {year,month}=getLatestMonth();
  DB.products.push({id:'P-DEP',name:'Synthetic freezer',uPrice:100,useCatalogSellingPrice:true});
  DB.stockRows.push({id:'S-DEP',productName:'Synthetic freezer',productId:'P-DEP',year,month,
    qtyIn:3,qtyOut:0,rStock:3,uCost:65,uPrice:95,tSales:0,profit:0});
  ZEZMS.cloudSync._test.ensureSyncIds(DB);
  ZEZMS.db.save(DB_KEY,DB);
  ZEZMS.cloudSync._test.configureReceiptPaymentTest(device,false);
 },device);
}

async function newProductDeposit(page) {
 await page.evaluate(()=>nav('deposits'));
 await page.getByRole('button',{name:'Record deposit',exact:true}).click();
 await page.locator('#depositName').fill('Synthetic freezer buyer');
 await page.locator('#depositContact').fill('0201234567');
 await page.locator('#depositProduct').selectOption('P-DEP');
 assert.equal(await page.locator('#depositPrice').inputValue(),'100.00');
 await page.locator('#depositPrice').fill('120');
 await page.locator('#depositAmount').fill('70');
 await page.locator('#depositWallet').selectOption('Cash in Hand');
 await page.locator('#recordDepositButton').click();
 await page.locator('#modalBody .deposit-receipt').waitFor({timeout:5000});
 assert.match(await page.locator('#modalBody .deposit-receipt').innerText(),/Balance left to pay\s+₵\s*50\.00/);
 return page.evaluate(()=>DB.accountTxns.find(ZEZMS.deposits.isDeposit).receiptNo);
}

function checkoutState(page,id) {
 return page.evaluate(id=>{
  const order=ZEZMS.depositCheckout.order(id);
  return {order,stock:DB.stockRows.find(r=>r.id==='S-DEP'),saved:DB.receipts.find(r=>r.depositOrderId===id&&r.status!=='VOID'),
   saleCount:DB.sales.filter(r=>r.depositOrderId===id&&r.status!=='UNDONE').length,
   wallet:DB.cashBalances['Cash in Hand'],
   debtor:DB.debtors.find(d=>d.name==='Synthetic freezer buyer'),
   applied:DB.accountTxns.filter(t=>ZEZMS.depositCheckout.applied(t)&&t.status!=='UNDONE'),
   outbox:ZEZMS.cloudSync.getOutbox(),failed:ZEZMS.cloudSync.getFailedOperations()};
 },id);
}

test('Manager records installments and completes Sale Out with the unpaid balance in Debtors',async()=>{
 const cloud=backend(),main=await fixture(cloud,'MAIN'),shop=await fixture(cloud,'SHOP','MANAGER',true);
 try {
  await stockForDeposit(main,'MAIN');
  await stockForDeposit(shop,'SHOP');
  const id=await newProductDeposit(main.page);
  let a=await checkoutState(main.page,id);
  assert.equal(a.order.received,70);
  assert.equal(a.stock.rStock,3);
  assert.equal(a.wallet,95);
  assert.equal(a.saleCount,0);
  await main.page.evaluate(()=>ZEZMS.cloudSync.pushNow(false));
  await shop.page.evaluate(async()=>{await ZEZMS.cloudSync.pullNow(false);nav('pos');});
  await shop.page.locator('#mainNav [data-group=sales] .nav-group-toggle').click();
  const managerNav = await shop.page.evaluate(() => {
   const group = document.querySelector('#mainNav [data-group=sales]');
   const deposits = group.querySelector('[data-view=deposits]');
   return {role:ZEZMS.staffAuth.getContext().role, view:ZEZMS.staffAuth.canView('deposits'),
    write:ZEZMS.staffAuth.can('MANAGE_DEPOSITS'), open:group.classList.contains('open'),
    shown:deposits.style.display !== 'none'};
  });
  assert.deepEqual(managerNav,{role:'MANAGER',view:true,write:true,open:true,shown:true});
  await shop.page.locator('#mainNav [data-group=sales] [data-view=deposits]').click();
  assert.equal(await shop.page.locator('#uiUserRole').innerText(),'MANAGER');
  assert.ok(await shop.page.getByRole('button',{name:'Record deposit',exact:true}).isVisible());
  assert.equal(await shop.page.evaluate(()=>ZEZMS.staffAuth.can('MANAGE_STAFF') || ZEZMS.staffAuth.canView('accounts')),false);
  assert.equal(await shop.page.getByRole('button',{name:'Depositor accounts',exact:true}).count(),0);
  await shop.page.getByRole('button',{name:'Record installment',exact:true}).click();
  await shop.page.locator('#depositAmount').fill('20');
  await shop.page.locator('#depositWallet').selectOption('Cash in Hand');
  await shop.page.locator('#recordDepositButton').click();
  assert.match(await shop.page.locator('#modalBody .deposit-receipt').innerText(),/Balance left to pay\s+₵\s*30\.00/);
  await shop.page.evaluate(()=>ZEZMS.cloudSync.pushNow(false));
  await shop.page.locator('#modalBody').getByRole('button',{name:'Sale Out',exact:true}).click();
  assert.equal(await shop.page.locator('#viewTitle').innerText(),'Sale Out');
  await shop.page.locator('#depositReleaseSave').click();
  assert.match(await shop.page.locator('#depositReleaseStatus').innerText(),/Authorise handover on credit/);
  await shop.page.locator('#depositReleaseAmount').fill('10');
  await shop.page.locator('#depositReleaseWallet').selectOption('Cash in Hand');
  await shop.page.locator('#depositReleaseCredit').check();
  await shop.page.locator('#depositReleaseSave').click();
  await shop.page.locator('#receiptPrint').waitFor({timeout:4500}).catch(async error=>{throw Error(JSON.stringify(await shop.page.evaluate(()=>({view:currentView,status:$('depositReleaseStatus')?.textContent,notice:$('toast')?.textContent,modal:$('modalBody')?.innerText?.slice(0,400),failed:ZEZMS.cloudSync.getFailedOperations().map(f=>f.message)}))) + '\n' + error.message);});
  assert.match(await shop.page.locator('#receiptPrint').innerText(),/Deposit applied:\s*90\.00/);
  await shop.page.evaluate(()=>{closeModal();nav('deposits');});
  await shop.page.locator('#depositHistory tr').filter({hasText:id}).getByRole('button',{name:'Cancel',exact:true}).first().click();
  assert.match(await shop.page.locator('#toasts').innerText(),/Undo the linked Sale Out/);
  assert.equal(await shop.page.locator('#depositCancelReason').count(),0);
  await shop.page.evaluate(()=>ZEZMS.cloudSync.pushNow(false));
  await main.page.evaluate(()=>ZEZMS.cloudSync.pullNow(false));
  a=await checkoutState(main.page,id);
  assert.equal(a.saved.amountPaid,100);
  assert.equal(a.saved.balance,20);
  assert.equal(a.stock.rStock,2);
  assert.equal(a.wallet,125);
  assert.equal(a.debtor.balance,20);
  assert.equal(a.order.account.balance,0);
  assert.ok(a.order.account.depositArchivedAt);
  assert.equal(a.applied.length,1);
  assert.equal(a.applied[0].amount,-90);
  assert.equal(a.outbox.length,0);
  assert.equal(a.failed.length,0);
  await main.page.evaluate(()=>{accTab='depositors';nav('accounts');});
  assert.equal(await main.page.locator('#accountHolderFilter option').filter({hasText:'Synthetic freezer buyer'}).count(),0);
  assert.match(await main.page.locator('#viewRoot').innerText(),/Deposit applied/);
  const settlement=await main.page.evaluate(async receipt=>{
   const prepared=await ZEZMS.receiptPayments.prepare(receipt);
   return ZEZMS.receiptPayments.accept(prepared,{wallet:'Cash in Hand',confirmed:true});
  },a.saved.receiptNo);
  const afterPayment=await checkoutState(main.page,id);
  assert.equal(afterPayment.wallet,145);
  assert.equal(afterPayment.debtor.balance,0);
  assert.equal(afterPayment.saved.balance,0);
  await main.page.evaluate(payment=>ZEZMS.receiptPayments.undo(payment,'Synthetic reversal'),settlement.paymentId);
  await main.page.evaluate(receipt=>{
   window.promptPIN=(_label,_pin,complete)=>complete();
   window.confirm=()=>true;
   window.prompt=()=> 'Synthetic stock return';
   undoInventoryTransaction('SALE:'+receipt);
  },a.saved.receiptNo);
  await main.page.evaluate(()=>ZEZMS.cloudSync.pushNow(false));
  await shop.page.evaluate(async()=>{closeModal();await ZEZMS.cloudSync.pullNow(false);nav('deposits');});
  const restored=await checkoutState(shop.page,id);
  assert.equal(restored.order.account.balance,90);
  assert.equal(restored.order.balance,30);
  assert.equal(restored.applied.length,0);
  assert.equal(restored.stock.rStock,3);
  assert.equal(restored.wallet,115);
  assert.equal(restored.debtor.balance,0);
  assert.equal(restored.saleCount,0);
  await shop.page.getByRole('button',{name:'Record installment',exact:true}).click();
  await shop.page.locator('#depositAmount').fill('30');
  await shop.page.locator('#depositWallet').selectOption('Cash in Hand');
  await shop.page.locator('#recordDepositButton').click();
  assert.match(await shop.page.locator('#modalBody .deposit-receipt').innerText(),/Balance left to pay\s+₵\s*0\.00/);
  assert.equal((await checkoutState(shop.page,id)).stock.rStock,3);
  await shop.page.evaluate(()=>ZEZMS.cloudSync.pushNow(false));
  await shop.page.locator('#modalBody').getByRole('button',{name:'Sale Out',exact:true}).click();
  await shop.page.locator('#depositReleaseSave').click();
  await shop.page.locator('#receiptPrint').waitFor({timeout:4500}).catch(async error=>{throw Error(JSON.stringify(await shop.page.evaluate(()=>({view:currentView,status:$('depositReleaseStatus')?.textContent,notice:$('toast')?.textContent,modal:$('modalBody')?.innerText?.slice(0,400),failed:ZEZMS.cloudSync.getFailedOperations().map(f=>f.message)}))) + '\n' + error.message);});
  await main.page.evaluate(()=>ZEZMS.cloudSync.pullNow(false));
  const paid=await checkoutState(main.page,id);
  assert.equal(paid.stock.rStock,2);
  assert.equal(paid.wallet,145);
  assert.equal(paid.saved.balance,0);
  assert.equal(paid.saved.depositApplied,120);
  assert.equal(paid.saved.cashReceived,0);
  assert.equal(paid.saleCount,1);
 } finally {await main.context.close();await shop.context.close();}
});

test('cancelling the first installment from two devices deducts it once and leaves the remaining installment open',async()=>{
 const cloud=backend(),main=await fixture(cloud,'MAIN'),shop=await fixture(cloud,'SHOP','MANAGER',true);
 try {
  await stockForDeposit(main,'MAIN');
  await stockForDeposit(shop,'SHOP');
  const id=await newProductDeposit(main.page);
  await main.page.locator('#modalBody').getByRole('button',{name:'Record installment',exact:true}).click();
  await main.page.locator('#depositAmount').fill('20');
  await main.page.locator('#depositWallet').selectOption('Cash in Hand');
  await main.page.locator('#recordDepositButton').click();
  await main.page.evaluate(async()=>{closeModal();await ZEZMS.cloudSync.pushNow(false);nav('deposits');});
  await shop.page.evaluate(async()=>{await ZEZMS.cloudSync.pullNow(false);nav('deposits');});
  for (const f of [main,shop]) {
   await f.page.evaluate(()=>{ZEZMS.staffAuth.confirmSensitive=async()=>true;});
   await f.page.locator('#depositHistory tr').filter({hasText:id}).getByRole('button',{name:'Cancel',exact:true}).click();
   await f.page.locator('#depositCancelReason').fill('Synthetic duplicate');
  }
  cloud.mode.race=true;
  await Promise.all([main,shop].map(f=>f.page.getByRole('button',{name:'Confirm cancellation',exact:true}).click()));
  for (const f of [main,shop]) {
   await f.page.waitForFunction(id=>ZEZMS.depositCheckout.order(id).initial.status==='UNDONE'
    && !ZEZMS.cloudSync.getOutbox().some(op=>op.opId.startsWith('DOR-')),id,{timeout:5000});
   const state=await checkoutState(f.page,id);
   assert.equal(state.stock.rStock,3);
   assert.equal(state.wallet,45);
   assert.equal(state.order.received,20);
   assert.equal(state.order.balance,100);
   assert.equal(state.order.account.balance,20);
   assert.equal(state.failed.length,0);
   await f.page.waitForFunction(()=>document.querySelectorAll('#depositHistory button[data-deposit-order]').length===2);
   assert.match(await f.page.locator('#depositHistory tr').filter({hasText:id}).innerText(),/Void/);
   assert.equal(await f.page.locator('#depositHistory tr').filter({hasText:id}).getByRole('button',{name:'Cancel',exact:true}).count(),0);
   assert.equal(await f.page.getByRole('button',{name:'Sale Out',exact:true}).count(),1);
  }
  assert.equal(cloud.rows.filter(r=>r.op_id.startsWith('DOR-'+id+'-')).length,1);
  assert.equal(cloud.calls.filter(r=>r.opId.startsWith('DOR-'+id+'-')).length,2);
  await shop.page.getByRole('button',{name:'Record installment',exact:true}).click();
  assert.match(await shop.page.locator('#modalBody').innerText(),/Balance due ₵ 100\.00/);
 } finally {await main.context.close();await shop.context.close();}
});

test('Sale Out and cancellation for the same product order accept one authoritative change',async()=>{
 for (const winner of ['MAIN','SHOP']) {
  const cloud=backend(),main=await fixture(cloud,'MAIN'),shop=await fixture(cloud,'SHOP');
  try {
   await stockForDeposit(main,'MAIN');
   await stockForDeposit(shop,'SHOP');
   const id=await newProductDeposit(main.page);
   await main.page.evaluate(async()=>{closeModal();await ZEZMS.cloudSync.pushNow(false);ZEZMS.staffAuth.confirmSensitive=async()=>true;});
   await shop.page.evaluate(async id=>{await ZEZMS.cloudSync.pullNow(false);ZEZMS.depositCheckout.open(id);},id);
   await shop.page.locator('#depositReleaseAmount').fill('50');
   await shop.page.locator('#depositReleaseWallet').selectOption('Cash in Hand');
   await main.page.locator('#depositHistory').getByRole('button',{name:'Cancel',exact:true}).click();
   cloud.mode.race=true;
   cloud.mode.preferDevice=winner;
   await Promise.all([
    main.page.getByRole('button',{name:'Confirm cancellation',exact:true}).click(),
    shop.page.locator('#depositReleaseSave').click()
   ]);
   const saleWon=winner==='SHOP';
   for (const f of [main,shop]) {
    await f.page.waitForFunction(({id,saleWon})=>{
     const order=ZEZMS.depositCheckout.order(id);
     const posted=saleWon ? order.sale : order.initial.status==='UNDONE';
     return posted && !ZEZMS.cloudSync.getOutbox().some(op=>op.opId.startsWith('DOR-'));
    },{id,saleWon},{timeout:6000});
    const state=await checkoutState(f.page,id);
    assert.equal(state.wallet,saleWon ? 145 : 25);
    assert.equal(state.stock.rStock,saleWon ? 2 : 3);
    assert.equal(state.saleCount,saleWon ? 1 : 0);
    assert.equal(state.applied.length,saleWon ? 1 : 0);
    assert.equal(state.order.initial.status,saleWon ? 'ACTIVE' : 'UNDONE');
    assert.equal(state.order.account.balance,0);
    assert.equal(state.failed.length,0);
   }
   assert.equal(cloud.rows.filter(r=>r.op_id.startsWith('DOR-'+id+'-')).length,1);
   assert.equal(cloud.calls.filter(r=>r.opId.startsWith('DOR-'+id+'-')).length,2);
  } finally {await main.context.close();await shop.context.close();}
 }
});

test('concurrent handover on Main and Shop settles a product deposit once',async()=>{
 const cloud=backend(),main=await fixture(cloud,'MAIN'),shop=await fixture(cloud,'SHOP');
 try {
  await stockForDeposit(main,'MAIN');
  await stockForDeposit(shop,'SHOP');
  const id=await newProductDeposit(main.page);
  await main.page.evaluate(async()=>{closeModal();await ZEZMS.cloudSync.pushNow(false);});
  await shop.page.evaluate(()=>ZEZMS.cloudSync.pullNow(false));
  for (const f of [main,shop]) {
   await f.page.evaluate(id=>ZEZMS.depositCheckout.open(id),id);
   await f.page.locator('#depositReleaseAmount').fill('50');
   await f.page.locator('#depositReleaseWallet').selectOption('Cash in Hand');
  }
  cloud.mode.race=true;
  await Promise.all([main,shop].map(f=>f.page.locator('#depositReleaseSave').click()));
  await Promise.any([main,shop].map(f=>f.page.locator('#receiptPrint').waitFor({timeout:8000}))).catch(async error=>{throw Error(JSON.stringify(await Promise.all([main,shop].map(f=>f.page.locator('#depositReleaseStatus').allTextContents())))+'\n'+error);});
  for (const f of [main,shop]) {
   await f.page.waitForFunction(()=>!ZEZMS.cloudSync.getOutbox().some(op=>op.opId.startsWith('DOR-')),null,{timeout:6000}).catch(async()=>{throw Error(JSON.stringify(await f.page.evaluate(()=>({view:currentView,status:$('depositReleaseStatus')?.textContent,queue:ZEZMS.cloudSync.getOutbox().map(op=>[op.opId,op.lastError]),failed:ZEZMS.cloudSync.getFailedOperations()}))).slice(0,2500));});
   const state=await checkoutState(f.page,id);
   assert.equal(state.stock.rStock,2);
   assert.equal(state.wallet,145);
   assert.equal(state.saleCount,1);
   assert.equal(state.order.account.balance,0);
   assert.equal(state.applied.length,1);
   assert.equal(state.failed.length,0);
  }
  assert.equal(cloud.rows.filter(r=>r.op_id.startsWith('DOR-')).length,1);
  assert.equal(cloud.calls.filter(r=>r.opId.startsWith('DOR-')).length,2);
 } finally {await main.context.close();await shop.context.close();}
});

test('an explicit Products selling price is used by new sales and documents after native sync', async () => {
 const cloud = backend(), main = await fixture(cloud,'MAIN'), shop = await fixture(cloud,'SHOP');
 const name = 'Synthetic cooler';
 const legacy = 'Legacy cooler';
 const salePrice = (page, product) => page.evaluate(product => {
  nav('pos');
  pickProduct(product);
  return Number($('posUPrice').value);
 },product);
 const business = page => page.evaluate(() => structuredClone({
  stock:DB.stockRows, sales:DB.sales, receipts:DB.receipts, cash:DB.cashBalances, inventory:DB.inventoryTxns
 }));
 const openProduct = async (page, product) => {
  await page.evaluate(() => nav('products'));
  await page.locator('#productCatalogBody tr').filter({hasText:product}).getByRole('button',{name:'Edit',exact:true}).click();
 };
 const saveProduct = page => page.locator('#modalBody').getByRole('button',{name:'Save',exact:true}).click();
 const receive = async () => {
  await main.page.evaluate(() => ZEZMS.cloudSync.pushNow(false));
  await shop.page.evaluate(() => ZEZMS.cloudSync.pullNow(false));
 };
 try {
  for (const [page,device] of [[main.page,'MAIN'],[shop.page,'SHOP']]) {
   await page.evaluate(({device,name,legacy}) => {
    const p = getLatestMonth();
    DB.products.push({id:'COOLER',name,category:'Cooling',uPrice:4400},{id:'LEGACY-COOLER',name:legacy,category:'Cooling',uPrice:120});
    DB.stockRows = [
     {id:'COOLER-BATCH',productId:'COOLER',productName:name,year:p.year,month:p.month,qtyIn:3,qtyOut:1,rStock:2,uCost:3950,uPrice:4950,tSales:4950,profit:1000},
     {id:'LEGACY-BATCH',productId:'LEGACY-COOLER',productName:legacy,year:p.year,month:p.month,qtyIn:2,qtyOut:0,rStock:2,uCost:100,uPrice:160}
    ];
    DB.cashBalances['Bank Savings'] = 0;
    DB.cashBalances.Others = 0;
    ZEZMS.cloudSync._test.ensureSyncIds(DB);
    ZEZMS.db.save(DB_KEY,DB);
    ZEZMS.cloudSync._test.configureReceiptPaymentTest(device,false);
   },{device,name,legacy});
  }
  const mainBefore = await business(main.page), shopBefore = await business(shop.page);
  assert.equal(await salePrice(main.page,name),4950);
  await openProduct(main.page,name);
  await main.page.locator('#epPrice').fill('4300.25');
  await saveProduct(main.page);
  assert.equal(await salePrice(main.page,name),4300.25);
  assert.equal(await salePrice(shop.page,name),4950);
  await receive();
  assert.equal(await salePrice(shop.page,name),4300.25);
  assert.equal(cloud.calls.length,1);
  assert.deepEqual(cloud.calls[0].patches.map(p => [p.action,p.collection,p.key]),[['update','products','COOLER']]);
  assert.deepEqual(await business(main.page),mainBefore);
  assert.deepEqual(await business(shop.page),shopBefore);

  const documentPrices = await shop.page.evaluate(name => {
   nav('invoices');
   pickCommercialProduct('inv',encodeURIComponent(name));
   const invoice = Number($('invUPrice').value);
   ZEZMS.salesPipeline.openQuotationForm();
   $('quoteProductSearch').value = 'COOLER';
   ZEZMS.salesPipeline.addDraftProduct();
   const quotation = Number($('quoteDraftLines').querySelector('input[aria-label="Unit price"]').value);
   closeModal();
   nav('proforma-invoices');
   ZEZMS.proformaInvoiceR67W.newDraft();
   $('pfiProductId').value = 'COOLER';
   ZEZMS.proformaInvoiceR67W.productFromId();
   return {invoice, quotation, proforma:Number($('pfiBaseUnitPrice').value)};
  },name);
  assert.deepEqual(documentPrices,{invoice:4300.25,quotation:4300.25,proforma:4300.25});
  assert.equal(await shop.page.evaluate(name => ZEZMS.cashBucketPriceListR67R.priceListModel().rows.find(p => p.name === name).unitPrice,name),4300.25);

  await openProduct(main.page,legacy);
  await main.page.locator('#epCat').fill('Appliances');
  await saveProduct(main.page);
  assert.equal(await salePrice(main.page,legacy),160);
  await openProduct(main.page,legacy);
  await main.page.getByRole('checkbox',{name:'Use this price for new sales and documents'}).check();
  await saveProduct(main.page);
  await receive();
  assert.equal(await salePrice(shop.page,legacy),120);
  assert.equal(await shop.page.evaluate(() => ZEZMS.cloudSync.getState().cursor),23);
  assert.equal(await main.page.evaluate(() => ZEZMS.cloudSync.getOutbox().length),0);
  assert.deepEqual(await business(shop.page),shopBefore);
 } finally { await main.context.close(); await shop.context.close(); }
});
test('unit cost corrections replay with reordered cloud JSON and converge across concurrent stock changes', async () => {
 const cloud = backend(), read = cloud.read;
 cloud.read = async input => {
  const response = await read(input);
  if (!response.data) return response;
  const rows = Array.isArray(response.data) ? response.data : [structuredClone(response.data)];
  for (const row of rows) {
   const audit = row.payload.patches.find(p => p.collection === 'stockCorrections' && p.value?.costAdjustment);
   if (audit) {
    // PostgreSQL JSONB can return keys in a different order from the local audit.
    audit.value = JSON.parse(JSON.stringify(audit.value), (_, value) =>
     value && typeof value === 'object' && !Array.isArray(value)
      ? Object.fromEntries(Object.keys(value).sort().map(key => [key,value[key]]))
      : value);
   }
  }
  return {...response,data:input.single ? rows[0] : rows};
 };
 const a = await fixture(cloud,'MAIN'), b = await fixture(cloud,'SHOP');
 const sync = (page, method) => page.evaluate(name => ZEZMS.cloudSync[name](false),method);
 const costs = page => page.evaluate(() => ({row:DB.stockRows[0], audit:DB.stockCorrections.length, queue:ZEZMS.cloudSync.getOutbox().length}));
 const adjust = (page, next) => page.evaluate(unitCost => {
  const api = ZEZMS.stockCorrections;
  return api.commitCorrection(api.prepareCorrection({productId:'PC',stockRowId:'RC',correctionType:'Adjust Unit Cost',unitCost}));
 },next);
 try {
  for (const [device,page] of [['MAIN',a.page],['SHOP',b.page]]) {
   await page.evaluate(device => {
    const p = getLatestMonth();
    DB.products.push({id:'PC',name:'Synthetic cost item',uPrice:25});
    DB.stockRows = [{id:'RC',productId:'PC',productName:'Synthetic cost item',year:p.year,month:p.month,qtyIn:12,qtyOut:0,rStock:12,uCost:5,uPrice:25}];
    DB.stockCorrections = [];
    ZEZMS.cloudSync._test.ensureSyncIds(DB);
    ZEZMS.db.save(DB_KEY,DB);
    ZEZMS.cloudSync._test.configureReceiptPaymentTest(device,false);
   },device);
  }
  await adjust(a.page,8);
  await adjust(b.page,11);
  await sync(a.page,'pushNow');
  await sync(b.page,'pushNow');
  await sync(a.page,'pullNow');
  for (const page of [a.page,b.page]) {
   const value = await costs(page);
   assert.equal(value.row.uCost,11);
   assert.equal(value.row.rStock,12);
   assert.equal(value.audit,2);
   assert.equal(value.queue,0);
   assert.equal(await page.evaluate(() => ZEZMS.cloudSync.getState().cursor),22);
  }
  assert.equal(cloud.calls.length,2);

  await adjust(a.page,7);
  await b.page.evaluate(() => {
   DB.stockRows[0].rStock = 9;
   DB.stockRows[0].qtyOut = 3;
   saveDB();
  });
  await sync(b.page,'pushNow');
  await sync(a.page,'pullNow');
  const pending = await costs(a.page);
  assert.equal(pending.row.uCost,7);
  assert.equal(pending.row.rStock,9);
  assert.equal(pending.queue,1);
  await sync(a.page,'pushNow');
  await sync(b.page,'pullNow');
  assert.deepEqual(await costs(a.page),await costs(b.page));
  const final = await costs(a.page);
  assert.equal(final.row.uCost,7);
  assert.equal(final.row.qtyOut,3);
  assert.equal(final.row.uPrice,25);
  assert.equal(final.audit,3);

  await adjust(a.page,14);
  await adjust(b.page,9);
  await sync(b.page,'pushNow');
  await sync(a.page,'pullNow');
  assert.equal((await costs(a.page)).row.uCost,14);
  cloud.mode.reject = true;
  await sync(a.page,'pushNow');
  const rejected = await costs(a.page);
  assert.equal(rejected.row.uCost,9);
  assert.equal(rejected.row.rStock,9);
  assert.equal(rejected.audit,4);
  assert.equal(rejected.queue,0);
 } finally { await a.context.close(); await b.context.close(); }
});
test('Settle reverses a legacy creditor increase and reposts with a linked Cash in Hand receipt', async () => {
 const cloud=backend(),f=await fixture(cloud);
 try {
  await f.page.evaluate(()=>{
   DB.creditors=[{id:'C-CREDITOR',name:'Synthetic creditor',balance:4135}];
   DB.cashBalances['Cash in Hand']=16240;
   DB.accountTxns.push({id:'ATX-LEGACY-INCREASE',accountID:'C-CREDITOR',accountType:'CREDITOR',name:'Synthetic creditor',txnType:'INCREASE',amount:5000,balanceAfter:4135,status:'ACTIVE',meta:{kind:'creditors',source:'ACCOUNT_ADJUSTMENT',beforeBalance:-865,afterBalance:4135,wallet:'Cash in Hand',cashAction:'',cashAmount:0,cashLogId:''}});
   ZEZMS.cloudSync._test.ensureSyncIds(DB);ZEZMS.db.save(DB_KEY,DB);
   ZEZMS.cloudSync._test.configureReceiptPaymentTest('MAIN',false);
   window.promptPIN=(_label,_pin,complete)=>complete();
   window.confirm=()=>true;
   window.prompt=()=> 'Synthetic correction';
   window.undoAccountTransaction('ATX-LEGACY-INCREASE');
  });
  const read=()=>f.page.evaluate(()=>({balance:DB.creditors[0].balance,cash:DB.cashBalances['Cash in Hand'],txns:DB.accountTxns.filter(txn=>txn.accountID==='C-CREDITOR'),log:DB.cashLog,sale:DB.sales[0],receipt:DB.receipts[0]}));
  const reset=await read();
  assert.equal(reset.balance,-865);
  assert.equal(reset.cash,16240);
  assert.equal(reset.txns[0].status,'UNDONE');
  assert.equal(reset.log.length,0);

  await f.page.evaluate(()=>window.openSettle('creditors','C-CREDITOR'));
  await f.page.locator('#stAmt').fill('5000');
  await f.page.locator('#stDir').selectOption('INCREASE');
  await f.page.locator('#stWallet').selectOption('Cash in Hand');
  await f.page.getByRole('button',{name:'Apply',exact:true}).click();
  const posted=await read(),txn=posted.txns[1],cash=posted.log[0];
  assert.equal(posted.balance,4135);
  assert.equal(posted.cash,21240);
  assert.equal(posted.log.length,1);
  assert.equal(txn.meta.cashAction,'Add');
  assert.equal(txn.meta.cashAmount,5000);
  assert.equal(txn.meta.cashLogId,cash.id);
  assert.equal(cash.meta.accountTxnId,txn.id);
  assert.equal(cash.cashType,'Cash in Hand');
  assert.deepEqual(posted.sale,reset.sale);
  assert.deepEqual(posted.receipt,reset.receipt);

  await f.page.evaluate(id=>window.undoAccountTransaction(id),txn.id);
  const undone=await read();
  assert.equal(undone.balance,-865);
  assert.equal(undone.cash,16240);
  assert.equal(undone.txns[1].status,'UNDONE');
  assert.equal(undone.log[0].status,'UNDONE');
 } finally { await f.context.close(); }
});
test('Paid button records one actual native linked payment and updates reprint/PDF amounts without changing FIFO or sales totals',async()=>{
 const cloud=backend(),f=await fixture(cloud);try{
  await f.page.evaluate(()=>{currentView='receipts';document.getElementById('viewRoot').innerHTML=viewReceipts();ZEZMS.pdfExport.installRegisterButtons();});assert.equal(await f.page.locator('.receipt-actions button').first().textContent(),'View');assert.equal(await f.page.evaluate(()=>{const pages=ZEZMS.tablePages,row=document.querySelector('tr.sales-record-row').outerHTML;pages.setSalesQuery('PAID');const count=pages.filterSales([{id:'R-SYNTHETIC'}],()=>row,DB.receipts).length;pages.setSalesQuery('');return count;}),0);await f.page.locator('[data-receipt-paid]').click();await f.page.waitForSelector('#receiptPaymentWallet');
  await f.page.locator('#receiptPaymentWallet').selectOption('Cash in Hand');await f.page.locator('#receiptPaymentConfirmed').check();await f.page.locator('#receiptPaymentSave').click();await f.page.waitForFunction(()=>DB.receipts[0].credit===false&&ZEZMS.cloudSync.getOutbox().length===0);
  const v=await snapshot(f.page);assert.equal(v.receipt.amountPaid,950);assert.equal(v.receipt.balance,0);assert.equal(v.sale.total,950);assert.equal(v.sale.profit,150);assert.equal(v.debtor.balance,1050);assert.equal(v.cash['Cash in Hand'],975);assert.equal(v.log.length,1);assert.equal(v.txns.length,2);assert.equal(v.outbox.length,0);assert.equal(v.failed.length,0);assert.equal(cloud.rows.length,1);assert.equal(cloud.rows[0].payload.patches.length,6);assert.equal(await f.page.locator('[data-receipt-paid]').count(),0);
  const printed=await f.page.evaluate(()=>{const r=ZEZMS.receiptReferencesR67X.displaySource(DB.receipts[0]),html=ZEZMS.operationsUpdate.buildReceiptPrintDocument(r,'');const bytes=ZEZMS.pdfExport.buildReceiptPDF(r,null);return {html,pdf:Array.from(bytes)};});assert.match(printed.html,/950\.00/);assert.ok(Buffer.from(printed.pdf).includes(Buffer.from('PAID')));
  const beforeRepeat=await snapshot(f.page),pushesBeforeRepeat=cloud.calls.length;
  // Reprint decorators can leave unrelated metadata pending. Both the existing
  // Sync hold and the already-paid check must block a second financial posting.
  await assert.rejects(prepare(f.page),/outstanding|already|pending transactions/);
  const afterRepeat=await snapshot(f.page);assert.deepEqual(afterRepeat.txns,beforeRepeat.txns);assert.deepEqual(afterRepeat.log,beforeRepeat.log);assert.deepEqual(afterRepeat.cash,beforeRepeat.cash);assert.deepEqual(afterRepeat.debtor,beforeRepeat.debtor);assert.deepEqual(afterRepeat.outbox,beforeRepeat.outbox);assert.equal(cloud.calls.length,pushesBeforeRepeat);
 }finally{await f.context.close();}
});
test('two device race uses one immutable payment claim; a different wallet/actor on the losing device does not duplicate cash or debt reduction',async()=>{
 const cloud=backend({race:true}),a=await fixture(cloud,'MAIN'),b=await fixture(cloud,'SHOP');try{
  const shapes=await Promise.all([a.page.evaluate(()=>({state:ZEZMS.cloudSync.getState(),user:ZEZMS.cloudSync.getSession().user})),b.page.evaluate(()=>({state:ZEZMS.cloudSync.getState(),user:ZEZMS.cloudSync.getSession().user}))]);assert.equal(shapes[0].state.deviceAccessStatus,'');assert.equal(shapes[1].state.signedInEmail,'');assert.equal(shapes[1].user.is_anonymous,true);const [pa,pb]=await Promise.all([prepare(a.page),prepare(b.page)]);assert.equal(pa.operationId,pb.operationId);const results=await Promise.all([accept(a.page,pa),accept(b.page,pb,'MOMO')]);assert.ok(results.every(r=>!r.pending&&!r.syncError),JSON.stringify(results));
  assert.equal(cloud.rows.length,1);const canonical=cloud.rows[0].payload.patches.find(p=>p.root==='cashBalances').key;assert.ok(['Cash in Hand','MOMO'].includes(canonical));
  for(const f of [a,b]){const v=await snapshot(f.page);assert.equal(v.receipt.balance,0);assert.equal(v.debtor.balance,1050);assert.equal(v.cash['Cash in Hand'],25+(canonical==='Cash in Hand'?950:0));assert.equal(v.cash.MOMO,40+(canonical==='MOMO'?950:0));assert.equal(v.receipt.settlementWallet,canonical);assert.equal(v.log[0].cashType,canonical);assert.equal(v.log.length,1);assert.equal(v.txns.length,2);assert.equal(v.outbox.length,0);assert.equal(v.failed.length,0);assert.equal(v.journal,false);}
  assert.equal(cloud.rows.length,1);assert.equal(cloud.calls.length,2);
 }finally{await a.context.close();await b.context.close();}
});
test('lost acknowledgement reads back the original payment and repeated/reopened delivery never adds a second payment',async()=>{
 const cloud=backend({loseAck:true}),f=await fixture(cloud);try{await accept(f.page,await prepare(f.page));assert.equal(cloud.rows.length,1);assert.equal(cloud.calls.length,1);await f.page.reload();await f.page.waitForFunction(()=>window.ZEZMS?.receiptPayments);await f.page.evaluate(()=>ZEZMS.cloudSync.waitUntilReady(10000));await f.configure();await f.page.evaluate(()=>ZEZMS.cloudSync.pullNow(false));const v=await snapshot(f.page);assert.equal(v.debtor.balance,1050);assert.equal(v.cash['Cash in Hand'],975);assert.equal(v.log.length,1);assert.equal(v.outbox.length,0);}finally{await f.context.close();}
});
test('failure after saving the payment retains its durable journal and reopens with the exact original queued payment',async()=>{
 const cloud=backend(),f=await fixture(cloud);try{const p=await prepare(f.page);await f.page.evaluate(()=>{const set=Storage.prototype.setItem;window.__paymentFault=true;Storage.prototype.setItem=function(k,v){if(k==='zezms_cloud_sync_m4_queue'&&__paymentFault){__paymentFault=false;throw Error('synthetic payment outbox failure');}return set.call(this,k,v);};});await assert.rejects(accept(f.page,p),/saved locally.*Do not enter/);const saved=await snapshot(f.page);assert.equal(saved.receipt.balance,0);assert.equal(saved.debtor.balance,1050);assert.equal(saved.cash['Cash in Hand'],975);assert.equal(saved.journal,true);await f.page.reload();await f.page.waitForFunction(()=>window.ZEZMS?.receiptPayments);await f.page.evaluate(()=>ZEZMS.cloudSync.waitUntilReady(10000));await f.configure();const reopened=await snapshot(f.page);assert.equal(reopened.journal,false);assert.equal(reopened.outbox.length,1);assert.equal(reopened.outbox[0].opId,p.operationId);await f.page.evaluate(()=>ZEZMS.cloudSync.pushNow(false));const v=await snapshot(f.page);assert.equal(v.log.length,1);assert.equal(v.cash['Cash in Hand'],975);assert.equal(v.outbox.length,0);assert.equal(cloud.rows.length,1);}finally{await f.context.close();}
});
test('linked payment undo reopens credit and restores debtor/cash together; role and independent-edit guards protect the chain',async()=>{
 const cloud=backend(),f=await fixture(cloud);try{const result=await accept(f.page,await prepare(f.page));await f.page.evaluate(id=>ZEZMS.receiptPayments.undo(id,'Synthetic incorrect payment'),result.paymentId);const v=await snapshot(f.page);assert.equal(v.receipt.balance,950);assert.equal(v.receipt.credit,true);assert.equal(v.debtor.balance,2000);assert.equal(v.cash['Cash in Hand'],25);assert.equal(v.log[0].status,'UNDONE');assert.equal(v.txns[1].status,'UNDONE');assert.equal(cloud.rows.length,2);const newPayment=await prepare(f.page);assert.notEqual(newPayment.operationId,cloud.rows[0].op_id);await accept(f.page,newPayment);const guards=await f.page.evaluate(()=>{let receipt='',cash='';try{ZEZMS.tvTradeIns.blockPartial('SR-SYNTHETIC');}catch(e){receipt=e.message;}try{ZEZMS.tvTradeIns.blockCash(DB.cashLog.at(-1).id);}catch(e){cash=e.message;}return {receipt,cash};});assert.match(guards.receipt,/Accounts/);assert.match(guards.cash,/Accounts/);await f.page.evaluate(()=>{__paymentRole='CASHIER';});await assert.rejects(prepare(f.page),/permission/);}finally{await f.context.close();}
});
test('a definite server rejection rolls back the linked reversal atomically and records the original failure',async()=>{
 const cloud=backend(),f=await fixture(cloud);try{const paid=await accept(f.page,await prepare(f.page));cloud.mode.reject=true;await assert.rejects(f.page.evaluate(id=>ZEZMS.receiptPayments.undo(id,'Synthetic rejection'),paid.paymentId),/Cloud did not accept/);const v=await snapshot(f.page);assert.equal(v.receipt.balance,0);assert.equal(v.debtor.balance,1050);assert.equal(v.cash['Cash in Hand'],975);assert.equal(v.txns[1].status,'ACTIVE');assert.equal(v.log[0].status,'ACTIVE');assert.equal(v.outbox.length,0);assert.equal(v.failed.length,1);assert.equal(v.journal,false);assert.equal(cloud.rows.length,1);}finally{await f.context.close();}
});
test('simultaneous reversals on two devices restore the debtor and wallet exactly once',async()=>{
 const cloud=backend(),a=await fixture(cloud,'MAIN'),b=await fixture(cloud,'SHOP');try{const paid=await accept(a.page,await prepare(a.page));await b.page.evaluate(()=>ZEZMS.cloudSync.pullNow(false));cloud.mode.race=true;await Promise.all([a.page.evaluate(id=>ZEZMS.receiptPayments.undo(id,'Synthetic Main reversal'),paid.paymentId),b.page.evaluate(id=>ZEZMS.receiptPayments.undo(id,'Synthetic Shop reversal'),paid.paymentId)]);assert.equal(cloud.rows.length,2);for(const f of [a,b]){const v=await snapshot(f.page);assert.equal(v.receipt.balance,950);assert.equal(v.debtor.balance,2000);assert.equal(v.cash['Cash in Hand'],25);assert.equal(v.txns[1].status,'UNDONE');assert.equal(v.log[0].status,'UNDONE');assert.equal(v.log.length,1);assert.equal(v.txns.length,2);assert.equal(v.outbox.length,0);assert.equal(v.failed.length,0);assert.equal(v.journal,false);}}finally{await a.context.close();await b.context.close();}
});
test('confirmation panel is clear on laptop and phone and rejects an unconfirmed or stale payment without writes',async()=>{
 const cloud=backend(),f=await fixture(cloud);try{await f.page.evaluate(()=>ZEZMS.receiptPayments.open('SR-SYNTHETIC'));await f.page.waitForSelector('#receiptPaymentWallet');await f.page.locator('#receiptPaymentWallet').selectOption('MOMO');await f.page.locator('#receiptPaymentSave').click();await f.page.waitForFunction(()=>document.getElementById('receiptPaymentStatus').textContent.includes('confirm'));assert.equal(cloud.rows.length,0);assert.equal((await snapshot(f.page)).log.length,0);for(const width of [1280,390]){await f.page.setViewportSize({width,height:900});assert.equal(await f.page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);const image=await f.page.screenshot({fullPage:false,type:'jpeg',quality:35});console.log('RECEIPT_PAYMENT_PREVIEW_'+width+'='+image.toString('base64'));}const p=await prepare(f.page);await f.page.evaluate(()=>{DB.debtors[0].balance=1900;});await assert.rejects(accept(f.page,p),/changed/);assert.equal(cloud.rows.length,0);}finally{await f.context.close();}
});

test('Main Owner without a cached ACTIVE label and email-less paired Shop/Camon devices all open the real Paid panel',async()=>{
 for(const device of ['MAIN','SHOP','CAMON50']){const cloud=backend(),f=await fixture(cloud,device);try{await f.page.evaluate(()=>ZEZMS.receiptPayments.open('SR-SYNTHETIC'));await f.page.waitForSelector('#receiptPaymentWallet');assert.equal((await snapshot(f.page)).log.length,0);await f.page.locator('#receiptPaymentWallet').selectOption('MOMO');await f.page.locator('#receiptPaymentConfirmed').check();await f.page.locator('#receiptPaymentSave').click();await f.page.waitForFunction(()=>DB.receipts[0].credit===false&&ZEZMS.cloudSync.getOutbox().length===0);const v=await snapshot(f.page);assert.equal(v.debtor.balance,1050);assert.equal(v.cash.MOMO,990);assert.equal(v.log.length,1);assert.equal(cloud.rows.length,1);await f.page.evaluate(id=>ZEZMS.receiptPayments.undo(id,'Synthetic device-mode verification'),v.receipt.settlementId);const reversed=await snapshot(f.page);assert.equal(reversed.receipt.balance,950);assert.equal(reversed.debtor.balance,2000);assert.equal(reversed.cash.MOMO,40);assert.equal(reversed.outbox.length,0);}finally{await f.context.close();}}
});
test('the corrected identity check still rejects signed-out, wrong-owner, anonymous-Owner, inactive and revoked device contexts without financial writes',async()=>{
 const cloud=backend(),f=await fixture(cloud);try{
  const bad=[{session:null},{session:{user:{id:'WRONG'}}},{session:{user:{id:'OWNER-1',is_anonymous:true}}},{state:{initialized:false}},{state:{deviceAccessMode:'UNKNOWN'}},{state:{deviceAccessMode:'PAIRED',deviceAccessStatus:''}}];
  for(const key of ['deviceAccessStatus','deviceLifecycleState','lifecycleState','lifecycle_state'])for(const value of ['REVOKED','RETIRED','DISABLED','REPLACED','BOOTSTRAPPING','VERIFYING','ENROLLING','UNKNOWN'])bad.push({state:{[key]:value}});
  for(const override of bad){await f.page.evaluate(override=>ZEZMS.cloudSync._test.configureReceiptPaymentTest('MAIN',true,override),override);await assert.rejects(prepare(f.page),/Cloud|active|initialization|identity/);const v=await snapshot(f.page);assert.equal(v.receipt.balance,950);assert.equal(v.debtor.balance,2000);assert.equal(v.log.length,0);assert.equal(v.outbox.length,0);}
  await f.page.evaluate(()=>ZEZMS.cloudSync._test.configureReceiptPaymentTest('SHOP',true));await assert.doesNotReject(prepare(f.page));cloud.mode.deviceStatus='REVOKED';await f.page.evaluate(()=>ZEZMS.receiptPayments.open('SR-SYNTHETIC'));await f.page.waitForFunction(()=>document.getElementById('receiptPaymentStatus').textContent.includes('REVOKED'));assert.equal(await f.page.locator('#receiptPaymentWallet').count(),0);assert.equal(cloud.rows.length,0);assert.equal(cloud.calls.length,0);assert.equal((await snapshot(f.page)).log.length,0);
 }finally{await f.context.close();}
});

test('native paired context may omit repeated scope fields, while changed scope or a different returned device is blocked',async()=>{
 const cloud=backend();cloud.mode.sparseContext=true;const f=await fixture(cloud,'SHOP');try{await f.page.evaluate(()=>ZEZMS.receiptPayments.open('SR-SYNTHETIC'));await f.page.waitForSelector('#receiptPaymentWallet');await accept(f.page,await prepare(f.page));assert.equal((await snapshot(f.page)).debtor.balance,1050);assert.equal(cloud.rows.length,1);}finally{await f.context.close();}
 for(const contextOverride of [{owner_id:'OTHER'},{business_id:'OTHER'},{branch_id:'OTHER'},{device_id:'OTHER'}]){const cloud=backend();cloud.mode.contextOverride=contextOverride;const f=await fixture(cloud,'SHOP');try{await f.page.evaluate(()=>ZEZMS.receiptPayments.open('SR-SYNTHETIC'));await f.page.waitForFunction(()=>document.getElementById('receiptPaymentStatus').textContent.includes('identity changed'));const v=await snapshot(f.page);assert.equal(v.receipt.balance,950);assert.equal(v.debtor.balance,2000);assert.equal(v.log.length,0);assert.equal(v.outbox.length,0);assert.equal(cloud.rows.length,0);}finally{await f.context.close();}}
});

async function seedSale(page,device,direct) {
  await page.evaluate(({device,direct})=>{
    const {year,month}=getLatestMonth();
    DB.products.push({id:'KETTLE',name:'Silver kettle',category:'Kitchen',uPrice:220});
    DB.stockRows=[{id:'KETTLE-BATCH',productId:'KETTLE',productName:'Silver kettle',
      qtyIn:5,qtyOut:0,rStock:5,uCost:150,uPrice:220,tSales:0,profit:0,year,month}];
    DB.cashBalances['Bank Savings']=0;
    DB.cashBalances.Others=0;
    ZEZMS.cloudSync._test.ensureSyncIds(DB);
    ZEZMS.db.save(DB_KEY,DB);
    ZEZMS.cloudSync._test.configureReceiptPaymentTest(device,false);
    window.receiptJobs=[];
    window.committedSales=[];
    window.addEventListener('zezms-sale-committed',e=>committedSales.push(e.detail.transactionId));
    // The transport boundary is synthetic. Retain all the real checkout wrappers.
    if (direct) localStorage.setItem(ZEZPrint.storageKey,JSON.stringify({
      bridgeUrl:'http://127.0.0.1:43127',token:'synthetic-test-token',mode:'local-bridge'
    }));
    ZEZMS.operationsUpdate.printReceiptDocument=(r,opts)=>{
      receiptJobs.push({id:r.receiptNo,reprint:opts.isReprint});
    };
    window.open=()=>{receiptJobs.push('popup');return null;};
    nav('pos');
  },{device,direct});
  assert.equal(await page.evaluate(()=>ZEZPrint.isDirectReady()),direct);
}

async function enterKettle(page,paid) {
  await page.evaluate(()=>{
    pickProduct('Silver kettle');
    $('posQty').value='2';
    $('posDisc').value='40';
    addItemToList();
  });
  assert.equal(await page.evaluate(()=>cart.length),1);
  await page.locator('#posCust').fill('Kettle customer');
  await page.locator('#posTel').fill('0240000001');
  await page.locator('#posAmountPaid').fill(String(paid));
  await page.locator('#posCashBucket').selectOption('Cash in Hand');
}

async function saleEvidence(page) {
  return page.evaluate(()=>({
    receipts:DB.receipts.filter(r=>r.customerName==='Kettle customer'),
    sales:DB.sales.filter(s=>s.customer==='Kettle customer'),
    stock:DB.stockRows[0].rStock, profit:DB.stockRows[0].profit,
    wallet:DB.cashBalances['Cash in Hand'], cash:DB.cashLog.length,
    debt:DB.debtors.find(d=>d.name==='Kettle customer')?.balance || 0,
    failed:ZEZMS.cloudSync.getFailedOperations(),pending:ZEZMS.cloudSync.getOutbox().length,
    jobs:receiptJobs, events:committedSales, cartSize:cart.length,
    preview:!!document.getElementById('receiptPrint')
  }));
}

test('Save Receipt records one discounted credit sale, bypasses Direct Print, syncs to Camon and supports later Reprint',async()=>{
  const cloud=backend(), main=await fixture(cloud), camon=await fixture(cloud,'CAMON');
  const {page}=main;
  try {
    await seedSale(page,'MAIN',true);
    await seedSale(camon.page,'CAMON',false);
    await enterKettle(page,250);
    await page.getByRole('button',{name:'Save Receipt',exact:true}).click();
    const saved=await saleEvidence(page);
    assert.equal(saved.receipts.length,1);
    assert.equal(saved.sales.length,1);
    const receipt=saved.receipts[0];
    assert.equal(receipt.receiptNo,saved.sales[0].receiptNo);
    assert.match(receipt.receiptRef,/^R-/);
    assert.equal(receipt.lines[0].disc,40);
    assert.equal(receipt.grossTotal,400);
    assert.equal(receipt.amountPaid,250);
    assert.equal(receipt.balance,150);
    assert.equal(saved.debt,150);
    assert.equal(saved.wallet,275);
    assert.equal(saved.cash,1);
    assert.equal(saved.stock,3);
    assert.equal(saved.profit,100);
    assert.equal(saved.cartSize,0);
    assert.equal(await page.locator('#posCust').inputValue(),'');
    assert.deepEqual(saved.events,[receipt.receiptNo]);
    assert.equal(saved.preview,false);
    assert.deepEqual(saved.jobs,[]);
    assert.ok((await page.locator('#toasts').textContent()).includes(receipt.receiptRef));
    await page.getByRole('button',{name:'Save Receipt',exact:true}).click();
    await page.evaluate(()=>ZEZMS.cloudSync.pushNow(false));
    await camon.page.evaluate(()=>ZEZMS.cloudSync.pullNow(false));
    const after=await saleEvidence(page), paired=await saleEvidence(camon.page);
    for(const s of [after,paired]){
      assert.equal(s.receipts.length,1);
      assert.equal(s.sales.length,1);
      assert.equal(s.receipts[0].receiptRef,receipt.receiptRef);
      assert.equal(s.sales[0].total,400);
      assert.equal(s.stock,3);
      assert.equal(s.wallet,275);
      assert.equal(s.cash,1);
      assert.equal(s.debt,150);
      assert.equal(s.pending,0);
      assert.deepEqual(s.failed,[]);
      assert.deepEqual(s.jobs,[]);
    }
    await page.evaluate(()=>nav('receipts'));
    const row=page.locator('tr.sales-record-row').filter({hasText:receipt.receiptRef});
    assert.equal(await row.getByText('Edit for print').count(),0);
    await row.locator('button[onclick^="printStoredReceipt("]').click();
    const reprinted=await saleEvidence(page);
    assert.equal(reprinted.jobs.length,1);
    assert.ok(reprinted.jobs[0].reprint);
    assert.equal(reprinted.sales.length,1);
    assert.equal(reprinted.stock,3);
    assert.equal(reprinted.wallet,275);
  }finally{await main.context.close();await camon.context.close();}
});

test('Save Receipt on a phone enforces the required customer fields and saves a cash sale without a printer',async()=>{
  const {page,context}=await fixture(backend(),'CAMON','MANAGER');
  try {
    await page.setViewportSize({width:360,height:780});
    await seedSale(page,'CAMON',false);
    const actions=page.locator('#saleReceiptActions');
    assert.equal(await actions.locator('button').count(),3);
    assert.ok(await actions.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    await enterKettle(page,500);
    const save=page.getByRole('button',{name:'Save Receipt',exact:true});
    await page.locator('#posCust').fill('');
    await page.locator('#posTel').fill('');
    await save.click();
    assert.equal(await page.evaluate(()=>document.activeElement.id),'posCust');
    await page.locator('#posCust').fill('Kettle customer');
    await save.click();
    assert.equal(await page.evaluate(()=>document.activeElement.id),'posTel');
    const pending=await saleEvidence(page);
    assert.equal(pending.stock,5);
    assert.equal(pending.cartSize,1);
    assert.equal(pending.cash,0);
    assert.equal(pending.receipts.length,0);
    await page.locator('#posTel').fill('0240000001');
    await save.click();
    const state=await saleEvidence(page);
    assert.deepEqual(state.jobs,[]);
    assert.equal(state.preview,false);
    assert.equal(state.receipts.length,1);
    assert.equal(state.sales.length,1);
    assert.equal(state.wallet,425);
    assert.equal(state.debt,0);
    assert.equal(state.cash,1);
    assert.equal(state.stock,3);
    assert.equal(state.cartSize,0);
  } finally {await context.close();}
});

test('Print Receipt following Save Receipt still opens a normal receipt and sends only the second sale to Direct Print',async()=>{
  const {page,context}=await fixture(backend());
  try {
    await seedSale(page,'MAIN',true);
    await enterKettle(page,400);
    await page.getByRole('button',{name:'Save Receipt',exact:true}).click();
    await enterKettle(page,400);
    await page.locator('#saleReceiptActions button[onclick="printReceiptSale()"]').click();
    await page.waitForFunction(()=>receiptJobs.length>0);
    const state=await saleEvidence(page);
    assert.equal(state.receipts.length,2);
    assert.deepEqual(state.jobs,[{id:state.receipts[1].receiptNo,reprint:false}]);
    assert.equal(state.preview,true);
    assert.match(await page.locator('#receiptPrint').textContent(),/SALES RECEIPT/);
    assert.equal(state.stock,1);
    assert.equal(state.wallet,825);
  } finally {await context.close();}
});


for (const [role,width] of [['OWNER',414],['MANAGER',360]]) {
 test('Sale Out price adjustment opens with one tap and locks again for '+role,async()=>{
   const {page,context}=await fixture(backend(),'PHONE',role,true,{
     viewport:{width,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2
   });
   try{
     await seedSale(page,'PHONE',false);
     await page.evaluate(()=>pickProduct('Silver kettle'));
     const unlock=page.locator('#posPriceUnlock'), input=page.locator('#posPriceAdj');
     const dialog=page.locator('#modalBody'), pin=dialog.locator('#pinInput');
     const confirm=dialog.getByRole('button',{name:'Confirm',exact:true});
     const locked=async()=>{
       await unlock.waitFor({state:'visible'});
       assert.ok(await unlock.isVisible());
       assert.ok(await input.evaluate(el=>el.readOnly));
       assert.ok(await input.isHidden());
       assert.ok(await pin.isHidden());
     };
     await locked();
     const box=await unlock.boundingBox();
     assert.ok(box.width>=44 && box.height>=44 && box.x>=0 && box.x+box.width<=width+1);
     const initial=await snapshot(page);
     await unlock.tap();
     await pin.waitFor({state:'visible'});
     assert.equal(await pin.count(),1);
     assert.equal(await dialog.locator('h3').innerText(),'Price Adjustment Entry Guard');
     await dialog.getByRole('button',{name:'Cancel',exact:true}).tap();
     await locked();
     await unlock.tap();
     await pin.waitFor({state:'visible'});
     await pin.fill('not-a-pin');
     await confirm.tap();
     await page.getByText('Incorrect PIN!',{exact:true}).waitFor({state:'visible'});
     assert.equal(await pin.count(),1);
     assert.ok(await input.evaluate(el=>el.readOnly));
     await pin.fill(await page.evaluate(()=>TRANSACTION_ENTRY_GUARD_PIN));
     await confirm.tap();
     await input.waitFor({state:'visible'});
     assert.ok(await input.isEditable());
     assert.ok(await unlock.isHidden());
     assert.ok(await pin.isHidden());
     await input.tap();
     assert.equal(await pin.count(),0);
     await input.fill('5.25');
     // Status-only background updates must not discard the open entry.
     const preserved=await page.evaluate(async()=>{
       const field=$('posPriceAdj');
       await ZEZMS.convergence.refresh();
       return {same:field===$('posPriceAdj'),product:$('posProduct').value,adj:field.value};
     });
     assert.deepEqual(preserved,{same:true,product:'Silver kettle',adj:'5.25'});
     const add=page.locator('button[onclick="addItemToList()"]');
     await add.scrollIntoViewIfNeeded();
     await add.tap();
     await page.waitForFunction(()=>cart.length===1,null,{timeout:4000}).catch(async error=>{
       console.error('Synthetic cart state',await page.evaluate(()=>({
         count:cart.length, selected:!!$('posProduct')?.value, adjustment:$('posPriceAdj')?.value,
         notices:$('toasts')?.innerText,focus:document.activeElement.id
       })));
       throw error;
     });
     await locked();
     assert.equal(await input.inputValue(),'0');
     assert.deepEqual(await page.evaluate(()=>cart.map(({basePrice,adj,uPrice,lineTotal})=>
       ({basePrice,adj,uPrice,lineTotal}))),[{basePrice:220,adj:5.25,uPrice:225.25,lineTotal:225.25}]);
     assert.deepEqual(await snapshot(page),initial);
   }finally{await context.close();}
 });
}
test('Sale Out price adjustment keeps desktop double-click and keyboard access in phone layout',async()=>{
 const {page,context}=await fixture(backend());
 try {
   await seedSale(page,'MAIN',false);
   const input=page.locator('#posPriceAdj'),unlock=page.locator('#posPriceUnlock');
   assert.ok(await input.isVisible());assert.ok(await unlock.isHidden());
   await input.click();
   assert.ok(await page.locator('#pinInput').isHidden());
   await input.dblclick();
   assert.equal(await page.locator('#pinInput').count(),1);
   await page.locator('#modalBody').getByText('Cancel',{exact:true}).click();
   await page.setViewportSize({width:390,height:844});
   await unlock.waitFor({state:'visible'});
   await unlock.focus();await page.keyboard.press('Enter');
   assert.equal(await page.locator('#pinInput').count(),1);
   assert.ok(await input.evaluate(el=>el.readOnly));
 }finally{await context.close();}
});

async function useLiveFixture(page,device='CAMON') {
  await page.evaluate(device => {
    ZEZMS.cloudSync._test.configureReceiptPaymentTest(device,true,{syntheticLive:true,state:{
      liveSyncDesired:true, liveSyncEnabled:true, status:'live',
      lastPullAt:new Date().toISOString(), supabaseUrl:'https://synthetic.supabase.co'
    }});
  },device);
}
async function localCash(page, count, offline=false) {
  return page.evaluate(({count,offline}) => {
    if (offline) Object.defineProperty(navigator,'onLine',{configurable:true,get:()=>false});
    for(let i=1;i<=count;i++){
      const key='Cash in Hand', before=DB.cashBalances[key];
      DB.cashLog.push({id:'retry-'+(DB.cashLog.length+1),amount:5,action:'Add',cashType:key,before,after:before+5,at:'2026-12-25T12:00:00Z'});
      DB.cashBalances[key]+=5;
      saveDB();
    }
    return ZEZMS.cloudSync.getOutbox().map(op=>op.opId);
  },{count,offline});
}
async function waitForDrain(page) {
  await page.waitForFunction(()=>{const c=ZEZMS.cloudSync;return !c.getOutbox().length &&
    c.getState().cursor>=21 && !c.getFailedOperations().length;},null,{timeout:19000});
}
test('Automatic upload records the real database load time, saves a Camon sale and delivers it once to Main',async()=>{
  const cloud=backend(), camon=await fixture(cloud,'CAMON'), main=await fixture(cloud);
  try {
    const page=camon.page;
    for (const device of [page,main.page]) {
      await device.waitForFunction(()=>Number.isFinite(ZEZMS.startupPerformance?.getSnapshot().marks['local-database-loaded']));
      assert.ok(await device.evaluate(()=>/Local database ready<\/span><b>\d+ ms/.test(ZEZMS.cloudSync.syncCardHtml())));
    }
    await seedSale(page,'CAMON',false);
    await seedSale(main.page,'MAIN',false);
    await useLiveFixture(main.page,'MAIN');
    await useLiveFixture(page);
    await enterKettle(page,500);
    await page.getByRole('button',{name:'Save Receipt',exact:true}).click();
    await waitForDrain(page);
    // One checkout can also publish related records. Verify each business
    // effect once and require a unique operation ID for every normal POST.
    const inserts=cloud.rows.flatMap(r=>r.payload.patches.filter(p=>p.action==='insert'));
    for (const kind of ['sales','receipts','cashLog']) assert.equal(inserts.filter(p=>p.collection===kind).length,1,kind);
    assert.equal(new Set(cloud.calls.map(op=>op.opId)).size,cloud.calls.length);
    console.log('Synthetic sale operation types',cloud.rows.map(row=>row.payload.kind));
    const seq=cloud.rows.at(-1).seq;
    await main.page.evaluate(seq=>{
      syntheticInsert({new:{seq}});
      syntheticInsert({new:{seq}});
    },seq);
    await main.page.waitForFunction(seq=>ZEZMS.cloudSync.getState().cursor===seq,seq);
    for (const p of [page,main.page]) {
      const s=await saleEvidence(p);
      assert.equal(s.cash,1);assert.equal(s.receipts.length,1);
      assert.equal(s.wallet,425);assert.equal(s.sales.length,1);assert.equal(s.stock,3);
      assert.equal(s.pending,0);assert.equal(s.failed.length,0);
    }
  } finally {await camon.context.close();await main.context.close();}
});

test('Automatic upload recovers two durable transactions after a missed online event without a manual click',async()=>{
  const cloud=backend(),{page,context}=await fixture(cloud,'CAMON');
  try {
    await useLiveFixture(page);
    const ids=await localCash(page,2,true);
    assert.equal(ids.length,2);
    await page.waitForTimeout(1250);
    assert.equal(cloud.calls.length,0);
    await page.evaluate(async()=>{
      Object.defineProperty(navigator,'onLine',{configurable:true,get:()=>true});
      await ZEZMS.cloudSync.pullNow(true); // a successful receive can mark a non-empty queue live
    });
    assert.match(await page.evaluate(()=>ZEZMS.cloudSync.getState().connectionLabel),/2 queued/);
    await waitForDrain(page);
    assert.deepEqual(cloud.calls.map(op=>op.opId),ids);
    assert.equal((await snapshot(page)).cash['Cash in Hand'],35);
  } finally {await context.close();}
});

test('Automatic upload retries a temporary outage after the first reconnect fails, preserving operation identity',async()=>{
  const cloud=backend({offline:true}),{page,context}=await fixture(cloud,'CAMON');
  try {
    await useLiveFixture(page);
    const ids=await localCash(page,1);
    await page.waitForFunction(()=>ZEZMS.cloudSync.getFailedOperations().length===1);
    await page.waitForTimeout(2350);
    cloud.mode.offline=false;
    await waitForDrain(page);
    assert.deepEqual(cloud.rows.map(r=>r.op_id),ids);
    assert.equal((await snapshot(page)).cash['Cash in Hand'],30);
  } finally {await context.close();}
});

test('Automatic upload respects manual pause and later configuration or account changes',async()=>{
  const cloud=backend(),{page,context}=await fixture(cloud,'CAMON');
  try {
    await useLiveFixture(page);
    await localCash(page,1);
    await page.evaluate(()=>m4StopLiveSync());
    await page.waitForTimeout(1250);
    assert.equal(cloud.calls.length,0);
    assert.equal((await snapshot(page)).outbox.length,1);
    await useLiveFixture(page);
    await localCash(page,2);
    await page.evaluate(()=>ZEZMS.cloudSync._test.configureReceiptPaymentTest('CAMON',true,{
      syntheticLive:true,state:{syncOwnerId:'OTHER',liveSyncEnabled:true,liveSyncDesired:true,
      supabaseUrl:'https://other.supabase.co',configurationVerificationRequired:true}}));
    await page.waitForTimeout(5300);
    assert.equal(cloud.calls.length,0);
    assert.ok((await snapshot(page)).outbox.length);
  } finally {await context.close();}
});

test('Financial statement selects an independent month, keeps current balances and downloads a read-only A4 PDF',async()=>{
  const cloud=backend(), {page,context}=await fixture(cloud,'MAIN','OWNER',true,{viewport:{width:360,height:780},isMobile:true,hasTouch:true});
  try {
    await page.evaluate(()=>{
      Object.assign(DB,{selectedMonth:12,selectedYear:2026,
        stockRows:[{id:'test-row',year:2026,month:12,tSales:230,profit:70,uCost:25,rStock:8}],
        kpiHistory:[...DB.kpiHistory,{year:2026,month:11,totalSales:1300,gross:400,net:300,expenses:100,cashBuckets:55555,confirmedClosing:true}],
        expenses:[{date:'2026-12-25',amount:20}],cashBalances:{'Cash in Hand':50,'Test wallet':200},
        debtors:[{id:'D',balance:90}],creditors:[{id:'C',balance:60}],depositors:[{id:'P',balance:20}]});
      // Keep the established closing history. Seed custom wallets and IDs
      // before the baseline so unrelated startup jobs have no changes to save.
      window.ZEZMSConfirmedJulySnapshot.apply();
      ZEZMS.cashWallets.ensureRegistry();
      ZEZMS.cloudSync._test.ensureSyncIds(DB);
      ZEZMS.db.save(DB_KEY,DB);
      ZEZMS.cloudSync._test.configureReceiptPaymentTest('MAIN',false);
      nav('financial-statement');
    });
    const ui=page.locator('#financialStatement');
    await ui.waitFor({timeout:4000});
    assert.ok(await page.locator('#mainNav [data-group="management"] [data-view="financial-statement"]').count());
    assert.equal(await page.locator('#fsMonth').inputValue(),'2026-12');
    assert.match(await ui.innerText(),/₵ 50\.00/);
    assert.ok(await ui.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    const evidence=()=>page.evaluate(()=>JSON.stringify([DB,localStorage.getItem(DB_KEY),ZEZMS.cloudSync.getOutbox(),ZEZMS.cloudSync.getState().cursor]));
    const before=await evidence();
    assert.deepEqual((await snapshot(page)).outbox,[]);
    await page.locator('#fsMonth').selectOption('2026-11');
    const text=await ui.innerText();
    for(const item of ['1,300.00','900.00','400.00','100.00','300.00','250.00','200.00','90.00','60.00','20.00','460.00'])assert.ok(text.includes(item),item);
    assert.ok(!text.includes('55,555'));
    const pending=page.waitForEvent('download');
    await page.locator('#fsDownload').click();
    const file=await pending;
    assert.equal(file.suggestedFilename(),'TradeFlow_Financial_Statement_2026-11.pdf');
    const pdf=fs.readFileSync(await file.path());
    assert.ok(pdf.toString('latin1',0,5)==='%PDF-');
    const plain=require('node:child_process').execFileSync('pdftotext',['-layout','-','-'],{input:pdf}).toString();
    assert.match(plain,/November 2026/);
    assert.match(plain,/Net profit\s+₵\s*300\.00/);
    assert.match(plain,/Net working capital\s+₵\s*460\.00/);
    assert.match(plain,/Local copy only/);
    assert.equal(plain.split('\f').filter(s=>s.trim()).length,1);
    assert.equal(await evidence(),before);
    assert.equal(cloud.calls.length,0);
    await page.evaluate(()=>{DB.stockRows[0].profit=null;ZEZMS.db.save(DB_KEY,DB);});
    await page.locator('#fsMonth').selectOption('2026-12');
    assert.match(await ui.innerText(),/Unavailable/);
  } finally {await context.close();}
});

test('Financial statement refuses a Manager even with a direct route',async()=>{
  const {page,context}=await fixture(backend(),'CAMON','MANAGER',true);
  try {
    assert.equal(await page.evaluate(()=>{
      nav('financial-statement');
      return ZEZMS.financialStatement.allowed() || !!ZEZMS.financialStatement.viewHTML() ||
        !!document.getElementById('fsDownload') || ZEZMS.staffAuth.canView('financial-statement');
    }),false);
  } finally {await context.close();}
});

test('Financial statement annual workspace saves locally, reopens, reverses and exports without changing trading or sync',async()=>{
  const cloud=backend(), {page,context}=await fixture(cloud,'MAIN','OWNER',true,{viewport:{width:370,height:800},isMobile:true,hasTouch:true});
  try{
    // Establish default wallet keys before taking the snapshot, as on Main.
    await page.evaluate(()=>{
      ZEZMS.cashWallets.ensureRegistry();
      ZEZMS.cloudSync._test.ensureSyncIds(DB);
      ZEZMS.db.save(DB_KEY,DB);
      ZEZMS.cloudSync._test.configureReceiptPaymentTest('MAIN',false);
      nav('financial-statement');
    });
    const evidence=()=>page.evaluate(()=>JSON.stringify([DB,localStorage.getItem(DB_KEY),ZEZMS.cloudSync.getOutbox(),ZEZMS.cloudSync.getState().cursor]));
    const original=await evidence();
    const modal=page.locator('#tfAnnual');
    const press=async a=>{await modal.locator('[data-action="'+a+'"]').click();};
    const next=async (i,name)=>{await press('page-'+i);await modal.locator('h2').filter({hasText:name}).waitFor();};
    await page.locator('#fsAnnual').click();
    await modal.locator('h2').waitFor();
    assert.match(await modal.innerText(),/12 months/);
    assert.ok(await modal.locator('[data-action="lock"]').isDisabled());
    assert.ok(await modal.evaluate(el=>el.scrollWidth<=el.clientWidth+2));
    await next(1,'Setup');
    await modal.locator('[name="profile"]').selectOption('Sole proprietorship');
    await modal.locator('[name="reviewed"]').fill('Example <review>');
    await press('save');
    await modal.locator('#ay-msg').filter({hasText:'Setup saved'}).waitFor();
    await next(5,'Journals');
    await modal.locator('[name="value"]').fill('135.12');
    await modal.locator('[name="memo"]').fill('New capital');
    await press('add');
    await modal.locator('[data-action="reverse-0"]').waitFor();
    page.once('dialog',d=>d.accept());
    await press('reverse-0');
    await modal.locator('#ay-msg').filter({hasText:'Reversed'}).waitFor();
    await next(6,'Ledger');
    assert.match(await modal.innerText(),/135\.12/);
    await press('exit');
    await page.locator('#fsAnnual').click();
    await modal.locator('h2').waitFor();
    await next(1,'Setup');
    assert.equal(await modal.locator('[name="reviewed"]').inputValue(),'Example <review>');
    await next(0,'Overview');
    for(const key of ['pdf','excel','backup']){
      const pending=page.waitForEvent('download');
      await press(key);
      const f=await pending,buf=fs.readFileSync(await f.path());
      if(key==='pdf'){
        const plain=require('node:child_process').execFileSync('pdftotext',['-layout','-','-'],{input:buf}).toString();
        for(const item of ['DRAFT','Statement of financial position','Statement of cash flows','Accounting policies and notes','Unavailable'])assert.ok(plain.includes(item),item);
      }else if(key==='excel'){
        assert.equal(buf.toString('ascii',0,2),'PK');
        assert.ok(buf.includes(Buffer.from('General ledger')));
      }else assert.ok(Object.values(JSON.parse(buf).years)[0].entries.length===2);
    }
    assert.equal(await evidence(),original);
    assert.equal(cloud.calls.length,0);
  }finally{await context.close();}
});

test('Financial statement locks a balanced past year with comparatives and detects a late change',async()=>{
  const {page,context}=await fixture(backend(),'MAIN','OWNER',true);
  try{
    await page.evaluate(()=>{
      for(const year of [2023,2024])for(let month=1;month<=12;month++)
        DB.kpiHistory.push({id:'TEST-'+year+'-'+month,year,month,totalSales:100,gross:10,net:10,expenses:0,
          cashBuckets:(year-2023)*120+month*10,crStock:0,debt:0,creditors:0,deposits:0,snapshotVersion:2});
      DB.monthRollovers=[{targetYear:2025,targetMonth:1}];
      DB.stockRows=[{id:'synthetic',year:2025,month:1,tSales:0,profit:0,rStock:0,uCost:10}];
      ZEZMS.cloudSync._test.ensureSyncIds(DB);ZEZMS.db.save(DB_KEY,DB);
      nav('financial-statement');
    });
    await useLiveFixture(page,'MAIN');
    const modal=page.locator('#tfAnnual');
    const press=a=>modal.locator('[data-action="'+a+'"]').click();
    const save=async(i,text,fill)=>{
      await press('page-'+i);await modal.locator('h2').filter({hasText:text}).waitFor();
      await fill();
      await press('save');await modal.locator('#ay-msg').filter({hasText:'Saved on this browser'}).waitFor();
    };
    await page.locator('#fsAnnual').click();
    for(const year of [2023,2024]){
      await modal.locator('[name="year"]').selectOption(String(year));
      await modal.locator('h2').filter({hasText:String(year)}).waitFor();
      await save(1,'Setup',async()=>{
        await modal.locator('[name="profile"]').selectOption('Sole proprietorship');
        await modal.locator('[name="basis"]').selectOption('IFRS for SMEs');
        await modal.locator('[name="reviewed"]').fill('Synthetic accountant');
      });
      await save(2,'Opening balances',async()=>{
        page.once('dialog',d=>d.accept());
        await press(year===2023?'zeros':'carry');
        await page.waitForFunction(()=>document.querySelector('#tfAnnual [name="cash"]').value!=='');
      });
      await save(7,'Notes',()=>modal.locator('textarea').evaluateAll(els=>els.forEach(el=>el.value='Example note')));
      await save(8,'Year-end checks',()=>modal.locator('[type="checkbox"]').evaluateAll(els=>els.forEach(el=>el.checked=true)));
    }
    await press('page-0');
    await modal.locator('h2').filter({hasText:'Overview'}).waitFor();
    assert.match(await modal.innerText(),/Ready to close/);
    page.once('dialog',d=>d.accept());await press('lock');
    await modal.locator('[data-action="reopen"]').waitFor();
    const pending=page.waitForEvent('download');
    await press('pdf');
    const pdf=await pending;assert.match(pdf.suggestedFilename(),/2024_Closed/);
    const plain=require('node:child_process').execFileSync('pdftotext',['-layout',await pdf.path(),'-']).toString();
    assert.match(plain,/Closing cash\s+240\.00\s+120\.00/);
    await page.evaluate(()=>{
      DB.kpiHistory.find(k=>k.year===2024&&k.month===12).cashBuckets++;
      ZEZMS.db.save(DB_KEY,DB);
    });
    await press('refresh');
    await modal.getByText(/records have changed since closing/).waitFor();
    assert.ok(await modal.getByText('Download draft PDF').isVisible());
  }finally{await context.close();}
});

test('Desktop checkout keeps its active form when the scheduled device card refresh lands during Save Receipt',async()=>{
  const {page,context}=await fixture(backend());
  try{
    await seedSale(page,'MAIN',true);
    await enterKettle(page,250);
    await page.evaluate(()=>{
      const field=document.getElementById('posAmountPaid');
      if(document.documentElement.classList.contains('zezms-phone-layout'))throw Error('Expected desktop checkout');
      document.getElementById('saleReceiptActions').addEventListener('pointerdown',()=>{
        window.syntheticDeviceCardRefresh();
        window.syntheticFieldStayed=field===document.getElementById('posAmountPaid');
      },{once:true});
    });
    await page.getByRole('button',{name:'Save Receipt',exact:true}).click();
    assert.equal(await page.evaluate(()=>window.syntheticFieldStayed),true,'device initialization must leave the active checkout mounted');
    const state=await saleEvidence(page);
    assert.equal(state.receipts.length,1);
    assert.equal(state.receipts[0].amountPaid,250);
    assert.equal(state.debt,150);
  }finally{await context.close();}
});
