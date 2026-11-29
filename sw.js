/* ZEZMS Owner Edition v3.31.19 - Deterministic Device Control r70P.
   Cache rotation is deliberately limited to application-shell assets. */
const CACHE = 'zezms-pr11-delivery-20261026-dbf9181d4b6d24d4';
const PATCHED_INDEX_CACHE = 'zezms-pr11-patched-d59a1ae35321a7b9';
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './assets/zez-document-watermark.jpg',
  './js/app.js?v=20260812-portfolio-signals-r39',
  './js/backup-manager.js?v=20260822-supplier-procurement-intelligence-r51',
  './js/cloud-sync.js?v=20260823-sync-integrity-r52',
  './js/input-defaults-v3130.js?v=20260822-supplier-procurement-intelligence-r51',
  './js/bootpatch.js?v=20260812-portfolio-signals-r39',
  './js/config.js?v=20260812-portfolio-signals-r39',
  './js/db-events.js?v=20260812-portfolio-signals-r39',
  './js/dbservice.js?v=20261129-undertaking-package-daily-penalty-r1',
  './js/diagnostics.js?v=20260812-portfolio-signals-r39',
  './js/events.js?v=20260812-portfolio-signals-r39',
  './js/health-module.js?v=20260812-portfolio-signals-r39',
  './js/lifecycle-module.js?v=20260812-portfolio-signals-r39',
  './js/logger.js?v=20260812-portfolio-signals-r39',
  './js/notifications-module.js?v=20260812-portfolio-signals-r39',
  './js/operations-update.js?v=20260822-supplier-procurement-intelligence-r51',
  './js/bootstrap-startup-guard.js?v=20261129-undertaking-package-daily-penalty-r1',
  './js/auto-month-rollover-bootstrap-guard.js?v=20261129-undertaking-package-daily-penalty-r1',
  './js/invoice-waybill.js?v=20261129-undertaking-package-daily-penalty-r1',
  './js/product-search-adapter.js?v=20260812-portfolio-signals-r39',
  './js/product-search-controller.js?v=20260812-portfolio-signals-r39',
  './js/product-search-events.js?v=20260812-portfolio-signals-r39',
  './js/product-search-facade.js?v=20260812-portfolio-signals-r39',
  './js/product-search-metrics.js?v=20260812-portfolio-signals-r39',
  './js/product-search-module.js?v=20260812-portfolio-signals-r39',
  './js/product-search-service.js?v=20260812-portfolio-signals-r39',
  './js/registry.js?v=20260812-portfolio-signals-r39',
  './js/storage.js?v=20260812-portfolio-signals-r39',
  './js/system-module.js?v=20260812-portfolio-signals-r39',
  './js/utils-module.js?v=20260812-portfolio-signals-r39',
  './js/mobile-vertical-layout.js?v=20260817-loopback-network-r47',
  './js/kpi-freeze-pane.js?v=20260812-portfolio-signals-r39',
  './js/confirmed-july-snapshot-bootstrap-guard.js?v=20261024-ui-stock-review-r1',
  './js/shop-chrome-bootstrap-proof.js?v=20261024-ui-stock-review-r1',
  './js/commercial-foundation.js?v=20261129-undertaking-package-daily-penalty-r1',
  './js/owner-maintenance-v373.js?v=20261129-undertaking-package-daily-penalty-r1',
  './js/pdf-export.js?v=20261129-undertaking-package-daily-penalty-r1',
  './js/transaction-badge-v372.js?v=20260812-portfolio-signals-r39',
  './js/management-intelligence-v380.js?v=20261129-undertaking-package-daily-penalty-r1',
  './js/margin-intelligence-v381.js?v=20261008-r70q-phase-a-review',
  './js/pricing-guidance-v382.js?v=20261008-r70q-phase-a-review',
  './js/pricing-policy-lab-v383.js?v=20261008-r70q-phase-a-review',
  './js/new-product-pricing-v384.js?v=20260820-customer-retention-r47',
  './js/stock-velocity-v390.js?v=20261129-undertaking-package-daily-penalty-r1',
  './js/portfolio-signals-v391.js?v=20261008-r70q-phase-a-review',
  './js/customer-intelligence-v3100.js?v=20261008-r70q-phase-a-review',
  './js/customer-master-v3120.js?v=20260822-supplier-procurement-intelligence-r51',
  './js/customer-outreach-v3140.js?v=20260822-supplier-procurement-intelligence-r51',
  './js/customer-followups-v3130.js?v=20260822-supplier-procurement-intelligence-r51',
  './js/product-catalog-search-v3140.js?v=20260822-supplier-procurement-intelligence-r51',
  './js/sales-pipeline-v3150.js?v=20260822-supplier-procurement-intelligence-r51',
  './js/stock-corrections-v3150.js?v=20261129-undertaking-package-daily-penalty-r1',
  './js/warranty-management-v3150.js?v=20260822-supplier-procurement-intelligence-r51',
  './js/supplier-procurement-v3160.js?v=20260822-supplier-procurement-intelligence-r51',
  './js/sync-integrity-v3161.js?v=20260823-sync-integrity-r52',
  './js/print-readiness-v3120.js?v=20261129-undertaking-package-daily-penalty-r1',
  './js/direct-print-bridge-v3121.js?v=20261129-undertaking-package-daily-penalty-r1',
  './js/navigation-v3101.js?v=20260822-supplier-procurement-intelligence-r51',
  './js/promotion-intelligence-r68.js?v=20261004-r70f-recovery-stabilization',
  './js/navigation-v3101-r68.js?v=20261004-r70f-recovery-stabilization',
  './js/route-title-ownership-r68.js?v=20261004-r70f-recovery-stabilization',
  './js/sales-pipeline-r67v.js?v=20260923-proforma-fleet-print-r67w',
  './js/proforma-invoice-r67w.js?v=20260923-proforma-fleet-print-r67w',
  './js/account-cash-pdf-r68e.js?v=20261004-r70f-recovery-stabilization',
  './js/kpi-charts-compact-r68e.js?v=20261004-r70f-recovery-stabilization',
  './js/managed-device-lifecycle-r61.js?v=20261008-r70q-phase-a-review',
  './js/recovery-stabilization-r70g.js?v=20261008-r70q-phase-a-review',
  './js/identity-relink-r70h.js?v=20261008-r70q-phase-a-review',
  './PR11_DELIVERY_UPDATE.html',
  './PR12_RAW_BYTE_UPDATE.html',
  './js/remaining-tabs-presentation.js?v=20261129-undertaking-package-daily-penalty-r1',
  './REMAINING_TABS_UPDATE.html',
  './js/main-table-pages.js?v=20261129-undertaking-package-daily-penalty-r1',
  './MAIN_RESPONSIVENESS_UPDATE.html',
  './RECOVERY_WORKFLOW_UPDATE.html',
  './js/document-branding.js?v=20261129-undertaking-package-daily-penalty-r1',
  './DOCUMENT_BRANDING_UPDATE.html',
  './assets/zez-logo-approved-20261103.jpg',
  './js/sync-resilience.js?v=20261129-undertaking-package-daily-penalty-r1',
  './js/desktop-presentation.js?v=20261129-undertaking-package-daily-penalty-r1',
  './RESILIENCE_PERFORMANCE_UPDATE.html',
  './js/device-cards.js?v=20261129-undertaking-package-daily-penalty-r1',
  './DEVICE_CARDS_UPDATE.html',
  './js/idle-session.js?v=20261129-undertaking-package-daily-penalty-r1',
  './WATERMARK_IDLE_UPDATE.html',
  './SYNC_RELIABILITY_UPDATE.html',
  './js/tv-trade-ins.js?v=20261129-undertaking-package-daily-penalty-r1',
  './TV_TRADE_IN_UPDATE.html',
  './js/daily-profit-barcodes.js?v=20261129-undertaking-package-daily-penalty-r1',
  './DAILY_BARCODE_UPDATE.html',
  './vendor/zxing-browser-0.1.5.min.js',
  './js/device-sign-in.js?v=20261129-undertaking-package-daily-penalty-r1',
  './DEVICE_SIGN_IN_UPDATE.html',
  './js/supabase-js-2.112.1.js?v=20261129-undertaking-package-daily-penalty-r1',
  './CLOUD_SYNC_LIBRARY_UPDATE.html',
  './js/staff-directory-review-core.js?v=20261129-undertaking-package-daily-penalty-r1',
  './js/staff-directory-review-runtime.js?v=20261129-undertaking-package-daily-penalty-r1',
  './STAFF_DIRECTORY_UPDATE.html',
  './js/camon17p-kpi-review-r70w.js?v=20261129-undertaking-package-daily-penalty-r1',
  './CAMON_KPI_REVIEW_UPDATE.html',
  './js/paired-directory-review-core.js?v=20261129-undertaking-package-daily-penalty-r1',
  './js/paired-directory-review-runtime.js?v=20261129-undertaking-package-daily-penalty-r1',
  './PAIRED_DIRECTORY_UPDATE.html',
  './js/sync-durability.js?v=20261129-undertaking-package-daily-penalty-r1',
  './js/sync-durability-runtime.js?v=20261129-undertaking-package-daily-penalty-r1',
  './SYNC_DURABILITY_UPDATE.html',
  './js/print-website-qr.js?v=20261129-undertaking-package-daily-penalty-r1',
  './js/receipt-payment-core.js?v=20261129-undertaking-package-daily-penalty-r1',
  './js/receipt-payments.js?v=20261129-undertaking-package-daily-penalty-r1',
  './RECEIPT_PAYMENT_UPDATE.html',
  './DEVICE_APPROVAL_UPDATE.html',
  './IPHONE_ACTIVATION_UPDATE.html',
  './DIRECT_PRINT_UPDATE.html',
  './CREDITOR_WALLET_UPDATE.html',
  './STOCK_UNIT_COST_UPDATE.html',
  './PRODUCT_PRICE_UPDATE.html',
  './js/deposits.js?v=20261129-undertaking-package-daily-penalty-r1',
  './DEPOSITS_UPDATE.html',
  './js/deposit-checkout.js?v=20261129-undertaking-package-daily-penalty-r1',
  './js/bnpl-undertaking.js?v=20261129-undertaking-package-daily-penalty-r1',
  './BNPL_UPDATE.html',
  './js/institutional-undertaking.js?v=20261129-undertaking-package-daily-penalty-r1',
];
const CRITICAL_ASSETS = ['./', './index.html', './manifest.json',
  './js/bootstrap-startup-guard.js?v=20261129-undertaking-package-daily-penalty-r1',
  './js/auto-month-rollover-bootstrap-guard.js?v=20261129-undertaking-package-daily-penalty-r1',
  './js/confirmed-july-snapshot-bootstrap-guard.js?v=20261024-ui-stock-review-r1',
  './js/shop-chrome-bootstrap-proof.js?v=20261024-ui-stock-review-r1',
  './js/stock-corrections-v3150.js?v=20261129-undertaking-package-daily-penalty-r1',
  './js/operations-update.js?v=20260822-supplier-procurement-intelligence-r51'];
