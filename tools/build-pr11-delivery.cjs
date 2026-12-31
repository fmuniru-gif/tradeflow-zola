'use strict';
// Delivery metadata only. Never rewrites an embedded module or business file.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto');
const {execFileSync}=require('node:child_process');
const {transformRemainingTabs}=require('./remaining-tabs-transform.cjs');
const {transformMainTables}=require('./main-table-transform.cjs');
const {edits:documentBrandingEdits,transformDocumentBranding}=require('./document-branding-transform.cjs');
const {edits:printWebsiteQREdits,transformPrintWebsiteQR}=require('./print-website-qr-transform.cjs');
const {edits:receiptPaymentEdits,transformReceiptPayment}=require('./receipt-payment-transform.cjs');
const {edits:deviceApprovalEdits,transformDeviceApproval}=require('./device-approval-transform.cjs');
const {edits:activationStorageEdits,transformActivationStorage}=require('./activation-storage-transform.cjs');
const {edits:directPrintCompatibilityEdits,transformDirectPrintCompatibility}=require('./direct-print-compatibility-transform.cjs');
const {edits:creditorWalletSettlementEdits,transformCreditorWalletSettlement}=require('./creditor-wallet-settlement-transform.cjs');
const {edits:stockUnitCostEdits,transformStockUnitCost}=require('./stock-unit-cost-transform.cjs');
const {edits:productSellingPriceEdits,transformProductSellingPrice}=require('./product-selling-price-transform.cjs');
const {edits:depositsEdits,transformDeposits}=require('./deposits-transform.cjs');
const {edits:depositCheckoutEdits,transformDepositCheckout}=require('./deposit-checkout-transform.cjs');
const {edits:bnplUndertakingEdits,transformBnplUndertaking}=require('./bnpl-undertaking-transform.cjs');
const {transformResiliencePerformance}=require('./resilience-performance-transform.cjs');
const {transformDeviceCards}=require('./device-cards-transform.cjs');
const {transformWatermarkIdle}=require('./watermark-idle-transform.cjs');
const {edits:tradeInEdits,transformTradeIns}=require('./tv-trade-in-transform.cjs');
const {transformDailyBarcodes}=require('./daily-barcode-transform.cjs');
const {transformDeviceSignIn}=require('./device-sign-in-transform.cjs');
const {transformCloudSdk}=require('./cloud-sdk-transform.cjs');
const {transformStaffDirectory}=require('./staff-directory-transform.cjs');
const {transformPairedDirectory}=require('./paired-directory-transform.cjs');
const {transformCamonKpi}=require('./camon-kpi-transform.cjs');
const {transformSyncDurability}=require('./sync-durability-transform.cjs');
const {reports:cediReports,edits:cediEdits,transformCediSymbol}=require('./cedi-symbol-transform.cjs');
const root=path.resolve(__dirname,'..');
const {edits:saveReceiptEdits,transformSaveReceipt}=require('./save-receipt-transform.cjs');
const {edits:webkitStorageEdits,transformWebkitStorage}=require('./webkit-storage-transform.cjs');
const {edits:priceAdjTouchEdits,transformPriceAdjTouch}=require('./price-adj-touch-transform.cjs');
const {edits:syncStatementsEdits,transformSyncStatements}=require('./sync-statements-transform.cjs');
const {edits:annualEdits,transformAnnual}=require('./annual-statements-transform.cjs');
const {edits:ownerWalletEdits,transformOwnerWallet}=require('./owner-wallet-transform.cjs');
const DELIVERY='20261231-owner-wallet-r1';
const assetMemo=new Map();
const coupledModules=Object.fromEntries(['management-intelligence-v380.js','stock-velocity-v390.js','remaining-tabs-presentation.js','main-table-pages.js','owner-maintenance-v373.js','bootstrap-startup-guard.js','auto-month-rollover-bootstrap-guard.js','pdf-export.js','invoice-waybill.js','print-readiness-v3120.js','direct-print-bridge-v3121.js','document-branding.js','print-website-qr.js','receipt-payment-core.js','receipt-payments.js','sync-resilience.js','desktop-presentation.js','commercial-foundation.js','device-cards.js','idle-session.js','tv-trade-ins.js','daily-profit-barcodes.js','device-sign-in.js','supabase-js-2.112.1.js','staff-directory-review-core.js','staff-directory-review-runtime.js','camon17p-kpi-review-r70w.js','paired-directory-review-core.js','paired-directory-review-runtime.js','sync-durability.js','sync-durability-runtime.js','dbservice.js','stock-corrections-v3150.js','deposits.js','deposit-checkout.js','bnpl-undertaking.js','institutional-undertaking.js',...cediReports].map(file=>[file,assetBytes('js/'+file).toString('base64')]));
const oldConstants='  const PATCH_CACHE="zezms-ui-stock-review-patched-v1";\n  const PATCH_KEY=new Request(location.origin+location.pathname+\'?__zezms_r67i_patched=\'+RELEASE);';
const oldCache=`  async function cachePatched(source){
    if(!('caches' in window))return;
    const cache=await caches.open(PATCH_CACHE);
    await cache.put(PATCH_KEY,new Response(source,{headers:{'Content-Type':'text/html; charset=utf-8','X-ZEZMS-Build':RELEASE,'X-ZEZMS-Verified-Proof':R67I_PATCH_PROOF,'X-ZEZMS-Baseline-Blob':BASELINE_BLOB}}));
  }
  async function cachedPatched(){
    if(!('caches' in window))return null;
    const cache=await caches.open(PATCH_CACHE);
    const response=await cache.match(PATCH_KEY);
    if(!response)return null;
    if(response.headers.get('X-ZEZMS-Build')!==RELEASE||response.headers.get('X-ZEZMS-Verified-Proof')!==R67I_PATCH_PROOF||response.headers.get('X-ZEZMS-Baseline-Blob')!==BASELINE_BLOB)return null;
    return response.text();
  }`;
