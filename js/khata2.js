// Updated features (Asha Inam Plastic Industry):
// 1) Editable Multi-Level Units on Dashboard & Products: Unit 1 (e.g. Dozen/Pieces/Column/Bundle/Shopper + editable pcs) and Unit 2 (e.g. Box/Nag/Bundle/Shopper + editable units/box), with full Pieces / Unit 1 / Unit 2 stock breakdown on Main Dashboard.
// 2) Unified Granules & Production: KG-per-piece input that auto-multiplies by Pieces Made to show Total KG Used, Cost/piece, Total New Stock Cost, and adds produced pieces directly to Dashboard stock (excluded from Dashboard Profit/Loss).
// 3) Sales & Loans Given/Taken: Supports Previous Balances (پچھلے بقایا جات) and Cash Loans, synced directly to Main Dashboard (repayments auto-deduct) and automatically displayed inside each Customer's tab & ledger.
// 4) Expenses connected directly to Main Dashboard (Today & Total Expenses + Net Profit after Expenses).
// 5) Multi-Product Sales with Handwritten QR Receipt (A4 + Thermal) and Product Delete button preserved intact.

const r3=n=>Math.round((+n+Number.EPSILON)*1000)/1000;
const nP=p=>+p.nug_pieces||1,cN=p=>p.cost_nug!=null?+p.cost_nug:+p.buy_price*nP(p),sN=p=>p.sell_nug!=null?+p.sell_nug:+p.sell_price*nP(p);
const pl2=v=>`<b class="${v<0?'neg':'pos'}">${v<0?L('Loss','نقصان'):L('Profit','منافع')} ${fmt(Math.abs(v))}</b>`;
const mdl=h=>{const m=$('#modal');m.hidden=false;m.innerHTML=`<div class=card>${h}</div>`};
const cancelBtn=()=>`<button type=button class="btn alt" data-act=close>${L('Cancel','منسوخ')}</button>`;
const prod1=async id=>(await sb.from('products').select('*').eq('id',id).single()).data;

// Additional icons for picture products
Object.assign(ICON,{Water:'🚰',Insulated:'🚰',HDPE:'🛢️',Jerry:'🛢️',Tub:'🛁',Lota:'🪣',Bucket:'🪣',Mug:'🪣'});

// ---------- Editable Multi-Level Packaging Units (Unit 1 e.g. Dozen + Unit 2 e.g. Box/Nag)
const U1_PRESETS=['Dozen','Pieces','Column','Bundle','Shopper'];
const U2_PRESETS=['Box','Nag','Bundle','Shopper','Carton'];
function getSavedUnitsMap(){try{return JSON.parse(localStorage.prodUnits||'{}')}catch(_){return{}}}
function saveUnitsLocal(id,obj){try{const m=getSavedUnitsMap();m[id]=obj;localStorage.prodUnits=JSON.stringify(m)}catch(_){}}
function getUnits(p){
 const loc=getSavedUnitsMap()[p.id]||{};
 const u1Name=(p.unit1_name||loc.u1Name||'Dozen').trim()||'Dozen';
 const u1Pcs=Math.max(1,+(p.unit1_pcs||loc.u1Pcs||12)||12);
 const u2Name=(p.unit2_name||loc.u2Name||'Box').trim()||'Box';
 const defU2=p.nug_pieces&&p.nug_pieces>=u1Pcs?r2(p.nug_pieces/u1Pcs):1;
 const u2Units=Math.max(0.01,+(p.unit2_units||loc.u2Units||defU2)||1);
 const boxPcs=r2(u1Pcs*u2Units);
 return{u1Name,u1Pcs,u2Name,u2Units,boxPcs};
}
function stockBreakdownHtml(p){
 const u=getUnits(p),st=+p.stock||0;
 const u1Count=r2(st/u.u1Pcs),u2Count=r2(st/u.boxPcs);
 return `<span class=muted>${L('Stock','اسٹاک')}: <b>${fmt(st)}</b> ${L('pcs','پیس')}</span> ${st<=p.min_stock?`<span class="badge low">${L('Low','کم')}</span>`:''}`
  +`<div class="muted" style="font-size:.78rem;margin-top:2px;line-height:1.35">`
  +`📦 <b>${fmt(u1Count)}</b> ${esc(u.u1Name)} <small>(${fmt(u.u1Pcs)}/ea)</small> · `
  +`<b>${fmt(u2Count)}</b> ${esc(u.u2Name)} <small>(${fmt(u.u2Units)} ${esc(u.u1Name)})</small>`
  +`</div>`;
}
const pcard2=p=>`<a class=pcard id=p${p.id} href="#/product/${p.id}"><div class=pimg style="${p.image_url?`background-image:url('${esc(p.image_url)}')`:''}">${p.image_url?'':ICON[p.name_en.split(' ')[0]]||'📦'}</div><div><b>${esc(lang==='ur'?p.name_ur||p.name_en:p.name_en)}</b><br>${stockBreakdownHtml(p)}<span class="muted pm">${L('Cost','لاگت')} ${fmt(p.buy_price)} → ${L('Sell','فروخت')} ${fmt(p.sell_price)}</span></div></a>`;

// ---------- Navigation Adjustment:
// 1. Merge 'granules' + 'production' into ONE 'granules' ("Granules & Production")
// 2. Remove separate 'receipts' tab (Receipts are generated strictly inside Sales section)
(function adjustNav(){
 const gIdx=NAV.findIndex(x=>x[0]==='granules');
 if(gIdx!==-1)NAV[gIdx]=['granules','Granules & Production','گرینیولز اور پیداوار','🧱'];
 const pIdx=NAV.findIndex(x=>x[0]==='production');
 if(pIdx!==-1)NAV.splice(pIdx,1);
 const rIdx=NAV.findIndex(x=>x[0]==='receipts');
 if(rIdx!==-1)NAV.splice(rIdx,1);
})();

// ---------- Payment methods: Cash, Bank, Easypaisa, JazzCash, UPaisa + any wallet added with the + option
const DEFM=[['cash','Cash · نقد'],['bank','Bank · بینک'],['easypaisa','Easypaisa · ایزی پیسہ'],['jazzcash','JazzCash · جیز کیش'],['upaisa','UPaisa · یو پیسہ']];
const setM=l=>{METHOD.length=0;l.forEach(x=>METHOD.push(x));METHOD.push(['__new','＋ '+'Add new wallet…'])};
setM(DEFM);
async function loadPM(){try{const{data,error}=await sb.from('payment_methods').select('*').order('sort').order('code');if(!error&&data&&data.length)setM(data.filter(x=>x.active).map(x=>[x.code,x.name]))}catch(e){}}
const _enter=enter;enter=async()=>{await loadPM();return _enter()};
H.addwallet=()=>mdl(`<h3>＋ ${L('New payment method / wallet','نیا طریقہ / والٹ')}</h3><form data-act=savewallet><div class=form2>${fld('n',L('Name','نام'),'text','','required')}${fld('det',L('Details (number / account, optional)','تفصیل (نمبر، اختیاری)'),'text')}</div><button class=btn>${L('Save','محفوظ کریں')}</button> ${cancelBtn()}</form>`);
H.savewallet=async d=>{await rpc('add_payment_method',{p_name:d.n.trim(),p_details:d.det||null});await loadPM();H.close();toast('✔');route()};
document.addEventListener('change',e=>{const t=e.target;if(t.tagName==='SELECT'&&t.value==='__new'){t.selectedIndex=0;H.addwallet()}
 if(t.name==='product'&&t.closest&&t.closest('form[data-act=trade]'))t.closest('form').querySelectorAll('[data-act=ecost],[data-act=esell]').forEach(b=>b.dataset.id=t.value)});
const _cash=V.cash;V.cash=async(...a)=>{const h=await _cash(...a),[Pay,E,LP,LN]=await Promise.all(['payments','expenses','loan_payments','loans'].map(t=>all(t))),k={};LN.forEach(l=>k[l.id]=l.kind);
 const bal=m=>{const f=x=>x.method===m;return r2(sum(Pay.filter(x=>x.dir==='in'&&f(x)),x=>x.amount)+sum(LN.filter(x=>x.kind==='taken'&&f(x)),x=>x.amount)+sum(LP.filter(x=>k[x.loan_id]==='given'&&f(x)),x=>x.amount)-sum(Pay.filter(x=>x.dir==='out'&&f(x)),x=>x.amount)-sum(E.filter(f),x=>x.amount)-sum(LN.filter(x=>x.kind==='given'&&f(x)),x=>x.amount)-sum(LP.filter(x=>k[x.loan_id]==='taken'&&f(x)),x=>x.amount))};
 return h+`<h3>${L('Mobile wallets & other methods (each has its own balance)','موبائل والٹس (ہر ایک کا الگ بیلنس)')}</h3>`+stats(METHOD.filter(m=>!['cash','bank','__new'].includes(m[0])).map(m=>[m[1],bal(m[0])]))+`<p><button class=btn data-act=addwallet>＋ ${L('Add payment method','نیا طریقہ شامل کریں')}</button></p>`};

// ---------- Cost / Sell / Units / Delete Product buttons on Products & Stock and Product Page
const costSellDel=id=>` <button type=button class="btn sm alt" data-act=ecost data-id=${id}>✏️ ${L('Cost','لاگت')}</button> <button type=button class="btn sm alt" data-act=esell data-id=${id}>✏️ ${L('Sell','فروخت')}</button> <button type=button class="btn sm alt" data-act=erule data-id=${id}>⚙️ ${L('Units','یونٹس')}</button> <button type=button class="btn sm alt" data-act=delprod data-id=${id} title="${L('Delete product','پروڈکٹ حذف کریں')}">🗑️ ${L('Delete','حذف')}</button>`;
V.products=async a=>{const PR=await all('products');post=()=>a&&$('#p'+a)?.scrollIntoView({block:'center'});
 return`<h2>${L('Products & Stock','مصنوعات و اسٹاک')}</h2><p class=muted>${L('Cost, Selling price, and custom Units (Dozen / Box / Nag) can be edited per product.','لاگت، فروخت قیمت اور یونٹس (درجن / باکس / نگ) ہر پروڈکٹ کے لیے تبدیل کیے جا سکتے ہیں۔')}</p><form class=card data-act=addprod><h3>＋ ${L('New product','نیا پروڈکٹ')}</h3><div class=form2>${fld('name_en','Name (English)','text','','required')}${fld('name_ur','نام (اردو)')}${fld('sell','Selling price · فروخت قیمت','number',0,'min=0 step=any')}${fld('min','Low-stock alert · کم اسٹاک حد','number',100,'min=0')}<label>${L('Picture (optional)','تصویر (اختیاری)')}<input type=file name=photo accept="image/*"></label></div><button class=btn>＋ ${L('Add product','پروڈکٹ شامل کریں')}</button></form><div class="pgrid wide">${PR.map(p=>`<div class=card style="padding:0;${a==p.id?'outline:2px solid var(--pri)':''}">${pcard2(p)}<div style="padding:0 10px 10px"><button class="btn sm alt" data-act=editp data-id=${p.id}>✏️ ${L('Edit','ترمیم')}</button> <button class="btn sm alt" data-act=adj data-id=${p.id}>± ${L('Stock adjust','اسٹاک ایڈجسٹ')}</button>${costSellDel(p.id)}</div></div>`).join('')}</div>`};
