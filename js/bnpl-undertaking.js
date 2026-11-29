/* Generates a document from a temporary form. No customer data is written to TradeFlow storage. */
(function () {
  'use strict';

  const formId = 'bnplUndertakingForm';
  const money = new Intl.NumberFormat('en-GH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const dateFormat = new Intl.DateTimeFormat('en-GB', {
    day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Africa/Accra'
  });
  const formatDate = date => dateFormat.format(new Date(date + 'T00:00:00Z'));
  const amount = pesewas => money.format(pesewas / 100);
  const moneyInput = 'type="number" min="0.01" max="99999999.99" step="0.01" required';
  const dateInput = 'type="date" min="2000-01-01" max="9998-12-31" required';
  const today = () => new Date().toISOString().slice(0, 10);
  function canGenerate() {
    if (!session.cashier) return false;
    const auth = ZEZMS.staffAuth;
    const role = auth?.getContext().role;
    return (role === 'OWNER' || role === 'ADMIN') && auth.can('MANAGE_DOCUMENTS');
  }

  function cents(value) {
    return value !== '' && Number.isFinite(Number(value)) ? Math.round(Number(value) * 100) : NaN;
  }

  function requireUpfront(total, initial, minimumPercent) {
    if (!(total > 0 && initial > 0 && initial >= Math.round(total * minimumPercent / 100))) {
      throw Error('Enter an upfront payment of at least ' + minimumPercent + '% of the total price.');
    }
    if (initial >= total) throw Error('The upfront payment must leave a balance to pay.');
  }

  function reference(prefix, date) {
    return prefix + '-' + date.replace(/-/g, '') + '-' + crypto.randomUUID().slice(0, 13).replace('-', '').toUpperCase();
  }

  function paymentTerms(fields, total) {
    const date = fields.date.value;
    const agreement = new Date(date + 'T00:00:00Z');
    const initial = cents(fields.initial.value);
    const minimum = Math.round(total * 0.60);
    const dueDate = Number.isFinite(agreement.getTime())
      ? new Date(Date.UTC(agreement.getUTCFullYear(), agreement.getUTCMonth() + 1, 0)).toISOString().slice(0, 10)
      : '';
    return { date, dueDate, day: agreement.getUTCDate(), total, initial, minimum, balance: total - initial };
  }

  function field(name, label, attributes) {
    return inputField('bnpl-' + name, name, label, attributes);
  }

  function inputField(id, name, label, attributes) {
    return `<div class="field"><label for="${id}">${label}</label><input id="${id}" name="${name}" ${attributes}></div>`;
  }

  function currentProductNames() {
    const period = getLatestMonth();
    const names = new Set();
    for (const row of DB.stockRows || []) {
      if (!row || Number(row.year) !== Number(period.year) || Number(row.month) !== Number(period.month)) continue;
      const product = currentProductMasterForStockRow(row);
      if (product?.name) names.add(product.name);
    }
    return [...names].sort((left, right) => left.localeCompare(right));
  }

  function productOptionsHTML(names) {
    return names.map(name => `<option value="${escAttr(name)}"></option>`).join('');
  }

  function refreshProducts(form) {
    const list = form.querySelector('datalist');
    const names = currentProductNames();
    if (list.options.length !== names.length || names.some((name, index) => name !== list.options[index].value)) {
      list.innerHTML = productOptionsHTML(names);
    }
  }

  function selectedPrice(productInput) {
    const name = productInput.value;
    if (!Array.from(productInput.list.options).some(option => option.value === name)) return null;
    const price = getBaseUnitPrice(name);
    return price > 0 ? price.toFixed(2) : '';
  }

  function productRow(prefix, index) {
    const id = prefix + '-product-' + index;
    return `<div data-undertaking-product class="card" style="margin-bottom:8px">
      <div class="grid g2">
        ${inputField(id, 'product', 'Product / model', `list="${prefix}-products" maxlength="120" required`)}
        ${inputField(id + '-quantity', 'quantity', 'Quantity', 'type="number" min="1" max="9999" step="1" value="1" required')}
        ${inputField(id + '-price', 'unitPrice', 'Unit price (GH₵)', moneyInput)}
        <div class="field"><span class="muted">Line total</span><output data-line-total></output></div>
        ${prefix === 'bnpl' ? inputField(id + '-serial', 'serial', 'Serial number (optional)', 'maxlength="65" spellcheck="false"') : ''}
      </div>
      <button class="btn sm ghost" type="button" data-remove-product>Remove product</button>
    </div>`;
  }

  function productEditorHTML(prefix) {
    return `<h3>Products</h3>
      <p class="muted">Select a product from the open month to load its selling price. Enter the agreed unit price and quantity for each item.</p>
      <datalist id="${prefix}-products">${productOptionsHTML(currentProductNames())}</datalist>
      <div data-product-rows data-next-row="2">${productRow(prefix, 1)}</div>
      <button class="btn sm ghost" type="button" data-add-product>Add product</button>`;
  }

  const rowInput = (row, name) => row.querySelector(`[name="${name}"]`);

  function editProductRows(form, button, prefix) {
    const rows = form.querySelector('[data-product-rows]');
    if (button.matches('[data-add-product]')) {
      rows.insertAdjacentHTML('beforeend', productRow(prefix, rows.dataset.nextRow++));
      rows.lastElementChild.querySelector('input').focus();
      return true;
    }
    if (button.matches('[data-remove-product]')) {
      if (rows.children.length > 1) button.closest('[data-undertaking-product]').remove();
      return true;
    }
    return false;
  }

  function resetProductRows(form, prefix) {
    const rows = form.querySelector('[data-product-rows]');
    rows.innerHTML = productRow(prefix, 1);
    rows.dataset.nextRow = '2';
  }

  function fillProductPrice(input) {
    if (input.name !== 'product') return;
    const price = selectedPrice(input);
    if (price !== null) rowInput(input.closest('[data-undertaking-product]'), 'unitPrice').value = price;
  }

  function productValues(form) {
    const goods = Array.from(form.querySelectorAll('[data-undertaking-product]'), row => {
      const name = rowInput(row, 'product').value.trim().replace(/\s+/g, ' ');
      const quantity = Number(rowInput(row, 'quantity').value);
      const unitPrice = cents(rowInput(row, 'unitPrice').value);
      const serial = rowInput(row, 'serial')?.value.trim();
      return { name, quantity, unitPrice, serial, total: quantity * unitPrice };
    });
    const total = goods.reduce((sum, item) => sum + (item.total || 0), 0);
    return { goods, total };
  }

  function requireGoods(form) {
    const values = productValues(form);
    if (!values.goods.length || values.goods.some(item => !item.name || !Number.isInteger(item.quantity)
      || item.quantity < 1 || !(item.unitPrice > 0))) {
      throw Error('Enter a product, whole-number quantity and positive unit price on each product line.');
    }
    if (!Number.isSafeInteger(values.total) || values.total > 9999999999) throw Error('The agreement total is too large.');
    return values;
  }

  function updateGoods(form) {
    const { goods, total } = productValues(form);
    const outputs = form.querySelectorAll('[data-line-total]');
    goods.forEach((item, index) => {
      outputs[index].textContent = item.total > 0 ? 'GH₵ ' + amount(item.total) : '';
    });
    return total;
  }

  function writeGoods(pdf, span, goods) {
    pdf.ensureSpace(65);
    pdf.y += 7;
    pdf.heading('Goods covered', 12);
    pdf.table(['Product / model', 'Qty', 'Unit price (GHS)', 'Line total (GHS)'],
      goods.map(good => [
        good.name + (good.serial ? ' | Serial: ' + good.serial : ''),
        String(good.quantity), amount(good.unitPrice), amount(good.total)
      ]), [span - 224, 36, 94, 94]);
  }

  function viewHTML() {
    if (!canGenerate()) return '';
    return `<section class="card" style="max-width:850px">
      <form id="${formId}" data-undertaking autocomplete="off" method="dialog">
        <p class="muted">For customers on a regular payroll. The offer opens on the 20th. Pay at least 60% upfront and the balance by the last day of the same month.</p>
        <h3>Customer details</h3>
        <div class="grid g2">
          ${field('customer', 'Full name', 'maxlength="100" required')}
          ${field('phone', 'Telephone number', 'type="tel" maxlength="30" required')}
          ${field('employer', 'Employer / place of work', 'maxlength="120" required')}
          ${field('card', 'Ghana Card number', 'maxlength="30" spellcheck="false" required')}
        </div>
        ${productEditorHTML('bnpl')}
        <h3>Payment</h3>
        <div class="grid g2">
          ${field('date', 'Agreement date', `${dateInput} value="${today()}"`)}
          ${field('receipt', 'Sale receipt reference (optional)', 'maxlength="65" spellcheck="false"')}
          ${field('initial', 'Upfront payment (GH₵)', moneyInput)}
        </div>
        <p data-bnpl-payment aria-live="polite"></p>
        <p class="muted">Customer details appear in the PDF and are kept only in this form until you generate it or leave the page. Store the signed copies securely.</p>
        <div class="row">
          <button class="btn" type="submit">Generate A4 PDF</button>
          <button class="btn ghost" type="reset">Clear form</button>
        </div>
        <p data-bnpl-status role="status"></p>
      </form>
    </section>`;
  }

  function updatePayment(form) {
    const terms = paymentTerms(form.elements, updateGoods(form));
    const parts = [];
    if (terms.total > 0) {
      parts.push('Package total GH₵ ' + amount(terms.total), 'Minimum upfront payment GH₵ ' + amount(terms.minimum));
    }
    if (terms.initial > 0 && terms.balance >= 0) parts.push('Balance GH₵ ' + amount(terms.balance));
    if (terms.dueDate) parts.push('Due ' + formatDate(terms.dueDate));
    form.querySelector('[data-bnpl-payment]').textContent = parts.join(' · ');
  }

  function readAgreement(form) {
    const fields = form.elements;
    const details = Object.fromEntries(['customer', 'phone', 'employer', 'card', 'receipt'].map(
      fieldName => [fieldName, fields[fieldName].value.trim().replace(/\s+/g, ' ')]
    ));
    if (['customer', 'phone', 'employer', 'card'].some(key => !details[key])) {
      throw Error('Enter the customer’s full name, telephone, workplace and Ghana Card number.');
    }
    const digits = details.phone.replace(/\D/g, '');
    if (!/^\+?[\d() -]+$/.test(details.phone) || digits.length < 7 || digits.length > 15) {
      throw Error('Enter a valid telephone number.');
    }
    const { goods, total } = requireGoods(form);
    const terms = paymentTerms(fields, total);
    if (!terms.dueDate || terms.day < 20) throw Error('Set the agreement date from the 20th through the last day of the offer month.');
    requireUpfront(terms.total, terms.initial, 60);
    return { ...details, ...terms, goods, ref: reference('BNPL', terms.date), representative: session.cashier };
  }

  async function buildUndertakingPDF(agreement, title, body, signatureLabel, signatory) {
    const { SimplePDF, loadDocumentWatermark } = ZEZMS.pdfExport;
    const brand = ZEZMS.documentBranding;
    const watermark = await loadDocumentWatermark();
    const pdf = new SimplePDF({ width: 595.28, height: 841.89 }, { margin: 40, watermark });
    const measure = document.createElement('canvas').getContext('2d');
    const nativeDraw = pdf.drawText.bind(pdf);
    const unicode = /[^\x20-\x7E]/;
    const font = (size, bold) => (bold ? 'bold ' : '') + size + 'px Arial, sans-serif';
    function widthOf(line, size, bold) {
      if (!unicode.test(line)) return brand.pdfTextWidth(line, size, bold);
      measure.font = font(size, bold);
      return measure.measureText(line).width;
    }
    // Keep names intact where the standard PDF fonts cannot represent the spelling.
    pdf.drawText = function (value, x, top, size, bold, align) {
      const line = String(value);
      if (!unicode.test(line)) return nativeDraw(line, x, top, size, bold, align);
      const scale = 4;
      const canvas = document.createElement('canvas');
      const width = Math.ceil(widthOf(line, size, bold) + 4);
      const height = Math.ceil(size * 1.5);
      canvas.width = Math.ceil(width * scale / 8) * 8;
      canvas.height = height * scale;
      const ctx = canvas.getContext('2d');
      ctx.scale(scale, scale);
      ctx.font = font(size, bold);
      ctx.fillText(line, 2, size);
      const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      const mask = [];
      for (let index = 3; index < pixels.length; index += 32) {
        let byte = 0;
        for (let bit = 0; bit < 8; bit += 1) byte = (byte << 1) | (pixels[index + 4 * bit] >= 128 ? 1 : 0);
        mask.push(byte.toString(16).padStart(2, '0'));
      }
      const actualText = 'FEFF' + line.split('').map(char => char.charCodeAt(0).toString(16).padStart(4, '0')).join('');
      const aligned = align === 'center' ? x - (width - 4) / 2 : align === 'right' ? x - (width - 4) : x;
      // The invisible text anchor lets PDF readers extract the value in ActualText.
      pdf.command('/Span << /ActualText <' + actualText + '> >> BDC\nq BT /F1 ' + size
        + ' Tf 3 Tr ' + aligned + ' ' + pdf.baseline(top, size) + ' Td (x) Tj ET Q\nEMC\nq 0 g '
        + (canvas.width / scale) + ' 0 0 ' + height + ' ' + (aligned - 2) + ' ' + (pdf.height - top - height)
        + ' cm\nBI /W ' + canvas.width + ' /H ' + canvas.height + ' /IM true /D [1 0] /F /AHx ID\n'
        + mask.join('') + '>\nEI\nQ');
    };
    const left = pdf.margin;
    const right = pdf.width - left;
    const span = right - left;
    const addPage = pdf.addPage.bind(pdf);
    pdf.addPage = () => {
      addPage();
      pdf.drawText(agreement.ref, left, 22, 9, true);
    };

    function wrap(value, maxWidth, size, bold) {
      const lines = [];
      let line = '';
      for (const character of String(value)) {
        if (line && widthOf(line + character, size, bold) > maxWidth) {
          const split = line.lastIndexOf(' ');
          lines.push(split < 0 ? line : line.slice(0, split));
          line = split < 0 ? '' : line.slice(split + 1);
        }
        if (line || character !== ' ') line += character;
      }
      if (line) lines.push(line);
      return lines;
    }
    pdf.wrap = (value, width, size) => wrap(value, width, size, false);

    function write(value, x = left, maxWidth = span, size = 10, bold = false) {
      const lines = wrap(value, maxWidth, size, bold);
      pdf.ensureSpace(lines.length * (size + 3) + 2);
      lines.forEach(line => {
        pdf.drawText(line, x, pdf.y, size, bold);
        pdf.y += size + 3;
      });
    }

    function item(label, value) {
      const offset = 122;
      pdf.ensureSpace(wrap(value, span - offset, 10, false).length * 13 + 5);
      pdf.drawText(label, left, pdf.y, 10, true);
      write(value, left + offset, span - offset);
      pdf.y += 3;
    }

    const business = DB.business || BUSINESS;
    brand.pdfHeader(pdf);
    write(business.name || 'ZOLA ELECTRONICS ZONE', left, span, 14, true);
    write([business.address, business.tel].filter(Boolean).join('  |  '), left, span, 9);
    pdf.y += 8;
    pdf.line(left, pdf.y, right, pdf.y, 0.24);
    pdf.y += 12;
    pdf.heading(title, 18);
    item('Undertaking reference', agreement.ref);
    item('Agreement date', formatDate(agreement.date));
    pdf.y += 7;
    const half = (span - 35) / 2;
    const signatureRows = Math.max(wrap(agreement.representative, half, 9, true).length,
      signatory ? wrap(signatory, half, 9, true).length : 0);
    const signatureHeight = signatureRows * 12 + 87;
    function keepWithSignatures(paragraphs, additionalHeight) {
      const textHeight = paragraphs.reduce((height, paragraph) => height + wrap(paragraph, span, 10, false).length * 13, 0);
      pdf.ensureSpace(textHeight + additionalHeight + signatureHeight);
    }
    body({ pdf, write, item, span, keepWithSignatures });
    pdf.ensureSpace(signatureHeight);
    pdf.y += 9;
    const namesY = pdf.y;
    write(agreement.representative, left, half, 9, true);
    if (signatory) {
      pdf.y = namesY;
      write(signatory, right - half, half, 9, true);
    }
    pdf.y = namesY + signatureRows * 12;
    pdf.signatures('For Zola Electronics Zone', signatureLabel, { approved: true });
    pdf.drawText('Date: ______________________', left + half / 2, pdf.y + 2, 8.5, false, 'center');
    pdf.drawText('Date: ______________________', right - half / 2, pdf.y + 2, 8.5, false, 'center');
    return pdf.finish();
  }

  function buildPDF(agreement) {
    return buildUndertakingPDF(agreement, 'BUY NOW, PAY LATER UNDERTAKING', ({ pdf, write, item, span, keepWithSignatures }) => {
      pdf.heading('Customer details', 12);
      item('Full name', agreement.customer);
      item('Telephone', agreement.phone);
      item('Employer / workplace', agreement.employer);
      item('Ghana Card number', agreement.card);
      if (agreement.receipt) item('Sale receipt reference', agreement.receipt);
      writeGoods(pdf, span, agreement.goods);
      pdf.ensureSpace(65);
      pdf.heading('Payment schedule', 12);
      pdf.table(['Package total (GHS)', 'Upfront payment (GHS)', 'Balance due (GHS)', 'Pay balance by'],
        [[amount(agreement.total), amount(agreement.initial), amount(agreement.balance), formatDate(agreement.dueDate)]],
        [span / 4, span / 4, span / 4, span / 4]);

      const terms = [
        'The customer confirms the details above and that they are on a regular payroll. The customer agrees to pay the upfront amount before taking the goods and to pay the remaining balance to Zola Electronics Zone by the due date shown above.',
        'Zola Electronics Zone agrees to release the goods after receiving the upfront payment. The total is the regular selling price, split into two payments with no extra charge for using the offer.',
        'This undertaking records the agreement. Keep the signed undertaking and the separate receipts for payments made. Each party should retain a signed copy.'
      ];
      keepWithSignatures(terms, 6 * terms.length);
      terms.forEach(term => { write(term); pdf.y += 6; });
    }, 'Customer signature');
  }

  function clearForm() {
    document.querySelectorAll('form[data-undertaking]').forEach(form => form.closest('section')?.remove());
  }

  document.addEventListener('input', event => {
    const form = event.target.form;
    if (form?.id !== formId || !canGenerate()) return;
    fillProductPrice(event.target);
    updatePayment(form);
  });

  document.addEventListener('click', event => {
    const button = event.target.closest?.('button');
    const form = button?.form;
    if (form?.id !== formId || !canGenerate()) return;
    if (editProductRows(form, button, 'bnpl')) updatePayment(form);
  });

  document.addEventListener('reset', event => {
    const form = event.target;
    if (form.id !== formId) return;
    form.querySelector('[data-bnpl-status]').textContent = '';
    queueMicrotask(() => {
      resetProductRows(form, 'bnpl');
      updatePayment(form);
    });
  });

  document.addEventListener('submit', event => {
    const form = event.target;
    if (form.id !== formId) return;
    event.preventDefault();
    submitAgreement(form, 'bnpl-undertaking', () => readAgreement(form), buildPDF);
  });

  async function submitAgreement(form, route, read, build) {
    const button = form.querySelector('[type="submit"]');
    if (button.disabled || !canGenerate() || currentView !== route) return;
    const status = form.querySelector('[data-bnpl-status]');
    button.disabled = true;
    try {
      const agreement = read();
      const bytes = await build(agreement);
      if (!form.isConnected || !canGenerate() || currentView !== route) return;
      const href = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
      const link = document.createElement('a');
      link.href = href;
      link.download = agreement.ref + '.pdf';
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(href), 2000);
      form.reset();
      status.textContent = 'PDF generated. Open the downloaded file and print it on A4 paper for both parties to sign.';
    } catch (error) {
      status.textContent = error.message;
    } finally {
      button.disabled = false;
    }
  }

  ZEZMS.bnplUndertaking = Object.freeze({ canGenerate, viewHTML, refreshProducts, clearForm });
  ZEZMS.undertakingDocuments = Object.freeze({
    canGenerate, cents, amount, formatDate, today, moneyInput, dateInput, reference, requireUpfront,
    inputField, rowInput, productEditorHTML, editProductRows, resetProductRows, fillProductPrice,
    requireGoods, updateGoods, writeGoods, buildUndertakingPDF, submitAgreement
  });
}());
