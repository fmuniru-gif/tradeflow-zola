'use strict';

// Keep the copy renderer inside the existing A5 module so it can use the paper
// template directly, without the stored-receipt lookup used by normal reprints.
function edits(source) {
  const insertion = '  function buildReceiptPrintDocument(source, watermarkUrl) {';
  const receipt = "${ZEZMS.receiptPayments ? ZEZMS.receiptPayments.button(record) : ''}";
  const quick = '<button class="btn sm ghost" onclick="showQuickSaleRecord(\'${escAttr(record.id)}\')">View details</button>';
  const action = '\n            ${ZEZMS.receiptPrintCopy.button(record)}';
  const edit = "button.textContent = 'Edit';\n      button.dataset.receiptEdit";
  return [
    [insertion, source + '\n' + insertion],
    [receipt, receipt + action],
    [quick, quick + action],
    [edit, edit.replace("'Edit'", "'Edit sale'")]
  ];
}

function transformPrintCopy(html, changes) {
  for (const [before, after] of changes) {
    const parts = html.split(before);
    if (parts.length !== 2) throw Error('Unexpected change in print copy integration');
    html = parts.join(after);
  }
  return html;
}

function withoutPrintCopy(html) {
  if (!html.includes('ZEZMS.receiptPrintCopy =')) return html;
  const delivery = require('./build-pr11-delivery.cjs');
  const source = delivery.assetBytes('js/receipt-print-copy.js').toString('utf8');
  return transformPrintCopy(html, edits(source).reverse().map(([a,b]) => [b,a]));
}

module.exports = {edits, transformPrintCopy, withoutPrintCopy};