const _vprod=V.product;
V.product=async(...a)=>(await _vprod(...a)).replace(/(data-act=adj data-id=(\d+)>[^<]*<\/button>)/g,(m,x,id)=>x+costSellDel(id));

// Delete newly added / custom product handler
H.delprod=async d=>{
 const p=await prod1(d.id);if(!p)return;
 mdl(`<form data-act=delprodform data-id=${p.id}><h3 class=neg>🗑️ ${L('Delete Product','پروڈکٹ حذف کریں')}: ${esc(p.name_en)}</h3><p>${L('Are you sure you want to delete this product? (Products with no sales history can be removed immediately, or enter password if required).','کیا آپ واقعی اس پروڈکٹ کو حذف کرنا چاہتے ہیں؟')}</p>${fld('reason',L('Reason (optional)','وجہ'),'text','Removed product')}${fld('password',L('Password (if required)','پاس ورڈ'),'password','')}<button class=btn style="background:linear-gradient(180deg,#ff8a7e,var(--bad));color:#fff;text-shadow:none">🗑️ ${L('Delete Product','حذف کریں')}</button> ${cancelBtn()}</form>`);
};
H.delprodform=async(d,f)=>{
 const id=+f.dataset.id;
 try{
  const{error}=await sb.from('products').delete().eq('id',id);
  if(error){
   await rpc('delete_entry',{p_table:'products',p_id:id,p_password:d.password||'',p_reason:d.reason||'Deleted product'});
  }
  H.close();toast('✔ '+L('Product deleted','پروڈکٹ حذف ہو گیا'));location.hash='#/products';route();
 }catch(e){toast('⚠ '+(e.message||'Cannot delete product with existing sales records'))}
};

// ============================================================================
// MAIN DASHBOARD — Connected to:
// 1) Multi-Level Editable Units & Stock Breakdown (Pieces / Unit 1 / Unit 2)
// 2) Loans Given & Taken (Remaining balances auto-deduct on repayment)
// 3) Expenses (Today & Total Expenses + Net Profit after Expenses)
// (Granules strictly excluded from Dashboard Profit/Loss!)
// ============================================================================
V.dash=async()=>{
 const[S,P,Pay,E,LP,LN,LS,B,PR]=await Promise.all(['sales','purchases','payments','expenses','loan_payments','loans','loan_status','party_balance','products'].map(t=>all(t)));
 const d=today(),ts=S.filter(x=>x.d===d),kind={};LN.forEach(l=>kind[l.id]=l.kind);
 const gpToday=sum(ts,x=>x.qty*(x.unit_price-x.unit_cost)),exToday=sum(E.filter(x=>x.d===d),x=>x.amount),netToday=r2(gpToday-exToday);
 const gpAll=sum(S,x=>x.qty*(x.unit_price-x.unit_cost)),exAll=sum(E,x=>x.amount),netAll=r2(gpAll-exAll);
 const monthStart=iso(new Date(new Date().getFullYear(),new Date().getMonth(),1));
 const exMonth=sum(E.filter(x=>x.d>=monthStart),x=>x.amount);
 const lpToday=k=>sum(LP.filter(x=>x.d===d&&kind[x.loan_id]===k),x=>x.amount);
 const loanGivenRem=sum(LS.filter(x=>x.kind==='given'),x=>x.remaining);
 const loanGivenPaid=sum(LS.filter(x=>x.kind==='given'),x=>x.paid);
 const loanTakenRem=sum(LS.filter(x=>x.kind==='taken'),x=>x.remaining);
 const custGoodsDue=sum(B.filter(x=>x.kind==='customer'&&x.balance>0),x=>x.balance);
 const suppDue=sum(B.filter(x=>x.kind==='supplier'&&x.balance>0),x=>x.balance);
 const days=[...Array(14)].map((_,i)=>iso(new Date(Date.now()-(13-i)*864e5)));
 const byP=PR.map(p=>S.filter(s=>s.product_id===p.id));
 post=()=>{chart('c1','line',days.map(x=>x.slice(5)),[{label:L('Daily sales','روزانہ فروخت'),data:days.map(x=>sum(S.filter(s=>s.d===x),s=>s.total))}]);chart('c2','bar',PR.map(p=>p.name_en),[{label:L('Sales by product','مصنوعات کی فروخت'),data:byP.map(a=>sum(a,s=>s.total))}])};

 return`<h2>${L('Dashboard','ڈیش بورڈ')} · ${d}</h2>`
 +tip(
  'Each product card shows Stock in Pieces + your custom Unit 1 (e.g. Dozen) + Unit 2 (e.g. Box/Nag). Loans Given/Taken & Expenses are synced live here—repayments deduct automatically.',
  'ہر پروڈکٹ کارڈ پر اسٹاک پیسز، درجن (یونٹ 1) اور باکس/نگ (یونٹ 2) تینوں میں نظر آتا ہے۔ قرضے (بقایا جات) اور اخراجات براہِ راست یہاں جڑے ہیں—قرض کی ادائیگی پر بقایا خودکار کم ہو جاتا ہے۔'
 )
 +stats([
  [L('Today sales','آج کی فروخت'),sum(ts,x=>x.total)],
  [L('Today purchases','آج کی خریداری'),sum(P.filter(x=>x.d===d),x=>x.total)],
  [L('Collected today','آج کی وصولی'),sum(Pay.filter(x=>x.d===d&&x.dir==='in'),x=>x.amount)],
  [L('Paid out today','آج کی ادائیگی'),sum(Pay.filter(x=>x.d===d&&x.dir==='out'),x=>x.amount)],
  [L('Today expenses','آج کے اخراجات'),exToday,'neg'],
  [L('Total expenses (All)','کل اخراجات'),exAll,'neg'],
  [netToday>=0?L('Today net profit','آج کا خالص منافع'):L('Today net loss','آج کا نقصان'),Math.abs(netToday),netToday>=0?'pos':'neg'],
  [netAll>=0?L('Net profit after expenses','اخراجات کے بعد کل منافع'):L('Net loss after expenses','اخراجات کے بعد نقصان'),Math.abs(netAll),netAll>=0?'pos':'neg'],
  [L('Loans given (Remaining)','دیا گیا قرض (باقی)'),loanGivenRem,loanGivenRem>0?'neg':'pos'],
  [L('Loan repayments received','وصول شدہ قرض'),loanGivenPaid,'pos'],
  [L('Loans taken (Remaining)','لیا گیا قرض (باقی)'),loanTakenRem,loanTakenRem>0?'neg':'pos'],
  [L('Customers owe (Goods)','گاہکوں کا سامان بقایا'),custGoodsDue],
  [L('We owe suppliers','سپلائرز کا بقایا'),suppDue],
  [L('Stock value','اسٹاک کی مالیت'),sum(PR,p=>p.stock*p.buy_price)],
  [L('This month expenses','اس مہینے کے اخراجات'),exMonth,'neg'],
  [L('Loan recovered today','آج قرض وصولی'),lpToday('given'),'pos']
 ])
 +`<div style="margin:6px 0 14px;display:flex;gap:8px;flex-wrap:wrap">
    <a class="btn sm alt" style="text-decoration:none" href="#/given">💸 ${L('Manage Loans Given / Previous Balances','قرض دیا / پچھلے بقایا جات')}</a>
    <a class="btn sm alt" style="text-decoration:none" href="#/taken">🏦 ${L('Manage Loans Taken','قرض لیا')}</a>
    <a class="btn sm alt" style="text-decoration:none" href="#/expenses">🧮 ${L('Add / View Expenses','اخراجات درج کریں')}</a>
    <a class="btn sm alt" style="text-decoration:none" href="#/customers">👥 ${L('Customers & Loan Balances','گاہک اور قرض حساب')}</a>
   </div>`
 +`${window.priceBlock?priceBlock(PR,S,E):''}`
 +`<h3>📦 ${L('Product Stock Overview (Pieces · Unit 1 · Unit 2)','مصنوعات کا اسٹاک (پیسز · درجن · باکس/نگ)')}</h3>`
 +`<div class=pgrid>${PR.map(p=>pcard2(p)).join('')}</div>`
 +`<div class=card style="margin-top:16px"><canvas id=c1></canvas></div><div class=card><canvas id=c2></canvas></div>`;
};

// ---------- Dashboard: Product Prices & Editable Units Table + Daily Profit/Loss (with Expenses, Granules excluded)
window.priceBlock=(PR,S,E=[])=>{
 const rows=PR.map(p=>{
  const u=getUnits(p),st=+p.stock||0;
  const cPc=+p.buy_price||0,sPc=+p.sell_price||0;
  const cU1=r2(cPc*u.u1Pcs),sU1=r2(sPc*u.u1Pcs);
  const cU2=r2(cPc*u.boxPcs),sU2=r2(sPc*u.boxPcs);
  return tr([
   `<b>${esc(p.name_en)}</b><br><span class=muted>${fmt(st)} pcs = ${fmt(r2(st/u.u1Pcs))} ${esc(u.u1Name)} = ${fmt(r2(st/u.boxPcs))} ${esc(u.u2Name)}</span>`,
   `<b>${esc(u.u1Name)}</b><br><span class=muted>${fmt(u.u1Pcs)} pcs</span>`,
   `<b>${esc(u.u2Name)}</b><br><span class=muted>${fmt(u.u2Units)} ${esc(u.u1Name)} (${fmt(u.boxPcs)} pcs)</span>`,
   `<b>${fmt(cPc)}</b><br><span class=muted>${fmt(cU1)}/${esc(u.u1Name)}</span>`,
   `<b>${fmt(sPc)}</b><br><span class=muted>${fmt(sU1)}/${esc(u.u1Name)}</span>`,
   fmt(cU2),
   fmt(sU2),
   pl2(r2(sPc-cPc)),
   `<button class="btn sm alt" data-act=ecost data-id=${p.id}>✏️ ${L('Cost','لاگت')}</button> <button class="btn sm alt" data-act=esell data-id=${p.id}>✏️ ${L('Sell','فروخت')}</button> <button class="btn sm" data-act=erule data-id=${p.id}>⚙️ ${L('Units / نگ','یونٹس / نگ')}</button>`
  ]);
 });
 const dr=[...Array(14)].map((_,i)=>iso(new Date(Date.now()-i*864e5))).map(d=>{
  const a=S.filter(x=>x.d===d),r=sum(a,x=>x.total),c=sum(a,x=>x.qty*x.unit_cost),ex=sum(E.filter(x=>x.d===d),x=>x.amount);
  const net=r2(r-c-ex);
  return tr([d,fmt(r),fmt(c),ex?`<span class=neg>${fmt(ex)}</span>`:'-',a.length||ex?pl2(net):'-']);
 });
 return `<h3>${L('Product Prices & Editable Units (Pieces · Dozen/Unit 1 · Box/Nag)','پروڈکٹ قیمتیں اور ایڈیٹیبل یونٹس (پیسز · درجن · باکس/نگ)')}</h3>`
  +tbl([L('Product & Stock','پروڈکٹ اور اسٹاک'),L('Unit 1 (Editable)','یونٹ 1 (درجن وغیرہ)'),L('Unit 2 (Editable)','یونٹ 2 (باکس/نگ)'),L('Cost / pc','لاگت / پیس'),L('Sell / pc','فروخت / پیس'),L('Cost / Unit 2','لاگت / باکس'),L('Sell / Unit 2','فروخت / باکس'),L('Profit / pc','منافع / پیس'),''],rows)
  +`<h3>${L('Daily Net Profit / Loss (Last 14 Days — Includes Expenses, Granules Excluded)','روزانہ خالص منافع / نقصان (14 دن — اخراجات شامل، گرینیولز شامل نہیں)')}</h3>`
  +tbl([L('Date','تاریخ'),L('Sales','فروخت'),L('Cost','لاگت'),L('Expenses','اخراجات'),L('Net Result','خالص نتیجہ')],dr);
};

