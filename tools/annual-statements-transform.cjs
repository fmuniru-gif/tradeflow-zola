'use strict';
const {annualLedger}=require('./annual-ledger.cjs');
const {annualExports}=require('./annual-exports.cjs');

// Install only in the existing Owner/Admin statement closure. The accounting
// file belongs to this business on this browser, outside localStorage and M4.
function installAnnual(L,outputs,allowed) {
  const X=outputs(L);
  const html=x=>String(x??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
  const stamp=()=>new Date().toISOString();
  const clone=x=>JSON.parse(JSON.stringify(x));
  const amount=L.amount;
  const cedi=v=>v==null?'Unavailable':'₵ '+amount(v);
  const val=v=>v==null?'':(v/100).toFixed(2);
  function access(){
    if(currentView!=='financial-statement'||!allowed()) throw Error('Sign in as Owner or Admin.');
    if(ZEZMS.syncDurability.pending()||ZEZMS.bootstrapPhaseA.pending())throw Error('Complete the interrupted save or setup first.');
    ZEZMS.db.assertCurrent(DB_KEY);
    const s=ZEZMS.cloudSync.getState(),ctx=ZEZMS.staffAuth.getContext();
    const biz=s.businessId||DB.sharedDeviceAuth?.businessId||session.businessId;
    if(!biz)throw Error('Confirm this device’s business before opening the books.');
    return {scope:JSON.stringify([biz,s.syncOwnerId||'',s.branchId||'']),staff:ctx.user.id,by:ctx.user.name||session.cashier,role:ctx.role,s};
  }
  function same(a,b){return a.scope===b.scope&&a.staff===b.staff&&a.role===b.role;}
  function storage(auth,next,revision){
    return new Promise((resolve,reject)=>{
      const req=indexedDB.open('TradeFlowAnnualBooksV1',1);
      req.onupgradeneeded=()=>req.result.createObjectStore('books');
      req.onerror=()=>reject(req.error);
      req.onsuccess=()=>{
        const db=req.result;
        const tx=db.transaction('books',next?'readwrite':'readonly'),store=tx.objectStore('books');
        const read=store.get(auth.scope);
        let result,problem;
        read.onsuccess=()=>{
          try{
            result=read.result||{format:1,scope:auth.scope,revision:0,years:{}};
            if(!same(auth,access()))throw Error('Session changed. Reopen annual accounts.');
            if(next){
              if(result.revision!==revision)throw Error('Another window saved changes. Close and reopen annual accounts.');
              result={...next,revision:revision+1};
              store.put(result,auth.scope);
            }
          }catch(e){problem=e;tx.abort();}
        };
        tx.oncomplete=()=>{db.close();resolve(result);};
        tx.onabort=()=>{db.close();reject(problem||tx.error||Error('Could not save the annual books.'));};
      };
    });
  }
  const panels=['Overview','Setup','Opening balances','Trading months','31 December','Journals & registers','Ledger & trial balance','Notes','Year-end checks'];
  const presets=[
    ['Capital introduced','cash','capital'],['Drawings or distributions','drawings','cash'],['Goods taken by owner','drawings','stock'],
    ['Equipment purchase','equipment','cash','equipment'],['Software purchase','software','cash','software'],
    ['Rent paid in advance','prepaid','cash','prepaid'],['Lease asset recognised','rou','lease','rou'],
    ['Loan received','cash','loan'],['Loan principal repaid','loan','cash'],['Interest paid','interest','cash'],
    ['Lease principal paid','shortLease','cash'],['Classify short-term loan','loan','shortLoan'],
    ['Current tax charge','tax','taxDue'],['Income tax paid','taxDue','cash'],['Tax credit','taxCredit','cash'],
    ['Unpaid expense','admin','accrual'],['Bad debt allowance','loss','allowance'],['Stock write-down','damage','provisionStock'],
    ['Expense reclassification','selling','other'],['Manual adjustment','admin','cash']
  ];
  const syncOk=s=>s.connectionState==='LIVE'&&s.queueLength===0&&s.failedCount===0&&!s.integrityWarning&&!s.lastRejected&&!s.configurationVerificationRequired&&!s.mergeWarnings?.length;
  const tab=(heads,rows)=>'<div class="ay-table"><table><thead><tr>'+heads.map(h=>'<th>'+html(h)+'</th>').join('')+'</tr></thead><tbody>'+
    rows.map(row=>'<tr>'+row.map(cell=>'<td>'+cell+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
  const btn=(action,name,primary=false,disabled=false)=>'<button type="button" class="btn '+(primary?'primary':'')+'" data-action="'+html(action)+'" '+(disabled?'disabled':'')+'>'+html(name)+'</button>';
  const field=(key,label,value='',kind='text',more='')=>'<label>'+html(label)+'<input type="'+kind+'" name="'+key+'" value="'+html(value)+'" '+more+'></label>';
  const num=(key,label,v,placeholder='')=>field(key,label,val(v),'text','inputmode="decimal" maxlength="15" autocomplete="off" placeholder="'+html(placeholder)+'"');
  const select=(key,label,options,v)=>'<label>'+html(label)+'<select name="'+key+'">'+options.map(([k,s])=>'<option value="'+html(k)+'" '+(String(v)===String(k)?'selected':'')+'>'+html(s)+'</option>').join('')+'</select></label>';
  const check=(key,label,on)=>'<label class="ay-check"><input type="checkbox" name="'+key+'" '+(on?'checked':'')+'>'+html(label)+'</label>';
  const note=(k,label,v,max=750)=>'<label>'+html(label)+'<textarea rows="3" name="'+k+'" maxlength="'+max+'">'+html(v)+'</textarea></label>';
  const grid=a=>'<div class="ay-grid">'+a.join('')+'</div>';
  const info=s=>'<p class="ay-info">'+html(s)+'</p>';
  const list=a=>'<ul>'+a.map(s=>'<li>'+html(s)+'</li>').join('')+'</ul>';
  function saveFile(data,name,mime){
    const a=document.createElement('a');
    a.href=URL.createObjectURL(data instanceof Blob?data:new Blob([data],{type:mime}));
    a.download='TradeFlow_'+name;document.body.appendChild(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(a.href),30000);
  }
  function src(y){return L.source(DB,ZEZMS.dashboardRestoration,getLatestMonth(),y);}
  // Fingerprint just the inputs used in the report, excluding the live ageing aid.
  async function fingerprint(source){
    const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify([source.months,source.end])));
    return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
  }
  async function openBooks() {
    if(document.getElementById('tfAnnual'))return;
    const auth=access(),now=new Date().getUTCFullYear();
    let file=await storage(auth),year=now,page=0,busy=false,dirty=false,active=true;
    if(!same(auth,access())||document.getElementById('tfAnnual'))return;
    const dialog=document.createElement('dialog');
    dialog.id='tfAnnual';
    dialog.setAttribute('aria-label','Annual financial statements');
    dialog.innerHTML='<style>'+
      '#tfAnnual{width:min(975px,97vw);max-width:97vw;height:92vh;height:92dvh;max-height:96dvh;box-sizing:border-box;background:#101c30;color:#edf4fc;border:1px solid #42526c;border-radius:18px;padding:0;overflow:auto;overscroll-behavior:contain;color-scheme:dark;font-size:14px;line-height:1.5}'+
      '#tfAnnual::backdrop{background:rgba(0,8,22,.8)}#tfAnnual *{box-sizing:border-box}#tfAnnual header{position:sticky;top:0;background:#101c30;border-bottom:1px solid #324059;padding:12px 17px;z-index:4;display:flex;align-items:center;gap:9px;flex-wrap:wrap}'+
      '#tfAnnual header strong{font-size:17px;flex:1}#tfAnnual header select{width:100px}#tfAnnual header label{display:flex;flex-direction:row;align-items:center}'+
      '#tfAnnual section{padding:15px 18px}#tfAnnual form{margin:0}#tfAnnual h2{font-size:20px;margin:18px 0 8px}#tfAnnual h3{margin:16px 0 6px;font-size:16px}#tfAnnual p{margin:9px 0;overflow-wrap:anywhere}'+
      '#tfAnnual .ay-grid{display:grid;gap:12px;grid-template-columns:repeat(auto-fit,minmax(min(220px,100%),1fr));margin:12px 0}#tfAnnual label{display:flex;flex-direction:column;gap:5px;min-width:0;white-space:normal;font-size:13px;color:#dce6f4}'+
      '#tfAnnual input,#tfAnnual select,#tfAnnual textarea{font-size:16px;width:100%;background:#0b1424;color:white;border:1px solid #485974;border-radius:9px;min-height:43px;padding:9px}#tfAnnual textarea{resize:vertical}'+
      '#tfAnnual .ay-check{display:flex;flex-direction:row;align-items:center;gap:12px;margin:14px 0}#tfAnnual .ay-check input{width:20px;min-width:20px}'+
      '#tfAnnual .ay-table{overflow:auto;max-height:53vh}#tfAnnual table{min-width:100%;width:auto;border-collapse:collapse;font-variant-numeric:tabular-nums;font-size:13px}#tfAnnual td,#tfAnnual th{padding:8px 10px;border-bottom:1px solid #34465f;text-align:right;white-space:nowrap}#tfAnnual td:first-child,#tfAnnual th:first-child{text-align:left}#tfAnnual td label{min-width:113px}#tfAnnual th{background:#21334d;position:sticky;top:0;z-index:1}'+
      '#tfAnnual button{white-space:normal;min-height:42px;margin:3px 5px 3px 0}#tfAnnual .ay-stat{background:#1e304a;border-radius:13px;padding:14px;overflow-wrap:anywhere}#tfAnnual .ay-stat b{display:block;color:#6ee7d6;font-size:19px}'+
      '#tfAnnual .ay-info{border-left:3px solid #24b4a2;background:#172a40;padding:10px 14px}#tfAnnual summary{cursor:pointer;font-weight:700;padding:10px 0;color:#8ae7dc}#tfAnnual .ay-warn{color:#ffd8a2}#tfAnnual #ay-msg:not(:empty){background:#20334d;color:#fafafa;padding:9px 16px;overflow-wrap:anywhere}#tfAnnual fieldset{border:0;padding:0;min-width:0;margin:0}#tfAnnual button:disabled{opacity:.5}'+
      '</style><header></header><div id="ay-msg" role="status"></div><section></section>';
    document.body.appendChild(dialog);dialog.showModal();
    const query=q=>dialog.querySelector(q),msg=s=>{query('#ay-msg').textContent=s;dialog.scrollTop=0;};
    const identity=()=>{if(!active||!same(auth,access()))throw Error('Reopen the annual accounts with the same staff account.');};
    function exit(){active=false;clearInterval(watch);dialog.close();dialog.remove();}
    const watch=setInterval(()=>{
      try{if(!allowed()||currentView!=='financial-statement'||session.sharedUserId!==auth.staff||!document.getElementById('financialStatement'))exit();}
      catch(_){exit();}
    },350);
    const discard=()=>!dirty||confirm('Leave without saving these changes?');
    dialog.oncancel=e=>{e.preventDefault();if(!busy&&discard())exit();};
    let r,base,priorBase,sourceKey,priorKey,pendingCarry=false;
    const get=y=>file.years[y]||L.empty(y);
    const owner=auth.role==='OWNER';
    const company=String(DB.business?.name||BUSINESS.name||'TradeFlow');
    const locked=y=>!!(get(y).lock||get(y+1).lock);
    const changed=()=>{dirty=true;query('#ay-msg').textContent='Unsaved changes';};
    function numbers(o,k,v){if(v.trim())o[k]=L.parse(v);else delete o[k];}
    function setupPanel(b) {
      const s=b.setup;
      return info('All amounts are in Ghana cedis. Confirm the reporting basis and ownership with your accountant. Changes here affect this annual file only.')+
        grid([field('name','Registered business name',s.name||company,'text','maxlength="95"'),
          select('profile','Registration',[['','Choose…'],...L.profiles.map(n=>[n,n])],s.profile),
          select('basis','Reporting framework',[['','Choose…'],...L.bases.map(n=>[n,n])],s.basis),
          field('prepared','Prepared by',s.prepared||auth.by,'text','maxlength="70"'),field('reviewed','Reviewed by',s.reviewed,'text','maxlength="70"'),
          num('otherNoncash','Other non-cash flow adjustments (signed)',s.otherNoncash)])+
        note('evidence','Supporting references for manual totals, corrections and non-cash adjustments',s.evidence,1500)+
        info('Use the non-cash adjustment only for documented effects outside the built-in depreciation and working capital calculations. Never use it to force a balance.')+btn('save','Save setup',true);
    }
    function openings(b){
      return info('Enter 1 January balances. Enter positive amounts for each named account, including liabilities and allowances. Enter a minus sign for a deficit. Blank means unconfirmed.')+
        btn('carry','Bring forward '+(year-1)+' closing balances',false,!r.prior.known||!!r.prior.openingSum)+
        btn('zeros','Confirm remaining blanks are zero')+
        grid(L.opening.map(k=>num(k,L.names[k],b.opening[k])))+
        '<p>Saved opening debits less credits &nbsp; <b>'+cedi(r.current.openingSum)+'</b></p>'+btn('save','Save opening balances',true);
    }
    function trading(b){
      const month=(row,i)=>'<details '+(i===0?'open':'')+'><summary>'+L.labels[i]+' &nbsp; '+html(r.current.months[i].source)+' &nbsp; / &nbsp; Sales '+cedi(r.current.months[i].sales)+'</summary>'+
        grid(['sales','cost','expenses'].map(k=>num(i+'_'+k,(k==='expenses'?'Operating expenses':L.names[k])+' · '+cedi(row[k]),b.months[i]?.[k],row[k]==null?'Unconfirmed':'Use TradeFlow')))+
        '<p>'+html(row.ref||row.source)+'</p></details>';
      return info('Leave fields blank to use TradeFlow. An entered figure replaces the corresponding monthly total for this report only. Enter 0 for confirmed inactivity. Explain overrides under Setup.')+
        info('Review net sales and costs against discounts, VAT, returns and deliveries. Do not add collections a second time. Expenses without matching line detail go to Other operating expenses.')+
        base.months.map(month).join('')+btn('save','Save monthly totals',true);
    }
    function closing(b){
      return info('These are the 31 December controls before accounting adjustments. Enter reconciled closing balances where a saved figure is missing or incorrect. Cash is checked independently against the ledger. Clear an override to use the saved close.')+
        grid(L.closing.map(k=>num(k,L.names[k]+' · saved '+cedi(base.end[k]),b.end[k],base.end[k]==null?'Unconfirmed':'Use saved close')))+
        btn('save','Save closing balances',true)+
        '<h3>Today’s outstanding debt by due date</h3>'+info('A live collection aid. These figures are excluded from historical statements. Unspecified due dates remain separate.')+
        tab(['Age','Current balance'],r.current.age.map((x,i)=>[['Not due','1–30 days overdue','31–90 days overdue','Over 90 days','Due date missing'][i],cedi(x)]));
    }
    function journals(b){
      const opts=L.codes.map(k=>[k,L.names[k]]);
      return info('Record items outside the trading totals or reclassify an existing entry. If rent was already expensed, credit Occupancy and rent instead of Cash when setting up the prepayment. Enter principal and interest separately.')+
        grid([select('preset','Entry type',presets.map(([s],i)=>[i,s]),0),field('date','Posting date',year===now?stamp().slice(0,10):year+'-12-31','date'),
          field('memo','Description, contract or reference','','text','maxlength="140"'),num('value','Amount (₵)'),select('dr','Debit',opts,'cash'),select('cr','Credit',opts,'capital'),
          field('due','Loan maturity or due date (optional)','','date')])+
        '<div id="ay-plan" hidden>'+info('Optional straight-line charge from the first selected month. Use a separate entry for each asset or shop agreement. Confirm the method and term with your accountant.')+
        check('plan','Apply this schedule',false)+grid([field('start','First charge month (YYYY-MM)',year+'-01','text','maxlength="7"'),
          field('life','Useful life or term in months','','number','min="1" max="1200"'),num('residual','Residual value',0)])+
        check('carried','Already included in opening balances. Schedule the charge only.',false)+'</div>'+
        btn('add','Post to annual books',true)+
        '<h3>Capital, assets, loans, prepayments, tax and other journals</h3>'+
        (b.entries.length?tab(['Reference','Date','Debit','Credit','Amount','Maturity','Charge','Action'],b.entries.map((e,i)=>[
          html(e.memo),html(e.date),L.names[e.dr],L.names[e.cr],amount(e.value),html(e.due||'–'),
          e.schedule?amount(L.charge(e,year)*(e.reverses?-1:1)):'–',e.reverses?'Reversal':b.entries.some(x=>x.reverses===e.id)?'Reversed':btn('reverse-'+i,'Reverse')])):'<p>No additional journals.</p>')+
        (r.current.schedules.length?tab(['Schedule','Start','Months','Cost','Residual','Year charge'],r.current.schedules.map(([m,s,n,...a])=>[html(m),html(s),n,...a.map(amount)])):'');
    }
    function ledger(m){
      return info('The ledger rebuilds from monthly sales and costs, matched expenses and annual balance movements. Trading settlements clears into cash. Counted cash is a separate check. Incomplete months are excluded from preliminary ledger totals.')+
        '<h3>Trial balance and chart of accounts</h3>'+tab(['Account','Debit','Credit'],
          [...L.codes.map(k=>[L.names[k],amount(Math.max(m.raw[k],0)),amount(Math.max(-m.raw[k],0))]),['<b>Total</b>',amount(m.dr),amount(m.cr)]])+
        '<h3>General ledger</h3>'+select('filter','Filter by account',[['','All accounts'],...Object.entries(L.names)],'')+
        '<div id="ay-postings">'+postings(m,'')+'</div>';
    }
    function postings(m,k){
      const rows=m.ledger.filter(row=>!k||row[2]===k||row[3]===k);
      return '<p>'+rows.length+' postings. Excel includes all lines.</p>'+tab(['Date','Source','Debit','Credit','₵'],rows.slice(0,400).map(([d,s,a,b,v])=>[html(d),html(s),L.names[a]||'',L.names[b]||'',amount(v)]));
    }
    function disclosures(b){
      return info('Use these notes for the approved accounting policies, amounts and explanations. Enter “Not applicable” only after review. They appear in the annual PDF.')+
        L.notes.map((name,i)=>note('n'+i,(i+1)+'. '+name,b.notes[i])).join('')+btn('save','Save notes',true);
    }
    function review(b) {
      return info('Verify each item using independent records. Sync status here covers this device only. Complete these checks for both reporting years.')+
        L.checks.map((s,i)=>check('c'+i,s,b.checks[i])).join('')+btn('save','Save confirmations',true)+
        '<h3>Accounting history</h3>'+tab(['When','By','Change'],b.trail.slice().reverse().map(t=>[html(t.at.slice(0,16)),html(t.by),html(t.action)]));
    }
    function overview(){
      const {current:m,prior:a,issues,final}=r;
      const state=final?'Closed':issues.length?issues.length+' open checks':'Ready to close';
      return grid([['Annual profit',cedi(m.profit)],['31 December cash control',cedi(m.end.cash)],['Report status',state]].map(([k,v])=>'<div class="ay-stat">'+k+'<b>'+v+'</b></div>'))+
        btn('pdf',final?'Generate annual statement':'Download draft PDF',true)+btn('excel','Export Excel')+btn('refresh','Refresh figures')+
        (owner&&!locked(year)?btn('lock','Approve and close '+year,false,!!issues.length):'')+
        (owner&&r.book.lock?btn('reopen','Reopen with reason'):'')+
        info('This browser stores the annual books separately from Live Sync. Use one trusted computer for adjustments. Back up after each session and keep the file private. Your sales, stock and wallets stay unchanged.')+
        (r.book.lock?info('Closed by '+r.book.lock.by+' on '+r.book.lock.at.slice(0,10)+'. The lock covers the annual report and its comparative. Trading can continue.'):'')+
        (issues.length?'<details open><summary class="ay-warn">Review before sign-off</summary>'+list(issues)+'</details>':'')+
        '<h3>Preview &nbsp; / &nbsp; Ghana cedis (₵)</h3>'+
        X.reports.map(([key,title],i)=>'<details '+(!i?'open':'')+'><summary>'+html(title)+'</summary>'+
          tab(['Item',year,year-1],X.compare(r,key).map(([name,x,y,strong])=>[strong?'<b>'+name+'</b>':name,amount(x),amount(y)]))+'</details>').join('')+
        '<h3>Annual books</h3>'+btn('backup','Back up annual books')+
        (owner?btn('import','Restore into empty books')+'<input hidden type="file" id="ay-file" accept=".json">':'')+
        info('The backup includes saved settings, journals and approved reports. Live trading records remain in TradeFlow. To prepare a comparative, choose '+(year-1)+' in the year selector and complete that year first.');
    }
    async function model(){
      identity();
      const y=year,book=get(y),previous=get(y-1);
      const a=src(y),b=src(y-1);
      const [ka,kb]=await Promise.all([fingerprint(a),fingerprint(b)]);
      identity();
      const c=book.lock;
      const current=L.calculate(book,c?.current||a),prior=L.calculate(previous,c?.prior||previous.lock?.current||b);
      const s=access().s,issues=[];
      if(!syncOk(s)||!navigator.onLine)issues.push('Check Live Sync on this device. '+s.queueLength+' queued and '+s.failedCount+' failed. Confirm all other devices separately.');
      if(y>=now)issues.push('The year ending 31 December '+y+' is still open.');
      for(const [m,t,k] of [[current,book,ka],[prior,previous,kb]]){
        for(const problem of m.issues)issues.push(m.year+' · '+problem);
        if(t.reviewKey!==k&&t.checks.every(x=>x)&&t.checks.length)issues.push(m.year+' · Trading figures changed after review. Recheck the source and confirmations.');
      }
      if(prior.known&&L.opening.some(k=>book.opening[k]!==prior.carried[k]))
        issues.push('The '+y+' opening balances must match '+(y-1)+' closing values.');
      if(previous.setup.name&&book.setup.name&&previous.setup.name!==book.setup.name)issues.push('Check that both years refer to the same registered business.');
      if(c&&(c.key!==ka||c.previousKey!==kb))issues.push('The trading records have changed since closing. Reopen and reconcile the annual books.');
      if(previous.lock&&previous.lock.key!==kb)issues.push('The comparative year changed after closing. Reconcile that year before sign-off.');
      return {r:{date:stamp().slice(0,16).replace('T',' '),year:y,company,current,prior,book,previous,issues,
        final:!!c&&!issues.length,closedAt:c?.at},a,b,ka,kb};
    }
    async function render(message=''){
      const data=await model();
      r=data.r;base=data.a;priorBase=data.b;sourceKey=data.ka;priorKey=data.kb;
      const years=Array.from({length:now-1999},(_,i)=>[now-i,now-i]);
      query('header').innerHTML='<strong>Annual accounts</strong>'+select('year','Year',years,year)+btn('exit','Close');
      const body=[overview,()=>setupPanel(r.book),()=>openings(r.book),()=>trading(r.book),()=>closing(r.book),
        ()=>journals(r.book),()=>ledger(r.current),()=>disclosures(r.book),()=>review(r.book)][page]();
      const disabled=locked(year)&&page!==0&&page!==6;
      query('section').innerHTML='<div>'+panels.map((s,i)=>btn('page-'+i,s,i===page)).join('')+'</div><h2>'+panels[page]+' · '+year+'</h2>'+
        (disabled?info('Figures are locked in the '+(get(year+1).lock?year+1:year)+' annual report. The Owner can reopen that report first.'):'')+
        '<form><fieldset '+(disabled?'disabled':'')+'>'+body+'</fieldset></form>';
      query('form').onsubmit=e=>e.preventDefault();
      pendingCarry=false;dirty=false;msg(message);
    }
    async function persist(next){
      identity();
      file=await storage(auth,next,file.revision);
      identity();
    }
    async function edit(action){
      identity();
      if(locked(year)&&action!=='reopen')throw Error('This period is locked.');
      const next=clone(file),b=next.years[year]=clone(get(year)),form=query('form');
      const value=k=>form.elements.namedItem(k).value.trim();
      const checked=k=>form.elements.namedItem(k).checked;
      const at=stamp(),by=auth.by;
      let reason=panels[page]+' saved';
      if(action==='lock'){
        if(!owner||r.issues.length||dirty)throw Error('Finish the checks first.');
        if(!confirm('Lock '+year+' and its comparative for reporting? This leaves trading and Live Sync running.'))return;
        const d=await model();
        if(d.r.issues.length||d.ka!==sourceKey||d.kb!==priorKey||!syncOk(access().s))throw Error('Records changed. Refresh and review before closing.');
        b.lock={at,by,key:sourceKey,previousKey:priorKey,current:base,prior:priorBase};
        reason='Annual accounts closed';
      }else if(action==='reopen'){
        if(!owner||!b.lock||get(year+1).lock)throw Error('Reopen the most recent linked report first.');
        const why=prompt('Reason for reopening the closed report');
        if(!why?.trim())return;
        b.archive=b.archive||[];
        const {archive,...snapshot}=b;
        archive.push({snapshot,comparative:get(year-1).setup,reason:why.trim(),at,by});
        delete b.lock;
        reason='Reopened · '+why.trim();
      }else if(action.startsWith('reverse-')){
        const e=b.entries[Number(action.slice(8))];
        if(!e||e.reverses||b.entries.some(x=>x.reverses===e.id))throw Error('This entry cannot be reversed.');
        if(!confirm('Reverse '+e.memo+' in the annual books?'))return;
        b.entries.push({...e,id:crypto.randomUUID(),reverses:e.id,at,by,dr:e.cr,cr:e.dr,memo:'Reverse '+e.memo});
        reason='Reversed '+e.id;
      }else if(action==='add'){
        const type=presets[Number(value('preset'))];
        const e={id:crypto.randomUUID(),at,by,date:value('date'),value:L.parse(value('value')),dr:value('dr'),cr:value('cr'),memo:value('memo'),due:value('due')};
        if(type[3]&&checked('plan')){
          if(e.dr!==type[3])throw Error('The scheduled debit must match the selected asset or prepayment.');
          Object.assign(e,{schedule:type[3],life:Number(value('life')),residual:L.parse(value('residual')),start:value('start'),carried:checked('carried')});
        }
        L.validateEntry(e,year);
        if(b.entries.some(x=>x.memo===e.memo&&x.date===e.date&&x.value===e.value&&x.dr===e.dr&&x.cr===e.cr&&!b.entries.some(t=>t.reverses===x.id)))throw Error('Already posted. Use a unique reference for separate transactions.');
        b.entries.push(e);reason='Posted '+e.memo;
      }else if(action==='save'){
        if(page===1){
          for(const k of ['name','profile','basis','prepared','reviewed','evidence'])b.setup[k]=value(k);
          numbers(b.setup,'otherNoncash',value('otherNoncash'));
        }else if(page===2||page===4){
          if(page===2&&pendingCarry){
            for(const e of get(year-1).entries){
              const origin=e.origin||e.id;
              if(!e.schedule||e.reverses||get(year-1).entries.some(x=>x.reverses===e.id)||!L.charge(e,year)||
                b.entries.some(x=>x.origin===origin||x.schedule&&x.start===e.start&&x.value===e.value&&x.memo===e.memo))continue;
              b.entries.push({...e,at,by,id:crypto.randomUUID(),date:year+'-01-01',origin,carried:true});
            }
          }
          for(const k of page===2?L.opening:L.closing)numbers(page===2?b.opening:b.end,k,value(k));
        }else if(page===3){
          b.months={};
          for(let i=0;i<12;i++){
            const fields={};
            for(const k of ['sales','cost','expenses'])numbers(fields,k,value(i+'_'+k));
            if(Object.keys(fields).length)b.months[i]=fields;
          }
        }else if(page===7)L.notes.forEach((_,i)=>b.notes[i]=value('n'+i));
        else if(page===8){
          if(sourceKey!==await fingerprint(src(year)))throw Error('Source changed. Reopen this page to review the new figures.');
          b.checks=L.checks.map((_,i)=>checked('c'+i));b.reviewKey=sourceKey;
        }else return;
      }else return;
      if(action!=='lock'&&page!==8){b.checks=[];delete b.reviewKey;}
      b.trail.push({at,by,action:reason});
      L.calculate(b,base);
      await persist(next);
      await render(reason+'. Saved on this browser.');
    }
    async function restore(input){
      if(!owner||Object.keys(file.years).length)throw Error('Restore needs an empty annual file for this business. Existing books were preserved.');
      if(!input||input.size>8000000)throw Error('Choose a valid annual backup smaller than 8 MB.');
      const data=JSON.parse(await input.text());
      identity();
      if(data.scope!==auth.scope||data.format!==1||!data.years||Array.isArray(data.years)||typeof data.years!=='object')throw Error('This is not an annual backup for the active business.');
      for(const [y,b] of Object.entries(data.years)){
        if(!/^\d{4}$/.test(y)||+y!==b.year||+y<1999||+y>now||!Array.isArray(b.entries)||!Array.isArray(b.trail))throw Error('Invalid accounting period.');
        delete b.lock;delete b.reviewKey;delete b.archive;b.checks=[];
        b.trail.push({at:stamp(),by:auth.by,action:'Restored for review'});
        L.calculate(b,src(+y));
      }
      if(!confirm('Restore these annual books for review? Original locks stay in the backup. Recheck both years before sign-off.'))return;
      await persist({format:1,scope:auth.scope,years:data.years});
      await render('Books restored. Verify source figures and complete the checks again.');
    }
    async function action(key){
      identity();
      if(key==='exit'){if(discard())exit();return;}
      if(key.startsWith('page-')){
        if(!discard())return;
        page=Number(key.slice(5));return render();
      }
      if(key==='refresh')return render('Figures refreshed.');
      if(key==='pdf'||key==='excel'){
        const fresh=await model();
        if(fresh.ka!==sourceKey||fresh.kb!==priorKey||fresh.r.final!==r.final||file.revision!==(await storage(auth)).revision)
          throw Error('Figures or approval changed. Reopen annual accounts before downloading.');
        identity();
        const out=fresh.r;
        if(out.final&&!syncOk(access().s))throw Error('Refresh sync before exporting a closed report.');
        const name='Annual_'+year+(out.final?'_Closed':'_Draft');
        if(key==='pdf'){
          const logo=await ZEZMS.pdfExport.loadDocumentWatermark();
          identity();
          saveFile(X.pdf(out,ZEZMS.pdfExport.SimplePDF,logo),name+'.pdf','application/pdf');
        }
        else saveFile(X.workbook(out),name+'.xlsx');
        return;
      }
      if(key==='backup')return saveFile(JSON.stringify(file),'Annual_Books_'+stamp().slice(0,10)+'.json','application/json');
      if(key==='import'){query('#ay-file').click();return;}
      if(key==='zeros'||key==='carry'){
        if(!confirm(key==='zeros'?'Confirm every blank opening balance is zero?':'Bring forward closing balances and ongoing straight-line schedules? Review existing entries for overlaps before saving.'))return;
        for(const k of L.opening){
          const el=query('form').elements.namedItem(k);
          if(key==='carry')el.value=val(r.prior.carried[k]);else if(!el.value)el.value='0.00';
        }
        if(key==='carry')pendingCarry=true;
        changed();return;
      }
      if(key.startsWith('reverse-')&&!discard())return;
      await edit(key);
    }
    async function run(fn){
      if(busy)return;
      busy=true;
      try{await fn();}catch(e){if(active)msg(e.message||'Unable to update the books.');}
      finally{busy=false;}
    }
    dialog.onclick=e=>{const k=e.target.closest('button')?.dataset.action;if(k)run(()=>action(k));};
    dialog.oninput=e=>{if(e.target.closest('form')&&e.target.name!=='filter'&&e.target.id!=='ay-file')changed();};
    dialog.onchange=e=>{
      const el=e.target;
      if(el.name==='year'){
        if(busy||!discard()){el.value=year;return;}
        run(()=>{year=+el.value;page=0;return render();});
      }else if(el.name==='preset'){
        const t=presets[+el.value],f=query('form').elements;
        f.dr.value=t[1];f.cr.value=t[2];f.plan.checked=false;query('#ay-plan').hidden=!t[3];
      }else if(el.name==='filter')query('#ay-postings').innerHTML=postings(r.current,el.value);
      else if(el.id==='ay-file')run(()=>restore(el.files[0]));
    };
    try{await render();}catch(e){exit();throw e;}
  }
  return ()=>openBooks().catch(e=>toast(e.message,'err'));
}

function navigationEdits(){
  const tail="    return '<div id=\"financialStatement\"><style>' +";
  const api='  ZEZMS.financialStatement = Object.freeze({allowed,viewHTML,choose,download});';
  const start='  function viewHTML() {\n    if (!allowed()) return \'\';\n    let r;\n    try { r = read(chosen); }';
  const launch='    const annualLink = \'<div class="card" style="margin-bottom:14px"><div class="muted">YEAR-END REPORTING</div><h3>Annual financial statements</h3><p>Compare years, reconcile balances and download PDF or Excel.</p><button type="button" class="btn primary" id="fsAnnual" onclick="ZEZMS.financialStatement.annual()">Annual accounts</button></div>\';';
  const error="    catch (e) { chosen = ''; return '<div class=\"card\" role=\"alert\">' + esc(e.message) + '</div>'; }";
  return [
    [start,start.replace('    let r;',launch+'\n    let r;')],
    [error,"    catch (e) { chosen = ''; return '<div id=\"financialStatement\">'+annualLink+'<div class=\"card\" role=\"alert\">' + esc(e.message) + '</div></div>'; }"],
    [tail,tail.replace('<style>',"'+annualLink+'<style>")],
    [api,'  const annual = ('+installAnnual.toString()+')(('+annualLedger.toString()+')(),'+annualExports.toString()+',allowed);\n'+api.replace('choose,download','choose,download,annual')]
  ];
}
function edits(){
  // The same auxiliary refreshes that discard a phone draft can also
  // detach the desktop payment input or Save button between input events.
  return [...navigationEdits(),["!document.querySelector('html.zezms-phone-layout #viewRoot #posPriceUnlock')",
    "!document.querySelector('#viewRoot #posPriceUnlock')",6]];
}
function transformAnnual(html,changes){
  for(const [before,after,count=1] of changes){
    const parts=html.split(before);
    if(parts.length!==count+1)throw Error('Unexpected annual accounts anchor '+before.slice(0,65));
    html=parts.join(after);
  }
  return html;
}
function withoutAnnual(html){
  html=require('./owner-wallet-transform.cjs').withoutOwnerWallet(html);
  return html.includes('function installAnnual(')?transformAnnual(html,edits().reverse().map(([a,b,n])=>[b,a,n])):html;
}
module.exports={edits,navigationEdits,transformAnnual,withoutAnnual};
