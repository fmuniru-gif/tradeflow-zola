'use strict';

// This code runs inside the existing M4 closure. There is no second transport.
// A retry always re-enters the normal ordered receive / upload / read-back path.
function installOutboxWake() {
  let wake = null;
  const delays = [5000, 15000, 30000, 60000];

  function enabled() {
    return queue.length && client && session && session.user && state.liveSyncEnabled &&
      r67hDesired() && !state.configurationVerificationRequired && r67hConfiguredActive() &&
      !r70sDirectoryQueueHold && !ZEZMS.syncDurability.pending() && !ZEZMS.bootstrapPhaseA.pending();
  }
  function context() {
    return ZEZMS.syncResilience.captureContext(function () {
      return {client, session, state, ownerId:currentSyncOwnerId()};
    });
  }
  function current(scope) {
    if (!scope.valid() || !enabled() || !navigator.onLine || syncDurabilityStaging) return false;
    try {
      ZEZMS.db.assertCurrent(DB_KEY);
      const stored = JSON.parse(localStorage.getItem(STATE_KEY));
      return stored && stored.liveSyncDesired === true && stored.liveSyncEnabled === true &&
        stored.deviceId === state.deviceId && stored.syncOwnerId === state.syncOwnerId &&
        !stored.configurationVerificationRequired &&
        localStorage.getItem(QUEUE_KEY) === JSON.stringify(queue);
    } catch (_) { return false; }
  }
  function retryable() {
    const transient = ZEZMS.syncResilience.transient;
    if (state.oldClientDetected || state.lastRejected || state.mergeWarnings?.length ||
        state.r67jCapabilityBlocked || r70OwnBranchBlocked() ||
        (state.r70CapabilityBlocked && !transient(state.r70CapabilityBlockReason))) return false;
    if (state.integrityWarning && !failedOperations.length) return false;
    if (failedOperations.some(f => f.stage !== 'upload' || !transient(f.message) ||
        !queue.some(op => op.opId === f.opId))) return false;
    return queue.every(op => op.deviceId === state.deviceId &&
      (op.outboxState !== 'Failed' || transient(op.lastError)));
  }
  function cancel() {
    if (wake) clearTimeout(wake.id);
    wake = null;
  }
  function arm(attempt = 0) {
    if (!enabled()) return;
    if (wake && wake.scope.valid()) return;
    cancel();
    const scope = context();
    const task = {scope};
    wake = task;
    task.id = setTimeout(async function checkPending() {
      if (wake !== task) return;
      wake = null;
      if (!scope.valid() || !enabled() || document.hidden) return;
      if (!navigator.onLine || pushTimer || pushInFlight || pullInFlight || syncWorkPending ||
          r67hReconnectInFlight || r67hReconnectTimer || r67iStartupPromise ||
          r67iStartupTimer || r67jReconciliationInProgress || !initSettled) {
        arm(attempt + 1);
        return;
      }
      if (!current(scope) || !retryable()) return;
      try { await r67hReconnectNow(false); }
      catch (error) { if (!ZEZMS.syncResilience.transient(error)) return; }
      if (scope.valid() && enabled() && retryable()) arm(attempt + 1);
    }, delays[Math.min(attempt, delays.length - 1)]);
  }
  function enqueue() {
    if (!enabled()) return;
    const scope = context();
    arm();
    if (pushTimer) clearTimeout(pushTimer);
    pushTimer = setTimeout(function () {
      pushTimer = null;
      if (!current(scope)) return;
      serializeSync(function () {
        return current(scope) ? flushQueueCore(false) : false;
      }).catch(handleError);
    }, PUSH_DEBOUNCE_MS);
  }
  function stop() {
    cancel();
    if (pushTimer) clearTimeout(pushTimer);
    pushTimer = null;
  }
  function resume() { if (!document.hidden) arm(); }
  window.addEventListener('zezms-cloud-ready', resume);
  window.addEventListener('online', resume);
  window.addEventListener('pageshow', resume);
  window.addEventListener('focus', resume);
  document.addEventListener('visibilitychange', resume);
  return {enqueue, stop, arm};
}

