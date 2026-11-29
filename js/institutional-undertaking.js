/* A4 payment-plan document for purchases by organisations. */
(function () {
  'use strict';

  const route = 'institutional-undertaking';
  const formId = 'institutionalUndertakingForm';
  const documents = ZEZMS.undertakingDocuments;
  const {
    amount, cents, formatDate, today, moneyInput, dateInput, reference, requireUpfront,
    currentProductNames, productOptionsHTML, selectedPrice, buildUndertakingPDF, submitAgreement
  } = documents;

  function field(id, name, label, attributes) {
    return `<div class="field"><label for="${id}">${label}</label><input id="${id}" name="${name}" ${attributes}></div>`;
  }

  function organisationField(name, label, attributes) {
    return field('institutional-' + name, name, label, attributes);
  }

  function productRow(index) {
    const id = 'institutional-product-' + index;
    return `<div data-institutional-product class="card" style="margin-bottom:8px">
      <div class="grid g2">
        ${field(id, 'product', 'Product / model', 'list="institutional-products" maxlength="120" required')}
        ${field(id + '-quantity', 'quantity', 'Quantity', 'type="number" min="1" max="9999" step="1" value="1" required')}
        ${field(id + '-price', 'unitPrice', 'Unit price (GH₵)', moneyInput)}
        <div class="field"><span class="muted">Line total</span><output data-line-total></output></div>
      </div>
      <button class="btn sm ghost" type="button" data-remove-row>Remove product</button>
    </div>`;
  }

  function instalmentRow(index) {
    const id = 'institutional-instalment-' + index;
    return `<div data-institutional-instalment class="card" style="margin-bottom:8px">
      <div class="grid g2">
        ${field(id + '-date', 'due', 'Instalment due date', dateInput)}
        ${field(id + '-amount', 'instalment', 'Instalment amount (GH₵)', moneyInput)}
      </div>
      <button class="btn sm ghost" type="button" data-remove-row>Remove instalment</button>
    </div>`;
  }

  function viewHTML() {
    if (!documents.canGenerate()) return '';
    return `<section class="card" style="max-width:850px">
      <form id="${formId}" data-undertaking autocomplete="off" method="dialog">
        <p class="muted">For organisations paying at least half upfront and the remaining balance on agreed dates.</p>
        <h3>Organisation details</h3>
        <div class="grid g2">
          ${organisationField('organisation', 'Organisation name', 'maxlength="140" required')}
          ${organisationField('address', 'Organisation address', 'maxlength="140" required')}
          ${organisationField('signatory', 'Authorised signatory', 'maxlength="100" required')}
          ${organisationField('position', 'Signatory position', 'maxlength="100" required')}
          ${organisationField('phone', 'Telephone number', 'type="tel" maxlength="30" required')}
          ${organisationField('email', 'Email (optional)', 'type="email" maxlength="120"')}
          ${organisationField('procurement', 'Purchase order / procurement reference (optional)', 'maxlength="90"')}
          ${organisationField('delivery', 'Delivery arrangements (optional)', 'maxlength="180"')}
        </div>
        <h3>Products</h3>
        <p class="muted">Select a product from the open month to load its selling price. Enter the agreed unit price and quantity for each item.</p>
        <datalist id="institutional-products">${productOptionsHTML(currentProductNames())}</datalist>
        <div data-product-rows data-next-row="2">${productRow(1)}</div>
        <button class="btn sm ghost" type="button" data-add-product>Add product</button>
        <h3>Payment plan</h3>
        <div class="grid g2">
          ${organisationField('date', 'Agreement date', `${dateInput} value="${today()}"`)}
          ${organisationField('initial', 'Upfront payment (GH₵)', moneyInput)}
        </div>
        <p>Enter each instalment in due-date order. The instalments must add up to the balance after the upfront payment.</p>
        <div data-instalment-rows data-next-row="2">${instalmentRow(1)}</div>
        <button class="btn sm ghost" type="button" data-add-instalment>Add instalment</button>
        <p data-institutional-totals aria-live="polite"></p>
        <p class="muted">The undertaking includes five working days of grace and a one-time 1% penalty on the amount still overdue after grace.</p>
        <div class="row">
          <button class="btn" type="submit">Generate A4 PDF</button>
          <button class="btn ghost" type="reset">Clear form</button>
        </div>
        <p data-bnpl-status role="status"></p>
      </form>
    </section>`;
  }

  const text = input => input.value.trim().replace(/\s+/g, ' ');
  const rowInput = (row, name) => row.querySelector(`[name="${name}"]`);

  function products(form) {
    return Array.from(form.querySelectorAll('[data-institutional-product]'), row => {
      const name = text(rowInput(row, 'product'));
      const quantity = Number(rowInput(row, 'quantity').value);
      const unitPrice = cents(rowInput(row, 'unitPrice').value);
      return { name, quantity, unitPrice, total: quantity * unitPrice };
    });
  }

  function instalments(form) {
    return Array.from(form.querySelectorAll('[data-institutional-instalment]'), row => ({
      due: rowInput(row, 'due').value,
      amount: cents(rowInput(row, 'instalment').value)
    }));
  }

  function updateTotals(form) {
    const goods = products(form);
    const outputs = form.querySelectorAll('[data-line-total]');
    goods.forEach(({ total }, index) => {
      outputs[index].textContent = total > 0 ? 'GH₵ ' + amount(total) : '';
    });
    const total = goods.reduce((sum, item) => sum + (item.total || 0), 0);
    const initial = cents(form.elements.initial.value) || 0;
    const balance = total - initial;
    const scheduled = instalments(form).reduce((sum, item) => sum + (item.amount || 0), 0);
    const parts = ['Total GH₵ ' + amount(total), 'Minimum upfront GH₵ ' + amount(Math.round(total / 2))];
    if (balance >= 0) parts.push('Balance GH₵ ' + amount(balance));
    if (scheduled > 0) parts.push('Scheduled GH₵ ' + amount(scheduled));
    form.querySelector('[data-institutional-totals]').textContent = parts.join(' · ');
  }

  function readAgreement(form) {
    const fields = form.elements;
    const details = Object.fromEntries(['organisation', 'address', 'signatory', 'position', 'phone', 'email', 'procurement', 'delivery']
      .map(name => [name, text(fields[name])]));
    if (['organisation', 'address', 'signatory', 'position', 'phone'].some(name => !details[name])) {
      throw Error('Complete the organisation and authorised signatory details.');
    }
    const digits = details.phone.replace(/\D/g, '');
    if (!/^\+?[\d() -]+$/.test(details.phone) || digits.length < 7 || digits.length > 15) {
      throw Error('Enter a valid telephone number.');
    }
    const goods = products(form);
    if (!goods.length || goods.some(item => !item.name || !Number.isInteger(item.quantity)
      || item.quantity < 1 || !(item.unitPrice > 0))) {
      throw Error('Enter a product, whole-number quantity and positive unit price on each product line.');
    }
    const total = goods.reduce((sum, item) => sum + item.total, 0);
    if (!Number.isSafeInteger(total) || total > 9999999999) throw Error('The agreement total is too large.');
    const date = fields.date.value;
    const initial = cents(fields.initial.value);
    requireUpfront(total, initial, 50);
    const balance = total - initial;
    const schedule = instalments(form);
    if (schedule.some((item, index) => !item.due || item.due <= (index ? schedule[index - 1].due : date))) {
      throw Error('Enter instalment dates after the agreement date, in increasing order.');
    }
    if (!schedule.length || schedule.some(item => !(item.amount > 0))
      || schedule.reduce((sum, item) => sum + item.amount, 0) !== balance) {
      throw Error('The instalment amounts must add up to the remaining balance of GH₵ ' + amount(balance) + '.');
    }
    return { ...details, date, total, initial, balance, goods, schedule,
      ref: reference('INST', date), representative: session.cashier };
  }

  function buildPDF(agreement) {
    const signatory = agreement.signatory + ', ' + agreement.position;
    return buildUndertakingPDF(agreement, 'INSTITUTIONAL PAYMENT UNDERTAKING', ({ pdf, write, item, span, keepWithSignatures }) => {
      pdf.heading('Organisation details', 12);
      item('Organisation', agreement.organisation);
      item('Address', agreement.address);
      item('Authorised signatory', signatory);
      item('Telephone', agreement.phone);
      if (agreement.email) item('Email', agreement.email);
      if (agreement.procurement) item('Procurement reference', agreement.procurement);
      if (agreement.delivery) item('Delivery arrangements', agreement.delivery);
      pdf.ensureSpace(65);
      pdf.y += 7;
      pdf.heading('Goods covered', 12);
      pdf.table(['Product / model', 'Qty', 'Unit price (GHS)', 'Line total (GHS)'],
        agreement.goods.map(good => [good.name, String(good.quantity), amount(good.unitPrice), amount(good.total)]),
        [span - 224, 36, 94, 94]);
      pdf.ensureSpace(117);
      pdf.heading('Payment plan', 12);
      pdf.table(['Agreed total (GHS)', 'Upfront payment (GHS)', 'Remaining balance (GHS)'],
        [[amount(agreement.total), amount(agreement.initial), amount(agreement.balance)]],
        [span / 3, span / 3, span / 3]);
      pdf.table(['Instalment', 'Due date', 'Amount due (GHS)'],
        agreement.schedule.map((entry, index) => [String(index + 1), formatDate(entry.due), amount(entry.amount)]),
        [span / 4, span / 2, span / 4]);
      const undertaking = 'The organisation agrees to pay the upfront amount before release of the goods and to pay each instalment on the date listed above. The signatory confirms they are authorised to sign for the organisation.';
      const grace = 'Each instalment has a grace period of five working days after its due date. Working days are Monday to Friday, excluding public holidays in Ghana.';
      const penalty = 'If any part of an instalment remains unpaid at the end of the fifth working day, a one-time penalty of 1% applies to that unpaid overdue amount, subject to applicable law and required notices. The penalty does not compound.';
      const copies = 'Each party keeps a signed copy. Keep separate receipts for all payments made.';
      const headingHeight = 20;
      const paragraphGap = 6;
      keepWithSignatures([undertaking, grace, penalty, copies], headingHeight + paragraphGap * 3);
      write(undertaking);
      pdf.y += paragraphGap;
      pdf.heading('Default and late-payment penalty', 12);
      write(grace);
      pdf.y += paragraphGap;
      write(penalty);
      pdf.y += paragraphGap;
      write(copies);
    }, 'For the organisation', signatory);
  }

  document.addEventListener('input', event => {
    const form = event.target.form;
    if (form?.id !== formId || !documents.canGenerate()) return;
    if (event.target.name === 'product') {
      const price = selectedPrice(event.target);
      if (price !== null) rowInput(event.target.closest('[data-institutional-product]'), 'unitPrice').value = price;
    }
    updateTotals(form);
  });

  document.addEventListener('click', event => {
    const button = event.target.closest?.('button');
    const form = button?.form;
    if (form?.id !== formId || !documents.canGenerate()) return;
    const target = button.matches('[data-add-product]') ? ['product', productRow]
      : button.matches('[data-add-instalment]') ? ['instalment', instalmentRow] : null;
    if (target) {
      const [kind, template] = target;
      const rows = form.querySelector(`[data-${kind}-rows]`);
      rows.insertAdjacentHTML('beforeend', template(rows.dataset.nextRow++));
      rows.lastElementChild.querySelector('input').focus();
    } else if (button.matches('[data-remove-row]')) {
      const row = button.closest('[data-institutional-product], [data-institutional-instalment]');
      if (row.parentElement.children.length > 1) row.remove();
    } else return;
    updateTotals(form);
  });

  document.addEventListener('reset', event => {
    const form = event.target;
    if (form.id !== formId) return;
    form.querySelector('[data-bnpl-status]').textContent = '';
    queueMicrotask(() => {
      form.querySelector('[data-product-rows]').innerHTML = productRow(1);
      form.querySelector('[data-instalment-rows]').innerHTML = instalmentRow(1);
      updateTotals(form);
    });
  });

  document.addEventListener('submit', event => {
    const form = event.target;
    if (form.id !== formId) return;
    event.preventDefault();
    submitAgreement(form, route, () => readAgreement(form), buildPDF);
  });

  ZEZMS.institutionalUndertaking = Object.freeze({ viewHTML });
}());
