'use strict';

// The ledger key, not the display name, identifies the existing Zola wallet.
// Never filter the underlying registry, sync patches, balances or journal.
function createOwnerWalletScope(){
  const personal=k=>String(k??'').trim()==='Others';
  const business=k=>!personal(k);
  const keys=balances=>Object.keys(balances||{}).filter(business);
  const total=balances=>keys(balances).reduce((s,k)=>s+(Number(balances[k])||0),0);
  function owner(){
    try {
      const c=window.ZEZMS.staffAuth.getContext();
      return c?.role==='OWNER' && c.user?.role==='OWNER' && c.user.active!==false && !!c.user.id;
    } catch(_){return false;}
  }
  function sensitive(e){
    if(!e)return false;
    return [e,e.meta].some(v=>v&&[v.walletKey,v.cashType,v.wallet,v.fromWallet,v.toWallet,v.cashBucket,v.paymentWallet].some(personal));
  }
  const visible=k=>business(k)||owner();
  const show=e=>!sensitive(e)||owner();
  const manual=id=>id==='cbType'||id==='cbTransferTo';
  function movement(e){
    const from=e?.fromWallet||e?.meta?.fromWallet,to=e?.toWallet||e?.meta?.toWallet;
    if(!from||!to||from===to)return '';
    return personal(from)?'Owner contribution':personal(to)?'Owner drawings':'';
  }
  function name(k){
    if(!visible(k))return 'Restricted';
    const registry=typeof DB!=='undefined' && DB?.settings?.cashWallets;
    const list=Array.isArray(registry)?registry:registry?.wallets;
    return list?.find(w=>w.balanceKey===k)?.displayName||String(k);
  }
  function transferMessage(request){
    const kind=movement(request);
    const effect=kind?kind+' · '+(personal(request.fromWallet)?'increases':'decreases')+' business cash. Profit is unchanged.':'Business cash is unchanged.';
    return name(request.fromWallet)+' → '+name(request.toWallet)+'\n\n'+effect;
  }
  function guardBackup(fn){
    return function(){
      if(!owner()){window.toast?.('Only the owner can export a full backup.','err');return false;}
      return fn.apply(this,arguments);
    };
  }
  return Object.freeze({personal,business,keys,total,owner,sensitive,visible,show,manual,movement,name,transferMessage,guardBackup});
}

// A transfer is already stored atomically by the wallet module. Use only
// verified pairs from 2027 onward for the annual report. Do not create
// transactions or include private notes, salary, balances or spending.
function ownerFinancing(entries,year){
  if(year<2027)return {rows:[],review:false};
  const pairs=new Map(),rows=[];
  let review=false;
  for(const row of entries||[]){
    if(!row)continue;
    const meta=row.meta||{}, id=String(row.transferId||meta.transferId||'');
    if(!id&&meta.source!=='WALLET_TRANSFER_R67K')continue;
    if(!pairs.has(id))pairs.set(id,[]);
    pairs.get(id).push(row);
  }
  for(const [id,pair] of pairs){
    if(!pair.some(r=>[r.cashType,r.fromWallet,r.toWallet,r.meta?.fromWallet,r.meta?.toWallet].includes('Others')))continue;
    if(!pair.some(r=>String(r.at||r.createdAt||'').startsWith(year+'-')))continue;
    if(pair.every(r=>r.status==='UNDONE'))continue;
    const a=pair.find(r=>r.type==='WALLET_TRANSFER_OUT'), b=pair.find(r=>r.type==='WALLET_TRANSFER_IN');
    const amount=Math.round(Number(a?.amount)*100),date=String(a?.at||'').slice(0,10);
    if(!id||pair.length!==2||!a||!b||a.cashType===b.cashType||
       !a.id||!b.id||!a.cashType||!b.cashType||a.id===b.id||a.linkedCashLogId!==b.id||b.linkedCashLogId!==a.id||
       !Number.isSafeInteger(amount)||amount<=0||!date.startsWith(year+'-')||
       !pair.every(r=>r.status==='ACTIVE'&&r.meta?.source==='WALLET_TRANSFER_R67K'&&
         r.transferId===id&&r.meta.transferId===id&&r.at===a.at&&r.fromWallet===a.cashType&&r.toWallet===b.cashType&&
         r.meta.fromWallet===r.fromWallet&&r.meta.toWallet===r.toWallet&&
         Number(r.amount)===amount/100)){
      review=true;continue;
    }
    if(a.cashType==='Others')rows.push([date,id,'cash','capital',amount]);
    else if(b.cashType==='Others')rows.push([date,id,'drawings','cash',amount]);
    else review=true;
  }
  return {rows:rows.sort((a,b)=>a[1].localeCompare(b[1])),review};
}

