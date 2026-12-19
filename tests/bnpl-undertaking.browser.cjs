// Exercise the released form and PDF with disposable staff and customer data.
const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_CORE_PATH || 'playwright-core');
const { fixtureAsset } = require('./delivery-fixture.cjs');

const root = path.resolve(__dirname, '..');
const output = process.env.BNPL_QA_OUTPUT || fs.mkdtempSync(path.join(os.tmpdir(), 'zez-bnpl-'));
fs.mkdirSync(output, { recursive: true });
const mime = { '.html': 'text/html', '.js': 'application/javascript', '.jpg': 'image/jpeg', '.json': 'application/json' };
const server = http.createServer((request, response) => {
  const name = new URL(request.url, 'http://localhost').pathname.slice(1) || 'index.html';
  if (!/^[\w./-]+$/.test(name) || name.includes('..') || !fs.existsSync(path.join(root, name))) {
    response.writeHead(404);
    return response.end();
  }
  response.setHeader('Content-Type', mime[path.extname(name)] || 'application/octet-stream');
  response.end(fixtureAsset(name));
});
let browser;
after(async () => {
  if (browser) await browser.close();
  if (server.listening) await new Promise(resolve => server.close(resolve));
});

async function fixture(role, viewport) {
  if (!server.listening) await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  if (!browser) browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
  const context = await browser.newContext({ acceptDownloads: true, viewport });
  const origin = 'http://127.0.0.1:' + server.address().port;
  await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
  const page = await context.newPage();
  await page.clock.setFixedTime(new Date('2028-01-28T12:00:00Z'));
  const errors = [];
  page.on('pageerror', error => errors.push(String(error)));
  await page.goto(origin + '/index.html');
  await page.waitForFunction(() => !!window.ZEZMS?.institutionalUndertaking);
  await page.evaluate(() => ZEZMS.cloudSync.waitUntilReady(10000));
  await page.waitForFunction(() => !!localStorage.getItem('zezms_commercial_m5a1_state'));
  await page.evaluate(role => {
    DB.business = { name: 'ZOLA ELECTRONICS ZONE', address: 'Aliu Mahama Road, Tamale', tel: '0553486788' };
    DB.selectedYear = 2027;
    DB.selectedMonth = 12;
    DB.monthRollovers = [];
    DB.products = [
      { id: 'SYN-1', name: 'Synthetic Television 55', uPrice: 4000, useCatalogSellingPrice: true },
      { id: 'SYN-2', name: 'Historical Television', uPrice: 3500 },
      { id: 'SYN-3', name: 'Current Freezer', uPrice: 3000, useCatalogSellingPrice: true },
      { id: 'SYN-4', name: 'Catalog Only Television', uPrice: 3200 }
    ];
    DB.stockRows = [
      { id: 'ROW-1', productId: 'SYN-1', productName: 'Previous Television Name', year: 2028, month: 1, rStock: 2 },
      { id: 'ROW-2', productId: 'SYN-1', productName: 'Synthetic Television 55', year: 2028, month: 1, rStock: 1 },
      { id: 'ROW-3', productId: 'SYN-2', productName: 'Historical Television', year: 2027, month: 12, rStock: 2 },
      { id: 'ROW-4', productName: 'Current Freezer', year: '2028', month: '1', rStock: 0 }
    ];
    Object.assign(session, { cashier: 'Synthetic Staff', commercialRole: role, role: 'ADMIN' });
    document.getElementById('loginScreen').style.display = 'none';
    document.getElementById('appShell').style.display = 'flex';
    applyRoleUI();
  }, role);
  return { page, context, errors };
}

async function snapshot(page) {
  return page.evaluate(() => ({
    business: JSON.stringify(DB),
    queue: JSON.stringify(ZEZMS.cloudSync.getOutbox()),
    storage: JSON.stringify(localStorage)
  }));
}

