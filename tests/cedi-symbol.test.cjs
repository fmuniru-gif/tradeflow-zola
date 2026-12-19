'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const {execFileSync} = require('node:child_process');
const delivery = require('../tools/build-pr11-delivery.cjs');
const {reports, withoutCediSymbol} = require('../tools/cedi-symbol-transform.cjs');
const html = delivery.assembledShell(delivery.assetBytes('index.html').toString());
const legacy = /GH[₵¢]|GH\\u20b5|\bGHS\b/i;

test('the verified shell and all remaining external scripts use the cedi sign', () => {
  assert.ok(!legacy.test(html));
  for (const [, file] of html.matchAll(/<script src="(js\/[^"?]+)\?/g)) {
    assert.ok(!legacy.test(delivery.assetBytes(file).toString()), file);
  }
  for (const name of reports) assert.ok(html.includes('data-zezms-cedi-module="' + name + '"'));
  assert.ok(html.includes('Unit Cost (₵)'));
  assert.ok(html.includes('Selling price (₵)'));
  assert.ok(html.includes('Upfront payment (₵)'));
  assert.ok(html.includes('Amount due (₵)'));
  assert.throws(() => withoutCediSymbol(html.replace('Unit Cost (₵)', 'Unit Cost')), /Unexpected change/);
});

test('formatting preserves decimals, group separators, signs and legacy amount imports', () => {
  const context = vm.createContext({});
  context.window = context;
  vm.runInContext(delivery.assetBytes('js/remaining-tabs-presentation.js').toString(), context);
  const fmt = html.match(/^const fmt = .*;\nconst fmtN = .*;/m)[0];
  const parse = html.slice(html.indexOf('function cellNum(v)'), html.indexOf('function excelSerialToDate(v)'));
  const api = vm.runInContext(fmt + '\n' + parse + '\n({fmt,fmtN,cellNum})', context);
  for (const [value, digits] of [[0,'0.00'],[12345.6,'12,345.60'],[-86.01,'-86.01']]) {
    assert.equal(api.fmt(value), '₵ ' + digits);
    assert.equal(api.fmtN(value), digits);
    for (const prefix of ['₵','GH₵','GH¢','GHS']) assert.equal(api.cellNum(prefix + ' ' + digits), value);
  }
});

function exporter(tag) {
  const context = vm.createContext({
    URL, TextEncoder, render(){}, DB:{business:{name:'Test Store'}},
    document:{baseURI:'https://example.invalid/', querySelectorAll:()=>[],documentElement:{setAttribute(){}}}
  });
  context.window = context;
  for (const name of ['document-branding','print-website-qr',tag]) {
    const start = html.indexOf('<script data-zezms-' + name);
    assert.ok(start >= 0);
    vm.runInContext(html.slice(html.indexOf('>', start) + 1, html.indexOf('</script>', start)), context);
  }
  const normalizer = html.slice(html.indexOf('function r67hPdfText('), html.indexOf('var r67hBaseSyncCardHtml'));
  vm.runInContext(normalizer + '\nr67hInstallPdfTextSafety();', context);
  return context.ZEZMS.pdfExport;
}

test('both PDF exporters produce searchable cedi amounts with intact totals and byte offsets', () => {
  for (const name of ['document-module="pdf-export.js"', 'pdf-export-r67r']) {
    const pdf = exporter(name);
    const receipt = {receiptNo:'TEST', customer:'Sample (office)', lines:[{product:'TV',qty:1,uPrice:12345.67,total:12345.67}],
      subtotal:12345.67, grossTotal:12345.67, withholdingTax:10, paid:12000};
    const before = JSON.stringify(receipt);
    const bytes = pdf.buildReceiptPDF(receipt, null);
    assert.equal(JSON.stringify(receipt), before);
    const raw = Buffer.from(bytes).toString('latin1');
    assert.equal(raw.indexOf('xref\n'), Number(raw.match(/startxref\n(\d+)/)[1]));
    assert.ok(raw.includes('<43> <20B5>'));
    const text = execFileSync('pdftotext', ['-layout','-','-'], {input:bytes,encoding:'utf8'});
    assert.doesNotMatch(text,legacy);
    assert.match(text,/Gross Amount Due\s+₵\s*12,345\.67/);
    assert.match(text,/Withholding Tax.*-₵\s*10\.00/);
    assert.match(text,/Balance owed\s+₵\s*335\.67/);
    assert.match(text,/Sample \(office\)/);
  }
});