const priceModal=async(d,k)=>{
 const p=await prod1(d.id);if(!p)return toast('⚠ '+L('Product not found','پروڈکٹ نہیں ملا'));
 const u=getUnits(p),cBox=r2((+p.buy_price||0)*u.boxPcs),sBox=r2((+p.sell_price||0)*u.boxPcs);
 mdl(`<h3>${esc(p.name_en)}: ${k==='cost'?L('Cost price','لاگت'):L('Selling price','فروخت قیمت')}</h3><form data-act=saveprice data-id=${p.id} data-k=${k}><div class=form2>${fld('d',L('Effective from','سے نافذ'),'date',today())}${sel('u',L('Price is per','قیمت فی'),[['piece',L('Piece · پیس','پیس')],['u1',`${u.u1Name} (${u.u1Pcs} pcs)`],['u2',`${u.u2Name} (${u.boxPcs} pcs)`]])}${fld('v',L('Price (Rs)','قیمت (روپے)'),'number',k==='cost'?p.buy_price:p.sell_price,'min=0 step=any required')}</div><button class=btn>${L('Save','محفوظ کریں')}</button> ${cancelBtn()}</form>`);
};
H.ecost=d=>priceModal(d,'cost');H.esell=d=>priceModal(d,'sell');
H.saveprice=async(d,f)=>{
 const p=await prod1(f.dataset.id),u=getUnits(p),k=f.dataset.k;
 const perPc=d.u==='u1'?(+d.v/u.u1Pcs):d.u==='u2'?(+d.v/u.boxPcs):+d.v;
 const nugP=nP(p),v=r2(perPc*nugP);
 await rpc('set_product_price',{p_product:p.id,p_date:d.d,p_cost_nug:k==='cost'?v:cN(p),p_sell_nug:k==='sell'?v:sN(p),p_by:ME});
 H.close();toast('✔');route();
};

// Editable Units Modal (Unit 1 e.g. Dozen/Column/Bundle + Unit 2 e.g. Box/Nag/Shopper)
H.erule=async d=>{
 const p=await prod1(d.id);if(!p)return;
 const u=getUnits(p);
 const u1Opts=[...new Set([...U1_PRESETS,u.u1Name])].map(x=>`<option value="${esc(x)}" ${x===u.u1Name?'selected':''}>${esc(x)}</option>`).join('');
 const u2Opts=[...new Set([...U2_PRESETS,u.u2Name])].map(x=>`<option value="${esc(x)}" ${x===u.u2Name?'selected':''}>${esc(x)}</option>`).join('');
 mdl(`<h3>⚙️ ${esc(p.name_en)} — ${L('Editable Units (Dozen / Box / Nag)','ایڈیٹیبل یونٹس (درجن / باکس / نگ)')}</h3>
  <form data-act=saverule data-id=${p.id} id="unitEditForm" data-stock="${+p.stock||0}">
   <div class=form2>
    <label>${L('Unit 1 Preset (Quick Pick)','یونٹ 1 منتخب کریں')}
     <select id="u1Preset">${u1Opts}</select>
    </label>
    ${fld('u1name',L('Unit 1 Name (Editable — e.g. Dozen, Column, Pieces)','یونٹ 1 کا نام (خود لکھیں)'),'text',u.u1Name,'required id="u1NameInp"')}
    ${fld('u1pcs',L('Pieces per Unit 1 (e.g. 12 pcs / Dozen)','ایک یونٹ 1 میں پیسز (مثلاً 12)'),'number',u.u1Pcs,'min=1 step=1 required id="u1PcsInp"')}
    <label>${L('Unit 2 Preset (Quick Pick)','یونٹ 2 منتخب کریں')}
     <select id="u2Preset">${u2Opts}</select>
    </label>
    ${fld('u2name',L('Unit 2 Name (Editable — e.g. Box, Nag, Bundle, Shopper)','یونٹ 2 کا نام (خود لکھیں)'),'text',u.u2Name,'required id="u2NameInp"')}
    ${fld('u2units',L('How many Unit 1 in 1 Unit 2 (e.g. Dozens per Box)','ایک باکس/نگ میں کتنے درجن/یونٹ'),'number',u.u2Units,'min=0.01 step=any required id="u2UnitsInp"')}
   </div>
   <div id="unitLivePreview" class="tip" style="margin:10px 0"></div>
   <div class=form2>
    ${fld('cp',L('Granule rule: pieces (optional)','گرینیول اصول: عدد'),'number',p.cons_pieces||'','step=any')}
    ${fld('ck',L('Granule rule: KG (optional)','گرینیول اصول: KG'),'number',p.cons_kg||'','step=any')}
   </div>
   <button class=btn>💾 ${L('Save Units','یونٹس محفوظ کریں')}</button> ${cancelBtn()}
  </form>`);
 updateUnitPreview();
};
function updateUnitPreview(){
 const f=$('#unitEditForm');if(!f)return;
 const u1n=($('#u1NameInp')?.value||'Dozen').trim(),u1p=Math.max(1,+($('#u1PcsInp')?.value||12));
 const u2n=($('#u2NameInp')?.value||'Box').trim(),u2u=Math.max(0.01,+($('#u2UnitsInp')?.value||1));
 const boxPcs=r2(u1p*u2u),st=+(f.dataset.stock||0);
 const pv=$('#unitLivePreview');
 if(pv)pv.innerHTML=`<span>📐</span><span><b>1 ${esc(u2n)}</b> = ${fmt(u2u)} ${esc(u1n)} = <b>${fmt(boxPcs)} pcs</b><br>${L('Current Stock','موجودہ اسٹاک')}: <b>${fmt(st)} pcs</b> = <b>${fmt(r2(st/u1p))} ${esc(u1n)}</b> = <b>${fmt(r2(st/boxPcs))} ${esc(u2n)}</b></span>`;
}
document.addEventListener('change',e=>{
 if(e.target.id==='u1Preset'&&$('#u1NameInp')){$('#u1NameInp').value=e.target.value;updateUnitPreview()}
 if(e.target.id==='u2Preset'&&$('#u2NameInp')){$('#u2NameInp').value=e.target.value;updateUnitPreview()}
});
document.addEventListener('input',e=>{if(e.target.closest('#unitEditForm'))updateUnitPreview()});

H.saverule=async(d,f)=>{
 const id=+f.dataset.id;
 const u1Name=(d.u1name||'Dozen').trim()||'Dozen',u1Pcs=Math.max(1,Math.round(+d.u1pcs||12));
 const u2Name=(d.u2name||'Box').trim()||'Box',u2Units=Math.max(0.01,+d.u2units||1);
 const boxPcs=Math.max(1,Math.round(u1Pcs*u2Units));
 saveUnitsLocal(id,{u1Name,u1Pcs,u2Name,u2Units});
 try{
  await rpc('set_product_units',{p_product:id,p_unit1_name:u1Name,p_unit1_pcs:u1Pcs,p_unit2_name:u2Name,p_unit2_units:u2Units,p_cons_pieces:+d.cp||null,p_cons_kg:+d.ck||null});
 }catch(_){
  // Fallback if update7.sql has not been run yet in Supabase
  try{await rpc('set_product_rule',{p_product:id,p_nug:boxPcs,p_cons_pieces:+d.cp||null,p_cons_kg:+d.ck||null})}catch(__){}
 }
 H.close();toast('✔ '+L('Units updated','یونٹس محفوظ ہو گئے'));route();
};

H.editp=async d=>{const p=await prod1(d.id);const ms=prompt('Low-stock alert level / کم اسٹاک حد',p.min_stock);if(ms===null)return;const im=prompt('Image path or URL (e.g. img/lota.jpg)',p.image_url||'');if(im===null)return;const{error}=await sb.from('products').update({min_stock:+ms,image_url:im||null}).eq('id',d.id);error?toast('⚠ '+error.message):(toast(L('Saved','محفوظ ہو گیا')),route())};

// ============================================================================
// UNIFIED GRANULES & PRODUCTION SECTION
// - Includes "Granules Used (KG / Piece)" right next to "Pieces Made (+ to Dashboard)"
// - Auto-multiplies KG/Piece × Pieces Made → Total KG Used, Per-Piece Cost, Total New Stock Cost
// - Adds produced pieces directly to Dashboard stock (100% excluded from Dashboard Profit/Loss)
// ============================================================================
let GT=[];const kgOf=(a,f,t,fn)=>sum(a.filter(x=>x.type_id===t&&fn(x.d)),f);
const gTypes=async()=>{GT=(await all('granule_types')).filter(x=>x.active!==false)};