test('product search follows the open month and refreshes while preserving the undertaking draft', async () => {
  const { page, context, errors } = await fixture('OWNER', { width: 1280, height: 900 });
  try {
    await page.evaluate(() => nav('bnpl-undertaking'));
    const options = () => page.locator('#bnpl-products option').evaluateAll(items => items.map(item => item.value));
    assert.deepEqual(await options(), ['Current Freezer', 'Synthetic Television 55']);
    const product = page.getByLabel('Product / model');
    const price = page.getByLabel('Unit price');
    await product.fill('Historical Television');
    assert.equal(await price.inputValue(), '');
    await product.fill('Synthetic Television 55');
    assert.equal(await price.inputValue(), '4000.00');
    await price.fill('4300.01');
    await page.getByLabel('Full name').fill('Synthetic Draft');
    await page.evaluate(() => {
      DB.monthRollovers = [{ targetYear: 2028, targetMonth: 2 }];
      render();
    });
    assert.deepEqual(await options(), []);
    await page.evaluate(() => {
      DB.stockRows.push({ id: 'ROW-5', productId: 'SYN-3', productName: 'Current Freezer', year: 2028, month: 2, rStock: 1 });
      render();
    });
    assert.deepEqual(await options(), ['Current Freezer']);
    assert.equal(await page.getByLabel('Full name').inputValue(), 'Synthetic Draft');
    assert.equal(await price.inputValue(), '4300.01');
    await product.fill('Current Freezer');
    assert.equal(await price.inputValue(), '3000.00');
    assert.deepEqual(errors, []);
  } finally {
    await context.close();
  }
});

test('Owner generates a branded A4 BNPL package with validated totals, exact customer data and no saved records', async () => {
  const { page, context, errors } = await fixture('OWNER', { width: 1280, height: 900 });
  try {
    const before = await snapshot(page);
    await page.locator('#mainNav [data-group="management"] .nav-group-toggle').click();
    await page.getByRole('button', { name: 'Buy Now, Pay Later', exact: true }).click();
    await page.getByLabel('Full name').fill('Synthetic Tɛst Customer');
    await page.getByLabel('Telephone number').fill('+233 55 000 0000');
    await page.getByLabel('Employer / place of work').fill('Synthetic Teaching Hospital');
    await page.getByLabel('Ghana Card number').fill('GHA-000000000-0');
    await page.getByLabel('Product / model').fill('Synthetic Television 55');
    assert.equal(await page.getByLabel('Unit price').inputValue(), '4000.00');
    await page.getByLabel('Unit price').fill('4300.01');
    await page.getByLabel('Serial number').fill('SN-SYN-001');
    await page.getByRole('button', { name: 'Add product' }).click();
    await page.getByLabel('Product / model').nth(1).fill('Current Freezer');
    assert.equal(await page.getByLabel('Unit price').nth(1).inputValue(), '3000.00');
    await page.getByLabel('Quantity').nth(1).fill('2');
    await page.getByRole('button', { name: 'Add product' }).click();
    await page.getByRole('button', { name: 'Remove product' }).nth(2).click();
    assert.equal(await page.getByLabel('Product / model').count(), 2);
    assert.match(await page.locator('[data-bnpl-payment]').innerText(), /Package total ₵ 10,300\.01/);
    await page.getByLabel('Sale receipt reference').fill('RCP-SYNTHETIC');
    await page.getByLabel('Agreement date').fill('2028-02-19');
    await page.getByLabel('Upfront payment').fill('6500');
    const generate = page.getByRole('button', { name: 'Generate A4 PDF' });
    await generate.click();
    assert.match(await page.locator('[data-bnpl-status]').innerText(), /from the 20th/);
    await page.getByLabel('Agreement date').fill('2028-02-20');
    await page.getByLabel('Upfront payment').fill('6180.00');
    await generate.click();
    assert.match(await page.locator('[data-bnpl-status]').innerText(), /at least 60%/);
    await page.getByLabel('Upfront payment').fill('10300.01');
    await generate.click();
    assert.match(await page.locator('[data-bnpl-status]').innerText(), /leave a balance/);
    await page.getByLabel('Upfront payment').fill('8240.01');
    assert.match(await page.locator('[data-bnpl-payment]').innerText(), /2,060\.00.*29 February 2028/);
    await page.evaluate(() => render());
    assert.equal(await page.getByLabel('Ghana Card number').inputValue(), 'GHA-000000000-0');

    const onDownload = page.waitForEvent('download');
    await generate.click();
    const download = await onDownload;
    assert.match(download.suggestedFilename(), /^BNPL-20280220-[A-F0-9]+\.pdf$/);
    const pdf = path.join(output, 'undertaking.pdf');
    await download.saveAs(pdf);
    const body = fs.readFileSync(pdf).toString('latin1');
    assert.match(body, /\/MediaBox \[0 0 595\.28 841\.89\]/);
    assert.match(body, /\/Count 1\b/);
    assert.match(body, /q \/GS1 gs 595\.28 0 0 841\.89/);
    assert.match(body, /\(APPROVED\)/);
    const pdfText = execFileSync('pdftotext', ['-layout', pdf, '-'], { encoding: 'utf8' });
    assert.match(pdfText, /Unit price \(₵\)/);
    for (const value of ['ZOLA ELECTRONICS ZONE', 'zolaelectronicszone.com', 'Synthetic Tɛst Customer', '+233 55 000 0000',
      'Synthetic Teaching Hospital', 'GHA-000000000-0', 'Synthetic Television 55', 'SN-SYN-001', 'RCP-SYNTHETIC',
      'Current Freezer', '6,000.00', '10,300.01', '8,240.01', '2,060.00', '29 February 2028', 'Synthetic Staff',
      'For Zola Electronics Zone', 'Customer signature']) {
      assert.ok(pdfText.includes(value), value);
    }
    assert.match(body, /0054025b00730074/i, 'PDF preserves Unicode spelling in ActualText');
    assert.equal(await page.getByLabel('Ghana Card number').inputValue(), '');
    assert.equal(await page.getByLabel('Product / model').count(), 1);
    assert.match(await page.locator('[data-bnpl-status]').innerText(), /PDF generated/);
    assert.deepEqual(await snapshot(page), before);
    assert.deepEqual(errors, []);
  } finally {
    await context.close();
  }
});