function navigationEdits(){
  return [
    ["    const cash = DB.cashBalances ? sum(Object.values(DB.cashBalances), x => x) : NaN;",
     "    const cash = DB.cashBalances ? sum(ownerWalletScope.keys(DB.cashBalances), k => DB.cashBalances[k]) : NaN;"],
    ["Cash across all wallets",
     "Cash in business wallets"],
    ["JSON.stringify([source.months,source.end])",
     "JSON.stringify(source.financing?[source.months,source.end,source.financing]:[source.months,source.end])"],
    ["        for(const k of closing)end[k]=cents(snap?.[({cash:'cashBuckets',stock:'crStock'})[k]||k]);",
     "        for(const k of closing)end[k]=k==='cash'&&snap?.cashBasis!=='business-v1'?null:cents(snap?.[({cash:'cashBuckets',stock:'crStock'})[k]||k]);"],
    ["    return {months,end,age};",
     "    const financing=("+ownerFinancing.toString()+")(db.cashLog,year);\n    return financing.rows.length||financing.review?{months,end,age,financing}:{months,end,age};"],
    ["    post(last,'Net trading settlements','cash','clearing',raw.clearing);",
     "    post(last,'Net trading settlements','cash','clearing',raw.clearing);\n    if(src.financing?.review)issue('Reconcile incomplete owner transfers before closing.');\n    for(const [date,id,dr,cr,value] of src.financing?.rows||[]){\n      if(!dayOk(date)||!date.startsWith(year+'-')||!Number.isSafeInteger(value)||value<=0||\n        !((dr==='cash'&&cr==='capital')||(dr==='drawings'&&cr==='cash')))throw Error('Invalid owner transfer evidence.');\n      post(date,(dr==='cash'?'Owner contribution ':'Owner drawings ')+id,dr,cr,value);\n    }"],
    ["Cash is checked independently against the ledger.",
     "Use business cash only. Older combined cash totals require confirmation. Cash is checked independently against the ledger."],
    ["Record items outside the trading totals or reclassify an existing entry.",
     "From 2027, transfers between personal and business wallets enter the ledger automatically as contributions or drawings. Do not enter them twice. Record other items outside the trading totals here."],
  ];
}
function edits(){
  return [
    ...navigationEdits(),
    // One read-time policy. Preserve raw wallet keys for sync and reversals.
    ["function KPI_CashBuckets_Total(){",
     "const ownerWalletScope = ("+createOwnerWalletScope.toString()+")();\nfunction KPI_CashBuckets_Total(){"],
    ["  if(isOpenMonth()) return CASH_TYPES.reduce((s,t)=>s+(Number(DB.cashBalances&&DB.cashBalances[t])||0),0);",
     "  if(isOpenMonth()) return ownerWalletScope.total(DB.cashBalances);"],
    ["  if(snapshot && snapshot.cashBuckets!=null) return Number(snapshot.cashBuckets)||0;\n  if(snapshot && snapshot.liquidCash!=null){\n    return (Number(snapshot.liquidCash)||0) - KPI_CRStock() - KPI_TotalOutstandingDebt() + KPI_TotalCreditors() + KPI_TotalDeposits();\n  }\n  return 0;",
     "  return snapshot?.cashBasis==='business-v1' && snapshot.cashBuckets!=null ? Number(snapshot.cashBuckets) : NaN;"],
    ["  return historicalNumber('liquidCash', ()=>(KPI_CRStock()+KPI_TotalOutstandingDebt()+KPI_CashBuckets_Total())-(KPI_TotalCreditors()+KPI_TotalDeposits()));",
     "  if(!isOpenMonth() && selectedKPISnapshot()?.cashBasis!=='business-v1')return NaN;\n  return historicalNumber('liquidCash', ()=>(KPI_CRStock()+KPI_TotalOutstandingDebt()+KPI_CashBuckets_Total())-(KPI_TotalCreditors()+KPI_TotalDeposits()));"],
    ["  return historicalNumber('zakaat', ()=>KPI_LiquidCash()/40);",
     "  if(!isOpenMonth() && selectedKPISnapshot()?.cashBasis!=='business-v1')return NaN;\n  return historicalNumber('zakaat', ()=>KPI_LiquidCash()/40);"],
    ["    {k:'Cash Buckets', v:fmt(KPI_CashBuckets_Total()), c:'green', s:'Hand+Bank+MOMO+Others'},",
     "    {k:'Business Cash', v:(Number.isFinite(KPI_CashBuckets_Total())?fmt(KPI_CashBuckets_Total()):'Unconfirmed'), c:'green', s:'Business wallets'},"],
    ["    {k:'Liquid Cash', v:fmt(KPI_LiquidCash()), c:'teal', s:'(CR+Debt+Cash)−(Cred+Dep)'},",
     "    {k:'Liquid Cash', v:(Number.isFinite(KPI_LiquidCash())?fmt(KPI_LiquidCash()):'Unconfirmed'), c:'teal', s:'(CR+Debt+Cash)−(Cred+Dep)'},"],
    ["    {k:'Zakaat (2.5%)', v:fmt(KPI_Zakaat()), c:'pink', s:'Liquid Cash ÷ 40'},",
     "    {k:'Zakaat (2.5%)', v:(Number.isFinite(KPI_Zakaat())?fmt(KPI_Zakaat()):'Unconfirmed'), c:'pink', s:'Liquid Cash ÷ 40'},"],
    ["      <div class=\"statline\"><span>Liquid cash</span><b>${fmt(KPI_LiquidCash())}</b></div>",
     "      <div class=\"statline\"><span>Liquid cash</span><b>${(Number.isFinite(KPI_LiquidCash())?fmt(KPI_LiquidCash()):'Unconfirmed')}</b></div>"],
    ["      <div class=\"statline\"><span>Zakaat</span><b>${fmt(KPI_Zakaat())}</b></div>",
     "      <div class=\"statline\"><span>Zakaat</span><b>${(Number.isFinite(KPI_Zakaat())?fmt(KPI_Zakaat()):'Unconfirmed')}</b></div>"],
    ["        ${CASH_TYPES.map(t=>`<div class=\"statline\"><span>${t}</span><b class=\"mono\">${fmt(DB.cashBalances[t])}</b></div>`).join('')}",
     "        ${ownerWalletScope.keys(DB.cashBalances).map(t=>`<div class=\"statline\"><span>${t}</span><b class=\"mono\">${fmt(DB.cashBalances[t])}</b></div>`).join('')}"],
    ["  const wallets = CASH_TYPES.map(t=>`<div class=\"card kpi teal\"><h3>${t}</h3><div class=\"val mono\">${fmt(DB.cashBalances[t])}</div></div>`).join('');",
     "  const wallets = CASH_TYPES.filter(ownerWalletScope.visible).map(t=>`<div class=\"card kpi teal\"><h3>${t}</h3><div class=\"val mono\">${fmt(DB.cashBalances[t])}</div></div>`).join('');"],
    ["  const log = DB.cashLog.slice().reverse().slice(0,40).map(l=>`<tr>",
     "  const log = DB.cashLog.filter(ownerWalletScope.show).reverse().slice(0,40).map(l=>`<tr>"],
    ["CASH_TYPES.map(t=>`<option>${t}</option>`)",
     "CASH_TYPES.filter(ownerWalletScope.business).map(t=>`<option>${t}</option>`)",3],
    ["<span>Total buckets</span><b class=\"mono\">${fmt(KPI_CashBuckets_Total())}",
     "<span>Business cash</span><b class=\"mono\">${fmt(ownerWalletScope.total(DB.cashBalances))}",2],
    ["  adjustCash(type, action, amount, note);",
     "  adjustCash(type, action, amount, note, {source:'DIRECT_CASH'});"],
    ["  saveDB(); toast(action+' '+fmt(amount)+' → '+type); render();",
     "  saveDB(); toast(action+' '+fmt(amount)+' → '+ownerWalletScope.name(type)); render();"],
    ["    const current = Number(DB.cashBalances[meta.wallet]) || 0;",
     "    if(!ownerWalletScope.visible(meta.wallet)) throw Error('Owner access required.');\n    const current = Number(DB.cashBalances[meta.wallet]) || 0;"],
    ["    return DB.cashLog",
     "    return DB.cashLog.filter(ownerWalletScope.show)"],
    ["    const entry = DB.cashLog.find((item) => item && item.id === cashLogId);",
     "    const entry = DB.cashLog.find((item) => item && item.id === cashLogId && ownerWalletScope.show(item));"],
    ["    const wallets = CASH_TYPES.map((type) => `<div class=\"card kpi teal\">",
     "    const wallets = CASH_TYPES.filter(ownerWalletScope.visible).map((type) => `<div class=\"card kpi teal\">"],
    ["    const entries = ZEZMS.desktopPresentation.newest(DB.cashLog, entry => entry.at || entry.date || 0).slice(0,100);",
     "    const entries = ZEZMS.desktopPresentation.newest(DB.cashLog.filter(ownerWalletScope.show), entry => entry.at || entry.date || 0).slice(0,100);"],
    ["            <select id=\"cbType\">${CASH_TYPES.map((type) => `<option>${esc(type)}</option>`).join('')}</select>",
     "            <select id=\"cbType\">${CASH_TYPES.filter(ownerWalletScope.visible).map((type) => `<option>${esc(type)}</option>`).join('')}</select>"],
    ["        cashBuckets: typeof KPI_CashBuckets_Total === 'function' ? KPI_CashBuckets_Total() : 0,",
     "        cashBasis: 'business-v1',\n        cashBuckets: typeof KPI_CashBuckets_Total === 'function' ? KPI_CashBuckets_Total() : 0,"],
    ["    return CASH_TYPES.map(function (wallet) {",
     "    return CASH_TYPES.filter(ownerWalletScope.business).map(function (wallet) {"],
    ["    if (paid > 0 && !purchaseOrderDraft.wallet) { toast('Select the wallet used for the supplier payment.', 'err'); return; }",
     "    if (paid > 0 && (!purchaseOrderDraft.wallet || ownerWalletScope.personal(purchaseOrderDraft.wallet))) { toast('Select the wallet used for the supplier payment.', 'err'); return; }"],
    ["async function logout(){ZEZMS.bnplUndertaking?.clearForm();",
     "async function logout(){ZEZMS.bnplUndertaking?.clearForm();\n  if(ownerWalletScope.owner()){\n    closeModal();\n    document.getElementById('viewRoot')?.replaceChildren();\n  }\n  "],
    ["function can(action){const a=ROLES[role()]",
     "function can(action){if(action==='EXPORT_BACKUP')return ownerWalletScope.owner();const a=ROLES[role()]"],
    ["      +'<div class=\"statline\"><span>Cash Balance</span><b>'+money(fin.cashBalance)+'</b></div>'",
     "      +'<div class=\"statline\"><span>Business cash</span><b>'+money(ownerWalletScope.total(DB.cashBalances))+'</b></div>'"],
    ["    var b=db.cashBalances||{},h=num(b['Cash in Hand']),bank=num(b['Bank Savings']),m=num(b.MOMO),o=num(b.Others);\n    return{hand:round2(h),bank:round2(bank),momo:round2(m),others:round2(o),operating:round2(h+bank+m),all:round2(h+bank+m+o)};",
     "    var b=db.cashBalances||{},h=num(b['Cash in Hand']),bank=num(b['Bank Savings']),m=num(b.MOMO);\n    var operating=round2(ownerWalletScope.total(b));\n    return{hand:round2(h),bank:round2(bank),momo:round2(m),operating:operating,all:operating,\n      business:ownerWalletScope.keys(b).map(function(k){return {name:ownerWalletScope.name(k),value:round2(num(b[k])),role:'Business operating cash'};})};"],
    ["    var wallets=Object.create(null);['Cash in Hand','Bank Savings','MOMO','Others'].forEach(function(n){wallets[n]={wallet:n,cashIn:0,cashOut:0,net:0,count:0};});",
     "    var wallets=Object.create(null);ownerWalletScope.keys(db.cashBalances).forEach(function(n){wallets[n]={wallet:n,cashIn:0,cashOut:0,net:0,count:0};});"],
    ["    list(db.cashLog).forEach(function(e){",
     "    list(db.cashLog).forEach(function(e){\n      if(ownerWalletScope.sensitive(e))return;"],
    ["    var business=['Cash in Hand','Bank Savings','MOMO'].map(function(k){return wallets[k];}),bi=business.reduce(function(s,r){return s+r.cashIn;},0),bo=business.reduce(function(s,r){return s+r.cashOut;},0),o=wallets.Others;",
     "    var business=Object.keys(wallets).map(function(k){return wallets[k];}),bi=business.reduce(function(s,r){return s+r.cashIn;},0),bo=business.reduce(function(s,r){return s+r.cashOut;},0);"],
    ["    return{rows:Object.keys(wallets).map(function(k){return wallets[k];}),movements:movements,businessIn:round2(bi),businessOut:round2(bo),businessNet:round2(bi-bo),othersNet:round2(o.net)};",
     "    return{rows:Object.keys(wallets).map(function(k){return wallets[k];}),movements:movements,businessIn:round2(bi),businessOut:round2(bo),businessNet:round2(bi-bo)};"],
    ["    return[\n      {name:'Cash in Hand',value:m.wallets.hand,role:'Business operating cash'},\n      {name:'Bank Savings',value:m.wallets.bank,role:'Business operating cash'},\n      {name:'MOMO',value:m.wallets.momo,role:'Business operating cash'},\n      {name:'Others',value:m.wallets.others,role:'Separate personal wallet'}\n    ].map(function(r){var state=r.name==='Others'&&r.value<0?'<span class=\"badge bad\">Overdraft active</span>':r.value===0?'<span class=\"badge warn\">Zero</span>':'<span class=\"badge ok\">Available</span>';return'<tr><td><b>'+esc(r.name)+'</b></td><td>'+esc(r.role)+'</td><td class=\"num mono '+(r.value<0?'wc-negative':'')+'\">'+money(r.value)+'</td><td>'+state+'</td></tr>';}).join('');",
     "    return m.wallets.business.map(function(r){var state=r.value===0?'<span class=\"badge warn\">Zero</span>':'<span class=\"badge ok\">Available</span>';return'<tr><td><b>'+esc(r.name)+'</b></td><td>'+esc(r.role)+'</td><td class=\"num mono '+(r.value<0?'wc-negative':'')+'\">'+money(r.value)+'</td><td>'+state+'</td></tr>';}).join('');"],
    ["  function movementSummaryRows(m){return['Cash in Hand','Bank Savings','MOMO','Others'].map(function(n){var r=m.movement.rows.find(function(x){return x.wallet===n;})||{cashIn:0,cashOut:0,net:0,count:0};return'<tr><td><b>'+esc(n)+'</b></td><td class=\"num\">'+money(r.cashIn)+'</td><td class=\"num\">'+money(r.cashOut)+'</td><td class=\"num '+(r.net<0?'wc-negative':'')+'\">'+money(r.net)+'</td><td class=\"num\">'+r.count+'</td></tr>';}).join('');}",
     "  function movementSummaryRows(m){returnm.movement.rows.map(function(row){return row.wallet;}).map(function(n){var r=m.movement.rows.find(function(x){return x.wallet===n;})||{cashIn:0,cashOut:0,net:0,count:0};return'<tr><td><b>'+esc(ownerWalletScope.name(n))+'</b></td><td class=\"num\">'+money(r.cashIn)+'</td><td class=\"num\">'+money(r.cashOut)+'</td><td class=\"num '+(r.net<0?'wc-negative':'')+'\">'+money(r.net)+'</td><td class=\"num\">'+r.count+'</td></tr>';}).join('');}"],
    ["    if(m.wallets.others<0)a.push('<b>Others</b> currently has a negative balance of <b>'+money(Math.abs(m.wallets.others))+'</b>. It remains separate from business operating-cash coverage.');",
     "    // The cash page handles personal overdrafts separately."],
    [",oc=m.wallets.others<0?' wc-negative':'';",
     "; /* business wallets only */"],
    ["      +'<div class=\"card\" style=\"margin-top:12px\"><p class=\"muted\" style=\"margin:0\"><b>Important cash treatment:</b> Business Operating Cash = Cash in Hand + Bank Savings + MOMO. <b>Others</b> keeps its existing name and is shown separately because it contains personal earnings and personal expenses. The existing Dashboard Cash Buckets formula is unchanged. <b>Internal wallet transfers</b> move existing cash between wallets; they are excluded from Business Cash In, Business Cash Out and Business Net Cash Movement.</p></div>'",
     "      +'<div class=\"card\" style=\"margin-top:12px\"><p class=\"muted\" style=\"margin:0\">Operating cash includes all business wallets. The movement summary excludes wallet transfers and owner financing.</p></div>'"],
    ["Hand + Bank + MOMO</div></div><div class=\"card kpi\"><div class=\"sub\">Others</div><div class=\"val'+oc+'\">'+money(m.wallets.others)+'</div><div class=\"sub\">'+(m.wallets.others<0?'Overdraft active':'Separate personal wallet')+'</div></div><div class=\"card kpi\"><div class=\"sub\">",
     "All business wallets</div></div><div class=\"card kpi\"><div class=\"sub\">"],
    ["All four wallet balances combined",
     "Total business wallet balances"],
    ["<div class=\"card kpi\"><div class=\"sub\">Others Net Movement</div><div class=\"val'+(m.movement.othersNet<0?' wc-negative':'')+'\">'+money(m.movement.othersNet)+'</div><div class=\"sub\">Shown separately</div></div></div><h3 style=\"margin-top:16px\">Movement by Wallet",
     "</div><h3 style=\"margin-top:16px\">Movement by business wallet"],
    ["Business Operating Cash and excludes Others.",
     "available business balances only."],
    ["The only operational change in this release is the explicitly approved ability for the wallet named <b>Others</b> to carry a negative balance.",
     "Only business cash is included here."],
    ["    try{if(typeof viewCash!=='function'||viewCash.__wcOthersWrapped)return;var base=viewCash,wrapped=function(){var h=base.apply(this,arguments);return'<div class=\"card\" style=\"margin-bottom:12px;border-color:#38bdf8\"><b>Others overdraft:</b> the wallet name remains <b>Others</b>. Direct deductions and expenses may take it below zero; later additions automatically reduce the negative balance. Cash in Hand, Bank Savings and MOMO still require sufficient balance.</div>'+h;};wrapped.__wcOthersWrapped=true;viewCash=wrapped;window.viewCash=wrapped;}catch(_){}",
     "    try{if(typeof viewCash!=='function'||viewCash.__wcOthersWrapped)return;var base=viewCash,wrapped=function(){var h=base.apply(this,arguments);return h;};wrapped.__wcOthersWrapped=true;viewCash=wrapped;window.viewCash=wrapped;}catch(_){}"],
    ["return wallets.filter((wallet) => typeof wallet === 'string' && wallet.trim());",
     "return wallets.filter((wallet) => typeof wallet === 'string' && wallet.trim() && ownerWalletScope.business(wallet));",2],
    ["    if (!receipt || !receipt.cashBucket) return;",
     "    if (!receipt || !receipt.cashBucket || !ownerWalletScope.visible(receipt.cashBucket)) return;"],
    ["    const wallet = cashEntry && walletList().includes(rawWallet) ? rawWallet : '';",
     "    const wallet = cashEntry && (walletList().includes(rawWallet) || (ownerWalletScope.personal(rawWallet) && ownerWalletScope.owner())) ? rawWallet : '';"],
    ["      wallet = walletList().includes(recordedWallet) ? recordedWallet : '';",
     "      wallet = (walletList().includes(recordedWallet) || (ownerWalletScope.personal(recordedWallet) && ownerWalletScope.owner())) ? recordedWallet : '';"],
    ["  const MANAGER_ACTIONS = new Set(['LOGIN', 'SALE_OUT', 'VIEW_RECEIPTS', 'VIEW_DEPOSITS', 'MANAGE_DEPOSITS', 'MANAGE_DOCUMENTS', 'EXPORT_BACKUP', 'NORMAL_SYNC', 'PRICE_ADJUSTMENT']);",
     "  const MANAGER_ACTIONS = new Set(['LOGIN', 'SALE_OUT', 'VIEW_RECEIPTS', 'VIEW_DEPOSITS', 'MANAGE_DEPOSITS', 'MANAGE_DOCUMENTS', 'NORMAL_SYNC', 'PRICE_ADJUSTMENT']);"],
    ["    const backupButtons = backup\n      ? '<button class=\"btn\" onclick=\"backupNow()\">⬇ Local Backup</button>'\n        + '<button class=\"btn ghost\" onclick=\"connectGoogleDrive()\">🔗 Connect Google Drive</button>'\n        + '<button class=\"btn ghost\" onclick=\"uploadCloudBackup()\">☁ Upload to Drive</button>'\n        + '<button class=\"btn ghost\" onclick=\"refreshCloudBackups()\">↻ Refresh cloud list</button>'\n      : '<p class=\"muted\">Backup service is still loading.</p>';",
     "    const backupButtons = '<span class=\"muted\">Only the owner can download a full backup.</span>';"],
    ["      + '<div class=\"card\"><h3>Normal Backup</h3><p class=\"muted\" style=\"font-size:12px\">Create and manage ordinary safety backups. Restoring, importing, or replacing data is Owner/Admin controlled.</p>'",
     "      + '<div class=\"card\"><h3>Backups</h3>'"],
    ["      'saveBiz', 'savePINs', 'resetAll', 'importDB', 'importExcelWorkbook', 'restoreFromLocal', 'restoreCloudBackupAt', 'saveBackupSettings',",
     "      'backupNow', 'uploadCloudBackup', 'downloadCloudBackupAt', 'refreshCloudBackups', 'saveBiz', 'savePINs', 'resetAll', 'importDB', 'importExcelWorkbook', 'restoreFromLocal', 'restoreCloudBackupAt', 'saveBackupSettings',"],
    ["return isManager() ? MANAGER_ACTIONS.has",
     "if(String(action).toUpperCase()==='EXPORT_BACKUP')return ownerWalletScope.owner();\n        return isManager() ? MANAGER_ACTIONS.has"],
    ["    list(data.cashLog).forEach(function (entry, index) {",
     "    list(data.cashLog).forEach(function (entry, index) {\n      if(ownerWalletScope.sensitive(entry))return;"],
    ["    var wallets = data.cashBalances && typeof data.cashBalances === 'object' ? data.cashBalances : {};",
     "    var wallets = Object.fromEntries(ownerWalletScope.keys(data.cashBalances).map(k=>[k,data.cashBalances[k]]));"],
    ["Current Position · all cash buckets",
     "Current Position · business wallets"],
    ["    return { sales:model.currentMonth.sales, grossProfit:model.currentMonth.grossProfit, grossMargin:model.currentMonth.grossMargin, operatingCash:wc ? wc.wallets.operating : null, others:wc ? wc.wallets.others : (positions.wallets||{}).Others, debtors:wc ? wc.receivables : positions.debtors, creditors:wc ? wc.payables : positions.creditors, deposits:wc ? wc.deposits : positions.deposits, inventoryCapital:wc ? wc.inventory.value : positions.inventoryCapital, workingCapital:wc ? wc.netOperatingWorkingCapital : null, liquidity:wc ? wc.obligationsCoverage : null, openCommitments:wc ? wc.openPO.value : positions.openPO };",
     "    return { sales:model.currentMonth.sales, grossProfit:model.currentMonth.grossProfit, grossMargin:model.currentMonth.grossMargin, operatingCash:wc ? wc.wallets.operating : null, others:null, debtors:wc ? wc.receivables : positions.debtors, creditors:wc ? wc.payables : positions.creditors, deposits:wc ? wc.deposits : positions.deposits, inventoryCapital:wc ? wc.inventory.value : positions.inventoryCapital, workingCapital:wc ? wc.netOperatingWorkingCapital : null, liquidity:wc ? wc.obligationsCoverage : null, openCommitments:wc ? wc.openPO.value : positions.openPO };"],
    ["    var cash=valueOrNull(snap,'cashBuckets');if(cash==null){var liquid=valueOrNull(snap,'liquidCash');cash=liquid!=null?liquid-cr-debt+creditors+deposits:['Cash in Hand','Bank Savings','MOMO','Others'].reduce(function(sum,name){return sum+n((data.cashBalances||{})[name]);},0);}\n    var liquidCash=valueOrNull(snap,'liquidCash');if(liquidCash==null)liquidCash=(cr+debt+cash)-(creditors+deposits);var zakaat=valueOrNull(snap,'zakaat');if(zakaat==null)zakaat=liquidCash/40;",
     "    var cash=ownerWalletScope.total(data.cashBalances);\n    var liquidCash=(cr+debt+cash)-(creditors+deposits),zakaat=liquidCash/40;"],
    ["      {k:'Cash Buckets',v:value(position.cashBuckets),c:'green',s:subtitle},",
     "      {k:'Business Cash',v:value(position.cashBuckets),c:'green',s:subtitle},"],
    ["    var data=db(),cashTypes=['Cash in Hand','Bank Savings','MOMO','Others'];",
     "    var data=db(),cashTypes=ownerWalletScope.keys(data.cashBalances);"],
    ["<h3>Cash wallets</h3>'+cashTypes.map",
     "<h3>Business wallets</h3>'+cashTypes.map"],
    ["    ['Cash Buckets',money(position.cashBuckets),'Current / as-of '+snapshotDate(position)+'. Not accumulated as a flow.'],",
     "    ['Business Cash',money(position.cashBuckets),'Current / as-of '+snapshotDate(position)+'. Not accumulated as a flow.'],"],
    ["  function walletTransferPdfFact(){var seen=Object.create(null),count=0;list(database().cashLog).forEach(function(entry){var meta=(entry&&entry.meta)||{},id=clean(entry&&(entry.transferId||meta.transferId));if(id&&!seen[id]&&(meta.source==='WALLET_TRANSFER_R67K'||String(entry.type||'').indexOf('WALLET_TRANSFER_')===0)){seen[id]=true;count+=1;}});return ['Internal wallet transfers',qty(count),'Internal wallet transfers move existing cash between Cash in Hand, Bank Savings, MOMO and Others. They do not represent new business inflow or business expenditure.'];}",
     "  function walletTransferPdfFact(){var seen=Object.create(null),count=0;list(database().cashLog).forEach(function(entry){var meta=(entry&&entry.meta)||{},id=clean(entry&&(entry.transferId||meta.transferId));if(!ownerWalletScope.sensitive(entry)&&id&&!seen[id]&&(meta.source==='WALLET_TRANSFER_R67K'||String(entry.type||'').indexOf('WALLET_TRANSFER_')===0)){seen[id]=true;count+=1;}});return ['Internal wallet transfers',qty(count),'Internal wallet transfers move existing cash between business wallets. They do not represent new business inflow or business expenditure.'];}"],
    ["      else if (entry.note) source = entry.note;",
     "      else if (ownerWalletScope.movement(entry)) source=ownerWalletScope.movement(entry);\n      else if (entry.note) source = entry.note;"],
    ["    var to = String(request && request.toWallet || '').trim();",
     "    var to = String(request && request.toWallet || '').trim();\n    if(!ownerWalletScope.visible(from)||!ownerWalletScope.visible(to))throw Error('Choose a business wallet.');"],
    ["    if (entries.length !== 2) throw new Error('This wallet transfer is incomplete and cannot be reversed safely.');",
     "    if(!entries.every(ownerWalletScope.show))throw Error('Owner access required.');\n    if (entries.length !== 2) throw new Error('This wallet transfer is incomplete and cannot be reversed safely.');"],
    ["  function externalCashEntries(entries) { return (Array.isArray(entries) ? entries : []).filter(function (entry) { return !isTransfer(entry); }); }",
     "  function externalCashEntries(entries) { return (Array.isArray(entries) ? entries : []).filter(function (entry) { return !ownerWalletScope.sensitive(entry) && !isTransfer(entry); }); }"],
    ["    var rows = cashLog().filter(isTransfer).filter(function (entry) {",
     "    var rows = cashLog().filter(isTransfer).filter(ownerWalletScope.show).filter(function (entry) {"],
    ["<b>Wallet Transfer</b>",
     "<b>' + esc(ownerWalletScope.movement(entry)||'Wallet Transfer') + '</b>"],
    ["esc(from) + ' → ' + esc(to)",
     "esc(ownerWalletScope.name(from)) + ' → ' + esc(ownerWalletScope.name(to))"],
    ["Internal transfers move existing cash between wallets. They do not create business cash inflow, outflow, sales, expenses or profit.",
     "Transfers between business wallets leave total business cash unchanged. Contributions and drawings change business cash and leave profit unchanged."],
    ["      var preview = 'Transfer ₵' + (typeof window.fmtN === 'function' ? window.fmtN(Number(request.amount)) : Number(request.amount).toFixed(2)) + '?\\n\\nFROM: ' + request.fromWallet + '\\nTO: ' + request.toWallet + '\\n\\nThis will move existing cash between wallets and will not change total cash.';",
     "      var preview = 'Transfer ₵' + (typeof window.fmtN === 'function' ? window.fmtN(Number(request.amount)) : Number(request.amount).toFixed(2)) + '?\\n\\n' + ownerWalletScope.transferMessage(request);"],
    ["      if (!isTransfer(entry)) return inherited.apply(this, arguments);",
     "      if(!ownerWalletScope.show(entry))return false;\n      if (!isTransfer(entry)) return inherited.apply(this, arguments);"],
    ["totalCash: totalCash, isTransfer: isTransfer, externalCashEntries: externalCashEntries, transferEntries: transferEntries",
     "totalCash: function(){return ownerWalletScope.total(cashBalances());}, isTransfer: isTransfer, externalCashEntries: externalCashEntries, transferEntries: function(id){return transferEntries(id).filter(ownerWalletScope.show);}"],
    ["  function isOwner() { return role() === 'OWNER'; }",
     "  function isOwner() { return ownerWalletScope.owner(); }"],
    ["  function all() { return ensureRegistry().wallets.slice(); }",
     "  function all() { return ensureRegistry().wallets.filter(w=>ownerWalletScope.visible(w.balanceKey)); }"],
    ["  function label(balanceKey) { const wallet = getByKey(balanceKey); return wallet ? wallet.displayName : String(balanceKey || ''); }",
     "  function label(balanceKey) { if(!ownerWalletScope.visible(balanceKey))return 'Restricted'; const wallet = getByKey(balanceKey); return wallet ? wallet.displayName : String(balanceKey || ''); }"],
    ["  function keyFromSelection(selection, activeOnly) {",
     "  function keyFromSelection(selection, activeOnly, manual) {"],
    ["    const wallet = all().find(function (item) { return item.balanceKey === value || normalizeName(item.displayName).toLowerCase() === normalizeName(value).toLowerCase(); });",
     "    const available=all();\n    const wallet = available.find(w=>w.balanceKey===value) || available.find(function (item) { return item.balanceKey === value || normalizeName(item.displayName).toLowerCase() === normalizeName(value).toLowerCase(); });"],
    ["    if (!wallet || (activeOnly !== false && wallet.status !== ACTIVE)) return '';",
     "    if (!wallet || (ownerWalletScope.personal(wallet.balanceKey) && !(manual===true && ownerWalletScope.owner())) || (activeOnly !== false && wallet.status !== ACTIVE)) return '';"],
    ["  function totalCash() { return Object.keys(balances()).reduce(function (total, key) { return total + (Number(balances()[key]) || 0); }, 0); }",
     "  function totalCash() { return ownerWalletScope.total(balances()); }"],
    ["    const list = config.includeArchived ? all() : active();",
     "    const list = (config.includeArchived ? all() : active()).filter(w=>ownerWalletScope.business(w.balanceKey) || (config.manual===true && ownerWalletScope.owner()));"],
    ["      return start + selectorOptions({ selected: selected || (selectedMatch ? selectedMatch[1] : ''), placeholder: placeholder }) + end;",
     "      return start + selectorOptions({ manual:ownerWalletScope.manual(id), selected: selected || (selectedMatch ? selectedMatch[1] : ''), placeholder: placeholder }) + end;"],
    ["      return '<tr><td><b>' + esc(wallet.displayName) + '</b></td><td class=\"mono right\">' + esc(typeof window.fmtN === 'function' ? window.fmtN(balance) : balance.toFixed(2)) + '</td><td><span class=\"badge ' + (wallet.status === ACTIVE ? 'ok' : 'warn') + '\">' + esc(wallet.status) + '</span></td><td>' + action + '</td></tr>';",
     "      return '<tr><td><b>' + esc(wallet.displayName) + '</b><div class=\"muted\">' + (ownerWalletScope.personal(wallet.balanceKey)?'Personal · Owner only':'Business') + '</div></td><td class=\"mono right\">' + esc(typeof window.fmtN === 'function' ? window.fmtN(balance) : balance.toFixed(2)) + '</td><td><span class=\"badge ' + (wallet.status === ACTIVE ? 'ok' : 'warn') + '\">' + esc(wallet.status) + '</span></td><td>' + action + '</td></tr>';"],
    ["          const wallet = getByKey(option.value);",
     "          if(ownerWalletScope.personal(option.value) && (!ownerWalletScope.manual(select.id)||!ownerWalletScope.owner())){option.remove();return;}\n          const wallet = getByKey(option.value);"],
    ["        const from = keyFromSelection((document.getElementById('cbType') || {}).value, true);",
     "        const from = keyFromSelection((document.getElementById('cbType') || {}).value, true, true);"],
    ["        const to = keyFromSelection((document.getElementById('cbTransferTo') || {}).value, true);",
     "        const to = keyFromSelection((document.getElementById('cbTransferTo') || {}).value, true, true);"],
    ["        const from = keyFromSelection(request && request.fromWallet, true);",
     "        const from = keyFromSelection(request && request.fromWallet, true, true);"],
    ["        const to = keyFromSelection(request && request.toWallet, true);",
     "        const to = keyFromSelection(request && request.toWallet, true, true);"],
    ["        const walletKey = keyFromSelection(key, true);",
     "        const walletKey = keyFromSelection(key, true, ['DIRECT_CASH','PURCHASE_ORDER_EDIT_REVERSAL','PURCHASE_ORDER_CANCEL'].includes(arguments[4]?.source));"],
    ["ensureRegistry: ensureRegistry, all: all",
     "ensureRegistry: function(){const state=ensureRegistry();return {changed:state.changed,wallets:state.wallets.filter(w=>ownerWalletScope.visible(w.balanceKey))};}, all: all"],
    ["  queueSeedSave();",
     "  queueSeedSave();\n  for(const name of ['backupNow','uploadCloudBackup','downloadCloudBackupAt','refreshCloudBackups']){\n    if(typeof window[name]==='function') window[name]=ownerWalletScope.guardBackup(window[name]);\n    const api=window.ZEZMS.backup;\n    if(typeof api?.[name]==='function' && !Object.isFrozen(api)) api[name]=ownerWalletScope.guardBackup(api[name]);\n  }\n  const adapters=window.ZEZMS.backup?.adapters;\n  for(const [obj,method] of [[adapters?.browserDownload,'backup'],[adapters?.googleDrive,'download'],[adapters?.googleDrive,'upload']]){\n    if(typeof obj?.[method]==='function' && !Object.isFrozen(obj))obj[method]=ownerWalletScope.guardBackup(obj[method]);\n  }"],
    ["  function cashEntry(id) { return list(db().cashLog).find(function (item) { return item && item.id === id; }) || null; }",
     "  function cashEntry(id) { return list(db().cashLog).find(function (item) { return item && item.id === id && ownerWalletScope.show(item); }) || null; }"],
    ["        + '<div class=\"val mono\">' + esc(currency(amount)) + '</div></div>';",
     "        + (ownerWalletScope.personal(wallet.balanceKey)?'<div class=\"sub\" style=\"color:#fcd38d\">Personal · Owner only</div>':'')\n        + '<div class=\"val mono\">' + esc(currency(amount)) + '</div></div>';"],
    ["Display order is saved only on this device. Balances and wallet records are unchanged.",
     "' + (ownerWalletScope.owner()?'Use Add or Deduct on the personal wallet for salary and private spending. Use Transfer for contributions and drawings.':'Business wallets') + '"],
    ["  function balance(key) { return number((database().cashBalances || {})[key]); }",
     "  function balance(key) { return ownerWalletScope.visible(key) ? number((database().cashBalances || {})[key]) : NaN; }"],
    ["      return start + api.selectorOptions({ selected: selected, placeholder: placeholder }) + end;",
     "      return start + api.selectorOptions({ manual:ownerWalletScope.manual(controlId), selected: selected, placeholder: placeholder }) + end;"],
    ["    const key = activeKey(raw);\n    if (!key && required) throw new Error('Choose an active cash wallet.');",
     "    const key = ownerWalletScope.manual(controlId) ? cashWallets()?.keyFromSelection(raw,true,true) : activeKey(raw);\n    if (!key && required) throw new Error('Choose an active cash wallet.');"],
    ["      if (!wallet || !String(wallet.balanceKey || '').trim() || used[String(wallet.balanceKey)]) return;",
     "      if (!wallet || ownerWalletScope.personal(wallet.balanceKey) || !String(wallet.balanceKey || '').trim() || used[String(wallet.balanceKey)]) return;"],
    ["    Object.keys(balances).forEach(function (key, index) {",
     "    ownerWalletScope.keys(balances).forEach(function (key, index) {"],
    ["      if (!entry) return false;\n      var date = new Date(movementDate(entry));",
     "      if (!entry || ownerWalletScope.personal(movementWallet(entry)) || (ownerWalletScope.sensitive(entry)&&(!ownerWalletScope.movement(entry)||!movementWallet(entry)))) return false;\n      var date = new Date(movementDate(entry));"],
    ["        balanceAfter:finite(entry.after != null ? entry.after : entry.balanceAfter), source:text(meta.source || entry.source || entry.note || meta.note || '—'),",
     "        balanceAfter:finite(entry.after != null ? entry.after : entry.balanceAfter), source:ownerWalletScope.movement(entry)||text(meta.source || entry.source || entry.note || meta.note || '—'),"],
    ["Total cash buckets",
     "Total business cash",2],
    ["    pdf.paragraph('Wallet names are current display metadata. Amounts come only from immutable cash balance keys in DB.cashBalances. Registered archived wallets and legacy balance keys are retained in this read-only report.', { size:8.6, after:7 });",
     "    pdf.paragraph('Business wallets only. Transfers across the ownership boundary show the business side as a contribution or drawing.', { size:8.6, after:7 });"],
    ["    'cash buckets': 'cash-buckets',",
     "    'cash buckets': 'cash-buckets',\n    'business cash': 'cash-buckets',"],
    ["    const editingOrder = editingPurchaseOrderId ? findPurchaseOrder(editingPurchaseOrderId) : null;\n    if (editingPurchaseOrderId && (!editingOrder || editingOrder.status !== OPEN)) {",
     "    const editingOrder = editingPurchaseOrderId ? findPurchaseOrder(editingPurchaseOrderId) : null;\n    if(!ownerWalletScope.show(editingOrder)){toast('Ask the owner to review this existing payment.','err');return;}\n    if (editingPurchaseOrderId && (!editingOrder || editingOrder.status !== OPEN)) {"],
    ["    if (order.status !== OPEN) { toast('Only an open purchase order can be cancelled.', 'warn'); return; }",
     "    if(!ownerWalletScope.show(order)){toast('Ask the owner to review this existing payment.','err');return;}\n    if (order.status !== OPEN) { toast('Only an open purchase order can be cancelled.', 'warn'); return; }"],
    ["    if (linked && !active(linked)) { notice('The linked cash entry is no longer active; use the established undo/repost workflow.', 'err'); return false; }",
     "    if ((linkedCashId && !linked) || !ownerWalletScope.show(record) || (linked && !active(linked))) { notice('The linked cash entry is no longer active; use the established undo/repost workflow.', 'err'); return false; }"],
    ["check(transaction&&core.active(transaction),'Payment not found or already reversed.');",
     "check(transaction&&ownerWalletScope.show(transaction)&&core.active(transaction),'Payment unavailable or already reversed.');"],
    ["    if (voided(transaction)) throw Error('This deposit has already been cancelled.');",
     "    if(!ownerWalletScope.show(transaction))throw Error('Ask the owner to review this deposit.');\n    if (voided(transaction)) throw Error('This deposit has already been cancelled.');"],
    ["'All registered wallets'",
     "'All business wallets'"],
    ["          option.textContent = wallet.displayName + (wallet.status === ARCHIVED ? ' (Archived)' : '');",
     "          option.textContent = wallet.displayName + (ownerWalletScope.personal(wallet.balanceKey) ? ' · Personal' : '') + (wallet.status === ARCHIVED ? ' (Archived)' : '');"],
  ];
}

function transformOwnerWallet(html,changes){
  // Find all non-overlapping anchors before splicing. Join the large shell once.
  const spans=[];
  for(const [before,after,count=1] of changes){
    let at=0;
    for(let i=0;i<count;i++){
      const start=html.indexOf(before,at);
      if(start<0)throw Error('Missing business cash anchor '+before.slice(0,100));
      at=start+before.length;
      spans.push({start,end:at,after});
    }
    if(html.indexOf(before,at)!==-1)throw Error('Duplicate business cash anchor '+before.slice(0,100));
  }
  let at=0;
  const out=[];
  for(const {start,end,after} of spans.sort((a,b)=>a.start-b.start)){
    if(start<at)throw Error('Overlapping business cash anchors '+after.slice(0,100));
    out.push(html.slice(at,start),after);
    at=end;
  }
  out.push(html.slice(at));
  return out.join('');
}
function withoutOwnerWallet(html){
  return html.includes('const ownerWalletScope = (function createOwnerWalletScope(')
    ?transformOwnerWallet(html,edits().reverse().map(([a,b,n])=>[b,a,n])):html;
}
module.exports={edits,navigationEdits,transformOwnerWallet,withoutOwnerWallet,createOwnerWalletScope,ownerFinancing};