V.granules=async()=>{
 const[PR,G,PD]=await Promise.all([all('products'),all('granule_purchases'),all('production'),gTypes()]);
 window.PD0=PD;window.PR0=PR;window.G0=G;
 const nm=Object.fromEntries(PR.map(p=>[p.id,p.name_en])),gn=Object.fromEntries(GT.map(g=>[g.id,g.name]));
 const lastRate=tid=>{const ls=G.filter(x=>x.type_id===tid).sort((a,b)=>a.d<b.d?-1:a.d>b.d?1:a.id-b.id).pop();return ls?+ls.rate:0};
 const leftKg=tid=>r2(kgOf(G,x=>x.kg,tid,()=>1)-kgOf(PD,x=>x.granules_kg,tid,()=>1));

 const tr0=GT.map(g=>{
  const ad=kgOf(G,x=>x.kg,g.id,()=>1),us=kgOf(PD,x=>x.granules_kg,g.id,()=>1),lf=r2(ad-us),rt=lastRate(g.id);
  return tr([`<b>${esc(g.name)}</b>`,rt?'Rs '+fmt(rt):'-',fmt(ad)+' KG',fmt(us)+' KG',`<b class="${lf<=0?'neg':'pos'}">${fmt(lf)} KG</b>`,rt?'Rs '+fmt(r2(lf*rt)):'-']);
 });

 const add=sum(G,x=>x.kg),used=sum(PD,x=>x.granules_kg),leftAll=r2(add-used);
 const totalSpent=sum(G,x=>x.total),totalUsedPrice=sum(PD,x=>r2((+x.granules_kg||0)*lastRate(x.type_id)));

 const prodPickRows=PR.map((p,i)=>{
  const defPcs=i===0?40:i===1?30:'';
  const defKgPc=p.cons_pieces&&p.cons_kg?r3(+p.cons_kg/+p.cons_pieces):(i===0?0.3:i===1?0.25:'');
  const defTotKg=defPcs&&defKgPc?r3(defPcs*defKgPc):'';
  return `<tr class="gp-prow" data-pid="${p.id}">
   <td><label style="margin:0;display:flex;align-items:center;gap:8px;cursor:pointer;color:var(--ink)"><input type="checkbox" class="gp-chk" value="${p.id}" ${i<2?'checked':''} style="width:18px;height:18px;margin:0"> <b>${esc(p.name_en)}</b> <span class="muted">${esc(p.name_ur||'')}</span></label></td>
   <td><span class="badge">${fmt(p.stock)} pcs</span></td>
   <td><input type="number" class="gp-pcs" data-pid="${p.id}" min="0" step="1" placeholder="${L('Pieces (e.g. 40)','عدد (مثلاً 40)')}" value="${defPcs}" style="margin:0;padding:8px"></td>
   <td><input type="number" class="gp-kgpc" data-pid="${p.id}" min="0" step="any" placeholder="${L('KG / piece (e.g. 0.30)','فی پیس KG')}" value="${defKgPc}" style="margin:0;padding:8px"></td>
   <td><input type="number" class="gp-kg" data-pid="${p.id}" min="0" step="any" placeholder="${L('Total KG (auto)','کل KG (خودکار)')}" value="${defTotKg}" style="margin:0;padding:8px"></td>
   <td class="gp-rowprice muted" data-pid="${p.id}">Rs 0</td>
  </tr>`;
 }).join('');

 const prodLedgerRows=[...PD].reverse().slice(0,80).map(x=>{
  const rt=lastRate(x.type_id),kg=+x.granules_kg||0,pcs=+x.pieces||0,kgPc=pcs?r3(kg/pcs):0,uPrice=r2(kg*rt),pPerPc=pcs?r2(uPrice/pcs):0;
  return tr([x.d,`<b>${esc(nm[x.product_id]||'')}</b>`,esc(gn[x.type_id]||''),`<b class="pos">+${fmt(pcs)} pcs</b>`,fmt(kgPc)+' KG/pc',fmt(kg)+' KG',rt?'Rs '+fmt(rt):'-',`<b>Rs ${fmt(uPrice)}</b><br><span class=muted>Rs ${fmt(pPerPc)}/pc</span>`,esc(x.handled_by||'')]);
 });

 const ds=[...new Set([...G.map(x=>x.d),...PD.map(x=>x.d)])].sort().reverse();
 const dailyRows=ds.flatMap(d=>GT.map(g=>{
  const op=r2(kgOf(G,x=>x.kg,g.id,x=>x<d)-kgOf(PD,x=>x.granules_kg,g.id,x=>x<d)),b=G.filter(x=>x.d===d&&x.type_id===g.id),bk=sum(b,x=>x.kg),u=kgOf(PD,x=>x.granules_kg,g.id,x=>x===d);
  const rt=b.length?+b[b.length-1].rate:lastRate(g.id);
  const madeList=PD.filter(x=>x.d===d&&x.type_id===g.id).map(x=>`${nm[x.product_id]||'Item'} (${fmt(x.pieces)})`).join(', ')||'-';
  return bk||u?tr([d,esc(g.name),fmt(op)+' KG',fmt(bk)+' KG',rt?'Rs '+fmt(rt):'-','Rs '+fmt(sum(b,x=>x.total)),fmt(u)+' KG','Rs '+fmt(r2(u*rt)),esc(madeList),`<b>${fmt(r2(op+bk-u))} KG</b>`]):'';
 }));

 post=()=>calcGranuleBatch();

 return `<h2>${L('Granules & Production (Per-Piece KG & Dashboard Sync)','گرینیولز اور پیداوار (فی پیس KG اور ڈیش بورڈ کنکشن)')}</h2>`
 +tip(
  'Enter Pieces Made and Granules KG per Piece — it automatically multiplies to calculate Total KG Used, Cost per Piece, and Total New Stock Cost, then adds produced pieces directly to the Dashboard stock (excluded from Dashboard Profit/Loss).',
  'بنے ہوئے عدد (Pieces) اور فی پیس گرینیولز (KG/pc) لکھیں — یہ خودکار ضرب دے کر کل استعمال شدہ KG، فی پیس لاگت اور نئے اسٹاک کی کل قیمت نکالتا ہے اور بنے ہوئے عدد سیدھا ڈیش بورڈ اسٹاک میں جمع کر دیتا ہے۔'
 )
 +stats([
  [L('Total Granules Added','کل شامل شدہ دانہ'),add,'','KG '],
  [L('Used in Production','پیداوار میں استعمال'),used,'','KG '],
  [L('Remaining Granules','باقی دانہ (اسٹاک)'),leftAll,leftAll<=0?'neg':'pos','KG '],
  [L('Granules Purchase Value','دانہ خریداری رقم'),totalSpent],
  [L('Granules Usage Value','استعمال شدہ دانہ قیمت'),totalUsedPrice]
 ])
 +`<div class="card" style="border:2px solid var(--g2)">
   <h3>🔨 ${L('1. Produce Stock from Granules (Per-Piece KG → Auto Total KG & Cost → Add to Dashboard)','1. دانے سے پیداوار بنائیں (فی پیس KG → خودکار کل KG اور قیمت → ڈیش بورڈ میں جمع)')}</h3>
   <form data-act="runbatch" id="gpBatchForm">
    <div class="form2">
     ${fld('d',L('Date · تاریخ','تاریخ'),'date',today(),'required')}
     <label>${L('Granule Type · دانے کی قسم','دانے کی قسم')}
      <select name="t" id="gpTypeSel">
       ${GT.map(g=>`<option value="${g.id}" data-rate="${lastRate(g.id)}" data-left="${leftKg(g.id)}">${esc(g.name)} (${fmt(leftKg(g.id))} KG left · Rs ${fmt(lastRate(g.id))}/KG)</option>`).join('')}
      </select>
     </label>
     ${fld('totkg',L('Total Granules Taken (KG) · کل دانہ','کل دانہ (KG)'),'number',19.5,'min=0.01 step=any required id="gpTotalKg"')}
     ${fld('grate',L('Granule Rate / KG (Rs) · فی کلو ریٹ','فی کلو ریٹ (روپے)'),'number',GT[0]?lastRate(GT[0].id):390,'min=0 step=any required id="gpRate"')}
     ${byf()}
    </div>
    <p style="margin:10px 0 6px"><b>${L('Select Products Made (Type Pieces & KG/Piece — Total KG & Cost auto-calculate):','پروڈکٹس منتخب کریں (عدد اور فی پیس KG لکھیں — کل KG اور قیمت خودکار نکلے گی):')}</b>
     <button type="button" class="btn sm alt" data-act="gpsplit">${L('⚖️ Split Total KG Evenly','کل KG برابر تقسیم کریں')}</button>
    </p>
    <div class="tw" style="margin-bottom:10px">
     <table>
      <thead>
       <tr>
        <th>${L('Tick Product','پروڈکٹ منتخب کریں')}</th>
        <th>${L('Dashboard Stock','ڈیش بورڈ اسٹاک')}</th>
        <th>${L('Pieces Made (+ Dashboard)','بنے ہوئے عدد (+ ڈیش بورڈ)')}</th>
        <th>${L('Granules Used (KG / Piece)','گرینیولز فی پیس (KG/pc)')}</th>
        <th>${L('Total KG Used (Auto)','کل استعمال شدہ KG')}</th>
        <th>${L('New Stock Cost (Rs/pc & Total)','نئے اسٹاک کی قیمت (فی پیس اور کل)')}</th>
       </tr>
      </thead>
      <tbody>${prodPickRows}</tbody>
     </table>
    </div>
    <div id="gpSummary" class="grid" style="margin-bottom:10px"></div>
    <button class="btn" type="submit">✅ ${L('Save Production & Add New Stock to Dashboard','پیداوار محفوظ کریں اور نیا اسٹاک ڈیش بورڈ میں شامل کریں')}</button>
   </form>
  </div>`
 +`<form class=card data-act=addgran><h3>＋ ${L('2. Add / Buy New Granules Stock (KG & Price Only)','2. نیا دانہ (گرینیولز) اسٹاک میں شامل کریں')}</h3><div class=form2>${sel('t',L('Granule type','گرینیولز کی قسم'),GT.map(g=>[g.id,g.name]))}${fld('d',L('Date','تاریخ'),'date',today())}${fld('kg','KG','number','','min=0.01 step=any required')}${fld('rate',L('Price / Rate per KG (Rs)','فی KG قیمت / ریٹ'),'number',GT[0]?lastRate(GT[0].id):390,'min=0 step=any required')}${byf()}</div><button class=btn>＋ ${L('Add Granules','دانہ شامل کریں')}</button> <button type=button class="btn alt" data-act=addgtype>＋ ${L('New granule type','نئی قسم شامل کریں')}</button></form>`
 +`<h3>${L('Stock by Granule Type','قسم کے لحاظ سے دانے کا اسٹاک')}</h3>`+tbl([L('Type','قسم'),L('Rate / KG','ریٹ / KG'),L('Added KG','شامل KG'),L('Used KG','استعمال KG'),L('Left KG','باقی KG'),L('Remaining Value','باقی قیمت')],tr0)
 +`<h3>${L('Production & Usage History (Per-Piece KG, Total KG & New Stock Cost)','پیداوار اور استعمال کا ریکارڈ (فی پیس KG، کل KG اور نئے اسٹاک کی قیمت)')}</h3>`+tbl([L('Date','تاریخ'),L('Product Made','پروڈکٹ'),L('Granule Type','دانہ قسم'),L('Added to Dashboard','ڈیش بورڈ میں جمع'),L('KG / Piece','فی پیس KG'),L('Total KG Used','کل KG'),L('Rate / KG','ریٹ / KG'),L('New Stock Cost','نئے اسٹاک کی قیمت'),L('By','کس نے')],prodLedgerRows)
 +`<h3>${L('Daily Granules & Production Account','روزانہ گرینیولز اور پیداوار کا کھاتہ')}</h3>`+tbl([L('Date','تاریخ'),L('Type','قسم'),L('Opening','شروع'),L('Added','شامل'),L('Rate/KG','ریٹ'),L('Added Price','شامل قیمت'),L('Used','استعمال'),L('Used Price','استعمال قیمت'),L('Products Made','بنے ہوئے پروڈکٹس'),L('Closing','اختتام')],dailyRows);
};
V.production=V.granules;