const DELIVERY = '20261129-undertaking-package-daily-penalty-r1';
// PR11_VERIFIED_ASSETS_BEGIN
const VERIFIED_ASSETS = Object.freeze({
  "./": "d1204797bca52a4a0b34f63a56dc5b9840cc9f68f5ee9ed69bb3dc4d49eb691a",
  "./index.html": "d1204797bca52a4a0b34f63a56dc5b9840cc9f68f5ee9ed69bb3dc4d49eb691a",
  "./manifest.json": "65e7cbf3b2ecb6af102b97db4d778fa4f2cef9b82a612d6b64bcdb30e62e60be",
  "./assets/zez-document-watermark.jpg": "c477963932d6d765d0c2678b701d90aabfe9202ec486d68c2acb1f341b12c695",
  "./js/app.js?v=20260812-portfolio-signals-r39": "5c15ae89298b09c88b88672d2e1262572ea478f68c64b92d0643518b736c5162",
  "./js/backup-manager.js?v=20260822-supplier-procurement-intelligence-r51": "2d6ff4a8d117461aea3d37ad7759cce87479a923adc680cb7b63999dd9140b90",
  "./js/cloud-sync.js?v=20260823-sync-integrity-r52": "85dbcc87dea724f7f685204c7f2ca3d9bc49ed1d10c590dd37575a243d9f67ac",
  "./js/input-defaults-v3130.js?v=20260822-supplier-procurement-intelligence-r51": "a2aaeb779da58daec419874d2089c77c7424154c2dd0191c788a2aca757febbe",
  "./js/bootpatch.js?v=20260812-portfolio-signals-r39": "ac39d82df1af9f07ba52067c069a28b03554dcce6fe525eb4fa7fae1a0e00876",
  "./js/config.js?v=20260812-portfolio-signals-r39": "c29e728a7e4420b2611d98ed5b4d5f1f6b810a96351c86a51dbd69d3fddd77f0",
  "./js/db-events.js?v=20260812-portfolio-signals-r39": "00848c2558c02ce702b2e1982f73c1dcccb6795d43e1bc4e329dc00c14c3efd9",
  "./js/dbservice.js?v=20261129-undertaking-package-daily-penalty-r1": "57fd2cb00ee5ed36f38f16ceb38f7d4d58d8569890288ec84e976aba87542219",
  "./js/diagnostics.js?v=20260812-portfolio-signals-r39": "369bd6bce8243fcabf8ae48c03932e9e745d7d44460904a8c936b8a0e4cadb6e",
  "./js/events.js?v=20260812-portfolio-signals-r39": "c3115c223b7a4f07c8a5ca41749627578ce5596bfe6ac367f161e5ca3b41238c",
  "./js/health-module.js?v=20260812-portfolio-signals-r39": "632b4148f501c7b751109e1be39a1a3bd3bb52bcf8dc5d666db0bc3166bf58c8",
  "./js/lifecycle-module.js?v=20260812-portfolio-signals-r39": "da4b7ff3a0658bd971ceded2e99561ef7b9fc0fd6769f0c5a194e64942c71f87",
  "./js/logger.js?v=20260812-portfolio-signals-r39": "ba2a56b8d997083432dc3175c2de7349b8726e33379ad02f0106f43fb25484ce",
  "./js/notifications-module.js?v=20260812-portfolio-signals-r39": "29a4416ac009eff852008ace6a1f0e06b3b6ab61d16ab1ae10edf1832d94aed6",
  "./js/operations-update.js?v=20260822-supplier-procurement-intelligence-r51": "d225da7b26facc838ab3139e183fed33b6d94ff478053816e6e66b3e06aa0e1c",
  "./js/bootstrap-startup-guard.js?v=20261129-undertaking-package-daily-penalty-r1": "327990b14ffcb830561b6262c15ff95208a5a043e744aa5c13bc9b9e86f69d9a",
  "./js/auto-month-rollover-bootstrap-guard.js?v=20261129-undertaking-package-daily-penalty-r1": "9b9cea13e303f1e9345ac9ab03c1ec10ec75b28bdf60675a56d38835ae1c35e3",
  "./js/invoice-waybill.js?v=20261129-undertaking-package-daily-penalty-r1": "a1e32449485566f5dd83e76a49db1ae95faed8faeddbfa3073652f6a4144ae69",
  "./js/product-search-adapter.js?v=20260812-portfolio-signals-r39": "974462424d85c5897a0e84f5b4bcb29b10dbc782f807164d9c59b64e52e35159",
  "./js/product-search-controller.js?v=20260812-portfolio-signals-r39": "d72bf9f5ddae3638aee308c09b9cdce6178e0cc479db0dc02652021cf2b329f4",
  "./js/product-search-events.js?v=20260812-portfolio-signals-r39": "92852c255132bf3e2c3377de88177f1130c16f56d6cd04c989afc842b08c6b0f",
  "./js/product-search-facade.js?v=20260812-portfolio-signals-r39": "53d28d30d7626bb4dce1eddeb0c66a4f642b3b8efc37808c8104dae098b29fa6",
  "./js/product-search-metrics.js?v=20260812-portfolio-signals-r39": "7463a0ad8911a1c06b8987a96baba5033cf0737fac4838d8079b2bef847e7564",
  "./js/product-search-module.js?v=20260812-portfolio-signals-r39": "abb33f35bce7db44efa8d0d27839985d7ff2878af94375555c31c9ee7b044ca0",
  "./js/product-search-service.js?v=20260812-portfolio-signals-r39": "53f700d44c28fc635843115b1ebf356d253c749890db95f68169da316946fd78",
  "./js/registry.js?v=20260812-portfolio-signals-r39": "422274c6fed874e84521134860dd6e21fbf12f9d2be8410dae3c142075d2683e",
  "./js/storage.js?v=20260812-portfolio-signals-r39": "c67c325fce0d8ea652ba63ad40ef60c313d92e67be20e27749a70e9d7add7350",
  "./js/system-module.js?v=20260812-portfolio-signals-r39": "3b15295ac69d2ed69ed96f7ff6d93de3df2ba5ff269c48cbdc86e9f84c9553c5",
  "./js/utils-module.js?v=20260812-portfolio-signals-r39": "ebc628e52732d1fd72c4d2354891929cf372a0fab8ee82c11c25ac6050651abb",
  "./js/mobile-vertical-layout.js?v=20260817-loopback-network-r47": "bad0bacfb42decd3f9e693bfb10ee77326943a7fa990c309b622e4dab2770af7",
  "./js/kpi-freeze-pane.js?v=20260812-portfolio-signals-r39": "3f9754639bf1bda4e6145b84193f4f82a88338ce4a396490f85e1f8915b2c785",
  "./js/confirmed-july-snapshot-bootstrap-guard.js?v=20261024-ui-stock-review-r1": "ba500c7a41392008b7de08fcffa828f031395b8ee7ab9e08f07a8442d6bd2dea",
  "./js/shop-chrome-bootstrap-proof.js?v=20261024-ui-stock-review-r1": "4366166e966043c6a8cff8599b7e333ff43933ab0399d03993feab413a4391bb",
  "./js/commercial-foundation.js?v=20261129-undertaking-package-daily-penalty-r1": "bc9462b5f135d8d6557ea036b8196f23c3de20acd872587d484547d531a5e000",
  "./js/owner-maintenance-v373.js?v=20261129-undertaking-package-daily-penalty-r1": "a8a6c7e6d8716c552c3a09fd652e5ba6bb7cc1c7dd20b9711322c4d0b6da9b04",
  "./js/pdf-export.js?v=20261129-undertaking-package-daily-penalty-r1": "36175b30cf4fc11653b2f8a007fbbe3b709c9bace317ad375fb084d2c0c2b06a",
  "./js/transaction-badge-v372.js?v=20260812-portfolio-signals-r39": "e43c1047055032399c2e4da2485c4d29bf3f3f9bb1978c54272472df2ea15a35",
  "./js/management-intelligence-v380.js?v=20261129-undertaking-package-daily-penalty-r1": "0fcacfe9043823f1528e68c5179c59f18b2a14045b9bc8c7b6fd4c2434f228b8",
  "./js/margin-intelligence-v381.js?v=20261008-r70q-phase-a-review": "b14b35ef2f134317c89e4578b90f3cb8792001c1b3e2f3010d9cec00688232f1",
  "./js/pricing-guidance-v382.js?v=20261008-r70q-phase-a-review": "7e979ff42bbb8246da20b951d90e00ac17b562292819a5a747fb18348a19428a",
  "./js/pricing-policy-lab-v383.js?v=20261008-r70q-phase-a-review": "cce1d64b743eb4e2a185c0af9a8e582da247f3b5e80889d460a6313724b6a175",
  "./js/new-product-pricing-v384.js?v=20260820-customer-retention-r47": "e57bde41d4d32495e3bb343e7bae9849ccc7c3c18919177ddb64ffa1c0ffdf5c",
  "./js/stock-velocity-v390.js?v=20261129-undertaking-package-daily-penalty-r1": "edbbefb5c0d20731feb8e99c01ee536ece68b3cf01e56623068d493c320605d0",
  "./js/portfolio-signals-v391.js?v=20261008-r70q-phase-a-review": "a768b2539b195f2c8b73a9837f323e17412e2d42bb598d3fffadb3baea878d98",
  "./js/customer-intelligence-v3100.js?v=20261008-r70q-phase-a-review": "8064ba76409090fb0f2c54577c6734e9671abee44b4ab4c656f7622408609ccf",
  "./js/customer-master-v3120.js?v=20260822-supplier-procurement-intelligence-r51": "4abc35ac32dd14abfceb57a1c2df051e072f941d094158104d7d4dfed87185bb",
  "./js/customer-outreach-v3140.js?v=20260822-supplier-procurement-intelligence-r51": "4954fe725a549e2462703fc0cd64ef891b547a0982aed1bd078a7cc71c978a35",
  "./js/customer-followups-v3130.js?v=20260822-supplier-procurement-intelligence-r51": "c966cb9ff0483b6b8a160b268980b51c1d3a26f29fa2791f890a29a52243d994",
  "./js/product-catalog-search-v3140.js?v=20260822-supplier-procurement-intelligence-r51": "52eaf57d049f04d656192a04357c82725de6c70cb32272f5714d78c3adc209cb",
  "./js/sales-pipeline-v3150.js?v=20260822-supplier-procurement-intelligence-r51": "4058e0e8ec81a616201832f239aebcf385a3804de2e87c6212255b5f592ac84a",
  "./js/stock-corrections-v3150.js?v=20261129-undertaking-package-daily-penalty-r1": "2a5c507b55c0c7413c5bdf6168a929bc6916dbbd06bf6748ac13c21cb2d1e4b9",
  "./js/warranty-management-v3150.js?v=20260822-supplier-procurement-intelligence-r51": "a859832b8a021e5a82567c9c0407fdb3461eb79ff3153c47f36a558df73a4af8",
  "./js/supplier-procurement-v3160.js?v=20260822-supplier-procurement-intelligence-r51": "7daa9b58aeb0085e57afabff7a3ec53d8000a8680e5d15c0990c5f32c48c27eb",
  "./js/sync-integrity-v3161.js?v=20260823-sync-integrity-r52": "92f5fdf6285876f3b17f52862bd3406c0ca9ab29379782c342cd11f986b3e84d",
  "./js/print-readiness-v3120.js?v=20261129-undertaking-package-daily-penalty-r1": "78305c787bdfd0a6377ac7890e083bd4e60d452c0c27863aa39b91c8783168c9",
  "./js/direct-print-bridge-v3121.js?v=20261129-undertaking-package-daily-penalty-r1": "d03a5ccca7e1edd76bad309d9fc539648cdbcc25be2a6083662fcb79f09d50a9",
  "./js/navigation-v3101.js?v=20260822-supplier-procurement-intelligence-r51": "a2f74df744a98e5fdcc7b0aa28eb25f2b842f8a112a10b6979988a031f61d42d",
  "./js/promotion-intelligence-r68.js?v=20261004-r70f-recovery-stabilization": "7f3b8bdae49e2bd2dd0818e0581034ee571be953c1aeb6f288301d093ef8bac3",
  "./js/navigation-v3101-r68.js?v=20261004-r70f-recovery-stabilization": "104a8b1c9336f77660c9955ae337f41a47900d8305afb5ad3db014b72091729d",
  "./js/route-title-ownership-r68.js?v=20261004-r70f-recovery-stabilization": "a1428f0fc58f9a9635a6c0d16ca8fe19cf164743daf3fa70377a0c2f80f8aadc",
  "./js/sales-pipeline-r67v.js?v=20260923-proforma-fleet-print-r67w": "037cfa436e76c12713fe473ea2ff3a52332cf122db0c16de7726d1a1ad249595",
  "./js/proforma-invoice-r67w.js?v=20260923-proforma-fleet-print-r67w": "9cfbc461110d82b9cd243676efc018defee2c42afa51160511d5640f05178d75",
  "./js/account-cash-pdf-r68e.js?v=20261004-r70f-recovery-stabilization": "dda35e900f6a398db2fc513f67021ef2497147f1608a9bee4c895202d119b46d",
  "./js/kpi-charts-compact-r68e.js?v=20261004-r70f-recovery-stabilization": "dc83f9e80ca27c301df8cf8ecbe919bcd5c35a155cd07244414ff5ea6368a8eb",
  "./js/managed-device-lifecycle-r61.js?v=20261008-r70q-phase-a-review": "2c716db967aa030f3ae58b28b9f2b77a8306383ff76f02f30a2a17d68678cc18",
  "./js/recovery-stabilization-r70g.js?v=20261008-r70q-phase-a-review": "01b67327e7808449ae589eaafdf6ae40381b18b86a2a7af0bfba83e488288df9",
  "./js/identity-relink-r70h.js?v=20261008-r70q-phase-a-review": "384ec3b2ddf00d07eb06ca2b9a5e6b09aff44ddb34c9e92a02f7e7b0daf38c27",
  "./PR11_DELIVERY_UPDATE.html": "df7e64d954f16505226e2a99d3363e1d9688ad3a2832baf1e1f8b5eb6bfabbe5",
  "./PR12_RAW_BYTE_UPDATE.html": "95037b8f8ff3fc89a7a6ddcadad840f161e4601579920ae2d6982852226f2db9",
  "./js/remaining-tabs-presentation.js?v=20261129-undertaking-package-daily-penalty-r1": "854db5f0151eed5a7e81530770a8f722ef726856ea83c2d1f3bde6c2e9f84050",
  "./REMAINING_TABS_UPDATE.html": "dff0ed75ead0927363b5055cbe89eaff71850ccc9297f307bbbda17168239cf5",
  "./js/main-table-pages.js?v=20261129-undertaking-package-daily-penalty-r1": "f7b13e3a56e7a392a5e268ebeae247ddb63f8850a97713e8fef3d7ff282d3fbb",
  "./MAIN_RESPONSIVENESS_UPDATE.html": "b14560724adfb2de9ff4acc40c42af4704e3feed53468e09533d0008ca52292b",
  "./RECOVERY_WORKFLOW_UPDATE.html": "36b61311948d88942d156301bd71b199593a189f5ce9d76e43729e159a483ce7",
  "./js/document-branding.js?v=20261129-undertaking-package-daily-penalty-r1": "301efecea5f2ab2cf929b6ac01b5300ff0c32ca559b8b317ce31786154432bf0",
  "./DOCUMENT_BRANDING_UPDATE.html": "6addaf0203dbf5ee7e3eaa1adb0c529f5e57f9bbed5b21ab55f93da02fefe592",
  "./assets/zez-logo-approved-20261103.jpg": "f007fadc269fa50d60c50ba3b7f08c2acec351fee1c2c3bb1f34659ba5d284d1",
  "./js/sync-resilience.js?v=20261129-undertaking-package-daily-penalty-r1": "fc0e6736ea984202df722ed86677b59da8037cb70acbf30ec1c94003d5ff5dd0",
  "./js/desktop-presentation.js?v=20261129-undertaking-package-daily-penalty-r1": "be892864a926bed3d93a56cff9730ed869d52dc1ad59d6246a33b7fac15888cc",
  "./RESILIENCE_PERFORMANCE_UPDATE.html": "f7e9fd4e6100fbdc26d6c604b086f6a801c24cd1fb9ad892e7743574d05770dd",
  "./js/device-cards.js?v=20261129-undertaking-package-daily-penalty-r1": "baa1c7c5f77ba6729ec1fa03ec93021af786ea266b02249ced2b0e3315fc031e",
  "./DEVICE_CARDS_UPDATE.html": "a8ce12d3abdd11e8baf3fd961f27a94126c7e0395861de6f3704a16fa6928b34",
  "./js/idle-session.js?v=20261129-undertaking-package-daily-penalty-r1": "740a2f6c01a4560b8dbb8f6c1b8b612194970998648460aeca8d00060e9f269f",
  "./WATERMARK_IDLE_UPDATE.html": "864d9b84498c9cb018e89a41a70b3b24a0ff259e3f54a4db201718a4c5b8dffd",
  "./SYNC_RELIABILITY_UPDATE.html": "45d12bb05f9ae9c364363a44f1d0d592ec6d4a3eba482c253ccf29545ba58112",
  "./js/tv-trade-ins.js?v=20261129-undertaking-package-daily-penalty-r1": "b3c2934c7b569061e21f570535e66f911d7aaa608a89ad022f483d7b8d51e3bf",
  "./TV_TRADE_IN_UPDATE.html": "7a34f5b5823a4dc154c7df6e87424e3fb9d04cb3134934be5b1b09f257e5c5bd",
  "./js/daily-profit-barcodes.js?v=20261129-undertaking-package-daily-penalty-r1": "78635123e181fd43baaebcefcda54fe0449542341aa92e571f53a9402bd64c30",
  "./DAILY_BARCODE_UPDATE.html": "22ef38f7f0e335aab235109358a88474479e3cda7079d8264017f0b17bb4364d",
  "./vendor/zxing-browser-0.1.5.min.js": "b5ad3df920738ca7adcb74508d7e6b6a5b9024993fb9a0c702da1ad8964eca07",
  "./js/device-sign-in.js?v=20261129-undertaking-package-daily-penalty-r1": "324c4f6c1a90c8e21e02a222c715c3c317327929a66a8b2b3b558958de7911cc",
  "./DEVICE_SIGN_IN_UPDATE.html": "1aa83b5920ffade5b4947a8d58977187143c338ffb713d14eac915f19edec05d",
  "./js/supabase-js-2.112.1.js?v=20261129-undertaking-package-daily-penalty-r1": "ed01c1c20daec4e06a08dbbf4fdc7d4a613091f7032a408faee2d6df45acad58",
  "./CLOUD_SYNC_LIBRARY_UPDATE.html": "1e2c4fe28647ff9159a9f59f4de9e8bb32a4449eb7494a655ec3be514c9b36ae",
  "./js/staff-directory-review-core.js?v=20261129-undertaking-package-daily-penalty-r1": "8630caea2d12cf955625b81e7e8699d36a07a6cf861e9e7cfce3141e624253e3",
  "./js/staff-directory-review-runtime.js?v=20261129-undertaking-package-daily-penalty-r1": "e637955afc31830e40dc48e19782452e5065941905146a0a7bdb28a41ff8142f",
  "./STAFF_DIRECTORY_UPDATE.html": "224af4644ad39bb4118b9d5b6ed2e137c3237dc0fb9af9e80307e51b03960219",
  "./js/camon17p-kpi-review-r70w.js?v=20261129-undertaking-package-daily-penalty-r1": "29a53063d6260a10d38aef308c4333d93254f244c488ee167f2dfcddb413949b",
  "./CAMON_KPI_REVIEW_UPDATE.html": "728c900e5028947d98ef752157a00fd2e8c312fb50643dc3a30fc761f72359ee",
  "./js/paired-directory-review-core.js?v=20261129-undertaking-package-daily-penalty-r1": "05b67284164cd00cb6a9e3d7fe5f9c29e61c107dc268bdc9be220ed7a126514e",
  "./js/paired-directory-review-runtime.js?v=20261129-undertaking-package-daily-penalty-r1": "556093acc39555d92415cc89f3abdda232f62783698d4d7a9d9b6e38d966dc2e",
  "./PAIRED_DIRECTORY_UPDATE.html": "0b0bed7c70f2b2a6b2ab658a994a9e4a4eae86961ef29ad219efb6cbe00dde69",
  "./js/sync-durability.js?v=20261129-undertaking-package-daily-penalty-r1": "bf17b026acf1bfa7127c0cb803c5eeaf126ecb809385d85d33bb9acd1df0778e",
  "./js/sync-durability-runtime.js?v=20261129-undertaking-package-daily-penalty-r1": "2921237a33bd3452f5ab88e3e5e150e6c213a5941ac2406186a601c207c776dc",
  "./SYNC_DURABILITY_UPDATE.html": "e4d5054e48d479adfc0e42df7e3411dd83b92d78b8366f5212df2900c318e5dd",
  "./js/print-website-qr.js?v=20261129-undertaking-package-daily-penalty-r1": "7568dd8510bca5286a2a2b5905913b049b6f2d58feea71e0bdeb833e471aaff1",
  "./js/receipt-payment-core.js?v=20261129-undertaking-package-daily-penalty-r1": "90e614d826fab007faec8d67b2f9837800e439a46ac10fe0dfc331dfb98096cf",
  "./js/receipt-payments.js?v=20261129-undertaking-package-daily-penalty-r1": "bbaaac7d0083a6eefc077c9470ddefce9c3d12e210682a194a3c46a7176146af",
  "./RECEIPT_PAYMENT_UPDATE.html": "da3b0d5f672b5e845df393b40511eb0c02e18a83e92308e7c199421a94aca7d0",
  "./DEVICE_APPROVAL_UPDATE.html": "25a434613b54c27a7d6c49cddd8b6757c25e7b85ed2f019ccc128b9cb17542a4",
  "./IPHONE_ACTIVATION_UPDATE.html": "8b9bb139ac711f728e5697e23b3aee7a60a5ca2a519b8392e4e266b31f8dd2b9",
  "./DIRECT_PRINT_UPDATE.html": "e6091fde34163c57f804b4b08b0a773abcd3c82f9e4c89fd9abbe271b5fe536b",
  "./CREDITOR_WALLET_UPDATE.html": "216160a95ea41bc686e2c83994e18a07524bd4b33bd17073d60098f00fa5980b",
  "./STOCK_UNIT_COST_UPDATE.html": "3f0130d8c43e0bc8c3f207916b1b36c8f15f8f8cb1d6569cc22c5c2cc810063e",
  "./PRODUCT_PRICE_UPDATE.html": "b0a0ddbc7ee744b7ae4f1294c272f5699442a0e91033aa2efdefb961e7bad4c4",
  "./js/deposits.js?v=20261129-undertaking-package-daily-penalty-r1": "468a7d5382ae6b88856a492a9a1b95a044adfd629bc946e3e68ca28c1ca851f0",
  "./DEPOSITS_UPDATE.html": "c0a1949661df0e12764c0df93b17652ba4864342556dd9425e6d5c68a2c374e0",
  "./js/deposit-checkout.js?v=20261129-undertaking-package-daily-penalty-r1": "b114c5ff7dec9216e609946a0fe773428d0d8380a1b7af964995e522cb636fc2",
  "./js/bnpl-undertaking.js?v=20261129-undertaking-package-daily-penalty-r1": "7f7a7029dbae03b5a066b9731bd5f79a18fb05959db0d776f32970abfa26eece",
  "./BNPL_UPDATE.html": "d2be98ad5c6245172ac6864e561ebd20f6550405f6ac2b6a3016313d4dc82d7a",
  "./js/institutional-undertaking.js?v=20261129-undertaking-package-daily-penalty-r1": "67d4940b10fc2c2bc8a2256d173d33517304e4293f544e1d4f9670d5f29f3d2a"
});
// PR11_VERIFIED_ASSETS_END
let postShellCachePromise = null;

