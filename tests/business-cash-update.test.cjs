'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const crypto=require('node:crypto').webcrypto;
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');
const html=read('BUSINESS_CASH_UPDATE.html');
const source=html.match(/<script>([\s\S]*?)<\/script>/)[1];
const scope='https://example.invalid/tradeflow-zola/';
const current='20261231-owner-wallet-r1', previous='20261226-annual-accounts-r1';
// The page verifies the archived release. Keep subsequent app releases testable.
const shell=read('index.html');
const fixture=shell.includes('const DELIVERY="'+current+'";')?shell:'test shell';
const script=fixture===shell?source:source.replace(/const shellHash='[a-f0-9]+';/,
  "const shellHash='"+require('node:crypto').createHash('sha256').update(fixture).digest('hex')+"';");

function profile(opts={}){
  const nodes={},listeners=new Set(),calls={update:0,register:0,cache:0};
  function worker(delivery,state='activated'){
    const w={state,postMessage({type,nonce}){
      assert.equal(type,'ZEZMS_RUNTIME_INTEGRITY_PROBE');
      const data={type:'ZEZMS_RUNTIME_INTEGRITY_RESPONSE',nonce,delivery,verified:opts.verified!==false,cache:'cache-'+delivery};
      for(const fn of listeners){
        fn({data:{...data,delivery:previous},source:{}});
        fn({source:w,data:{...data,delivery:previous,nonce:'wrong'}});
        fn({source:w,data});
      }
    }};
    return w;
  }
  const reg={scope,active:worker(opts.release||current),waiting:null,installing:null,
    async update(){calls.update++;if(opts.update)await opts.update(reg,worker);}
  };
  const serviceWorker={
    controller:opts.staleController?worker(previous):reg.active,
    async getRegistration(url){assert.equal(url,scope);return opts.missing?undefined:reg;},
    async register(url,settings){
      calls.register++;assert.equal(url,'./sw.js?v=20261024-ui-stock-review-r1');
      assert.equal(settings.scope,scope);return reg;
    },
    addEventListener:(name,fn)=>listeners.add(fn),
    removeEventListener:(name,fn)=>listeners.delete(fn)
  };
  const context={URL,crypto,Uint8Array,setTimeout,clearTimeout,location:{href:scope+'BUSINESS_CASH_UPDATE.html'},
    navigator:{serviceWorker},document:{getElementById:id=>nodes[id]??={dataset:{}}},
    caches:{async match(url,options){
      calls.cache++;assert.equal(url,scope+'index.html');
      assert.equal(options.cacheName,'cache-'+current);
      return opts.empty?undefined:new Response(opts.bad?'stale':fixture);
    }}
  };
  return {reg,calls,nodes,worker,serviceWorker,async run(){
    await vm.runInNewContext(script,{...context});
    assert.equal(listeners.size,0);
    return nodes.card.dataset.state;
  }};
}
test('active requires both the expected worker and exact saved shell',async()=>{
  const p=profile();
  assert.equal(await p.run(),'active');
  assert.equal(p.nodes.open.hidden,false);
  assert.equal(p.calls.update,0);
  assert.match(p.nodes.step.textContent,/Personal · Owner only/);
  assert.match(p.nodes.detail.textContent,/v3.31.19/);
});
test('previous release downloads, waits without forcing activation, then verifies after reopening',async()=>{
  const p=profile({release:previous,update(reg,worker){
    reg.installing=worker(current,'installing');
    setTimeout(()=>{reg.waiting=reg.installing;reg.waiting.state='installed';reg.installing=null;},5);
  }});
  assert.equal(await p.run(),'waiting');
  assert.equal(p.nodes.open.hidden,true);
  assert.match(p.nodes.step.textContent,/update tab last/);
  assert.equal(await p.run(),'waiting');
  assert.equal(p.calls.update,1);
  p.serviceWorker.controller=p.reg.active=p.reg.waiting;
  p.reg.waiting=null;p.reg.active.state='activated';
  assert.equal(await p.run(),'active');
  assert.equal(p.calls.update,1);
});
test('a pending download can finish without a second request',async()=>{
  const p=profile({release:previous});
  p.reg.waiting=p.worker(current,'installed');
  assert.equal(await p.run(),'waiting');
  assert.equal(p.calls.update,0);
});
test('a stale release or a different future release never shows success',async()=>{
  for(const release of [previous,'20270108-later-release']){
    const p=profile({release});
    assert.equal(await p.run(),'error');
    assert.equal(p.calls.update,release===previous?1:0);
    assert.equal(p.nodes.open.hidden,true);
    assert.ok(p.nodes.detail.textContent.includes(release));
  }
});
test('no registration in another profile requires an explicit choice',async()=>{
  const p=profile({missing:true});
  assert.equal(await p.run(),'missing');
  assert.equal(p.calls.register,0);
  assert.equal(p.nodes.open.hidden,true);
  await p.nodes.again.onclick();
  assert.equal(p.calls.register,1);
  assert.equal(p.nodes.card.dataset.state,'active');
});
test('offline, corrupt, absent, mismatched and unverified releases stay closed',async()=>{
  for(const opts of [{bad:true},{empty:true},{verified:false},{staleController:true},
    {release:previous,update(){throw Error('Network offline');}}]){
    const p=profile(opts);
    assert.equal(await p.run(),'error');
    assert.equal(p.nodes.open.hidden,true);
    assert.equal(p.nodes.again.hidden,false);
  }
});
test('failed install preserves the prior release and offers a retry',async()=>{
  const p=profile({release:previous,update(reg,worker){
    reg.installing=worker(current,'installing');
    setTimeout(()=>{reg.installing.state='redundant';reg.installing=null;},5);
  }});
  const prior=p.reg.active;
  assert.equal(await p.run(),'error');
  assert.equal(p.reg.active,prior);
  assert.match(p.nodes.detail.textContent,/previous installation was kept/);
  assert.equal(p.nodes.open.hidden,true);
});
test('standalone link is outside the old pinned helper and leaves business data alone',()=>{
  assert.doesNotMatch(read('sw.js'),/BUSINESS_CASH_UPDATE/);
  assert.doesNotMatch(source,/localStorage|indexedDB|sessionStorage|unregister|skipWaiting|clients\.claim|caches\.(open|delete)|fetch\(|\.put\(/);
  assert.ok(html.includes('delivery='+current));
});