function calcGranuleBatch(sourceEl){
 const f=$('#gpBatchForm');if(!f)return;
 const rate=+($('#gpRate')?.value||0);
 const rows=[...f.querySelectorAll('.gp-prow')];
 let sumPcs=0,sumKg=0;
 rows.forEach(r=>{
  const chk=r.querySelector('.gp-chk'),pcsInp=r.querySelector('.gp-pcs'),kgPcInp=r.querySelector('.gp-kgpc'),kgInp=r.querySelector('.gp-kg'),prCell=r.querySelector('.gp-rowprice');
  const on=chk&&chk.checked;
  if(pcsInp)pcsInp.disabled=!on;
  if(kgPcInp)kgPcInp.disabled=!on;
  if(kgInp)kgInp.disabled=!on;
  let pcs=on?(+pcsInp.value||0):0;
  let kgPc=on?(+kgPcInp.value||0):0;
  let kg=on?(+kgInp.value||0):0;
  if(on){
   if(sourceEl&&(sourceEl===pcsInp||sourceEl===kgPcInp)){
    kg=r3(pcs*kgPc);
    if(kgInp)kgInp.value=kg||'';
   }else if(sourceEl&&sourceEl===kgInp){
    kgPc=pcs>0?r3(kg/pcs):0;
    if(kgPcInp)kgPcInp.value=kgPc||'';
   }else if(!kg&&pcs>0&&kgPc>0){
    kg=r3(pcs*kgPc);
    if(kgInp)kgInp.value=kg||'';
   }
  }
  const totalCost=r2(kg*rate),costPerPc=pcs>0?r2(totalCost/pcs):0;
  if(prCell)prCell.innerHTML=on?`<b>Rs ${fmt(totalCost)}</b><br><span class="muted">Rs ${fmt(costPerPc)}/pc · ${fmt(kg)} KG</span>`:`<span class="muted">—</span>`;
  if(on&&pcs>0){sumPcs+=pcs;sumKg=r3(sumKg+kg)}
 });
 // Keep Total Granules Taken synced when user edits per-piece KG or pieces
 if(sourceEl&&(sourceEl.classList?.contains('gp-pcs')||sourceEl.classList?.contains('gp-kgpc')||sourceEl.classList?.contains('gp-kg'))&&$('#gpTotalKg')){
  $('#gpTotalKg').value=sumKg||'';
 }
 const totKg=+($('#gpTotalKg')?.value||0)||sumKg;
 const usedPrice=r2(sumKg*rate),avgPerPc=sumPcs>0?r2(usedPrice/sumPcs):0,avgKgPc=sumPcs>0?r3(sumKg/sumPcs):0;
 const box=$('#gpSummary');
 if(box){
  box.innerHTML=`
   <div class="stat"><small>${L('New Stock Pieces (+ Dashboard)','نیا اسٹاک (+ ڈیش بورڈ)')}</small><b class="pos">+${fmt(sumPcs)} pcs</b></div>
   <div class="stat"><small>${L('Total Granules Used','کل استعمال شدہ گرینیولز')}</small><b>${fmt(sumKg)} KG</b></div>
   <div class="stat"><small>${L('Avg KG / Piece','اوسط KG فی پیس')}</small><b>${fmt(avgKgPc)} KG/pc</b></div>
   <div class="stat"><small>${L('New Stock Total Cost','نئے اسٹاک کی کل قیمت')}</small><b>Rs ${fmt(usedPrice)}</b></div>
   <div class="stat"><small>${L('Avg Granule Cost / Piece','اوسط قیمت فی پیس')}</small><b>Rs ${fmt(avgPerPc)}/pc</b></div>`;
 }
}

H[' gpsplit']=H.gpsplit=()=>{
 const f=$('#gpBatchForm');if(!f)return;
 const totKg=+($('#gpTotalKg')?.value||0);
 const chks=[...f.querySelectorAll('.gp-chk:checked')];
 if(!chks.length)return toast(L('Tick at least one product first','پہلے کم از کم ایک پروڈکٹ منتخب کریں'));
 const each=r3(totKg/chks.length);
 chks.forEach((c,i)=>{
  const r=c.closest('.gp-prow'),kgInp=r.querySelector('.gp-kg'),pcsInp=r.querySelector('.gp-pcs'),kgPcInp=r.querySelector('.gp-kgpc');
  const k=i===chks.length-1?r3(totKg-each*(chks.length-1)):each;
  kgInp.value=k;
  if(!+pcsInp.value)pcsInp.value=10;
  kgPcInp.value=r3(k/(+pcsInp.value||1));
 });
 calcGranuleBatch();
};

document.addEventListener('input',e=>{
 if(e.target.closest('#gpBatchForm')){
  if(e.target.id==='gpTotalKg'){
   const f=$('#gpBatchForm'),chks=[...f.querySelectorAll('.gp-chk:checked')];
   if(chks.length===1){
    const r=chks[0].closest('.gp-prow'),kgInp=r.querySelector('.gp-kg'),pcs=+r.querySelector('.gp-pcs').value||0;
    kgInp.value=e.target.value;
    if(pcs>0)r.querySelector('.gp-kgpc').value=r3((+e.target.value||0)/pcs);
   }
  }
  calcGranuleBatch(e.target);
 }
});
document.addEventListener('change',e=>{
 if(e.target.id==='gpTypeSel'){
  const o=e.target.selectedOptions[0];
  if(o&&o.dataset.rate&&$('#gpRate'))$('#gpRate').value=o.dataset.rate;
  calcGranuleBatch();
 }else if(e.target.classList?.contains('gp-chk')){
  calcGranuleBatch();
 }
});

H.runbatch=async(d,f)=>{
 const rows=[...f.querySelectorAll('.gp-prow')].filter(r=>r.querySelector('.gp-chk')?.checked);
 const items=rows.map(r=>{
  const pcs=+r.querySelector('.gp-pcs').value||0,kgPc=+r.querySelector('.gp-kgpc').value||0;
  const kg=+r.querySelector('.gp-kg').value||r3(pcs*kgPc);
  return{pid:+r.dataset.pid,pcs,kgPc,kg};
 }).filter(x=>x.pcs>0);
 if(!items.length)return toast(L('Tick at least one product and enter Pieces made','کم از کم ایک پروڈکٹ چنیں اور بنے ہوئے عدد لکھیں'));
 const totKg=+d.totkg||0,sumKg=sum(items,x=>x.kg);
 if(sumKg<=0&&totKg>0){
  const each=r3(totKg/items.length);
  items.forEach((x,i)=>x.kg=i===items.length-1?r3(totKg-each*(items.length-1)):each);
 }
 for(const it of items){
  await rpc('create_production',{p_date:d.d,p_product:it.pid,p_pieces:it.pcs,p_kg:it.kg,p_mode:'manual',p_note:`${r3(it.kg/it.pcs)} KG/pc · Rate Rs ${+d.grate||0}/KG`,p_by:d.by,p_type:+d.t});
 }
 localStorage.by=d.by;
 toast('✔ '+L('Production saved & new stock added to Dashboard!','پیداوار محفوظ ہو گئی اور نیا اسٹاک ڈیش بورڈ میں جمع ہو گیا!'));
 route();
};

H.addgran=async d=>{await rpc('add_granules',{p_date:d.d,p_kg:+d.kg,p_rate:+d.rate,p_note:null,p_by:d.by,p_type:+d.t});localStorage.by=d.by;toast('✔');route()};
H.addgtype=()=>mdl(`<h3>＋ ${L('New granule type','نئی قسم')}</h3><form data-act=savegtype><div class=form2>${fld('n',L('Name (e.g. White PP Granules)','نام'),'text','','required')}</div><button class=btn>${L('Save','محفوظ کریں')}</button> ${cancelBtn()}</form>`);
H.savegtype=async d=>{await rpc('add_granule_type',{p_name:d.n});H.close();toast('✔');route()};