function verifiedKey(request) {
  const url=new URL(request.url || request,self.location.origin);
  const scope=new URL(self.registration.scope);
  if(url.origin!==scope.origin)return null;
  if(!url.pathname.startsWith(scope.pathname))return null;
  const relative='./'+url.pathname.slice(scope.pathname.length)+url.search;
  if(Object.prototype.hasOwnProperty.call(VERIFIED_ASSETS,relative))return relative;
  if(url.pathname===scope.pathname||url.pathname===scope.pathname+'index.html')return './index.html';
  return null;
}
async function verifyDelivery(key,response) {
  if(!response || !response.ok)throw new Error('ZEZMS_DELIVERY_HTTP_FAILURE: '+key);
  const digest=await crypto.subtle.digest('SHA-256',await response.clone().arrayBuffer());
  const actual=Array.from(new Uint8Array(digest)).map(b=>b.toString(16).padStart(2,'0')).join('');
  if(actual!==VERIFIED_ASSETS[key])throw new Error('ZEZMS_DELIVERY_HASH_MISMATCH: '+key);
  return response;
}

async function cacheSuccessful(request, response) {
  if (!response || !response.ok) return response;
  const url = new URL(request.url || request, self.location.origin);
  if (url.origin !== self.location.origin) return response;
  const key=verifiedKey(request);
  if(key)await verifyDelivery(key,response);
  const cache = await caches.open(CACHE);
  await cache.put(request, response.clone());
  return response;
}
function cacheStaticAssetsAfterShell() {
  if (postShellCachePromise) return postShellCachePromise;
  postShellCachePromise = (async () => {
    const cache = await caches.open(CACHE);
    for (const asset of ASSETS) {
      try {
        const request = new Request(new URL(asset, self.registration.scope).href, { cache: 'no-store' });
        if (await cache.match(request.url, { ignoreVary: true })) continue;
        await cacheSuccessful(request, await fetch(request));
      } catch (_) { /* This optional cache entry can be retried on a later version. */ }
    }
  })();
  return postShellCachePromise;
}
async function cached(request) {
  const cache = await caches.open(CACHE);
  const key=verifiedKey(request);
  if(key)return cache.match(new URL(key,self.registration.scope).href,{ignoreVary:true});
  const url=typeof request==='string'?request:request.url;
  return cache.match(url,{ignoreVary:true});
}
async function revalidate(request) {
  const response = await fetch(request, { cache: 'no-store' });
  return cacheSuccessful(request, response);
}
function revalidateAfterStartup(request) {
  return new Promise((resolve) => setTimeout(resolve, 5000)).then(() => revalidate(request));
}
self.addEventListener('install', (event) => {
  // A fresh shell cache is mandatory for this review candidate; never inherit the old r70Q index.
  event.waitUntil(caches.open(CACHE).then(async (cache) => {
    // The cache namespace is derived from every expected byte digest. Failed or
    // interrupted installs cannot overwrite the active generation's app cache.
    // Fetch sequentially while old clients continue using their existing worker.
    const verified=[];
    for(const asset of Object.keys(VERIFIED_ASSETS)){
      const request=new Request(new URL(asset,self.registration.scope).href,{cache:'reload'});
      const response=await fetch(request);
      await verifyDelivery(asset,response);
      verified.push([request,response]);
    }
    for(const [request,response] of verified)await cache.put(request,response);
    // Fail closed on a mixed deployment: do not activate the new worker with an old shell.
    const expected = 'const RELEASE=\"20261024-ui-stock-review-r1\";';
    for (const entry of ['./', './index.html']) {
      const response = await cache.match(new URL(entry, self.registration.scope).href, {ignoreVary:true});
      const shellText = response && response.ok ? await response.text() : '';
      if (!shellText.includes(expected) || !shellText.includes('const SHOP_DIRECTORY_RECOVERY_BUILD="shop-storage-capacity-v1";') || shellText.includes('BRANCH_MANAGEMENT_R69_B64')) {
        throw new Error('ZEZMS_PRESERVATION_RELEASE_MISMATCH');
      }
    }
    const manifestResponse = await cache.match(new URL('./manifest.json', self.registration.scope).href, {ignoreVary:true});
    const manifestData = manifestResponse && manifestResponse.ok ? await manifestResponse.json() : null;
    if (!manifestData || manifestData.start_url !== './index.html?build=20261024-ui-stock-review-r1') throw new Error('ZEZMS_PRESERVATION_RELEASE_MISMATCH');
    for (const [index,asset] of CRITICAL_ASSETS.slice(3,8).entries()) {
      const response = await cache.match(new URL(asset, self.registration.scope).href, {ignoreVary:true});
      const marker = index === 3 ? 'shopChromeBootstrapProof' : index === 4 ? 'preparePhysicalCount' : 'bootstrapStartupGuard';
      if (!response || !response.ok || !(await response.text()).includes(marker)) throw new Error('ZEZMS_PRESERVATION_RELEASE_MISMATCH');
    }
  }));
});
self.addEventListener('message', (event) => {
  const data = event && event.data;
  if (data && data.type === 'ZEZMS_SHOP_RECOVERY_CLIENTS') {
    event.waitUntil((async () => {
      const windows = await self.clients.matchAll({type:'window',includeUncontrolled:true});
      if (event.ports && event.ports[0]) event.ports[0].postMessage({
        guard:'shop-directory-v2',release:'shop-storage-capacity-v1',count:windows.length,
        onlyClientUrl:windows.length===1?windows[0].url:null
      });
    })());
    return;
  }
  if (data && data.type === 'ZEZMS_RUNTIME_INTEGRITY_PROBE') {
    if (event.source && typeof event.source.postMessage === 'function') {
      event.source.postMessage({ type:'ZEZMS_RUNTIME_INTEGRITY_RESPONSE', release:'20261024-ui-stock-review-r1', cache:CACHE, delivery:DELIVERY, verified:true, nonce:data.nonce });
    }
    return;
  }
  if (data && ((data.type === 'ZEZMS_R70P_SHELL_READY' && (data.release === '20261024-ui-stock-review-r1' || data.release === '20261022-shop-chrome-directory-chain-r70w-v1' || data.release === '20261020-prebranch-functional-r1' || data.release === '20261015-r70u-prelogin-verified-activation' || data.release === '20261008-r70q-phase-a-review')) || (data.type === 'ZEZMS_R67I_SHELL_READY' && data.release === '20260910-r67i-fast-startup-and-offline-cache'))) {
    /* One sequential cache pass after the shell is usable; never a startup stampede. */
    event.waitUntil(cacheStaticAssetsAfterShell());
  }
});
self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  const key=verifiedKey(request);
  if(key){
    event.respondWith(cached(request).then(async hit=>{
      if(hit)return hit;
      const response=await fetch(new Request(new URL(key,self.registration.scope).href,{cache:'no-store'}));
      await verifyDelivery(key,response);
      const cache=await caches.open(CACHE);await cache.put(new URL(key,self.registration.scope).href,response.clone());
      return response;
    }));
    return;
  }
  const isNavigation = request.mode === 'navigate';
  const isVersionedAsset = /\.(?:js|css|json)$/i.test(url.pathname) && !!url.search;
  if (isVersionedAsset) {
    event.respondWith(cached(request).then((hit) => hit || revalidate(request)));
    return;
  }
  if (!isNavigation) {
    event.respondWith(cached(request).then((hit) => hit || revalidate(request)));
    return;
  }
  event.respondWith((async () => {
    const hit = await cached(request);
    const refresh = revalidateAfterStartup(request).catch(() => null);
    if (hit) {
      event.waitUntil(refresh);
      return hit;
    }
    const network = await refresh;
    if (network) return network;
    if (isNavigation) return (await cached(new URL('./index.html', self.registration.scope).href)) || Response.error();
    return Response.error();
  })());
});
