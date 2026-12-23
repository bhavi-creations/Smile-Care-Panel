{
const pad=n=>String(n).padStart(2,'0');
const ds=x=>x.getFullYear()+'-'+pad(x.getMonth()+1)+'-'+pad(x.getDate());
const d=o=>{const x=new Date();x.setDate(x.getDate()+o);return ds(x)};
const T=d(0),MK=T.slice(0,7);
const pd=s=>{const [y,m,dd]=s.split('-').map(Number);return new Date(y,m-1,dd)};
const fd=s=>s?pd(s).toLocaleDateString('en-IN',{day:'numeric',month:'short'}):'';
const fdy=s=>s?pd(s).toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'}):'';
const rs=n=>'₹'+(Number(n)||0).toLocaleString('en-IN',{maximumFractionDigits:2});
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

const $=i=>document.getElementById(i);
const sum=(a,f)=>a.reduce((s,x)=>s+(Number(f(x))||0),0);
const month=new Date().toLocaleDateString('en-IN',{month:'long',year:'numeric'});
const SRC=['Referral','Instagram','Google','Facebook','Walk-in','WhatsApp','YouTube'];
const DOCS=['Dr. Meera Rao','Dr. Rahul Varma'];
const AST=['Requested','Booked','Checked in','Done','No-show'];
const LST=['Sent','In progress','Trial ready','Received','Fitted'];
const MODES=['Cash','UPI','Card','Bank transfer','Cheque','Razorpay (online)'];
const COND=['Diabetes','High BP','Heart condition','Asthma','Thyroid','Pregnant','Bleeding disorder','On blood thinners'];
const PDOC=['X-ray','Lab report','Treatment notes','Consent form','Other'];
const SDOC=['Aadhaar','PAN card','Degree certificate','Dental Council registration','Offer letter','Bank passbook','Other'];
const LDOC=['Rate card','Agreement','Lab bill','Other'];
const ECAT=['Rent','Electricity','Dental materials','Marketing','Equipment','Maintenance','Internet & phone','Other'];
const SCH=['Self pay','EHS','CGHS','ESI','Insurance','Corporate'];
const CST=['Draft','Submitted','Query raised','Approved','Paid','Rejected'];
const med=(c=[],allergy='',meds='',complaint='',dx='')=>({c,allergy,meds,complaint,dx});
const it=(t,tooth,qty,rate)=>({t,tooth,qty,rate});
const newDraft=pid=>({pid:pid||'',doc:DOCS[0],date:T,items:[it('','',1,0)],disc:0,pay:0,mode:'UPI',note:''});

const S={
 view:'admin',tab:'dash',role:'doctor',auth:true,reg:false,ptab:'home',logged:false,me:'',
 pop:false,modal:null,q:'',fsrc:'',chatWith:'',toast:'',prefill:'',fid:'',ftab:'over',
 lt:'orders',draft:newDraft(),clinics:[]
};

let pending=false;
async function api(path='',body){
 pending=true;
 app.inert=true;
 try{
  const options={headers:{'X-Smile-Care':'panel'},signal:AbortSignal.timeout(30000)};
  if(body){
   options.method='POST';
   options.headers['Content-Type']='application/json';
   options.body=JSON.stringify(body);
  }
  // PHP API next to index.php, so the panel works in any folder or subdomain.
  const response=await fetch('api.php'+(path?'?id='+encodeURIComponent(path.slice(1)):''),options);
  if(!/^application\/json\b/i.test(response.headers.get('content-type')||'')){
   throw new Error('This server did not return clinic data. Check that PHP is running and api.php is uploaded.');
  }
  const data=await response.json();
  if(!response.ok)throw new Error(data.error||'Database request failed.');
  return data;
 }finally{
  pending=false;
  app.inert=false;
 }
}

async function switchTenant(id){
 const state=await api('/'+id);
 Object.assign(S,state,{
  tab:'dash',modal:null,logged:false,me:'',reg:false,pop:false,ptab:'home',prefill:'',
  q:'',fsrc:'',fpay:'',fdue:false,cf:'',cs:'',cq:'',draft:newDraft(),fid:'',
  chatWith:state.unread[0]||'',lt:'orders',st:'po'
 });
 sessionStorage.setItem('smileClinic',id);
}

async function save(action,data){
 const response=await api('/'+S.tenant,{action,data,revision:S.revision,role:S.role});
 Object.assign(S,response.state);
 return response.result;
}

function showError(message){
 clearTimeout(tt);
 S.toast='';
 document.querySelector('.toast')?.remove();
 const warning=document.createElement('div');
 warning.className='toast';
 warning.setAttribute('role','alert');
 warning.textContent=message;
 app.append(warning);
}

// Avoid a second submission while a write or a clinic switch is pending.
function listen(event,handler){
 document.addEventListener(event,async e=>{
  if(pending){e.preventDefault();return}
  try{
   await handler(e);
  }catch(error){
   if(event==='change' && e.target.dataset.c)render();
   showError(error instanceof TypeError || error.name==='TimeoutError'
    ? 'Connection failed. Check the server and reload to confirm the last save.'
    : error.message);
  }
 });
}
window.addEventListener('beforeunload',e=>{if(pending){e.preventDefault();e.returnValue=''}});
const clinicLogo=(c,lg)=>`<span class="logo${lg?' lg':''}">${c.logo?`<img src="${esc(c.logo)}" alt="">`:esc((c.name||'?').split(/\s+/).map(w=>w[0]).slice(0,2).join(''))}</span>`;

/* ---------- helpers ---------- */
const P=id=>S.patients.find(p=>p.id===id)||{name:'Unknown',id,med:med(),plan:[]};
const LB=id=>S.labsM.find(l=>l.id===id)||{name:'—'};
const sub=i=>sum(i.items,x=>x.qty*x.rate);
const tot=i=>sub(i)-(Number(i.disc)||0);
const paidOf=i=>sum(S.pays.filter(p=>p.inv===i.id),p=>p.amt);
const bal=i=>tot(i)-paidOf(i);
const ptBal=pid=>sum(S.inv.filter(i=>i.pid===pid),bal);
const items=i=>i.items.map(x=>x.t).join(', ');
const live=()=>S.banners.filter(b=>b.on&&b.from<=T&&b.to>=T);
const done=l=>['Received','Fitted'].includes(l.status);
const labSt=l=>!done(l)&&l.due<T?'Overdue':l.status;
const byDT=(a,b)=>(a.date+(a.time||'')).localeCompare(b.date+(b.time||''));
const cls=s=>({Done:'ok',Received:'ok',Fitted:'ok',Paid:'ok','Trial ready':'warn',Requested:'warn',Pending:'warn','No-show':'bad',Overdue:'bad'}[s]||'');
const pill=(t,k)=>`<span class="pill ${k??cls(t)}">${esc(t)}</span>`;
const opts=(arr,sel)=>arr.map(o=>{const [v,l]=Array.isArray(o)?o:[o,o];return `<option value="${esc(v)}"${String(v)===String(sel)?' selected':''}>${esc(l)}</option>`}).join('');
const ptOpts=sel=>opts(S.patients.map(p=>[p.id,p.name+' · '+p.id]),sel);
const labOpts=sel=>opts(S.labsM.map(l=>[l.id,l.name]),sel);
const pr=id=>{const m=S.payroll[MK]=S.payroll[MK]||{};return m[id]=m[id]||{lop:0,adv:0,paid:false}};
const gross=s=>s.basic+s.allow;
const lopAmt=(s,p)=>Math.round((p.lop||0)*gross(s)/30);
const ded=(s,p)=>s.pf+s.esi+s.pt+s.tds+(Number(p.adv)||0)+lopAmt(s,p);
const net=(s,p)=>gross(s)-ded(s,p);
const labBilled=lid=>sum(S.labs.filter(l=>l.lid===lid),l=>l.cost);
const labPaid=lid=>sum(S.labPays.filter(p=>p.lid===lid),p=>p.amt);
const inMonth=s=>s&&s.slice(0,7)===MK;
const price=t=>{const f=S.prices.find(p=>p[0].toLowerCase()===String(t).trim().toLowerCase());return f?f[1]:null};
let tt;
const toast=m=>{S.toast=m;clearTimeout(tt);tt=setTimeout(()=>{S.toast='';const e=document.querySelector('.toast');if(e)e.remove()},3400)};
const isDoc=()=>S.role==='doctor';

const tooth=`<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="31" fill="#e8efff"/><path d="M19 17c5-3 9-2 13 0 4-2 8-3 13 0 5 4 4 11 2 17-1 4-2 8-3 12-1 4-4 4-5 1l-3-8c-1-2-3-2-4 0l-3 8c-1 3-4 3-5-1-1-4-2-8-3-12-2-6-3-13 1-17z" fill="#16307a"/><path d="M23 21c2-2 5-2 7-1" stroke="#fff" stroke-width="2.5" stroke-linecap="round" fill="none"/></svg>`;
const bigTooth=`<svg viewBox="0 0 320 320" role="img" aria-label="3D illustration of a clean, shining tooth"><defs><linearGradient id="tg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".6" stop-color="#eef1f9"/><stop offset="1" stop-color="#c7d0ea"/></linearGradient><linearGradient id="tr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#e4e9f6"/></linearGradient><radialGradient id="ts" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#11296b" stop-opacity=".28"/><stop offset="1" stop-color="#11296b" stop-opacity="0"/></radialGradient></defs><circle cx="160" cy="160" r="148" fill="url(#tr)" stroke="#11296b" stroke-width="7"/><circle cx="160" cy="160" r="128" fill="none" stroke="#11296b" stroke-opacity=".12" stroke-width="2"/><ellipse cx="164" cy="268" rx="86" ry="14" fill="url(#ts)"/><path d="M96 82c23-17 46-11 64 0 18-11 41-17 64 0 25 19 21 58 10 87-7 21-10 42-13 64-3 19-21 21-27 4l-14-41c-4-10-16-10-20 0l-14 41c-6 17-24 15-27-4-3-22-6-43-13-64-11-29-15-68 10-87z" fill="url(#tg)" stroke="#11296b" stroke-width="6" stroke-linejoin="round"/><path d="M160 82c18-11 41-17 64 0 25 19 21 58 10 87-7 21-10 42-13 64-3 19-21 21-27 4l-14-41c-2-5-6-8-10-8z" fill="#11296b" opacity=".1"/><path d="M108 100c11-11 28-13 43-6" stroke="#fff" stroke-width="10" stroke-linecap="round" fill="none"/><path d="M116 126c2 18 7 34 12 50" stroke="#fff" stroke-width="7" stroke-linecap="round" fill="none" opacity=".8"/><path d="M258 62l7 18 18 7-18 7-7 18-7-18-18-7 18-7z" fill="#11296b"/><path d="M60 206l4 10 10 4-10 4-4 10-4-10-10-4 10-4z" fill="#11296b" opacity=".55"/><path d="M270 196l3 8 8 3-8 3-3 8-3-8-8-3 8-3z" fill="#ff6b57"/></svg>`;
const bannerHTML=(b,big)=>`<div class="banner t-${esc(b.tone)}${big?' big':''}"><div><b>${esc(b.title)}</b><span>${esc(b.sub)}</span></div><small>${fd(b.from)} – ${fd(b.to)}</small></div>`;
const thread=(pid,side,cl)=>`<div class="thread ${cl||''}">${(S.chats[pid]||[]).map(m=>`<div class="msg${m.f===side?' me':''}">${esc(m.t)}<small>${esc(m.at)}${m.ch==='whatsapp'?' · WhatsApp':''}</small></div>`).join('')||'<small>No messages yet. Say hello.</small>'}</div>`;
const steps=(p,edit)=>p.plan&&p.plan.length?`<ol class="steps">${p.plan.map(([l,s],i)=>`<li class="${s===1?'d':s===2?'n':''}">${edit?`<button data-a="planst" data-id="${i}" title="Tap to change status">${esc(l)}</button>`:esc(l)}${s===2?' <small>· next</small>':''}</li>`).join('')}</ol>`:'<small>No step-by-step plan yet.</small>';
const reelTile=(r,i,adm)=>`<a class="reel" href="${esc(/^https:\/\//.test(r.url)?r.url:'https://www.instagram.com/')}" target="_blank" rel="noopener">${ic('play')}<b>${esc(r.title||'Reel')}</b><small>${adm?'Reel '+(i+1):'Watch on Instagram'}</small></a>${adm?`<button class="ghost sm" style="align-self:end" data-a="delreel" data-id="${i}" aria-label="Remove reel">×</button>`:''}`;
const docRow=x=>`<div class="li"><div>${esc(x.name)}<small>${esc(x.type||'')}${x.type?' · ':''}${fd(x.date)}</small></div></div>`;
const upload=(id,types,c,did)=>`<div class="fgrid" style="margin-top:10px"><label>Document type<select id="${id}-t">${opts(types)}</select></label><label>Upload file<input type="file" id="${id}" data-c="${c}" data-id="${did}"></label></div>`;

const ICO={
 dash:'<rect x="3" y="3" width="8" height="8" rx="2" class="f"/><rect x="13" y="3" width="8" height="5" rx="2"/><rect x="13" y="10" width="8" height="11" rx="2" class="f"/><rect x="3" y="13" width="8" height="8" rx="2"/>',
 pts:'<circle cx="9" cy="8" r="4" class="f"/><path d="M2 20c0-4 3-6 7-6s7 2 7 6"/><circle cx="17" cy="9" r="3"/><path d="M17 14c3 0 5 2 5 5"/>',
 appt:'<rect x="3" y="5" width="18" height="16" rx="3" class="f"/><path d="M3 10h18M8 3v4M16 3v4M8 15l2.5 2.5L16 13"/>',
 bill:'<path d="M6 2h12v20l-3-2-3 2-3-2-3 2z" class="f"/><path d="M9 7h6M9 11h6M9 15h4"/>',
 ehs:'<path d="M12 2l8 3v6c0 5-3.5 9-8 11-4.5-2-8-6-8-11V5z" class="f"/><path d="M12 8v8M8 12h8"/>',
 labs:'<path d="M7 14h10l3 5a2 2 0 0 1-2 3H6a2 2 0 0 1-2-3z" class="f"/><path d="M9 2h6M10 2v6L4 19a2 2 0 0 0 2 3h12a2 2 0 0 0 2-3L14 8V2"/>',
 staff:'<rect x="4" y="3" width="16" height="18" rx="3" class="f"/><circle cx="12" cy="10" r="3"/><path d="M7 18c1-2.5 3-3.5 5-3.5s4 1 5 3.5"/>',
 exp:'<rect x="2" y="6" width="20" height="14" rx="3" class="f"/><path d="M2 10h20M5 6l10-4 2 4"/><circle cx="17" cy="15" r="1.6"/>',
 stock:'<path d="M3 7l9-4 9 4v10l-9 4-9-4z" class="f"/><path d="M3 7l9 4 9-4M12 11v10"/>',
 chat:'<path d="M4 4h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-5 4v-4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z" class="f"/><path d="M7 9h10M7 13h6"/>',
 ban:'<path d="M3 10v4l3 1 2 6h3l-1-5 11 4V4L8 9H5z" class="f"/><path d="M8 9v6"/>',
 set:'<circle cx="12" cy="12" r="7" class="f"/><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>',
 out:'<path d="M14 3h5a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-5" class="f"/><path d="M10 17l-5-5 5-5M5 12h11"/>',
 money:'<circle cx="12" cy="12" r="9" class="f"/><path d="M8.5 7.5h7M8.5 10.5h7M12.5 10.5c0 2.5-1.8 3.5-4 3.5l5 4M8.5 7.5c2.5 0 4 1.2 4 3"/>',
 play:'<path d="M8 5l12 7-12 7z" class="f"/>',
 rec:'<path d="M6 2h9l5 5v15H6z" class="f"/><path d="M15 2v5h5M9 12h6M9 16h6"/>',
 alert:'<path d="M12 3l10 18H2z" class="f"/><path d="M12 10v5M12 18v.5"/>'
};
const ic=k=>`<span class="i3d" aria-hidden="true"><svg viewBox="0 0 24 24">${ICO[k]||ICO.dash}</svg></span>`;
/* ---------- Clinic admin ---------- */
const NAV=[['dash','Dashboard'],['pts','Patients'],['appt','Appointments'],['bill','Billing'],['ehs','EHS & insurance'],['labs','Labs'],['staff','Staff & payroll'],['exp','Expenses'],['stock','Stock & vendors'],['chat','Chat & WhatsApp'],['ban','Marketing'],['set','Settings']];
const DOC_ONLY=['staff','exp','stock','ban','set'];
const V={};
const PAL=['#16307a','#ff6b57','#4a68b8','#f2a93b','#8fa3d6','#13a37a','#a0aec0'];
const donut=(parts,center)=>{const t=sum(parts,x=>x[1])||1;let a=0;const g=parts.map((x,i)=>{const s=a;a+=x[1]/t*360;return `${PAL[i%PAL.length]} ${s}deg ${a}deg`}).join(',');
 return `<div class="donut"><div class="dn" data-c="${esc(center)}" style="background:conic-gradient(${g||'var(--soft) 0 360deg'})"></div><div class="dl">${parts.map((x,i)=>`<div><i style="background:${PAL[i%PAL.length]}"></i><span>${esc(x[0])}</span><b>${x[2]||Math.round(x[1]/t*100)+'%'}</b></div>`).join('')}</div></div>`};
const cols=(rows,two)=>{const mx=Math.max(1,...rows.flatMap(r=>[r.a,r.b||0]));return `<div class="cols">${rows.map(r=>`<div class="col" title="${esc(r.l)}"><i style="height:${r.a/mx*100}%"></i>${two?`<i class="b" style="height:${(r.b||0)/mx*100}%"></i>`:''}</div>`).join('')}</div><div class="clab">${rows.map(r=>`<span>${esc(r.l)}${r.f!==undefined?`<b class="${r.neg?'neg':''}">${esc(r.f)}</b>`:''}</span>`).join('')}</div>`};
const short=n=>Math.abs(n)>=100000?(n/100000).toFixed(1).replace('.0','')+'L':Math.abs(n)>=1000?Math.round(n/1000)+'k':String(Math.round(n));
const series=()=>{const out=(S.hist||[]).map(h=>({...h}));const sp=monthSpend();out.push({l:new Date().toLocaleDateString('en-IN',{month:'short'})+' (so far)',coll:sum(S.pays.filter(p=>inMonth(p.date)),p=>p.amt),spend:sp.all,newp:S.patients.filter(p=>inMonth(p.joined)).length});return out};
const monthSpend=()=>{const e=sum(S.expenses.filter(x=>inMonth(x.date)),x=>x.amt);const sal=sum(S.staff.filter(s=>pr(s.id).paid),s=>net(s,pr(s.id)));const lab=sum(S.labPays.filter(x=>inMonth(x.date)),x=>x.amt);return {e,sal,lab,all:e+sal+lab}};
V.dash=()=>{
 const today=S.appts.filter(a=>a.date===T).sort(byDT);
 const coll=sum(S.pays.filter(p=>inMonth(p.date)),p=>p.amt);
 const due=sum(S.inv,bal);
 const newp=S.patients.filter(p=>inMonth(p.joined)).length;
 const sp=monthSpend();
 const src=SRC.map(s=>[s,S.patients.filter(p=>p.source===s).length]).filter(x=>x[1]).sort((a,b)=>b[1]-a[1]);
 const max=Math.max(1,...src.map(x=>x[1]));
 const refs={};S.patients.forEach(p=>{if(p.ref)refs[p.ref]=(refs[p.ref]||0)+1});
 const labs=S.labs.filter(l=>labSt(l)==='Overdue'||(!done(l)&&l.due<=d(2)));
 const low=S.stock.filter(s=>s.qty<s.min);
 const fu=S.notes.filter(n=>n.next&&n.next<=d(7)&&n.next>=d(-30)).sort((a,b)=>a.next.localeCompare(b.next));
 const doc=isDoc();
 return `<p class="note">Local PostgreSQL demo · Changes are saved. Use test data only.${doc?'':' Front desk view: income, expenses, salaries, stock, banners and settings are hidden.'}</p>
 <h1>${doc?`${rs(coll)} collected this month, ${rs(coll-sp.all)} left after spending`:`${today.length} appointments today`}</h1>
 <div class="kpis">
  <div class="kpi hi">${ic('appt')}<span>Appointments today</span><b>${today.length}</b></div>
  ${doc?`<div class="kpi">${ic('money')}<span>Collected · ${month}</span><b>${rs(coll)}</b></div>
  <div class="kpi">${ic('exp')}<span>Spent · expenses, salaries, labs</span><b>${rs(sp.all)}</b></div>
  <div class="kpi red">${ic('alert')}<span>Patient dues pending</span><b>${rs(due)}</b></div>`:`<div class="kpi">${ic('pts')}<span>Checked in now</span><b>${today.filter(a=>a.status==='Checked in').length}</b></div>`}
  <div class="kpi">${ic('pts')}<span>New patients this month</span><b>${newp}</b></div>
 </div>
 ${doc?(()=>{const sr=series();const tr={};S.inv.forEach(i=>i.items.forEach(x=>{tr[x.t]=(tr[x.t]||0)+x.qty*x.rate}));const top=Object.entries(tr).sort((a,b)=>b[1]-a[1]).slice(0,6);const tm=Math.max(1,...top.map(x=>x[1]));
  const modes=MODES.map(m=>[m,sum(S.pays.filter(x=>x.mode===m),x=>x.amt)]).filter(x=>x[1]);
  return `<div class="grid2"><section class="card"><h2>Income vs spending, profit each month</h2><small><span class="sw"></span>Income<span class="sw b"></span>Spending (expenses, salaries, labs)</small>${cols(sr.map(r=>({l:r.l,a:r.coll,b:r.spend,f:(r.coll-r.spend<0?'−':'+')+short(Math.abs(r.coll-r.spend)),neg:r.coll<r.spend})),true)}</section>
  <section class="card"><h2>New patients each month</h2>${cols(sr.map(r=>({l:r.l,a:r.newp,f:String(r.newp)})))}</section></div>
  <div class="grid2"><section class="card"><h2>How patients pay</h2>${donut(modes.map(x=>[x[0],x[1],rs(x[1])]),short(sum(modes,x=>x[1])))}</section>
  <section class="card"><h2>Top treatments by income</h2>${top.map(([t,n])=>`<div class="bar"><span>${esc(t)}</span><div><i style="width:${n/tm*100}%"></i></div><b>${short(n)}</b></div>`).join('')||'<small>No bills yet.</small>'}</section></div>`})():''}
 <div class="grid2">
  <section class="card"><h2>Today's schedule</h2>${today.map(a=>`<div class="row" data-a="pt" data-id="${a.pid}"><time>${a.time}</time><div><b>${esc(P(a.pid).name)}</b><small>${esc(a.what)} · ${esc(a.doc)}</small></div>${pill(a.status)}</div>`).join('')||'<small>No appointments today.</small>'}</section>
  <section class="card"><h2>Where patients come from</h2>${src.length?donut(src.map(([s,n])=>[s,n]),String(S.patients.length)):'<small>No patients yet.</small>'}
  <h3>Who referred them</h3>${Object.entries(refs).map(([r,n])=>`<div class="li"><span>${esc(r)}</span><b>${n}</b></div>`).join('')}</section>
 </div>
 <div class="grid2">
  <section class="card"><h2>Follow-ups due</h2>${fu.map(n=>`<div class="row" data-a="pt" data-id="${n.pid}"><div><b>${esc(P(n.pid).name)}</b><small>${esc(n.proc)} review · ${n.next<T?'overdue since ':''}${fd(n.next)}</small></div>${n.next<T?pill('Overdue'):pill(n.next===T?'Today':fd(n.next),'')}</div>`).join('')||'<small>No follow-ups this week.</small>'}
  <div class="actions"><button class="ghost wa sm" data-a="fuwa">Remind them on WhatsApp</button></div></section>
  <section class="card"><h2>Lab work needing attention</h2>${labs.map(l=>`<div class="row" data-a="nav" data-v="labs"><div><b>${esc(l.work)}</b><small>${esc(P(l.pid).name)} · ${esc(LB(l.lid).name)} · due ${fd(l.due)}</small></div>${pill(labSt(l))}</div>`).join('')||'<small>All lab work on time.</small>'}
  ${doc&&low.length?`<h3>Running low</h3>${low.map(s=>`<div class="row" data-a="nav" data-v="stock"><div><b>${esc(s.item)}</b><small>${s.qty} ${esc(s.unit)} left · keep ${s.min}</small></div>${pill('Reorder','bad')}</div>`).join('')}`:''}</section>
 </div>`;
};
const ptList=()=>{const q=(S.q||'').toLowerCase();return S.patients.filter(p=>(!S.fsrc||p.source===S.fsrc)&&(!S.fpay||p.payer===S.fpay)&&(!S.fdue||ptBal(p.id)>0)&&(p.name+p.phone+p.id+p.treat+(p.sid||'')+(p.dept||'')).toLowerCase().includes(q))};
const ptRows=()=>ptList().map(p=>{const b=ptBal(p.id);return `<tr data-a="pt" data-id="${p.id}"><td><b>${esc(p.name)}</b> <small>${p.id}</small></td><td>${esc(p.phone)}</td><td>${pill(p.source,'')}</td><td>${p.payer==='Self pay'?'Self pay':pill(p.payer,'warn')}</td><td>${esc(p.ref||'—')}</td><td>${esc(p.treat)}</td><td class="${b?'due':'okt'}">${b?rs(b):'Paid'}</td></tr>`}).join('')||`<tr><td colspan="7">${S.patients.length?'No patients match these filters.':'No patients yet. Add one, import from Excel, or let patients register on the portal.'}</td></tr>`;
V.pts=()=>`<div class="head"><h1>Patients <small>(${S.patients.length})</small></h1><div class="actions" style="margin:0"><button class="ghost" data-a="csv">Copy list for Excel</button><button class="ghost" data-a="modal" data-v="imp">Import from Excel</button><button class="btn" data-a="modal" data-v="addpt">Add patient</button></div></div>
 <p class="note">Patients get in three ways: the front desk adds them here, old records come in from Excel, or patients register on the portal. Click a patient to open their full file.</p>
 <div class="filters"><input id="q" type="search" placeholder="Search name, phone, ID, treatment, scheme card or department" value="${esc(S.q)}" aria-label="Search patients"><select id="fsrc" aria-label="Filter by source"><option value="">All sources</option>${opts(SRC,S.fsrc)}</select><select id="fpay" aria-label="Filter by payment type"><option value="">Self pay + schemes</option>${opts(SCH,S.fpay)}</select><label class="chips"><input type="checkbox" id="fdue"${S.fdue?' checked':''}>Only with dues</label></div>
 <div class="card flush"><table class="stack"><thead><tr><th>Patient</th><th>Phone</th><th>Came from</th><th>Pays by</th><th>Referred by</th><th>Treatment</th><th>Balance</th></tr></thead><tbody id="ptbody">${ptRows()}</tbody></table></div>`;

/* ---- patient file ---- */
const F={};
F.over=p=>`<form class="grid" data-f="ptedit">
 <label>Full name<input id="e-name" name="name" value="${esc(p.name)}" required></label>
 <label>Phone<input id="e-phone" name="phone" value="${esc(p.phone)}"></label>
 <label>Age<input id="e-age" name="age" type="number" value="${esc(p.age)}"></label>
 <label>Gender<select id="e-g" name="gender">${opts(['F','M','Other'],p.gender)}</select></label>
 <label>Area / address<input id="e-area" name="area" value="${esc(p.area)}"></label>
 <label>Email<input id="e-email" name="email" type="email" value="${esc(p.email)}"></label>
 <label>How did they find us?<select id="e-src" name="source">${opts(SRC,p.source)}</select></label>
 <label>Referred by<input id="e-ref" name="ref" value="${esc(p.ref)}"></label>
 <label>Main treatment<input id="e-treat" name="treat" value="${esc(p.treat)}"></label>
 <label>Pays by<select id="e-pay" name="payer">${opts(SCH,p.payer)}</select></label>
 <label>Scheme card / policy no.<input id="e-sid" name="sid" value="${esc(p.sid)}"></label>
 <label>Employee ID<input id="e-emp" name="emp" value="${esc(p.emp)}"></label>
 <label>Department / company<input id="e-dept" name="dept" value="${esc(p.dept)}"></label>
 <button class="btn">Save details</button></form>
 <h3>Appointments</h3>${S.appts.filter(a=>a.pid===p.id).sort(byDT).reverse().map(a=>`<div class="li"><div>${esc(a.what)}<small>${fdy(a.date)} ${a.time} · ${esc(a.doc)}</small></div>${pill(a.status)}</div>`).join('')||'<small>None.</small>'}`;
F.clin=p=>{const m=p.med;return `${m.c.length||m.allergy?`<div class="alert">Medical alert: ${esc([...m.c,m.allergy?'Allergic to '+m.allergy:''].filter(Boolean).join(' · '))}</div>`:''}
 <form data-f="med"><h2>Medical history</h2><div class="chk">${COND.map((c,i)=>`<label><input type="checkbox" id="mc${i}" name="c" value="${c}"${m.c.includes(c)?' checked':''}>${c}</label>`).join('')}</div>
 <div class="fgrid" style="margin-top:12px"><label>Allergies<input id="m-al" name="allergy" value="${esc(m.allergy)}" placeholder="e.g. Penicillin"></label><label>Current medicines<input id="m-meds" name="meds" value="${esc(m.meds)}"></label>
 <label class="full">Chief complaint<input id="m-cc" name="complaint" value="${esc(m.complaint)}" placeholder="What the patient came in for"></label>
 <label class="full">Examination & diagnosis<textarea id="m-dx" name="dx">${esc(m.dx)}</textarea></label></div>
 <div class="actions"><button class="btn">Save clinical record</button></div></form>
 <h2 style="margin-top:22px">Treatment plan</h2><p class="note">Tap a step to mark it next → done → to do. The patient sees this plan on the portal.</p>${steps(p,true)}
 <form class="grid" data-f="plan" style="margin-top:10px"><label>Add a step<input id="pl-t" name="t" required placeholder="e.g. Crown cementation"></label><button class="ghost">Add step</button></form>`};
const teethChart=(pid)=>{const used=new Set();S.notes.filter(n=>n.pid===pid).forEach(n=>String(n.tooth).split(/\D+/).forEach(t=>t&&used.add(t)));
 const up=[18,17,16,15,14,13,12,11,0,21,22,23,24,25,26,27,28],lo=[48,47,46,45,44,43,42,41,0,31,32,33,34,35,36,37,38];
 const b=n=>n?`<button type="button" data-a="tooth" data-v="${n}" class="${used.has(String(n))?'h':''}" aria-label="Tooth ${n}">${n}</button>`:'<i></i>';
 return `<div class="teeth" role="group" aria-label="Tooth chart"><small style="text-align:center">Upper</small><div class="trow">${up.map(b).join('')}</div><div class="trow lo">${lo.map(b).join('')}</div><small style="text-align:center">Lower · blue = treated before · tap a tooth to pick it</small></div>`};
F.notes=p=>`<h2>Tooth chart</h2>${teethChart(p.id)}
 <form class="grid card" data-f="note" style="margin-top:12px"><label>Date<input id="n-date" name="date" type="date" value="${T}" required></label><label>Tooth<input id="n-tooth" name="tooth" placeholder="e.g. 36"></label>
 <label>Procedure<input id="n-proc" name="proc" list="plist" required></label><label>Doctor<select id="n-doc" name="doc">${opts(DOCS)}</select></label>
 <label class="full">What was done<textarea id="n-note" name="note" placeholder="Findings, procedure, materials used"></textarea></label>
 <label>Next follow-up (optional)<input id="n-next" name="next" type="date"></label><button class="btn">Save visit notes</button></form>
 <datalist id="plist">${opts(S.prices.map(x=>x[0]))}</datalist>
 <h2>Visit history</h2>${S.notes.filter(n=>n.pid===p.id).sort(byDT).reverse().map(n=>`<div class="rx"><b>${esc(n.proc)}</b>${n.tooth?` · tooth ${esc(n.tooth)}`:''}<small style="display:block">${fdy(n.date)} · ${esc(n.doc)}${n.next?` · follow-up ${fd(n.next)}`:''}</small><p style="margin-top:4px">${esc(n.note)}</p></div>`).join('')||'<small>No visit notes yet.</small>'}`;
F.rx=p=>`<h2>Prescriptions</h2>${S.rx.filter(r=>r.pid===p.id).sort(byDT).reverse().map(r=>`<div class="rx"><b>${fdy(r.date)}</b> <small>${esc(r.doc)}</small><table style="margin:6px 0"><tbody>${r.items.map(x=>`<tr><td>${esc(x[0])}</td><td>${esc(x[1])}</td><td>${esc(x[2])}</td></tr>`).join('')}</tbody></table>${r.advice?`<small>Advice: ${esc(r.advice)}</small>`:''}</div>`).join('')||'<small>No prescriptions yet.</small>'}
 ${p.med.allergy?`<div class="alert">Allergic to ${esc(p.med.allergy)} — check before prescribing.</div>`:''}
 <form class="card" data-f="rx" style="margin-top:12px"><h2>New prescription</h2><div class="fgrid">${[0,1,2].map(i=>`<label>Medicine ${i+1}<input id="rx-m${i}" name="m${i}" placeholder="e.g. Ibuprofen 400 mg"></label><label>Dose<input id="rx-d${i}" name="d${i}" placeholder="1-0-1 after food"></label><label>Days<input id="rx-n${i}" name="n${i}" placeholder="3 days"></label>`).join('')}
 <label class="full">Advice<input id="rx-a" name="advice"></label><label>Doctor<select id="rx-doc" name="doc">${opts(DOCS)}</select></label><button class="btn">Save prescription</button></div><small>Saved prescriptions appear in the patient's portal.</small></form>`;
F.bills=p=>{const inv=S.inv.filter(i=>i.pid===p.id);return `<div class="actions" style="margin:0 0 12px"><button class="btn" data-a="newinv" data-id="${p.id}">New invoice for ${esc(p.name.split(' ')[0])}</button></div>
 ${inv.map(i=>`<div class="li"><div><b>${i.id}</b> · ${esc(items(i))}<small>${fdy(i.date)} · total ${rs(tot(i))} · paid ${rs(paidOf(i))}</small></div><div class="actions" style="margin:0">${bal(i)?`<span class="due">${rs(bal(i))} due</span>`:pill('Paid','ok')}<button class="ghost sm" data-a="modal" data-v="invv" data-id="${i.id}">View</button></div></div>`).join('')||'<small>No bills yet.</small>'}`};
F.lab=p=>`${S.labs.filter(l=>l.pid===p.id).map(l=>`<div class="li"><div><b>${esc(l.work)}</b>${l.tooth?` · tooth ${esc(l.tooth)}`:''}<small>${esc(LB(l.lid).name)} · sent ${fd(l.sent)} · due ${fd(l.due)}</small></div>${pill(labSt(l))}</div>`).join('')||'<small>No lab work.</small>'}
 <div class="actions"><button class="ghost" data-a="nav" data-v="labs">Send new work to a lab</button></div>`;
F.docs=p=>`<h2>X-rays & documents</h2>${S.docs.filter(x=>x.pid===p.id).map(docRow).join('')||'<small>None yet.</small>'}${upload('up',PDOC,'up',p.id)}<small style="display:block;margin-top:6px">Uploaded files show in the patient's portal under Records.</small>`;
const FT=[['over','Details'],['clin','Clinical record'],['notes','Visit notes & tooth chart'],['rx','Prescriptions'],['bills','Bills'],['lab','Lab work'],['docs','X-rays & documents']];
V.file=()=>{const p=P(S.fid);const b=ptBal(p.id);
 return `<button class="ghost sm" data-a="nav" data-v="pts">← All patients</button>
 <div class="fhead"><div><h1>${esc(p.name)} ${p.payer&&p.payer!=='Self pay'?pill(p.payer+(p.sid?' · '+p.sid:''),'warn'):''}</h1><small>${p.id} · ${esc(p.phone)} · ${esc(p.age)} ${esc(p.gender)} · ${esc(p.area)} · came from ${esc(p.source)}${p.ref?' (ref: '+esc(p.ref)+')':''}</small></div>
 <div class="actions" style="margin:0">${b?`<span class="due">${rs(b)} due</span>`:''}<button class="ghost sm" data-a="chatwith" data-id="${p.id}">Chat</button><button class="ghost sm wa" data-a="wa1" data-id="${p.id}">WhatsApp</button><button class="ghost sm" data-a="asPt" data-id="${p.id}">See patient's portal</button><button class="btn sm" data-a="newinv" data-id="${p.id}">New invoice</button></div></div>
 <nav class="tabs">${FT.map(([k,l])=>`<button data-a="ftab" data-v="${k}" class="${S.ftab===k?'on':''}">${l}</button>`).join('')}</nav>
 <section>${F[S.ftab](p)}</section>`};

V.appt=()=>{const list=S.appts.filter(a=>a.date>=T).sort(byDT);const req=list.filter(a=>a.status==='Requested').length;
 return `<div class="head"><h1>Appointments</h1><button class="ghost wa" data-a="remind">Send tomorrow's reminders on WhatsApp</button></div>
 ${req?`<p class="note"><b>${req} request${req>1?'s':''}</b> from the patient portal waiting for confirmation.</p>`:''}
 <section class="card"><h2>Book an appointment</h2><form class="grid" data-f="book">
  <label>Patient<select id="b-pid" name="pid">${ptOpts()}</select></label>
  <label>Date<input id="b-date" name="date" type="date" value="${T}" required></label>
  <label>Time<input id="b-time" name="time" type="time" value="10:00" required></label>
  <label>Doctor<select id="b-doc" name="doc">${opts(DOCS)}</select></label>
  <label>For<input id="b-what" name="what" placeholder="e.g. Filling" required list="plist2"></label><datalist id="plist2">${opts(S.prices.map(x=>x[0]))}</datalist>
  <button class="btn">Book</button></form></section>
 <div class="card flush"><table class="stack"><thead><tr><th>Date</th><th>Time</th><th>Patient</th><th>For</th><th>Doctor</th><th>Status</th></tr></thead><tbody>${list.map(a=>`<tr><td>${a.date===T?'<b>Today</b>':fd(a.date)}</td><td>${a.time}</td><td><button class="ghost sm" data-a="pt" data-id="${a.pid}">${esc(P(a.pid).name)}</button></td><td>${esc(a.what)}</td><td>${esc(a.doc)}</td><td><select data-c="ast" data-id="${a.id}" aria-label="Status">${opts(AST,a.status)}</select></td></tr>`).join('')}</tbody></table></div>`};

/* ---- billing ---- */
const dTot=()=>{const D=S.draft;const s=sum(D.items,x=>x.qty*x.rate),t=s-(Number(D.disc)||0),p=Math.min(Number(D.pay)||0,Math.max(t,0));return `<span>Subtotal ${rs(s)}</span><span>Discount ${rs(D.disc)}</span><b>Total ${rs(t)}</b><span>Paying now ${rs(p)} · balance <b style="font-size:inherit" class="${t-p>0?'due':'okt'}">${rs(t-p)}</b></span>`};
V.bill=()=>{const D=S.draft;const p=D.pid?P(D.pid):null;
 const billed=sum(S.inv,tot),got=sum(S.pays,x=>x.amt);
 const modes=MODES.map(m=>[m,sum(S.pays.filter(x=>x.mode===m),x=>x.amt)]);const mx=Math.max(1,...modes.map(x=>x[1]));
 return `<h1>Billing</h1>
 <section class="card"><h2>New invoice</h2><form data-f="inv">
  <div class="fgrid"><label>Patient<select id="d-pid" data-d="pid"><option value="">Choose patient</option>${ptOpts(D.pid)}</select></label>
  <label>Invoice date<input id="d-date" type="date" data-d="date" value="${D.date}"></label>
  <label>Doctor<select id="d-doc" data-d="doc">${opts(DOCS,D.doc)}</select></label>
  <div><button type="button" class="ghost" style="width:100%" data-a="modal" data-v="addpt">+ New patient</button></div></div>
  ${p?`<div class="pbox"><div><small>Patient</small><b>${esc(p.name)}</b> <small>${p.id}</small></div><div><small>Phone</small>${esc(p.phone)}</div><div><small>Age · gender</small>${esc(p.age)} · ${esc(p.gender)}</div><div><small>Address</small>${esc(p.area)}</div><div><small>Earlier balance</small><span class="${ptBal(p.id)?'due':'okt'}">${ptBal(p.id)?rs(ptBal(p.id)):'Nil'}</span></div></div>`:'<p class="note" style="margin-top:10px">Pick a patient to fill in their details.</p>'}
  <div class="items"><div class="irow h"><span>Treatment</span><span>Tooth</span><span>Qty</span><span>Rate (₹)</span><span>Amount</span><span></span></div>
  ${D.items.map((x,i)=>`<div class="irow"><input class="t" id="d-t${i}" data-i="${i}" data-k="t" value="${esc(x.t)}" list="plist3" placeholder="Treatment" aria-label="Treatment"><input id="d-th${i}" data-i="${i}" data-k="tooth" value="${esc(x.tooth)}" placeholder="Tooth" aria-label="Tooth"><input id="d-q${i}" type="number" min="1" data-i="${i}" data-k="qty" value="${x.qty}" aria-label="Quantity"><input id="d-r${i}" type="number" min="0" data-i="${i}" data-k="rate" value="${x.rate}" aria-label="Rate"><b id="d-a${i}">${rs(x.qty*x.rate)}</b><button type="button" class="ghost sm" data-a="delrow" data-id="${i}" aria-label="Remove line">×</button></div>`).join('')}
  <datalist id="plist3">${opts(S.prices.map(x=>[x[0],x[0]+' · '+rs(x[1])]))}</datalist>
  <div><button type="button" class="ghost sm" data-a="addrow">+ Add treatment</button></div></div>
  <div class="fgrid"><label>Discount (₹)<input id="d-disc" type="number" min="0" data-d="disc" value="${D.disc}"></label><label>Paying now (₹)<input id="d-pay" type="number" min="0" data-d="pay" value="${D.pay}"></label><label>Paid by<select id="d-mode" data-d="mode">${opts(MODES,D.mode)}</select></label><label>Note on invoice<input id="d-note" data-d="note" value="${esc(D.note)}" placeholder="e.g. Balance in 2 parts"></label></div>
  <div class="tot" id="dtot">${dTot()}</div>
  <div class="actions" style="justify-content:flex-end"><button type="button" class="ghost" data-a="clrinv">Clear</button><button class="btn">Save invoice</button></div></form></section>
 <h2>All invoices</h2>
 <div class="card flush"><table class="stack"><thead><tr><th>Invoice</th><th>Patient</th><th>Treatments</th><th>Total</th><th>Paid</th><th>Balance</th><th></th></tr></thead><tbody>${[...S.inv].sort((a,b)=>b.date.localeCompare(a.date)).map(i=>{const b=bal(i);return `<tr data-a="modal" data-v="invv" data-id="${i.id}"><td>${i.id}<br><small>${fd(i.date)}</small></td><td>${esc(P(i.pid).name)}</td><td>${esc(items(i))}</td><td>${rs(tot(i))}</td><td>${rs(paidOf(i))}</td><td class="${b?'due':'okt'}">${b?rs(b):'Paid'}</td><td>${b?`<button class="btn sm" data-a="modal" data-v="pay" data-id="${i.id}">Collect</button>`:''}</td></tr>`}).join('')}</tbody></table></div>
 <div class="kpis"><div class="kpi"><span>Total billed</span><b>${rs(billed)}</b></div><div class="kpi hi"><span>Received</span><b>${rs(got)}</b></div><div class="kpi red"><span>Still due</span><b>${rs(billed-got)}</b></div></div>
 <div class="grid2"><section class="card"><h2>How patients pay</h2>${modes.map(([m,n])=>`<div class="bar"><span>${m}</span><div><i style="width:${n/mx*100}%"></i></div><b>${rs(n)}</b></div>`).join('')}</section>
 <section class="card"><h2>Recent payments</h2>${S.pays.slice(0,6).map(x=>{const i=S.inv.find(v=>v.id===x.inv)||{items:[]};return `<div class="li"><div><b>${esc(P(i.pid).name)}</b><small>${x.inv} · ${fd(x.date)} · ${esc(x.mode)}</small></div><b>${rs(x.amt)}</b></div>`}).join('')}</section></div>`};

/* ---- labs ---- */
V.labs=()=>{const open=S.labs.filter(l=>!done(l)).length;const owe=sum(S.labsM,l=>labBilled(l.id)-labPaid(l.id));
 return `<h1>Labs</h1>
 <div class="kpis"><div class="kpi hi"><span>Work at labs now</span><b>${open}</b></div><div class="kpi red"><span>Overdue</span><b>${S.labs.filter(l=>labSt(l)==='Overdue').length}</b></div>${isDoc()?`<div class="kpi"><span>We owe labs</span><b>${rs(owe)}</b></div>`:''}<div class="kpi"><span>Labs we work with</span><b>${S.labsM.length}</b></div></div>
 <nav class="tabs"><button data-a="lt" data-v="orders" class="${S.lt==='orders'?'on':''}">Lab orders</button><button data-a="lt" data-v="list" class="${S.lt==='list'?'on':''}">Our labs</button></nav>
 ${S.lt==='orders'?`<section class="card"><h2>Send work to a lab</h2><form class="grid" data-f="lab">
  <label>Patient<select id="l-pid" name="pid">${ptOpts()}</select></label>
  <label>Work<input id="l-work" name="work" required placeholder="e.g. PFM crown"></label>
  <label>Tooth<input id="l-tooth" name="tooth" placeholder="e.g. 36"></label>
  <label>Shade<input id="l-shade" name="shade" placeholder="e.g. A2"></label>
  <label>Lab<select id="l-lid" name="lid">${labOpts()}</select></label>
  <label>Due back<input id="l-due" name="due" type="date" value="${d(7)}" required></label>
  <label>Lab cost (₹)<input id="l-cost" name="cost" type="number" min="0" required></label>
  <label>Attach scan / photo<input id="l-file" name="file" type="file"></label>
  <button class="btn">Add order</button></form></section>
 <div class="card flush"><table class="stack"><thead><tr><th>Patient</th><th>Work</th><th>Lab</th><th>Sent</th><th>Due</th><th>Cost</th><th>Status</th></tr></thead><tbody>${S.labs.map(l=>`<tr><td>${esc(P(l.pid).name)}</td><td>${esc(l.work)}${l.tooth?` · ${esc(l.tooth)}`:''}${l.shade?` · shade ${esc(l.shade)}`:''}${l.file?`<br><small>${esc(l.file)}</small>`:''}</td><td>${esc(LB(l.lid).name)}</td><td>${fd(l.sent)}</td><td>${fd(l.due)} ${labSt(l)==='Overdue'?pill('Overdue'):''}</td><td>${rs(l.cost)}</td><td><select data-c="lst" data-id="${l.id}" aria-label="Lab status">${opts(LST,l.status)}</select></td></tr>`).join('')}</tbody></table></div>`
 :`<div class="cards">${S.labsM.map(l=>{const o=labBilled(l.id)-labPaid(l.id);return `<section class="card"><h2>${esc(l.name)}</h2><small>${esc(l.works)}</small>
  <dl class="facts" style="margin-top:10px"><div><dt>Contact</dt><dd>${esc(l.contact)}</dd></div><div><dt>Phone</dt><dd>${esc(l.phone)}</dd></div><div><dt>Orders</dt><dd>${S.labs.filter(x=>x.lid===l.id).length}</dd></div>${isDoc()?`<div><dt>Balance to pay</dt><dd class="${o>0?'due':'okt'}">${o>0?rs(o):'Nil'}</dd></div>`:''}</dl>
  <div class="actions"><button class="btn sm" data-a="modal" data-v="lab" data-id="${l.id}">Open lab</button></div></section>`}).join('')}</div>
 <section class="card"><h2>Add a lab</h2><form class="grid" data-f="labm">
  <label>Lab name<input id="lm-name" name="name" required></label><label>Contact person<input id="lm-c" name="contact"></label><label>Phone<input id="lm-ph" name="phone" inputmode="tel"></label>
  <label>Address<input id="lm-addr" name="addr"></label><label>Work they do<input id="lm-w" name="works" placeholder="e.g. Crowns, dentures"></label><label>Notes<input id="lm-n" name="note"></label>
  <button class="btn">Save lab</button></form></section>`}`};

/* ---- staff ---- */
V.staff=()=>{const tg=sum(S.staff,gross),tn=sum(S.staff,s=>net(s,pr(s.id))),paid=sum(S.staff.filter(s=>pr(s.id).paid),s=>net(s,pr(s.id)));
 return `<div class="head"><h1>Staff & payroll · ${month}</h1><button class="btn" data-a="modal" data-v="addst">Add staff member</button></div>
 <div class="kpis"><div class="kpi"><span>Gross salaries</span><b>${rs(tg)}</b></div><div class="kpi"><span>Deductions</span><b>${rs(tg-tn)}</b></div><div class="kpi hi"><span>Paid</span><b>${rs(paid)}</b></div><div class="kpi red"><span>Yet to pay</span><b>${rs(tn-paid)}</b></div></div>
 <div class="card flush"><table class="stack"><thead><tr><th>Name</th><th>Role</th><th>Gross</th><th>Deductions</th><th>Net pay</th><th>Status</th><th></th></tr></thead><tbody>${S.staff.map(s=>{const p=pr(s.id);return `<tr><td><button class="ghost sm" data-a="modal" data-v="st" data-id="${s.id}">${esc(s.name)}</button>${p.lop?`<br><small>${p.lop} day${p.lop>1?'s':''} leave without pay</small>`:''}</td><td>${esc(s.role)}</td><td>${rs(gross(s))}</td><td>${rs(ded(s,p))}</td><td><b>${rs(net(s,p))}</b></td><td>${p.paid?pill('Paid'):pill('Pending')}</td><td><button class="ghost sm" data-a="modal" data-v="slip" data-id="${s.id}">Payslip</button> ${p.paid?'':`<button class="btn sm" data-a="paysal" data-id="${s.id}">Mark paid</button>`}</td></tr>`}).join('')}</tbody></table></div>
 <p class="note">Click a name to open the full profile: personal details, salary structure (basic, allowances, PF, ESI, professional tax, TDS), this month's leave and advances, and documents such as Aadhaar, PAN and certificates.</p>`};

/* ---- EHS & insurance ---- */
V.ehs=()=>{const sp=S.patients.filter(p=>p.payer&&p.payer!=='Self pay');
 const f=S.cf||'',st=S.cs||'',q=(S.cq||'').toLowerCase();
 const cl=S.claims.filter(c=>{const p=P(c.pid);return (!f||p.payer===f)&&(!st||c.status===st)&&(p.name+p.dept+p.sid+c.id).toLowerCase().includes(q)});
 const pend=sum(S.claims.filter(c=>['Draft','Submitted','Query raised'].includes(c.status)),c=>c.amt);
 const appr=sum(S.claims.filter(c=>['Approved','Paid'].includes(c.status)),c=>c.approved);
 const byS=SCH.slice(1).map(s=>[s,sp.filter(p=>p.payer===s).length]).filter(x=>x[1]);const mx=Math.max(1,...byS.map(x=>x[1]));
 return `<h1>EHS, CGHS & insurance</h1><p class="note">Patients who come under EHS, CGHS, ESI, insurance or a company tie-up, and the claims you send for them.</p>
 <div class="kpis"><div class="kpi hi"><span>Scheme patients</span><b>${sp.length}</b></div><div class="kpi"><span>Claims waiting</span><b>${rs(pend)}</b></div><div class="kpi grn"><span>Approved / received</span><b>${rs(appr)}</b></div><div class="kpi red"><span>Rejected or query</span><b>${S.claims.filter(c=>['Rejected','Query raised'].includes(c.status)).length}</b></div></div>
 <section class="card"><h2>New claim</h2><form class="grid" data-f="claim">
  <label>Patient<select id="cl-pid" name="pid">${opts(sp.map(p=>[p.id,p.name+' · '+p.payer]))}</select></label>
  <label>Invoice<select id="cl-inv" name="inv"><option value="">—</option>${opts(S.inv.filter(i=>sp.some(p=>p.id===i.pid)).map(i=>[i.id,i.id+' · '+P(i.pid).name+' · '+rs(tot(i))]))}</select></label>
  <label>Claim amount (₹)<input id="cl-amt" name="amt" type="number" min="1" required></label>
  <label>Status<select id="cl-st" name="status">${opts(CST,'Submitted')}</select></label>
  <label>Pre-auth / reference<input id="cl-ref" name="ref"></label><button class="btn">Save claim</button></form>
  ${sp.length?'':'<p class="note" style="margin-top:8px">Set a patient\'s "Pays by" to EHS, CGHS or insurance in their file first.</p>'}</section>
 <div class="filters"><select id="cf" data-c="cf" aria-label="Scheme"><option value="">All schemes</option>${opts(SCH.slice(1),f)}</select><select id="cs" data-c="cs" aria-label="Claim status"><option value="">All statuses</option>${opts(CST,st)}</select><input id="cq" data-c="cq" type="search" value="${esc(S.cq||'')}" placeholder="Search patient, department, card no." aria-label="Search claims"></div>
 <div class="card flush"><table class="stack"><thead><tr><th>Claim</th><th>Patient</th><th>Scheme · card</th><th>Department</th><th>Claimed</th><th>Approved</th><th>Status</th></tr></thead><tbody>${cl.map(c=>{const p=P(c.pid);return `<tr><td>${c.id}<br><small>${fd(c.sub)}${c.inv?' · '+c.inv:''}</small></td><td><button class="ghost sm" data-a="pt" data-id="${p.id}">${esc(p.name)}</button></td><td>${esc(p.payer)}<br><small>${esc(p.sid)}</small></td><td>${esc(p.dept||'—')}</td><td>${rs(c.amt)}</td><td>${c.approved?rs(c.approved):'—'}</td><td><select data-c="cst" data-id="${c.id}" aria-label="Status">${opts(CST,c.status)}</select>${c.ref?`<br><small>${esc(c.ref)}</small>`:''}</td></tr>`}).join('')||'<tr><td colspan="7">No claims match.</td></tr>'}</tbody></table></div>
 <div class="grid2"><section class="card"><h2>Patients by scheme</h2>${byS.map(([s,n])=>`<div class="bar"><span>${s}</span><div><i style="width:${n/mx*100}%"></i></div><b>${n}</b></div>`).join('')||'<small>None yet.</small>'}</section>
 <section class="card"><h2>Scheme patients</h2>${sp.map(p=>`<div class="row" data-a="pt" data-id="${p.id}"><div><b>${esc(p.name)}</b><small>${esc(p.payer)} · ${esc(p.sid||'no card no.')} · ${esc(p.dept||'')}</small></div>${pill(p.payer,'warn')}</div>`).join('')||'<small>None yet.</small>'}</section></div>`};

/* ---- expenses ---- */
V.exp=()=>{const mine=S.expenses.filter(x=>inMonth(x.date));const sp=monthSpend();const coll=sum(S.pays.filter(p=>inMonth(p.date)),p=>p.amt);
 const cats=ECAT.map(c=>[c,sum(mine.filter(x=>x.cat===c),x=>x.amt)]).filter(x=>x[1]).sort((a,b)=>b[1]-a[1]);const mx=Math.max(1,...cats.map(x=>x[1]));
 return `<h1>Expenses · ${month}</h1>
 <div class="kpis"><div class="kpi"><span>Collected from patients</span><b>${rs(coll)}</b></div><div class="kpi"><span>Expenses</span><b>${rs(sp.e)}</b></div><div class="kpi"><span>Salaries paid</span><b>${rs(sp.sal)}</b></div><div class="kpi"><span>Paid to labs</span><b>${rs(sp.lab)}</b></div><div class="kpi ${coll-sp.all>=0?'grn':'red'}"><span>Left this month</span><b>${rs(coll-sp.all)}</b></div></div>
 <section class="card"><h2>Add an expense</h2><form class="grid" data-f="exp">
  <label>Date<input id="x-date" name="date" type="date" value="${T}" required></label><label>Category<select id="x-cat" name="cat">${opts(ECAT)}</select></label>
  <label>What for<input id="x-item" name="item" required></label><label>Amount (₹)<input id="x-amt" name="amt" type="number" min="1" required></label>
  <label>Paid by<select id="x-mode" name="mode">${opts(MODES)}</select></label><button class="btn">Add</button></form></section>
 <div class="grid2"><section class="card"><h2>Where the money went</h2>${cats.map(([c,n])=>`<div class="bar"><span>${c}</span><div><i style="width:${n/mx*100}%"></i></div><b>${rs(n)}</b></div>`).join('')||'<small>No expenses yet.</small>'}</section>
 <section class="card"><h2>This month's expenses</h2>${[...mine].sort((a,b)=>b.date.localeCompare(a.date)).map(x=>`<div class="li"><div><b>${esc(x.item)}</b><small>${esc(x.cat)} · ${fd(x.date)} · ${esc(x.mode)}</small></div><b>${rs(x.amt)}</b></div>`).join('')}</section></div>`};

const POST=['Ordered','Shipped','Received','Cancelled'];
const VN=id=>S.vendors.find(v=>v.id===id)||{name:'—'};
V.stock=()=>{const st=S.st||'po';const open=S.pos.filter(p=>['Ordered','Shipped'].includes(p.status));const unpaid=sum(S.pos.filter(p=>!p.paid&&p.status!=='Cancelled'),p=>p.amt);
 const tabs=`<nav class="tabs"><button data-a="st" data-v="po" class="${st==='po'?'on':''}">Purchase orders</button><button data-a="st" data-v="ven" class="${st==='ven'?'on':''}">Vendors</button><button data-a="st" data-v="inv" class="${st==='inv'?'on':''}">Stock in clinic</button></nav>`;
 const head=`<div class="head"><h1>Stock & vendors</h1><div class="actions" style="margin:0"><button class="btn" data-a="modal" data-v="addven">+ Add vendor</button></div></div><div class="kpis"><div class="kpi hi"><span>Orders on the way</span><b>${open.length}</b></div><div class="kpi red"><span>To pay vendors</span><b>${rs(unpaid)}</b></div><div class="kpi"><span>Items running low</span><b>${S.stock.filter(s=>s.qty<s.min).length}</b></div><div class="kpi"><span>Vendors</span><b>${S.vendors.length}</b></div></div>${tabs}`;
 if(st==='po')return head+`<section class="card"><h2>New purchase order</h2><form class="grid" data-f="po">
  <label>Vendor<span class="otp"><select id="po-v" name="vid">${opts(S.vendors.map(v=>[v.id,v.name]))}</select><button type="button" class="ghost" data-a="modal" data-v="addven">+ New</button></span></label><label class="full">Items<input id="po-i" name="items" required placeholder="e.g. Composite A2 × 10, GIC cement × 4, RCT files × 5"></label>
  <label>Amount (₹)<input id="po-a" name="amt" type="number" min="0" required></label><label>Expected by<input id="po-e" name="expected" type="date" value="${d(5)}"></label><label>Bill / invoice<input id="po-f" name="file" type="file"></label><button class="btn">Place order</button></form>${S.vendors.length?'':'<p class="note" style="margin-top:8px">Add a vendor first in the Vendors tab.</p>'}</section>
  <div class="card flush"><table class="stack"><thead><tr><th>Order</th><th>Vendor</th><th>Items</th><th>Amount</th><th>Expected</th><th>Where is it</th><th>Status</th><th>Payment</th></tr></thead><tbody>${[...S.pos].sort((a,b)=>b.ordered.localeCompare(a.ordered)).map(p=>`<tr><td>${p.id}<br><small>ordered ${fd(p.ordered)}</small></td><td>${esc(VN(p.vid).name)}</td><td>${esc(p.items)}${p.file?`<br><small>${esc(p.file)}</small>`:''}</td><td>${rs(p.amt)}</td><td>${p.status==='Received'?`<span class="okt">came ${fd(p.recv)}</span>`:fd(p.expected)+(p.expected<T&&['Ordered','Shipped'].includes(p.status)?' '+pill('Late','bad'):'')}</td><td><input data-c="track" data-id="${p.id}" value="${esc(p.track)}" placeholder="Courier & tracking no." aria-label="Tracking" style="min-height:38px;min-width:150px"></td><td><select data-c="post" data-id="${p.id}" aria-label="Order status">${opts(POST,p.status)}</select></td><td>${p.paid?pill('Paid','ok'):`<button class="btn sm" data-a="popay" data-id="${p.id}">Mark paid</button>`}</td></tr>`).join('')||'<tr><td colspan="8">No orders yet.</td></tr>'}</tbody></table></div>`;
 if(st==='ven')return head+`<section class="card"><h2>Add a vendor</h2><p class="note">Save each supplier once: aligner company, dental depot, lab material shop. Then pick them when you place an order.</p><form class="grid" data-f="ven"><label>Vendor name<input id="vn-n" name="name" required></label><label>Contact person<input id="vn-c" name="contact"></label><label>Phone<input id="vn-p" name="phone" inputmode="tel"></label><label>What they supply<input id="vn-s" name="supplies" placeholder="e.g. Aligners, cement, zinc oxide"></label><label>GSTIN<input id="vn-g" name="gst"></label><label>Address<input id="vn-a" name="addr"></label><button class="btn">Save vendor</button></form></section><h2 style="margin-top:6px">Your vendors (${S.vendors.length})</h2><div class="cards">${S.vendors.map(v=>{const o=S.pos.filter(p=>p.vid===v.id);const due=sum(o.filter(p=>!p.paid&&p.status!=='Cancelled'),p=>p.amt);return `<section class="card"><h2>${esc(v.name)}</h2><small>${esc(v.supplies)}</small><dl class="facts" style="margin-top:10px"><div><dt>Contact</dt><dd>${esc(v.contact)}</dd></div><div><dt>Phone</dt><dd>${esc(v.phone)}</dd></div><div><dt>Orders</dt><dd>${o.length}</dd></div><div><dt>To pay</dt><dd class="${due?'due':'okt'}">${due?rs(due):'Nil'}</dd></div><div><dt>GSTIN</dt><dd>${esc(v.gst||'—')}</dd></div><div><dt>Address</dt><dd>${esc(v.addr||'—')}</dd></div></dl></section>`}).join('')||'<p class="note">No vendors yet. Add your first vendor above.</p>'}</div>`;
 return head+`<div class="card flush"><table class="stack"><thead><tr><th>Item</th><th>In stock</th><th>Keep at least</th><th>Status</th><th>Adjust</th></tr></thead><tbody>${S.stock.map((s,i)=>`<tr><td><b>${esc(s.item)}</b></td><td>${s.qty} ${esc(s.unit)}</td><td>${s.min}</td><td>${s.qty<s.min?pill('Reorder','bad'):pill('OK','ok')}</td><td><button class="ghost sm" data-a="qty" data-id="${i}" data-v="-1" aria-label="Use one">−1</button> <button class="ghost sm" data-a="qty" data-id="${i}" data-v="1" aria-label="Add one">+1</button></td></tr>`).join('')}</tbody></table></div>
 <section class="card"><h2>Add stock item</h2><form class="grid" data-f="item"><label>Item<input id="k-item" name="item" required></label><label>Quantity<input id="k-qty" name="qty" type="number" min="0" required></label><label>Unit<input id="k-unit" name="unit" placeholder="boxes"></label><label>Keep at least<input id="k-min" name="min" type="number" min="0" value="5"></label><button class="btn">Add</button></form></section>`};
V.chat=()=>{if(!S.chatWith){if(!S.patients.length)return '<h1>Chat & WhatsApp</h1><p class="note">No patients yet. Chats appear here once patients are added.</p>';S.chatWith=S.patients[0].id}const ids=Object.keys(S.chats).sort((a,b)=>(S.unread.includes(b)-S.unread.includes(a)));if(!S.chats[S.chatWith])S.chats[S.chatWith]=[];
 const p=P(S.chatWith);const last=(S.chats[S.chatWith]||[]).slice(-1)[0];
 return `<div class="head"><h1>Chat & WhatsApp</h1><label style="min-width:220px">Start a chat with<select id="newchat" data-c="newchat">${opts([['','Choose patient'],...S.patients.map(x=>[x.id,x.name])],'')}</select></label></div>
 <p class="note">Messages from the patient portal and from WhatsApp land in one inbox. WhatsApp sending goes live once the clinic's WhatsApp Business number is connected.</p>
 <div class="card flush chat"><div class="clist">${(ids.includes(S.chatWith)?ids:[S.chatWith,...ids]).map(id=>{const l=(S.chats[id]||[]).slice(-1)[0];return `<button data-a="chatwith" data-id="${id}" class="${id===S.chatWith?'on':''}"><b>${esc(P(id).name)}${S.unread.includes(id)?'<em>new</em>':''}</b><small>${l?esc(l.t):'No messages'}</small></button>`}).join('')}</div>
 <div class="cpane"><div class="chead"><div><b>${esc(p.name)}</b> <small>${esc(p.phone||'')} · ${esc(p.treat||'')}</small></div><button class="ghost sm" data-a="pt" data-id="${p.id}">Patient file</button></div>
 ${thread(S.chatWith,'cl')}
 <form class="reply" data-f="msg"><input type="hidden" name="pid" value="${p.id}"><input type="hidden" name="side" value="cl"><select id="c-ch" name="ch" aria-label="Send via">${opts([['portal','Portal chat'],['whatsapp','WhatsApp']],last&&last.ch||'portal')}</select><input id="c-msg" name="t" placeholder="Type a reply" autocomplete="off" aria-label="Message"><button class="btn">Send</button></form></div></div>`};
V.ban=()=>{const st=b=>!b.on?pill('Off',''):b.to<T?pill('Ended',''):b.from>T?pill('Scheduled','warn'):pill('Live now','ok');
 const mk=S.mk||'ban';const doneToday=S.appts.filter(a=>a.date===T&&a.status==='Done').length;
 const T4=[['ban','Offer pop-ups'],['wa','WhatsApp messages'],['ig','Instagram reels'],['ref','Reviews & referrals']];
 const how=(a,b,c)=>`<ol class="how"><li><b>1</b>${a}</li><li><b>2</b>${b}</li><li><b>3</b>${c}</li></ol>`;
 let body='';
 if(mk==='ban')body=how('Type the offer and pick the dates','It goes live on the patient portal on the start date','Patients see it as a pop-up when they log in')+`
 <div class="grid2"><section class="card"><h2>Create an offer pop-up</h2><form class="grid" data-f="ban">
  <label class="full">Offer title<input id="n-title" name="title" required placeholder="e.g. Ugadi smile offer"></label>
  <label class="full">One line about the offer<input id="n-sub" name="sub" required placeholder="e.g. Free scaling with every check-up"></label>
  <label>Show from<input id="n-from" name="from" type="date" value="${T}" required></label>
  <label>Until<input id="n-to" name="to" type="date" value="${d(7)}" required></label>
  <label>Side colour<select id="n-tone" name="tone">${opts([['blue','Blue'],['coral','Coral'],['gold','Gold']])}</select></label>
  <button class="btn">Create offer</button></form></section>
 <section class="card"><h2>What the patient sees</h2><p class="note">This pops up after the patient logs in to the portal.</p>${S.banners[0]?bannerHTML(S.banners[0],true):'<small>No offers yet.</small>'}</section></div>
 <h2>Your offers (${S.banners.length})</h2><div class="blist">${S.banners.map(b=>`<div class="card bitem">${bannerHTML(b)}<div class="actions">${st(b)}<button class="ghost sm" data-a="bt" data-id="${b.id}">${b.on?'Turn off':'Turn on'}</button><button class="ghost sm wa" data-a="bwa" data-id="${b.id}">Also send on WhatsApp</button><button class="ghost sm" data-a="bdel" data-id="${b.id}">Delete</button></div></div>`).join('')||'<p class="note">No offers yet.</p>'}</div>`;
 if(mk==='wa')body=how('Choose which patients','Type your message','It goes to their WhatsApp from the clinic number')+`
 <section class="card"><h2>Send a WhatsApp message to many patients</h2><form class="grid" data-f="bc">
  <label class="full">Send to<select id="bc-aud" name="aud">${opts([['all','All patients'],['old','Not visited in 6 months'],['due','Patients with dues'],['sch','EHS / scheme patients'],...SRC.map(s=>['src:'+s,'Came from '+s])])}</select></label>
  <label class="full">Message<textarea id="bc-msg" name="msg" required placeholder="e.g. Time for your 6-month check-up! Book this week and get free scaling."></textarea></label>
  <button class="btn wa full">Send on WhatsApp</button></form></section>`;
 if(mk==='ig')body=how('Paste your Instagram reel link','It is saved for this clinic','Reels play on every patient\'s portal home page')+`
 <section class="card"><h2>Add an Instagram reel</h2><form class="grid" data-f="reel"><label>Instagram handle<input id="ig-h" name="handle" value="${esc(S.insta.handle)}" placeholder="yourclinic"></label><label>Reel link<input id="ig-u" name="url" type="url" placeholder="https://www.instagram.com/reel/…"></label><label>Title<input id="ig-t" name="title" placeholder="e.g. Painless root canal"></label><button class="btn">Save</button></form></section>
 <section class="card"><div class="ig"><h2 style="margin:0">Reels on the patient portal (${S.insta.reels.length})</h2>${S.insta.handle?`<a href="https://www.instagram.com/${encodeURIComponent(S.insta.handle)}/" target="_blank" rel="noopener">@${esc(S.insta.handle)}</a>`:''}</div><div class="rrow" style="margin-top:10px">${S.insta.reels.map((r,i)=>reelTile(r,i,true)).join('')||'<small>No reels yet.</small>'}</div></section>`;
 if(mk==='ref'){const r={};S.patients.forEach(p=>{if(p.ref)r[p.ref]=(r[p.ref]||0)+1});const src={};S.patients.forEach(p=>src[p.source]=(src[p.source]||0)+1);
  body=`<div class="grid2"><section class="card"><h2>Ask for Google reviews</h2><p>${doneToday} patient${doneToday===1?'':'s'} finished treatment today. Send them a thank-you with your Google review link.</p><div class="actions"><button class="ghost wa" data-a="review">Send review request on WhatsApp</button></div></section>
  <section class="card"><h2>Where patients came from</h2>${Object.entries(src).sort((a,b)=>b[1]-a[1]).map(([k,n])=>`<div class="li"><span>${esc(k)}</span><b>${n}</b></div>`).join('')||'<small>No patients yet.</small>'}</section>
  <section class="card"><h2>Top referrers</h2>${Object.entries(r).sort((a,b)=>b[1]-a[1]).map(([k,n])=>`<div class="li"><span>${esc(k)}</span><b>${n} referral${n>1?'s':''}</b></div>`).join('')||'<small>No referrals yet.</small>'}</section></div>`}
 return `<h1>Marketing</h1><p class="note">Four simple tools to bring patients back. Pick one.</p>
 <nav class="mtabs">${T4.map(([k,l])=>`<button data-a="mk" data-v="${k}" class="${mk===k?'on':''}">${ic({ban:'ban',wa:'chat',ig:'play',ref:'pts'}[k])}<span>${l}</span></button>`).join('')}</nav>${body}`};V.set=()=>{const c=S.clinic;return `<h1>Settings</h1>
 <section class="card"><h2>Clinic details</h2><p class="note">These appear on every invoice and prescription.</p><form class="grid" data-f="set">
  <label>Clinic name<input id="cs-name" name="name" value="${esc(c.name)}"></label><label>Address<input id="cs-addr" name="addr" value="${esc(c.addr)}"></label>
  <label>Phone<input id="cs-ph" name="phone" value="${esc(c.phone)}"></label><label>Timings<input id="cs-h" name="hours" value="${esc(c.hours)}"></label>
  <div style="display:flex;gap:10px;align-items:end">${clinicLogo(c,true)}<label style="flex:1">Clinic logo<input id="cs-logo" type="file" accept="image/png,image/jpeg,image/webp" data-c="logo"></label></div><button class="btn">Save</button></form>
  <p class="note" style="margin-top:8px">The clinic's logo shows at the top right of the panel, the patient portal, invoices and payslips. Smile Care Panel's name stays at the top left.</p></section>
 ${(()=>{const z=c.rzp||{};return `<section class="card"><h2>Online payments (Razorpay)</h2><p class="note">Demo settings only. Use a test Key ID. No live payments are made.</p>
  <form class="grid" data-f="rzp"><label class="chips full"><input type="checkbox" id="rz-on" name="on"${z.on?' checked':''}>Accept online payments</label>
  <label>Razorpay Key ID<input id="rz-k" name="key" value="${esc(z.key||'')}" placeholder="From your Razorpay dashboard"></label>
  <label>Key secret<input id="rz-s" type="password" disabled placeholder="Disabled in local demo"></label>
  <button class="btn">Save</button></form>
  <p class="note" style="margin-top:8px">${z.on?'On: invoices get a "Send payment link" button, and patients can pay balances from the portal.':'Off: patients pay at the counter.'}</p></section>`})()}
 <section class="card"><h2>Treatment price list</h2><p class="note">Used to fill rates automatically when making an invoice.</p>
  ${S.prices.map((x,i)=>`<div class="li"><span>${esc(x[0])}</span><span class="actions" style="margin:0"><b>${rs(x[1])}</b><button class="ghost sm" data-a="delprice" data-id="${i}" aria-label="Remove ${esc(x[0])}">×</button></span></div>`).join('')}
  <form class="grid" data-f="price" style="margin-top:10px"><label>Treatment<input id="pp-t" name="t" required></label><label>Rate (₹)<input id="pp-r" name="r" type="number" min="0" required></label><button class="ghost">Add to list</button></form></section>
 <section class="card"><h2>Users & access</h2>
  <div class="li"><div><b>Doctor (owner)</b><small>Everything: income, expenses, salaries, settings</small></div>${pill('Full access','ok')}</div>
  <div class="li"><div><b>Front desk</b><small>Patients, appointments, billing, labs, chat</small></div>${pill('Limited','warn')}</div>
  <div class="li"><div><b>Patients</b><small>Only their own visits, bills, records and chat, on the portal</small></div>${pill('Own data','')}</div>
  <p class="note" style="margin-top:10px">Each person gets their own login in the final build.</p></section>
 <section class="card"><h2>Activity log</h2><p class="note">Who did what, so nothing goes missing.</p>${S.log.slice(0,15).map(l=>`<div class="li"><div>${esc(l.t)}<small>${esc(l.who)}</small></div><small>${esc(l.at)}</small></div>`).join('')||'<small>Nothing yet.</small>'}</section>`};
const admin=()=>{if(!S.auth)return staffLogin();const doc=isDoc();if(!doc&&DOC_ONLY.includes(S.tab))S.tab='dash';
 const badge={chat:S.unread.length,labs:S.labs.filter(l=>labSt(l)==='Overdue').length,stock:S.stock.filter(s=>s.qty<s.min).length,appt:S.appts.filter(a=>a.status==='Requested').length};
 const cur=S.tab==='file'?'pts':S.tab;
 return `<div class="adm"><nav class="side" aria-label="Clinic sections"><label class="who">Signed in as<select id="role" data-c="role">${opts([['doctor','Doctor · full access'],['desk','Front desk · limited']],S.role)}</select></label>${NAV.filter(([k])=>doc||!DOC_ONLY.includes(k)).map(([k,l])=>`<button data-a="nav" data-v="${k}" class="${cur===k?'on':''}">${ic(k)}<span>${l}</span>${badge[k]?`<em>${badge[k]}</em>`:''}</button>`).join('')}<button data-a="slogout" style="margin-top:8px">${ic('out')}<span>Log out</span></button></nav><main class="main">${V[S.tab]()}</main></div>`};

/* ---------- Modals ---------- */
const M={};
M.invv=id=>{const i=S.inv.find(x=>x.id===id);const p=P(i.pid);const c=S.clinic;const ps=S.pays.filter(x=>x.inv===id);
 return `<div class="invdoc"><div class="ih"><div><b>${esc(c.name)}</b><small>${esc(c.addr)}</small><small>${esc(c.phone)}</small></div><div style="text-align:right"><b>Invoice</b><small>${i.id}</small><small>${fdy(i.date)}</small></div></div>
 <div class="ip"><div><small>Bill to</small><b>${esc(p.name)}</b> <small>${p.id} · ${esc(p.phone)}</small><small>${esc(p.age)} · ${esc(p.gender)} · ${esc(p.area)}</small></div><div><small>Doctor</small>${esc(i.doc)}</div></div>
 <div class="scroll"><table><thead><tr><th>Treatment</th><th>Tooth</th><th class="r">Qty</th><th class="r">Rate</th><th class="r">Amount</th></tr></thead><tbody>${i.items.map(x=>`<tr><td>${esc(x.t)}</td><td>${esc(x.tooth||'—')}</td><td class="r">${x.qty}</td><td class="r">${rs(x.rate)}</td><td class="r">${rs(x.qty*x.rate)}</td></tr>`).join('')}</tbody></table></div>
 <div class="tot"><span>Subtotal ${rs(sub(i))}</span>${i.disc?`<span>Discount − ${rs(i.disc)}</span>`:''}<b>Total ${rs(tot(i))}</b><span>Paid ${rs(paidOf(i))}</span><span class="${bal(i)?'due':'okt'}">${bal(i)?'Balance '+rs(bal(i)):'Fully paid'}</span></div>
 ${ps.length?`<h3>Payments</h3>${ps.map(x=>`<div class="li"><span>${fd(x.date)} · ${esc(x.mode)}</span><b>${rs(x.amt)}</b></div>`).join('')}`:''}
 ${i.note?`<p class="note" style="margin-top:10px">Note: ${esc(i.note)}</p>`:''}</div>
 <div class="actions">${bal(i)?`<button class="btn" data-a="modal" data-v="pay" data-id="${i.id}">Collect payment</button>`:''}${bal(i)&&(S.clinic.rzp||{}).on?`<button class="ghost" data-a="paylink" data-id="${i.id}">Send Razorpay payment link</button>`:''}<button class="ghost wa" data-a="wainv" data-id="${i.id}">Send invoice on WhatsApp</button><small>Print and PDF download come in the final build.</small></div>`};
M.pay=id=>{const i=S.inv.find(x=>x.id===id);return `<h2>Collect payment</h2><p>${esc(P(i.pid).name)} · ${i.id} · balance <b>${rs(bal(i))}</b></p>
 <form class="grid" data-f="pay" style="margin-top:14px"><input type="hidden" name="inv" value="${i.id}"><label>Amount (₹)<input id="p-amt" name="amt" type="number" min="1" max="${bal(i)}" value="${bal(i)}" required></label><label>Paid by<select id="p-mode" name="mode">${opts(MODES)}</select></label><button class="btn">Save payment</button></form>`};
M.addven=()=>`<h2>Add a vendor</h2><p class="note">e.g. Hyderabad Dental Depot, aligner company, cement supplier.</p><form class="grid" data-f="ven"><label>Vendor name<input id="vn-n" name="name" required></label><label>Contact person<input id="vn-c" name="contact"></label><label>Phone<input id="vn-p" name="phone" inputmode="tel"></label><label>What they supply<input id="vn-s" name="supplies" placeholder="e.g. Aligners, cement, zinc oxide"></label><label>GSTIN<input id="vn-g" name="gst"></label><label>Address<input id="vn-a" name="addr"></label><button class="btn">Save vendor</button></form>`;
M.addpt=()=>`<h2>Add patient</h2><form class="grid" data-f="addpt">
 <label>Full name<input id="a-name" name="name" required></label><label>Phone<input id="a-phone" name="phone" inputmode="tel" required></label>
 <label>Age<input id="a-age" name="age" type="number" min="0"></label><label>Gender<select id="a-g" name="gender">${opts(['F','M','Other'])}</select></label>
 <label>Area / address<input id="a-area" name="area"></label><label>Email<input id="a-email" name="email" type="email"></label>
 <label>How did they find us?<select id="a-src" name="source">${opts(SRC)}</select></label><label>Referred by<input id="a-ref" name="ref" placeholder="Doctor or patient name"></label>
 <label>Treatment<input id="a-treat" name="treat" placeholder="e.g. Braces"></label><label>Chief complaint<input id="a-cc" name="complaint"></label>
 <label>Pays by<select id="a-pay" name="payer">${opts(SCH)}</select></label><label>Scheme card / policy no.<input id="a-sid" name="sid" placeholder="For EHS, CGHS, insurance"></label>
 <label>Employee ID<input id="a-emp" name="emp"></label><label>Department / company<input id="a-dept" name="dept"></label>
 <button class="btn">Save patient</button></form>`;
M.imp=()=>`<h2>Import patients from Excel</h2><p>Bring in the clinic's old patient list in one go. In Excel, keep these columns in the first row, then use File → Save As → CSV.</p>
 <div class="code" style="margin:12px 0">name,phone,age,gender,area,source,referred by,treatment</div>
 <label>Choose the CSV file<input type="file" id="csv" accept=".csv,text/csv" data-c="csv"></label>
 <p class="note" style="margin-top:10px">Rows without a name are skipped. Source can be Referral, Instagram, Google, Facebook, Walk-in, WhatsApp or YouTube.</p>`;
M.lab=id=>{const l=LB(id);const o=S.labs.filter(x=>x.lid===id);const owe=labBilled(id)-labPaid(id);
 return `<h2>${esc(l.name)}</h2>
 <form class="grid" data-f="labedit"><input type="hidden" name="id" value="${id}"><label>Contact person<input id="le-c" name="contact" value="${esc(l.contact)}"></label><label>Phone<input id="le-ph" name="phone" value="${esc(l.phone)}"></label><label>Address<input id="le-a" name="addr" value="${esc(l.addr)}"></label><label>Work they do<input id="le-w" name="works" value="${esc(l.works)}"></label><label class="full">Notes<input id="le-n" name="note" value="${esc(l.note)}"></label><button class="ghost">Save details</button></form>
 ${isDoc()?`<h3>Account</h3><div class="pbox"><div><small>Total billed</small><b>${rs(labBilled(id))}</b></div><div><small>Paid</small><b>${rs(labPaid(id))}</b></div><div><small>Balance</small><b class="${owe>0?'due':'okt'}">${rs(owe)}</b></div></div>
 <form class="grid" data-f="labpay"><input type="hidden" name="lid" value="${id}"><label>Pay lab (₹)<input id="lp-amt" name="amt" type="number" min="1" value="${Math.max(owe,0)||''}" required></label><label>Paid by<select id="lp-mode" name="mode">${opts(MODES)}</select></label><button class="btn">Record payment</button></form>
 ${S.labPays.filter(x=>x.lid===id).map(x=>`<div class="li"><span>${fd(x.date)} · ${esc(x.mode)}</span><b>${rs(x.amt)}</b></div>`).join('')}`:''}
 <h3>Orders (${o.length})</h3>${o.map(x=>`<div class="li"><div>${esc(x.work)} · ${esc(P(x.pid).name)}<small>sent ${fd(x.sent)} · due ${fd(x.due)} · ${rs(x.cost)}</small></div>${pill(labSt(x))}</div>`).join('')||'<small>None yet.</small>'}
 <h3>Documents</h3>${S.labDocs.filter(x=>x.lid===id).map(docRow).join('')||'<small>None yet.</small>'}${upload('ld',LDOC,'labdoc',id)}`};
const stFields=s=>`<label>Full name<input id="sf-name" name="name" value="${esc(s.name||'')}" required></label><label>Role<input id="sf-role" name="role" value="${esc(s.role||'')}" required></label>
 <label>Phone<input id="sf-ph" name="phone" value="${esc(s.phone||'')}"></label><label>Joined on<input id="sf-j" name="joined" type="date" value="${esc(s.joined||T)}"></label>
 <label>Address<input id="sf-a" name="addr" value="${esc(s.addr||'')}"></label><label>Bank & account (for salary)<input id="sf-b" name="bank" value="${esc(s.bank||'')}" placeholder="Bank name, branch"></label>
 <h3 class="full" style="margin-bottom:0">Salary structure (monthly)</h3>
 <label>Basic (₹)<input id="sf-basic" name="basic" type="number" min="0" value="${s.basic??''}" required></label><label>Allowances (₹)<input id="sf-allow" name="allow" type="number" min="0" value="${s.allow??0}"></label>
 <label>PF (₹)<input id="sf-pf" name="pf" type="number" min="0" value="${s.pf??0}"></label><label>ESI (₹)<input id="sf-esi" name="esi" type="number" min="0" value="${s.esi??0}"></label>
 <label>Professional tax (₹)<input id="sf-pt" name="pt" type="number" min="0" value="${s.pt??200}"></label><label>TDS (₹)<input id="sf-tds" name="tds" type="number" min="0" value="${s.tds??0}"></label>`;
M.addst=()=>`<h2>Add staff member</h2><form class="grid" data-f="staff">${stFields({})}<button class="btn">Save</button></form>`;
M.st=id=>{const s=S.staff.find(x=>x.id===id);const p=pr(id);
 return `<h2>${esc(s.name)}</h2><small>${esc(s.role)} · joined ${fdy(s.joined)}</small>
 <h3>This month (${month})</h3><form class="grid" data-f="prm"><input type="hidden" name="id" value="${id}">
  <label>Leave without pay (days)<input id="pm-lop" name="lop" type="number" min="0" max="30" value="${p.lop}"></label><label>Advance to recover (₹)<input id="pm-adv" name="adv" type="number" min="0" value="${p.adv}"></label><button class="ghost">Update</button></form>
 <div class="pbox"><div><small>Gross</small><b>${rs(gross(s))}</b></div><div><small>Deductions</small><b>${rs(ded(s,p))}</b></div><div><small>Net pay</small><b>${rs(net(s,p))}</b></div><div><small>Status</small>${p.paid?pill('Paid'):pill('Pending')}</div></div>
 <div class="actions" style="margin-top:0"><button class="ghost sm" data-a="modal" data-v="slip" data-id="${id}">View payslip</button>${p.paid?'':`<button class="btn sm" data-a="paysal" data-id="${id}">Mark paid</button>`}</div>
 <h3>Profile & salary structure</h3><form class="grid" data-f="stedit"><input type="hidden" name="id" value="${id}">${stFields(s)}<button class="btn">Save profile</button></form>
 <h3>Documents & proofs</h3>${s.docs.map(docRow).join('')||'<small>None uploaded yet.</small>'}${upload('sd',SDOC,'stdoc',id)}`};
M.slip=id=>{const s=S.staff.find(x=>x.id===id);const p=pr(id);const c=S.clinic;
 const L=[['Basic',s.basic],['Allowances',s.allow]],D=[['PF',s.pf],['ESI',s.esi],['Professional tax',s.pt],['TDS',s.tds],['Advance recovery',p.adv],[`Leave without pay (${p.lop} days)`,lopAmt(s,p)]].filter(x=>Number(x[1]));
 return `<div class="invdoc"><div class="ih"><div><b>${esc(c.name)}</b><small>${esc(c.addr)}</small></div><div style="text-align:right"><b>Payslip</b><small>${month}</small></div></div>
 <div class="ip"><div><small>Employee</small><b>${esc(s.name)}</b><small>${esc(s.role)}</small></div><div><small>Status</small>${p.paid?`Paid ${fd(p.on)} · ${esc(p.mode)}`:'Pending'}</div></div>
 <div class="grid2" style="margin:0"><div><h3 style="margin-top:0">Earnings</h3>${L.map(x=>`<div class="li"><span>${x[0]}</span><b>${rs(x[1])}</b></div>`).join('')}<div class="li"><b>Gross</b><b>${rs(gross(s))}</b></div></div>
 <div><h3 style="margin-top:0">Deductions</h3>${D.map(x=>`<div class="li"><span>${esc(x[0])}</span><b>${rs(x[1])}</b></div>`).join('')||'<small>None</small>'}<div class="li"><b>Total</b><b>${rs(ded(s,p))}</b></div></div></div>
 <div class="tot"><b>Net pay ${rs(net(s,p))}</b></div></div>
 <div class="actions"><button class="ghost wa" data-a="waslip" data-id="${id}">Send payslip on WhatsApp</button>${p.paid?'':`<button class="btn" data-a="paysal" data-id="${id}">Mark paid</button>`}</div>`};
M.paysal=id=>{const s=S.staff.find(x=>x.id===id);return `<h2>Pay ${esc(s.name)}</h2><p>Net pay for ${month}: <b>${rs(net(s,pr(id)))}</b></p><form class="grid" data-f="paysal" style="margin-top:12px"><input type="hidden" name="id" value="${id}"><label>Paid by<select id="ps-mode" name="mode">${opts(MODES,'Bank transfer')}</select></label><button class="btn">Confirm paid</button></form>`};
const modal=()=>{
 if(S.view==='patient'&&S.logged&&S.pop&&live()[0])return `<div class="back"><div class="modal" role="dialog" aria-modal="true" aria-label="Offer">${bannerHTML(live()[0],true)}<p style="margin-top:14px">Valid until ${fd(live()[0].to)}. Book a visit and mention this offer at the front desk.</p><div class="actions"><button class="btn" data-a="offer">Book a visit</button><button class="ghost" data-a="close">Maybe later</button></div></div></div>`;
 if(S.view!=='admin'||!S.modal)return '';
 const wide=['invv','st','slip','lab'].includes(S.modal.t);
 return `<div class="back"><div class="modal${wide?' wide':''}" role="dialog" aria-modal="true"><button class="x" data-a="close" aria-label="Close">×</button>${M[S.modal.t](S.modal.id)}</div></div>`};

/* ---------- Patient portal ---------- */
const register=()=>`<section class="hero"><div><h1>Register with the clinic</h1><p>Fill this once. Your details go straight into the clinic's patient list, and you can log in with your mobile number.</p>
 <form class="loginf" data-f="reg"><label>Full name<input id="g-name" name="name" required></label><label>Mobile number<input id="g-phone" name="phone" inputmode="tel" required></label>
 <label>Age<input id="g-age" name="age" type="number" min="0"></label><label>How did you hear about us?<select id="g-src" name="source">${opts(SRC)}</select></label>
 <label>Who referred you? (optional)<input id="g-ref" name="ref"></label><label>What do you need help with?<input id="g-treat" name="treat" placeholder="e.g. Tooth pain, braces"></label>
 <button class="btn">Register</button><small>Already registered? <button type="button" class="linkb" data-a="reg">Log in</button></small></form></div><div class="hart">${bigTooth}</div></section>`;
const login=()=>S.reg?register():`<section class="hero"><div><h1>Your smile, all in one place</h1><p>Log in with your mobile number to see your visits, treatment progress, prescriptions and bills, and chat with the clinic.</p>
 <form class="loginf" data-f="login"><label>Mobile number<input id="lph" name="ph" inputmode="tel" value="+91 98480 55501"></label>
 <label>OTP<span class="otp"><input id="otp" name="otp" inputmode="numeric" placeholder="6-digit code" autocomplete="one-time-code"><button type="button" class="ghost" data-a="otp">Send OTP</button></span></label>
 <button class="btn">Log in</button><small>Prototype: any code works. The real portal sends the OTP by SMS or WhatsApp.</small>
 <small>New patient? <button type="button" class="linkb" data-a="reg">Register here</button></small></form>
 <div class="demo"><b>Want to see what a patient sees after login?</b><small>Opens the portal as a sample patient: next visit, treatment progress, bills, reports, chat.</small><button class="ghost" data-a="demoPt">See patient view after login →</button></div></div><div class="hart">${bigTooth}</div></section>`;
const PV={};
PV.home=()=>{const p=P(S.me);const nx=S.appts.filter(a=>a.pid===S.me&&a.date>=T&&!['Done','No-show'].includes(a.status)).sort(byDT)[0];const b=ptBal(S.me);const lb=S.labs.filter(l=>l.pid===S.me&&l.status!=='Fitted');
 const done=(p.plan||[]).filter(x=>x[1]===1).length,all=(p.plan||[]).length;const nrep=S.docs.filter(x=>x.pid===S.me).length+S.rx.filter(r=>r.pid===S.me).length;
 return `<div class="psum"><button data-a="ptab" data-v="appts">${ic('appt')}<span><small>Next visit</small><b>${nx?(nx.date===T?'Today':fd(nx.date))+' · '+nx.time:'Not booked'}</b></span></button><button data-a="ptab" data-v="recs">${ic('dash')}<span><small>Treatment</small><b>${all?done+' of '+all+' steps done':esc(p.treat)}</b></span></button><button data-a="ptab" data-v="bills">${ic('bill')}<span><small>To pay</small><b>${b?rs(b):'All paid'}</b></span></button><button data-a="ptab" data-v="recs">${ic('rec')}<span><small>Reports & prescriptions</small><b>${nrep}</b></span></button></div>
 ${nx?`<div class="tile next"><div class="dblk"><b>${pd(nx.date).getDate()}</b>${pd(nx.date).toLocaleDateString('en-IN',{month:'short'})}</div><div><small>${nx.date===T?'Today':'Next visit'} · ${nx.time}</small><b style="display:block;font-size:18px">${esc(nx.what)}</b><small>${esc(nx.doc)} · ${esc(nx.status)}</small></div></div>`:''}
 <div class="tile"><h2 style="font-size:17px;margin-bottom:10px">Your treatment: ${esc(p.treat)}</h2>${steps(p)}</div>
 ${b?`<div class="tile dues"><div><small>Balance to pay</small><b>${rs(b)}</b></div><button class="btn" data-a="ptab" data-v="bills">View bill</button></div>`:''}
 ${lb.map(l=>`<div class="tile"><small>From the lab</small><p><b>${esc(l.work)}</b> — ${l.status==='Received'?'ready at the clinic':`being made, expected by ${fd(l.due)}`}.</p></div>`).join('')}
 <button class="ghost" style="align-self:start" data-a="ptab" data-v="chat">Message the clinic</button>
 ${S.insta.reels.length?`<section class="reels"><div class="ig"><h2>From our Instagram</h2>${S.insta.handle?`<a href="https://www.instagram.com/${encodeURIComponent(S.insta.handle)}/" target="_blank" rel="noopener">Follow @${esc(S.insta.handle)}</a>`:''}</div><div class="rrow">${S.insta.reels.map((r,i)=>reelTile(r,i,false)).join('')}</div></section>`:''}`};
PV.appts=()=>{const mine=S.appts.filter(a=>a.pid===S.me).sort(byDT);const up=mine.filter(a=>a.date>=T),past=mine.filter(a=>a.date<T).reverse();
 return `<h2>Visits</h2>${up.map(a=>`<div class="li"><div><b>${esc(a.what)}</b><small>${a.date===T?'Today':fd(a.date)} · ${a.time} · ${esc(a.doc)}</small></div>${pill(a.status)}</div>`).join('')||'<small>No upcoming visits.</small>'}
 <div class="tile"><h2 style="font-size:17px;margin-bottom:10px">Request a visit</h2><form class="grid" data-f="req">
 <label>Date<input id="r-date" name="date" type="date" min="${T}" value="${d(1)}" required></label><label>Time<input id="r-time" name="time" type="time" value="11:00" required></label>
 <label class="full">Reason<input id="r-what" name="what" value="${esc(S.prefill)}" placeholder="e.g. Tooth pain" required></label><button class="btn full">Send request</button></form></div>
 ${past.length?`<h3>Past visits</h3>${past.map(a=>`<div class="li"><div>${esc(a.what)}<small>${fd(a.date)} · ${esc(a.doc)}</small></div></div>`).join('')}`:''}`};
PV.bills=()=>{const inv=S.inv.filter(i=>i.pid===S.me);const b=ptBal(S.me);const pays=S.pays.filter(p=>inv.some(i=>i.id===p.inv));
 return `<h2>Bills</h2>${b?`<div class="tile dues"><div><small>Total balance</small><b>${rs(b)}</b></div><button class="btn" data-a="paynow">Pay online</button></div>`:'<div class="tile"><b class="okt">All paid. Thank you!</b></div>'}
 ${inv.map(i=>`<div class="li"><div><b>${esc(items(i))}</b><small>${i.id} · ${fd(i.date)} · ${rs(tot(i))}</small></div>${bal(i)?`<span class="due">${rs(bal(i))} due</span>`:pill('Paid','ok')}</div>`).join('')}
 <h3>Payments made</h3>${pays.map(p=>`<div class="li"><div>${rs(p.amt)}<small>${fd(p.date)} · ${esc(p.mode)}</small></div></div>`).join('')||'<small>None yet.</small>'}`};
PV.recs=()=>{const dc=S.docs.filter(x=>x.pid===S.me);const lb=S.labs.filter(l=>l.pid===S.me);const rx=S.rx.filter(r=>r.pid===S.me);const nt=S.notes.filter(n=>n.pid===S.me).sort(byDT).reverse();
 return `<h2>Records</h2><h3>Prescriptions</h3>${rx.map(r=>`<div class="rx"><b>${fd(r.date)}</b> <small>${esc(r.doc)}</small>${r.items.map(x=>`<div class="li"><span>${esc(x[0])}</span><small>${esc(x[1])} · ${esc(x[2])}</small></div>`).join('')}${r.advice?`<small>Advice: ${esc(r.advice)}</small>`:''}</div>`).join('')||'<small>None yet.</small>'}
 <h3>Visit summaries</h3>${nt.map(n=>`<div class="li"><div><b>${esc(n.proc)}</b>${n.tooth?` · tooth ${esc(n.tooth)}`:''}<small>${fd(n.date)} · ${esc(n.doc)}</small></div></div>`).join('')||'<small>None yet.</small>'}
 <h3>X-rays & reports</h3>${dc.map(docRow).join('')||'<small>None yet.</small>'}
 <h3>Lab work</h3>${lb.map(l=>`<div class="li"><div>${esc(l.work)}<small>Expected ${fd(l.due)}</small></div>${pill(labSt(l)==='Overdue'?'In progress':l.status,'')}</div>`).join('')||'<small>None.</small>'}`};
PV.chat=()=>`<h2>Chat with the clinic</h2>${thread(S.me,'pt','pthread')}
 <form class="preply" data-f="msg"><input type="hidden" name="pid" value="${S.me}"><input type="hidden" name="side" value="pt"><input type="hidden" name="ch" value="portal"><input id="pt-msg" name="t" placeholder="Type a message" autocomplete="off" aria-label="Message"><button class="btn">Send</button></form>
 <small>The clinic replies here or on WhatsApp.</small>`;
const patient=()=>{if(!S.logged)return login();const p=P(S.me);const tabs=[['home','Home'],['appts','Visits'],['bills','Bills'],['recs','Records'],['chat','Chat']];
 return `<main class="pwrap"><p class="note">Patient portal preview · Changes are saved locally. Use test data only.</p><div class="portal"><div class="phead"><div><small>Welcome back</small><b>${esc(p.name.split(' ')[0])}</b></div><button class="ghost sm" data-a="logout">Log out</button></div>
 <nav class="ptabs" aria-label="Patient portal">${tabs.map(([k,l])=>`<button data-a="ptab" data-v="${k}" class="${S.ptab===k?'on':''}">${ic({home:'dash',appts:'appt',bills:'bill',recs:'rec',chat:'chat'}[k])}${l}</button>`).join('')}</nav>
 ${live().slice(0,1).map(b=>bannerHTML(b)).join('')}
 <div class="pbody${S.ptab==='home'?' home':''}">${PV[S.ptab]()}</div></div></main>`};

/* ---------- Render & events ---------- */
const app=$('app');
const top=()=>`<header class="top"><div class="brand"><img class="blogo" src="assets/img/bhavi-logo.webp" alt="Bhavi Creations logo"><div><b>Smile Care Panel</b><small>by Bhavi Creations · Local demo</small></div></div>
 <nav class="seg"><button data-a="view" data-v="patient" class="${S.view==='patient'?'on':''}">Patient portal</button><button data-a="view" data-v="admin" class="${S.view==='admin'?'on':''}">Clinic admin</button><button data-a="view" data-v="owner" class="${S.view==='owner'?'on':''}">All clinics</button></nav>
 ${S.view==='owner'?'':`<div class="cbrand"><div><b>${esc(S.clinic.name)}</b><small>${esc(S.clinic.addr||'')}</small></div>${clinicLogo(S.clinic)}</div>`}</header>`;
const staffLogin=()=>`<section class="hero"><div><h1>Clinic login</h1><p>Choose a clinic to preview. This local demo has no password protection.</p>
 <form class="loginf" data-f="slogin"><label>Clinic<select id="sl-c" name="c">${opts(S.clinics.map(c=>[c.id,c.name]),S.tenant)}</select></label>
 <label>Login as<select id="sl-r" name="r">${opts([['doctor','Doctor (owner)'],['desk','Front desk']],S.role)}</select></label>
 <label>User ID<input id="sl-u" name="u" value="doctor" autocomplete="username"></label>
 <label>Password<input id="sl-p" name="p" type="password" placeholder="Prototype: leave empty" autocomplete="current-password"></label>
 <button class="btn">Log in</button><small>Prototype: no password needed. In the final build each user has their own password.</small></form></div><div class="hart">${bigTooth}</div></section>`;
V.owner=()=>`<main class="main" style="margin:auto"><h1>All clinics using Smile Care Panel</h1><p class="note">Each clinic has separate records and settings. Anyone using this demo can switch clinics.</p>
 <div class="cards">${S.clinics.map(c=>{const n=c.patients,cl=c;return `<section class="card"><div style="display:flex;gap:12px;align-items:center">${clinicLogo(cl,true)}<div><h2 style="margin:0">${esc(c.name)}</h2><small>${esc(c.city)} · ${esc(c.contact||'')}</small></div></div>
  <dl class="facts" style="margin-top:12px"><div><dt>Plan</dt><dd>${esc(c.plan)}</dd></div><div><dt>Patients</dt><dd>${n}</dd></div><div><dt>Client since</dt><dd>${fdy(c.since)}</dd></div></dl>
  <div class="actions"><button class="btn sm" data-a="open" data-id="${c.id}">Open their panel</button>${c.id===S.tenant?pill('Open now','ok'):''}</div></section>`}).join('')}</div>
 <section class="card"><h2>Add a client clinic</h2><form class="grid" data-f="tenant"><label>Clinic name<input id="tn-n" name="name" required placeholder="e.g. Sri Sai Dental Care"></label><label>City<input id="tn-c" name="city"></label><label>Doctor / contact<input id="tn-d" name="contact"></label><label>Plan<select id="tn-p" name="plan">${opts(['Basic','Pro','Pro + WhatsApp'])}</select></label><button class="btn">Add clinic</button></form></section></main>`;
const render=()=>{const f=document.activeElement&&document.activeElement.id;
 if(S.tab==='file'&&!S.patients.some(p=>p.id===S.fid))S.tab='pts';
 // The admin panes are rebuilt when a dialog opens or a form updates.
 const side=app.querySelector('.side'),main=app.querySelector('.adm>.main');
 const sideX=side?.scrollLeft,sideY=side?.scrollTop,mainY=main?.scrollTop;
 app.innerHTML=top()+(S.view==='patient'?patient():S.view==='owner'?V.owner():admin())+modal()+(S.toast?`<div class="toast" role="status">${esc(S.toast)}</div>`:'');
 if(side)app.querySelector('.side')?.scrollTo(sideX,sideY);
 if(mainY)app.querySelector('.adm>.main')?.scrollTo(0,mainY);
 document.querySelectorAll('.thread').forEach(t=>t.scrollTop=t.scrollHeight);
 if(f&&/msg$|^d-/.test(f)&&$(f))$(f).focus();};
const adminTop=()=>app.querySelector('.adm>.main')?.scrollTo(0,0);
const openPt=id=>{S.view='admin';S.tab='file';S.fid=id;S.ftab='over';S.modal=null;adminTop()};

listen('click',async e=>{
 if(e.target.classList.contains('back')){S.modal=null;S.pop=false;render();return}
 const t=e.target.closest('[data-a]');if(!t)return;const a=t.dataset.a,v=t.dataset.v,id=t.dataset.id;
 if(t.tagName==='TR'&&e.target.closest('button'))return;
 switch(a){
  case 'view':if(v==='owner')S.clinics=await api();S.view=v;S.modal=null;break;
  case 'nav':S.tab=v;S.modal=null;adminTop();break;
  case 'ptab':S.ptab=v;break;
  case 'pt':openPt(id);break;
  case 'ftab':S.ftab=v;break;
  case 'lt':S.lt=v;break;
  case 'modal':S.modal={t:v,id};break;
  case 'close':S.modal=null;S.pop=false;break;
  case 'otp':toast('OTP sent (demo) — type any code');break;
  case 'reg':S.reg=!S.reg;break;
  case 'logout':S.logged=false;S.pop=false;break;
  case 'asPt':S.me=id;S.logged=true;S.ptab='home';S.view='patient';S.pop=false;scrollTo(0,0);break;
  case 'demoPt':S.me=(S.patients.find(p=>p.id==='P1001')||S.patients[0])?.id;if(!S.me){toast('Add a patient first');break}S.logged=true;S.ptab='home';S.pop=live().length>0;scrollTo(0,0);break;
  case 'mk':S.mk=v;break;
  case 'offer':S.pop=false;S.ptab='appts';S.prefill=live()[0]?live()[0].title:'';break;
  case 'paynow':toast((S.clinic.rzp||{}).on?'Razorpay checkout opens here in the final build':'Online payment is not switched on by the clinic. Please pay at the counter.');break;
  case 'paylink':toast(`Razorpay payment link for ${rs(bal(S.inv.find(x=>x.id===id)))} queued on WhatsApp (demo)`);break;
  case 'chatwith':
   if(S.unread.includes(id))await save(a,{pid:id});
   S.view='admin';S.tab='chat';S.chatWith=id;S.modal=null;break;
  case 'paysal':S.modal={t:'paysal',id};break;
  case 'qty':await save(a,{id:S.stock[+id].id,value:v});break;
  case 'bt':await save(a,{id});break;
  case 'bdel':await save(a,{id});toast('Banner deleted');break;
  case 'bwa':toast(`Offer queued for ${S.patients.length} patients on WhatsApp (demo)`);break;
  case 'wa1':toast(`WhatsApp opens for ${P(id).name} once the business number is connected`);break;
  case 'wainv':toast(`Invoice ${id} queued on WhatsApp (demo)`);break;
  case 'waslip':toast('Payslip queued on WhatsApp (demo)');break;
  case 'fuwa':toast('Follow-up reminders queued on WhatsApp (demo)');break;
  case 'remind':{const n=S.appts.filter(x=>x.date===d(1)&&x.status==='Booked').length;toast(`${n} reminder${n===1?'':'s'} queued on WhatsApp for tomorrow (demo)`);break}
  case 'newinv':S.draft=newDraft(id);S.tab='bill';S.modal=null;adminTop();break;
  case 'addrow':S.draft.items.push(it('','',1,0));break;
  case 'delrow':S.draft.items.splice(+id,1);if(!S.draft.items.length)S.draft.items.push(it('','',1,0));break;
  case 'clrinv':S.draft=newDraft();break;
  case 'planst':await save(a,{id,pid:S.fid});break;
  case 'delprice':await save(a,{id:S.prices[+id][2]});break;
  case 'open':await switchTenant(id);S.view='admin';S.auth=true;S.role='doctor';toast('Opened '+S.clinic.name);break;
  case 'slogout':S.clinics=await api();S.auth=false;break;
  case 'st':S.st=v;break;
  case 'popay':await save(a,{id});toast(id+' marked paid');break;
  case 'delreel':await save(a,{id:S.insta.reels[+id].id});break;
  case 'review':{const n=S.appts.filter(a=>a.date===T&&a.status==='Done').length;toast(`Review request queued on WhatsApp for ${n} patient${n===1?'':'s'} (demo)`);break}
  case 'csv':{const rows=[['ID','Name','Phone','Age','Gender','Area','Source','Referred by','Pays by','Scheme card','Treatment','Balance'],...ptList().map(p=>[p.id,p.name,p.phone,p.age,p.gender,p.area,p.source,p.ref,p.payer,p.sid,p.treat,ptBal(p.id)])];
   const txt=rows.map(r=>r.map(v=>{const s=String(v??'');return /[",\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s}).join(',')).join('\n');
   navigator.clipboard.writeText(txt).then(()=>{toast(`${rows.length-1} patients copied. Paste into Excel.`);render()},()=>{toast('Copy was blocked by the browser');render()});return}
  case 'tooth':{const inp=$('n-tooth');if(inp){const cur=inp.value.split(/\D+/).filter(Boolean);const i=cur.indexOf(v);if(i<0)cur.push(v);else cur.splice(i,1);inp.value=cur.join(', ');t.classList.toggle('sel',i<0)}return}
  default:return;
 }
 render();
});
listen('change',async e=>{const t=e.target,c=t.dataset.c;
 if(['ast','lst','cst','track','post'].includes(c)){
  await save(c,{id:t.dataset.id,value:t.value});
  toast(c==='track'?'Tracking saved':c==='post'&&t.value==='Received'?'Marked received. Update stock counts in "Stock in clinic".':'Status saved');
  render();
 }
 else if(c==='newchat'&&t.value){S.chatWith=t.value;render()}
 else if(c==='role'){S.role=t.value;render()}
 else if(c==='cf'||c==='cs'||c==='cq'){S[c]=t.value;render()}
 else if(t.id==='fpay'){S.fpay=t.value;$('ptbody').innerHTML=ptRows()}
 else if(t.id==='fdue'){S.fdue=t.checked;$('ptbody').innerHTML=ptRows()}
 else if(c==='logo'&&t.files[0]){
  const file=t.files[0];
  if(file.size>1.5e6)return showError('Please use a logo under 1.5 MB');
  const logo=await new Promise((resolve,reject)=>{
   const reader=new FileReader();
   reader.onload=()=>resolve(reader.result);
   reader.onerror=()=>reject(new Error('Could not read the logo.'));
   reader.readAsDataURL(file);
  });
  await save(c,{logo});toast('Logo updated');render();
 }
 else if(['up','stdoc','labdoc'].includes(c)&&t.files[0]){
  const type=$({up:'up-t',stdoc:'sd-t',labdoc:'ld-t'}[c]).value;
  await save(c,{id:t.dataset.id,pid:t.dataset.id,name:t.files[0].name,type});
  toast('Document name saved. File contents stay on your device.');render();
 }
 else if(c==='csv'&&t.files[0]){
  const txt=await t.files[0].text();
  const rows=txt.replace(/^\uFEFF/,'').split(/\r?\n/).filter(l=>l.trim()).map(l=>{const o=[];let cur='',q=false;for(const ch of l){if(ch==='"')q=!q;else if(ch===','&&!q){o.push(cur.trim());cur=''}else cur+=ch}o.push(cur.trim());return o});
  const h=(rows.shift()||[]).map(x=>x.toLowerCase());const col=(r,...n)=>{const i=h.findIndex(x=>n.includes(x));return i<0?'':(r[i]||'')};
  const records=rows.filter(r=>col(r,'name')).map(r=>({
   name:col(r,'name'),phone:col(r,'phone','mobile'),age:col(r,'age'),gender:col(r,'gender'),
   area:col(r,'area','city','address'),source:SRC.find(s=>s.toLowerCase()===col(r,'source').toLowerCase())||'Walk-in',
   ref:col(r,'referred by','ref','reference'),treat:col(r,'treatment')||'Consultation'
  }));
  if(!records.length)return showError('No rows with a name found.');
  await save('import',{rows:records});
  S.modal=null;toast(records.length+' patients imported');render();
 }
 else if(t.dataset.d==='pid'){S.draft.pid=t.value;render()}
 else if(t.dataset.k==='t'){const r=price(t.value);if(r!==null){S.draft.items[+t.dataset.i].rate=r;render()}}
 else if(t.id==='fsrc'){S.fsrc=t.value;$('ptbody').innerHTML=ptRows()}});
document.addEventListener('input',e=>{const t=e.target;
 if(t.id==='q'){S.q=t.value;$('ptbody').innerHTML=ptRows();return}
 if(t.dataset.d&&t.dataset.d!=='pid'){S.draft[t.dataset.d]=['disc','pay'].includes(t.dataset.d)?Number(t.value)||0:t.value}
 else if(t.dataset.k){const x=S.draft.items[+t.dataset.i];x[t.dataset.k]=['qty','rate'].includes(t.dataset.k)?Number(t.value)||0:t.value;const el=$('d-a'+t.dataset.i);if(el)el.textContent=rs(x.qty*x.rate)}
 else return;
 const el=$('dtot');if(el)el.innerHTML=dTot()});
listen('submit',async e=>{
 e.preventDefault();
 const form=e.target,action=form.dataset.f,fields=new FormData(form);
 const data=Object.fromEntries(fields);
 if(action==='slogin'){
  await switchTenant(data.c);
  S.role=data.r;S.auth=true;
  return render();
 }
 if(action==='login'){
  const phone=String(data.ph).replace(/\D/g,'');
  const patient=S.patients.find(p=>phone&&p.phone.replace(/\D/g,'')===phone);
  if(!patient)return showError('No patient with this number. Please register.');
  S.me=patient.id;S.logged=true;S.ptab='home';S.pop=live().length>0;
  return render();
 }
 if(action==='tenant'){
  await api('',data);
  S.clinics=await api();
  toast(data.name+' added. Open their panel to set their logo.');
  return render();
 }
 if(['ptedit','med','plan','note','rx'].includes(action))data.pid=S.fid;
 if(action==='req')data.pid=S.me;
 if(action==='med')data.c=fields.getAll('c');
 if(action==='rx')data.items=[0,1,2].map(i=>[data['m'+i],data['d'+i],data['n'+i]]).filter(x=>x[0].trim());
 if(action==='lab'||action==='po')data.file=data.file?.name||'';
 if(action==='msg'&&!data.t.trim())return;
 if(action==='inv'){
  if(!S.draft.pid)return showError('Choose a patient first.');
  Object.assign(data,S.draft,{date:S.draft.date||T,items:S.draft.items.filter(x=>x.t.trim())});
 }
 if(action==='claim'&&data.inv&&!S.inv.some(i=>i.id===data.inv&&i.pid===data.pid))
  return showError('Select an invoice for this patient.');
 if(['book','lab','claim'].includes(action)&&!data.pid)return showError('Choose a patient first.');
 if(action==='po'&&!data.vid)return showError('Add a vendor first.');
 if(action==='lab'&&!data.lid)return showError('Add a lab first.');
 if(action==='bc'){
  const a=data.aud,six=d(-182);
  data.count=S.patients.filter(p=>a==='all'||(a==='due'&&ptBal(p.id)>0)||(a==='sch'&&p.payer!=='Self pay')||
   (a==='old'&&!S.appts.some(x=>x.pid===p.id&&x.date>=six))||(a.startsWith('src:')&&p.source===a.slice(4))).length;
 }
 const id=await save(action,data);
 switch(action){
  case 'po':toast(id+' placed with '+VN(data.vid).name);break;
  case 'ven':S.modal=null;toast('Vendor added');break;
  case 'claim':toast('Claim '+id+' saved');break;
  case 'bc':toast('Demo broadcast saved for '+data.count+' patients. No messages sent.');break;
  case 'reel':toast(data.url?'Reel added to the patient portal':'Instagram handle saved');break;
  case 'reg':
   S.me=id;S.reg=false;S.logged=true;S.ptab='home';S.pop=live().length>0;
   toast('Welcome, '+data.name+'! Added to the clinic as '+id);break;
  case 'addpt':
   S.modal=null;if(S.tab==='bill')S.draft.pid=id;
   toast(data.name+' added as '+id);break;
  case 'ptedit':toast('Details saved');break;
  case 'med':toast('Clinical record saved');break;
  case 'plan':toast('Treatment step added');break;
  case 'note':toast(data.next?'Visit saved. Follow-up on '+fd(data.next):'Visit notes saved');break;
  case 'rx':toast('Prescription saved. The patient can see it on the portal.');break;
  case 'pay':S.modal={t:'invv',id:data.inv};toast(rs(data.amt)+' received by '+data.mode);break;
  case 'inv':S.draft=newDraft();S.modal={t:'invv',id};toast('Invoice '+id+' saved');break;
  case 'book':toast('Appointment booked');break;
  case 'req':S.prefill='';toast('Request sent. The clinic will confirm.');break;
  case 'lab':toast('Order added for '+LB(data.lid).name);break;
  case 'labm':toast('Lab added');break;
  case 'labedit':toast('Lab details saved');break;
  case 'labpay':toast(rs(data.amt)+' paid to '+LB(data.lid).name);break;
  case 'staff':S.modal={t:'st',id};toast('Staff member added');break;
  case 'stedit':toast('Profile saved');break;
  case 'prm':toast('This month updated');break;
  case 'paysal':S.modal={t:'slip',id:data.id};toast('Salary marked paid');break;
  case 'exp':toast('Expense added');break;
  case 'item':toast('Item added');break;
  case 'set':toast('Clinic details saved');break;
  case 'rzp':toast('Demo payment settings saved');break;
  case 'price':toast('Added to price list');break;
  case 'ban':toast('Banner created');break;
  case 'msg':if(data.ch==='whatsapp')toast('Saved as WhatsApp demo. No message sent.');break;
 }
 render();
});

async function start(){
 if(location.protocol==='file:'){
  app.innerHTML='<main class="main"><h1>Smile Care Panel</h1><p>Open this folder through Apache (XAMPP or your web server) to connect to PostgreSQL.</p><a href="http://localhost/Smile-Care-Panel/">Open the local panel</a></main>';
  return;
 }
 try{
  S.clinics=await api();
  const id=sessionStorage.getItem('smileClinic');
  await switchTenant(S.clinics.find(c=>c.id===id)?.id||S.clinics[0].id);
  render();
 }catch(error){
  app.innerHTML='<main class="main"><h1>Could not open Smile Care</h1><p>'+esc(error.message)+'</p><a href="./">Reload the panel</a></main>';
 }
}
start();
}
