// Installed beside the A5 template. The only editable values live in this
// modal's inputs. Never send a draft through the saved-document reprint API.
ZEZMS.receiptPrintCopy = (function () {
  'use strict';

  function allowed() {
    const auth = ZEZMS.staffAuth;
    return !!session.cashier && (auth?.isActive()
      ? auth.can('VIEW_RECEIPTS') && auth.can('MANAGE_DOCUMENTS')
      : isElevated());
  }

  function available(source, quick) {
    const lines = quick ? source?.details?.lines : source?.lines;
    return Array.isArray(lines) && lines.length > 0 && !source.voided
      && !['VOID', 'UNDONE'].includes(source.status);
  }

  function button(record) {
    const quick = record.kind === 'QUICK';
    if (!available(record.source, quick) || !allowed()) return '';
    return `<button type="button" class="btn sm ghost" data-print-copy="${escAttr(record.id)}"
      onclick="ZEZMS.receiptPrintCopy.open(this.dataset.printCopy,${quick})">Edit for print</button>`;
  }

  function lookup(id, quick) {
    if (!id || !allowed()) return null;
    const rows = quick
      ? DB.inventoryTxns.filter(t => t.id === id && t.type === 'SALE_OUT' && t.subtype === 'QUICK')
      : DB.receipts.filter(r => r.receiptNo === id || r.receiptRef === id);
    return rows.length === 1 && available(rows[0], quick) ? rows[0] : null;
  }

  function snapshot(record, quick) {
    const source = structuredClone(record);
    const sale = normalizeReceiptPayload(quick ? {
      ...source, lines:source.details.lines, contact:source.customerPhone,
      subtotal:source.amount, grossTotal:source.amount, vatRate:0, withholdingTaxRate:0
    } : source);
    sale.receiptNo = source.receiptRef || source.receiptNo || source.id;
    for (const [i, line] of sale.lines.entries()) {
      const raw = (quick ? source.details.lines : source.lines)[i];
      if (raw.uPrice == null && raw.price == null && line.qty > 0) {
        line.uPrice = round2((line.total + line.disc) / line.qty);
      }
    }
    return sale;
  }

  function priceCopy(sale, prices) {
    const lines = sale.lines.map((line, i) => {
      const text = prices[i].trim();
      if (!/^\d+(?:\.\d{1,2})?$/.test(text)) throw Error('Enter a price with up to two decimal places for item ' + (i + 1) + '.');
      const uPrice = Number(text);
      const total = round2(line.qty * uPrice - line.disc);
      if (!(line.qty > 0) || line.disc < 0 || total < 0 || !Number.isSafeInteger(Math.round(total * 100))) {
        throw Error('Check the price, quantity and discount for item ' + (i + 1) + '.');
      }
      return { ...line, uPrice, total };
    });
    const subtotal = lines.reduce((sum, line) => sum + line.total, 0);
    const totals = calculateSaleOutTaxSummary(subtotal, sale.vatRate, sale.withholdingTaxRate);
    if (!Number.isSafeInteger(Math.round(totals.grossTotal * 100))) throw Error('The total is too large.');
    return { ...sale, ...totals, lines, total:totals.grossTotal };
  }

  // Reuse the branded header and item table. Replace the entire payment area
  // so neither the original payment nor a synthetic payment can be inferred.
  function paper(copy, logo) {
    const template = document.createElement('template');
    template.innerHTML = receiptPaperHTML(copy, logo);
    const part = selector => template.content.querySelector(selector);
    part('.receipt-title').textContent = 'EDITED RECEIPT COPY';
    part('.receipt-signature').remove();
    part('.receipt-thanks').textContent = 'For reference only. Not proof of payment.';
    part('.receipt-summary').innerHTML = `
      <div>Subtotal &nbsp; ${fmt(copy.subtotal)}</div>
      <div>VAT (${fmtN(copy.vatRate)}%) &nbsp; ${fmt(copy.vatAmount)}</div>
      ${copy.withholdingTax ? `<div>Withholding tax (${fmtN(copy.withholdingTaxRate)}%) &nbsp; −${fmt(copy.withholdingTax)}</div>` : ''}
      <div><b>Edited total &nbsp; ${fmt(copy.netAmountCollectible)}</b></div>`;
    return template.innerHTML;
  }

  function print(copy) {
    const title = 'Edited copy ' + copy.receiptNo;
    return ZEZPrint.printDocument({
      documentType:'receipt', documentId:'COPY-' + copy.receiptNo, copies:1, isReprint:true,
      createHtml:logo => `<!doctype html><html><head><meta charset="utf-8"><title>${esc(title)}</title>
        <style>${receiptPrintStyles(logo)}</style></head><body>${paper(copy, logo)}</body></html>`,
      systemPrint:() => ZEZPrint.printWithTransport('system-dialog', paper(copy), { title, styles:receiptPrintStyles() })
    });
  }

  function open(id, quick = false) {
    const record = lookup(id, quick);
    if (!record) return toast('This sale is unavailable for print editing.', 'err');
    const original = JSON.stringify(record);
    const staff = session.sharedUserId || session.cashier;
    const sale = snapshot(record, quick);
    openModal(`<section id="receiptPrintCopy" aria-labelledby="printCopyTitle">
      <style>
        #receiptPrintCopy .copy-item{display:grid;grid-template-columns:minmax(0,1fr) minmax(7rem,38%);align-items:center;gap:10px;padding:12px 0;border-bottom:1px solid #475569;overflow-wrap:anywhere}
        #receiptPrintCopy input{min-width:0;width:100%;font-size:16px;color:#f8fafc;background:#081221}
        #receiptPrintCopy .field{min-width:0;margin:0}
        #receiptPrintCopy [role=alert]{color:#fda4af}
        #receiptPrintCopy button:disabled{opacity:.5}
      </style>
      <h3 id="printCopyTitle">Edit for print</h3>
      <b>${esc(sale.receiptNo)}</b> · ${esc(sale.customer || 'Walk-in')}
      <p class="muted">Prices apply to this copy only. The sale and payments stay unchanged. The copy is labelled “Edited receipt copy” and omits payment details.</p>
      ${sale.lines.map((line,i) => `<div class="copy-item">
        <div><b>${i+1}. ${esc(line.product)}</b><div class="muted">Qty ${fmtN(line.qty)} × ${fmt(line.uPrice)}${line.disc ? ' − ' + fmt(line.disc) + ' discount' : ''}</div>
        <strong data-copy-line></strong></div>
        <label class="field">Unit price (₵)<input aria-label="Unit price for item ${i+1}" autocomplete="off" type="text" inputmode="decimal" value="${line.uPrice.toFixed(2)}"></label>
      </div>`).join('')}
      <p role="alert"></p>
      <div class="statline"><span>Edited total after taxes</span><strong data-copy-total aria-live="polite"></strong></div>
      <div class="row" style="margin-top:16px">
        <button type="button" class="btn" data-copy-print>Print edited copy</button>
        <button type="button" class="btn ghost" data-copy-reset>Reset prices</button>
        <button type="button" class="btn ghost" onclick="closeModal()">Cancel</button>
      </div></section>`);
    const root = document.getElementById('receiptPrintCopy');
    const inputs = [...root.querySelectorAll('input')];
    const amounts = root.querySelectorAll('[data-copy-line]');
    const total = root.querySelector('[data-copy-total]');
    const error = root.querySelector('[role=alert]');
    const submit = root.querySelector('[data-copy-print]');
    function refresh() {
      try {
        const copy = priceCopy(sale, inputs.map(input => input.value));
        amounts.forEach((el,i) => { el.textContent = fmt(copy.lines[i].total); });
        total.textContent = fmt(copy.netAmountCollectible);
        error.textContent = '';
        submit.disabled = !copy.lines.some((line,i) => line.uPrice !== sale.lines[i].uPrice);
        return copy;
      } catch (e) {
        amounts.forEach(el => { el.textContent = ''; });
        total.textContent = '—';
        error.textContent = e.message;
        submit.disabled = true;
      }
    }
    root.addEventListener('input', refresh);
    root.querySelector('[data-copy-reset]').onclick = () => {
      inputs.forEach(input => { input.value = input.defaultValue; });
      refresh();
    };
    submit.onclick = async () => {
      const copy = refresh();
      if (!copy || submit.disabled || !root.isConnected) return;
      if (staff !== (session.sharedUserId || session.cashier) || JSON.stringify(lookup(id, quick)) !== original) {
        closeModal();
        return toast('The sale or your access changed. Reopen the record in Sales Records.', 'warn');
      }
      closeModal();
      try { await print(copy); } catch (e) { toast(e.message, 'err'); }
    };
    refresh();
    inputs[0].select();
  }

  return Object.freeze({button, open});
}());
