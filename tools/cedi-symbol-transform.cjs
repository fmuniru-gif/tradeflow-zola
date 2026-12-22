'use strict';

// These reports were external scripts. Couple them to the same verified page
// as the other formatters so a cached script cannot reintroduce the old prefix.
const reports = [
  'margin-intelligence-v381.js', 'pricing-guidance-v382.js', 'pricing-policy-lab-v383.js',
  'new-product-pricing-v384.js', 'portfolio-signals-v391.js', 'customer-intelligence-v3100.js',
  'customer-master-v3120.js', 'customer-followups-v3130.js', 'supplier-procurement-v3160.js'
];

// WinAnsi Helvetica has no cedi glyph. Give it a single-character companion
// font using the 560-unit fallback width in documentBranding.pdfTextWidth.
// All PDF streams stay ASCII, including the Unicode map for copy and search.
function addCediFont(objects) {
  const stream = body => '<< /Length ' + body.length + ' >>\nstream\n' + body + 'endstream';
  objects[5] = '<< /Type /Font /Subtype /Type3 /FontBBox [0 -100 560 800] '
    + '/FontMatrix [0.001 0 0 0.001 0 0] /CharProcs << /cedi 6 0 R >> '
    + '/Encoding << /Type /Encoding /Differences [67 /cedi] >> /FirstChar 67 /LastChar 67 '
    + '/Widths [560] /Resources << >> /ToUnicode 7 0 R >>';
  objects[6] = stream('560 0 0 -100 560 800 d1\n'
    + '84 w 490 537 m 417 769 76 736 76 354 c 76 -28 417 -61 490 171 c S\n'
    + '61 w 285 -88 m 285 795 l S\n');
  objects[7] = stream('/CIDInit /ProcSet findresource begin\n12 dict begin\nbegincmap\n'
    + '/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def\n'
    + '/CMapName /Cedi-UCS def\n/CMapType 2 def\n1 begincodespacerange\n<00> <FF>\nendcodespacerange\n'
    + '1 beginbfchar\n<43> <20B5>\nendbfchar\nendcmap\nCMapName currentdict /CMap defineresource pop\nend\nend\n');
}

function edits() {
  // Both copies of SimplePDF and the earlier text-normalisation wrapper
  // must preserve the symbol until drawText selects the companion font.
  return [
    [1, ".replace(/GH[₵¢]/g, 'GHS ')\n    .replace(/[₵¢]/g, 'GHS ')", ".replace(/(?:GH)?[₵¢]/g, '₵')"],
    [2, ".replace(/GH₵/g, 'GHS ')", ".replace(/GH[₵¢]/g, '₵')"],
    [3, String.raw`[^\x20-\x7E\n]`, String.raw`[^\x20-\x7E\n₵]`],
    [1, String.raw`const unicode = /[^\x20-\x7E]/;`, String.raw`const unicode = /[^\x20-\x7E₵]/;`],
    [2, ".replace('GH₵','GHS')", ''],
    [2, 'let nextId = 5;', '(' + addCediFont.toString() + ')(objects);\n      let nextId = 8;'],
    [2, '/F1 3 0 R /F2 4 0 R >>', '/F1 3 0 R /F2 4 0 R /FC 5 0 R >>'],
    [2, 'pdfEscape(content)', `content.split('₵').map(pdfEscape).join(') Tj /FC ' + fontSize.toFixed(2)
          + ' Tf (C) Tj /' + (bold ? 'F2' : 'F1') + ' ' + fontSize.toFixed(2) + ' Tf (')`]
  ];
}

function transformCediSymbol(html, changes, modules) {
  for (const [count, before, after] of changes) {
    const parts = html.split(before);
    if (parts.length !== count + 1) throw Error('CEDI_PDF_MARKER: ' + before);
    html = parts.join(after);
  }
  const seen = new Set();
  html = html.replace(/<script src="js\/([\w.-]+)\?v=[^"]+"><\/script>/g, (tag, name) => {
    if (!Object.hasOwn(modules, name)) return tag;
    if (seen.has(name)) throw Error('CEDI_DUPLICATE_MODULE: ' + name);
    seen.add(name);
    return '<script data-zezms-cedi-module="' + name + '">\n' + modules[name] + '\n</script>';
  });
  if (seen.size !== Object.keys(modules).length) throw Error('CEDI_MODULE_MISSING');
  // Operate on static application literals only, before any records are read.
  // Original spacing, number formatting and the legacy import parser are kept.
  return html.replace(/GH₵|GH\\u20b5|\bGHS\b/g, '₵');
}

// For the earlier byte-for-byte regression proofs, require the entire result
// to match the display-only transformation of the previous release first.
function withoutCediSymbol(html) {
  html = require('./receipt-print-copy-transform.cjs').withoutPrintCopy(html);
  if (!html.includes('data-zezms-cedi-module=')) return html;
  const delivery = require('./build-pr11-delivery.cjs');
  const previous = require('node:child_process').execFileSync('git',
    ['show','f6666e660eff180266064a4133f800ab46b379b1:index.html'],
    { cwd:require('node:path').resolve(__dirname,'..'), encoding:'utf8', maxBuffer:32e6 });
  const meta = /<meta name="zezms-delivery" content="[^"]+">/;
  const original = delivery.assembledShell(previous).replace(meta, html.match(meta)[0]);
  const modules = Object.fromEntries(reports.map(name => [name,
    delivery.assetBytes('js/' + name).toString().replace(/<\/script/gi,'<\\/script')]));
  const expected = transformCediSymbol(original, edits(), modules);
  require('node:assert/strict').equal(delivery.sha(html), delivery.sha(expected), 'Unexpected change outside currency display');
  return original;
}

module.exports = { reports, edits, transformCediSymbol, withoutCediSymbol };