// ============================================================================
// CUSTOMERS & CUSTOMER LEDGER — Automatically Show Loan Given & Loan Taken
// ============================================================================
V.customers=async()=>{
 const[B0,LS]=await Promise.all([all('party_balance'),all('loan_status')]);
 const B=B0.filter(x=>x.kind==='customer'&&!x.archived);
 lastParties={k:'customer',B};
 const loanByParty=pid=>{
  const mine=LS.filter(x=>x.party_id==pid);
  const g=mine.filter(x=>x.kind==='given'),t=mine.filter(x=>x.kind==='taken');
  return{
   gAmt:sum(g,x=>x.amount),gPaid:sum(g,x=>x.paid),gRem:sum(g,x=>x.remaining),
   tAmt:sum(t,x=>x.amount),tPaid:sum(t,x=>x.paid),tRem:sum(t,x=>x.remaining)
  };
 };
 const totGoods=sum(B.filter(x=>x.balance>0),x=>x.balance);
 const totLGiven=sum(B,x=>loanByParty(x.id).gRem);
 const totLTaken=sum(B,x=>loanByParty(x.id).tRem);
 const totNet=r2(sum(B,x=>{const l=loanByParty(x.id);return (+x.balance||0)+l.gRem-l.tRem}));

 return `<h2>${L('Customers (Goods + Loans Given & Taken Synced)','گاہک (سامان + دیا گیا اور لیا گیا قرض)')}</h2>`
  +tip(
   'Any Loan Given to or Loan Taken from a customer automatically appears here and inside their ledger, showing total amount, received/repaid, and remaining balance.',
   'کسی بھی گاہک کو دیا گیا قرض، پچھلے بقایا جات، یا اس سے لیا گیا قرض خودکار طریقے سے یہاں اس کے نام کے سامنے اور اس کے کھاتے میں نظر آتا ہے۔'
  )
  +stats([
   [L('Customers owe (Goods)','سامان بقایا'),totGoods],
   [L('Loans given to customers (Left)','گاہکوں کو دیا قرض (باقی)'),totLGiven,totLGiven>0?'neg':'pos'],
   [L('Loans taken from customers (Left)','گاہکوں سے لیا قرض (باقی)'),totLTaken,totLTaken>0?'neg':'pos'],
   [L('Grand net balance','کل مجموعی حساب'),Math.abs(totNet),totNet>=0?'pos':'neg']
  ])
  +`<form class=card data-act=addparty data-kind=customer><div class=form2>${fld('name','Name · نام','text','','required')}${fld('mobile','Mobile · موبائل')}</div><button class=btn>＋ ${L('Add Customer','نیا گاہک شامل کریں')}</button></form>`
  +`<p><button class="btn sm alt" data-act=partypdf>⬇ ${L('List PDF','فہرست PDF')}</button> <a class="btn sm alt" style="text-decoration:none" href="#/given">💸 ${L('Give Loan / Add Previous Balance','قرض / بقایا درج کریں')}</a> <a class="btn sm alt" style="text-decoration:none" href="#/taken">🏦 ${L('Take Loan from Customer','گاہک سے قرض لیں')}</a></p>`
  +tbl(
   [L('Customer','گاہک'),L('Mobile','موبائل'),L('Goods Due','سامان بقایا'),L('Loan Given (Total / Recv / Left)','دیا گیا قرض (کل / وصول / باقی)'),L('Loan Taken (Total / Paid / Left)','لیا گیا قرض (کل / ادا / باقی)'),L('Net Total','کل مجموعی بقایا'),''],
   B.map(x=>{
    const l=loanByParty(x.id),net=r2((+x.balance||0)+l.gRem-l.tRem);
    const gTxt=l.gAmt?`<b class="${l.gRem>0?'neg':'pos'}">Left: Rs ${fmt(l.gRem)}</b><br><span class=muted>Given: ${fmt(l.gAmt)} · Recv: ${fmt(l.gPaid)}</span>`:`<span class=muted>—</span>`;
    const tTxt=l.tAmt?`<b class="${l.tRem>0?'neg':'pos'}">Left: Rs ${fmt(l.tRem)}</b><br><span class=muted>Taken: ${fmt(l.tAmt)} · Paid: ${fmt(l.tPaid)}</span>`:`<span class=muted>—</span>`;
    return tr([
     `<a href="#/ledger/${x.id}"><b>${esc(x.name)}</b></a>`,
     esc(x.mobile||''),
     `<b class="${x.balance>0?'neg':'pos'}">${x.balance<0?'('+fmt(-x.balance)+')':fmt(x.balance)}</b>`,
     gTxt,
     tTxt,
     `<b class="${net>0?'neg':net<0?'pos':''}">${net>0?'He owes Rs '+fmt(net):net<0?'We owe Rs '+fmt(-net):'Clear'}</b>`,
     `<button class="btn sm alt" data-act=editparty data-id=${x.id}>✏️</button> <button class="btn sm alt" data-act=del data-t=parties data-id=${x.id}>🗑️</button>`
    ]);
   })
  );
};

// Enhance Customer/Party Ledger to also show full Loans Given & Taken table with direct Repayment button
const _vledger=V.ledger;
V.ledger=async(id,mode)=>{
 const baseHtml=await _vledger(id,mode);
 const[LS,LP]=await Promise.all([all('loan_status'),all('loan_payments')]);
 const mine=LS.filter(x=>x.party_id==id).reverse();
 if(!mine.length)return baseHtml;
 const loanRows=mine.map(x=>{
  const isG=x.kind==='given';
  const pays=LP.filter(p=>p.loan_id===x.id);
  return tr([
   x.d,
   `<span class="badge ${isG?'Partial':'Paid'}">${isG?L('Loan Given / Prev Bal','دیا گیا قرض / بقایا'):L('Loan Taken','لیا گیا قرض')}</span><br><span class=muted>${esc(x.reason||'')}</span>`,
   'Rs '+fmt(x.amount),
   'Rs '+fmt(x.paid)+(pays.length?`<br><span class=muted>${pays.map(p=>`${p.d}: ${fmt(p.amount)}`).join('<br>')}</span>`:''),
   `<b class="${x.remaining>0?'neg':'pos'}">Rs ${fmt(x.remaining)}</b>`,
   x.remaining>0?`<button class="btn sm" data-act=repay data-id=${x.id} data-rem=${x.remaining}>${isG?L('Receive Repayment','وصولی کریں'):L('Repay Loan','واپس کریں')}</button>`:`<span class="badge Paid">Paid</span>`
  ]);
 });
 return baseHtml
  +`<h3 style="margin-top:18px">💸 ${L('Loans Given, Previous Balances & Loans Taken (Synced to Dashboard)','دیے گئے قرضے، پچھلے بقایا جات اور لیے گئے قرضے (ڈیش بورڈ سے منسلک)')}</h3>`
  +tbl([L('Date','تاریخ'),L('Type / Reason','قسم / وجہ'),L('Amount','رقم'),L('Received / Repaid','وصول / ادا شدہ'),L('Remaining','باقی'),L('Action','ایکشن')],loanRows);
};

// ============================================================================
// LOANS GIVEN & TAKEN — Previous Balances + Customer Link + Auto Dashboard Sync
// ============================================================================
const loans2=k=>async()=>{
 const[Ls,LP,PB]=await Promise.all([all('loan_status'),all('loan_payments'),all('party_balance')]);
 const g=k==='given',rows=Ls.filter(x=>x.kind===k).reverse();
 const totAmt=sum(rows,x=>x.amount),totPaid=sum(rows,x=>x.paid),totRem=sum(rows,x=>x.remaining);
 const activeParties=PB.filter(x=>!x.archived);
 return `<h2>${g?L('Loan Given & Previous Balances (Synced to Dashboard & Customers)','قرض دیا اور پچھلے بقایا جات (ڈیش بورڈ اور گاہکوں سے منسلک)'):L('Loan Taken (Synced to Dashboard & Customers)','قرض لیا (ڈیش بورڈ اور گاہکوں سے منسلک)')}</h2>`
  +tip(
   g?'Record cash loans or previous balances (پچھلے بقایا جات) here. Link a customer so it shows automatically in their Customer tab and on the Main Dashboard. Receiving a repayment automatically deducts from both.'
    :'Record loans taken from a customer or lender. Linking a customer shows it automatically in their Customer tab and on the Main Dashboard.',
   g?'یہاں نقد قرض یا پچھلے بقایا جات درج کریں۔ گاہک منتخب کرنے پر یہ خودکار گاہک کے ٹیب اور مین ڈیش بورڈ میں نظر آئے گا، اور ادائیگی/وصولی پر بقایا خودکار کم ہو جائے گا۔'
    :'یہاں لیا گیا قرض درج کریں۔ گاہک منتخب کرنے پر یہ خودکار گاہک کے ٹیب اور مین ڈیش بورڈ میں نظر آئے گا۔'
  )
  +stats([
   [g?L('Total Given / Prev Balances','کل دیا گیا قرض / بقایا'):L('Total Taken','کل لیا گیا قرض'),totAmt],
   [g?L('Total Received Back','کل وصول شدہ'):L('Total Repaid','کل واپس کیا گیا'),totPaid,'pos'],
   [L('Remaining Balance (On Dashboard)','باقی بقایا (ڈیش بورڈ پر)'),totRem,totRem>0?'neg':'pos']
  ])
  +`<form class=card data-act=addloan2 data-kind=${k} id="loanForm2">
   <div class=form2>
    ${sel('ltype',L('Entry Type · قسم','قسم'),g?[['Loan','Cash Loan · نقد قرض'],['Previous Balance','Previous Balance · پچھلا بقایا']]:[['Loan','Cash Loan Taken · قرض لیا'],['Previous Balance','Previous Payable · پچھلا بقایا']])}
    <label>${L('Link Customer / Party (Auto-syncs to Customer Tab)','گاہک / پارٹی منتخب کریں (خودکار گاہک ٹیب میں شو ہوگا)')}
     <select name="party" id="loanPartySel">
      <option value="">— ${L('Select customer/supplier or type name','گاہک چنیں یا نام لکھیں')} —</option>
      ${activeParties.map(x=>`<option value="${x.id}" data-name="${esc(x.name)}" data-mobile="${esc(x.mobile||'')}">${esc(x.name)} (${x.kind})</option>`).join('')}
     </select>
    </label>
    ${fld('person',(g?'Customer / Borrower Name':'Customer / Lender Name')+' · نام','text','','id="loanPersonInp"')}
    ${fld('mobile','Mobile · موبائل','text','','id="loanMobInp"')}
    ${fld('amount','Amount · رقم (Rs)','number','','min=1 step=any required')}
    ${fld('date','Date · تاریخ','date',today(),'required')}
    ${fld('reason','Reason / Details · وجہ / تفصیل')}
    ${fld('due','Due date · واپسی تاریخ (optional)','date')}
    ${sel('method','Method · طریقہ',METHOD)}
    ${byf()}
   </div>
   <button class=btn>💾 ${L('Save & Sync to Dashboard','محفوظ کریں اور ڈیش بورڈ سے جوڑیں')}</button>
  </form>`
  +tbl(['Person / Customer','Date','Amount','Repaid / Received','Remaining','Status','',''],rows.map(x=>{
   const linkHtml=x.party_id?`<a href="#/ledger/${x.party_id}"><b>${esc(x.person)}</b></a> <span class="badge">${L('Customer','گاہک')}</span>`:`<b>${esc(x.person)}</b>`;
   return tr([
    linkHtml+`<br><span class=muted>${esc(x.reason||'')}${x.due?' · due '+x.due:''}</span>`,
    x.d,
    'Rs '+fmt(x.amount),
    'Rs '+fmt(x.paid)+(LP.some(p=>p.loan_id===x.id)?`<br><span class=muted>${LP.filter(p=>p.loan_id===x.id).map(p=>p.d+': '+fmt(p.amount)+` <button class="btn sm alt" data-act=del data-t=loan_payments data-id=${p.id} title="Delete">✖</button>`).join('<br>')}</span>`:''),
    `<b class="${x.remaining>0?'neg':'pos'}">Rs ${fmt(x.remaining)}</b>`,
    `<span class="badge ${x.status}">${x.status}</span>`,
    x.remaining>0?`<button class="btn sm" data-act=repay data-id=${x.id} data-rem=${x.remaining}>${g?L('Receive Repayment','وصولی کریں'):L('Pay Loan','واپس کریں')}</button>`:'',
    x.paid==0?`<button class="btn sm alt" data-act=del data-t=loans data-id=${x.id} title="Delete">✖</button>`:''
   ]);
  }));
};
V.given=loans2('given');V.taken=loans2('taken');

