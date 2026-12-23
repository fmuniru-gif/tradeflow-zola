const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'), path=require('node:path'), vm=require('node:vm');
const C=require('../js/sync-durability.js');
const read=p=>fs.readFileSync(path.resolve(__dirname,'..',p),'utf8');
const html=read('diagnostics/iphone-save-check/index.html');
const script=html.match(/<script>([\s\S]+?)<\/script>/)[1];
const LEGACY='zezms_cloud_sync_m4_apply_journal_v2';
const STAGE='zezms_m5a4_safe_bootstrap_stage_v1';
const sensitive='private_fixture';
function store(map,stop=Infinity){
  let n=0;
  function attempt(){if(n++===stop)throw Error('interrupt');}
  return {getItem:k=>map.has(k)?map.get(k):null,setItem(k,v){attempt();map.set(k,v);},removeItem(k){attempt();map.delete(k);}};
}
function fixture(stop,kind='local-save',same=false){
  const before=JSON.stringify({name:sensitive,amount:1234567});
  const after=same?before:JSON.stringify({name:sensitive,amount:7654321});
  const state={deviceId:sensitive,syncOwnerId:sensitive,cursor:23};
  const map=new Map([[C.DB,before],[C.STATE,JSON.stringify(state)],[C.QUEUE,'[]'],[C.APPLIED,'{}'],[C.FAILED,'[]'],['unrelated',sensitive]]);
  const meta={[C.STATE]:JSON.stringify({...state,cursor:24}),
    [C.QUEUE]:kind==='receive'?'[]':JSON.stringify([{opId:sensitive}]),
    [C.APPLIED]:JSON.stringify({[sensitive]:24}),[C.FAILED]:'[]'};
  const api=C.create({storage:store(map,stop)});
  assert.throws(()=>api.commit(kind,before,after,meta),/interrupt/);
  return map;
}
function check(map,hook){
  const copy=new Map(map),reads=[],writes=[];
  const allowed=[C.DB,...C.KEYS,C.JOURNAL,LEGACY,STAGE];
  function write(){writes.push('attempt');throw Error('blocked');}
  const localStorage={setItem:write,removeItem:write,clear:write,getItem(k){
    reads.push(k);if(hook)hook(k,reads.length);return map.has(k)?map.get(k):null;
  }};
  const report={},status={},copyButton={addEventListener:(event,fn)=>{assert.equal(event,'click');copyButton.click=fn;}};
  const document={getElementById:id=>({report,status,copy:copyButton})[id]};
  const navigator={clipboard:{writeText:async t=>{copyButton.copied=t;}}};
  vm.runInNewContext(script,{document,navigator,window:{localStorage}});
  assert.deepEqual(writes,[]);assert.deepEqual(map,copy);
  assert.ok(reads.every(k=>allowed.includes(k)));
  assert.doesNotMatch(report.value,/private_fixture|1234567|7654321|deviceId|beforeDB|syncOwnerId|checksum/);
  assert.equal(copyButton.copied,undefined);
  return {text:report.value,report,status,copyButton,navigator};
}
function native(map){return C.create({storage:store(new Map(map))}).recover();}
test('isolated HTML, no app bootstrap, remote resources, storage writes or execution of stored content',()=>{
  assert.match(html,/default-src 'none'/);assert.match(html,/connect-src 'none'/);
  assert.doesNotMatch(html,/\b(?:src|href)\s*=|\.setItem|\.removeItem|\.clear\(|\.recover\(|innerHTML|eval\(|\bfetch\(|XMLHttpRequest|indexedDB|sendBeacon|WebSocket|serviceWorker|document\.cookie/i);
  const src=read('js/sync-durability.js');
  for (const part of [src.slice(src.indexOf('  const DB ='),src.indexOf('  function create(')),
    src.slice(src.indexOf('    function validate(j)'),src.indexOf('    function recover()')).replace(/^  /gm,'')]){
    assert.ok(part.length>200 && script.includes(part));
  }
});
test('each interrupted boundary matches the actual engine on a separate synthetic copy',()=>{
  for(const kind of ['local-save','receive'])for(const same of [false,true])for(let at=1;at<=6;at++){
    const map=fixture(at,kind,same), report=check(map).text;
    assert.match(report,kind==='receive'?/incoming sync/:/local save/);
    assert.match(report,same?/Database match: both/:at===1?/Database match: before/:/Database match: after/);
    const outcome=native(map);
    assert.match(report,outcome==='NOT_COMMITTED'?/matches prior state/:/matches saved state and allowed metadata/);
  }
});
test('empty visible queue can hide an intended operation; report only counts',()=>{
  const report=check(fixture(2)).text;
  assert.match(report,/Outbox: 0 → 1/);assert.match(report,/Outbox IDs only in plan: 1/);
  assert.match(report,/Cursor: 23 → 24/);assert.match(report,/Journal \/ peak extra \(string units\): \d+ \/ [1-9]\d*/);
});
test('unrelated changes, changed identity and invalid journals never yield a successful match',()=>{
  for(const [at,key,value,reason] of [
    [1,C.FAILED,'[1]',/hold for changed metadata/],[2,C.DB,'{}',/database mismatch/],
    [2,C.STATE,'{"deviceId":"private_fixture","cursor":77,"private_fixture":true}',/progress, other/],
    [2,C.STATE,'{"deviceId":"other"}',/hold for device check/],[2,C.STATE,'broken',/hold for device check/],
    [2,C.APPLIED,'{"unrelated":8}',/hold for changed metadata/],[2,C.QUEUE,'[{"opId":"different"}]',/only on device: 1/],
    [2,C.JOURNAL,'{"checksum":"private_fixture"}',/validation failed/],[2,C.JOURNAL,'private_fixture',/unreadable journal/]
  ]){
    const map=fixture(at);map.set(key,value);assert.throws(()=>native(map));
    const report=check(map).text;assert.match(report,reason);assert.doesNotMatch(report,/matches saved state|matches prior state/);
  }
});
test('detects older and simultaneous journals, an absent database and staged setup',()=>{
  const empty=new Map();assert.match(check(empty).text,/No journal found/);
  empty.set(LEGACY,'{}');assert.match(check(empty).text,/Review older save separately/);
  const both=fixture(3);both.set(LEGACY,'{}');both.set(STAGE,sensitive);
  assert.match(check(both).text,/Separate setup or older journal check required/);
  both.delete(C.DB);assert.match(check(both).text,/database mismatch/);
});
test('unavailable or changing storage never returns a stale decision',()=>{
  assert.match(check(fixture(2),()=>{throw Error(sensitive);}).text,/Unable to complete/);
  const map=fixture(2),storage=store(map),get=storage.getItem;let n=0;
  storage.getItem=k=>k===C.DB && ++n>1?'changed':get(k);
  const report={};vm.runInNewContext(script,{document:{getElementById:k=>k==='report'?report:{addEventListener(){}}},window:{localStorage:storage}});
  assert.equal(report.value,'TradeFlow save check v2\nStorage changed. Refresh this check tab once.');
});
test('clipboard only receives the displayed summary on request and manual selection works',async()=>{
  const {report,copyButton,navigator}=check(fixture(2));
  await copyButton.click();assert.equal(copyButton.copied,report.value);
  navigator.clipboard=undefined;let range;
  Object.assign(report,{focus(){},select(){},setSelectionRange:(...a)=>{range=a;}});
  await copyButton.click();assert.deepEqual(range,[0,report.value.length]);
});
