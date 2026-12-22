'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const d = require('../tools/build-pr11-delivery.cjs');
const {withoutSaveReceipt} = require('../tools/save-receipt-transform.cjs');
const html = d.assembledShell(d.assetBytes('index.html').toString());

test('the normal A5 receipt is the only receipt template available for a sale', () => {
  assert.doesNotMatch(html, /receiptPrintCopy|data-print-copy|Edit for print|EDITED RECEIPT COPY/);
  assert.match(html, /class="receipt-title">SALES RECEIPT/);
  assert.match(html, /button.textContent = 'Edit sale'/);
  assert.equal(html.split('id="saleReceiptActions"').length, 2);
  assert.match(html,/onclick="printReceiptSale\(\)"/);
  assert.match(html,/onclick="printReceiptSale\(\{saveOnly:true\}\)">Save Receipt/);
  assert.match(html,/onclick="quickSaleOut\(\)"/);
});

test('only the checkout controls, output choice and labels differ from the verified pre-copy application', () => {
  const original = withoutSaveReceipt(html).replace(/<meta name="zezms-delivery" content="[^"]+">/,
    '<meta name="zezms-delivery" content="20261219-cedi-symbol-r1">');
  assert.equal(d.sha(original),'5970e0adea79d6d15d626f1a25fd6575681771b40650c45a1ccb60383141a314');
  const checkout = ab => ab.slice(ab.indexOf('  // Excel cmdPrintReceipt order'), ab.indexOf('  resetSaleOutForm();',ab.indexOf('  // Excel cmdPrintReceipt order')));
  const business = block => block.slice(block.indexOf('  const locationControl'));
  assert.ok(business(checkout(html)).includes('recordSaleOutFIFO('));
  assert.equal(business(checkout(html)),business(checkout(original)));
  const save = html.slice(html.indexOf('  if (options?.saveOnly === true)'),html.indexOf('  showReceiptModal(saleSnap);'));
  assert.match(save,/return;/);
  assert.doesNotMatch(save,/saveDB|cloudSync|\.push\(|ZEZPrint|setTimeout|showReceiptModal/);
});
