'use strict';

// The locked amount keeps the same DOM node and value. Only the phone layout
// substitutes a tap target. The existing guard owns permission and relocking.
function edits() {
  const input = `<input id="posPriceAdj" type="number" step="0.01" value="0" readonly
              ondblclick="unlockPriceAdj()" title="Double-click to request authorised price adjustment" />`;
  const original = '<label>Price adj (dbl-click / PIN)</label>\n            ' + input;
  const replacement = `<style>
            #posPriceUnlock { display:none }
            html.zezms-phone-layout #posPriceAdj[readonly],
            html.zezms-phone-layout #posPriceDesktopHint { display:none }
            html.zezms-phone-layout #posPriceAdj[readonly] + #posPriceUnlock {
              display:inline-flex; width:100%; min-height:54px!important;
              padding:8px!important; touch-action:manipulation;
              background:#113b43; color:#a3f5e4; border-color:#218b81;
            }
          </style>
          <label for="posPriceAdj">Price adj (<span id="posPriceDesktopHint">dbl-click / </span>PIN)</label>
            ${input}
            <button id="posPriceUnlock" type="button" class="btn" aria-label="Unlock price adjustment"
              onclick="unlockPriceAdj();document.getElementById('pinInput')?.focus()">
              <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="10" width="16" height="12" rx="3"/><path d="M7 10V7a5 5 0 0 1 10 0v3M12 15v2"/></svg>
              Unlock
            </button>`;
  // These background tasks refresh device, recovery and fleet cards on other
  // screens. A full redraw here would discard the unposted Sale Out inputs.
  const otherView = "!document.querySelector('html.zezms-phone-layout #viewRoot #posPriceUnlock')";
  const setup = "document.documentElement.setAttribute('data-zezms-managed-device-lifecycle','r70p');\n    if (typeof render === 'function') render();";
  const recovery = 'setTimeout(function(){installUi();tryRender();},1800);';
  const fleet = [10,8,6].map(spaces=>{
    const before = "try { if (typeof render === 'function') render(); } catch (_) {}\n" + ' '.repeat(spaces) + "return state.fleet;";
    return [before,before.replace("if (typeof render", "if (" + otherView + " && typeof render"),spaces===6?2:1];
  });
  return [[original,replacement],
    [setup,setup.replace("if (typeof render", "if (" + otherView + " && typeof render")],
    [recovery,recovery.replace('tryRender();','if (' + otherView + ') tryRender();')],
    ...fleet,
    ['Price adjustment is locked. Double-click Price adj and complete authorised verification.',
     'Price adjustment is locked. Tap Unlock or double-click Price adj and enter the PIN.']];
}

function transformPriceAdjTouch(html, changes) {
  for (const [before, after, count=1] of changes) {
    const parts = html.split(before);
    if (parts.length !== count+1) throw Error('Unexpected Sale Out price adjustment markup');
    html = parts.join(after);
  }
  return html;
}
function withoutPriceAdjTouch(html) {
  html=require('./sync-statements-transform.cjs').withoutSyncStatements(html);
  if (!html.includes('id="posPriceUnlock"')) return html;
  return transformPriceAdjTouch(html, edits().reverse().map(([a,b,count])=>[b,a,count]));
}
module.exports={edits,transformPriceAdjTouch,withoutPriceAdjTouch};
