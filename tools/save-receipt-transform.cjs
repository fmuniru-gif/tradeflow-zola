'use strict';

// Both receipt buttons must pass through the same SALE_OUT, rollover, wallet,
// invoice and receipt-reference wrappers. The mode is local to one invocation.
function edits() {
  const originalButtons = `<div class="row" style="margin-top:12px">
          <button class="btn" style="flex:1" onclick="printReceiptSale()">🖨️ Print Receipt</button>
          <button class="btn ok" style="flex:1" onclick="quickSaleOut()">⚡ Quick Sale Out</button>
        </div>`;
  const buttons = `<div class="row" id="saleReceiptActions" style="margin-top:12px;align-items:stretch">
          <button type="button" class="btn" style="flex:1 1 138px;min-height:44px" onclick="printReceiptSale()">🖨️ Print Receipt</button>
          <button type="button" class="btn" style="flex:1 1 138px;min-height:44px;background:#1d4ed8" onclick="printReceiptSale({saveOnly:true})">Save Receipt</button>
          <button type="button" class="btn ok" style="flex:1 1 138px;min-height:44px" onclick="quickSaleOut()">⚡ Quick Sale Out</button>
        </div>
        <p class="muted" style="font-size:12px;margin:8px 0 0">Save Receipt records the sale without printing. You can print it later from Sales Records.</p>`;
  const completed = `  resetSaleOutForm();
  toast('Sale recorded · '+receiptNo);
  showReceiptModal(saleSnap);`;
  const withSave = `  resetSaleOutForm();
  if (options?.saveOnly === true) {
    const ref = ZEZMS.receiptReferencesR67X?.receiptRecord(receiptNo)?.receiptRef || receiptNo;
    render();
    toast('Receipt saved · ' + ref + ' · Available in Sales Records');
    return;
  }
  toast('Sale recorded · '+receiptNo);
  showReceiptModal(saleSnap);`;
  const edit = "button.textContent = 'Edit';\n      button.dataset.receiptEdit";
  return [
    [originalButtons, buttons],
    ['function printReceiptSale(){', 'function printReceiptSale(options){'],
    ['    previousPrintReceiptSale();', '    previousPrintReceiptSale.apply(this, arguments);'],
    [completed, withSave],
    ['Customer Name and Telephone are required for Print Receipt and optional for Quick Sale.',
     'Enter a customer name and telephone to save or print a receipt. Both are optional for Quick Sale Out.'],
    ['Customer Name is required to print a receipt.', 'Enter the customer name to save or print a receipt.'],
    ['Customer Telephone is required to print a receipt.', 'Enter the customer telephone to save or print a receipt.'],
    ['Withholding Tax is deducted from the amount collectible; it does not reduce the gross sale. It applies to Print Receipt sales only, not Quick Sale Out.',
     'Withholding tax reduces the amount collectible on saved and printed receipts. The gross sale stays the same. Quick Sale Out excludes withholding tax.'],
    ['The actual amount retained is added to this cash bucket for either Print Receipt or Quick Sale Out. Change is never counted as cash received.',
     'All three sale options add only the payment kept after giving change to this cash bucket.'],
    ['All Sale Out transactions · printed receipts and quick sales', 'All Sale Out transactions · receipts and quick sales'],
    [edit, edit.replace("'Edit'", "'Edit sale'")]
  ];
}

function transformSaveReceipt(html, changes) {
  for (const [before, after] of changes) {
    const parts = html.split(before);
    if (parts.length !== 2) throw Error('Unexpected change in Save Receipt integration: ' + before.slice(0, 60));
    html = parts.join(after);
  }
  return html;
}

function withoutSaveReceipt(html) {
  html = require('./webkit-storage-transform.cjs').withoutWebkitStorage(html);
  if (!html.includes('id="saleReceiptActions"')) return html;
  return transformSaveReceipt(html, edits().reverse().map(([a,b]) => [b,a]));
}

module.exports = {edits, transformSaveReceipt, withoutSaveReceipt};
