'use strict';
function transformDailyBarcodes(html,helper){
 const dashboard='function viewDashboard(){';if(html.split(dashboard).length!==2)throw Error('DAILY_PROFIT_DASHBOARD_MARKER');
 html=html.replace(dashboard,dashboard+"\n  const unavailableProfit={value:'Unavailable',note:'Recorded cost evidence unavailable'};\n  const profitTiles=ZEZMS.dailyProfit?ZEZMS.dailyProfit.tiles():{daily:unavailableProfit,weekly:unavailableProfit};");
 const before="    {k:'Daily Qty Sold', v:fmtN";
 if(html.split(before).length!==2)throw Error('DAILY_PROFIT_TILE_MARKER');
 html=html.replace(before,"    {k:'Daily Gross Profit', v:profitTiles.daily.value, c:'green', s:profitTiles.daily.note},\n    {k:'Weekly Gross Profit', v:profitTiles.weekly.value, c:'green', s:profitTiles.weekly.note},\n"+before);
 const exportMarker='getRuntime:function () { return { windowDays:runtime.windowDays, buildCount:runtime.buildCount, lastBuildMs:runtime.lastBuildMs, model:runtime.model }; }, _test:Object.freeze({ buildModel:buildModel, saleEvents:saleEvents';
 if(html.split(exportMarker).length!==2)throw Error('DAILY_PROFIT_PROVIDER_MARKER');
 html=html.replace(exportMarker,'getSaleEvents:saleEvents, '+exportMarker);
 const productOption='return `<option value="${escAttr(p.name)}">${esc(id)} — ${esc(p.name)}</option>`;';
 if(html.split(productOption).length!==2)throw Error('STOCK_IN_PRODUCT_OPTION_MARKER');
 html=html.replace(productOption,productOption.replace('<option ','<option data-product-id="${escAttr(normalizeProductId(p.id))}" '));
 const stockSearchMarker='      <div class="field"><label>Existing product</label>\n        <select id="siProduct">';
 if(html.split(stockSearchMarker).length!==2)throw Error('STOCK_IN_PRODUCT_SEARCH_MARKER');
 html=html.replace(stockSearchMarker,`      <div class="field" id="siProductSearchField">
        <label for="siProductSearch">Search existing products</label>
        <input id="siProductSearch" type="search" placeholder="Enter a product name or ID" autocomplete="off" aria-controls="siProductMatches" />
        <div id="siProductMatches" class="suggest tf-stockin-matches" role="group" aria-label="Matching products"></div>
      </div>
`+stockSearchMarker.replace('<label>','<label for="siProduct">'));
 const defaultOrder="    'gross-profit', 'expenses', 'net-profit',";
 const kpiId="    'gross profit': 'gross-profit',";
 if(html.split(defaultOrder).length!==2||html.split(kpiId).length!==2)throw Error('WEEKLY_PROFIT_LAYOUT_MARKER');
 html=html.replace(defaultOrder,"    'weekly-gross-profit',\n"+defaultOrder)
  .replace(kpiId,"    'weekly gross profit': 'weekly-gross-profit',\n"+kpiId);
 const stockMarker='  let prod = selectedName ? findProductByName(selectedName) : null;';
 const stockHook="  let newProductBarcode='';try{newProductBarcode=ZEZMS.barcodes.prepareNewStockIn(selectedName,enteredName,requestedId);}catch(error){toast(error.message,'err');return;}\n";
 if(html.split(stockMarker).length!==2)throw Error('NEW_PRODUCT_BARCODE_PREPARE_MARKER');html=html.replace(stockMarker,stockHook+stockMarker);
 const record='      prod = { id:productId, name:enteredName, category, uPrice:uPrice||0 };';
 if(html.split(record).length!==2)throw Error('NEW_PRODUCT_BARCODE_RECORD_MARKER');
 html=html.replace(record,"      try{prod = ZEZMS.barcodes.newProductRecord({ id:productId, name:enteredName, category, uPrice:uPrice||0 },newProductBarcode);}catch(error){toast(error.message,'err');return;}");
 const end=html.lastIndexOf('</body>');if(end<0)throw Error('DAILY_BARCODE_BODY_MARKER');
 return html.slice(0,end)+'<script data-zezms-daily-barcodes>\n'+helper+'\n</script>'+html.slice(end);
}
function withoutWeeklyProfitStockIn(html){
 html=require('./cedi-symbol-transform.cjs').withoutCediSymbol(html);
 const weeklyLine="    {k:'Weekly Gross Profit', v:profitTiles.weekly.value, c:'green', s:profitTiles.weekly.note},\n";
 if(!html.includes(weeklyLine))return html;
 // Reverse only the Dashboard, Stock In and shared profit helper edits. Legacy
 // release proofs continue to compare all unrelated application bytes exactly.
 const original=require('node:child_process').execFileSync('git',
  ['show','33f1981c7f4908c69153fd744d927e1bcffdf6c1:js/daily-profit-barcodes.js'],
  {cwd:require('node:path').resolve(__dirname,'..'),encoding:'utf8'});
 const daily=original.slice(original.indexOf(' function daily(reference){'),original.indexOf(' function message(id,'));
 html=html.replace(/      <div class="field" id="siProductSearchField">[\s\S]*?<\/div>\n      <\/div>\n/,'')
  .replace('<label for="siProduct">Existing product</label>','<label>Existing product</label>')
  .replace('<option data-product-id="${escAttr(normalizeProductId(p.id))}" ','<option ')
  .replace("    'weekly-gross-profit',\n",'')
  .replace("    'weekly gross profit': 'weekly-gross-profit',\n",'')
  .replace(/ function grossProfitInRange\([\s\S]*?(?= function message\(id,)/,()=>daily)
  .replace(/ function mountStockInSearch\(\)\{[\s\S]*?(?= function select\(value,id\))/, '')
  .replace('  mountStockInSearch();\n','')
  .replace('.tf-stockin-matches{position:static;margin-top:4px}.tf-stockin-matches .btn{display:block;width:100%;margin:0;text-align:left;white-space:normal}','')
  .replace('calculate:daily,calculateWeek:reference=>profitResults(reference,true).weekly,tile:()=>profitTile(daily()),tiles:profitTiles','calculate:daily,tile:profitTile');
 return html.replace(weeklyLine,'')
  .replace("    {k:'Daily Gross Profit', v:profitTiles.daily.value, c:'green', s:profitTiles.daily.note},","    {k:'Daily Gross Profit', v:dailyProfitTile.value, c:'green', s:dailyProfitTile.note},")
  .replace("  const unavailableProfit={value:'Unavailable',note:'Recorded cost evidence unavailable'};\n  const profitTiles=ZEZMS.dailyProfit?ZEZMS.dailyProfit.tiles():{daily:unavailableProfit,weekly:unavailableProfit};",
   "  const dailyProfitTile=ZEZMS.dailyProfit?ZEZMS.dailyProfit.tile():{value:'Unavailable',note:'Recorded cost evidence unavailable'};");
}
function withoutDailyBarcodes(html){
 if(!html.includes('<script data-zezms-daily-barcodes>'))return html;
 html=withoutWeeklyProfitStockIn(html).replace(/<script data-zezms-daily-barcodes>[\s\S]*?<\/script>/,'');
 html=html.replace("  let newProductBarcode='';try{newProductBarcode=ZEZMS.barcodes.prepareNewStockIn(selectedName,enteredName,requestedId);}catch(error){toast(error.message,'err');return;}\n",'').replace("      try{prod = ZEZMS.barcodes.newProductRecord({ id:productId, name:enteredName, category, uPrice:uPrice||0 },newProductBarcode);}catch(error){toast(error.message,'err');return;}",'      prod = { id:productId, name:enteredName, category, uPrice:uPrice||0 };');
 const line="    {k:'Daily Gross Profit', v:dailyProfitTile.value, c:'green', s:dailyProfitTile.note},\n";
 if(html.split(line).length!==2)throw Error('DAILY_PROFIT_PROOF_MARKER');
 return html.replace("function viewDashboard(){\n  const dailyProfitTile=ZEZMS.dailyProfit?ZEZMS.dailyProfit.tile():{value:'Unavailable',note:'Recorded cost evidence unavailable'};",'function viewDashboard(){').replace(line,'').replace('getSaleEvents:saleEvents, getRuntime:function () { return { windowDays:runtime.windowDays, buildCount:runtime.buildCount, lastBuildMs:runtime.lastBuildMs, model:runtime.model }; }, _test:Object.freeze({ buildModel:buildModel, saleEvents:saleEvents','getRuntime:function () { return { windowDays:runtime.windowDays, buildCount:runtime.buildCount, lastBuildMs:runtime.lastBuildMs, model:runtime.model }; }, _test:Object.freeze({ buildModel:buildModel, saleEvents:saleEvents');
}
module.exports={transformDailyBarcodes,withoutDailyBarcodes,withoutWeeklyProfitStockIn};