test('institutional plans print the entered daily penalty rate and first-instalment grace only', async () => {
  const { page, context, errors } = await fixture('OWNER', { width: 1280, height: 900 });
  try {
    const before = await snapshot(page);
    await page.locator('#mainNav [data-group="management"] .nav-group-toggle').click();
    await page.getByRole('button', { name: 'Institutional Payment Plans' }).click();
    const options = await page.locator('#institutional-products option').evaluateAll(items => items.map(item => item.value));
    assert.deepEqual(options, ['Current Freezer', 'Synthetic Television 55']);
    await page.getByLabel('Organisation name').fill('Synthetic Training Centre');
    await page.getByLabel('Organisation address').fill('Tamale, Ghana');
    await page.getByLabel('Authorised signatory').fill('Synthetic Sɔfa');
    await page.getByLabel('Signatory position').fill('Procurement Officer');
    await page.getByLabel('Telephone number').fill('055 000 0000');
    await page.getByLabel('Purchase order / procurement reference').fill('SYN-PO-5');
    await page.getByLabel('Delivery arrangements').fill('Collect from the showroom');
    await page.getByLabel('Product / model').fill('Synthetic Television 55');
    await page.getByLabel('Quantity').fill('2');
    assert.equal(await page.getByLabel('Unit price').inputValue(), '4000.00');
    await page.getByRole('button', { name: 'Add product' }).click();
    await page.getByLabel('Product / model').nth(1).fill('Current Freezer');
    await page.getByLabel('Unit price').nth(1).fill('2500');
    const upfront = page.getByLabel('Upfront payment');
    await upfront.fill('5000');
    await page.getByLabel('Instalment due date').fill('2028-02-04');
    await page.getByLabel('Instalment amount').fill('2500');
    await page.getByRole('button', { name: 'Add instalment' }).click();
    await page.getByLabel('Instalment due date').nth(1).fill('2028-02-14');
    await page.getByLabel('Instalment amount').nth(1).fill('1999.99');
    const grace = page.getByLabel('First instalment grace period');
    const penalty = page.getByLabel('Daily late-payment penalty');
    assert.equal(await grace.inputValue(), '');
    assert.equal(await penalty.inputValue(), '');
    await grace.fill('3.5');
    assert.equal(await grace.evaluate(input => input.validity.stepMismatch), true);
    await grace.fill('3');
    await penalty.fill('-1');
    assert.equal(await penalty.evaluate(input => input.validity.rangeUnderflow), true);
    await penalty.fill('0.375');
    const generate = page.getByRole('button', { name: 'Generate A4 PDF' });
    const status = page.locator('[data-bnpl-status]');
    await generate.click();
    assert.match(await status.innerText(), /at least 50%/);
    await upfront.fill('10500');
    await generate.click();
    assert.match(await status.innerText(), /leave a balance/);
    await upfront.fill('6000');
    await page.getByLabel('Instalment due date').nth(1).fill('2028-02-04');
    await generate.click();
    assert.match(await status.innerText(), /in increasing order/);
    await page.getByLabel('Instalment due date').nth(1).fill('2028-02-14');
    await generate.click();
    assert.match(await status.innerText(), /remaining balance of ₵ 4,500\.00/);
    await page.getByLabel('Instalment amount').nth(1).fill('2000');
    await page.evaluate(() => render());
    assert.equal(await page.getByLabel('Organisation name').inputValue(), 'Synthetic Training Centre');
    assert.match(await page.locator('[data-institutional-totals]').innerText(), /Balance ₵ 4,500\.00.*Scheduled ₵ 4,500\.00/);

    const onDownload = page.waitForEvent('download');
    await generate.click();
    const download = await onDownload;
    assert.match(download.suggestedFilename(), /^INST-20280128-[A-F0-9]+\.pdf$/);
    const pdf = path.join(output, 'institutional.pdf');
    await download.saveAs(pdf);
    const body = fs.readFileSync(pdf).toString('latin1');
    assert.match(body, /\/MediaBox \[0 0 595\.28 841\.89\]/);
    assert.match(body, /\/Count 1\b/);
    assert.match(body, /q \/GS1 gs 595\.28 0 0 841\.89/);
    assert.match(body, /\(APPROVED\)/);
    const pdfText = execFileSync('pdftotext', ['-layout', pdf, '-'], { encoding: 'utf8' }).replace(/\s+/g, ' ');
    assert.match(pdfText, /Amount due \(₵\)/);
    for (const value of ['INSTITUTIONAL PAYMENT UNDERTAKING', 'zolaelectronicszone.com', 'Synthetic Sɔfa',
      'SYN-PO-5', 'Collect from the showroom', 'Synthetic Television 55', 'Current Freezer', '8,000.00',
      '10,500.00', '6,000.00', '4,500.00', '4 February 2028', '14 February 2028', '2,000.00',
      'Only instalment 1 has 3 working days of grace after its due date', 'Ghanaian public holidays',
      'for later instalments, the day after the due date', '0.375% per calendar day',
      'unpaid overdue principal until that principal is paid', 'Accrued penalties remain payable', 'For the organisation']) {
      assert.ok(pdfText.includes(value), value);
    }
    assert.equal(await page.getByLabel('Organisation name').inputValue(), '');
    assert.equal(await page.getByLabel('Product / model').count(), 1);
    assert.equal(await page.getByLabel('Instalment due date').count(), 1);
    assert.equal(await grace.inputValue(), '');
    assert.equal(await penalty.inputValue(), '');
    assert.deepEqual(await snapshot(page), before);
    assert.deepEqual(errors, []);
  } finally {
    await context.close();
  }
});

