'use strict';

// WebKit counts an entire string at its internal character width. A single
// non-Latin-1 character can double a large JSON entry. Keep JSON.parse as the
// only reader, and never change the wire payload, journal or business object.
function webkitDatabaseText(json) {
  if (json.length < 2 * 1024 * 1024 || typeof navigator === 'undefined' ||
      !/^Apple\b/.test(navigator.vendor || '') ||
      typeof TextEncoder !== 'function' || typeof TextDecoder !== 'function') return null;
  try {
    // Escape individual UTF-16 code units, including both halves of a pair.
    // Replace alone can leave ASCII text in a two-byte WebKit string.
    const ascii = json.replace(/[^\x00-\x7f]/g, ch =>
      '\\u' + ch.charCodeAt(0).toString(16).padStart(4, '0'));
    if (ascii.length >= json.length * 2) return null;
    const compact = new TextDecoder('utf-8', {fatal:true}).decode(new TextEncoder().encode(ascii));
    if (compact !== ascii || JSON.stringify(JSON.parse(compact)) !== json) return null;
    return compact;
  } catch (_) {
    // Keep the original serialization and all normal failure checks.
    return null;
  }
}

function edits() {
  return [
    ['ZEZMS.db={', 'ZEZMS.db={\n storageText:' + webkitDatabaseText.toString() + ','],
    ['   const raw=JSON.stringify(obj);\n   ZEZMS.storage.save(key,obj);',
     "   const json=JSON.stringify(obj);\n" +
     "   const compact=key==='tradeflow_v321_zola' ? ZEZMS.db.storageText(json) : null;\n" +
     "   const raw=compact===null ? json : compact;\n" +
     "   if(compact===null) ZEZMS.storage.save(key,obj);\n" +
     "   else localStorage.setItem(key,raw);"],
    ['    const afterRaw=JSON.stringify(getDatabase());',
     '    const afterJSON=JSON.stringify(getDatabase());\n' +
     '    const afterRaw=ZEZMS.db.storageText(afterJSON) ?? afterJSON;']
  ];
}

function transformWebkitStorage(html, changes) {
  for (const [before, after] of changes) {
    const parts = html.split(before);
    if (parts.length !== 2) throw Error('Unexpected local storage integration point: ' + before.slice(0, 42));
    html = parts.join(after);
  }
  return html;
}
function withoutWebkitStorage(html) {
  html = require('./price-adj-touch-transform.cjs').withoutPriceAdjTouch(html);
  if (!html.includes('storageText:function webkitDatabaseText(')) return html;
  return transformWebkitStorage(html, edits().reverse().map(([a,b])=>[b,a]));
}
module.exports = {edits, transformWebkitStorage, withoutWebkitStorage, webkitDatabaseText};
