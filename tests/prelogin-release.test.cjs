const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname,'..');
const read = name => fs.readFileSync(path.join(root,name),'utf8');
const index = read('index.html');
const worker = read('sw.js');
const manifest = JSON.parse(read('manifest.json'));
const helper = read('FORCE_UPDATE_MOBILE.html');
const release = '20261024-ui-stock-review-r1';
const { DELIVERY } = require('../tools/build-pr11-delivery.cjs');

test('the deployed shell, worker, manifest and update helper name one release',()=>{
  assert.match(index,new RegExp('const RELEASE="'+release+'";'));
  assert.ok(worker.includes(release));
  assert.equal(manifest.start_url,'./index.html?build='+release);
  assert.match(helper,new RegExp(release));
  assert.match(index,/data-zezms-prelogin-verified-activation-r70u/);
  assert.match(worker,/ZEZMS_RUNTIME_INTEGRITY_PROBE/);
  assert.match(worker,/ZEZMS_PRESERVATION_RELEASE_MISMATCH/);
  assert.ok(worker.includes("data.release === '20261015-r70u-prelogin-verified-activation'"),'old in-flight shell compatibility missing');
  assert.ok(worker.includes("data.release === '20261020-prebranch-functional-r1'"),'previous in-flight shell compatibility missing');
  assert.ok(!index.includes('BRANCH_MANAGEMENT_R69_B64'),'branch-management module remains embedded');
  assert.ok(!index.includes('<script data-zezms-branch-management-r69a>'),'branch-management UI remains injectable');
});

