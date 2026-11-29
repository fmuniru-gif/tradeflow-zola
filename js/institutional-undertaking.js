/* A4 payment-plan document for purchases by organisations. */
(function () {
  'use strict';

  const route = 'institutional-undertaking';
  const formId = 'institutionalUndertakingForm';
  const documents = ZEZMS.undertakingDocuments;
  const {
    amount, cents, formatDate, today, moneyInput, dateInput, reference, requireUpfront,
    inputField, rowInput, productEditorHTML, editProductRows, resetProductRows, fillProductPrice,
    requireGoods, updateGoods, writeGoods, buildUndertakingPDF, submitAgreement
  } = documents;
  const wholeDaysInput = 'type="number" min="0" step="1" required';
  const dailyRateInput = 'type="number" min="0" step="0.0001" required';

  function organisationField(name, label, attributes) {
    return inputField('institutional-' + name, name, label, attributes);
  }

  function instalmentRow(index) {
    const id = 'institutional-instalment-' + index;
    return `<div data-institutional-instalment class="card" style="margin-bottom:8px">
      <div class="grid g2">
        ${inputField(id + '-date', 'due', 'Instalment due date', dateInput)}
        ${inputField(id + '-amount', 'instalment', 'Instalment amount (GH₵)', moneyInput)}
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
        ${productEditorHTML('institutional')}
        <h3>Payment plan</h3>
        <div class="grid g2">
          ${organisationField('date', 'Agreement date', `${dateInput} value="${today()}"`)}
          ${organisationField('initial', 'Upfront payment (GH₵)', moneyInput)}
        </div>
        <p>Enter each instalment in due-date order. The instalments must add up to the balance after the upfront payment.</p>
        <div data-instalment-rows data-next-row="2">${instalmentRow(1)}</div>
        <button class="btn sm ghost" type="button" data-add-instalment>Add instalment</button>
        <p data-institutional-totals aria-live="polite"></p>
        <h3>Late-payment terms</h3>
        <div class="grid g2">
          ${organisationField('graceDays', 'First instalment grace period (working days)', wholeDaysInput)}
          ${organisationField('dailyRate', 'Daily late-payment penalty (%)', dailyRateInput)}
        </div>
        <p class="muted">Grace applies only to the first instalment. For later instalments, daily charges start the day after payment is due. Enter 0 for a term that does not apply.</p>
        <div class="row">
          <button class="btn" type="submit">Generate A4 PDF</button>
          <button class="btn ghost" type="reset">Clear form</button>
        </div>
        <p data-bnpl-status role="status"></p>
      </form>
    </section>`;
  }

  const text = input => input.value.trim().replace(/\s+/g, ' ');

  function instalments(form) {
    return Array.from(form.querySelectorAll('[data-institutional-instalment]'), row => ({
      due: rowInput(row, 'due').value,
      amount: cents(rowInput(row, 'instalment').value)
    }));
  }

  function updateTotals(form) {
    const total = updateGoods(form);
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
    const { goods, total } = requireGoods(form);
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
    const graceDays = Number(fields.graceDays.value);
    const dailyRate = Number(fields.dailyRate.value);
    if (fields.graceDays.value === '' || !Number.isSafeInteger(graceDays) || graceDays < 0) {
      throw Error('Enter the grace period in whole working days. Enter 0 for no grace period.');
    }
    if (fields.dailyRate.value === '' || !Number.isFinite(dailyRate) || dailyRate < 0) {
      throw Error('Enter a daily penalty rate of 0% or higher.');
    }
    return { ...details, date, total, initial, balance, goods, schedule, graceDays, dailyRate,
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
      writeGoods(pdf, span, agreement.goods);
      pdf.ensureSpace(117);
      pdf.heading('Payment plan', 12);
      pdf.table(['Agreed total (GHS)', 'Upfront payment (GHS)', 'Remaining balance (GHS)'],
        [[amount(agreement.total), amount(agreement.initial), amount(agreement.balance)]],
        [span / 3, span / 3, span / 3]);
      pdf.table(['Instalment', 'Due date', 'Amount due (GHS)'],
        agreement.schedule.map((entry, index) => [String(index + 1), formatDate(entry.due), amount(entry.amount)]),
        [span / 4, span / 2, span / 4]);
      const undertaking = 'The authorised signatory agrees for the organisation to the plan and to upfront payment before release of the goods.';
      const grace = agreement.graceDays
        ? 'Only instalment 1 has ' + agreement.graceDays + ' working ' + (agreement.graceDays === 1 ? 'day' : 'days')
          + ' of grace after its due date, excluding weekends and Ghanaian public holidays. Charges start the day after grace ends or, for later instalments, the day after the due date.'
        : 'The first instalment has 0 working days of grace. Daily charges start on the calendar day after each instalment is due.';
      const rate = agreement.dailyRate.toLocaleString('en-GH', { maximumFractionDigits: 4 });
      const penalty = 'The penalty is ' + rate + '% per calendar day on each instalment\'s unpaid overdue principal until that principal is paid. Accrued penalties remain payable. These terms are subject to applicable law and required notices.';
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
    fillProductPrice(event.target);
    updateTotals(form);
  });

  document.addEventListener('click', event => {
    const button = event.target.closest?.('button');
    const form = button?.form;
    if (form?.id !== formId || !documents.canGenerate()) return;
    if (editProductRows(form, button, 'institutional')) {
      updateTotals(form);
      return;
    }
    if (button.matches('[data-add-instalment]')) {
      const rows = form.querySelector('[data-instalment-rows]');
      rows.insertAdjacentHTML('beforeend', instalmentRow(rows.dataset.nextRow++));
      rows.lastElementChild.querySelector('input').focus();
    } else if (button.matches('[data-remove-row]')) {
      const row = button.closest('[data-institutional-instalment]');
      if (row.parentElement.children.length > 1) row.remove();
    } else return;
    updateTotals(form);
  });

  document.addEventListener('reset', event => {
    const form = event.target;
    if (form.id !== formId) return;
    form.querySelector('[data-bnpl-status]').textContent = '';
    queueMicrotask(() => {
      resetProductRows(form, 'institutional');
      const rows = form.querySelector('[data-instalment-rows]');
      rows.innerHTML = instalmentRow(1);
      rows.dataset.nextRow = '2';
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
