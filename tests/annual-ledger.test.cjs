'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {annualLedger}=require('../tools/annual-ledger.cjs');
const L=annualLedger();
function sample(){
  const book=L.empty(2025);
  book.setup={name:'Sample',profile:L.profiles[0],basis:L.bases[0],prepared:'A',reviewed:'B'};
  for(const k of L.opening)book.opening[k]=0;
  Object.assign(book.opening,{cash:100000,stock:300000,capital:400000});
  book.notes=L.notes.map(()=>'Reviewed');
  book.checks=L.checks.map(()=>true);
  const src={months:L.labels.map(()=>({sales:0,cost:0,expenses:0,source:'Saved close',exp:[]})),
    end:{cash:220000,stock:100000,debt:50000,creditors:30000,deposits:20000}};
  src.months[0]={sales:300000,cost:200000,expenses:0,source:'Saved close',exp:[]};
  // 1000 + 3000 - 500 + 300 + 200 = 4000. Expense paid 1800.
  src.months[1]={sales:0,cost:0,expenses:180000,exp:[['exp1','staff',180000,'2025-02-14']]};
  return {src,book};
}
test('annual ledger reconciles working capital, customer deposits, expense detail and accrual profit',()=>{
  const {book,src}=sample(),raw=JSON.stringify({book,src});
  const r=L.calculate(book,src);
  assert.deepEqual(r.issues,[]);
  assert.equal(r.dr,r.cr);assert.equal(r.profit,-80000);
  assert.equal(r.carried.earned,-80000);
  assert.equal(r.b.staff,180000);
  assert.equal(r.b.clearing,0);assert.equal(r.b.cash,220000);
  assert.equal(r.flows.at(-1)[1],220000);
  assert.equal(r.position.at(-1)[1],370000);
  assert.equal(JSON.stringify({book,src}),raw);
  assert.deepEqual(L.calculate(book,src),r);
});
test('annual ledger refuses missing sources, distinguishes zeros and flags an independent cash mismatch',()=>{
  const {book,src}=sample();
  src.months[2].sales=null;src.end.cash=null;
  let r=L.calculate(book,src);assert.equal(r.profit,null);assert.equal(r.position.at(-1)[1],null);
  book.months[2]={sales:0};book.end.cash=220001;
  r=L.calculate(book,src);assert.equal(r.profit,-80000);
  assert.ok(r.issues.some(s=>s.includes('Reconcile ledger cash')));
  assert.ok(r.issues.some(s=>s.includes('source reference')));
  book.setup.evidence='verified';book.end.cash=220000;
  assert.deepEqual(L.calculate(book,src).issues,[]);
  book.opening.capital=0;
  assert.ok(L.calculate(book,src).issues.some(s=>s.includes('trial balance')));
});
test('annual ledger keeps asset charge, principal, interest, adjustments and reversing entries separate',()=>{
  const {book,src}=sample();
  const post=(dr,cr,value,rest={})=>book.entries.push({id:'id'+book.entries.length,memo:'ref',date:'2025-02-01',dr,cr,value,...rest});
  post('equipment','cash',120000,{schedule:'equipment',start:'2025-02',life:24,residual:0});
  post('cash','loan',200000);post('loan','cash',50000);post('interest','cash',1000);
  post('loss','allowance',10000);post('damage','provisionStock',5000);
  post('rent','cash',10000);post('cash','rent',10000,{reverses:'id6'});
  src.end.cash+=29000;
  const r=L.calculate(book,src);
  assert.deepEqual(r.issues,[]);assert.equal(r.b.wear,55000);
  assert.equal(r.b.loan,150000);assert.equal(r.b.rent,0);
  assert.equal(r.profit,-151000);assert.equal(r.flows.at(-1)[1],249000);
  assert.equal(L.charge(book.entries[0],2026),60000);
  assert.equal(L.charge(book.entries[0],2027),5000);
  post('cash','rent',10000,{reverses:'id6'});
  assert.throws(()=>L.calculate(book,src),/reversal/);
});
test('annual ledger sourcing uses the actual December close only, avoids stale cash and detects missing months',()=>{
  const db={expenses:[],sales:[],debtors:[{balance:20}],cashBalances:{MOMO:20000}};
  const dash={registeredPeriods:()=>[{year:2025,month:12}],getReportModel:()=>({flows:{periods:[{month:12,snapshot:{totalSales:2,gross:1,cashBuckets:34,expenses:0},expenses:0,rows:[]}]}})};
  let s=L.source(db,dash,{year:2026,month:1},2025);
  assert.equal(s.end.cash,3400);assert.equal(s.months[11].cost,100);
  assert.equal(s.months[10].sales,null);assert.equal(s.age[4],2000);
  s=L.source(db,dash,{year:2025,month:12},2025);
  assert.equal(s.end.cash,null);assert.equal(s.months[11].sales,null);
  assert.equal(L.parse('12.03'),1203);
  for(const v of ['','1e3','12.345','NaN'])assert.throws(()=>L.parse(v));
});
test('advance rent allocated across years with no duplicated expense and no cumulative rounding drift',()=>{
  const {book,src}=sample();
  book.entries.push({dr:'prepaid',cr:'cash',id:'r',date:'2025-12-05',memo:'advance',schedule:'prepaid',value:100000,start:'2025-12',residual:0,life:24});
  src.end.cash-=100000;
  const r=L.calculate(book,src);
  assert.deepEqual(r.issues,[]);assert.equal(r.b.rent,4167);
  assert.equal(r.b.prepaid,95833);
  assert.equal([2025,2026,2027].reduce((n,y)=>n+L.charge(book.entries[0],y),0),100000);
});