document.addEventListener('change',e=>{
 if(e.target.id==='loanPartySel'){
  const o=e.target.selectedOptions[0];
  if(o&&o.value){
   if($('#loanPersonInp'))$('#loanPersonInp').value=o.dataset.name||'';
   if($('#loanMobInp')&&o.dataset.mobile)$('#loanMobInp').value=o.dataset.mobile;
  }
 }
});

H.addloan2=async(d,f)=>{
 const o=f.elements.party.selectedOptions[0];
 const nm=(d.person||'').trim()||(d.party?o.dataset.name||o.text.replace(/ \([a-z]+\)$/,''):'');
 if(!nm)return toast(L('Name required','نام ضروری ہے'));
 const tag=d.ltype==='Previous Balance'?'[Previous Balance] ':'';
 const fullReason=(tag+(d.reason||'')).trim()||null;
 localStorage.by=d.by;
 await ins('loans',{kind:f.dataset.kind,person:nm,party_id:d.party?+d.party:null,mobile:d.mobile||null,amount:+d.amount,d:d.date,reason:fullReason,due:d.due||null,method:d.method,handled_by:d.by});
 toast('✔ '+L('Saved & synced to Dashboard','محفوظ ہو گیا اور ڈیش بورڈ پر اپڈیٹ ہو گیا'));
 route();
};

// Clean modal repayment (works in Canvas & live browser without browser prompt blocking)
H.repay=d=>{
 mdl(`<h3>💵 ${L('Record Loan Repayment (Auto-Deducts from Dashboard & Customer)','قرض کی ادائیگی / وصولی (ڈیش بورڈ اور گاہک سے خودکار کٹوتی)')}</h3>
  <form data-act=repayform data-id=${d.id}>
   <div class=form2>
    ${fld('amount',L(`Amount (Remaining: Rs ${fmt(d.rem)})`,`رقم (باقی: Rs ${fmt(d.rem)})`),'number',d.rem,'min=1 max='+d.rem+' step=any required')}
    ${sel('method',L('Method · طریقہ','طریقہ'),METHOD)}
    ${fld('date',L('Date · تاریخ','تاریخ'),'date',today(),'required')}
   </div>
   <button class=btn>✅ ${L('Save Repayment & Deduct','محفوظ کریں اور کٹوتی کریں')}</button> ${cancelBtn()}
  </form>`);
};
H.repayform=async(d,f)=>{
 await rpc('pay_loan',{p_loan:+f.dataset.id,p_amount:+d.amount,p_method:d.method==='__new'?'cash':d.method,p_date:d.date||today()});
 H.close();toast('✔ '+L('Repayment saved & deducted from Dashboard','ادائیگی محفوظ ہو گئی اور ڈیش بورڈ سے کم ہو گئی'));route();
};

// ============================================================================
// MULTI-PRODUCT SALES & EMBEDDED QR RECEIPT INSIDE SALES SECTION ONLY
// (Also displays customer's Loan Given / Previous Balance in Sales preview)
// ============================================================================
const rurl=t=>window.RCPT_URL?RCPT_URL(t):new URL('receipt.html',location.href).href+'?t='+t;
const rcHtml=r=>{let q='';try{q=qrSvg(rurl(r.token||'S-'+r.id))}catch(e){}return rcCard(r,q)};

let salePR=[];
function saleRowHtml(PR,idx){
 const first=PR[0]||{id:0,sell_price:0};
 return `<tr class="s-item-row">
  <td class="s-idx">${idx}</td>
  <td><select class="s-prod" required style="margin:0;padding:8px">${PR.map(x=>`<option value="${x.id}" data-p="${x.sell_price}" data-name="${esc(x.name_en+(x.name_ur?' · '+x.name_ur:''))}">${esc(x.name_en)} (${fmt(x.stock)} pcs)</option>`).join('')}</select></td>
  <td><input type="number" class="s-qty" min="1" step="any" value="1" required style="margin:0;padding:8px"></td>
  <td><input type="number" class="s-rate" min="0" step="any" value="${first.sell_price||0}" required style="margin:0;padding:8px"></td>
  <td><b class="s-amt">Rs ${fmt(first.sell_price||0)}</b></td>
  <td><button type="button" class="btn sm alt" data-act="rmsalerow" title="Remove row">✖</button></td>
 </tr>`;
}

function calcSaleForm(){
 const f=document.querySelector('form[data-act=multisale]');if(!f)return;
 const rows=[...f.querySelectorAll('.s-item-row')];
 let grand=0;
 rows.forEach((r,i)=>{
  const idxCell=r.querySelector('.s-idx');if(idxCell)idxCell.textContent=i+1;
  const q=+r.querySelector('.s-qty')?.value||0,rt=+r.querySelector('.s-rate')?.value||0,am=r2(q*rt);
  grand=r2(grand+am);
  const amCell=r.querySelector('.s-amt');if(amCell)amCell.textContent='Rs '+fmt(am);
 });
 const paid=+(f.elements.paid?.value||0),rem=r2(grand-paid);
 const pid=+(f.elements.party?.value||0);
 const b=+(f.elements.party?.selectedOptions[0]?.dataset.p||0);
 const LS=window._saleCtx?.LS||[];
 const lGiven=sum(LS.filter(x=>x.party_id==pid&&x.kind==='given'),x=>x.remaining);
 const lTaken=sum(LS.filter(x=>x.party_id==pid&&x.kind==='taken'),x=>x.remaining);
 const prev=b>0?L('Previous goods balance: customer owes you','پچھلا سامان حساب: اس گاہک نے آپ کو دینا ہے')+' Rs '+fmt(b):b<0?L('Advance: you owe this customer','ایڈوانس: آپ نے اسے دینا ہے')+' Rs '+fmt(-b):'';
 const loanNote=(lGiven>0?` · <b class=neg>${L('Loan Given / Prev Bal','دیا گیا قرض / بقایا')}: Rs ${fmt(lGiven)}</b>`:'')+(lTaken>0?` · <b class=pos>${L('Loan Taken','لیا گیا قرض')}: Rs ${fmt(lTaken)}</b>`:'');
 const pv=f.querySelector('.pv');
 if(pv){
  pv.innerHTML=`<div class=grid style="margin:0 0 8px">
   <div class=stat><small>${L('Products Count','پروڈکٹس کی تعداد')}</small><b>${rows.length}</b></div>
   <div class=stat><small>${L('Grand Total Amount','کل بل (ٹوٹل رقم)')}</small><b>Rs ${fmt(grand)}</b></div>
   <div class=stat><small>${L('Received Cash','وصول نقد')}</small><b class=pos>Rs ${fmt(paid)}</b></div>
   <div class=stat><small>${L('Remaining Balance','بقایا رقم')}</small><b class="${rem>0?'neg':'pos'}">Rs ${fmt(rem)}</b></div>
  </div>${prev?`<b class=neg>⚠ ${prev}</b>`:''}${loanNote}${(prev||loanNote)?'<br>':''}${b||rem||lGiven||lTaken?`<span class=muted>${L('Total Balance (Goods + Loans) after this bill','اس بل کے بعد کل مجموعی حساب')}: <b>Rs ${fmt(r2(b+rem+lGiven-lTaken))}</b></span>`:''}`;
 }
}

V.sales=async()=>{
 const[PR,B,S,Pay,RC,LS]=await Promise.all([all('products'),all('party_balance'),all('sales'),all('payments'),all('receipts').catch(()=>[]),all('loan_status').catch(()=>[])]);
 salePR=PR;
 const pt=B.filter(x=>x.kind==='customer'&&!x.archived),pn=Object.fromEntries(B.map(x=>[x.id,x.name])),pm=Object.fromEntries(B.map(x=>[x.id,x.mobile||''])),pr=Object.fromEntries(PR.map(x=>[x.id,x.name_en+(x.name_ur?' · '+x.name_ur:'')]));
 window._saleCtx={PR,B,S,Pay,RC,LS,pn,pm,pr};
 post=()=>calcSaleForm();

 return `<h2>${L('Sales & Receipt System (Multiple Products + QR Receipt)','فروخت اور رسید سسٹم (ایک یا زیادہ پروڈکٹس + کیو آر رسید)')}</h2>`
 +tip(
  'Add 1, 2, 3, or any number of products to a single customer sale. Previous goods balances and Loans Given/Taken for the customer display automatically below.',
  'ایک گاہک کے بل میں 1، 2، 3 یا جتنے چاہیں پروڈکٹس شامل کریں۔ گاہک کا پچھلا حساب اور قرض خودکار نیچے نظر آتا ہے۔'
 )
 +`<form class="card" data-act="multisale">
   <div class="form2">
    ${sel('party',L('Customer Name · گاہک کا نام','گاہک کا نام'),pt.map(x=>[x.id,x.name+(x.mobile?' ('+x.mobile+')':''),x.balance]))}
    ${fld('date',L('Date · تاریخ','تاریخ'),'date',today(),'required')}
    ${sel('method',L('Payment Method · طریقہ','ادائیگی کا طریقہ'),METHOD)}
    ${byf()}
   </div>
   <div style="margin:12px 0 6px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">
    <b>📦 ${L('Product Details (Dynamic Rows — Add 1 or Multiple Products)','تفصیل مال (ایک یا جتنے چاہیں پروڈکٹس شامل کریں)')}</b>
    <div>
     <button type="button" class="btn sm" data-act="addsalerow">＋ ${L('Add Another Product Row','ایک اور پروڈکٹ شامل کریں')}</button>
     ${PR[0]?`<button type="button" class="btn sm alt" data-act="ecost" data-id="${PR[0].id}">✏️ ${L('Cost','لاگت')}</button> <button type="button" class="btn sm alt" data-act="esell" data-id="${PR[0].id}">✏️ ${L('Sell','فروخت')}</button>`:''}
    </div>
   </div>
   <div class="tw" style="margin-bottom:10px">
    <table>
     <thead>
      <tr>
       <th style="width:36px">#</th>
       <th>${L('Product · پروڈکٹ','پروڈکٹ')}</th>
       <th style="width:130px">${L('Quantity · مقدار','مقدار')}</th>
       <th style="width:150px">${L('Rate · ریٹ','ریٹ')}</th>
       <th style="width:150px">${L('Amount · رقم','رقم')}</th>
       <th style="width:50px"></th>
      </tr>
     </thead>
     <tbody id="saleItemsBody">
      ${saleRowHtml(PR,1)}
     </tbody>
    </table>
   </div>
   <div class="form2">
    ${fld('paid',L('Received Cash · وصول نقد','وصول نقد'),'number',0,'min=0 step=any')}
    ${fld('note',L('Notes · نوٹ (اختیاری)','نوٹ (اختیاری)'),'text','')}
   </div>
   <div class="pv" style="margin-top:8px"></div>
   <button class="btn" type="submit">💾🧾 ${L('Save Sale & Generate QR Receipt','بل محفوظ کریں اور کیو آر رسید بنائیں')}</button>
   <button type="button" class="btn alt" data-act="setpaid" data-v="full">${L('Full Cash Received','مکمل نقد وصولی')}</button>
   <button type="button" class="btn alt" data-act="setpaid" data-v="credit">${L('Credit (Udhaar)','ادھار (بقایا)')}</button>
   <button type="button" class="btn alt" data-act="newparty" data-kind="customer">＋ ${L('New Customer','نیا گاہک')}</button>
  </form>`
 +`<h3>${L('Sales & Receipts History (Tap 🧾 Receipt to View / Print A4 or Thermal)','فروخت اور رسیدوں کا ریکارڈ (🧾 دبا کر رسید دیکھیں اور پرنٹ کریں)')}</h3>`
 +tbl(
  ['Receipt No.',L('Date','تاریخ'),L('Customer','گاہک'),L('Product Details','تفصیل مال'),L('Qty','مقدار'),L('Rate','ریٹ'),L('Amount','رقم'),L('By','کس نے'),L('Receipt / Action','رسید / ایکشن')],
  S.slice().reverse().slice(0,200).map(x=>tr([
   `<b>${pad('S-',x.id)}</b>`,
   x.d,
   esc(pn[x.party_id]||''),
   esc(pr[x.product_id]||''),
   fmt(x.qty),
   fmt(x.unit_price),
   `<b>Rs ${fmt(x.total)}</b>`,
   esc(x.handled_by||''),
   `<button class="btn sm" data-act="saleinv" data-id="${x.id}">🧾 ${L('Receipt & QR','رسید اور QR')}</button> <button class="btn sm alt" data-act="del" data-t="sales" data-id="${x.id}" title="Delete">✖</button>`
  ]))
 );
};

