// RDL Report Editor: a browser editor for SSRS report files (.rdl), like Report Builder in a tab.
// The parsed XML document is the only copy of the report. Edits change its nodes in place, so parts the
// editor doesn't know are kept. Every edit ends with commit(): it saves the XML text for undo, then redraws.
// Sizes are inches inside the code and written to the file in cm or in. Unsaved work is kept in
// localStorage under "rdl-draft". Built in another chat as one HTML page; here it mounts into the tool page.
// Element ids carry a re- prefix so they can't clash with the site's own.

export const MARKUP = "<div class=\"re-head\" id=\"re-top\"><input id=\"re-fname\" aria-label=\"File name\" spellcheck=\"false\">\n<button id=\"re-bNew\">New</button><button id=\"re-bOpen\">Open .rdl</button><button id=\"re-bCopy\">Copy XML</button><button id=\"re-bSave\" class=\"main\">Save</button><input type=\"file\" id=\"re-file\" accept=\".rdl,.xml,.rdlc,.txt\" hidden></div>\n<div id=\"re-tools\" role=\"toolbar\" aria-label=\"Tools\">\n<button id=\"re-bUndo\" title=\"Undo (Ctrl+Z)\">Undo</button><button id=\"re-bRedo\" title=\"Redo (Ctrl+Y)\">Redo</button><i></i>\n<button data-add=\"Textbox\">Textbox</button><button data-add=\"Table\">Table</button><button data-add=\"Rectangle\">Rectangle</button><button data-add=\"Line\">Line</button><button data-add=\"Image\">Image</button><i></i>\n<select id=\"re-zoom\" aria-label=\"Zoom\"><option value=\"0\">Fit width</option><option>0.5</option><option>0.75</option><option selected>1</option><option>1.25</option><option>1.5</option><option>2</option></select>\n<label><input type=\"checkbox\" id=\"re-showEx\">Full expressions</label><i></i>\n<button id=\"re-bXml\" aria-pressed=\"false\">XML</button></div>\n\n<div id=\"re-main\" class=\"re-main\">\n<div class=\"re-aside\" id=\"re-left\" aria-label=\"Report data\"></div>\n<div id=\"re-mid\"><div id=\"re-stage\" tabindex=\"0\" aria-label=\"Report layout\"><div id=\"re-paper\"></div></div>\n<div id=\"re-xmlw\" hidden><textarea id=\"re-xml\" class=\"mono\" spellcheck=\"false\" aria-label=\"Report XML\"></textarea><div class=\"row wrap\" style=\"padding:6px 10px\"><button id=\"re-xApply\" class=\"main\">Apply XML</button><span id=\"re-xMsg\" class=\"grow dim\"></span></div></div>\n<div id=\"re-crumb\"></div></div>\n<div class=\"re-aside\" id=\"re-right\"><div id=\"re-tabs\" role=\"tablist\"><button id=\"re-tData\" role=\"tab\">Data</button><button id=\"re-tProps\" role=\"tab\">Properties</button><button id=\"re-tOut\" role=\"tab\">Outline</button><button id=\"re-tFind\" role=\"tab\">Find</button><button id=\"re-tChk\" role=\"tab\">Checks</button></div>\n<div class=\"pane\" id=\"re-pProps\"></div><div class=\"pane\" id=\"re-pOut\" hidden></div>\n<div class=\"pane\" id=\"re-pFind\" hidden><h3>Find in report</h3><div class=\"f\"><span>Find</span><input id=\"re-fq\" spellcheck=\"false\" aria-label=\"Find\"></div><div class=\"f\"><span>Replace with</span><input id=\"re-fr\" spellcheck=\"false\" aria-label=\"Replace with\"></div><div class=\"row wrap\"><label class=\"row\"><input type=\"checkbox\" id=\"re-fc\">Match case</label><span class=\"grow\"></span><button id=\"re-fa\">Replace all</button></div><p id=\"re-fn\" class=\"dim\">Searches text, expressions, SQL and settings.</p><div id=\"re-fh\"></div></div>\n<div class=\"pane\" id=\"re-pChk\" hidden></div></div>\n</div>\n<dialog id=\"re-dlg\"></dialog><div id=\"re-menu\" hidden></div><div id=\"re-toast\" role=\"status\" popover=\"manual\"></div>";

export function mount(host) {
  host.innerHTML = MARKUP;
  const offs = [];
  const on = (t, e, f, o) => { t.addEventListener(e, f, o); offs.push(() => t.removeEventListener(e, f, o)); };
  const api = run(host, on);
  return () => { offs.forEach((f) => f()); api.stop(); document.title = document.title.replace(/^\* /, ''); host.replaceChildren(); };
}