const constants=`  // PR11_DELIVERY_CONSTANTS_BEGIN
  const DELIVERY="${DELIVERY}";
  const DELIVERY_MODULES=Object.freeze(${JSON.stringify(coupledModules)});
  const PATCHED_SHA256="${'0'.repeat(64)}";
  const PATCH_CACHE="zezms-pr11-patched-pending";
  const PATCH_KEY=new Request(location.origin+location.pathname+'?__zezms_r67i_patched='+RELEASE+'&delivery='+DELIVERY);
  async function patchedSourceMatches(source){
    const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(source));
    const hash=Array.from(new Uint8Array(digest)).map(b=>b.toString(16).padStart(2,'0')).join('');
    return hash===PATCHED_SHA256;
  }
  // PR11_DELIVERY_CONSTANTS_END`;
const versions=`    // PR11_DELIVERY_URLS_BEGIN
    for(const asset of ['management-intelligence-v380.js','stock-velocity-v390.js','owner-maintenance-v373.js']){
      const before='js/'+asset+'?v='+(asset==='owner-maintenance-v373.js'?'20260822-supplier-procurement-intelligence-r51':'20261008-r70q-phase-a-review');
      if(output.split(before).length!==2)throw new Error('PR11_DELIVERY_ASSET_MARKER_MISMATCH: '+asset);
      // Couple all changed PR11 code to this verified assembled page, including
      // when the still-active old worker would ignore a newer query parameter.
      const marker='<script src="'+before+'"></'+'script>';
      if(output.split(marker).length!==2)throw new Error('PR11_DELIVERY_SCRIPT_MARKER_MISMATCH: '+asset);
      output=output.replace(marker,'<script data-zezms-pr11-module="'+asset+'">\\n'+safeInline(decodeBase64(DELIVERY_MODULES[asset]))+'\\n</'+'script>');
    }
    for(const asset of ['bootstrap-startup-guard.js','auto-month-rollover-bootstrap-guard.js']){
      const pattern=new RegExp('<script src="js/'+asset.replace(/\\./g,'\\\\.')+'\\\\?v=[^"]+"></'+'script>','g');
      const matches=output.match(pattern)||[];
      if(matches.length!==1)throw new Error('RECOVERY_DELIVERY_MARKER: '+asset);
      output=output.replace(pattern,'<script data-zezms-recovery-module="'+asset+'">\\n'+safeInline(decodeBase64(DELIVERY_MODULES[asset]))+'\\n</'+'script>');
    }
    output=(${transformRemainingTabs.toString()})(output,safeInline(decodeBase64(DELIVERY_MODULES['remaining-tabs-presentation.js'])));
    output=(${transformMainTables.toString()})(output,safeInline(decodeBase64(DELIVERY_MODULES['main-table-pages.js'])));
    // DOCUMENT_BRANDING_DELIVERY_BEGIN
    const documentModules=['pdf-export.js','invoice-waybill.js','print-readiness-v3120.js','direct-print-bridge-v3121.js'];
    const documentSeen=[];
    output=output.replace(new RegExp('<script src="([^"]+)"></'+'script>','g'),function(tag,src){
      const file=src.split('?')[0].split('/').pop();
      if(!documentModules.includes(file))return tag;
      documentSeen.push(file);
      return '<script data-zezms-document-module="'+file+'" data-document-origin="'+src+'">\\n'+safeInline(decodeBase64(DELIVERY_MODULES[file]))+'\\n</'+'script>';
    });
    if(documentSeen.length!==documentModules.length)throw Error('DOCUMENT_BRANDING_DELIVERY_MODULE_MISMATCH');
    output=(${transformDocumentBranding.toString().replace(/<\/script/gi,'<\\/script')})(output,safeInline(decodeBase64(DELIVERY_MODULES['document-branding.js'])),${JSON.stringify(documentBrandingEdits())});
    // DOCUMENT_BRANDING_DELIVERY_END
    // RESILIENCE_PERFORMANCE_DELIVERY_BEGIN
    output=(${transformResiliencePerformance.toString().replace(/<\/script/gi,'<\\/script')})(output,safeInline(decodeBase64(DELIVERY_MODULES['sync-resilience.js'])),safeInline(decodeBase64(DELIVERY_MODULES['desktop-presentation.js'])));
    // RESILIENCE_PERFORMANCE_DELIVERY_END
    // DEVICE_CARDS_DELIVERY_BEGIN
    const deviceFoundationTag='<script src=\"js/commercial-foundation.js?v=20260812-portfolio-signals-r39\"></'+'script>';
    if(output.split(deviceFoundationTag).length!==2)throw Error('DEVICE_FOUNDATION_DELIVERY_MARKER');
    output=output.replace(deviceFoundationTag,'<script data-zezms-device-module=\"commercial-foundation.js\">\\n'+safeInline(decodeBase64(DELIVERY_MODULES['commercial-foundation.js']))+'\\n</'+'script>');
    output=(${transformDeviceCards.toString().replace(/<\/script/gi,'<\\/script')})(output,safeInline(decodeBase64(DELIVERY_MODULES['device-cards.js'])));
    // DEVICE_CARDS_DELIVERY_END
    // WATERMARK_IDLE_DELIVERY_BEGIN
    output=(${transformWatermarkIdle.toString().replace(/<\/script/gi,'<\\/script')})(output,safeInline(decodeBase64(DELIVERY_MODULES['idle-session.js'])));
    // WATERMARK_IDLE_DELIVERY_END
    // TV_TRADE_IN_DELIVERY_BEGIN
    output=(${transformTradeIns.toString().replace(/<\/script/gi,'<\\/script')})(output,safeInline(decodeBase64(DELIVERY_MODULES['tv-trade-ins.js'])),${JSON.stringify(tradeInEdits())});
    // TV_TRADE_IN_DELIVERY_END
    // DAILY_BARCODES_DELIVERY_BEGIN
    output=(${transformDailyBarcodes.toString().replace(/<\/script/gi,'<\\/script')})(output,safeInline(decodeBase64(DELIVERY_MODULES['daily-profit-barcodes.js'])));
    // DAILY_BARCODES_DELIVERY_END
    // DEVICE_SIGN_IN_DELIVERY_BEGIN
    output=(${transformDeviceSignIn.toString().replace(/<\/script/gi,'<\\/script')})(output,safeInline(decodeBase64(DELIVERY_MODULES['device-sign-in.js'])));
    // DEVICE_SIGN_IN_DELIVERY_END
    // VERIFIED_CLOUD_SDK_DELIVERY_BEGIN
    output=(${transformCloudSdk.toString().replace(/<\/script/gi,'<\\/script')})(output,safeInline(decodeBase64(DELIVERY_MODULES['supabase-js-2.112.1.js'])));
    // VERIFIED_CLOUD_SDK_DELIVERY_END
    // STAFF_DIRECTORY_DELIVERY_BEGIN
    output=(${transformStaffDirectory.toString().replace(/<\/script/gi,'<\\/script')})(output,safeInline(decodeBase64(DELIVERY_MODULES['staff-directory-review-core.js'])),safeInline(decodeBase64(DELIVERY_MODULES['staff-directory-review-runtime.js'])));
    // STAFF_DIRECTORY_DELIVERY_END
    // PAIRED_DIRECTORY_DELIVERY_BEGIN
    output=(${transformPairedDirectory.toString().replace(/<\/script/gi,'<\\/script')})(output,safeInline(decodeBase64(DELIVERY_MODULES['paired-directory-review-core.js'])),safeInline(decodeBase64(DELIVERY_MODULES['paired-directory-review-runtime.js'])));
    // PAIRED_DIRECTORY_DELIVERY_END
    // CAMON_KPI_DELIVERY_BEGIN
    output=(${transformCamonKpi.toString().replace(/<\/script/gi,'<\\/script')})(output,safeInline(decodeBase64(DELIVERY_MODULES['camon17p-kpi-review-r70w.js'])));
    // CAMON_KPI_DELIVERY_END
    // SYNC_DURABILITY_DELIVERY_BEGIN
    output=(${transformSyncDurability.toString().replace(/<\/script/gi,'<\\/script')})(output,safeInline(decodeBase64(DELIVERY_MODULES['sync-durability.js'])),safeInline(decodeBase64(DELIVERY_MODULES['sync-durability-runtime.js'])),safeInline(decodeBase64(DELIVERY_MODULES['dbservice.js'])));
    // SYNC_DURABILITY_DELIVERY_END
    // PRINT_WEBSITE_QR_DELIVERY_BEGIN
    output=(${transformPrintWebsiteQR.toString().replace(/<\/script/gi,'<\\/script')})(output,safeInline(decodeBase64(DELIVERY_MODULES['print-website-qr.js'])),${JSON.stringify(printWebsiteQREdits())});
    // PRINT_WEBSITE_QR_DELIVERY_END
    // RECEIPT_PAYMENT_DELIVERY_BEGIN
    output=(${transformReceiptPayment.toString().replace(/<\/script/gi,'<\\/script')})(output,safeInline(decodeBase64(DELIVERY_MODULES['receipt-payment-core.js'])),safeInline(decodeBase64(DELIVERY_MODULES['receipt-payments.js'])),${JSON.stringify(receiptPaymentEdits())});
    // RECEIPT_PAYMENT_DELIVERY_END
    // DEVICE_APPROVAL_DELIVERY_BEGIN
    output=(${transformDeviceApproval.toString().replace(/<\/script/gi,'<\\/script')})(output,${JSON.stringify(deviceApprovalEdits())});
    // DEVICE_APPROVAL_DELIVERY_END
    // ACTIVATION_STORAGE_DELIVERY_BEGIN
    output=(${transformActivationStorage.toString()})(output,${JSON.stringify(activationStorageEdits(normalized(assetBytes('js/activation-stage-storage.js').toString('utf8'))))});
    // ACTIVATION_STORAGE_DELIVERY_END
    // DIRECT_PRINT_COMPATIBILITY_DELIVERY_BEGIN
    output=(${transformDirectPrintCompatibility.toString()})(output,${JSON.stringify(directPrintCompatibilityEdits())});
    // DIRECT_PRINT_COMPATIBILITY_DELIVERY_END
    // CREDITOR_WALLET_SETTLEMENT_DELIVERY_BEGIN
    output=(${transformCreditorWalletSettlement.toString()})(output,...${JSON.stringify(creditorWalletSettlementEdits())});
    // CREDITOR_WALLET_SETTLEMENT_DELIVERY_END
    // STOCK_UNIT_COST_DELIVERY_BEGIN
    output=(${transformStockUnitCost.toString().replace(/<\/script/gi,'<\\/script')})(output,${JSON.stringify(stockUnitCostEdits())},safeInline(decodeBase64(DELIVERY_MODULES['stock-corrections-v3150.js'])));
    // STOCK_UNIT_COST_DELIVERY_END
    // PRODUCT_SELLING_PRICE_DELIVERY_BEGIN
    output=(${transformProductSellingPrice.toString()})(output,${JSON.stringify(productSellingPriceEdits())});
    // PRODUCT_SELLING_PRICE_DELIVERY_END
    // DEPOSITS_DELIVERY_BEGIN
    output=(${transformDeposits.toString().replace(/<\/script/gi,'<\\/script')})(output,${JSON.stringify(depositsEdits())},safeInline(decodeBase64(DELIVERY_MODULES['deposits.js'])));
    // DEPOSITS_DELIVERY_END
    // DEPOSIT_CHECKOUT_DELIVERY_BEGIN
    output=(${transformDepositCheckout.toString().replace(/<\/script/gi,'<\\/script')})(output,${JSON.stringify(depositCheckoutEdits())},safeInline(decodeBase64(DELIVERY_MODULES['deposit-checkout.js'])));
    // DEPOSIT_CHECKOUT_DELIVERY_END
    // BNPL_UNDERTAKING_DELIVERY_BEGIN
    output=(${transformBnplUndertaking.toString().replace(/<\/script/gi,'<\\/script')})(output,${JSON.stringify(bnplUndertakingEdits())},safeInline(decodeBase64(DELIVERY_MODULES['bnpl-undertaking.js']))+'\\n'+safeInline(decodeBase64(DELIVERY_MODULES['institutional-undertaking.js'])));
    // BNPL_UNDERTAKING_DELIVERY_END
    // CEDI_SYMBOL_DELIVERY_BEGIN
    const cediModules=Object.fromEntries(${JSON.stringify(cediReports)}.map(name=>[name,safeInline(decodeBase64(DELIVERY_MODULES[name]))]));
    output=(${transformCediSymbol.toString().replace(/<\/script/gi,'<\\/script')})(output,${JSON.stringify(cediEdits())},cediModules);
    // CEDI_SYMBOL_DELIVERY_END
    // SAVE_RECEIPT_DELIVERY_BEGIN
    output=(${transformSaveReceipt.toString()})(output,${JSON.stringify(saveReceiptEdits()).replace(/<\/script/gi,'<\\/script')});
    // SAVE_RECEIPT_DELIVERY_END
    // WEBKIT_STORAGE_DELIVERY_BEGIN
    output=(${transformWebkitStorage.toString()})(output,${JSON.stringify(webkitStorageEdits()).replace(/<\/script/gi,'<\\/script')});
    // WEBKIT_STORAGE_DELIVERY_END
    // PRICE_ADJ_TOUCH_DELIVERY_BEGIN
    output=(${transformPriceAdjTouch.toString()})(output,${JSON.stringify(priceAdjTouchEdits()).replace(/<\/script/gi,'<\\/script')});
    // PRICE_ADJ_TOUCH_DELIVERY_END
    // SYNC_STATEMENTS_DELIVERY_BEGIN
    output=(${transformSyncStatements.toString()})(output,${JSON.stringify(syncStatementsEdits()).replace(/<\/script/gi,'<\\/script')});
    // SYNC_STATEMENTS_DELIVERY_END
    // ANNUAL_DELIVERY_BEGIN
    output=(${transformAnnual.toString()})(output,${JSON.stringify(annualEdits()).replace(/<\/script/gi,'<\\/script')});
    // ANNUAL_DELIVERY_END
    // OWNER_WALLET_DELIVERY_BEGIN
    output=(${transformOwnerWallet.toString()})(output,${JSON.stringify(ownerWalletEdits()).replace(/<\/script/gi,'<\\/script')});
    // OWNER_WALLET_DELIVERY_END
    output=output.replace('</head>','<meta name="zezms-delivery" content="'+DELIVERY+'"></head>');
    // PR11_DELIVERY_URLS_END
`;
const cache=`  // PR11_DELIVERY_CACHE_BEGIN
  async function cachePatched(source){
    if(!await patchedSourceMatches(source))throw new Error('ZEZMS_PATCHED_DELIVERY_MISMATCH');
    if(!('caches' in window))return;
    const cache=await caches.open(PATCH_CACHE);
    await cache.put(PATCH_KEY,new Response(source,{headers:{'Content-Type':'text/html; charset=utf-8','X-ZEZMS-Build':RELEASE,'X-ZEZMS-Verified-Proof':R67I_PATCH_PROOF,'X-ZEZMS-Baseline-Blob':BASELINE_BLOB,'X-ZEZMS-Delivery':DELIVERY}}));
  }
  async function cachedPatched(){
    if(!('caches' in window))return null;
    const cache=await caches.open(PATCH_CACHE);
    const response=await cache.match(PATCH_KEY);
    if(!response)return null;
    if(response.headers.get('X-ZEZMS-Build')!==RELEASE||response.headers.get('X-ZEZMS-Verified-Proof')!==R67I_PATCH_PROOF||response.headers.get('X-ZEZMS-Baseline-Blob')!==BASELINE_BLOB||response.headers.get('X-ZEZMS-Delivery')!==DELIVERY)return null;
    const source=await response.text();
    return await patchedSourceMatches(source)?source:null;
  }
  // PR11_DELIVERY_CACHE_END`;