// Read from the same monthly flow model as the Dashboard. Positions are a
// separate current snapshot, independent of the selected reporting month.
function installFinancialStatement() {
  const periodKey = p => p.year + '-' + String(p.month).padStart(2, '0');
  const month = p => new Date(p.year, p.month - 1, 1).toLocaleDateString('en-GB', {month:'long', year:'numeric'});
  const money = v => Number.isFinite(v)
    ? '₵ ' + v.toLocaleString('en-GB', {minimumFractionDigits:2, maximumFractionDigits:2})
    : 'Unavailable';
  let chosen = '';
  function allowed() {
    const ctx = ZEZMS.staffAuth?.getContext?.();
    return !!ctx?.user?.id && ctx.user.active !== false && ['OWNER','ADMIN'].includes(ctx.role) &&
      session?.sharedUserId === ctx.user.id;
  }
  function number(x) {
    if (x == null || String(x).trim() === '' || !Number.isFinite(Number(x))) return NaN;
    return Number(x);
  }
  function sum(rows, value) {
    return Array.isArray(rows) ? rows.reduce((s, row) => s + number(value(row)), 0) : NaN;
  }
  function balance(rows) {
    return sum(rows?.filter(r => r && !r.voided &&
      !['CANCELLED','VOID','UNDONE'].includes(String(r.status).toUpperCase())), r => r.balance);
  }
  function read(key) {
    if (!allowed()) throw Error('Only the Owner or Admin can view financial statements.');
    if (ZEZMS.syncDurability.pending() || ZEZMS.bootstrapPhaseA.pending()) {
      throw Error('Complete the pending save or device setup before preparing a statement.');
    }
    ZEZMS.db.assertCurrent(DB_KEY);
    const dashboard = ZEZMS.dashboardRestoration;
    const months = dashboard.registeredPeriods().slice().reverse();
    const open = getLatestMonth();
    const p = months.find(m => periodKey(m) === (key || periodKey(open))) || (!key && months[0]);
    if (!p) throw Error('Select an available reporting month.');
    const report = dashboard.getReportModel({kind:'MONTH',year:p.year,month:p.month});
    const flow = report.flows, source = flow?.periods?.[0];
    if (!source || report.partial) throw Error('Monthly totals are unavailable.');
    const current = periodKey(p) === periodKey(open);
    const snapshot = !current && source.snapshot;
    // A month with sales but neither recorded totals nor batches must not show zero revenue.
    const knownSales = Number.isFinite(number(snapshot?.totalSales)) ||
      (source.rows.length && source.rows.every(r => Number.isFinite(number(r.tSales)))) ||
      (!source.rows.length && !DB.sales.some(s => s && String(s.date).slice(0,7) === periodKey(p)));
    const sales = knownSales ? number(flow.totalSales) : NaN;
    const gross = number(flow.gross);
    const net = number(flow.net);
    const income = [
      ['Total sales', sales], ['Cost of goods sold', sales - gross],
      ['Gross profit', gross, true], ['Expenses', number(flow.expenses)],
      [net < 0 ? 'Net loss' : 'Net profit', net, true]
    ];
    // Use all current wallet keys, including custom wallets. Reading wallet
    // selectors here would initialize registry entries during a report.
    const rows = DB.stockRows.filter(r => r && +r.year === +open.year && +r.month === +open.month);
    const cash = DB.cashBalances ? sum(Object.values(DB.cashBalances), x => x) : NaN;
    const stock = sum(rows, r => number(r.rStock) === 0 ? 0 : number(r.rStock) * number(r.uCost));
    const debt = balance(DB.debtors), credit = balance(DB.creditors), deposits = balance(DB.depositors);
    const position = [
      ['Cash across all wallets',cash], ['Stock at cost',stock], ['Debtors',debt],
      ['Creditors',credit], ['Customer deposits',deposits],
      ['Net working capital',cash + stock + debt - credit - deposits,true]
    ];
    const status = ZEZMS.cloudSync.getState();
    const notes = [];
    if (status.queueLength || status.failedCount || status.integrityWarning || status.connectionState !== 'LIVE') {
      notes.push('Local copy only. Check Sync / Backup before relying on these figures. ' +
        (status.queueLength || 0) + ' queued, ' + (status.failedCount || 0) + ' failed.');
    }
    if ([...income, ...position].some(r => !Number.isFinite(r[1]))) {
      notes.push('Some figures are unavailable because the supporting records are incomplete.');
    }
    const now = new Date();
    return {months, key:periodKey(p), label:month(p) + (current ? ' (open month)' : ''),
      when:now.toLocaleDateString('en-GB',{day:'numeric', month:'short',year:'numeric',timeZone:'UTC'}) +
        ' at ' + now.toISOString().slice(11,16) + ' GMT', income, position, notes,
      company:String(DB.business?.name || BUSINESS.name || 'TradeFlow')};
  }
  const formula = 'Net working capital equals cash, stock and debtors less creditors and customer deposits.';
  function viewHTML() {
    if (!allowed()) return '';
    let r;
    try { r = read(chosen); }
    catch (e) { chosen = ''; return '<div class="card" role="alert">' + esc(e.message) + '</div>'; }
    const card = (title,subtitle,rows) => '<section class="card"><h3>'+title+'</h3><p class="muted">'+subtitle+'</p>' +
      rows.map(([name,v,bold]) => '<div class="fs-row'+(bold?' fs-total':'')+'"><span>'+name+
        '</span><b class="mono">'+money(v)+'</b></div>').join('')+'</section>';
    return '<div id="financialStatement"><style>' +
      '#financialStatement .fs-tools{display:flex;align-items:end;gap:12px;flex-wrap:wrap;margin-bottom:14px}' +
      '#financialStatement .fs-panels{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,340px),1fr));gap:14px}' +
      '#financialStatement .fs-row{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:6px;padding:13px 0;border-bottom:1px solid #34445f}' +
      '#financialStatement .fs-row b{margin-left:auto;overflow-wrap:anywhere;font-variant-numeric:tabular-nums}' +
      '#financialStatement .fs-total{font-weight:700;color:#5eead4}' +
      '#financialStatement .field{flex:1 1 200px;min-width:0;max-width:320px}' +
      '#financialStatement .btn{min-height:46px}</style>' +
      '<div class="card fs-tools"><div class="field"><label for="fsMonth">Reporting month</label>' +
      '<select id="fsMonth" onchange="ZEZMS.financialStatement.choose(this.value)">' +
      r.months.map(p => '<option value="'+periodKey(p)+'"'+(periodKey(p)===r.key?' selected':'')+'>'+month(p)+'</option>').join('') +
      '</select></div><button class="btn primary" id="fsDownload" onclick="ZEZMS.financialStatement.download()">Download PDF</button></div>' +
      r.notes.map(note => '<p role="status" class="notice warn">'+esc(note)+'</p>').join('') +
      '<div class="fs-panels">' + card('Profit and loss',r.label,r.income) +
      card('Current balances',r.when,r.position) + '</div><p class="muted">' + formula + '</p></div>';
  }
  function choose(value) {
    if (!allowed() || currentView !== 'financial-statement') return;
    const root = document.getElementById('financialStatement');
    if (root) { chosen = value; root.outerHTML = viewHTML(); }
  }
  function pdfBytes(r) {
    const pdf = new ZEZMS.pdfExport.SimplePDF({width:595,height:842},{margin:36});
    const x = 36, w = 523;
    const label = (text, left, top, size, bold, align) => pdf.drawText(text,left,top,size,bold,align);
    const tint = (y,h,strong) => pdf.command('q '+(strong?'0.04 0.32 0.33':'0.91 0.96 0.96')+
      ' rg 36 '+(842-y-h)+' 523 '+h+' re f Q');
    function section(title,detail,rows) {
      tint(pdf.y,27,true);
      pdf.command('q 1 1 1 rg');
      label(title,x+10,pdf.y+6,12,true);
      label(detail,x+w-10,pdf.y+8,10,false,'right');
      pdf.command('Q');
      pdf.y+=27;
      rows.forEach(([name,v,bold]) => {
        if (bold) tint(pdf.y,25,false);
        label(name,x+10,pdf.y+6,10.5,!!bold);
        label(money(v),x+w-10,pdf.y+6,10.5,!!bold,'right');
        pdf.y+=25;
        pdf.line(x,pdf.y,x+w,pdf.y,0.89);
      });
      pdf.y+=17;
    }
    pdf.paragraph(r.company,{size:13,bold:true,after:4});
    pdf.heading('Financial statement',21);
    section('Profit and loss',r.label,r.income);
    section('Current balances',r.when,r.position);
    pdf.paragraph(formula,{size:9,after:6});
    pdf.paragraph('Cost of goods sold is total sales less gross profit. Current balances reflect the records on this device when the PDF was generated.',{size:9,after:7});
    r.notes.forEach(note => pdf.paragraph(note,{size:9,bold:true,after:6}));
    return pdf.finish();
  }
  function download() {
    try {
      if (currentView !== 'financial-statement') return;
      const r = read(document.getElementById('fsMonth').value);
      const link = document.createElement('a');
      link.download = 'TradeFlow_Financial_Statement_' + r.key + '.pdf';
      link.href = URL.createObjectURL(new Blob([pdfBytes(r)],{type:'application/pdf'}));
      document.body.appendChild(link);
      link.click();
      setTimeout(() => { URL.revokeObjectURL(link.href); link.remove(); }, 30000);
      choose(r.key);
    } catch (error) { toast(error.message,'err'); }
  }
  ZEZMS.financialStatement = Object.freeze({allowed,viewHTML,choose,download});
}