test('Admin can open the form on a phone and sign-out discards the draft. Cashier cannot open it', async () => {
  const admin = await fixture('ADMIN', { width: 390, height: 844 });
  try {
    await admin.page.evaluate(() => nav('bnpl-undertaking'));
    await admin.page.getByLabel('Ghana Card number').fill('GHA-000000001-0');
    const overflow = await admin.page.locator('#bnplUndertakingForm').evaluate(form => form.scrollWidth > form.clientWidth + 1);
    assert.equal(overflow, false);
    await admin.page.evaluate(() => nav('pos'));
    await admin.page.evaluate(() => nav('bnpl-undertaking'));
    assert.equal(await admin.page.getByLabel('Ghana Card number').inputValue(), '');
    await admin.page.evaluate(() => nav('institutional-undertaking'));
    await admin.page.getByLabel('Organisation name').fill('Synthetic Draft Organisation');
    assert.equal(await admin.page.locator('#institutionalUndertakingForm').evaluate(form => form.scrollWidth > form.clientWidth + 1), false);
    await admin.page.evaluate(() => ZEZMS.staffAuth.signOut());
    assert.equal(await admin.page.locator('#bnplUndertakingForm').count(), 0);
    assert.equal(await admin.page.locator('#institutionalUndertakingForm').count(), 0);
  } finally {
    await admin.context.close();
  }
  const cashier = await fixture('CASHIER', { width: 1280, height: 900 });
  try {
    const button = cashier.page.locator('#mainNav [data-view="bnpl-undertaking"]');
    assert.equal(await button.evaluate(el => el.style.display), 'none');
    await cashier.page.evaluate(() => nav('bnpl-undertaking'));
    assert.equal(await cashier.page.locator('#bnplUndertakingForm').count(), 0);
    await cashier.page.evaluate(() => nav('institutional-undertaking'));
    assert.equal(await cashier.page.locator('#institutionalUndertakingForm').count(), 0);
    assert.deepEqual(cashier.errors, []);
  } finally {
    await cashier.context.close();
  }
});