H.addsalerow=()=>{
 const tb=$('#saleItemsBody');if(!tb)return;
 const n=tb.querySelectorAll('.s-item-row').length+1;
 tb.insertAdjacentHTML('beforeend',saleRowHtml(salePR,n));
 calcSaleForm();
};

H.rmsalerow=(d,b)=>{
 const tb=$('#saleItemsBody');if(!tb)return;
 if(tb.querySelectorAll('.s-item-row').length<=1)return toast(L('At least 1 product row is required','کم از کم ایک پروڈکٹ ضروری ہے'));
 b.closest('.s-item-row')?.remove();
 calcSaleForm();
};

document.addEventListener('change',e=>{
 if(e.target.classList?.contains('s-prod')){
  const r=e.target.closest('.s-item-row'),o=e.target.selectedOptions[0];
  if(r&&o?.dataset.p!=null){r.querySelector('.s-rate').value=o.dataset.p;calcSaleForm()}
 }
 if(e.target.name==='party'&&e.target.closest('form[data-act=multisale]'))calcSaleForm();
});

document.addEventListener('input',e=>{
 if(e.target.closest('form[data-act=multisale]'))calcSaleForm();
});

H.setpaid=(d,b)=>{
 const f=b.closest('form');if(!f)return;
 if(f.dataset.act==='multisale'){
  const rows=[...f.querySelectorAll('.s-item-row')];
  const grand=sum(rows,r=>(+r.querySelector('.s-qty').value||0)*(+r.querySelector('.s-rate').value||0));
  f.elements.paid.value=d.v==='full'?r2(grand):0;
  calcSaleForm();
 }else{
  const x=f.elements;x.paid.value=d.v==='full'?r2(x.qty.value*x.price.value):0;
  x.paid.dispatchEvent(new Event('input',{bubbles:true}));
 }
};

// Save Multi-Product Sale & Open Handwritten Design Receipt with Embedded QR
H.multisale=async(d,f)=>{
 if(!d.party)return toast(L('Add or select a customer first','پہلے گاہک منتخب کریں'));
 const rows=[...f.querySelectorAll('.s-item-row')];
 const items=rows.map(r=>{
  const selEl=r.querySelector('.s-prod'),o=selEl.selectedOptions[0];
  const q=+r.querySelector('.s-qty').value||0,rt=+r.querySelector('.s-rate').value||0;
  return{product_id:+selEl.value,name:o?.dataset.name||o?.textContent||'Product',qty:q,rate:rt,amount:r2(q*rt)};
 }).filter(x=>x.qty>0);
 if(!items.length)return toast(L('Enter valid quantity','درست مقدار لکھیں'));

 let remPaid=+d.paid||0,ids=[];
 for(let i=0;i<items.length;i++){
  const it=items[i];
  const payHere=i===items.length-1?r2(Math.max(0,remPaid)):r2(Math.min(it.amount,Math.max(0,remPaid)));
  remPaid=r2(remPaid-payHere);
  const sid=await rpc('create_sale',{p_party:+d.party,p_product:it.product_id,p_qty:it.qty,p_price:it.rate,p_paid:payHere,p_method:d.method,p_date:d.date,p_by:d.by});
  ids.push(sid);
 }
 localStorage.by=d.by;
 const mainId=ids[0],no=pad('S-',mainId),tok='QR-'+no+'-'+Date.now().toString(36).toUpperCase();
 try{
  const map=JSON.parse(localStorage.saleReceipts||'{}');
  map[mainId]={ids,no,token:tok,d:d.date,party_id:+d.party,method:d.method,paid:+d.paid||0,note:d.note||'',by:d.by,items};
  ids.forEach(id=>{map[id]=map[mainId]});
  localStorage.saleReceipts=JSON.stringify(map);
 }catch(_){}
 toast('✔ '+L('Sale saved & Receipt generated','فروخت محفوظ ہو گئی اور رسید بن گئی'));
 await route();
 openSaleReceipt(mainId);
};

async function openSaleReceipt(id){
 const[S,B,Pay,PR]=await Promise.all([all('sales'),all('party_balance'),all('payments'),all('products')]);
 const s=S.find(x=>x.id==id);if(!s)return toast(L('Sale not found','بل نہیں ملا'));
 const p=B.find(x=>x.id==s.party_id)||{name:'Customer',mobile:'',balance:0};
 const prMap=Object.fromEntries(PR.map(x=>[x.id,x.name_en+(x.name_ur?' · '+x.name_ur:'')]));
 let saved=null;
 try{saved=JSON.parse(localStorage.saleReceipts||'{}')[id]}catch(_){}
 let items=saved?.items;
 let tot=0,paid=0;
 if(items&&items.length){
  tot=sum(items,x=>x.amount);
  paid=saved.paid!=null?+saved.paid:sum(Pay.filter(x=>saved.ids?.includes(+String(x.ref||'').replace('S-',''))),x=>x.amount);
 }else{
  items=[{name:prMap[s.product_id]||'Product',qty:s.qty,rate:s.unit_price,amount:s.total}];
  tot=+s.total;
  paid=sum(Pay.filter(x=>x.ref===pad('S-',s.id)&&!x.voided),x=>x.amount);
 }
 const rem=r2(tot-paid);
 const mName=(METHOD.find(m=>m[0]===(saved?.method||'cash'))||['','Cash · نقد'])[1];
 const rObj={
  id:s.id,
  no:saved?.no||pad('S-',s.id),
  token:saved?.token||('S-'+String(s.id).padStart(6,'0')),
  d:s.d,
  party_name:p.name,
  party_mobile:p.mobile||'',
  method_name:mName,
  items,
  total:tot,
  paid,
  remaining:rem,
  balance_after:p.balance,
  note:saved?.note||'',
  issued_by:s.handled_by||saved?.by||ME
 };
 window._curReceipt=rObj;
 renderReceiptModal('a4');
}

function renderReceiptModal(fmtMode='a4'){
 const r=window._curReceipt;if(!r)return;
 const pgClass=fmtMode==='thermal80'?'pg thermal80':fmtMode==='thermal58'?'pg thermal58':fmtMode==='grid4'?'pg grid4':'pg';
 const pageRule=fmtMode.startsWith('thermal')?'@media print{@page{size:80mm auto;margin:0}}':'@media print{@page{size:A4;margin:6mm}}';
 let sp=$('#rp');if(!sp){sp=document.createElement('style');sp.id='rp';document.head.appendChild(sp)}
 sp.textContent=pageRule;
 const cards=fmtMode==='grid4'?[r,r,r,r].map(rcHtml).join(''):rcHtml(r);
 const msg=`Asha Inam Plastic Industry\nReceipt ${r.no} (${r.d})\nCustomer: ${r.party_name}\n`+r.items.map((x,i)=>`${i+1}. ${x.name}: ${fmt(x.qty)} × Rs ${fmt(x.rate)} = Rs ${fmt(x.amount)}`).join('\n')+`\nTotal: Rs ${fmt(r.total)}\nReceived Cash: Rs ${fmt(r.paid)}\nRemaining Balance: Rs ${fmt(r.remaining)}`;
 const m=$('#modal');m.hidden=false;
 m.innerHTML=`<div class="card rw">
  <div class="rbar no-print">
   <button class="btn" data-act="doprint">🖨️ ${L('Print / Save PDF','پرنٹ / PDF')}</button>
   <button class="btn sm ${fmtMode==='a4'?'':'alt'}" data-act="rfmt" data-f="a4">📄 A4 Full Receipt</button>
   <button class="btn sm ${fmtMode==='grid4'?'':'alt'}" data-act="rfmt" data-f="grid4">▦ A4 (4 per page)</button>
   <button class="btn sm ${fmtMode==='thermal80'?'':'alt'}" data-act="rfmt" data-f="thermal80">🧾 Thermal 80mm</button>
   <button class="btn sm ${fmtMode==='thermal58'?'':'alt'}" data-act="rfmt" data-f="thermal58">🧾 Thermal 58mm</button>
   <a class="btn sm alt" style="text-decoration:none" target="_blank" href="${wa(r.party_mobile,msg)}">💬 WhatsApp</a>
   <button class="btn sm alt" data-act="close">✖ ${L('Close','بند کریں')}</button>
  </div>
  <div class="pgs"><section class="${pgClass}">${cards}</section></div>
 </div>`;
}

H.saleinv=d=>openSaleReceipt(+d.id);
H.inv=d=>d.k==='sales'?openSaleReceipt(+d.id):inv(d);
H.rfmt=d=>renderReceiptModal(d.f);
H.doprint=()=>print();
const _cl=H.close;H.close=()=>{_cl();const s=$('#rp');s&&s.remove()};
