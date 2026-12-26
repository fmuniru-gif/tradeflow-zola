'use strict';

// Pure reporting projection. All amounts in the book are integer pesewas.
// A missing source is distinct from a confirmed zero. No writes to the trading DB.
function annualLedger() {
  const names = {
    cash:'Cash and cash equivalents',stock:'Inventories',debt:'Trade receivables',allowance:'Credit loss allowance',
    provisionStock:'Inventory write-downs',prepaid:'Prepayments',otherAR:'Other current assets',taxCredit:'Tax credits',
    equipment:'Property, plant and equipment',rou:'Right-of-use assets',software:'Intangibles and software',
    depreciation:'Accumulated depreciation and amortisation',otherAsset:'Other non-current assets',
    creditors:'Trade payables',deposits:'Customer deposits',accrual:'Other payables and provisions',
    vat:'VAT payable',taxDue:'Income tax payable',shortLoan:'Short-term loans and overdrafts',
    shortLease:'Current lease liabilities',loan:'Long-term loans',lease:'Non-current lease liabilities',
    otherLiability:'Other non-current liabilities',capital:'Contributed capital',earned:'Accumulated earnings',reserve:'Other reserves',
    drawings:'Drawings or distributions',sales:'Net sales',cost:'Cost of goods sold',income:'Other operating income',
    selling:'Selling and distribution',admin:'Administration',staff:'Staff costs',rent:'Occupancy and rent',
    utilities:'Utilities',repair:'Repairs and maintenance',other:'Other operating expenses',wear:'Depreciation and amortisation',
    loss:'Receivables impairment',damage:'Inventory losses',interest:'Finance costs',finance:'Finance income',
    tax:'Income tax expense',oci:'Other comprehensive income, net of tax',clearing:'Trading settlements'
  };
  const assets=['cash','stock','debt','prepaid','otherAR','taxCredit','equipment','rou','software','otherAsset'];
  const contra=['allowance','provisionStock','depreciation'];
  const liabilities=['creditors','deposits','accrual','vat','taxDue','shortLoan','shortLease','loan','lease','otherLiability'];
  const equity=['capital','earned','reserve'];
  const opening=[...assets,...contra,...liabilities,...equity];
  const closing=['cash','stock','debt','creditors','deposits'];
  const overhead=['selling','admin','staff','rent','utilities','repair','other','wear','loss','damage'];
  const codes=Object.keys(names).filter(k=>k!=='clearing');
  const credit=k=>[...contra,...liabilities,...equity,'sales','income','finance','oci'].includes(k);
  const labels=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const notes=['Reporting basis and comparatives','Revenue, discounts, returns and advances','Cost of sales and TV trade-ins',
    'Other income','Operating expenses and accruals','Depreciation and amortisation','Receivables impairment',
    'Interest and finance charges','Taxation','Property, plant and equipment','Leases and advance rent',
    'Software and other assets','Inventory counts and valuation','Debtors and collections','Cash, bank and MoMo',
    'Capital, withdrawals and distributions','Borrowings and maturity dates','Creditors, provisions and warranties',
    'Other comprehensive income','Related parties, commitments and subsequent events'];
  const checks=['Every trading device has uploaded its transactions. I verified the closing records against Main.',
    'I reconciled sales, discounts, returns, VAT, stocking costs and expenses without duplicates.',
    'I verified the till count, bank and MoMo statements, charges and transfers.',
    'I counted stock, including trade-ins, and reviewed losses and damaged items.',
    'I checked debtors, overdue balances, creditors, customer deposits and undelivered orders.',
    'I reviewed capital, assets, loans, both shop agreements, prepayments and tax with the accountant.',
    'I checked the accounting policies, figures, comparatives and supporting schedules.'];
  const profiles=['Sole proprietorship','Limited company','Partnership','Other'];
  const bases=['IFRS for SMEs','Full IFRS','Other basis described in note 1'];
  function cents(v) {
    if (v==null||typeof v==='boolean'||!String(v).trim()||!Number.isFinite(+v)||Math.abs(+v)>99999999999.99) return null;
    return Math.sign(+v)*Math.round((Math.abs(+v)+Number.EPSILON)*100);
  }
  function parse(v) {
    if(!/^-?\d{1,11}(?:\.\d{1,2})?$/.test(String(v).trim())) throw Error('Enter a valid amount with up to two decimal places.');
    return cents(v);
  }
  function amount(n) {
    if(n==null||!Number.isSafeInteger(n)) return 'Unavailable';
    return (n<0?'(':'')+(Math.abs(n)/100).toLocaleString('en-GB',{minimumFractionDigits:2,maximumFractionDigits:2})+(n<0?')':'');
  }
  const dayOk=s=>/^\d{4}-\d\d-\d\d$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
  function active(r) {return r&&!r.voided&&!['VOID','UNDONE','CANCELLED','REJECTED'].includes(String(r.status).toUpperCase());}
  function category(s) {
    const map={rent:'rent',utilities:'utilities',fuel:'selling',salary:'staff',maintenance:'repair',transport:'selling',advertising:'selling',salaries:'staff',repairs:'repair',administration:'admin'};
    return map[String(s).toLowerCase()]||'other';
  }
  function source(db,dashboard,latest,year) {
    const all=dashboard.registeredPeriods().filter(p=>+p.year===year);
    const report=all.length?dashboard.getReportModel({kind:'YEAR',year}):null;
    const months=[], end={},age=[0,0,0,0,0];
    const open=+latest.year*12 + (+latest.month);
    for(let m=1;m<=12;m++){
      const prefix=year+'-'+String(m).padStart(2,'0');
      const found=all.some(p=>+p.month===m);
      const p=found&&report?.flows?.periods?.find(p=>+p.month===m);
      const closed=year*12+m<open;
      const snap=closed&&p?.snapshot||null;
      const rows=p?.rows||[];
      const dated=r=>active(r)&&String(r.date||'').slice(0,7)===prefix;
      const exp=(db.expenses||[]).filter(dated).map(r=>[String(r.id||r.date),category(r.category),cents(r.amount),String(r.date).slice(0,10)]);
      const sales=(db.sales||[]).filter(dated);
      const details=sales.map(s=>{
        const lines=Array.isArray(s.lines)?s.lines:[];
        const parts=lines.flatMap(x=>x.fifo||[]);
        const valid=lines.length&&lines.every(x=>Array.isArray(x.fifo)&&x.fifo.length)&&
          parts.every(x=>cents(x.sales)!=null&&cents(x.uCost)!=null&&cents(x.qty)!=null);
        return [String(s.id||s.receiptNo||''),String(s.date).slice(0,10),
          valid?cents(parts.reduce((n,x)=>n+Number(x.sales),0)):null,
          valid?cents(parts.reduce((n,x)=>n+Number(x.qty)*Number(x.uCost),0)):null];
      });
      const month={details,source:snap?'Saved close':found?'Trading records':'Missing month',sales:null,cost:null,expenses:null,exp};
      if(p&&!report.partial&&year*12+m<=open){
        const validRows=rows.length&&rows.every(r=>cents(r.tSales)!=null);
        const total=cents(snap?.totalSales)??(validRows?cents(p.totalSales):null);
        const gross=cents(snap?.gross)??(rows.length&&rows.every(r=>cents(r.profit)!=null)?cents(p.gross):null);
        month.sales=total;
        if(total!=null&&gross!=null)month.cost=total-gross;
        if(cents(snap?.expenses)!=null||exp.every(e=>e[2]!=null)&&Array.isArray(db.expenses))month.expenses=cents(p.expenses);
        month.ref=String(snap?.id||prefix)+' / '+sales.length+' sales / '+rows.length+' stock lines';
      }
      months.push(month);
      if(m===12){
        for(const k of closing)end[k]=cents(snap?.[({cash:'cashBuckets',stock:'crStock'})[k]||k]);
      }
    }
    const today=Date.now();
    for(const r of (db.debtors||[]).filter(active)){
      const v=cents(r.balance); if(!(v>0))continue;
      const d=String(r.dueDate||'').slice(0,10);
      const days=dayOk(d)?Math.floor((today-Date.parse(d))/86400000):null;
      age[days==null?4:days<=0?0:days<=30?1:days<=90?2:3]+=v;
    }
    return {months,end,age};
  }
  function empty(year) {
    return {year,setup:{},opening:{},end:{},months:{},notes:{},checks:[],entries:[],trail:[]};
  }
  // The straight-line schedule is an explicit election. Start is the first
  // chargeable month, not an assumption about the accounting for a lease.
  function charge(item,year){
    const [y,m]=item.start.split('-').map(Number);
    const elapsed=(year-y)*12+1-m;
    const cumulative=n=>Math.round((item.value-item.residual)*Math.min(item.life,Math.max(0,n))/item.life);
    return cumulative(elapsed+12)-cumulative(elapsed);
  }
  function validateEntry(e,y) {
    if(!e||typeof e.memo!=='string'||!e.memo.trim()||e.memo.length>150||!dayOk(e.date)||+e.date.slice(0,4)!==y||
       !codes.includes(e.dr)||!codes.includes(e.cr)||e.dr===e.cr||!Number.isSafeInteger(e.value)||e.value<=0||e.value>9999999999999)
      throw Error('Check the reference, year, accounts and positive amount.');
    if(e.schedule){
      if(!['equipment','software','prepaid','rou'].includes(e.schedule)||!dayOk(e.start+'-01')||
        !Number.isInteger(e.life)||e.life<1||e.life>1200||!Number.isSafeInteger(e.residual)||e.residual<0||e.residual>=e.value)
        throw Error('Check the schedule start, term and residual value.');
    }
    if(e.due&&!dayOk(e.due))throw Error('Check the maturity date.');
  }
  function calculate(book,src) {
    const {year}=book,issues=[],ledger=[],b={},o={},end={},months=[],schedules=[];
    const issue=t=>{if(!issues.includes(t))issues.push(t);};
    const sum=xs=>xs.reduce((a,v)=>a+v,0);
    const total=keys=>sum(keys.map(k=>b[k]));
    const has=v=>Number.isSafeInteger(v);
    const read=(obj,k)=>has(obj?.[k])?obj[k]:null;
    const raw=Object.fromEntries(Object.keys(names).map(k=>[k,0]));
    let openingSum=0;
    const cash={investment:0,proceeds:0,borrow:0,repay:0,contributed:0,withdrawn:0,leasePay:0,paidTax:0,paidInterest:0,receivedInterest:0};
    function post(date,ref,dr,cr,v){
      if(!Number.isSafeInteger(v))throw Error('Invalid journal amount.');
      if(!v)return;
      if(v<0)return post(date,ref,cr,dr,-v);
      raw[dr]+=v;raw[cr]-=v;
      ledger.push([date,ref,dr,cr,v]);
      if(dr!=='cash'&&cr!=='cash')return;
      const k=dr==='cash'?cr:dr,change=dr==='cash'?v:-v;
      if(['equipment','software','rou','otherAsset'].includes(k))cash[change<0?'investment':'proceeds']+=change;
      if(k==='loan'||k==='shortLoan')cash[change<0?'repay':'borrow']+=change;
      if(k==='lease'||k==='shortLease')cash.leasePay+=change;
      if(k==='capital')cash.contributed+=change;
      if(k==='drawings')cash.withdrawn+=change;
      if(k==='taxDue'||k==='tax')cash.paidTax+=change;
      if(k==='interest')cash.paidInterest+=change;
      if(k==='finance')cash.receivedInterest+=change;
    }
    const start=year+'-01-01',last=year+'-12-31';
    for(const k of opening){
      const n=read(book.opening,k);
      if(n==null)issue('Complete the opening balances, including confirmed zeros.');
      o[k]=n??0;
      const val=o[k]*(credit(k)?-1:1);
      raw[k]=val;openingSum+=val;
      if(val)ledger.push([start,'Opening balance',val>0?k:'',val<0?k:'',Math.abs(val)]);
    }
    if(openingSum)issue('Opening debits less credits equal ₵ '+amount(openingSum)+'. Reconcile the opening balances.');
    for(const k of closing){
      end[k]=read(book.end,k)??read(src.end,k);
      if(end[k]==null)issue('Confirm missing 31 December balances.');
      if(end[k]<0)issue('Review negative closing balances and classify overdrafts separately.');
    }
    let complete=true,partial=false;
    for(let i=0;i<12;i++){
      const auto=src.months[i],manual=book.months[i]||{};
      const selected={};
      for(const k of ['sales','cost','expenses'])selected[k]=read(manual,k)??read(auto,k);
      const {sales,cost,expenses}=selected;
      const source=Object.keys(manual).length?'Manual / reviewed':auto.source;
      const date=new Date(Date.UTC(year,i+1,0)).toISOString().slice(0,10);
      const ref=(auto.ref||date.slice(0,7))+' / '+source;
      months.push({...selected,source});
      if([sales,cost,expenses].some(x=>x==null)){
        complete=false;
        continue;
      }
      const lines=auto.details||[];
      const supported=lines.length&&lines.every(([id,d,v,c])=>id&&dayOk(d)&&has(v)&&has(c))&&
        new Set(lines.map(x=>x[0])).size===lines.length;
      if(supported&&sum(lines.map(x=>x[2]))===sales&&sum(lines.map(x=>x[3]))===cost){
        for(const [id,d,v,c] of lines){
          post(d,'Sale '+id,'clearing','sales',v);
          post(d,'Sale '+id,'cost','stock',c);
        }
      }else{
        post(date,ref,'clearing','sales',sales);
        post(date,ref,'cost','stock',cost);
        if(supported&&!Object.keys(manual).length&&(sum(lines.map(x=>x[2]))!==sales||sum(lines.map(x=>x[3]))!==cost))
          issue(labels[i]+' sales detail differs from the monthly totals. Reconcile and enter the confirmed totals in Trading months.');
      }
      if(auto.exp.every(e=>has(e[2]))&&sum(auto.exp.map(e=>e[2]))===expenses){
        for(const [id,group,v,day] of auto.exp)post(day,'Expense '+id,group,'clearing',v);
      }else{
        if(expenses)partial=true;
        post(date,ref+' / expenses','other','clearing',expenses);
      }
    }
    if(!complete)issue('Fill all 12 months. No missing month is assumed to be zero.');
    if((Object.keys(book.end).length||Object.keys(book.months).length||partial)&&!book.setup.evidence?.trim())
      issue('Add a source reference for manual totals or unclassified expenses.');
    // Reconcile accrual trading activity through a temporary clearing account.
    // Closing cash is an independent control. No balancing entries to equity.
    if(end.stock!=null)post(last,'Inventory roll-forward','stock','clearing',end.stock-raw.stock);
    for(const k of ['debt','creditors','deposits'])if(end[k]!=null)
      post(last,'Movement in '+names[k],'clearing',k,(end[k]-o[k])*(credit(k)?1:-1));
    post(last,'Net trading settlements','cash','clearing',raw.clearing);
    const ids=new Set(),reversed=new Set();
    for(const e of book.entries){
      validateEntry(e,year);
      if(ids.has(e.id)||!e.id)throw Error('Duplicate journal identifier.');
      ids.add(e.id);
      if(e.reverses){
        const prior=book.entries.find(x=>x.id===e.reverses);
        if(!prior||prior.reverses||reversed.has(prior.id)||prior.dr!==e.cr||prior.cr!==e.dr||
          prior.value!==e.value||prior.date!==e.date||prior.schedule!==e.schedule||prior.start!==e.start||
          prior.life!==e.life||prior.residual!==e.residual||prior.carried!==e.carried)throw Error('Invalid journal reversal.');
        reversed.add(e.reverses);
      }
      if(!e.schedule||!e.carried)post(e.date,e.memo,e.dr,e.cr,e.value);
      if(e.schedule){
        const v=charge(e,year),rent=e.schedule==='prepaid';
        const dr=rent?'rent':'wear',cr=rent?'prepaid':'depreciation';
        post(last,e.memo+' / scheduled charge',dr,cr,e.reverses?-v:v);
        schedules.push([e.memo,e.start,e.life,e.value,e.residual,e.reverses?-v:v]);
      }
    }
    for(const k of Object.keys(raw)){
      if(!Number.isSafeInteger(raw[k]))throw Error('Balance exceeds the supported range.');
      b[k]=credit(k)?-raw[k]:raw[k];
    }
    const gross=b.sales-b.cost,expenses=total(overhead),operating=gross+b.income-expenses;
    const before=operating+b.finance-b.interest,profit=before-b.tax,comprehensive=profit+b.oci;
    const current=total(assets.slice(0,6))-b.allowance-b.provisionStock,noncurrent=total(assets.slice(6))-b.depreciation;
    const payable=total(liabilities.slice(0,7)),long=total(liabilities.slice(7));
    const netEquity=total(equity)+comprehensive-b.drawings;
    const carried=Object.fromEntries(opening.map(k=>[k,b[k]]));
    carried.earned+=profit-b.drawings;carried.reserve+=b.oci;
    const flowInvest=cash.investment+cash.proceeds;
    const flowFinance=cash.borrow+cash.repay+cash.leasePay+cash.contributed+cash.withdrawn;
    const inv=o.stock-b.stock+b.provisionStock-o.provisionStock;
    const recv=o.debt-b.debt+b.allowance-o.allowance+o.otherAR-b.otherAR+o.prepaid-b.prepaid+o.taxCredit-b.taxCredit;
    const pay=b.creditors-o.creditors+b.deposits-o.deposits+b.vat-o.vat+b.accrual-o.accrual;
    const work=before+b.wear+b.interest-b.finance+inv+recv+pay;
    const noncash=read(book.setup,'otherNoncash')??0;
    if(noncash&&!book.setup.evidence?.trim())issue('Explain the non-cash adjustment in the supporting references.');
    const flowOperating=work+noncash+cash.paidTax+cash.paidInterest+cash.receivedInterest;
    const cf=o.cash+flowOperating+flowInvest+flowFinance;
    const dr=sum(Object.values(raw).filter(n=>n>0)),cr=-sum(Object.values(raw).filter(n=>n<0));
    if(dr!==cr)issue('The trial balance does not balance.');
    if(current+noncurrent!==netEquity+payable+long)issue('Assets do not equal equity and liabilities.');
    if(cf!==b.cash)issue('Reconcile indirect cash flows to the ledger. Difference ₵ '+amount(cf-b.cash)+'.');
    if(end.cash!=null&&end.cash!==b.cash)issue('Reconcile ledger cash to counted cash and statements. Difference ₵ '+amount(b.cash-end.cash)+'.');
    if(b.stock<b.provisionStock||b.debt<b.allowance||b.prepaid<0||noncurrent<0||b.debt<0||b.creditors<0||b.deposits<0)
      issue('Review negative carrying values or excess allowances.');
    if(!profiles.includes(book.setup.profile)||!bases.includes(book.setup.basis)||!book.setup.name?.trim()||
      !book.setup.prepared?.trim()||!book.setup.reviewed?.trim())issue('Confirm registration, reporting basis, preparer and reviewer.');
    if(!notes.every((_,i)=>book.notes[i]?.trim()))issue('Complete the 20 accounting notes or confirm where an item does not apply.');
    if(!checks.every((_,i)=>book.checks[i]===true))issue('Finish the year-end confirmations.');
    const known=complete&&opening.every(k=>has(book.opening[k]))&&closing.every(k=>has(end[k]));
    const table=(rows,ok)=>rows.map(([k,v,strong])=>[k,ok?v:null,!!strong]);
    const income=table([['Net sales',b.sales],['Cost of goods sold',-b.cost],['Gross profit',gross,1],
      ['Other operating income',b.income],...overhead.map(k=>[names[k],-b[k]]),['Operating profit',operating,1],
      ['Finance income',b.finance],['Finance costs',-b.interest],['Profit before tax',before,1],
      ['Income tax expense',-b.tax],['Profit for the year',profit,1],['Other comprehensive income',b.oci],
      ['Total comprehensive income',comprehensive,1]],complete);
    const position=table([...assets.slice(6).map(k=>[names[k],b[k]]),[names.depreciation,-b.depreciation],
      ['Total non-current assets',noncurrent,1],['Inventories, net',b.stock-b.provisionStock],['Receivables, net',b.debt-b.allowance],
      ['Other current assets and prepayments',b.otherAR+b.prepaid+b.taxCredit],[names.cash,b.cash],
      ['Total current assets',current,1],['Total assets',current+noncurrent,1],...equity.map(k=>[names[k],carried[k]]),
      ['Total equity',netEquity,1],...liabilities.slice(7).map(k=>[names[k],b[k]]),['Total non-current liabilities',long,1],
      ...liabilities.slice(0,7).map(k=>[names[k],b[k]]),['Total current liabilities',payable,1],
      ['Total liabilities',payable+long,1],['Total equity and liabilities',netEquity+payable+long,1]],known);
    const changes=table([['Opening equity',sum(equity.map(k=>o[k])),1],['Net capital contributions',b.capital-o.capital],
      ['Profit for the year',profit],['Other comprehensive income',b.oci],['Drawings or distributions',-b.drawings],
      ['Other earnings and reserve movements',b.reserve-o.reserve+b.earned-o.earned],['Closing equity',netEquity,1]],known);
    const flows=table([['Profit before tax',before],['Depreciation and amortisation',b.wear],['Finance costs less income',b.interest-b.finance],
      ['Other non-cash adjustments',noncash],['Inventory movement, net',inv],['Receivables and prepayments, net',recv],
      ['Payables and customer deposits',pay],['Cash generated from operations',work+noncash,1],
      ['Income tax paid',cash.paidTax],['Interest paid',cash.paidInterest],['Interest received',cash.receivedInterest],
      ['Net operating cash flow',flowOperating,1],['Asset purchases',cash.investment],['Asset disposals',cash.proceeds],
      ['Net investing cash flow',flowInvest,1],['Borrowings',cash.borrow],['Repayments',cash.repay],['Lease principal',cash.leasePay],
      ['Capital introduced',cash.contributed],['Drawings or distributions',cash.withdrawn],['Net financing cash flow',flowFinance,1],
      ['Net change in cash',cf-o.cash,1],['Opening cash',o.cash],['Closing cash',cf,1]],known);
    return {year,months,issues,ledger:ledger.sort((a,b)=>a[0].localeCompare(b[0])),raw,b,dr,cr,carried,end,known,complete,
      income,position,changes,flows,schedules,profit:complete?profit:null,partial,openingSum,age:src.age};
  }
  return {names,codes,opening,closing,credit,notes,checks,profiles,bases,cents,amount,parse,labels,empty,source,charge,calculate,validateEntry,dayOk};
}
module.exports={annualLedger};