/* eslint-disable */
function run(host, on) {
const $=i=>document.getElementById(i);
const h=(t,p={},...c)=>{const e=document.createElement(t);for(const k in p){const v=p[k];if(v==null||v===false)continue;if(k=='style')Object.assign(e.style,v);else if(k.startsWith('on'))e[k]=v;else if(k in e&&k!='list')e[k]=v;else e.setAttribute(k,v)}e.append(...c.flat().filter(x=>x!=null&&x!==false));return e};
let tT;const toast=(m,ms=3500)=>{const t=$('re-toast');t.textContent=m;if(t.matches(':popover-open'))t.hidePopover();t.showPopover();clearTimeout(tT);tT=setTimeout(()=>t.hidePopover(),ms)};

/* ---------- XML model: the DOM document is the truth, so unknown parts survive ---------- */
let doc,root,NS,RD='http://schemas.microsoft.com/SQLServer/reporting/reportdesigner',crlf=true,bom=false;
let last='',saved='',undo=[],redo=[],unit='cm',Z=1,handle=null;
const kid=(e,n)=>{if(e)for(const c of e.children)if(c.localName==n&&c.namespaceURI==e.namespaceURI)return c;return null};
const kids=(e,n)=>e?[...e.children].filter(c=>(!n||c.localName==n)&&c.namespaceURI==e.namespaceURI):[];
const at=(e,p)=>{for(const n of p.split('/')){e=kid(e,n);if(!e)return null}return e};
const get=(e,p)=>at(e,p)?.textContent??'';
const mk=(n,t)=>{const e=doc.createElementNS(NS,n);if(t!=null)e.textContent=t;return e};
const need=(e,p)=>{for(const n of p.split('/')){let k=kid(e,n);if(!k){k=mk(n);e.append(k)}e=k}return e};
const PRUNE=/^(Border|TopBorder|BottomBorder|LeftBorder|RightBorder|Visibility|PageBreak|ActionInfo|Actions|Action|SortExpressions|Filters)$/;
const set=(e,p,v)=>{if(v===''||v==null){let k=at(e,p);while(k&&k!=e){const q=k.parentNode;k.remove();if(!q.children.length&&PRUNE.test(q.localName))k=q;else break}}else need(e,p).textContent=v};
const frag=s=>{const d=new DOMParser().parseFromString(`<x xmlns="${NS}" xmlns:rd="${RD}">${s}</x>`,'text/xml');return doc.importNode(d.documentElement.firstElementChild,true)};
const X=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const all=n=>[...root.getElementsByTagNameNS(NS,n)];
const ITEMS=new Set(['Textbox','Tablix','Rectangle','Line','Image','Chart','GaugePanel','Map','Subreport','CustomReportItem','Table','Matrix','List']);
const isItem=e=>ITEMS.has(e?.localName)&&e.namespaceURI==NS;
const nm=e=>e?.getAttribute?.('Name')||'';
const indent=(e,d)=>{if(!e.children.length)return;for(const n of e.childNodes)if(n.nodeType==4||n.nodeType==3&&n.data.trim())return;
 for(const n of [...e.childNodes])if(n.nodeType==3)n.remove();
 for(const n of [...e.childNodes]){e.insertBefore(doc.createTextNode('\n'+'  '.repeat(d+1)),n);if(n.nodeType==1)indent(n,d+1)}
 e.append(doc.createTextNode('\n'+'  '.repeat(d)))};
const ser=()=>{indent(root,0);let s=new XMLSerializer().serializeToString(root);if(!/<!--|<!\[CDATA\[/.test(s))s=s.replace(/([^\s])\/>/g,'$1 />');return '<?xml version="1.0" encoding="utf-8"?>\n'+s.replace(/\r/g,'&#xD;')};
const parse=s=>{const d=new DOMParser().parseFromString(s,'text/xml'),er=d.getElementsByTagName('parsererror')[0];
 if(er)throw Error((er.textContent.match(/error on line \d+ at column \d+: [^\n]*/)||[er.textContent.slice(0,200)])[0].replace(/Below is.*/,''));
 if(d.documentElement.localName!='Report')throw Error('This is XML, but not a report: the top element is <'+d.documentElement.localName+'>.');return d};
const adopt=s=>{const d=parse(s);doc=d;root=d.documentElement;NS=root.namespaceURI};
const old=()=>/2003|2005/.test(NS);

/* sizes: kept in inches while working */
const PER={in:1,cm:2.54,mm:25.4,pt:72,pc:6};
const inch=s=>{const m=/^\s*(-?[\d.]+)\s*(in|cm|mm|pt|pc)\s*$/i.exec(s||'');return m?+m[1]/PER[m[2].toLowerCase()]:0};
const sz=v=>+(v*PER[unit]).toFixed(unit=='in'?5:4)+unit;
const px=v=>v*96*Z;
const step=()=>unit=='in'?1/16:.1/2.54;
const snap=v=>Math.round(v/step())*step();

/* ---------- report parts ---------- */
const secs=()=>{const r=kid(root,'ReportSections');return r?kids(r,'ReportSection'):[root]};
const pageOf=s=>kid(s,'Page')||s;
const bands=s=>[[kid(pageOf(s),'PageHeader'),'Page header'],[kid(s,'Body'),'Body'],[kid(pageOf(s),'PageFooter'),'Page footer']].filter(b=>b[0]);
const usable=s=>{const p=pageOf(s);return (inch(get(p,'PageWidth'))||8.5)-inch(get(p,'LeftMargin'))-inch(get(p,'RightMargin'))};
const parentItem=e=>{for(e=e.parentNode;e&&e.nodeType==1;e=e.parentNode)if(isItem(e)||/^(Body|PageHeader|PageFooter)$/.test(e.localName))return e;return null};
const inCell=e=>e.parentNode?.localName=='CellContents';
const tablixOf=e=>{for(;e&&e.nodeType==1;e=e.parentNode)if(e.localName=='Tablix')return e;return null};
const items=()=>[...ITEMS].flatMap(all).filter(isItem);
const names=()=>new Set([...root.querySelectorAll('[Name]')].map(nm));
const uniq=(b,u=names())=>{b=b.replace(/\d+$/,'');let i=1;while(u.has(b+i))i++;u.add(b+i);return b+i};
const runs=e=>[...e.getElementsByTagNameNS(NS,'TextRun')];
const datasets=()=>kids(kid(root,'DataSets'),'DataSet');
const params=()=>kids(kid(root,'ReportParameters'),'ReportParameter');
const fieldsOf=d=>kids(kid(d,'Fields'),'Field');
const dsFor=e=>{for(;e&&e.nodeType==1;e=e.parentNode){const n=get(e,'DataSetName');if(n&&isItem(e))return datasets().find(d=>nm(d)==n)}return null};

const getText=e=>{const ps=kids(kid(e,'Paragraphs'),'Paragraph');if(!ps.length)return get(e,'Value');
 const t=ps.map(p=>kids(kid(p,'TextRuns'),'TextRun'));if(t.some(r=>r.length>1))return null;const v=t.map(r=>get(r[0],'Value'));return v.length==1?v[0]:v.some(x=>x[0]=='=')?null:v.join('\n')};
const setText=(e,v)=>{const P=kid(e,'Paragraphs');if(!P){set(e,'Value',v);if(!v)need(e,'Value');return}
 const first=kids(P,'Paragraph')[0];const lines=v[0]=='='?[v]:v.split('\n');
 const made=lines.map(l=>{const p=first.cloneNode(true);kids(kid(p,'TextRuns'),'TextRun').slice(1).forEach(r=>r.remove());need(p,'TextRuns/TextRun/Value').textContent=l;return p});
 kids(P,'Paragraph').forEach(p=>p.remove());P.append(...made)};
const label=v=>{if(v[0]!='='||$('re-showEx').checked)return v;const b=v.slice(1).trim();
 let m=/^(?:(\w+)\()?(Fields|Parameters|Globals|User|ReportItems)!(\w+)(?:\.(Value|Label))?(\))?$/.exec(b);
 if(m&&!!m[1]==!!m[5]){const p={Parameters:'@',Globals:'&',User:'&'}[m[2]]||'';return '['+(m[1]?m[1]+'('+p+m[3]+')':p+m[3])+']'}return '«Expr»'};

const RUN=new Set(['FontFamily','FontSize','FontWeight','FontStyle','TextDecoration','Color','Format']);
const hosts=(e,p)=>{if(e.localName=='Textbox'&&kid(e,'Paragraphs')){if(RUN.has(p))return runs(e);if(p=='TextAlign')return [...e.getElementsByTagNameNS(NS,'Paragraph')]}return [e]};
const gs=(e,p)=>{const a=hosts(e,p)[0];return a?get(a,'Style/'+p):''};
const ss=(e,p,v)=>hosts(e,p).forEach(x=>set(x,'Style/'+p,v));

/* ---------- tablix ---------- */
const leaves=m=>{const k=kids(kid(m,'TablixMembers'),'TablixMember');return k.length?k.flatMap(leaves):m.localName=='TablixMember'?[m]:[]};
const rowsOf=t=>kids(at(t,'TablixBody/TablixRows'),'TablixRow');
const colsOf=t=>kids(at(t,'TablixBody/TablixColumns'),'TablixColumn');
const cellsOf=r=>kids(kid(r,'TablixCells'),'TablixCell');
const hLeaves=(t,a)=>leaves(kid(t,a=='col'?'TablixColumnHierarchy':'TablixRowHierarchy'));
const headers=H=>{const out=[];let n=0;const go=(m,off)=>{const hd=kid(m,'TablixHeader'),s=hd?inch(get(hd,'Size')):0,a=n,k=kids(kid(m,'TablixMembers'),'TablixMember');
  if(k.length)k.forEach(c=>go(c,off+s));else n++;if(hd)out.push({m,hd,off,s,a,b:n})};
 kids(kid(H,'TablixMembers'),'TablixMember').forEach(m=>go(m,0));return {list:out,size:Math.max(0,...out.map(o=>o.off+o.s))}};
const geo=t=>{const cw=colsOf(t).map(c=>inch(get(c,'Width'))),rh=rowsOf(t).map(r=>inch(get(r,'Height'))),R=headers(kid(t,'TablixRowHierarchy')),C=headers(kid(t,'TablixColumnHierarchy'));
 const cum=(a,s)=>{const o=[s];a.forEach(v=>o.push(o.at(-1)+v));return o};return {xs:cum(cw,R.size),ys:cum(rh,C.size),R,C}};
const resizeT=t=>{const g=geo(t);if(!inCell(t)){set(t,'Width',sz(g.xs.at(-1)));set(t,'Height',sz(g.ys.at(-1)))}grow(t)};
const grow=e=>{const b=parentItem(e);if(!b||isItem(b))return;const B=box(e);if(B.y+B.h>inch(get(b,'Height'))+1e-4)set(b,'Height',sz(B.y+B.h));
 const s=secs().find(s=>s.contains(b));if(B.x+B.w>inch(get(s,'Width'))+1e-4)set(s,'Width',sz(B.x+B.w))};
const box=e=>{const b={x:inch(get(e,'Left')),y:inch(get(e,'Top')),w:inch(get(e,'Width')),h:inch(get(e,'Height'))};if(e.localName=='Tablix'&&kid(e,'TablixBody')){const g=geo(e);b.w=g.xs.at(-1);b.h=g.ys.at(-1)}return b};
const where=e=>{const t=tablixOf(e.parentNode);if(!t)return null;const R=rowsOf(t);for(let r=0;r<R.length;r++){const c=cellsOf(R[r]).findIndex(x=>x.contains(e));if(c>=0)return {t,r,c}}return {t}};
const blank=(u,like)=>{const tb=like?.localName=='Textbox'&&!old()?like.cloneNode(true):frag(TB('x','',''));tb.setAttribute('Name',uniq('Textbox',u));setText(tb,'');
 for(const n of ['ActionInfo','ToolTip','Visibility','UserSort','ToggleImage','DocumentMapLabel','Bookmark','HideDuplicates'])kid(tb,n)?.remove();
 for(const c of [...tb.children])if(c.localName=='DefaultName')c.textContent=nm(tb);return tb};
const cellWith=it=>{const c=mk('TablixCell'),k=mk('CellContents');k.append(it);c.append(k);return c};
const inner=c=>[...(kid(c,'CellContents')?.children||[])].find(isItem);
const newMember=(leaf,after,mode)=>{ /* put a static member beside a leaf, in or out of its group */
 let m=leaf;if(mode=='in'&&kid(leaf,'Group')){const k=mk('TablixMembers'),s=mk('TablixMember');k.append(s);leaf.append(k);m=s}
 if(mode=='out'){while(m&&!kid(m,'Group'))m=m.parentNode.parentNode}
 const n=mk('TablixMember');after?m.after(n):m.before(n);
 /* keep header columns lined up */
 let off=0;for(const c of kids(m,'TablixHeader'))off+=inch(get(c,'Size'));if(off&&mode!='in'){const hd=mk('TablixHeader');hd.append(mk('Size',get(m,'TablixHeader/Size')));const cc=mk('CellContents');cc.append(blank());hd.append(cc);n.append(hd)}return m};
const insertRow=(t,i,after,mode)=>{const L=hLeaves(t,'row'),m=newMember(L[i],after,mode);let idx=after?i+1:i;
 if(mode=='out'){const ls=leaves(m);idx=after?L.indexOf(ls.at(-1))+1:L.indexOf(ls[0])}
 const src=rowsOf(t)[i],u=names(),r=mk('TablixRow');r.append(mk('Height',get(src,'Height')));const cs=mk('TablixCells');cellsOf(src).forEach(c=>cs.append(cellWith(blank(u,inner(c)))));r.append(cs);
 const R=rowsOf(t);idx>=R.length?R.at(-1).after(r):R[idx].before(r);resizeT(t);return idx};
const insertCol=(t,i,after,mode)=>{const L=hLeaves(t,'col'),m=newMember(L[i],after,mode);let idx=after?i+1:i;
 if(mode=='out'){const ls=leaves(m);idx=after?L.indexOf(ls.at(-1))+1:L.indexOf(ls[0])}
 const C=colsOf(t),c=mk('TablixColumn');c.append(mk('Width',get(C[i],'Width')));const u=names();
 rowsOf(t).forEach(r=>{const a=cellsOf(r);let n;if(a[idx]&&!kid(a[idx],'CellContents')){n=mk('TablixCell');let o=idx;while(o>0&&!kid(a[o],'CellContents'))o--;set(a[o],'CellContents/ColSpan',(+get(a[o],'CellContents/ColSpan')||1)+1)}else n=cellWith(blank(u,inner(a[i])));
  idx>=a.length?a.at(-1).after(n):a[idx].before(n)});
 idx>=C.length?C.at(-1).after(c):C[idx].before(c);resizeT(t);return idx};
const dropMember=m=>{while(m){const p=m.parentNode;m.remove();if(p.localName=='TablixMembers'&&!kids(p,'TablixMember').length&&p.parentNode.localName=='TablixMember'){m=p.parentNode}else break}};
const delRow=(t,i)=>{const R=rowsOf(t);if(R.length<2)return toast('Last row. Delete the whole table instead.');dropMember(hLeaves(t,'row')[i]);R[i].remove();resizeT(t);return true};
const delCol=(t,i)=>{const C=colsOf(t);if(C.length<2)return toast('Last column. Delete the whole table instead.');dropMember(hLeaves(t,'col')[i]);C[i].remove();
 rowsOf(t).forEach(r=>{const a=cellsOf(r),c=a[i],cc=kid(c,'CellContents');if(!cc){let o=i;while(o>0&&!kid(a[o],'CellContents'))o--;span(a[o],-1)}else if(+get(cc,'ColSpan')>1){a[i+1].replaceChildren(cc);span(a[i+1],-1)}c.remove()});resizeT(t);return true};
const span=(c,d)=>{const n=(+get(c,'CellContents/ColSpan')||1)+d;set(c,'CellContents/ColSpan',n>1?n:'')};
const groupRow=(t,i,expr,name,head)=>{ /* parent group around the top-level member that owns row i */
 const leaf=hLeaves(t,'row')[i];let m=leaf;while(m&&!kid(m,'Group'))m=m.parentNode?.parentNode?.localName=='TablixMember'?m.parentNode.parentNode:null;m=m||leaf;
 while(m.parentNode.parentNode.localName=='TablixMember'&&kid(m.parentNode.parentNode,'Group'))m=m.parentNode.parentNode;
 const first=hLeaves(t,'row').indexOf(leaves(m)[0]);
 const g=frag(`<TablixMember><Group Name="${X(name)}"><GroupExpressions><GroupExpression>${X(expr)}</GroupExpression></GroupExpressions></Group><SortExpressions><SortExpression><Value>${X(expr)}</Value></SortExpression></SortExpressions><TablixMembers/></TablixMember>`);
 m.before(g);const k=kid(g,'TablixMembers');
 if(head){const s=frag('<TablixMember><KeepWithGroup>After</KeepWithGroup></TablixMember>');k.append(s);const u=names(),src=rowsOf(t)[first],r=mk('TablixRow'),cs=mk('TablixCells');r.append(mk('Height',get(src,'Height')),cs);
  cellsOf(src).forEach((c,j)=>{const b=blank(u,inner(c));if(!j)setText(b,expr);ss(b,'FontWeight','Bold');cs.append(cellWith(b))});src.before(r)}
 k.append(m);resizeT(t)};
const groupsOf=t=>[['Row','TablixRowHierarchy'],['Column','TablixColumnHierarchy']].flatMap(([k,n])=>[...(kid(t,n)?.getElementsByTagNameNS(NS,'TablixMember')||[])].filter(m=>tablixOf(m)==t&&kid(m,'Group')).map(m=>({k,m,g:kid(m,'Group')})));

/* ---------- new items ---------- */
const TB=(n,v,st='',pos='',bx='',al='')=>`<Textbox Name="${X(n)}"><CanGrow>true</CanGrow><KeepTogether>true</KeepTogether><Paragraphs><Paragraph><TextRuns><TextRun><Value>${X(v)}</Value><Style>${st}</Style></TextRun></TextRuns><Style>${al?`<TextAlign>${al}</TextAlign>`:''}</Style></Paragraph></Paragraphs>${pos}<Style><Border><Style>None</Style></Border>${bx}<PaddingLeft>2pt</PaddingLeft><PaddingRight>2pt</PaddingRight><PaddingTop>2pt</PaddingTop><PaddingBottom>2pt</PaddingBottom></Style></Textbox>`;
const GRID='<Border><Color>#b3bdc6</Color><Style>Solid</Style></Border>';
const TABLE=(name,ds,fs,w,x,y,u)=>{const cw=w/fs.length,c=(v,st,bg)=>`<TablixCell><CellContents>${TB(uniq('Textbox',u),v,st,'',bg).replace('<Border><Style>None</Style></Border>',GRID)}</CellContents></TablixCell>`;
 const row=cells=>`<TablixRow><Height>${sz(.25)}</Height><TablixCells>${cells}</TablixCells></TablixRow>`;
 return `<Tablix Name="${X(name)}"><TablixBody><TablixColumns>${fs.map(()=>`<TablixColumn><Width>${sz(cw)}</Width></TablixColumn>`).join('')}</TablixColumns><TablixRows>${row(fs.map(f=>c(f.replace(/_/g,' '),'<FontWeight>Bold</FontWeight><Color>White</Color>','<BackgroundColor>#1f2a33</BackgroundColor>')).join(''))}${row(fs.map(f=>c(`=Fields!${f}.Value`,'','')).join(''))}</TablixRows></TablixBody><TablixColumnHierarchy><TablixMembers>${fs.map(()=>'<TablixMember/>').join('')}</TablixMembers></TablixColumnHierarchy><TablixRowHierarchy><TablixMembers><TablixMember><KeepWithGroup>After</KeepWithGroup><RepeatOnNewPage>true</RepeatOnNewPage></TablixMember><TablixMember><Group Name="${uniq('Details',u)}"/></TablixMember></TablixMembers></TablixRowHierarchy><DataSetName>${X(ds)}</DataSetName><Top>${sz(y)}</Top><Left>${sz(x)}</Left><Height>${sz(.5)}</Height><Width>${sz(w)}</Width><Style><Border><Style>None</Style></Border></Style></Tablix>`};
const BLANK=()=>`<?xml version="1.0" encoding="utf-8"?><Report xmlns="http://schemas.microsoft.com/sqlserver/reporting/2010/01/reportdefinition" xmlns:rd="${RD}"><ReportSections><ReportSection><Body><Height>10cm</Height><Style/></Body><Width>17cm</Width><Page><PageHeight>29.7cm</PageHeight><PageWidth>21cm</PageWidth><LeftMargin>2cm</LeftMargin><RightMargin>2cm</RightMargin><TopMargin>1.5cm</TopMargin><BottomMargin>1.5cm</BottomMargin><Style/></Page></ReportSection></ReportSections><rd:ReportUnitType>Cm</rd:ReportUnitType></Report>`;
const put=(con,node)=>{need(con,'ReportItems').append(node);const z=kids(con,'ReportItems')[0];return z&&node};
const sample=()=>{adopt(BLANK());unit='cm';const s=secs()[0],b=kid(s,'Body'),c=v=>v/2.54,pos=(x,y,w,H)=>`<Top>${y}cm</Top><Left>${x}cm</Left><Height>${H}cm</Height><Width>${w}cm</Width>`;
 const F=['Course','Learner_Name','Group_Code','Attendance_Pct'];
 root.prepend(frag('<DataSources><DataSource Name="CollegeData"><DataSourceReference>CollegeData</DataSourceReference></DataSource></DataSources>'),
 frag(`<DataSets><DataSet Name="Attendance"><Query><DataSourceName>CollegeData</DataSourceName><QueryParameters><QueryParameter Name="@Year"><Value>=Parameters!Year.Value</Value></QueryParameter></QueryParameters><CommandText>SELECT c.Course, l.Learner_Name, l.Group_Code, a.Attendance_Pct
FROM dbo.Sample_Attendance a
JOIN dbo.Sample_Learners l ON l.Learner_ID = a.Learner_ID
JOIN dbo.Sample_Courses c ON c.Course_ID = a.Course_ID
WHERE a.Academic_Year = @Year
ORDER BY c.Course, l.Learner_Name</CommandText></Query><Fields>${F.map((f,i)=>`<Field Name="${f}"><DataField>${f}</DataField><rd:TypeName>System.${i==3?'Decimal':'String'}</rd:TypeName></Field>`).join('')}</Fields></DataSet></DataSets>`),
 frag('<ReportParameters><ReportParameter Name="Year"><DataType>String</DataType><DefaultValue><Values><Value>26/27</Value></Values></DefaultValue><Prompt>Academic year</Prompt></ReportParameter></ReportParameters>'));
 put(b,frag(TB('Title','Learner attendance by course','<FontFamily>Arial</FontFamily><FontSize>20pt</FontSize><FontWeight>Bold</FontWeight>',pos(0,.2,17,1))));
 put(b,frag(TB('Subtitle','="Academic year " & Parameters!Year.Value','<FontSize>11pt</FontSize><Color>#48525b</Color>',pos(0,1.3,10,.7))));
 put(b,frag(`<Line Name="Line1">${pos(0,2.2,17,0)}<Style><Border><Color>#e8251a</Color><Style>Solid</Style><Width>2pt</Width></Border></Style></Line>`));
 const t=put(b,frag(TABLE('AttendanceTable','Attendance',F,c(17),0,c(2.7),names())));
 groupRow(t,1,'=Fields!Course.Value','CourseGroup',true);rowsOf(t).forEach((r,i)=>{set(r,'Height','0.65cm');const a=cellsOf(r).map(inner);if(i)ss(a[3],'Format','0.0%');ss(a[3],'TextAlign','Right');if(i==1)a.forEach(e=>set(e,'Style/BackgroundColor','#e3e8ec'));if(i==1){ss(a[3],'FontWeight','Bold');setText(a[3],'=Avg(Fields!Attendance_Pct.Value)')}if(i==2)setText(a[0],'')});resizeT(t);
 const f=frag(`<PageFooter><Height>1cm</Height><PrintOnFirstPage>true</PrintOnFirstPage><PrintOnLastPage>true</PrintOnLastPage><ReportItems>${TB('RunTime','=Globals!ExecutionTime','<FontSize>8pt</FontSize>',pos(0,.2,6,.6))}${TB('PageNo','="Page " & Globals!PageNumber & " of " & Globals!TotalPages','<FontSize>8pt</FontSize>',pos(11,.2,6,.6),'','Right')}</ReportItems><Style/></PageFooter>`);kid(s,'Page').prepend(f);
 return ser()};

/* ---------- selection + history ---------- */
let sel={k:'report'};const els=()=>sel.k=='items'?sel.els:[];
const pathOf=e=>{const p=[];while(e&&e!=root){p.unshift([...e.parentNode.children].indexOf(e));e=e.parentNode}return p};
const atPath=p=>p.reduce((e,i)=>e?.children[i],root);
const packSel=()=>({k:sel.k,i:sel.i,p:(sel.els||[sel.t||sel.el].filter(Boolean)).map(pathOf)});
const unpack=s=>{const a=s.p.map(atPath).filter(Boolean);if(s.k=='items'){const g=a.filter(isItem);return g.length?{k:'items',els:g}:{k:'report'}}
 if(s.k=='col'||s.k=='row')return a[0]?.localName=='Tablix'&&s.i<(s.k=='col'?colsOf:rowsOf)(a[0]).length?{k:s.k,t:a[0],i:s.i}:{k:'report'};return s.k=='band'&&a[0]?{k:'band',el:a[0]}:{k:'report'}};
const alive=()=>{const s=sel;if(s.k=='items'){s.els=s.els.filter(e=>root.contains(e));if(!s.els.length)sel={k:'report'}}else if((s.t||s.el)&&!root.contains(s.t||s.el))sel={k:'report'}};
let dT;const commit=(re=true)=>{const s=ser();if(s!=last){undo.push({s:last,sel:lastSel});if(undo.length>60)undo.shift();redo=[];last=s;clearTimeout(dT);dT=setTimeout(draft,600)}alive();if(re)render();lastSel=packSel()};
let lastSel={k:'report',p:[]};
const hist=(a,b)=>{if(!a.length)return;const x=a.pop();b.push({s:last,sel:packSel()});last=x.s;adopt(last);sel=unpack(x.sel);lastSel=packSel();render();clearTimeout(dT);dT=setTimeout(draft,600)};
const draft=()=>{try{localStorage.setItem('rdl-draft',JSON.stringify({n:$('re-fname').value,x:last,s:last!=saved}))}catch{}};
const pick=s=>{sel=s;lastSel=packSel();render()};
const pickE=(e,add)=>{if(add&&sel.k=='items'){const a=sel.els.includes(e)?sel.els.filter(x=>x!=e):[...sel.els,e];pick(a.length?{k:'items',els:a}:{k:'report'})}else pick({k:'items',els:[e]})};

/* ---------- layout view ---------- */
let D=new Map(),con=new Map();
const css=(d,e)=>{const S=n=>{const v=get(e,'Style/'+n);return v[0]=='='?'':v},st=d.style;if(old())return;
 st.backgroundColor=S('BackgroundColor');
 const dS=S('Border/Style'),dC=S('Border/Color'),dW=S('Border/Width');
 for(const s of ['Top','Bottom','Left','Right']){const b=S(s+'Border/Style')||dS;if(b&&b!='None'&&b!='Default'){st['border'+s]='1px solid #000';st['border'+s+'Style']=/Dash/.test(b)?'dashed':b.toLowerCase();st['border'+s+'Color']=S(s+'Border/Color')||dC||'#000';st['border'+s+'Width']=Math.max(1,px(inch(S(s+'Border/Width')||dW||'1pt')))+'px'}
  st['padding'+s]=px(inch(S('Padding'+s)))+'px'}};
const drawItem=(e,host,cell)=>{const b=box(e),d=h('div',{className:'it'+(sel.k=='items'&&sel.els.includes(e)?' sel':'')});D.set(e,d);d.el=e;
 Object.assign(d.style,{left:px(b.x)+'px',top:px(b.y)+'px',width:px(b.w)+'px',height:px(b.h)+'px'});const T=e.localName;
 if(T=='Textbox'){const i=h('div',{className:'tb gl'});css(i,e);i.style.justifyContent={Middle:'center',Bottom:'flex-end'}[get(e,'Style/VerticalAlign')]||'flex-start';
  const def=root.getElementsByTagName('df:DefaultFontFamily')[0]?.textContent||'Arial';
  const span=(v,s)=>{const G=n=>{const x=get(s,'Style/'+n);return x[0]=='='?'':x};const z=h('span',{},label(v)||'​');Object.assign(z.style,{fontFamily:`"${(G('FontFamily')||def).replace(/"/g,'')}",Arial,sans-serif`,fontSize:px(inch(G('FontSize')||'10pt'))+'px',fontWeight:{Bold:700,SemiBold:600,Medium:500,Light:300,ExtraBold:800,Heavy:900,Thin:100,ExtraLight:200}[G('FontWeight')]||400,fontStyle:G('FontStyle')=='Italic'?'italic':'',textDecoration:{Underline:'underline',LineThrough:'line-through'}[G('TextDecoration')]||'',color:G('Color')});return z};
  const ps=kids(kid(e,'Paragraphs'),'Paragraph');const tx=[];
  if(ps.length)ps.forEach(p=>{const q=h('div',{},kids(kid(p,'TextRuns'),'TextRun').map(r=>{tx.push(get(r,'Value'));return span(get(r,'Value'),r)}));q.style.textAlign=get(p,'Style/TextAlign').replace(/General|Default|^=.*/,'');i.append(q)});else i.append(h('div',{},span(get(e,'Value'),e)));
  d.title=nm(e)+(tx.some(x=>x[0]=='=')?'\n'+tx.join('\n'):'');d.append(i)}
 else if(T=='Rectangle'){const i=h('div',{className:'gl',style:{position:'absolute',inset:0}});css(i,e);i.style.padding=0;const c=h('div',{style:{position:'absolute',inset:0}});con.set(c,e);c.con=e;d.append(i,c);kids(kid(e,'ReportItems')).filter(isItem).forEach(x=>drawItem(x,c))}
 else if(T=='Line'){const w=Math.max(1,px(inch(get(e,'Style/Border/Width')||'1pt'))),W=Math.abs(px(b.w)),H=Math.abs(px(b.h)),col=get(e,'Style/Border/Color');d.style.left=px(Math.min(b.x,b.x+b.w))+'px';d.style.top=px(Math.min(b.y,b.y+b.h))+'px';d.style.width=Math.max(W,1)+'px';d.style.height=Math.max(H,1)+'px';
  const s=document.createElementNS('http://www.w3.org/2000/svg','svg');s.style.cssText='position:absolute;overflow:visible;inset:0';s.setAttribute('width',W||1);s.setAttribute('height',H||1);const flip=b.w*b.h<0;
  for(const [c,o] of [['transparent',12],[col&&col[0]!='='?col:'#000',w]]){const l=document.createElementNS(s.namespaceURI,'line');for(const [k,v] of Object.entries({x1:0,y1:flip?H:0,x2:W,y2:flip?0:H}))l.setAttribute(k,v);l.style.stroke=c;l.style.strokeWidth=o;l.style.pointerEvents='stroke';s.append(l)}d.append(s);d.title=nm(e)}
 else if(T=='Image'){const v=get(e,'Value'),im=get(e,'Source')=='Embedded'&&kids(kid(root,'EmbeddedImages'),'EmbeddedImage').find(x=>nm(x)==v),mt=im&&get(im,'MIMEType');
  if(im&&/^image\/[\w.+-]+$/.test(mt)){const i=h('img',{alt:nm(e),draggable:false,src:`data:${mt};base64,`+get(im,'ImageData').replace(/\s/g,''),style:{width:'100%',height:'100%',display:'block',objectFit:{Fit:'fill',Clip:'none',AutoSize:'none'}[get(e,'Sizing')||'AutoSize']||'contain',objectPosition:'0 0'}});d.append(i)}else d.append(h('div',{className:'ph'},`Image: ${get(e,'Source')||'?'} ${label(v)}`))}
 else if(T=='Tablix'&&kid(e,'TablixBody'))drawTablix(e,d);
 else{d.append(h('div',{className:'ph'},`${T}: ${nm(e)}`+(T=='Subreport'?` (${get(e,'ReportName')})`:'')));d.title='Moves, resizes and keeps its settings. Edit the inside in XML.'}
 host.append(d)};
const drawTablix=(t,d)=>{const g=geo(t),c=(x,y,w,H,it,k)=>{const q=h('div',{className:'cell'+(it?'':' gl'),style:{left:px(x)+'px',top:px(y)+'px',width:px(w)+'px',height:px(H)+'px'}});if(it)drawItem(it,q,k||{});d.append(q)};
 rowsOf(t).forEach((r,i)=>cellsOf(r).forEach((x,j)=>{if(!kid(x,'CellContents')||g.xs[j]==null)return;const n=+get(x,'CellContents/ColSpan')||1;c(g.xs[j],g.ys[i],(g.xs[Math.min(j+n,g.xs.length-1)]-g.xs[j]),g.ys[i+1]-g.ys[i],inner(x),{i,j})}));
 g.R.list.forEach(o=>c(o.off,g.ys[o.a],o.s,g.ys[o.b]-g.ys[o.a],inner(o.hd)));g.C.list.forEach(o=>c(g.xs[o.a],o.off,g.xs[o.b]-g.xs[o.a],o.s,inner(o.hd)));
 const lv=l=>[...new Set(l.flatMap(o=>[o.off,o.off+o.s]).map(v=>+v.toFixed(4)))].sort((a,b)=>a-b),cx=lv(g.R.list),cy=lv(g.C.list);
 kids(at(t,'TablixCorner/TablixCornerRows'),'TablixCornerRow').forEach((r,i)=>kids(r,'TablixCornerCell').forEach((x,j)=>{const it=inner(x);if(it&&cx[j+1]!=null&&cy[i+1]!=null){const cs=+get(x,'CellContents/ColSpan')||1,rs=+get(x,'CellContents/RowSpan')||1;c(cx[j],cy[i],cx[Math.min(j+cs,cx.length-1)]-cx[j],cy[Math.min(i+rs,cy.length-1)]-cy[i],it)}}));
 const a=sel.t==t||els().some(e=>e==t||tablixOf(e)==t);if(!a)return;
 const W=18,hl=hLeaves(t,'row'),inG=m=>{for(;m?.localName=='TablixMember';m=m.parentNode.parentNode)if(kid(m,'Group'))return kid(m,'Group')};
 const cn=h('div',{className:'cn',title:'Move or select table '+nm(t),style:{left:-W+'px',top:-W+'px',width:W+'px',height:W+'px'}},'✥');cn.mv=t;d.append(cn);
 g.xs.slice(1).forEach((x,i)=>{const s=h('span',{className:'cs'});s.cs={t,i};const q=h('div',{className:'cb'+(sel.k=='col'&&sel.t==t&&sel.i==i?' on':''),title:'Column '+(i+1),style:{left:px(g.xs[i])+'px',top:-W+'px',width:px(x-g.xs[i])+'px',height:W+'px'}},s);q.pk={k:'col',t,i};d.append(q)});
 g.ys.slice(1).forEach((y,i)=>{const s=h('span',{className:'rs'}),G=hl[i]&&inG(hl[i]),det=hl[i]&&kid(hl[i],'Group');s.rs={t,i};const q=h('div',{className:'rb'+(sel.k=='row'&&sel.t==t&&sel.i==i?' on':''),title:'Row '+(i+1)+(G?' in group '+nm(G):''),style:{left:-W+'px',top:px(g.ys[i])+'px',width:W+'px',height:px(y-g.ys[i])+'px'}},det?'≡':G?'[':'',s);q.pk={k:'row',t,i};d.append(q)})};
const DIRS=[['nw',0,0],['n',.5,0],['ne',1,0],['e',1,.5],['se',1,1],['s',.5,1],['sw',0,1],['w',0,.5]];
const drawStage=()=>{D=new Map();con=new Map();const P=$('re-paper'),st=$('re-stage'),[sx,sy]=[st.scrollLeft,st.scrollTop];
 if($('re-zoom').value=='0'){Z=1;Z=Math.max(.3,(st.clientWidth-112)/px(Math.max(...secs().map(s=>inch(get(s,'Width'))||1))))}else Z=+$('re-zoom').value;
 P.replaceChildren();
 const mw=Math.max(...secs().map(s=>inch(get(s,'Width')))),n=unit=='in'?1:1/2.54,R=document.createElementNS('http://www.w3.org/2000/svg','svg');R.id='re-ruler';R.setAttribute('width',px(mw)+1);R.setAttribute('height',16);
 for(let i=0;i*n<=mw+1e-6;i++){const l=document.createElementNS(R.namespaceURI,'path');l.setAttribute('d',`M${px(i*n)+.5} 16v${i%5&&unit!='in'?-4:-7}`);l.setAttribute('stroke','currentColor');R.append(l);if(unit=='in'||i%5==0&&i){const t=document.createElementNS(R.namespaceURI,'text');t.textContent=i;t.setAttribute('x',px(i*n)+4);t.setAttribute('y',11);t.setAttribute('fill','currentColor');t.style.fontSize='13px';R.append(t)}}
 P.append(R);
 secs().forEach(s=>{const W=inch(get(s,'Width')),S=h('div',{className:'sec',style:{width:px(W)+'px'}});
  bands(s).forEach(([b,l])=>{const d=h('div',{className:'band'+(sel.k=='band'&&sel.el==b?' sel':''),style:{height:px(inch(get(b,'Height')))+'px'}}),bg=get(b,'Style/BackgroundColor');if(bg&&bg[0]!='=')d.style.backgroundColor=bg;con.set(d,b);d.con=b;d.el=b;D.set(b,d);
   kids(kid(b,'ReportItems')).filter(isItem).forEach(x=>drawItem(x,d));const z=h('div',{className:'bh',title:'Drag to change height'});z.bh=b;const w=h('div',{className:'bw',title:'Drag to change report width'});w.bw=s;d.append(w);
   S.append(h('button',{className:'bl',onclick:()=>pick({k:'band',el:b})},l),d,z)});
  const u=usable(s);if(u<W+3)S.append(h('div',{className:'edge',style:{left:px(u)+'px'}},h('b',{},'Page edge')));P.append(S)});
 for(const e of els()){const d=D.get(e);if(!d)continue;if(!inCell(e)&&els().length==1&&e.localName!='Tablix')for(const [n,x,y] of DIRS){const q=h('div',{className:'hd',style:{left:`calc(${x*100}% - 5px)`,top:`calc(${y*100}% - 5px)`,cursor:n+'-resize'}});q.rz={e,n};d.append(q)}}
 st.scrollLeft=sx;st.scrollTop=sy};

/* ---------- pointer ---------- */
let arm=null;const stage=$('re-stage');
const up=(t,p)=>{for(;t&&t!=stage;t=t.parentNode)if(t[p]!==undefined)return t;return null};
const drag=(ev,move,end)=>{const x0=ev.clientX,y0=ev.clientY;let on=false;const m=e=>{if(!on&&Math.hypot(e.clientX-x0,e.clientY-y0)<4)return;on=true;move((e.clientX-x0)/96/Z,(e.clientY-y0)/96/Z,e)},u=e=>{stop();if(on)end((e.clientX-x0)/96/Z,(e.clientY-y0)/96/Z,e)},stop=()=>{removeEventListener('pointermove',m);removeEventListener('pointerup',u);removeEventListener('pointercancel',c)},c=()=>{stop();render()};
 addEventListener('pointermove',m);addEventListener('pointerup',u);addEventListener('pointercancel',c)};
const S=(v,e)=>e.altKey?v:snap(v);
const conAt=(x,y,skip=[])=>{for(const d of document.elementsFromPoint(x,y)){if(skip.some(s=>D.get(s)?.contains(d)))continue;let t=d;while(t&&t!=stage&&!t.con)t=t.parentNode;if(t?.con&&!skip.some(s=>D.get(s)?.contains(t))&&!up(d,'el')?.closest?.('.cell'))return t}return null};
stage.addEventListener('pointerdown',ev=>{if(ev.button||ev.target.id=='re-edit')return;closeMenu();const t=ev.target;
 if(arm){const c=conAt(ev.clientX,ev.clientY);if(!c)return toast('Click on the white page.');ev.preventDefault();const r=c.getBoundingClientRect(),x=S((ev.clientX-r.left)/96/Z,ev),y=S((ev.clientY-r.top)/96/Z,ev),g=h('div',{className:'guide',style:{opacity:.3,left:px(x)+'px',top:px(y)+'px'}});c.append(g);const a=arm;setArm(null);let W=0,H=0;
  const done=()=>{g.remove();addItem(a,c.con,x,y,W,H)};const m=e=>{W=Math.max(0,S((e.clientX-ev.clientX)/96/Z,e));H=Math.max(0,S((e.clientY-ev.clientY)/96/Z,e));g.style.width=px(W)+'px';g.style.height=px(H)+'px'},u=()=>{removeEventListener('pointermove',m);done()};addEventListener('pointermove',m);addEventListener('pointerup',u,{once:true});return}
 if(t.tagName=='BUTTON')return;stage.focus({preventScroll:true});
 if(t.cs||t.rs){const c=!!t.cs,{t:tb,i}=t.cs||t.rs,el=(c?colsOf:rowsOf)(tb)[i],p=c?'Width':'Height',w=inch(get(el,p)),d=D.get(tb),g=geo(tb),a=c?g.xs[i]:g.ys[i],q=h('div',{className:'guide',style:c?{top:0,height:'100%',width:'2px'}:{left:0,width:'100%',height:'2px'}});d.append(q);
  const nv=(dx,dy,e)=>Math.max(.02,S(w+(c?dx:dy),e));q.style[c?'left':'top']=px(a+w)+'px';drag(ev,(x,y,e)=>{const v=nv(x,y,e);q.style[c?'left':'top']=px(a+v)+'px';info(sz(v))},(x,y,e)=>{set(el,p,sz(nv(x,y,e)));resizeT(tb);commit()});addEventListener('pointerup',()=>q.remove(),{once:true});return}
 if(t.bh){const b=t.bh,H=inch(get(b,'Height')),d=D.get(b);drag(ev,(x,y,e)=>{const v=Math.max(0,S(H+y,e));d.style.height=px(v)+'px';info(sz(v))},(x,y,e)=>{set(b,'Height',sz(Math.max(0,S(H+y,e))));commit()});return}
 if(t.bw){const s=t.bw,W=inch(get(s,'Width')),n=t.closest('.sec');drag(ev,(x,y,e)=>{const v=Math.max(.2,S(W+x,e));n.style.width=px(v)+'px';info(sz(v))},(x,y,e)=>{set(s,'Width',sz(Math.max(.2,S(W+x,e))));commit()});return}
 if(t.rz){const {e:el,n}=t.rz,b=box(el),d=D.get(el),calc=(x,y,e)=>{let {x:l,y:o,w,h:H}=b;const line=el.localName=='Line',mn=line?-99:.02;if(n.includes('e'))w=Math.max(mn,S(l+w+x,e)-l);if(n.includes('s'))H=Math.max(mn,S(o+H+y,e)-o);if(n.includes('w')){const v=Math.max(0,Math.min(S(l+x,e),l+w-mn));w+=l-v;l=v}if(n.includes('n')){const v=Math.max(0,Math.min(S(o+y,e),o+H-mn));H+=o-v;o=v}return {x:l,y:o,w,h:H}};
  drag(ev,(x,y,e)=>{const r=calc(x,y,e);Object.assign(d.style,{left:px(r.x)+'px',top:px(r.y)+'px',width:px(Math.abs(r.w))+'px',height:px(Math.abs(r.h))+'px'});info(`${sz(r.w)} × ${sz(r.h)}`)},(x,y,e)=>{const r=calc(x,y,e);for(const [k,v] of [['Left',r.x],['Top',r.y],['Width',r.w],['Height',r.h]])set(el,k,sz(v));grow(el);commit()});return}
 const pk=up(t,'pk');if(pk){pick(pk.pk);return}
 const mv=up(t,'mv'),ie=up(t,'el');let e=mv?mv.mv:ie?.el;
 if(!e){pick({k:'report'});return}
 if(!isItem(e)){pick({k:'band',el:e});return}
 const add=ev.shiftKey||ev.ctrlKey||ev.metaKey;if(add){pickE(e,true);return}
 if(!(els().includes(e)))pickE(e);
 const mov=els().filter(x=>!inCell(x));if(!mov.length||inCell(e))return;
 const bs=mov.map(box),sib=kids(mov[0].parentNode).filter(x=>isItem(x)&&!mov.includes(x)).map(box),lead=bs[mov.indexOf(e)]||bs[0],gx=h('div',{className:'guide'}),gy=h('div',{className:'guide'});
 const mx=Math.min(...bs.map(b=>b.x)),my=Math.min(...bs.map(b=>b.y));
 const calc=(x,y,E)=>{let nx=S(lead.x+x,E)-lead.x,ny=S(lead.y+y,E)-lead.y,vx=null,vy=null;if(!E.altKey){const tol=5/96/Z;let bx=tol,by=tol;for(const s of sib){for(const a of [s.x,s.x+s.w])for(const o of [lead.x,lead.x+lead.w]){const k=Math.abs(o+x-a);if(k<bx){bx=k;nx=a-o;vx=a}}for(const a of [s.y,s.y+s.h])for(const o of [lead.y,lead.y+lead.h]){const k=Math.abs(o+y-a);if(k<by){by=k;ny=a-o;vy=a}}}}return {nx,ny,vx,vy}};
 let hot;const home=mov[0].parentNode.parentNode;
 drag(ev,(x,y,E)=>{const r=calc(x,y,E);const host=D.get(mov[0]).parentNode;mov.forEach((m,i)=>{const d=D.get(m);d.style.left=px(Math.min(bs[i].x,bs[i].x+bs[i].w)+r.nx)+'px';d.style.top=px(Math.min(bs[i].y,bs[i].y+bs[i].h)+r.ny)+'px'});
   hot?.classList.remove('over');hot=conAt(E.clientX,E.clientY,mov);if(hot&&hot.con!=home)hot.classList.add('over');gx.remove();gy.remove();
   if(r.vx!=null){Object.assign(gx.style,{left:px(r.vx)+'px',top:0,bottom:0,width:'1px'});host.append(gx)}if(r.vy!=null){Object.assign(gy.style,{top:px(r.vy)+'px',left:0,right:0,height:'1px'});host.append(gy)}info(`${sz(lead.x+r.nx)}, ${sz(lead.y+r.ny)}`)},
  (x,y,E)=>{const r=calc(x,y,E),c=conAt(E.clientX,E.clientY,mov);let ox=0,oy=0,to=null;
   if(c&&c.con!=home){if(/^Page/.test(bandOf(c.con).localName)&&mov.some(m=>m.localName=='Tablix'||m.getElementsByTagNameNS(NS,'Tablix').length||/Chart|Gauge|Map|Subreport/.test(m.localName))){toast('SSRS does not allow tables, charts or subreports in a page header or footer.');render();return}
    const A=D.get(mov[0]).parentNode.getBoundingClientRect(),B=c.getBoundingClientRect();ox=(A.left-B.left)/96/Z;oy=(A.top-B.top)/96/Z;to=c.con}
   const cx=to?0:-mx,cy=to?0:-my,nx=to?r.nx:Math.max(cx,r.nx),ny=to?r.ny:Math.max(cy,r.ny),oldP=mov[0].parentNode;
   mov.forEach((m,i)=>{set(m,'Left',sz(Math.max(0,bs[i].x+nx+ox)));set(m,'Top',sz(Math.max(0,bs[i].y+ny+oy)));if(to)put(to,m);grow(m)});if(to&&!oldP.children.length)oldP.remove();commit()})});
const bandOf=e=>{while(!/^(Body|PageHeader|PageFooter)$/.test(e.localName))e=e.parentNode;return e};
stage.addEventListener('dblclick',e=>{const d=up(e.target,'el');if(d?.el.localName=='Textbox')inline(d.el)});
stage.addEventListener('contextmenu',ev=>{const pk=up(ev.target,'pk'),d=up(ev.target,'el');if(!pk&&!d)return;ev.preventDefault();if(pk)pick(pk.pk);else if(isItem(d.el)){if(!els().includes(d.el))pickE(d.el)}else pick({k:'band',el:d.el});openMenu(ev.clientX,ev.clientY)});
stage.addEventListener('wheel',e=>{if(!e.ctrlKey)return;e.preventDefault();const z=$('re-zoom'),o=[...z.options].map(x=>x.value),i=Math.max(1,z.selectedIndex||3);z.value=o[Math.min(o.length-1,Math.max(1,i-Math.sign(e.deltaY)))];render()},{passive:false});
stage.addEventListener('dragover',e=>{if(fieldDrag)e.preventDefault()});
let fieldDrag=null;stage.addEventListener('drop',e=>{if(!fieldDrag)return;e.preventDefault();e.stopPropagation();const v=fieldDrag;fieldDrag=null;const d=up(e.target,'el');if(d?.el.localName=='Textbox'){setText(d.el,v);pickE(d.el);commit();return}const c=conAt(e.clientX,e.clientY);if(!c)return;const r=c.getBoundingClientRect();addItem('Textbox',c.con,snap((e.clientX-r.left)/96/Z),snap((e.clientY-r.top)/96/Z),0,0,v)});
const openMenu=(x,y)=>{const m=$('re-menu');m.replaceChildren(...actions().map(([l,f])=>h('button',{onclick:()=>{closeMenu();f()}},l)));if(!m.children.length)return;m.hidden=false;m.style.left=Math.min(x,innerWidth-m.offsetWidth-6)+'px';m.style.top=Math.min(y,innerHeight-m.offsetHeight-6)+'px'};
const closeMenu=()=>$('re-menu').hidden=true;on(window,'pointerdown',e=>{if(!$('re-menu').contains(e.target))closeMenu()},true);
const inline=e=>{const v=getText(e);if(v==null){tab('Props');toast('This textbox has many text parts. Edit each one in Properties.');return}if(sel.els?.[0]!=e||sel.els.length>1)pickE(e);
 const d=D.get(e).getBoundingClientRect(),p=$('re-paper').getBoundingClientRect(),t=h('textarea',{id:'re-edit',value:v,spellcheck:false,style:{left:d.left-p.left+'px',top:d.top-p.top+'px',width:Math.max(d.width,160)+'px',height:Math.max(d.height,32)+'px'}});let done=false;
 const end=ok=>{if(done)return;done=true;const nv=t.value;t.remove();if(ok&&nv!=v){setText(e,nv);commit()}};t.onblur=()=>end(true);t.onkeydown=x=>{x.stopPropagation();if(x.key=='Escape')end(false);if(x.key=='Enter'&&!x.shiftKey||x.key=='Tab'){x.preventDefault();end(true);stage.focus();if(x.key=='Tab')step1(e,0,x.shiftKey?-1:1)}};$('re-paper').append(t);t.focus();t.select()};
const step1=(e,dr,dc)=>{const w=where(e);if(w?.r==null)return false;let r=w.r+dr,c=w.c+dc;const R=rowsOf(w.t);for(;;){if(dc&&!dr){if(c<0){r--;c=99}else if(c>=colsOf(w.t).length){r++;c=0}}if(!R[r])return true;const a=cellsOf(R[r]);c=Math.min(c,a.length-1);const i=inner(a[c]);if(i){pickE(i);return true}if(dc)c+=dc;else{while(c>0&&!inner(a[c]))c--}if(c<0)return true}};

/* ---------- actions ---------- */
const setArm=a=>{arm=a;host.querySelectorAll('[data-add]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.add==a));stage.style.cursor=a?'crosshair':'';if(a)toast('Click the page to place it, or drag to set the size.')};
const posX=(x,y,w,H)=>`<Top>${sz(y)}</Top><Left>${sz(x)}</Left><Height>${sz(H)}</Height><Width>${sz(w)}</Width>`;
const finish=(c,n)=>{put(c,n);grow(n);sel={k:'items',els:[n]};commit()};
const addItem=(k,c,x,y,w,H,v='')=>{if(old())return toast('Old 2005 report format. Adding items needs 2008 or later. Open and save it in Report Builder first.',6000);const u=names();
 if(k=='Textbox')finish(c,frag(TB(uniq('Textbox',u),v,'',posX(x,y,w||4/2.54,H||.6/2.54))));
 if(k=='Rectangle')finish(c,frag(`<Rectangle Name="${uniq('Rectangle',u)}"><KeepTogether>true</KeepTogether>${posX(x,y,w||6/2.54,H||3/2.54)}<Style><Border><Style>Solid</Style></Border></Style></Rectangle>`));
 if(k=='Line')finish(c,frag(`<Line Name="${uniq('Line',u)}">${posX(x,y,w>H?w:w||H?w<.1?0:w:5/2.54,H<.1?0:H)}<Style><Border><Style>Solid</Style></Border></Style></Line>`));
 if(k=='Table'||k=='Image'){if(k=='Table'&&/^Page/.test(bandOf(c).localName))return toast('SSRS does not allow tables in a page header or footer.');(k=='Table'?tableDlg:imageDlg)(c,x,y,w,H)}};
let clip=[];
const copy=()=>{clip=els().map(e=>({s:new XMLSerializer().serializeToString(e),cell:inCell(e)}));if(clip.length)toast(clip.length+(clip.length>1?' items':' item')+' copied')};
const fresh=n=>{const u=names(),map={};for(const x of [n,...n.querySelectorAll('[Name]')])if(nm(x)&&(isItem(x)||x.localName=='Group')){const o=nm(x);if(u.has(o)){const q=uniq(o,u);map[o]=q;x.setAttribute('Name',q)}else u.add(o)}return n};
const paste=()=>{if(!clip.length)return;const ns=clip.map(c=>{const d=new DOMParser().parseFromString(c.s,'text/xml').documentElement;return d.namespaceURI==NS?fresh(doc.importNode(d,true)):null}).filter(Boolean);if(!ns.length)return toast('Copied item is from another RDL version.');
 const e=els()[0];if(e&&inCell(e)&&ns.length==1){const n=ns[0];['Top','Left','Width','Height'].forEach(p=>kid(n,p)?.remove());e.replaceWith(n);sel={k:'items',els:[n]};return commit()}
 const c=e?.localName=='Rectangle'?e:e?e.parentNode.parentNode:sel.k=='band'?sel.el:kid(secs()[0],'Body');const out=ns.map((n,i)=>{set(n,'Left',sz(inch(get(n,'Left'))+.1));set(n,'Top',sz(inch(get(n,'Top'))+.1));if(clip[i].cell){set(n,'Width',sz(4/2.54));set(n,'Height',sz(.6/2.54))}put(c,n);grow(n);return n});sel={k:'items',els:out};commit()};
const del=()=>{if(sel.k=='row'||sel.k=='col'){if((sel.k=='row'?delRow:delCol)(sel.t,sel.i)){sel={k:'items',els:[sel.t]};commit()}return}const next=[];
 for(const e of els()){if(inCell(e)){if(e.localName=='Textbox'){setText(e,'');next.push(e)}else{const b=blank();e.replaceWith(b);next.push(b)}}else{const p=e.parentNode;e.remove();if(!p.children.length)p.remove()}}if(els().length){sel=next.length?{k:'items',els:next}:{k:'report'};commit()}};
const order=f=>{for(const e of els())f?e.parentNode.append(e):e.parentNode.prepend(e);commit()};
const align=k=>{const a=els().filter(e=>!inCell(e)),b=box(a[0]);a.slice(1).forEach(e=>{const q=box(e);if(k=='Left')set(e,'Left',sz(b.x));if(k=='Right')set(e,'Left',sz(Math.max(0,b.x+b.w-q.w)));if(k=='Top')set(e,'Top',sz(b.y));if(k=='Bottom')set(e,'Top',sz(Math.max(0,b.y+b.h-q.h)));if(e.localName!='Tablix'){if(k=='W')set(e,'Width',sz(b.w));if(k=='H')set(e,'Height',sz(b.h))}});commit()};
const axisActs=(t,k,i)=>{const L=hLeaves(t,k)[i],ins=k=='row'?insertRow:insertCol,A=k=='row'?'above':'left',B=k=='row'?'below':'right',n=k=='row'?'row':'column';let g=L;while(g?.localName=='TablixMember'&&!kid(g,'Group'))g=g.parentNode.parentNode;g=g?.localName=='TablixMember'?g:null;
 const go=(af,m)=>()=>{const x=ins(t,i,af,m);sel={k,t,i:x};commit()};const o=g?[[`Insert ${n} ${A} (in group)`,go(false,'in')],[`Insert ${n} ${B} (in group)`,go(true,'in')],[`Insert ${n} ${A} (outside group)`,go(false,'out')],[`Insert ${n} ${B} (outside group)`,go(true,'out')]]:[[`Insert ${n} ${A}`,go(false)],[`Insert ${n} ${B}`,go(true)]];
 o.push([`Delete ${n}`,()=>{sel={k,t,i};del()}]);if(k=='row')o.push(['Group rows by…',()=>groupDlg(t,i)]);return o};
const actions=()=>{if(sel.k=='row'||sel.k=='col')return axisActs(sel.t,sel.k,sel.i);const e=els();if(!e.length)return clip.length?[['Paste',paste]]:[];const o=[],w=e.length==1&&where(e[0]);
 if(e.length==1&&e[0].localName=='Textbox')o.push(['Edit expression…',()=>exprDlg(getText(e[0])??get(runs(e[0])[0],'Value'),v=>{if(getText(e[0])==null)need(runs(e[0])[0],'Value').textContent=v;else setText(e[0],v);commit()},e[0])]);
 if(w&&inCell(e[0])){if(w.r!=null){const c=cellsOf(rowsOf(w.t)[w.r]),sp=+get(c[w.c],'CellContents/ColSpan')||1;o.push(['Select row',()=>pick({k:'row',t:w.t,i:w.r})],['Select column',()=>pick({k:'col',t:w.t,i:w.c})]);
   const nx=c[w.c+sp];if(nx&&kid(nx,'CellContents'))o.push(['Merge with right',()=>{const s2=+get(nx,'CellContents/ColSpan')||1;kid(nx,'CellContents').remove();set(c[w.c],'CellContents/ColSpan',sp+s2);commit()}]);
   if(sp>1)o.push(['Split cell',()=>{set(c[w.c],'CellContents/ColSpan','');for(let i=1;i<sp;i++){const k=mk('CellContents');k.append(blank(undefined,e[0]));c[w.c+i].append(k)}commit()}])}
  o.push(['Select table',()=>pickE(w.t)]);o.push(['Copy',copy]);if(clip.length)o.push(['Paste here',paste]);o.push(['Clear',del]);return o}
 o.push(['Copy',copy]);if(clip.length)o.push(['Paste',paste]);o.push(['Duplicate',()=>{const k=clip;clip=e.map(x=>({s:new XMLSerializer().serializeToString(x)}));paste();clip=k}],['To front',()=>order(1)],['To back',()=>order(0)],['Delete',del]);
 if(e.length>1)for(const [l,k] of [['Align left','Left'],['Align right','Right'],['Align top','Top'],['Align bottom','Bottom'],['Same width','W'],['Same height','H']])o.push([l,()=>align(k)]);return o};

/* ---------- properties ---------- */
const hex=v=>{const c=document.createElement('canvas').getContext('2d');c.fillStyle='#000';c.fillStyle=v;return /^#[0-9a-f]{6}$/.test(c.fillStyle)?c.fillStyle:'#000000'};
let fid=0;
const F=(l,type,g,s,o={})=>{const id='re-f'+fid++,v=g(),fin=x=>{if(x===g())return;if(type=='size'&&x&&x[0]!='='){if(/^-?[\d.]+$/.test(x))x+=o.u||unit;if(!/^-?[\d.]+\s*(in|cm|mm|pt|pc)$/i.test(x)){toast('Size needs a number and unit, like 2.5cm or 10pt.');render();return}}if(s(x)===false){render();return}commit()};let c;
 const ex=f=>h('button',{title:'Expression editor',onclick:()=>exprDlg(g(),v=>{s(v);commit()},els()[0])},'fx');
 if(type=='check'){return h('label',{className:'f'},h('span',{},l),h('input',{type:'checkbox',id,checked:v=='true',onchange:e=>{s(e.target.checked?'true':'');commit()}}))}
 if(type=='pick'){const op=['',...o.o];if(v&&!op.includes(v))op.push(v);c=h('select',{id,onchange:e=>e.target.value=='\u0001'?exprDlg(v,x=>{s(x);commit()},els()[0]):fin(e.target.value)},op.map(x=>h('option',{value:x,selected:x==v},x||o.d||'Default')),o.x===false?null:h('option',{value:'\u0001'},'Expression…'))}
 else if(type=='area'){c=h('textarea',{id,value:v,rows:o.rows||2,spellcheck:false,onchange:e=>fin(e.target.value)});return h('div',{style:{marginBottom:'6px'}},h('label',{className:'row',htmlFor:id},h('span',{className:'grow dim'},l),o.x===false?null:ex()),c)}
 else{c=h('input',{id,value:v,spellcheck:false,placeholder:o.ph||'',onchange:e=>fin(e.target.value.trim())});if(type=='color')c=h('div',{className:'row'},h('input',{type:'color',className:'sw','aria-label':l+' picker',value:v&&v[0]!='='?hex(v):'#000000',onchange:e=>{s(e.target.value);commit()}}),c);if(o.x)c=h('div',{className:'row'},c,ex())}
 return h('div',{className:'f'},h('label',{htmlFor:id,className:'dim',style:{fontSize:'13px'}},l),c)};
const st=(T,l,type,p,o)=>{const v=T.map(e=>gs(e,p));return F(l,type,()=>v.every(x=>x==v[0])?v[0]:'',x=>T.forEach(e=>ss(e,p,x)),{...o,ph:v.every(x=>x==v[0])?o?.ph:'Mixed'})};
const pr=(e,l,type,p,o)=>F(l,type,()=>get(e,p),x=>set(e,p,x),o);
const BS=['None','Solid','Dashed','Dotted','Double'];let sides='All';
const stylePane=(T,text)=>{const o=[];if(text){o.push(h('h3',{},'Text'),st(T,'Font','text','FontFamily',{ph:'Arial'}),st(T,'Size','size','FontSize',{u:'pt',ph:'10pt'}),
  h('div',{className:'acts'},[['Bold','FontWeight','Bold'],['Italic','FontStyle','Italic'],['Underline','TextDecoration','Underline']].map(([l,p,v])=>h('button',{'aria-pressed':gs(T[0],p)==v,style:{fontWeight:gs(T[0],p)==v?700:400},onclick:()=>tog(T,p,v)},l)),['Left','Center','Right'].map(a=>h('button',{style:{fontWeight:gs(T[0],'TextAlign')==a?700:400},onclick:()=>{T.forEach(e=>ss(e,'TextAlign',a));commit()}},a=='Center'?'Centre':a))),
  st(T,'Colour','color','Color',{ph:'Black'}),st(T,'Format','text','Format',{ph:'dd/MM/yyyy, N0, P1',x:true}),st(T,'Vertical','pick','VerticalAlign',{o:['Top','Middle','Bottom']}))}
 o.push(h('h3',{},text?'Box':'Style'),st(T,'Fill','color','BackgroundColor',{ph:'No colour',x:true}));
 const bp=sides=='All'?'Border':sides+'Border';o.push(h('div',{className:'f'},h('label',{htmlFor:'re-bside',className:'dim'},'Border'),h('select',{id:'re-bside',onchange:e=>{sides=e.target.value;render()}},['All','Top','Bottom','Left','Right'].map(x=>h('option',{selected:x==sides,value:x},x=='All'?'All sides':x)))),st(T,'Line','pick',bp+'/Style',{o:BS}),st(T,'Line colour','color',bp+'/Color',{ph:'Black'}),st(T,'Line width','size',bp+'/Width',{u:'pt',ph:'1pt'}));
 if(text){const P=['Left','Right','Top','Bottom'];o.push(F('Padding','text',()=>P.map(p=>gs(T[0],'Padding'+p)||'0pt').join(' '),v=>{const a=v.split(/\s+/).map(x=>/^[\d.]+$/.test(x)?x+'pt':x);if(!a.every(x=>/^[\d.]+(pt|cm|in|mm)$/.test(x))){toast('Give left, right, top, bottom. Like 2pt 2pt 1pt 1pt.');return false}P.forEach((p,i)=>T.forEach(e=>ss(e,'Padding'+p,a[i]??a[0])))},{}))}return o};
const tog=(T,p,v)=>{const on=gs(T[0],p)==v;T.forEach(e=>ss(e,p,on?'':v));commit()};
const rename=(e,n)=>{if(!/^[A-Za-z_]\w*$/.test(n)){toast('Name needs letters, numbers or _ and no spaces.');return false}if((isItem(e)?items():[...all('Group'),...datasets()]).some(x=>x!=e&&nm(x)==n)){toast('That name is already used.');return false}const o=nm(e);e.setAttribute('Name',n);if(isItem(e)){swap(new RegExp('(ReportItems!)'+o+'\\b','g'),'$1'+n);all('ToggleItem').forEach(t=>{if(t.textContent==o)t.textContent=n})}};
const textNodes=()=>{const w=doc.createTreeWalker(root,4),a=[];while(w.nextNode())if(w.currentNode.data.trim()&&w.currentNode.parentNode.localName!='ImageData')a.push(w.currentNode);return a};
const swap=(r,v)=>{let n=0;textNodes().forEach(t=>{const s=t.data.replace(r,v);if(s!=t.data){t.data=s;n++}});return n};
const visPane=(e,T=[e])=>[h('h3',{},'Show or hide'),F('Hidden','pick',()=>get(e,'Visibility/Hidden'),v=>T.forEach(x=>set(x,'Visibility/Hidden',v)),{o:['true','false'],d:'Always show'}),F('Toggled by','pick',()=>get(e,'Visibility/ToggleItem'),v=>T.forEach(x=>set(x,'Visibility/ToggleItem',v)),{o:all('Textbox').map(nm),d:'Nothing',x:false})];
const posPane=e=>[h('h3',{},'Position'),...['Left','Top','Width','Height'].map(p=>F(p,'size',()=>get(e,p),v=>{set(e,p,v||'0'+unit);grow(e)}))];
const props=()=>{const P=$('re-pProps'),top=P.scrollTop,o=[];fid=0;const ac=actions();
 const title=sel.k=='items'?(sel.els.length>1?sel.els.length+' items':sel.els[0].localName):sel.k=='report'?'Report':sel.k=='band'?{Body:'Body',PageHeader:'Page header',PageFooter:'Page footer'}[sel.el.localName]:(sel.k=='row'?'Row ':'Column ')+(sel.i+1);
 o.push(h('h2',{style:{fontSize:'20px',marginBottom:'8px'}},title));if(ac.length)o.push(h('div',{className:'acts'},ac.map(([l,f])=>h('button',{onclick:f},l))));
 if(sel.k=='report'){const s=secs()[0],pg=kid(root,'ReportSections')?need(s,'Page'):pageOf(s);o.push(pr(root,'Description','area','Description',{x:false}),pr(root,'Author','text','Author'),h('h3',{},'Page'),
   F('Paper','pick',()=>{const w=inch(get(pg,'PageWidth')),H=inch(get(pg,'PageHeight'));return PAPER.find(p=>Math.abs(p[1]/2.54-w)<.03&&Math.abs(p[2]/2.54-H)<.03)?.[0]||''},v=>{const p=PAPER.find(p=>p[0]==v);if(p){set(pg,'PageWidth',p[1]+'cm');set(pg,'PageHeight',p[2]+'cm')}},{o:PAPER.map(p=>p[0]),d:'Custom',x:false}),
   ...[['Width','PageWidth'],['Height','PageHeight'],['Left margin','LeftMargin'],['Right margin','RightMargin'],['Top margin','TopMargin'],['Bottom margin','BottomMargin']].map(([l,p])=>pr(pg,l,'size',p)),pr(s,'Body width','size','Width'),
   h('div',{className:'acts'},[['PageHeader','header'],['PageFooter','footer']].map(([n,l])=>h('button',{onclick:()=>{const k=kid(pg,n);if(k&&kid(k,'ReportItems'))return toast(`The ${l} has items. Delete them first.`);if(k)k.remove();else pg.prepend(frag(`<${n}><Height>${sz(.5)}</Height><PrintOnFirstPage>true</PrintOnFirstPage><PrintOnLastPage>true</PrintOnLastPage><Style/></${n}>`));commit()}},(kid(pg,n)?'Remove ':'Add ')+l))),
   F('Units','pick',()=>unit,v=>{unit=v||'cm';const u=[...root.children].find(c=>c.localName=='ReportUnitType');if(u)u.textContent=unit=='in'?'Inch':'Cm';render()},{o:['cm','in'],x:false,d:'cm'}),
   h('p',{className:'dim'},'RDL format: '+(NS?.match(/\d{4}/)?.[0]||'unknown')+(old()?'. Old format: layout is view and move only. Use XML for the rest.':'')),pr(root,'Custom code','area','Code',{x:false,rows:5}))}
 if(sel.k=='band'){const b=sel.el;o.push(pr(b,'Height','size','Height'),pr(b,'Fill','color','Style/BackgroundColor',{ph:'No colour',x:true}));if(b.localName!='Body')o.push(pr(b,'First page','check','PrintOnFirstPage'),pr(b,'Last page','check','PrintOnLastPage'))}
 if(sel.k=='row'||sel.k=='col'){const {t,i,k}=sel,e=(k=='row'?rowsOf:colsOf)(t)[i],p=k=='row'?'Height':'Width',m=hLeaves(t,k)[i];o.push(F(p,'size',()=>get(e,p),v=>{set(e,p,v);resizeT(t)}));
  if(m){o.push(...visPane(m));if(k=='row'&&!kid(m,'Group'))o.push(pr(m,'Repeat on each page','check','RepeatOnNewPage'),pr(m,'Keep with','pick','KeepWithGroup',{o:['After','Before','None'],x:false}))}
  const T=(k=='row'?cellsOf(rowsOf(t)[i]):rowsOf(t).map(r=>cellsOf(r)[i])).map(inner).filter(x=>x?.localName=='Textbox');if(T.length)o.push(h('p',{className:'dim'},`Style below changes all ${T.length} cells.`),...stylePane(T,true))}
 if(sel.k=='items'){const E=sel.els,e=E[0],T=e.localName,one=E.length==1;
  if(one){o.push(F('Name','text',()=>nm(e),v=>rename(e,v)));
   if(T=='Textbox'){const v=getText(e);if(v!=null)o.push(F('Text or expression','area',()=>getText(e),x=>setText(e,x),{rows:3}));else o.push(...runs(e).map((r,i)=>F('Part '+(i+1),'area',()=>get(r,'Value'),x=>{need(r,'Value').textContent=x})))}
   if(T=='Image')o.push(pr(e,'Source','pick','Source',{o:['Embedded','External','Database'],x:false}),get(e,'Source')=='Embedded'?pr(e,'Image','pick','Value',{o:kids(kid(root,'EmbeddedImages'),'EmbeddedImage').map(nm)}):pr(e,'Value','text','Value',{x:true}),pr(e,'Sizing','pick','Sizing',{o:['AutoSize','Fit','FitProportional','Clip'],x:false}));
   if(T=='Subreport')o.push(pr(e,'Report','text','ReportName'));
   if(T=='Tablix'||kid(e,'DataSetName'))o.push(pr(e,'Dataset','pick','DataSetName',{o:datasets().map(nm),d:'None',x:false}));
   if(T=='Tablix'&&kid(e,'TablixBody')){o.push(h('h3',{},'Groups'));const g=groupsOf(e);g.forEach(x=>o.push(h('button',{className:'tree',onclick:()=>groupEdit(x.m)},`${x.k}: ${nm(x.g)}`,h('span',{className:'dim'},' '+([...x.g.getElementsByTagNameNS(NS,'GroupExpression')].map(q=>label(q.textContent)).join(', ')||'(details)')))));if(!g.length)o.push(h('p',{className:'dim'},'No groups.'));
    o.push(h('div',{className:'acts'},h('button',{onclick:()=>listDlg(e,'Sort')},`Sorting (${kids(kid(e,'SortExpressions')).length})`),h('button',{onclick:()=>listDlg(e,'Filter')},`Filters (${kids(kid(e,'Filters')).length})`)),pr(e,'No rows text','text','NoRowsMessage',{x:true}),pr(e,'Page break','pick','PageBreak/BreakLocation',{o:['Start','End','StartAndEnd'],d:'None',x:false}),pr(e,'Page name','text','PageName',{x:true,ph:'Excel sheet name'}),pr(e,'Keep together','check','KeepTogether'))}
   if(!inCell(e)){if(T=='Tablix')o.push(...posPane(e).slice(0,3));else o.push(...posPane(e))}}
  else if(E.every(x=>!inCell(x)))for(const p of ['Left','Top','Width','Height'])o.push(F(p,'size',()=>{const v=E.map(x=>get(x,p));return v.every(x=>x==v[0])?v[0]:''},v=>E.forEach(x=>{if(x.localName!='Tablix'||!/th|ht/.test(p.slice(-2)))set(x,p,v)})));
  if(!old())o.push(...stylePane(E,E.every(x=>x.localName=='Textbox')));
  if(one&&T=='Textbox')o.push(h('h3',{},'Behaviour'),pr(e,'Can grow','check','CanGrow'),pr(e,'Can shrink','check','CanShrink'),pr(e,'Tooltip','text','ToolTip',{x:true}),pr(e,'Link URL','text','ActionInfo/Actions/Action/Hyperlink',{x:true}),pr(e,'Go to report','text','ActionInfo/Actions/Action/Drillthrough/ReportName',{x:true}));
  if(one&&T!='Line')o.push(...visPane(e,E))}
 P.replaceChildren(...o);P.scrollTop=sameSel?top:0};
const PAPER=[['A4 portrait',21,29.7],['A4 landscape',29.7,21],['A3 portrait',29.7,42],['A3 landscape',42,29.7]];

/* ---------- dialogs ---------- */
const dlg=$('re-dlg');
const open=(title,body,ok,label='Done')=>{const close=()=>dlg.close();dlg.replaceChildren(h('h2',{},title),...body,h('div',{className:'foot'},h('button',{onclick:close},'Cancel'),h('button',{className:'main',onclick:()=>{if(ok()!==false)close()}},label)));if(!dlg.open)dlg.showModal()};
const fl=(l,c)=>{c.id=c.id||'d'+Math.random().toString(36).slice(2);return h('div',{className:'f'},h('label',{htmlFor:c.id},l),c)};
const inp=(v='',p={})=>h('input',{value:v,spellcheck:false,...p});
const selc=(v,o,ch)=>h('select',{onchange:ch},o.map(x=>{const [a,b]=Array.isArray(x)?x:[x,x];return h('option',{value:a,selected:a==v},b)}));
const exprDlg=(v,done,e)=>{const t=h('textarea',{className:'mono',rows:7,value:v,spellcheck:false,'aria-label':'Expression'}),b=h('div',{className:'picks'}),d=dsFor(e)||datasets()[0];
 const ins=s=>{if(!t.value)t.value='=';t.focus();const a=Math.max(t.selectionStart,t.value.length&&t.selectionStart==0?t.value.length:0);t.setRangeText(s,a,Math.max(a,t.selectionEnd),'end')};
 const sets={Fields:d?fieldsOf(d).map(f=>[nm(f),`Fields!${nm(f)}.Value`]):[],Parameters:params().flatMap(p=>[[nm(p),`Parameters!${nm(p)}.Value`],[nm(p)+' label',`Parameters!${nm(p)}.Label`]]),Globals:['PageNumber','TotalPages','ExecutionTime','ReportName','ReportFolder','ReportServerUrl'].map(x=>[x,'Globals!'+x]).concat([['UserID','User!UserID']]),
  Functions:[['IIf','IIf(, , )'],['Switch','Switch(, )'],['IsNothing','IsNothing()'],['Sum','Sum()'],['Avg','Avg()'],['Count','Count()'],['CountDistinct','CountDistinct()'],['CountRows','CountRows()'],['First','First()'],['Max','Max()'],['Min','Min()'],['RunningValue','RunningValue(, Sum, Nothing)'],['RowNumber','RowNumber(Nothing)'],['Lookup','Lookup(, , , "")'],['Format','Format(, "dd/MM/yyyy")'],['Join','Join(, ", ")'],['DateAdd','DateAdd("d", , )'],['DateDiff','DateDiff("d", , )'],['Row stripe','IIf(RowNumber(Nothing) Mod 2, "White", "#eef1f3")']]};
 const show=k=>b.replaceChildren(...(sets[k].length?sets[k].map(([l,s])=>h('button',{title:s,onclick:()=>ins(s)},l)):[h('span',{className:'dim'},'None in this report.')]));show('Fields');
 open('Expression',[t,h('div',{className:'row wrap',style:{marginTop:'8px'}},h('span',{className:'dim'},'Insert'),selc('Fields',Object.keys(sets).map(k=>[k,k=='Fields'&&d?`Fields (${nm(d)})`:k]),x=>show(x.target.value))),b],()=>{const s=t.value;if(s[0]=='='){let q=false,n=0;for(const c of s){if(c=='"')q=!q;else if(!q)n+=c=='('?1:c==')'?-1:0}if(q||n){toast(q?'A quote mark is not closed.':n>0?'A bracket is not closed.':'Too many closing brackets.');return false}}done(s)});t.focus()};
const tableDlg=(c,x,y,w)=>{const ds=datasets();if(!ds.length)return toast('No dataset yet. Add one in Data first.');const b=h('div');const show=n=>b.replaceChildren(...fieldsOf(ds.find(d=>nm(d)==n)).map((f,i)=>h('label',{className:'row',style:{padding:'3px 0'}},h('input',{type:'checkbox',value:nm(f),checked:i<6}),nm(f))));show(nm(ds[0]));const s=selc(nm(ds[0]),ds.map(nm),e=>show(e.target.value));
 open('New table',[fl('Dataset',s),h('p',{className:'dim'},'Columns'),b],()=>{const f=[...b.querySelectorAll('input:checked')].map(i=>i.value);if(!f.length){toast('Tick one field or more.');return false}const sec=secs().find(q=>q.contains(c));const W=w>1?w:Math.max(2,Math.min(inch(get(sec,'Width'))-x,f.length*1.4)),u=names();finish(c,frag(TABLE(uniq('Tablix',u),s.value,f,W,x,y,u)))},'Add table')};
const readImg=(f,done)=>{const r=new FileReader;r.onload=()=>{const [,m,d]=/^data:([^;]+);base64,(.*)$/.exec(r.result)||[];if(!/^image\/(png|jpeg|gif|bmp)$/.test(m))return toast('Use a PNG, JPEG, GIF or BMP image.');const u=names(),n=uniq(f.name.replace(/\.\w+$/,'').replace(/\W/g,'_').replace(/^(?=\d)/,'_'),u);let E=kid(root,'EmbeddedImages');if(!E){E=mk('EmbeddedImages');root.append(E)}E.append(frag(`<EmbeddedImage Name="${X(n)}"><MIMEType>${m}</MIMEType><ImageData>${d}</ImageData></EmbeddedImage>`));done(n)};r.readAsDataURL(f)};
const imageDlg=(c,x,y,w,H)=>{const im=kids(kid(root,'EmbeddedImages'),'EmbeddedImage').map(nm),f=inp('',{type:'file',accept:'image/png,image/jpeg,image/gif,image/bmp'}),s=selc('',[['','From file below'],...im]);
 open('New image',[fl('Use image',s),fl('File',f)],()=>{const go=n=>finish(c,frag(`<Image Name="${uniq('Image')}"><Source>Embedded</Source><Value>${X(n)}</Value><Sizing>FitProportional</Sizing>${posX(x,y,w||4/2.54,H||2/2.54)}<Style><Border><Style>None</Style></Border></Style></Image>`));if(s.value)go(s.value);else if(f.files[0])readImg(f.files[0],go);else{toast('Pick a file.');return false}},'Add image')};
const groupDlg=(t,i)=>{const d=dsFor(t),s=inp('',{className:'mono'}),n=inp(uniq('Group')),c=h('input',{type:'checkbox',checked:true}),q=selc('',[['','Pick a field'],...(d?fieldsOf(d).map(nm):[])],e=>{if(e.target.value){s.value=`=Fields!${e.target.value}.Value`;n.value=uniq(e.target.value+'Group').replace(/1$/,'');if(names().has(n.value))n.value=uniq(n.value)}});
 open('Group rows',[fl('Field',q),fl('Expression',s),fl('Group name',n),fl('Add header row',c)],()=>{if(s.value[0]!='='){toast('Pick a field, or type an expression that starts with =.');return false}if(!/^[A-Za-z_]\w*$/.test(n.value)||[...all('Group'),...datasets()].some(x=>nm(x)==n.value)){toast('Group name must be new, with no spaces.');return false}groupRow(t,i,s.value,n.value,c.checked);sel={k:'items',els:[t]};commit()},'Add group')};
const groupEdit=m=>{const g=kid(m,'Group'),n=inp(nm(g)),x=h('textarea',{rows:2,className:'mono',spellcheck:false,value:[...g.getElementsByTagNameNS(NS,'GroupExpression')].map(q=>q.textContent).join('\n')}),b=selc(get(g,'PageBreak/BreakLocation'),[['','None'],'Between','Start','End','StartAndEnd']),pn=inp(get(g,'PageName')),hd=inp(get(m,'Visibility/Hidden')),tg=selc(get(m,'Visibility/ToggleItem'),[['','Nothing'],...all('Textbox').map(nm)]);
 const sr=h('textarea',{rows:2,className:'mono',spellcheck:false,value:kids(kid(m,'SortExpressions')).map(q=>get(q,'Value')+(get(q,'Direction')=='Descending'?' DESC':'')).join('\n')});
 open('Group',[fl('Name',n),fl('Group on',x),h('p',{className:'dim'},'One expression per line. Empty means every detail row.'),fl('Sort by',sr),h('p',{className:'dim'},'One per line. Put DESC at the end for high to low.'),fl('Page break',b),fl('Page name',pn),fl('Hidden',hd),fl('Toggled by',tg)],()=>{if(n.value!=nm(g)){const o=nm(g);if(rename(g,n.value)===false)return false;swap(new RegExp('^(=.*)"'+o+'"','gm'),'$1"'+n.value+'"')}
  kid(g,'GroupExpressions')?.remove();const ls=x.value.split('\n').map(s=>s.trim()).filter(Boolean);if(ls.length){const G=mk('GroupExpressions');ls.forEach(l=>G.append(mk('GroupExpression',l)));g.prepend(G)}
  kid(m,'SortExpressions')?.remove();const so=sr.value.split('\n').map(s=>s.trim()).filter(Boolean);if(so.length){const S=mk('SortExpressions');so.forEach(l=>{const q=mk('SortExpression');q.append(mk('Value',l.replace(/\s+DESC$/i,'')));if(/\sDESC$/i.test(l))q.append(mk('Direction','Descending'));S.append(q)});g.after(S)}
  set(g,'PageBreak/BreakLocation',b.value);set(g,'PageName',pn.value);set(m,'Visibility/Hidden',hd.value);set(m,'Visibility/ToggleItem',tg.value);commit()})};
const listDlg=(t,k)=>{const sort=k=='Sort',W=sort?'SortExpressions':'Filters',tb=h('tbody'),OPS=['Equal','NotEqual','GreaterThan','GreaterThanOrEqual','LessThan','LessThanOrEqual','Like','In','Between','TopN','BottomN'];
 const add=(a='',b='',c='')=>{const r=h('tr',{},h('td',{},inp(a,{className:'mono','aria-label':'Expression',placeholder:'=Fields!Name.Value'})),h('td',{},selc(b,sort?['Ascending','Descending']:OPS)),sort?null:h('td',{},inp(c,{'aria-label':'Value'})),h('td',{},h('button',{onclick:()=>r.remove()},'Remove')));tb.append(r)};
 kids(kid(t,W)).forEach(e=>sort?add(get(e,'Value'),get(e,'Direction')||'Ascending'):add(get(e,'FilterExpression'),get(e,'Operator'),kids(kid(e,'FilterValues')).map(v=>v.textContent).join(' | ')));
 open(sort?'Sorting':'Filters',[h('table',{},h('thead',{},h('tr',{},['Expression',sort?'Order':'Test',...(sort?[]:['Value']),''].map(x=>h('th',{},x)))),tb),sort?null:h('p',{className:'dim'},'For In and Between, put | between values.'),h('button',{onclick:()=>add()},'Add')].filter(Boolean),()=>{kid(t,W)?.remove();const L=mk(W);for(const r of tb.rows){const [a,b,c]=[...r.querySelectorAll('input,select')].map(x=>x.value);if(!a.trim())continue;L.append(sort?frag(`<SortExpression><Value>${X(a)}</Value>${b=='Descending'?'<Direction>Descending</Direction>':''}</SortExpression>`):frag(`<Filter><FilterExpression>${X(a)}</FilterExpression><Operator>${b}</Operator><FilterValues>${c.split('|').map(v=>`<FilterValue>${X(v.trim())}</FilterValue>`).join('')}</FilterValues></Filter>`))}if(L.children.length)(kid(t,'DataSetName')||t.lastElementChild).after(L);commit()})};
const bareSql=s=>s.replace(/--.*$/gm,' ').replace(/\/\*[\s\S]*?\*\//g,' ').replace(/'(?:[^']|'')*'/g,"''");
const sqlParams=s=>{s=bareSql(s);const dec=new Set([...s.matchAll(/\bDECLARE\b([\s\S]*?)(?=;|\b(?:SELECT|SET|INSERT|WITH|EXEC|IF|BEGIN|UPDATE|DELETE|CREATE|DECLARE)\b|$)/gi)].flatMap(m=>[...m[1].matchAll(/(?<!@)@\w+/g)].map(x=>x[0].toLowerCase())));return [...new Map([...s.matchAll(/(?<![@\w])@\w+/g)].map(m=>[m[0].toLowerCase(),m[0]])).entries()].filter(([k])=>!dec.has(k)).map(x=>x[1])};
const TYPES=['String','Integer','Float','DateTime','Boolean'];
const addParam=n=>{let R=kid(root,'ReportParameters');if(!R){R=mk('ReportParameters');const a=kid(root,'DataSets');a?a.after(R):root.prepend(R)}const p=frag(`<ReportParameter Name="${X(n)}"><DataType>String</DataType><Prompt>${X(n.replace(/_/g,' '))}</Prompt></ReportParameter>`);R.append(p);
 const G=at(root,'ReportParametersLayout/GridLayoutDefinition');if(G){const C=need(G,'CellDefinitions'),nc=+get(G,'NumberOfColumns')||4;let nr=+get(G,'NumberOfRows')||1;const used=new Set(kids(C).map(c=>get(c,'RowIndex')+','+get(c,'ColumnIndex')));let r=0,c=0;while(used.has(r+','+c)){c++;if(c>=nc){c=0;r++}}if(r>=nr)set(G,'NumberOfRows',r+1);C.append(frag(`<CellDefinition><ColumnIndex>${c}</ColumnIndex><RowIndex>${r}</RowIndex><ParameterName>${X(n)}</ParameterName></CellDefinition>`))}return p};
const dsDlg=d=>{const isNew=!d,src=kids(kid(root,'DataSources'),'DataSource').map(nm);if(isNew&&!src.length)return toast('Add a data source first.');d=d||frag(`<DataSet Name="${uniq('DataSet')}"><Query><DataSourceName>${X(src[0])}</DataSourceName><CommandText/></Query><Fields/></DataSet>`);
 const shared=get(d,'SharedDataSet/SharedDataSetReference'),n=inp(nm(d)),s=selc(get(d,'Query/DataSourceName'),src),ty=selc(get(d,'Query/CommandType')||'Text',[['Text','SQL text'],['StoredProcedure','Stored procedure'],['TableDirect','Table']]),to=inp(get(d,'Query/Timeout'),{placeholder:'Default'}),q=h('textarea',{className:'mono',rows:11,spellcheck:false,value:get(d,'Query/CommandText')});
 const QP=()=>at(d,shared?'SharedDataSet/QueryParameters':'Query/QueryParameters');const pb=h('tbody'),fb=h('tbody');
 const addP=(a='',b='')=>{const r=h('tr',{},h('td',{},inp(a,{'aria-label':'Parameter'})),h('td',{},inp(b,{className:'mono','aria-label':'Value'})),h('td',{},h('button',{onclick:()=>r.remove()},'Remove')));pb.append(r)};kids(QP()).forEach(p=>addP(nm(p),get(p,'Value')));
 const addF=(a='',b='',node)=>{const r=h('tr',{},h('td',{},inp(a,{'aria-label':'Field name'})),h('td',{},inp(b,{className:'mono','aria-label':'Column or expression'})),h('td',{},h('button',{onclick:()=>r.remove()},'Remove')));r.node=node;fb.append(r)};fieldsOf(d).forEach(f=>addF(nm(f),kid(f,'DataField')?get(f,'DataField'):get(f,'Value'),f));
 const pa=h('textarea',{rows:2,placeholder:'Paste column headers here, from SSMS or one per line','aria-label':'Paste columns'});const newRP=[];
 open(isNew?'New dataset':'Dataset',[fl('Name',n),...(shared?[h('p',{},'Shared dataset: '+shared)]:[fl('Data source',s),fl('Type',ty),fl('Timeout (sec)',to),h('p',{className:'dim',style:{margin:'8px 0 4px'}},'Query'),q]),
  h('h3',{style:{margin:'14px 0 4px'}},'Query parameters'),h('table',{},pb),h('div',{className:'row wrap'},h('button',{onclick:()=>addP('@','=')},'Add'),shared?null:h('button',{onclick:()=>{const have=new Set([...pb.rows].map(r=>r.querySelector('input').value.toLowerCase())),m=sqlParams(q.value).filter(x=>!have.has(x.toLowerCase()));m.forEach(x=>{const b=x.slice(1),ex=params().find(p=>nm(p).toLowerCase()==b.toLowerCase());addP(x,`=Parameters!${ex?nm(ex):b}.Value`);if(!ex)newRP.push(b)});toast(m.length?'Added '+m.join(', ')+(newRP.length?'. New report parameters come with Done.':''):'None missing.')}},'Add missing from SQL')),
  h('h3',{style:{margin:'14px 0 4px'}},'Fields'),h('table',{},h('thead',{},h('tr',{},['Name','Column, or =expression',''].map(x=>h('th',{},x)))),fb),h('div',{className:'row',style:{marginTop:'6px'}},pa,h('button',{onclick:()=>{const have=new Set([...fb.rows].map(r=>r.querySelectorAll('input')[1].value.toLowerCase()));let k=0;pa.value.split(/[\t\n,]+/).map(x=>x.trim().replace(/^\[|\]$/g,'')).filter(Boolean).forEach(c=>{if(have.has(c.toLowerCase()))return;have.add(c.toLowerCase());addF(c.replace(/\W/g,'_').replace(/^(?=\d)/,'ID'),c);k++});pa.value='';toast(k+' added')}},'Add')),h('button',{style:{marginTop:'6px'},onclick:()=>addF()},'Add empty field')],
 ()=>{const fs=[...fb.rows].map(r=>({r,v:[...r.querySelectorAll('input')].map(i=>i.value.trim())})).filter(x=>x.v[0]),nn=n.value.trim();if(!/^[A-Za-z_]\w*$/.test(nn)||datasets().some(x=>x!=d&&nm(x)==nn)){toast('Dataset name must be new, with no spaces.');return false}
  const bad=fs.find(f=>!/^[A-Za-z_]\w*$/.test(f.v[0]));if(bad){toast('Bad field name: '+bad.v[0]);return false}if(new Set(fs.map(f=>f.v[0].toLowerCase())).size<fs.length){toast('Two fields have the same name.');return false}
  const o=nm(d);if(isNew){let D=kid(root,'DataSets');if(!D){D=mk('DataSets');const a=kid(root,'DataSources');a?a.after(D):root.prepend(D)}D.append(d)}
  if(nn!=o){d.setAttribute('Name',nn);if(!isNew){[...all('DataSetName'),...all('DataSetReference').flatMap(r=>kids(r,'DataSetName'))].forEach(e=>{if(e.textContent==o)e.textContent=nn});textNodes().forEach(t=>{if(t.data[0]=='=')t.data=t.data.replaceAll('"'+o+'"','"'+nn+'"')})}}
  if(!shared){set(d,'Query/DataSourceName',s.value);set(d,'Query/CommandType',ty.value=='Text'?'':ty.value);set(d,'Query/Timeout',to.value.trim());need(d,'Query/CommandText').textContent=q.value}
  const host=shared?kid(d,'SharedDataSet'):kid(d,'Query'),was=QP(),keep={};kids(was).forEach(p=>keep[nm(p)]=p);was?.replaceChildren();const ps=[...pb.rows].map(r=>[...r.querySelectorAll('input')].map(i=>i.value.trim())).filter(p=>p[0]&&p[0]!='@');
  if(ps.length){const w=was||host.insertBefore(mk('QueryParameters'),kid(host,'CommandText'));ps.forEach(([a,b])=>{const p=keep[a]||mk('QueryParameter');p.setAttribute('Name',a);need(p,'Value').textContent=b;w.append(p)})}else was?.remove();
  newRP.forEach(b=>{if(!params().some(p=>nm(p).toLowerCase()==b.toLowerCase())&&ps.some(p=>p[1].includes('!'+b+'.')))addParam(b)});
  const Fd=need(d,'Fields'),ren=[];const out=fs.map(({r,v})=>{const f=r.node||mk('Field');if(r.node&&nm(f)!=v[0])ren.push([nm(f),v[0]]);f.setAttribute('Name',v[0]);const c=(v[1]||v[0]);if(c[0]=='='){set(f,'DataField','');set(f,'Value',c)}else{set(f,'Value','');set(f,'DataField',c)}return f});Fd.replaceChildren(...out);if(!out.length)Fd.remove();
  for(const [a,b] of ren)textNodes().forEach(t=>{if(/Fields!/.test(t.data)){const it=t.parentNode,D=dsFor(it);if(D==d||!D&&datasets().length==1)t.data=t.data.replace(new RegExp('Fields!'+a+'\\b','g'),'Fields!'+b)}});
  commit()})};
const parDlg=p=>{const isNew=!p;const o=p?nm(p):'',n=inp(o||uniq('Parameter')),pt=inp(p?get(p,'Prompt'):''),ty=selc(p?get(p,'DataType'):'String',TYPES),ck=(l,k)=>{const c=h('input',{type:'checkbox',checked:p&&get(p,k)=='true'});return [k,c,h('label',{className:'row'},c,l)]},cs=[ck('Many values','MultiValue'),ck('Allow null','Nullable'),ck('Allow blank','AllowBlank'),ck('Hidden','Hidden')];
 const part=(tag,two)=>{const e=p&&kid(p,tag),dr=e&&(kid(e,'DataSetReference')),m=dr?'q':e?'v':'',box=h('div');let get1;
  const show=k=>{if(k=='v'){const l=e?(two?kids(kid(e,'ParameterValues')).map(x=>get(x,'Value')+(get(x,'Label')?' | '+get(x,'Label'):'')):kids(kid(e,'Values')).map(x=>x.textContent)):[];const t=h('textarea',{rows:3,spellcheck:false,value:l.join('\n'),'aria-label':'Values'});box.replaceChildren(t,h('p',{className:'dim'},two?'One per line: value | label':'One per line. Expressions start with ='));get1=()=>{const L=t.value.split('\n').map(x=>x.trim()).filter(Boolean);return L.length?two?`<ValidValues><ParameterValues>${L.map(x=>{const [a,b]=x[0]=='='?[x]:x.split('|').map(q=>q.trim());return `<ParameterValue><Value>${X(a)}</Value>${b?`<Label>${X(b)}</Label>`:''}</ParameterValue>`}).join('')}</ParameterValues></ValidValues>`:`<DefaultValue><Values>${L.map(x=>`<Value>${X(x)}</Value>`).join('')}</Values></DefaultValue>`:''}}
   else if(k=='q'){const ds=selc(get(dr,'DataSetName'),datasets().map(nm)),vf=inp(get(dr,'ValueField')),lf=inp(get(dr,'LabelField'));box.replaceChildren(fl('Dataset',ds),fl('Value field',vf),two?fl('Label field',lf):'');get1=()=>`<${tag}><DataSetReference><DataSetName>${X(ds.value)}</DataSetName><ValueField>${X(vf.value.trim())}</ValueField>${two&&lf.value?`<LabelField>${X(lf.value.trim())}</LabelField>`:''}</DataSetReference></${tag}>`}
   else{box.replaceChildren();get1=()=>''}};show(m);return {ui:[fl(two?'Choices':'Default',selc(m,[['','None'],['v','Typed list'],['q','From dataset']],e=>show(e.target.value))),box],get:()=>get1()}};
 const dv=part('DefaultValue'),vv=part('ValidValues',true);
 open(isNew?'New parameter':'Parameter',[fl('Name',n),fl('Prompt',pt),fl('Data type',ty),h('div',{className:'row wrap',style:{gap:'16px',margin:'8px 0'}},cs.map(c=>c[2])),...vv.ui,...dv.ui],()=>{const nn=n.value.trim();if(!/^[A-Za-z_]\w*$/.test(nn)||params().some(x=>x!=p&&nm(x).toLowerCase()==nn.toLowerCase())){toast('Parameter name must be new, with no spaces.');return false}
  const e=p||addParam(nn);if(o&&nn!=o){e.setAttribute('Name',nn);swap(new RegExp('(Parameters!)'+o+'\\b','g'),'$1'+nn);all('ParameterName').forEach(x=>{if(x.textContent==o)x.textContent=nn})}
  set(e,'Prompt',pt.value);set(e,'DataType',ty.value);cs.forEach(([k,c])=>set(e,k,c.checked?'true':''));for(const [t,s] of [['DefaultValue',dv.get()],['ValidValues',vv.get()]]){const w=kid(e,t);if(s){const f=frag(s);w?w.replaceWith(f):e.append(f)}else w?.remove()}commit()})};
const srcDlg=d=>{const isNew=!d,ref=d?get(d,'DataSourceReference'):'',emb=d&&kid(d,'ConnectionProperties'),n=inp(d?nm(d):uniq('DataSource')),k=selc(emb?'e':'s',[['s','Shared on server'],['e','In this report']]),r=inp(ref,{placeholder:'/Data Sources/MyServer'}),pv=inp(emb?get(emb,'DataProvider'):'SQL'),cs=inp(emb?get(emb,'ConnectString'):'',{className:'mono',placeholder:'Data Source=server;Initial Catalog=db'});
 open(isNew?'New data source':'Data source',[fl('Name',n),fl('Kind',k),fl('Shared path',r),fl('Provider',pv),fl('Connection',cs)],()=>{const nn=n.value.trim(),o=d&&nm(d);if(!nn||kids(kid(root,'DataSources')).some(x=>x!=d&&nm(x)==nn)){toast('Name is empty or used.');return false}if(isNew){let D=kid(root,'DataSources');if(!D){D=mk('DataSources');const a=kid(root,'DataSets');a?a.before(D):root.prepend(D)}d=mk('DataSource');D.append(d)}d.setAttribute('Name',nn);if(o&&o!=nn)all('DataSourceName').forEach(x=>{if(x.textContent==o)x.textContent=nn});
  if(k.value=='s'){kid(d,'ConnectionProperties')?.remove();set(d,'DataSourceReference',r.value)}else{kid(d,'DataSourceReference')?.remove();need(d,'ConnectionProperties/DataProvider').textContent=pv.value;need(d,'ConnectionProperties/ConnectString').textContent=cs.value}commit()})};

/* ---------- side panes ---------- */
const opened=new Set();
const drop=(e,l)=>{const p=e.parentNode;const n=nm(e);e.remove();if(!p.children.length)p.remove();if(l=='p'){const c=all('ParameterName').find(x=>x.textContent==n&&x.parentNode.localName=='CellDefinition');c?.parentNode.remove()}commit();toast('Deleted '+n+'. Undo brings it back.')};
const dataPane=()=>{const L=$('re-left'),y=L.scrollTop,o=[],hd=(t,f)=>h('h3',{},t,h('button',{onclick:f},'Add')),line=(e,ed,k,extra)=>h('div',{className:'row'},h('button',{className:'tree grow',title:'Edit '+nm(e),onclick:()=>ed(e)},nm(e)),extra,h('button',{title:'Delete '+nm(e),'aria-label':'Delete '+nm(e),style:{minHeight:'26px',padding:'0 7px'},onclick:()=>drop(e,k)},'×'));
 o.push(hd('Datasets',()=>dsDlg()));datasets().forEach(d=>{const x=h('details',{open:opened.has(nm(d))||datasets().length==1&&!opened.has('-'+nm(d)),ontoggle:e=>{const n=nm(d);e.target.open?(opened.add(n),opened.delete('-'+n)):(opened.delete(n),opened.add('-'+n))}},h('summary',{},nm(d)),
   fieldsOf(d).map(f=>h('button',{className:'tree fld',draggable:true,title:'Drag onto the page, or double-click to fill the selected textbox',ondragstart:e=>{fieldDrag=`=Fields!${nm(f)}.Value`;e.dataTransfer.setData('text/plain',fieldDrag)},ondblclick:()=>useVal(`=Fields!${nm(f)}.Value`)},nm(f))));o.push(h('div',{className:'dsrow'},x,h('span',{className:'dsbtns'},h('button',{onclick:()=>dsDlg(d)},'Edit'),h('button',{onclick:()=>drop(d),'aria-label':'Delete '+nm(d)},'×'))))});
 o.push(hd('Parameters',()=>parDlg()));params().forEach((p,i)=>{const e=line(p,parDlg,'p',i?h('button',{title:'Move up','aria-label':'Move '+nm(p)+' up',style:{minHeight:'26px',padding:'0 7px'},onclick:()=>{p.previousElementSibling.before(p);commit()}},'↑'):null);const b=e.firstChild;b.draggable=true;b.ondragstart=ev=>{fieldDrag=`=Parameters!${nm(p)}.Value`;ev.dataTransfer.setData('text/plain',fieldDrag)};o.push(e)});
 o.push(hd('Data sources',()=>srcDlg()));kids(kid(root,'DataSources')).forEach(d=>o.push(line(d,srcDlg)));
 const im=kids(kid(root,'EmbeddedImages'));if(im.length){o.push(h('h3',{},'Images'));im.forEach(d=>o.push(line(d,()=>toast(get(d,'MIMEType')+', about '+Math.round(get(d,'ImageData').length*.75/1024)+' KB'))))}
 L.replaceChildren(...o);L.scrollTop=y};
const useVal=v=>{const e=els()[0];if(e?.localName!='Textbox')return toast('Select a textbox or cell first.');setText(e,v);commit()};
const outline=()=>{const o=[],go=(e,d)=>{const s=sel.el==e||els().includes(e);o.push(h('button',{className:'tree'+(s?' on':''),style:{paddingLeft:6+d*14+'px'},onclick:ev=>{isItem(e)?pickE(e,ev.shiftKey||ev.ctrlKey):pick({k:'band',el:e});D.get(e)?.scrollIntoView({block:'nearest',inline:'nearest'})}},isItem(e)?nm(e):{Body:'Body',PageHeader:'Page header',PageFooter:'Page footer'}[e.localName],isItem(e)?h('span',{style:{opacity:.75}},'  '+(e.localName=='Textbox'?(runs(e).map(r=>label(get(r,'Value'))).join(' ')||'empty'):e.localName)):''));
  const w=x=>{for(const c of x.children)isItem(c)?go(c,d+1):w(c)};w(e)};secs().forEach(s=>bands(s).forEach(b=>go(b[0],0)));$('re-pOut').replaceChildren(h('h3',{},'Outline'),...o)};
const ownerOf=n=>{let e=n.parentNode;while(e&&e.nodeType==1&&!(isItem(e)||['DataSet','ReportParameter','DataSource','Group'].includes(e.localName)))e=e.parentNode;return e?.nodeType==1?e:null};
const goTo=o=>{if(!o)return pick({k:'report'});if(isItem(o)){pickE(o);D.get(o)?.scrollIntoView({block:'center',inline:'center'})}else if(o.localName=='DataSet')dsDlg(o);else if(o.localName=='ReportParameter')parDlg(o);else if(o.localName=='DataSource')srcDlg(o);else groupEdit(o.parentNode)};
const rx=()=>new RegExp($('re-fq').value.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),$('re-fc').checked?'g':'gi');
const find=()=>{const q=$('re-fq').value;$('re-fa').disabled=!q;if(!q){$('re-fh').replaceChildren();$('re-fn').textContent='Searches text, expressions, SQL and settings.';return}const a=textNodes().filter(t=>rx().test(t.data)),n=a.reduce((s,t)=>s+t.data.match(rx()).length,0);$('re-fn').textContent=n?`${n} found in ${a.length} place${a.length>1?'s':''}`:'Nothing found.';
 $('re-fh').replaceChildren(...a.slice(0,200).map(t=>{const o=ownerOf(t),i=t.data.search(rx()),s=Math.max(0,i-35);return h('div',{className:'hit'},h('div',{className:'row'},h('b',{className:'grow'},o?nm(o):'Report',h('span',{className:'dim'},' '+t.parentNode.localName)),h('button',{onclick:()=>goTo(o)},'Go'),h('button',{onclick:()=>{t.data=t.data.replace(rx(),()=>$('re-fr').value);commit()}},'Replace')),h('p',{className:'mono'},(s?'…':'')+t.data.slice(s,i),h('mark',{},t.data.slice(i,i+q.length)),t.data.slice(i+q.length,i+q.length+60)))}))};
const checks=()=>{const o=[],E=(m,e,f)=>o.push({l:1,m,e,f}),W=(m,e,f)=>o.push({l:0,m,e,f});const its=items();
 const seen={},gs2={};its.forEach(e=>{const n=nm(e);if(seen[n])E(`Name ${n} is used twice.`,e);seen[n]=1});[...datasets(),...all('Group').filter(nm)].forEach(e=>{const n=nm(e);if(gs2[n])E(`Group or dataset name ${n} is used twice.`,e);gs2[n]=1});
 secs().forEach(s=>{const u=usable(s),w=inch(get(s,'Width'));if(w>u+.005){const r=Math.max(0,...bands(s).flatMap(([b])=>kids(kid(b,'ReportItems')).filter(isItem).map(e=>{const q=box(e);return Math.max(q.x,q.x+q.w)})));W(`Body is ${sz(w-u)} wider than the page has room for. Print and PDF get blank extra pages.`,null,r<=u+.005?['Trim body width',()=>{set(s,'Width',sz(Math.max(r,Math.min(u,w))));commit()}]:null)}
  bands(s).forEach(([b,l])=>{const H=inch(get(b,'Height'));const k=kids(kid(b,'ReportItems')).filter(isItem);k.forEach(e=>{const q=box(e);if(q.x+q.w>w+.01||q.y+q.h>H+.01)W(`${nm(e)} goes past the edge of the ${l.toLowerCase()}.`,e)});
   for(let i=0;i<k.length;i++)for(let j=i+1;j<k.length;j++){if(k[i].localName=='Line'||k[j].localName=='Line')continue;const a=box(k[i]),c=box(k[j]),t=.01;if(a.x+a.w>c.x+t&&c.x+c.w>a.x+t&&a.y+a.h>c.y+t&&c.y+c.h>a.y+t)W(`${nm(k[i])} and ${nm(k[j])} overlap. They move apart in web view.`,k[j])}})});
 const ds=datasets(),dn=new Set(ds.map(nm)),pn=new Map(params().map(p=>[nm(p).toLowerCase(),nm(p)]));
 textNodes().forEach(t=>{const own=ownerOf(t);if(t.data.trim()[0]=='='){const v=t.data;for(const m of v.matchAll(/Parameters!(\w+)/g))if(!pn.has(m[1].toLowerCase()))E(`Parameter ${m[1]} does not exist.`,own);
   if(/Fields!/.test(v)&&!/Lookup|LookupSet|MultiLookup/i.test(v)&&!/,\s*"/.test(v)){let d=own?.localName=='DataSet'?own:dsFor(t.parentNode);if(!d&&own&&isItem(own)&&ds.length==1)d=ds[0];if(d){const f=new Set(fieldsOf(d).map(x=>nm(x).toLowerCase()));for(const m of v.matchAll(/Fields!(\w+)/g))if(!f.has(m[1].toLowerCase()))E(`Field ${m[1]} is not in dataset ${nm(d)}.`,own)}}}});
 its.forEach(e=>{if(e.localName=='Tablix'){const d=get(e,'DataSetName');if(d&&!dn.has(d))E(`${nm(e)} uses dataset ${d}, which does not exist.`,e);if(!d&&ds.length>1&&!tablixOf(e.parentNode))E(`${nm(e)} has no dataset.`,e);
   if(kid(e,'TablixBody')){const c=colsOf(e).length;if(hLeaves(e,'col').length!=c||hLeaves(e,'row').length!=rowsOf(e).length||rowsOf(e).some(r=>cellsOf(r).length!=c))E(`${nm(e)}: rows, columns and cells do not match up.`,e)}}
  const g=get(e,'Visibility/ToggleItem');if(g&&!seen[g])E(`${nm(e)} is toggled by ${g}, which does not exist.`,e);
  if(e.localName=='Image'&&get(e,'Source')=='Embedded'){const v=get(e,'Value');if(v[0]!='='&&!kids(kid(root,'EmbeddedImages')).some(x=>nm(x)==v))E(`${nm(e)} uses image ${v||'(none)'}, which is not in the report.`,e)}});
 const src=new Set(kids(kid(root,'DataSources')).map(nm)),ref=new Set(all('DataSetName').map(e=>e.textContent)),txt=textNodes().filter(t=>t.data[0]=='=').map(t=>t.data).join('\n');
 ds.forEach(d=>{const s=get(d,'Query/DataSourceName');if(s&&!src.has(s))E(`Dataset ${nm(d)} uses data source ${s}, which does not exist.`,d);if(kid(d,'Query')&&(get(d,'Query/CommandType')||'Text')=='Text'){const c=get(d,'Query/CommandText');if(!c.trim())E(`Dataset ${nm(d)} has no query.`,d);const h=new Set(kids(at(d,'Query/QueryParameters')).map(p=>nm(p).toLowerCase()));if(c[0]!='=')sqlParams(c).filter(p=>!h.has(p.toLowerCase())).forEach(p=>E(`Dataset ${nm(d)}: ${p} is in the SQL but has no value set.`,d))}
  if(!ref.has(nm(d))&&!txt.includes('"'+nm(d)+'"')&&ds.length>1)W(`Dataset ${nm(d)} is not used. It may still run.`,d)});
 const ct=o.filter(x=>x.l).length;$('re-tChk').textContent=o.length?`Checks ${o.length}`:'Checks';$('re-tChk').classList.toggle('err',!!ct);
 $('re-pChk').replaceChildren(h('h3',{},o.length?`${ct} error${ct==1?'':'s'}, ${o.length-ct} warning${o.length-ct==1?'':'s'}`:'No problems found'),h('p',{className:'dim'},'Checks the file only. SQL and data run on your report server.'),...o.sort((a,b)=>b.l-a.l).map(x=>h('div',{className:'hit'},h('p',{},h('span',{className:x.l?'err':'dim'},x.l?'Error. ':'Warning. '),x.m),h('div',{className:'row'},x.e?h('button',{onclick:()=>goTo(x.e)},'Go'):null,x.f?h('button',{onclick:x.f[1]},x.f[0]):null))))};
let curTab='Props';const tab=n=>{curTab=n;$('re-main').classList.toggle('data',n=='Data');for(const k of ['Data','Props','Out','Find','Chk']){$('re-t'+k).setAttribute('aria-selected',k==n);if(k!='Data')$('re-p'+k).hidden=k!=n}};
for(const k of ['Data','Props','Out','Find','Chk'])$('re-t'+k).onclick=()=>tab(k);
let infoEl;const info=s=>{if(infoEl)infoEl.textContent=s};
const crumb=()=>{const a=[];let e=sel.k=='items'?sel.els[0]:sel.t||sel.el;const n=e;while(e&&e!=root){const q=e;if(isItem(e))a.unshift(h('button',{onclick:()=>pickE(q)},nm(e)));else if(/^(Body|PageHeader|PageFooter)$/.test(e.localName))a.unshift(h('button',{onclick:()=>pick({k:'band',el:q})},{Body:'Body',PageHeader:'Page header',PageFooter:'Page footer'}[e.localName]));e=e.parentNode}a.unshift(h('button',{onclick:()=>pick({k:'report'})},'Report'));
 infoEl=h('span',{className:'dim'},last!=saved?'Not saved':isSample?'Sample report, made-up data':'Saved');$('re-crumb').replaceChildren(...a.flatMap((x,i)=>i?['›',x]:[x]),infoEl)};
let sameSel=false,prevKey='',isSample=false;
const render=()=>{$('re-edit')?.remove();const k=JSON.stringify(packSel());sameSel=k==prevKey;prevKey=k;drawStage();props();dataPane();outline();checks();find();crumb();$('re-bUndo').disabled=!undo.length;$('re-bRedo').disabled=!redo.length;document.title=(last!=saved?'* ':'')+document.title.replace(/^\* /,'')};

/* ---------- files ---------- */
const load=(s,n,o={})=>{try{adopt(s)}catch(e){toast(e.message,7000);return false}
 const u=[...root.children].find(c=>c.localName=='ReportUnitType')?.textContent||'',w=get(secs()[0],'Width');unit=u=='Inch'?'in':u?'cm':/in$/.test(w)?'in':'cm';undo=[];redo=[];last=ser();saved=o.dirty?'':last;isSample=!!o.sample;$('re-fname').value=n;sel={k:'report'};lastSel=packSel();$('re-xmlw').hidden=true;stage.hidden=false;$('re-bXml').setAttribute('aria-pressed',false);stage.scrollTo(0,0);render();if(!o.quiet)draft();if(old())toast('Old 2005 report format. You can move items and edit data. Use XML for the rest.',6000);return true};
const readFile=async f=>{const b=new Uint8Array(await f.arrayBuffer());let t;if(b[0]==0xff&&b[1]==0xfe)t=new TextDecoder('utf-16le').decode(b);else if(b[0]==0xfe&&b[1]==0xff)t=new TextDecoder('utf-16be').decode(b);else t=new TextDecoder().decode(b);const c=/\r\n/.test(t),m=b[0]==0xef&&b[1]==0xbb;t=t.replace(/^﻿/,'').replace(/^\s*<\?xml[^>]*\?>/,'');if(load(t,f.name.replace(/\.(xml|txt)$/i,''))){crlf=c;bom=m;return true}};
const guard=f=>{if(last!=saved&&undo.length)open('Report not saved',[h('p',{},'Changes to '+$('re-fname').value+' will be lost.')],()=>{setTimeout(f)},'Go on');else f()};
$('re-bOpen').onclick=()=>guard(async()=>{if(!window.claude&&window.showOpenFilePicker)try{const [x]=await showOpenFilePicker({types:[{description:'SSRS report',accept:{'application/xml':['.rdl','.rdlc','.xml']}}]});if(await readFile(await x.getFile()))handle=x;return}catch(e){if(e.name=='AbortError')return}$('re-file').value='';$('re-file').click()});
$('re-file').onchange=e=>{if(e.target.files[0]){handle=null;readFile(e.target.files[0])}};
on(window,'dragover',e=>e.preventDefault());on(window,'dragend',()=>fieldDrag=null);on(window,'drop',e=>{e.preventDefault();const f=e.dataTransfer.files[0];if(f)guard(()=>{handle=null;readFile(f)})});
$('re-bNew').onclick=()=>guard(()=>{handle=null;crlf=true;bom=false;load(BLANK(),'New report.rdl')});
const out=()=>{const s=crlf?last.replace(/\n/g,'\r\n'):last;return (bom?'﻿':'')+s};
const fn=()=>{let n=$('re-fname').value.trim().replace(/[\\/:*?"<>|]/g,'_')||'Report';return /\.rdlc?$/i.test(n)?n:n+'.rdl'};
const crc=b=>{let c=-1;for(const x of b){c^=x;for(let k=0;k<8;k++)c=c>>>1^(c&1?0xedb88320:0)}return ~c>>>0};
const zip=(name,txt)=>{const E=new TextEncoder,n=E.encode(name),d=E.encode(txt),t=new Date,c=crc(d),tm=t.getHours()<<11|t.getMinutes()<<5|t.getSeconds()>>1,dt=t.getFullYear()-1980<<9|t.getMonth()+1<<5|t.getDate(),le=(...a)=>a.flatMap(([v,k])=>Array.from({length:k},(_,i)=>v>>>8*i&255));
 const com=[[20,2],[0x800,2],[0,2],[tm,2],[dt,2],[c,4],[d.length,4],[d.length,4],[n.length,2],[0,2]],L=le([0x04034b50,4],...com),C=le([0x02014b50,4],[20,2],...com,[0,2],[0,2],[0,2],[0,4],[0,4]),o=L.length+n.length+d.length,E2=le([0x06054b50,4],[0,2],[0,2],[1,2],[1,2],[C.length+n.length,4],[o,4],[0,2]);return new Blob([new Uint8Array(L),n,d,new Uint8Array(C),n,new Uint8Array(E2)],{type:'application/zip'})};
let dl=null;window.claude?.use?.('downloads').then(x=>dl=x).catch(()=>{});
const didSave=m=>{saved=last;isSample=false;draft();render();toast(m,5000)};
const xmlOk=()=>$('re-xmlw').hidden||applyXml();
const save=async()=>{document.activeElement?.blur?.();if(!xmlOk())return;const n=fn(),s=out();try{
 if(window.claude){if(!dl)return toast('Saving is not ready in this view. Use Copy XML and paste into a .rdl file.',7000);await dl.save({filename:n.replace(/\.rdlc?$/i,'')+'.zip',data:zip(n,s)});return didSave('Saved as a zip. Your '+n+' is inside.')}
 if(window.showSaveFilePicker){try{if(!handle||handle.name!=n)handle=await showSaveFilePicker({suggestedName:n,types:[{description:'SSRS report',accept:{'application/xml':['.rdl','.rdlc']}}]});const w=await handle.createWritable();await w.write(s);await w.close();$('re-fname').value=handle.name;return didSave('Saved '+handle.name)}catch(e){if(e.name=='AbortError')return;handle=null}}
 const a=h('a',{href:URL.createObjectURL(new Blob([s],{type:'application/xml'})),download:n});document.body.append(a);a.click();a.remove();didSave('Downloaded '+n)
 }catch(e){toast(e?.code=='declined'?'Save cancelled.':'Could not save here. Use Copy XML and paste into a .rdl file.',6000)}};
$('re-bSave').onclick=save;
$('re-bCopy').onclick=async()=>{if(!xmlOk())return;try{await navigator.clipboard.writeText(last);toast('XML copied. Paste into a text file and name it '+fn())}catch{toXml();$('re-xml').select();toast('Press Ctrl+C to copy.')}};
$('re-fname').onchange=draft;

/* ---------- XML view ---------- */
const toXml=()=>{const e=sel.k=='items'?sel.els[0]:sel.t;$('re-xml').value=last;$('re-xmlw').hidden=false;stage.hidden=true;$('re-bXml').setAttribute('aria-pressed',true);$('re-xMsg').textContent='';const t=$('re-xml');t.focus();const i=e?last.indexOf(`<${e.localName} Name="${nm(e)}"`):0,q=Math.max(0,i);t.setSelectionRange(q,i>0?last.indexOf('>',q)+1:0);t.scrollTop=(last.slice(0,q).split('\n').length-4)*19.5};
const applyXml=()=>{const v=$('re-xml').value;if(v==last)return true;try{parse(v)}catch(e){$('re-xMsg').textContent=e.message;const m=/line (\d+) at column (\d+)/.exec(e.message);if(m){const a=v.split('\n').slice(0,m[1]-1).join('\n').length+ +m[2];$('re-xml').focus();$('re-xml').setSelectionRange(a,a+1);$('re-xml').scrollTop=(m[1]-6)*19.5}return false}
 adopt(v);sel={k:'report'};commit();$('re-xml').value=last;$('re-xMsg').textContent='Applied.';return true};
$('re-xApply').onclick=applyXml;$('re-bXml').onclick=()=>{if($('re-xmlw').hidden)toXml();else if(applyXml()){$('re-xmlw').hidden=true;stage.hidden=false;$('re-bXml').setAttribute('aria-pressed',false);render()}};
$('re-xml').oninput=()=>$('re-xMsg').textContent='Changed. Apply to check it.';
$('re-xml').onkeyup=$('re-xml').onclick=()=>{const t=$('re-xml'),s=t.value.slice(0,t.selectionStart).split('\n');info(`Line ${s.length}, column ${s.at(-1).length+1}`)};

/* ---------- wiring ---------- */
$('re-bUndo').onclick=()=>hist(undo,redo);$('re-bRedo').onclick=()=>hist(redo,undo);
host.querySelectorAll('[data-add]').forEach(b=>b.onclick=()=>{if(!$('re-xmlw').hidden)$('re-bXml').click();setArm(arm==b.dataset.add?null:b.dataset.add)});
$('re-zoom').onchange=$('re-showEx').onchange=render;$('re-fq').oninput=$('re-fc').onchange=find;
[...$('re-zoom').options].slice(1).forEach(o=>{o.value=o.textContent;o.textContent=o.value*100+'%'});
$('re-fa').onclick=()=>{const n=swap(rx(),()=>$('re-fr').value);commit();toast(`Replaced in ${n} place${n==1?'':'s'}.`)};
on(window,'keydown',e=>{const c=e.ctrlKey||e.metaKey,k=e.key.toLowerCase();if(c&&k=='s'){e.preventDefault();save();return}if(c&&k=='o'){e.preventDefault();$('re-bOpen').click();return}if(dlg.open||/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)||!$('re-xmlw').hidden)return;
 const T=els().filter(x=>x.localName=='Textbox');const ok=()=>e.preventDefault();
 if(c&&k=='z'){ok();hist(e.shiftKey?redo:undo,e.shiftKey?undo:redo)}else if(c&&k=='y'){ok();hist(redo,undo)}else if(c&&k=='c'){if(!getSelection().toString())copy()}else if(c&&k=='x'){copy();del()}else if(c&&k=='v'){ok();paste()}else if(c&&k=='d'){ok();actions().find(a=>a[0]=='Duplicate')?.[1]()}
 else if(c&&k=='f'){ok();tab('Find');$('re-fq').focus()}else if(c&&k=='a'){ok();pick({k:'items',els:kids(kid(kid(secs()[0],'Body'),'ReportItems')).filter(isItem)});if(!els().length)pick({k:'report'})}
 else if(c&&'biu'.includes(k)&&T.length){ok();tog(T,...{b:['FontWeight','Bold'],i:['FontStyle','Italic'],u:['TextDecoration','Underline']}[k])}
 else if(k=='escape'){if(arm)return setArm(null);const q=sel.t||(els()[0]&&parentItem(els()[0]));q?isItem(q)?pickE(q):pick({k:'band',el:q}):pick({k:'report'})}
 else if(e.target!=stage&&e.target!=document.body)return;
 else if(k=='delete'||k=='backspace'){ok();del()}else if((k=='f2'||k=='enter')&&T.length==1){ok();inline(T[0])}
 else if(k.startsWith('arrow')&&els().length){ok();const dx=k=='arrowleft'?-1:k=='arrowright'?1:0,dy=k=='arrowup'?-1:k=='arrowdown'?1:0;if(inCell(els()[0])){step1(els()[0],dy,dx);return}const s=step()*(e.altKey?.1:1);els().filter(x=>!inCell(x)).forEach(x=>{const b=box(x);if(e.shiftKey){if(x.localName!='Tablix'){if(dx)set(x,'Width',sz(Math.max(.02,b.w+dx*s)));if(dy)set(x,'Height',sz(Math.max(.02,b.h+dy*s)))}}else{if(dx)set(x,'Left',sz(Math.max(0,b.x+dx*s)));if(dy)set(x,'Top',sz(Math.max(0,b.y+dy*s)))}grow(x)});commit()}});
on(window,'resize',()=>{if($('re-zoom').value=='0'&&!$('re-edit'))drawStage()});
on(window,'beforeunload',e=>{if(!window.claude&&last!=saved&&undo.length)e.preventDefault()});
tab('Props');
let kept=null;try{kept=JSON.parse(localStorage.getItem('rdl-draft'))}catch{}
const boot=d=>{const k=d?.x?d:kept;if(k?.x&&k.s&&load(k.x,k.n||'Report.rdl',{dirty:true,quiet:true})){toast('Your last unsaved work is back.');return}load(sample(),'Learner attendance.rdl',{sample:true,quiet:true});const t=all('Tablix')[0];if(innerWidth<760)$('re-zoom').value='0';pick({k:'items',els:[inner(cellsOf(rowsOf(t)[1])[0])]})};
const hot=window.claude?.hot;hot?.snapshot?.(()=>({x:last,n:$('re-fname').value,s:last!=saved}));hot?.ready?hot.ready(boot):boot(hot?.data);
return { stop: () => { clearTimeout(dT); clearTimeout(tT); try { $('re-toast').hidePopover(); } catch {} try { if (dlg.open) dlg.close(); } catch {} } };
}
