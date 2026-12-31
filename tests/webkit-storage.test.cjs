'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const {webkitDatabaseText,withoutWebkitStorage,edits,transformWebkitStorage}=require('../tools/webkit-storage-transform.cjs');
const C=require('../js/sync-durability.js');
const apple='Apple Computer, Inc.';
const sample=JSON.stringify({body:'x'.repeat(2500000),nested:[0,true,null,123.50,'₵ 😀 你好 العربية é','e\u0301','\\u20b5','💷\n"\\\u0000\ud800'], '₵': '€'});
function encode(text,vendor=apple,extra={}) {
  return vm.runInNewContext('('+webkitDatabaseText.toString()+')(text)',{text,navigator:{vendor},TextEncoder,TextDecoder,...extra});
}
test('large Apple database remains ordinary JSON, lossless, deterministic and smaller by WebKit byte accounting',()=>{
  const output=encode(sample);
  assert.equal(typeof output,'string');assert.doesNotMatch(output,/[^\x00-\x7f]/);
  assert.equal(JSON.stringify(JSON.parse(output)),sample);
  assert.equal(encode(JSON.stringify(JSON.parse(output))),output);
  assert.ok(output.length < sample.length*1.02);
});
test('small databases, other browsers, unsuitable data and broken encoding retain the established path',()=>{
  for(const raw of ['{}','invalid','"'+ '₵'.repeat(2100000)+'"'])assert.equal(encode(raw),null);
  assert.equal(encode(sample,'Google Inc.'),null);
  assert.equal(encode(sample,apple,{TextEncoder:undefined}),null);
  assert.equal(encode(sample,apple,{TextDecoder:class{decode(){return 'bad';}}}),null);
});
test('existing recovery verifies exact original and compact representations across every interruption',()=>{
  const after=encode(sample),state=JSON.stringify({deviceId:'test-device',cursor:10}),applied='{"mock":10}';
  const meta={[C.STATE]:state,[C.QUEUE]:'[]',[C.FAILED]:'[]',[C.APPLIED]:applied};
  const next={...meta,[C.STATE]:JSON.stringify({deviceId:'test-device',cursor:11}),[C.APPLIED]:'{"mock":10,"mock-new":11}'};
  for(const stop of [1,2,3,4,5,6]){
    const before=sample.replace('123.5','120.5');
    const data={[C.DB]:before,...meta};let n=0;
    const fail=()=>{if(n++===stop)throw Error('simulated interruption');};
    const storage={getItem:key=>data[key]??null,setItem(k,v){fail();data[k]=v;},removeItem(k){fail();delete data[k];}};
    assert.throws(()=>C.create({storage}).commit('receive',before,after,next),/simulated/);
    assert.equal(C.create({storage}).recover(),stop===1?'NOT_COMMITTED':'COMMITTED');
    assert.deepEqual(data,stop===1?{[C.DB]:before,...meta}:{[C.DB]:after,...next});
  }
});
test('reversing storage edits reproduces the prior verified app, including the original sync and authentication rules',()=>{
  const d=require('../tools/build-pr11-delivery.cjs');
  const {withoutPriceAdjTouch,transformPriceAdjTouch,edits:touchEdits}=require('../tools/price-adj-touch-transform.cjs');
  const {edits:changes,transformSyncStatements,withoutSyncStatements}=require('../tools/sync-statements-transform.cjs');
  const {transformAnnual,edits:annual,withoutAnnual}=require('../tools/annual-statements-transform.cjs');
  const {transformOwnerWallet,edits:walletEdits,withoutOwnerWallet}=require('../tools/owner-wallet-transform.cjs');
  const walletShell=d.assembledShell(d.assetBytes('index.html').toString());
  const updated=withoutOwnerWallet(walletShell);
  assert.equal(d.sha(updated.replace(d.DELIVERY,'20261226-annual-accounts-r1')),'f9f961a88e6599424b77f7bda6add737ab8f498009f70a65dd9a87a27926d0ad');
  assert.ok(transformOwnerWallet(updated,walletEdits())===walletShell);
  const deployed=withoutAnnual(updated);
  assert.equal(d.sha(deployed.replace(d.DELIVERY,'20261225-sync-statements-r1')),'c5d6219da4c0834b2e5328cce538f34b8e74d0b318879f8c538031c80abfce39');
  assert.ok(transformAnnual(deployed,annual())===updated);
  const current=withoutSyncStatements(deployed);
  assert.equal(d.sha(current.replace(d.DELIVERY,'20261224-price-adj-touch-r1')),'fa9d9facebb10bef406f82db3f9cdcc2b7beb22fa797e8c96e3145f980b811be');
  assert.ok(transformSyncStatements(current,changes())===deployed);
  const runtime=withoutPriceAdjTouch(current);
  assert.equal(d.sha(runtime.replace(d.DELIVERY,'20261223-webkit-storage-r1')),'c52e9d3c468d79664ef475e9432f451d0e9ff505e94d557a100e6c2ebaedbe75');
  assert.ok(transformPriceAdjTouch(runtime,touchEdits())===current);
  const old=withoutWebkitStorage(runtime);
  assert.equal(d.sha(old.replace(d.DELIVERY,'20261222-save-receipt-r1')),'94d9eb1a4b468252b47758f5dc2d0a3cfbe6e61021ddfe5fe69ae2589588a6e0');
  assert.ok(transformWebkitStorage(old,edits())===runtime);
});