test('receipt level postings are linked once, incomplete allocations fall back to the monthly amount',()=>{
  const {src,book}=sample();
  src.months[0].details=[['SR-1','2025-01-10',300000,200000]];
  let r=L.calculate(book,src);
  assert.equal(r.ledger.filter(a=>a[1]==='Sale SR-1').length,2);
  assert.equal(r.b.sales,300000);assert.deepEqual(r.issues,[]);
  src.months[0].details[0][2]=100;
  assert.ok(L.calculate(book,src).issues.some(s=>s.includes('sales detail differs')));
  src.months[0].details[0][2]=null;
  r=L.calculate(book,src);
  assert.equal(r.b.sales,300000);assert.equal(r.ledger.filter(a=>a[1]==='Sale SR-1').length,0);
});

test('Excel workbook has a valid central directory for all sheets and literal user text',async()=>{
  const {book,src}=sample(),m=L.calculate(book,src);
  book.setup.name='=1+1 & <example>';
  const out=require('../tools/annual-exports.cjs').annualExports(L).workbook({book,previous:book,current:m,prior:m,year:2025,issues:[]});
  const bytes=Buffer.from(await out.arrayBuffer());
  const end=bytes.length-22;
  assert.equal(bytes.readUInt32LE(end),0x06054b50);
  const count=bytes.readUInt16LE(end+10);
  assert.equal(count,16);
  let cursor=bytes.readUInt32LE(end+16);
  for(let i=0;i<count;i++){
    assert.equal(bytes.readUInt32LE(cursor),0x02014b50);
    const size=bytes.readUInt16LE(cursor+28);
    const start=bytes.readUInt32LE(cursor+42);
    assert.equal(bytes.readUInt32LE(start),0x04034b50);
    assert.ok(bytes.subarray(cursor+46,cursor+46+size).equals(bytes.subarray(start+30,start+30+size)));
    cursor+=46+size;
  }
  assert.equal(cursor,end);
  assert.ok(bytes.includes(Buffer.from('<t>=1+1 &amp; &lt;example&gt;</t>')));
  assert.ok(!bytes.includes(Buffer.from('<f>')));
});