function normalized(source){return source.replace(/\r\n/g,'\n');}
function replaceOnce(source,before,after){
  if(source.split(before).length!==2)throw Error('Delivery patch marker not unique: '+before.slice(0,80));
  return source.replace(before,after);
}
function stripDelivery(source){
  return normalized(source)
    .replace(/  \/\/ PR11_DELIVERY_CONSTANTS_BEGIN[\s\S]*?  \/\/ PR11_DELIVERY_CONSTANTS_END/,oldConstants)
    .replace(/    \/\/ PR11_DELIVERY_URLS_BEGIN[\s\S]*?    \/\/ PR11_DELIVERY_URLS_END\n/,'')
    .replace(/  \/\/ PR11_DELIVERY_CACHE_BEGIN[\s\S]*?  \/\/ PR11_DELIVERY_CACHE_END/,oldCache);
}
function applyDelivery(source){
  source=stripDelivery(source);
  source=replaceOnce(source,oldConstants,constants);
  source=replaceOnce(source,oldCache,cache);
  return replaceOnce(source,'    return output;\n  }\n  function renderSource',versions+'    return output;\n  }\n  function renderSource');
}
function assembledShell(shell,options={}){
  shell=normalized(shell);
  const first=shell.indexOf('<script>')+8,last=shell.lastIndexOf('</script>');
  let script=shell.slice(first,last);
  if(Object.keys(options).some(key=>key.startsWith('without')&&options[key]))script=script.replace(/    \/\/ OWNER_WALLET_DELIVERY_BEGIN[\s\S]*?    \/\/ OWNER_WALLET_DELIVERY_END\n/,'');
  if(Object.keys(options).some(key=>key.startsWith('without')&&options[key]))script=script.replace(/    \/\/ ANNUAL_DELIVERY_BEGIN[\s\S]*?    \/\/ ANNUAL_DELIVERY_END\n/,'');
  if(Object.keys(options).some(key=>key.startsWith('without')&&options[key]))script=script.replace(/    \/\/ SYNC_STATEMENTS_DELIVERY_BEGIN[\s\S]*?    \/\/ SYNC_STATEMENTS_DELIVERY_END\n/,'');
  if(Object.keys(options).some(key=>key.startsWith('without')&&options[key]))script=script.replace(/    \/\/ PRICE_ADJ_TOUCH_DELIVERY_BEGIN[\s\S]*?    \/\/ PRICE_ADJ_TOUCH_DELIVERY_END\n/,'');
  if(Object.keys(options).some(key=>key.startsWith('without')&&options[key]))script=script.replace(/    \/\/ WEBKIT_STORAGE_DELIVERY_BEGIN[\s\S]*?    \/\/ WEBKIT_STORAGE_DELIVERY_END\n/,'');
  if(Object.keys(options).some(key=>key.startsWith('without')&&options[key]))script=script.replace(/    \/\/ SAVE_RECEIPT_DELIVERY_BEGIN[\s\S]*?    \/\/ SAVE_RECEIPT_DELIVERY_END\n/,'');
  if(Object.keys(options).some(key=>key.startsWith('without')&&options[key]))script=script.replace(/    \/\/ CEDI_SYMBOL_DELIVERY_BEGIN[\s\S]*?    \/\/ CEDI_SYMBOL_DELIVERY_END\n/,'');
  if(Object.keys(options).some(key=>key.startsWith('without')&&options[key]))script=script.replace(/    \/\/ BNPL_UNDERTAKING_DELIVERY_BEGIN[\s\S]*?    \/\/ BNPL_UNDERTAKING_DELIVERY_END\n/,'');
  if(Object.keys(options).some(key=>key.startsWith('without')&&options[key]))script=script.replace(/    \/\/ DEPOSIT_CHECKOUT_DELIVERY_BEGIN[\s\S]*?    \/\/ DEPOSIT_CHECKOUT_DELIVERY_END\n/,'');
  if(Object.keys(options).some(key=>key.startsWith('without')&&options[key]))script=script.replace(/    \/\/ DEPOSITS_DELIVERY_BEGIN[\s\S]*?    \/\/ DEPOSITS_DELIVERY_END\n/,'');
  if(Object.keys(options).some(key=>key.startsWith('without')&&options[key]))script=script.replace(/    \/\/ PRODUCT_SELLING_PRICE_DELIVERY_BEGIN[\s\S]*?    \/\/ PRODUCT_SELLING_PRICE_DELIVERY_END\n/,'');
  if(Object.keys(options).some(key=>key.startsWith('without')&&options[key]))script=script.replace(/    \/\/ STOCK_UNIT_COST_DELIVERY_BEGIN[\s\S]*?    \/\/ STOCK_UNIT_COST_DELIVERY_END\n/,'');
  if(Object.keys(options).some(key=>key.startsWith('without')&&options[key]))script=script.replace(/    \/\/ CREDITOR_WALLET_SETTLEMENT_DELIVERY_BEGIN[\s\S]*?    \/\/ CREDITOR_WALLET_SETTLEMENT_DELIVERY_END\n/,'');
  if(Object.keys(options).some(key=>key.startsWith('without')&&options[key]))script=script.replace(/    \/\/ DIRECT_PRINT_COMPATIBILITY_DELIVERY_BEGIN[\s\S]*?    \/\/ DIRECT_PRINT_COMPATIBILITY_DELIVERY_END\n/,'');
  if(Object.keys(options).some(key=>key.startsWith('without')&&options[key]))script=script.replace(/    \/\/ ACTIVATION_STORAGE_DELIVERY_BEGIN[\s\S]*?    \/\/ ACTIVATION_STORAGE_DELIVERY_END\n/,'');
  if(Object.keys(options).some(key=>key.startsWith('without')&&options[key]))script=script.replace(/    \/\/ DEVICE_APPROVAL_DELIVERY_BEGIN[\s\S]*?    \/\/ DEVICE_APPROVAL_DELIVERY_END\n/,'');
  if(Object.keys(options).some(key=>key.startsWith('without')&&options[key]))script=script.replace(/    \/\/ RECEIPT_PAYMENT_DELIVERY_BEGIN[\s\S]*?    \/\/ RECEIPT_PAYMENT_DELIVERY_END\n/,'');
  if(Object.keys(options).some(key=>key.startsWith('without')&&options[key]))script=script.replace(/    \/\/ PRINT_WEBSITE_QR_DELIVERY_BEGIN[\s\S]*?    \/\/ PRINT_WEBSITE_QR_DELIVERY_END\n/,'');
  if(Object.keys(options).some(key=>key.startsWith('without')&&options[key]))script=script.replace(/    \/\/ SYNC_DURABILITY_DELIVERY_BEGIN[\s\S]*?    \/\/ SYNC_DURABILITY_DELIVERY_END\n/,'');
  if(Object.keys(options).some(key=>key.startsWith('without')&&options[key]))script=script.replace(/    \/\/ PAIRED_DIRECTORY_DELIVERY_BEGIN[\s\S]*?    \/\/ PAIRED_DIRECTORY_DELIVERY_END\n/,'');
  if(Object.keys(options).some(key=>key.startsWith('without')&&key!=='withoutPairedDirectory'&&options[key]))script=script.replace(/    \/\/ CAMON_KPI_DELIVERY_BEGIN[\s\S]*?    \/\/ CAMON_KPI_DELIVERY_END\n/,'');
  if(options.withoutStaffDirectory||options.withoutCloudSdk||options.withoutDeviceSignIn||options.withoutDailyBarcodes||options.withoutTradeIns||options.withoutWatermarkIdle||options.withoutDeviceCards||options.withoutResilience||options.withoutDocumentBranding)script=script.replace(/    \/\/ STAFF_DIRECTORY_DELIVERY_BEGIN[\s\S]*?    \/\/ STAFF_DIRECTORY_DELIVERY_END\n/,'');
  if(options.withoutCloudSdk||options.withoutDeviceSignIn||options.withoutDailyBarcodes||options.withoutTradeIns||options.withoutWatermarkIdle||options.withoutDeviceCards||options.withoutResilience||options.withoutDocumentBranding)script=script.replace(/    \/\/ VERIFIED_CLOUD_SDK_DELIVERY_BEGIN[\s\S]*?    \/\/ VERIFIED_CLOUD_SDK_DELIVERY_END\n/,'');
  if(options.withoutDeviceSignIn||options.withoutDailyBarcodes||options.withoutTradeIns||options.withoutWatermarkIdle||options.withoutDeviceCards||options.withoutResilience||options.withoutDocumentBranding)script=script.replace(/    \/\/ DEVICE_SIGN_IN_DELIVERY_BEGIN[\s\S]*?    \/\/ DEVICE_SIGN_IN_DELIVERY_END\n/,'');
  if(options.withoutDailyBarcodes||options.withoutTradeIns||options.withoutWatermarkIdle||options.withoutDeviceCards||options.withoutResilience||options.withoutDocumentBranding)script=script.replace(/    \/\/ DAILY_BARCODES_DELIVERY_BEGIN[\s\S]*?    \/\/ DAILY_BARCODES_DELIVERY_END\n/,'');
  if(options.withoutTradeIns||options.withoutWatermarkIdle||options.withoutDeviceCards||options.withoutResilience||options.withoutDocumentBranding)script=script.replace(/    \/\/ TV_TRADE_IN_DELIVERY_BEGIN[\s\S]*?    \/\/ TV_TRADE_IN_DELIVERY_END\n/,'');
  if(options.withoutWatermarkIdle||options.withoutDeviceCards||options.withoutResilience||options.withoutDocumentBranding)script=script.replace(/    \/\/ WATERMARK_IDLE_DELIVERY_BEGIN[\s\S]*?    \/\/ WATERMARK_IDLE_DELIVERY_END\n/,'');
  if(options.withoutDeviceCards||options.withoutResilience||options.withoutDocumentBranding)script=script.replace(/    \/\/ DEVICE_CARDS_DELIVERY_BEGIN[\s\S]*?    \/\/ DEVICE_CARDS_DELIVERY_END\n/,'');
  if(options.withoutResilience||options.withoutDocumentBranding)script=script.replace(/    \/\/ RESILIENCE_PERFORMANCE_DELIVERY_BEGIN[\s\S]*?    \/\/ RESILIENCE_PERFORMANCE_DELIVERY_END\n/,'');
  if(options.withoutDocumentBranding)script=script.replace(/    \/\/ DOCUMENT_BRANDING_DELIVERY_BEGIN[\s\S]*?    \/\/ DOCUMENT_BRANDING_DELIVERY_END\n/,'');
  script=replaceOnce(script,'  boot();\n}());','  globalThis.__assembled=patchBaseline(decodeBase64(VERIFIED_BASELINE_B64));\n}());');
  const context={URL,Request,Response,TextEncoder,TextDecoder,Uint8Array,atob,btoa,
    location:{origin:'https://delivery.invalid',pathname:'/index.html'},window:{},performance:{now:()=>0,mark(){},measure(){}}};
  vm.createContext(context);vm.runInContext(script,context,{timeout:10000});
  return context.__assembled;
}
const sha=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
function finishShell(source){
  const hash=sha(assembledShell(source));
  return source.replace(/const PATCHED_SHA256="[a-f0-9]{64}";/,'const PATCHED_SHA256="'+hash+'";')
    .replace(/const PATCH_CACHE="[^"]+";/,'const PATCH_CACHE="zezms-pr11-patched-'+hash.slice(0,16)+'";');
}
function assetBytes(file){
  // Pages publishes Git blobs, not an autocrlf-converted working copy. Read the
  // exact next-commit bytes from the index. Refuse unstaged asset edits rather
  // than silently signing an older version. No decoding or EOL conversion here.
  if(!assetMemo.has(file)){
    const changed=execFileSync('git',['diff','--name-only','--',file],{cwd:root,encoding:'utf8'}).trim();
    if(changed)throw Error('Stage asset changes before generating delivery metadata: '+file);
    assetMemo.set(file,execFileSync('git',['show',':'+file],{cwd:root,maxBuffer:32*1024*1024}));
  }
  return Buffer.from(assetMemo.get(file));
}
function workerHashes(worker,shell){
  const assets=[...worker.match(/const ASSETS = \[([\s\S]*?)\];/)[1].matchAll(/'([^']+)'/g)].map(m=>m[1]);
  return Object.fromEntries([...new Set(assets)].map(url=>{
    const name=url==='./'?'index.html':url.replace(/^\.\//,'').split('?')[0];
    return [url,sha(name==='index.html'?Buffer.from(shell):assetBytes(name))];
  }));
}
function finishWorker(worker,shell){
  const runtime=[...assembledShell(shell).matchAll(/<script\b[^>]*\bsrc="([^"#]+)"/g)].map(m=>m[1]).filter(url=>!/^https?:/.test(url));
  const current=new Map(runtime.map(url=>[url.split('?')[0].replace(/^\.\//,''),'./'+url.replace(/^\.\//,'')]));
  for(const file of Object.keys(coupledModules))current.set('js/'+file,'./js/'+file+'?v='+DELIVERY);
  const oldAssets=[...worker.match(/const ASSETS = \[([\s\S]*?)\];/)[1].matchAll(/'([^']+)'/g)].map(m=>m[1]);
  const assets=[...new Set(oldAssets.map(url=>current.get(url.split('?')[0].replace(/^\.\//,''))||url).concat(runtime.map(url=>'./'+url.replace(/^\.\//,'')),[...current.values()],['./MAIN_RESPONSIVENESS_UPDATE.html','./RECOVERY_WORKFLOW_UPDATE.html','./DOCUMENT_BRANDING_UPDATE.html','./RESILIENCE_PERFORMANCE_UPDATE.html','./DEVICE_CARDS_UPDATE.html','./WATERMARK_IDLE_UPDATE.html','./SYNC_RELIABILITY_UPDATE.html','./TV_TRADE_IN_UPDATE.html','./DAILY_BARCODE_UPDATE.html','./DEVICE_SIGN_IN_UPDATE.html','./CLOUD_SYNC_LIBRARY_UPDATE.html','./STAFF_DIRECTORY_UPDATE.html','./CAMON_KPI_REVIEW_UPDATE.html','./PAIRED_DIRECTORY_UPDATE.html','./SYNC_DURABILITY_UPDATE.html','./RECEIPT_PAYMENT_UPDATE.html','./DEVICE_APPROVAL_UPDATE.html','./IPHONE_ACTIVATION_UPDATE.html','./DIRECT_PRINT_UPDATE.html','./CREDITOR_WALLET_UPDATE.html','./STOCK_UNIT_COST_UPDATE.html','./PRODUCT_PRICE_UPDATE.html','./DEPOSITS_UPDATE.html','./BNPL_UPDATE.html','./vendor/zxing-browser-0.1.5.min.js','./assets/zez-logo-approved-20261103.jpg']))];
  worker=worker.replace(/const ASSETS = \[[\s\S]*?\];/,'const ASSETS = [\n'+assets.map(url=>"  '"+url+"',").join('\n')+'\n];');
  // Critical-install probes must use the same query-sensitive keys as precache.
  worker=worker.replace(/const CRITICAL_ASSETS = \[[\s\S]*?\];/,block=>block.replace(/'([^']+)'/g,(_match,url)=>"'"+(current.get(url.split('?')[0].replace(/^\.\//,''))||url)+"'"));
  const hashes=workerHashes(worker,shell),bundle=sha(JSON.stringify(hashes));
  const hashBlock='// PR11_VERIFIED_ASSETS_BEGIN\nconst VERIFIED_ASSETS = Object.freeze('+JSON.stringify(hashes,null,2)+');\n// PR11_VERIFIED_ASSETS_END';
  return worker.replace(/const CACHE = '[^']+';/,"const CACHE = 'zezms-pr11-delivery-20261026-"+bundle.slice(0,16)+"';")
    .replace(/const DELIVERY = '[^']+';/,"const DELIVERY = '"+DELIVERY+"';")
    .replace(/const PATCHED_INDEX_CACHE = '[^']+';/,"const PATCHED_INDEX_CACHE = '"+shell.match(/const PATCH_CACHE="([^"]+)";/)[1]+"';")
    .replace(/\/\/ PR11_VERIFIED_ASSETS_BEGIN[\s\S]*?\/\/ PR11_VERIFIED_ASSETS_END/,hashBlock);
}
function build(check=false){
  const indexFile=path.join(root,'index.html'),workerFile=path.join(root,'sw.js');
  const beforeIndex=normalized(fs.readFileSync(indexFile,'utf8')),beforeWorker=normalized(fs.readFileSync(workerFile,'utf8'));
  const index=finishShell(applyDelivery(beforeIndex)),worker=finishWorker(beforeWorker,index);
  if(check){if(index!==beforeIndex||worker!==beforeWorker)throw Error('Generated delivery hashes are stale');}
  else{fs.writeFileSync(indexFile,index);fs.writeFileSync(workerFile,worker);}
  return {delivery:DELIVERY,patched:sha(assembledShell(index)),assets:Object.keys(workerHashes(worker,index)).length};
}
module.exports={DELIVERY,normalized,stripDelivery,applyDelivery,assembledShell,finishShell,finishWorker,workerHashes,assetBytes,sha,build};
if(require.main===module)console.log(JSON.stringify(build(process.argv.includes('--check'))));
