'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const delivery=require('../tools/build-pr11-delivery.cjs');
const {ownerFinancing,withoutOwnerWallet,navigationEdits}=require('../tools/owner-wallet-transform.cjs');
const source=delivery.assembledShell(delivery.assetBytes('index.html').toString());
function part(start,end){
  const a=source.indexOf(start),b=source.indexOf(end,a+start.length);
  assert.ok(a>=0&&b>a,start);
  return source.slice(a,b);
}
function script(name){
  const tag='<script data-zezms-'+name+'>';
  return part(tag,'</script>').slice(tag.length);
}
const ledger=vm.runInNewContext('('+part('function annualLedger() {','})(),function annualExports(L) {')+'})()');
function fixture(){
  const controls={},noop=()=>{},element=()=>({dataset:{},appendChild:noop,setAttribute:noop,addEventListener:noop,style:{},classList:{toggle:noop}});
  let next=0;
  const c={console,Intl,Date,URL,Math,Map,Set,setTimeout:noop,clearTimeout:noop,addEventListener:noop,confirm:()=>true,
    session:{},as(role){c.session={sharedUserId:role,commercialRole:role,cashier:'Example'};},
    document:{head:element(),body:element(),documentElement:element(),getElementById:id=>controls[id]||null,querySelector:()=>null,querySelectorAll:()=>[],createElement:element,addEventListener:noop},
    $:id=>controls[id],readNumberWithDefault:el=>Number(el.value),idStamp:prefix=>prefix+ ++next,controls,
    esc:String,escAttr:String,fmt:String,fmtN:String,ACTIVE:'ACTIVE',UNDONE:'UNDONE',nowISO:()=> '2027-01-04T12:30:00Z',
    isOpenMonth:()=>true,ensureOperationsModel:noop,nav:noop,toast:noop,render:noop,saveDB:noop,undoCashTransaction:noop,
    backupNow:()=>true,viewPOS:()=>'<select id="posCashBucket"></select>',viewExpenses:()=>'<select id="exWallet"></select>',
    viewDashboard:()=>'',ZEZMS:{staffAuth:{getContext:()=>({role:c.session.commercialRole,user:{role:c.session.commercialRole,active:true,id:c.session.sharedUserId}}),can:()=>true}},
    CASH_TYPES:['Cash in Hand','Bank Savings','MOMO','Others'],
    DB:{selectedYear:2027,selectedMonth:1,cashBalances:{'Cash in Hand':200,'Bank Savings':100,MOMO:85,Others:91354.62,WLT1:43},
      settings:{cashWallets:[{walletId:'WALLET-LEGACY-OTHERS',balanceKey:'Others',displayName:'Personal Wallet'},{walletId:'WLT1',balanceKey:'WLT1',displayName:'Merchant wallet'}]},
      stockRows:[{year:2027,month:1}],sales:[],expenses:[],accountTxns:[],cashLog:[]}};
  c.window=c;c.as('OWNER');vm.createContext(c);
  function run(code){vm.runInContext(code,c);}
  run(fs.readFileSync(require.resolve('../js/desktop-presentation.js'),'utf8'));
  run(part('const ownerWalletScope = (function','function KPI_TotalExpenses_CurrentMonth'));
  run(part('function adjustCash(type, action, amount, note){','/* ===== EXPENSES ===== */'));
  run(part('  adjustCash = (function (baseAdjustCash)', '  }(adjustCash));')+'  }(adjustCash));');
  run(part('  viewCash = function () {\n    const wallets =','  viewAccounts = function () {'));
  for(const name of ['working-capital-r55','dashboard-restoration-r67d','wallet-transfer-r67k','dynamic-cash-wallets-r67l','cash-bucket-layout-price-list-r67r','wallet-resolution-r67y','account-cash-pdf-r68e'])run(script(name));
  c.cash=(action,key,amount,note='',dest='')=>{
    for(const [id,value] of Object.entries({cbType:key,cbAction:action,cbAmt:String(amount),cbNote:note,cbTransferTo:dest}))controls[id]={value};
    return c.doCashMove();
  };
  return c;
}
test('live business totals include custom cash, exclude private funds and follow role switches immediately',()=>{
  const c=fixture(),w=c.ZEZMS.cashWallets;
  assert.equal(c.KPI_CashBuckets_Total(),428);
  assert.equal(c.ZEZMS.dashboardRestoration._test.positionAsOfLatest().cashBuckets,428);
  assert.equal(w.totalCash(),428);
  assert.equal(c.backupNow(),true);
  assert.equal(w.keyFromSelection('Others'),'');
  assert.equal(w.keyFromSelection('Personal Wallet'),'');
  assert.equal(w.keyFromSelection('Others',true,true),'Others');
  assert.match(c.viewCash(),/Personal · Owner only/);
  assert.match(c.viewCash(),/id="cbType"[^<]*>.*?Personal Wallet/);
  c.cash('Add','Others',500,'Private-Salary');
  c.cash('Deduct','Others',30,'Private-Spend');
  assert.equal(c.DB.cashBalances.Others,91824.62);
  assert.equal(c.KPI_CashBuckets_Total(),428);
  assert.match(c.viewCash(),/Private-Salary/);
  const movement=c.ZEZMS.workingCapital._test.buildModel(c.DB,new Date(),0);
  assert.equal(movement.wallets.operating,428);
  assert.equal(movement.movement.movements.length,0);
  assert.doesNotMatch(JSON.stringify(movement),/Private-|91824/);
  for(const role of ['OWNER','MANAGER','CASHIER','ADMIN','READ_ONLY','AUDITOR',null]){
    c.as(role);
    assert.doesNotMatch(c.viewPOS()+c.viewExpenses()+w.selectorOptions(),/Personal Wallet|Others/);
    assert.match(c.viewPOS(),/Merchant wallet/);
    if(role==='OWNER')continue;
    assert.equal(w.getByKey('Others'),null);
    assert.equal(w.keyFromSelection('Others',true,true),'');
    assert.equal(c.backupNow(),false);
    assert.doesNotMatch(c.viewCash(),/Private-|Others|Personal Wallet|91824/);
    c.cash('Add','Others',10);
    assert.equal(c.DB.cashBalances.Others,91824.62);
  }
  c.as('OWNER');
  assert.equal(w.getByKey('Others').displayName,'Personal Wallet');
  w.rename('WALLET-LEGACY-OTHERS','New Name');
  assert.equal(w.totalCash(),428);assert.doesNotMatch(c.viewPOS(),/New Name/);
  assert.match(c.viewCash(),/New Name/);
});
test('business report keeps only the business leg of funding, hides notes and preserves paired undo',()=>{
  const c=fixture(),api=c.ZEZMS.walletTransferR67K;
  c.cash('Add','Others',5,'Private-Salary');
  const a=c.cash('Transfer','Others',50,'Private-Transfer','MOMO');
  assert.ok(a?.transferId);
  assert.equal(c.KPI_CashBuckets_Total(),478);
  const b=c.cash('Transfer','MOMO',20,'Private-Return','Others');
  assert.equal(c.KPI_CashBuckets_Total(),458);
  c.cash('Transfer','MOMO',10,'shop','WLT1');
  assert.equal(c.KPI_CashBuckets_Total(),458);
  const report=c.ZEZMS.accountCashPdfR68E.cashReportModel();
  assert.equal(report.total,458);assert.equal(report.movements.length,4);
  assert.doesNotMatch(JSON.stringify(report),/Private-|Others|Personal Wallet|9135/);
  assert.match(JSON.stringify(report),/Owner contribution/);assert.match(JSON.stringify(report),/Owner drawings/);
  c.as('MANAGER');
  assert.doesNotMatch(c.viewCash(),/Private-|Personal Wallet|Others/);
  assert.throws(()=>api.undo(a.transferId,'deny'));
  assert.throws(()=>api.transfer({fromWallet:'MOMO',toWallet:'Others',amount:3}));
  c.as('OWNER');api.undo(b.transferId,'reverse');
  assert.equal(c.KPI_CashBuckets_Total(),478);
  assert.equal(ownerFinancing(c.DB.cashLog,2027).rows.length,1);
  assert.equal(ownerFinancing([a.entries[0]],2027).review,true);
  assert.equal(ownerFinancing(c.DB.cashLog,2026).rows.length,0);
});
test('2027 annual sources count contributions and drawings once, with no profit change or assumed legacy closing cash',()=>{
  const c=fixture(),L=ledger,book=L.empty(2027);
  c.cash('Transfer','Others',50,'Private-Transfer','MOMO');
  c.cash('Transfer','MOMO',20,'Private-Return','Others');
  const snap={cashBuckets:458,expenses:0,totalSales:0,gross:0,stock:0,crStock:0,creditors:0,debt:0,deposits:0};
  const periods=L.labels.map((_,i)=>({year:2027,month:i+1,expenses:0,rows:[],snapshot:snap}));
  const dash={registeredPeriods:()=>periods,getReportModel:()=>({flows:{periods}})};
  const src=()=>L.source(c.DB,dash,{year:2028,month:1},2027);
  assert.equal(src().end.cash,null);
  snap.cashBasis='business-v1';
  const data=src();
  assert.doesNotMatch(JSON.stringify(data),/Private-|91354/);
  assert.equal(data.end.cash,45800);
  for(const k of L.opening)book.opening[k]=0;
  book.opening.cash=book.opening.capital=42800;
  const m=L.calculate(book,data);
  assert.ok(m.profit===0);assert.equal(m.b.cash,45800);assert.equal(m.b.capital,47800);
  assert.equal(m.b.drawings,2000);assert.equal(m.dr,m.cr);
  assert.equal(m.flows.at(-1)[1],45800);
  assert.equal(m.ledger.filter(row=>row[1].startsWith('Owner ')).length,2);
});
test('reversing the reviewed wallet changes restores the previous delivery and navigation',()=>{
  const previous=withoutOwnerWallet(source);
  assert.equal(delivery.sha(previous.replace(delivery.DELIVERY,'20261226-annual-accounts-r1')),'f9f961a88e6599424b77f7bda6add737ab8f498009f70a65dd9a87a27926d0ad');
  let nav=script('navigation-v3101-r68e');
  for(const [before,after] of navigationEdits().reverse()){
    assert.equal(nav.split(after).length,2);nav=nav.replace(after,()=>before);
  }
  assert.ok(previous.includes(nav));
});
test('December close records business cash without changing balances, including with a private overdraft and no login',()=>{
  const c=fixture(),db=c.DB;
  c.as(null); db.kpiHistory=[];db.cashBalances.Others=-65;
  const before=JSON.stringify(db.cashBalances);
  c.periodKey=(y,m)=>String(y)+String(m);
  vm.runInContext(part('  function withSelectedPeriod(database, period, callback) {','  function snapshotAccountCollection(')+part('  function snapshotKPI(database, source) {','  function carryStock('),c);
  assert.equal(c.snapshotKPI(db,{year:2026,month:12}),true);
  assert.equal(db.kpiHistory[0].cashBuckets,428);assert.equal(db.kpiHistory[0].cashBasis,'business-v1');
  assert.equal(c.snapshotKPI(db,{year:2026,month:12}),false);
  assert.equal(db.kpiHistory.length,1);assert.equal(JSON.stringify(db.cashBalances),before);
  assert.equal(db.selectedYear,2027);
  c.isOpenMonth=()=>false;
  c.selectedKPISnapshot=()=>db.kpiHistory[0];
  assert.equal(c.KPI_CashBuckets_Total(),428);
  c.selectedKPISnapshot=()=>({cashBuckets:363});
  assert.ok(Number.isNaN(c.KPI_CashBuckets_Total()));
});
test('no fallback owner, no forced business expense or unauthorised private movement, no incomplete transfer on save error',()=>{
  const c=fixture(),w=c.ZEZMS.cashWallets;
  assert.throws(()=>c.adjustCash('Others','Deduct',5,'blocked',{source:'EXPENSE'}));
  c.ZEZMS.staffAuth.getContext=()=>({role:'OWNER',user:{id:'test',role:'OWNER',active:false}});
  assert.equal(w.getByKey('Others'),null);
  c.ZEZMS.staffAuth.getContext=()=>{throw Error('no staff')};
  assert.equal(w.keyFromSelection('Others',true,true),'');
  assert.equal(c.backupNow(),false);
  const d=fixture();
  d.saveDB=()=>{throw Error('simulated save failure')};
  const balances=JSON.stringify(d.DB.cashBalances);
  assert.throws(()=>d.ZEZMS.walletTransferR67K.transfer({fromWallet:'Others',toWallet:'MOMO',amount:7}),/simulated save/);
  assert.equal(d.DB.cashLog.length,0);assert.equal(JSON.stringify(d.DB.cashBalances),balances);
});