test('bootstrap guard assets are critical and worker upgrade remains passive',()=>{
  for(const name of ['bootstrap-startup-guard','auto-month-rollover-bootstrap-guard',
    'confirmed-july-snapshot-bootstrap-guard','shop-chrome-bootstrap-proof']){
    assert.ok(worker.includes('./js/'+name+'.js?v='+(['bootstrap-startup-guard','auto-month-rollover-bootstrap-guard'].includes(name)?DELIVERY:release)),name);
    assert.ok(index.includes('js/'+name+'.js?v='),name);
  }
  assert.ok(!/\bskipWaiting\s*\(|\bclients\.claim\s*\(|\bcaches\.delete\s*\(/.test(worker));
  assert.ok(!/\.quarantine\s*\(|\.activateVerifiedBootstrapR70M\s*\(/.test(read('js/shop-chrome-bootstrap-proof.js')));
});

for(const [constant,file] of [
  ['MANAGED_DEVICE_LIFECYCLE_R61_B64','js/managed-device-lifecycle-r61.js'],
  ['PRELOGIN_VERIFIED_ACTIVATION_R70U_B64','js/prelogin-verified-activation-r70u.js']
])test('embedded '+file+' matches its reviewable normalized source',()=>{
  const match=index.match(new RegExp('const '+constant+'="([^"]+)";'));
  assert.ok(match,constant+' missing');
  const source=fs.readFileSync(path.join(root,file),'utf8').replace(/\r\n/g,'\n');
  assert.equal(Buffer.from(match[1],'base64').toString('utf8').replace(/\r\n/g,'\n'),source);
});

// Shop-specific injection is proved separately by shop-directory-delivery.test.cjs.
test('unrelated embedded business and protocol modules remain unchanged',()=>{
  const {execFileSync}=require('node:child_process');
  const changed=execFileSync('git',['diff','--name-only','origin/main'],{cwd:root,encoding:'utf8'}).trim().split(/\r?\n/).filter(Boolean);
  // Dedicated branch-only CI file: read-only tests, no release/deploy permissions.

  assert.ok(changed.every(name=>[
    'js/dbservice.js','js/sync-durability.js','js/sync-durability-runtime.js','tools/sync-durability-transform.cjs','SYNC_DURABILITY_UPDATE.html','tests/sync-durability.test.cjs','tests/sync-durability.browser.cjs','docs/sync-durability.md','.github/workflows/sync-durability-review.yml',
    'js/navigation-v3101-r68.js','js/management-intelligence-v380.js',
    'js/stock-velocity-v390.js',
    'tests/desktop-ui-performance.test.cjs','tests/desktop-ui-performance.browser.cjs',
    'docs/desktop-ui-performance-review.md',
    'MAIN_RESPONSIVENESS_UPDATE.html','js/main-table-pages.js','js/owner-maintenance-v373.js','tools/main-table-transform.cjs','tests/table-page-fixture.cjs','tests/main-responsiveness.test.cjs','tests/main-responsiveness.browser.cjs','docs/main-responsiveness-review.md',
    'REMAINING_TABS_UPDATE.html','js/remaining-tabs-presentation.js','tools/remaining-tabs-transform.cjs','tests/remaining-tabs-performance.test.cjs','tests/remaining-tabs-performance.browser.cjs','docs/remaining-tabs-performance-review.md','PR11_DELIVERY_UPDATE.html','PR12_RAW_BYTE_UPDATE.html','tools/verify-delivery-http.cjs','tests/pr12-raw-byte-delivery.test.cjs','docs/pr12-raw-byte-review.md','tools/build-pr11-delivery.cjs','tests/delivery-fixture.cjs',
    'tests/pr11-cache-delivery.test.cjs','tests/pr11-cache-delivery.browser.cjs',
    '.github/workflows/pr11-cache-delivery-review.yml','docs/pr11-cache-delivery-review.md',
    'tools/device-approval-transform.cjs','DEVICE_APPROVAL_UPDATE.html','tests/device-approval.test.cjs','tests/device-approval.browser.cjs','.github/workflows/device-approval-review.yml','docs/device-approval.md',
    'index.html','sw.js','manifest.json','FORCE_UPDATE_MOBILE.html',
    'diagnostics/main-cash-projection-recovery/index.html','diagnostics/main-cash-projection-recovery/core.js','diagnostics/main-cash-projection-recovery/runtime.js','diagnostics/main-cash-projection-recovery/entry.js','diagnostics/main-cash-projection-recovery/README.md','tests/main-cash-projection-fixture.cjs','tests/main-cash-projection.test.cjs','tests/main-cash-projection.browser.cjs','.github/workflows/main-cash-projection-recovery.yml',
    'diagnostics/main-cash-record-review/index.html','diagnostics/main-cash-record-review/core.js','diagnostics/main-cash-record-review/page.js','diagnostics/main-cash-record-review/README.md','tests/main-single-cash-review.test.cjs','tests/main-single-cash-review.browser.cjs','.github/workflows/main-single-cash-review.yml',
    'js/paired-directory-review-core.js','js/paired-directory-review-runtime.js','tools/paired-directory-transform.cjs','PAIRED_DIRECTORY_UPDATE.html','tests/paired-directory-review.test.cjs','tests/paired-directory-review.browser.cjs','docs/paired-directory-review.md','.github/workflows/paired-directory-review.yml',
    'js/camon17p-kpi-review-r70w.js','tools/camon-kpi-transform.cjs','CAMON_KPI_REVIEW_UPDATE.html','tests/camon-kpi-review.test.cjs','tests/camon-kpi-review.browser.cjs','docs/camon-kpi-review.md','.github/workflows/camon-kpi-review.yml',
    'js/staff-directory-review-core.js','js/staff-directory-review-runtime.js','tools/staff-directory-transform.cjs','STAFF_DIRECTORY_UPDATE.html','tests/staff-directory-review.test.cjs','tests/staff-directory-review.browser.cjs','docs/staff-directory-timestamps.md','.github/workflows/staff-directory-review.yml',
    'js/supabase-js-2.112.1.js','vendor/supabase-js-2.112.1.LICENSE','tools/cloud-sdk-transform.cjs','CLOUD_SYNC_LIBRARY_UPDATE.html','tests/cloud-sdk.test.cjs','tests/cloud-sdk.browser.cjs','docs/verified-cloud-sdk.md','.github/workflows/cloud-sdk-review.yml',
    'js/device-sign-in.js','tools/device-sign-in-transform.cjs','DEVICE_SIGN_IN_UPDATE.html','tests/device-sign-in.test.cjs','tests/device-sign-in.browser.cjs','docs/device-sign-in.md','.github/workflows/device-sign-in-review.yml',
    'tools/receipt-print-copy-transform.cjs','js/receipt-print-copy.js','tests/receipt-print-copy.test.cjs',
    'tools/save-receipt-transform.cjs','tests/save-receipt.test.cjs',
    'tools/webkit-storage-transform.cjs','tests/webkit-storage.test.cjs',
    'tools/price-adj-touch-transform.cjs','tools/sync-statements-transform.cjs',
    'tools/annual-statements-transform.cjs','tools/annual-ledger.cjs','tools/annual-exports.cjs','tests/annual-ledger.test.cjs','docs/annual-accounts.md',
    'tools/owner-wallet-transform.cjs','tests/owner-wallet.test.cjs','docs/owner-wallet.md',
    'BUSINESS_CASH_UPDATE.html','tests/business-cash-update.test.cjs',
    'tools/cedi-symbol-transform.cjs','tests/cedi-symbol.test.cjs',
    'js/daily-profit-barcodes.js','tools/daily-barcode-transform.cjs','DAILY_BARCODE_UPDATE.html','vendor/zxing-browser-0.1.5.min.js','vendor/zxing-browser-0.1.5.LICENSE','vendor/zxing-library.LICENSE','tests/fixtures/ean13-5901234123457.png','tests/daily-barcodes.test.cjs','tests/daily-barcodes.browser.cjs','.github/workflows/daily-barcodes-review.yml','docs/daily-profit-barcodes.md',
    'js/tv-trade-ins.js','tools/tv-trade-in-transform.cjs','TV_TRADE_IN_UPDATE.html','tests/tv-trade-ins.test.cjs','tests/tv-trade-ins.browser.cjs','docs/tv-trade-ins.md','.github/workflows/tv-trade-in-review.yml',
    'SYNC_RELIABILITY_UPDATE.html','tests/sync-context-proof.cjs','tests/sync-context-queue.test.cjs','tests/sync-context-queue.browser.cjs','docs/sync-context-queue.md','.github/workflows/sync-context-queue-review.yml',
    'js/idle-session.js','tools/watermark-idle-transform.cjs','WATERMARK_IDLE_UPDATE.html','tests/watermark-idle.test.cjs','tests/watermark-idle.browser.cjs','docs/watermark-idle.md','.github/workflows/watermark-idle-review.yml','js/receipt-payment-core.js','js/receipt-payments.js','tools/receipt-payment-transform.cjs','RECEIPT_PAYMENT_UPDATE.html','tests/receipt-payment.test.cjs','tests/receipt-payment.browser.cjs','tests/receipt-payment-fixture.cjs','docs/receipt-payment.md','.github/workflows/receipt-payment-review.yml','js/print-website-qr.js','tools/print-website-qr-transform.cjs','tools/check-print-website-qr.py','tests/print-website-qr.test.cjs','docs/print-website-qr.md','.github/workflows/print-website-qr-review.yml','js/document-branding.js','js/sync-resilience.js','js/desktop-presentation.js','js/device-cards.js','tools/device-cards-transform.cjs','DEVICE_CARDS_UPDATE.html','tests/device-cards.test.cjs','tests/device-cards.browser.cjs','docs/device-cards.md','.github/workflows/device-cards-review.yml','tools/resilience-performance-transform.cjs','RESILIENCE_PERFORMANCE_UPDATE.html','tests/resilience-performance.test.cjs','tests/resilience-performance.browser.cjs','tests/resilience-performance.benchmark.cjs','docs/sync-resilience-performance.md','.github/workflows/resilience-performance-review.yml','assets/zez-logo-approved-20261103.jpg','tools/document-branding-transform.cjs','DOCUMENT_BRANDING_UPDATE.html','tests/document-branding.test.cjs','tests/document-branding.browser.cjs','docs/document-branding.md','.github/workflows/document-branding-review.yml',
    'js/canonical-restore.js','js/canonical-recovery-sync.js','js/self-service-recovery.js',
    'tests/canonical-recovery.test.cjs','tests/canonical-recovery-sync.test.cjs','tests/canonical-recovery.browser.cjs','tests/recovery-source-proof.cjs','tests/recovery-source-proof.test.cjs',
    'docs/canonical-recovery-workflow.md','RECOVERY_WORKFLOW_UPDATE.html','tools/build-canonical-recovery.cjs',
    '.github/workflows/canonical-recovery-review.yml',
    '.github/workflows/r70w-review-gates.yml',
    '.github/workflows/ui-performance-physical-count-review.yml',
    'js/shop-directory-recovery-core.js','js/shop-directory-recovery-runtime.js',
    'tests/shop-directory-recovery.test.cjs','tests/shop-directory-recovery.browser.cjs',
    'tests/shop-directory-delivery.test.cjs','tools/build-shop-directory-recovery.cjs','tools/patch-shop-trading-readiness.cjs','tools/patch-shop-recovery-storage-capacity.cjs',
    'docs/shop-directory-recovery.md','docs/prebranch-functional-rollback.md','docs/shop-trading-readiness.md','docs/shop-recovery-storage-capacity.md',
    'tests/prebranch-functional-rollback.test.cjs','tests/prebranch-functional-rollback.browser.cjs',
    'js/prelogin-verified-activation-r70u.js',
    'js/bootstrap-startup-guard.js','js/auto-month-rollover-bootstrap-guard.js',
    'js/confirmed-july-snapshot-bootstrap-guard.js','js/shop-chrome-bootstrap-proof.js',
    'docs/shop-chrome-bootstrap-startup-guard.md','tests/shop-chrome-bootstrap.browser.cjs',
    'tests/prelogin-activation.test.cjs','tests/prelogin-activation.browser.cjs','tests/prelogin-release.test.cjs',
    'tests/r70v-diagnostic.browser.cjs','tests/shop-directory-recovery.browser.cjs',
    'tests/approved-deployment-gate.test.cjs',
    'js/stock-corrections-v3150.js','tests/stock-physical-count.test.cjs','tests/ui-responsiveness.browser.cjs',
    'docs/ui-performance-physical-count-review.md',
    'tests/r70w-directory-chain.test.cjs','tests/r70w-source-proof.cjs',
    'scripts/approved-deployment-gate.cjs','docs/r70v-diagnostic-runbook.md','docs/approved-github-deployment.md',
    'diagnostics/financial-audit/index.html','diagnostics/financial-audit/style.css',
    'diagnostics/financial-audit/capture.js','tools/financial-audit/analyze.cjs',
    'tests/financial-audit.browser.cjs','docs/financial-cash-divergence-audit.md',
    'diagnostics/iphone-activation-storage/index.html',
    'diagnostics/iphone-save-check/index.html','tests/iphone-save-check.test.cjs',
    'STOCK_UNIT_COST_UPDATE.html','tools/stock-unit-cost-transform.cjs','tests/resilience-performance.browser.cjs','tests/recovery-source-proof.cjs','tests/recovery-source-proof.test.cjs',
    'PRODUCT_PRICE_UPDATE.html','tools/product-selling-price-transform.cjs','tests/pr12-raw-byte-delivery.test.cjs',
    'BNPL_UPDATE.html','js/bnpl-undertaking.js','js/institutional-undertaking.js','tools/bnpl-undertaking-transform.cjs','tests/bnpl-undertaking.browser.cjs',
    'DEPOSITS_UPDATE.html','js/deposits.js','tools/deposits-transform.cjs',
    'js/deposit-checkout.js','tools/deposit-checkout-transform.cjs',
    'CREDITOR_WALLET_UPDATE.html','tools/creditor-wallet-settlement-transform.cjs','tests/creditor-wallet-settlement.test.cjs',
    'DIRECT_PRINT_UPDATE.html','tools/direct-print-compatibility-transform.cjs','.github/workflows/direct-print-compatibility-review.yml',
    'IPHONE_ACTIVATION_UPDATE.html','js/activation-stage-storage.js','tools/activation-storage-transform.cjs','tests/activation-storage.browser.cjs','tests/activation-storage.test.cjs','.github/workflows/activation-storage-review.yml',
    'diagnostics/main-cash-repair/index.html','diagnostics/main-cash-repair/style.css',
    'diagnostics/main-cash-repair/repair-core.js','diagnostics/main-cash-repair/repair-core-r2.js',
    'diagnostics/main-cash-repair/repair-core-r3.js','diagnostics/main-cash-repair/repair-r3.js',
    'diagnostics/main-cash-repair/preflight-r3.html',
    'diagnostics/main-cash-repair/preflight-r2.html','diagnostics/main-cash-repair/repair.js',
    'tests/main-cash-repair.test.cjs','tests/main-cash-repair.browser.cjs',
    'docs/main-cash-repair.md','tools/main-cash-repair/verify-backup.cjs',
    'diagnostics/main-cash-input-compare/README.md',
    'diagnostics/main-cash-input-compare/capture-r60o.js',
    'diagnostics/main-cash-input-compare/compare-core.js',
    'diagnostics/main-cash-input-compare/index.html',
    'diagnostics/main-cash-input-compare/integrity-r60o.js',
    'diagnostics/main-cash-input-compare/page.js',
    'diagnostics/main-cash-input-compare/style.css',
    'tests/main-cash-input-compare.browser.cjs'
  ].includes(name)));
  const previous=execFileSync('git',['show','origin/main:index.html'],{cwd:root,encoding:'utf8',maxBuffer:32*1024*1024});
  const embedded=[...previous.matchAll(/const ([A-Z0-9_]+_B64)="([^"]+)";/g)].map(match=>match[1]);
  for(const name of embedded.filter(name=>!['PRELOGIN_VERIFIED_ACTIVATION_R70U_B64','CLOUD_B64','MANAGER_SCOPE_STAFF_LOGIN_B64','BRANCH_MANAGEMENT_R69_B64','CANONICAL_RESTORE_B64','SELF_SERVICE_RECOVERY_R62W_B64'].includes(name))){
    const pattern=new RegExp('const '+name+'="([^"]+)";');
    assert.equal(index.match(pattern)?.[1],previous.match(pattern)?.[1],name+' changed');
  }
});
