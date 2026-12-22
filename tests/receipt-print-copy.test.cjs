'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const d = require('../tools/build-pr11-delivery.cjs');
const {withoutPrintCopy} = require('../tools/receipt-print-copy-transform.cjs');
const html = d.assembledShell(d.assetBytes('index.html').toString());
const source = d.assetBytes('js/receipt-print-copy.js').toString();

test('removing the print UI recovers the entire prior verified application byte for byte', () => {
  assert.equal(html.split(source).length, 2);
  const previous = withoutPrintCopy(html).replace(/<meta name="zezms-delivery" content="[^"]+">/,
    '<meta name="zezms-delivery" content="20261219-cedi-symbol-r1">');
  assert.equal(d.sha(previous),'5970e0adea79d6d15d626f1a25fd6575681771b40650c45a1ccb60383141a314');
  assert.doesNotMatch(source,/saveDB|\.save\(|\.setItem\(|localStorage|sessionStorage|indexedDB|cloudSync|fetch\(|editStoredReceipt|printStoredReceipt|postMessage|\.push\(/);
  assert.match(html,/Edit sale/);
});

test('copy prices recalculate each line, VAT and withholding in isolation', () => {
  function body(text, name, end) {
    const start = text.indexOf('function ' + name + '(');
    assert.ok(start >= 0);
    const stop = text.indexOf(end, start);
    assert.ok(stop > start);
    return text.slice(start, stop);
  }
  const price = vm.runInNewContext([
    'function round2(n){return Math.round((Number(n)||0)*100)/100;}',
    body(html,'normalizeVatPercent','\n}') + '\n}',
    body(html,'normalizeWithholdingTaxPercent','\n}') + '\n}',
    body(html,'calculateSaleOutTaxSummary','\n}') + '\n}',
    body(source,'priceCopy','\n  }') + '\n  }',
    'priceCopy'
  ].join('\n'));
  const sale = Object.freeze({vatRate:15,withholdingTaxRate:3,lines:Object.freeze([
    Object.freeze({qty:2,uPrice:480,disc:10,total:950}),
    Object.freeze({qty:1,uPrice:50,disc:0,total:50})
  ])});
  const copy = price(sale,['505.26','50.00']);
  assert.equal(copy.lines[0].total,1000.52);
  assert.equal(copy.subtotal,1050.52);
  assert.equal(copy.vatAmount,157.58);
  assert.equal(copy.withholdingTax,31.52);
  assert.equal(copy.netAmountCollectible,1176.58);
  assert.notEqual(copy.lines[1],sale.lines[1]);
  assert.equal(sale.lines[0].uPrice,480);
  for(const bad of ['','-2','4.99','10.333','1e5','NaN','Infinity','999999999999999999999','1<script>']) {
    assert.throws(()=>price(sale,[bad,'50']));
  }
});
