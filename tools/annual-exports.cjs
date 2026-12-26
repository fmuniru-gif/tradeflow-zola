'use strict';

function annualExports(L) {
  const reports=[['income','Profit or loss and other comprehensive income'],['position','Statement of financial position'],
    ['changes','Statement of changes in equity'],['flows','Statement of cash flows']];
  const compare=(r,key)=>r.current[key].map(([label,value,strong],i)=>[label,value,r.prior[key][i][1],strong]);
  const caption=r=>r.final?'Closed accounts  /  Unaudited':'DRAFT  /  For review';
  function pdf(r,SimplePDF,watermark) {
    const {year,book,previous}=r,setup=book.setup;
    const p=new SimplePDF({width:595,height:842},{margin:36,watermark});
    const text=(s,x,y,n=10,b=false,a)=>p.drawText(s,x,y,n,b,a);
    const band=(y,h,color='0.05 0.19 0.27')=>p.command('q '+color+' rg 36 '+(842-y-h)+' 523 '+h+' re f Q');
    const header=(s,y)=>{
      band(y,25);p.command('q 1 1 1 rg');text(s,46,y+6,10,true);p.command('Q');
    };
    const print=(s,b=false,size=10,after=6)=>{
      // Wrap at actual glyph widths, including long unbroken references.
      let line='';
      function flush(){
        if(p.y+size*1.35>790)p.addPage();
        text(line,36,p.y,size,b);p.y+=size*1.35;line='';
      }
      for(const word of String(s).split(/\s+/)){
        if(ZEZMS.documentBranding.pdfTextWidth(line+' '+word,size,b)>520&&line)flush();
        if(line)line+=' ';
        for(const ch of word){
          if(ZEZMS.documentBranding.pdfTextWidth(line+ch,size,b)>520)flush();
          line+=ch;
        }
      }
      flush();p.y+=after;
    };
    function title(n,name){
      p.addPage();
      print(n+'    /    '+year+'     +     '+(year-1)+'      /      Amounts in Ghana cedis (₵)',true,9);
      print(name,true,18,12);
    }
    p.y+=32;
    print(setup.name||r.company,true,15,10);
    print('Annual financial statements',true,26);
    print('Year ended 31 December '+year+'   /   Comparative year '+(year-1),false,13,19);
    header(caption(r),p.y);p.y+=40;
    print((setup.profile||'Registration pending')+'   /   '+(setup.basis||'Reporting basis pending')+'   /   Ghana cedi (₵)');
    print('Prepared by '+(setup.prepared||'________________')+'      Reviewed by '+(setup.reviewed||'________________'));
    print('Generated '+r.date+' GMT'+(r.final?'   /   Closed '+r.closedAt.slice(0,10):''),false,10,22);
    [...reports,['','Accounting policies and notes'],['','Supporting schedules and reconciliation']].forEach(([,name],i)=>{
      text('0'+(i+1),36,p.y,11,true);text(name,72,p.y,11);p.line(36,p.y+20,559,p.y+20,.87);p.y+=29;
    });
    p.y+=15;
    print(r.final?'Closed from the reviewed annual books. No independent audit opinion is expressed.':
      'Incomplete figures are marked Unavailable. Review the closing checks before using the figures. No audit opinion or statement of compliance is expressed.');
    p.signatures('Prepared by / date','Approved by / date');
    reports.forEach(([key,name],i)=>{
      title('0'+(i+1),name);
      header(key==='flows'?'Indirect method':'Item',p.y);
      p.command('q 1 1 1 rg');text(year+'  ₵',430,p.y+6,10,true,'right');text((year-1)+'  ₵',550,p.y+6,10,true,'right');p.command('Q');
      p.y+=25;
      const rows=compare(r,key),h=Math.min(27,Math.floor((770-p.y)/rows.length));
      rows.forEach(([label,v,a,strong],j)=>{
        if(strong||j%2===0)band(p.y,h,strong?'0.86 0.94 0.93':'0.96 0.97 0.98');
        const top=p.y+h/2-6;
        text(label,44,top,9.5,strong);
        [v,a].forEach((x,c)=>text(L.amount(x),c?550:430,top,9.5,strong,'right'));
        p.y+=h;
      });
      if(key==='changes'){
        p.y+=22;header('Closing balances by component',p.y);p.y+=33;
        for(const k of ['capital','earned','reserve']){
          text(L.names[k],44,p.y);text(L.amount(r.current.known?r.current.carried[k]:null),430,p.y,10,false,'right');
          text(L.amount(r.prior.known?r.prior.carried[k]:null),550,p.y,10,false,'right');p.y+=23;
        }
      }
    });
    title('05','Accounting policies and notes');
    L.notes.forEach((name,i)=>{
      const a=book.notes[i]||'Pending review',b=previous.notes[i]||'Pending review';
      if(p.y>731)p.addPage();
      print(String(i+1).padStart(2,'0')+'    '+name,true,10,3);
      print((a===b?'Both years':year)+'   /   '+a,false,9,3);
      if(a!==b)print((year-1)+'   /   '+b,false,9,3);
      p.y+=7;
    });
    title('06','Supporting schedules and reconciliation');
    for(const m of [r.current,r.prior]){
      if(p.y>492)p.addPage();
      print(m.year+'   /   Trading results',true,12);
      p.table(['Month','Sales','Cost of sales','Expenses','Source'],m.months.map((row,i)=>[L.labels[i],L.amount(row.sales),L.amount(row.cost),L.amount(row.expenses),row.source]),
        [55,112,112,112,132],['left','right','right','right','left']);
      print('Trial balance    /    Debits  ₵ '+L.amount(m.dr)+'    /    Credits  ₵ '+L.amount(m.cr),true,9);
      if(m.schedules.length){
        print('Scheduled charges in '+m.year,true,10);
        p.table(['Description','Start','Months','Cost','Residual','Charge'],m.schedules.map(a=>[String(a[0]).slice(0,75),a[1],a[2],...a.slice(3).map(L.amount)]),
          [146,52,40,95,95,95],['left','left','right','right','right','right']);
      }
    }
    if(r.issues.length){
      if(p.y>740)p.addPage();print('Outstanding checks',true,12);
      r.issues.forEach(s=>print('-  '+s,false,9));
    }
    p.pages.forEach((_,i)=>{
      p.current=i;
      text(caption(r),36,807,8,true);text('31 Dec '+year,559,807,8,false,'right');
    });
    return p.finish();
  }

  // OOXML with literal text cells. No formulas, macros or remote relationships.
  function workbook(r) {
    const {year}=r;
    const tabs=[
      ['Review',[[r.book.setup.name||r.company],['Year',String(year)],['Status',caption(r)],['Generated',r.date+' GMT'],
        ...Object.entries(r.book.setup).map(([k,v])=>[k,k==='otherNoncash'?v:String(v)]),...r.issues.map(x=>['Open check',x])]],
      ...reports.map(([key,title])=>[({income:'Profit or loss',position:'Financial position',changes:'Equity',flows:'Cash flows'})[key],[[title,year+' ₵',(year-1)+' ₵'],...compare(r,key).map(row=>row.slice(0,3))]]),
      ['Notes',[['Subject',String(year),String(year-1)],...L.notes.map((n,i)=>[n,r.book.notes[i]||'Pending',r.previous.notes[i]||'Pending'])]],
      ['Monthly',[['Year','Month','Sales','Cost','Expenses','Source'],...[r.current,r.prior].flatMap(m=>m.months.map((v,i)=>[String(m.year),L.labels[i],v.sales,v.cost,v.expenses,v.source]))]],
      ['Trial balance',[['Account','Debit','Credit','Opening balance'],...L.codes.map(k=>[L.names[k],Math.max(0,r.current.raw[k]),Math.max(0,-r.current.raw[k]),r.book.opening[k]??null]),['Total',r.current.dr,r.current.cr]]],
      ['General ledger',[['Date','Reference','Debit','Credit','Amount'],...r.current.ledger.map(([d,m,a,b,v])=>[d,m,L.names[a]||'',L.names[b]||'',v])]],
      ['Register',[['Date','Reference','Debit','Credit','Value','Start','Months','Residual','Maturity','Recorded by','Journal','Reverses'],
        ...r.book.entries.map(e=>[e.date,e.memo,L.names[e.dr],L.names[e.cr],e.value,e.start||'',String(e.life||''),e.residual??'',e.due||'',e.by,e.id,e.reverses||''])]],
      ['History',[['Date','Staff','Action'],...r.book.trail.map(t=>[t.at,t.by,t.action])]]
    ];
    const ns='http://schemas.openxmlformats.org/',ss=ns+'spreadsheetml/2006/main',rel=ns+'officeDocument/2006/relationships';
    const esc=s=>String(s).replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g,'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
    const sheet=i=>'worksheets/sheet'+(i+1)+'.xml';
    const relationships=links=>'<Relationships xmlns="'+ns+'package/2006/relationships">'+links.map(([t,p],i)=>'<Relationship Id="r'+i+'" Type="'+rel+'/'+t+'" Target="'+p+'"/>').join('')+'</Relationships>';
    const files={
      '[Content_Types].xml':'<Types xmlns="'+ns+'package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'+tabs.map((_,i)=>'<Override PartName="/xl/'+sheet(i)+'" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join('')+'</Types>',
      '_rels/.rels':relationships([['officeDocument','xl/workbook.xml']]),
      'xl/workbook.xml':'<workbook xmlns="'+ss+'" xmlns:r="'+rel+'"><sheets>'+tabs.map(([n],i)=>'<sheet name="'+n+'" sheetId="'+(i+1)+'" r:id="r'+i+'"/>').join('')+'</sheets></workbook>',
      'xl/_rels/workbook.xml.rels':relationships([...tabs.map((_,i)=>['worksheet',sheet(i)]),['styles','styles.xml']]),
      'xl/styles.xml':'<styleSheet xmlns="'+ss+'"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts>'+
        '<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF11304A"/><bgColor indexed="64"/></patternFill></fill></fills>'+
        '<borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'+
        '<cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>'+
        '<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFill="1" applyFont="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>'+
        '<xf numFmtId="4" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>'
    };
    tabs.forEach(([title,rows],i)=>{
      files['xl/'+sheet(i)]='<worksheet xmlns="'+ss+'"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols><col min="1" max="1" width="46" customWidth="1"/><col min="2" max="12" width="'+(['Review','Notes'].includes(title)?65:28)+'" customWidth="1"/></cols><sheetData>'+
        rows.map((row,j)=>'<row r="'+(j+1)+'">'+row.map((v,c)=>'<c r="'+String.fromCharCode(65+c)+(j+1)+'" s="'+(j===0?1:typeof v==='number'?2:0)+'" '+(typeof v==='number'?'t="n"><v>'+(v/100).toFixed(2)+'</v>':'t="inlineStr"><is><t>'+esc(v??'Unavailable')+'</t></is>')+'</c>').join('')+'</row>').join('')+'</sheetData></worksheet>';
    });
    return zip(files);
  }
  function zip(files){
    const body=[],directory=[],enc=new TextEncoder();
    let offset=0;
    const bytes=(n,k)=>Array.from({length:k},(_,i)=>(n>>>(i*8))&255);
    const u=n=>bytes(n,2),l=n=>bytes(n,4);
    for(const [path,data] of Object.entries(files)){
      const name=enc.encode(path),value=enc.encode(data);
      let crc=-1;
      for(const b of value){crc^=b;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}
      const header=[...u(20),...u(0),...u(0),...u(0),...u(33),...l(~crc),...l(value.length),...l(value.length),...u(name.length),...u(0)];
      const local=Uint8Array.from([...l(0x04034b50),...header,...name]);
      body.push(local,value);
      directory.push(...l(0x02014b50),...u(20),...header,...Array(10).fill(0),...l(offset),...name);
      offset+=local.length+value.length;
    }
    const n=Object.keys(files).length;
    return new Blob([...body,Uint8Array.from(directory),Uint8Array.from([...l(0x06054b50),...l(0),...u(n),...u(n),...l(directory.length),...l(offset),...u(0)])],
      {type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
  }
  return {reports,compare,pdf,workbook};
}
module.exports={annualExports};