function edits() {
  const after = (target, extra) => [target, target + '\n' + extra];
  const before = (target, extra) => [target, extra + '\n' + target];
  return [
    // The main app uses a global lexical DB, not a window property. Record the
    // completion time at the actual load boundary rather than at first paint.
    after('/* ---------- boot ---------- */\nloadDB();',
      "const tradeFlowDbLoadedAt = DB && typeof DB === 'object' && !Array.isArray(DB) ? performance.now() : null;"),
    ["    if (window.DB) mark('local-database-loaded');",
     "    if (typeof tradeFlowDbLoadedAt === 'number') store.marks['local-database-loaded'] = Math.round(tradeFlowDbLoadedAt * 10) / 10;"],
    before('  function queueOperation(operation) {', '  const outboxWake = ('+installOutboxWake.toString()+')();'),
    [`    if (!state.liveSyncEnabled || !session || !configured() || !state.initialized) return;
    if (pushTimer) clearTimeout(pushTimer);
    pushTimer = setTimeout(function () {
      pushTimer = null;
      flushQueue(false).catch(handleError);
    }, PUSH_DEBOUNCE_MS);`, '    outboxWake.enqueue();'],
    after('function r67hManualPause() {', '  outboxWake.stop();'),
    after('function r67iCloudRecentlyHealthy() {', '  if (queue.length) return false;'),
    ["    connectionLabel: r67hConnectionLabel(r67hConnectionCode()),",
     "    connectionLabel: r67hConnectionLabel(r67hConnectionCode()) + (queue.length && r67hConnectionCode() === 'LIVE' ? ' · '+queue.length+' queued' : ''),"],
    before("    'management-intelligence': { title: 'Management Intelligence', targetId: 'managementIntelligence' },",
      "    'financial-statement': { title: 'Financial Statement', renderer: 'financialStatement' },"),
    before("        { view: 'reports', label: 'Reports', icon: '📈', permissionView: 'reports' },",
      "        { view: 'financial-statement', label: 'Financial Statement', icon: '▤', permissionView: 'dashboard' },"),
    before("    if (sectionKey === 'bnpl-undertaking') return ZEZMS.bnplUndertaking.viewHTML();",
      "    if (sectionKey === 'financial-statement') return ZEZMS.financialStatement.viewHTML();"),
    after('  function canOpenView(view) {', "    if (view === 'financial-statement') return ZEZMS.financialStatement.allowed();"),
    before("      if (view === 'bnpl-undertaking' || view === 'institutional-undertaking') return canOpenView(view);",
      "      if (view === 'financial-statement') return canOpenView(view);"),
    before('  var MANAGEMENT_ROUTES = Object.freeze({', '  ('+installFinancialStatement.toString()+')();')
  ];
}
function transformSyncStatements(html, changes) {
  for (const [from,to] of changes) {
    const parts = html.split(from);
    if (parts.length !== 2) throw Error('Unexpected sync or statement source: ' + from.slice(0,80));
    html = parts.join(to);
  }
  return html;
}
function withoutSyncStatements(html) {
  html=require('./annual-statements-transform.cjs').withoutAnnual(html);
  if (!html.includes('function installOutboxWake()')) return html;
  return transformSyncStatements(html, edits().reverse().map(([from,to])=>[to,from]));
}
module.exports = {edits,transformSyncStatements,withoutSyncStatements};
