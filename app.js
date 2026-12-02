'use strict';
const $=s=>document.querySelector(s), main=$('#main'), dlg=$('#dialog');
const types=['Personal','Creative Adventures','YourVIPHealth'];
const initial=()=>({version:1,accounts:['Barclays Current','Starling Business','Starling Current','Tesco Credit','Uber'].map(name=>({id:crypto.randomUUID(),name,opening:0})),transactions:[],plans:[],goals:[],suggestions:[],target:0,essential:0,reserve:0,lastBackup:''});
let db,state,page='Overview',period='month',anchor=today(),filters={};
function today(d=new Date()){return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`}
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=n=>new Intl.NumberFormat('en-GB',{style:'currency',currency:'GBP'}).format(n/100);
const pence=v=>Math.round(Number(v)*100), id=()=>crypto.randomUUID();
const opts=(arr,val)=>arr.map(x=>`<option ${String(x.value??x)===String(val)?'selected':''} value="${esc(x.value??x)}">${esc(x.label??x)}</option>`).join('');
const accounts=()=>state.accounts.map(a=>({value:a.id,label:a.name}));
const accountName=i=>state.accounts.find(a=>a.id===i)?.name||'Unknown';
const field=(label,name,value='',extra='')=>`<label for="${esc(name)}">${label}</label><input id="${esc(name)}" name="${esc(name)}" value="${esc(value)}" ${extra}>`;
const select=(label,name,arr,val)=>`<label for="${esc(name)}">${label}</label><select id="${esc(name)}" name="${esc(name)}">${opts(arr,val)}</select>`;
const line=(a,b)=>`<div class="line"><span>${a}</span><strong>${b}</strong></div>`;
const metric=(a,b)=>`<div class="metric"><small>${a}</small><strong>${b}</strong></div>`;
function openDB(){return new Promise((res,rej)=>{const r=indexedDB.open('finance_project',1);r.onupgradeneeded=()=>r.result.createObjectStore('data');r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)})}
function read(){return new Promise((res,rej)=>{const r=db.transaction('data').objectStore('data').get('state');r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)})}
function save(next=state){return new Promise((res,rej)=>{const t=db.transaction('data','readwrite');t.objectStore('data').put(next,'state');t.oncomplete=()=>res();t.onerror=()=>rej(t.error);t.onabort=()=>rej(t.error)})}
async function commit(next){try{await save(next);state=next;render();return true}catch(e){alert('Could not save. Your change was not applied. '+e.message);return false}}
const sum=(ts,d)=>ts.filter(t=>t.direction===d).reduce((s,t)=>s+t.amount,0);
function balance(a){return a.opening+state.transactions.reduce((s,t)=>s+(t.account===a.id?(t.direction==='In'?t.amount:-t.amount):0)+(t.direction==='Transfer'&&t.destination===a.id?t.amount:0),0)}
function bounds(){let d=new Date(anchor+'T12:00:00'),s=new Date(d),e=new Date(d);if(period==='week'){s.setDate(d.getDate()-(d.getDay()+6)%7);e=new Date(s);e.setDate(s.getDate()+6)}else if(period==='month'){s.setDate(1);e=new Date(d.getFullYear(),d.getMonth()+1,0)}else{s=new Date(d.getFullYear(),0,1);e=new Date(d.getFullYear(),11,31)}return [today(s),today(e)]}
function render(){document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('active',b.dataset.page===page));({Overview:overview,Transactions:transactions,Planning:planning,Settings:settings}[page])()}
function overview(){const [start,end]=bounds(),ts=state.transactions.filter(t=>t.date>=start&&t.date<=end),income=sum(ts,'In'),out=sum(ts,'Out');const group=(key,dir)=>{const m=new Map();ts.filter(t=>t.direction===dir).forEach(t=>{let k=t[key]||'Unspecified';m.set(k,(m.get(k)||0)+t.amount)});return [...m].map(([k,v])=>line(esc(k),money(v))).join('')||'<small>No transactions</small>'};let earned=state.transactions.filter(t=>t.direction==='In'&&t.date.slice(0,7)===anchor.slice(0,7)).reduce((s,t)=>s+t.amount,0);main.innerHTML=`<h2>Overview</h2><div class="row">${select('Period','period',['week','month','year'],period)}${field('Date','anchor',anchor,'type="date"')}</div><p class="muted">${start} to ${end}</p><div class="grid">${metric('Income',money(income))}${metric('Outgoings',money(out))}${metric('Net cash flow',money(income-out))}${metric('Current net account balance',money(state.accounts.reduce((s,a)=>s+balance(a),0)))}</div><section><h3>Accounts · all recorded dates</h3>${state.accounts.map(a=>line(esc(a.name),money(balance(a)))).join('')}</section><section><h3>By financial type</h3>${types.map(type=>{let t=ts.filter(x=>x.type===type);return `<div class="line"><span>${type}<br><small>In ${money(sum(t,'In'))} · Out ${money(sum(t,'Out'))}</small></span><strong>${money(sum(t,'In')-sum(t,'Out'))}</strong></div>${[...new Set(t.filter(x=>x.subtype).map(x=>x.subtype))].map(k=>{let a=t.filter(x=>x.subtype===k);return line('<small>'+esc(k)+'</small>',money(sum(a,'In')-sum(a,'Out')))}).join('')}`}).join('')}</section><section><h3>Outgoings by category</h3>${group('category','Out')}</section><section><h3>Necessity</h3>${['red','amber','green',''].map(c=>line(c?`<span class="dot ${c}"></span>${c}`:'Unrated',money(sum(ts.filter(t=>(t.necessity||'')===c),'Out')))).join('')}<h3 style="margin-top:16px">Fixed vs unfixed</h3>${line('Fixed',money(sum(ts.filter(t=>t.fixed),'Out')))}${line('Unfixed',money(sum(ts.filter(t=>!t.fixed),'Out')))}</section><section><h3>Monthly income target</h3>${line(anchor.slice(0,7),money(earned)+' / '+money(state.target))}<progress max="${state.target||1}" value="${state.target?earned:0}"></progress><h3 style="margin-top:16px">Financial security</h3>${line('Months covered',state.essential?(state.reserve/state.essential).toFixed(1):'Not set')}${line('Reserve',money(state.reserve))}${line('Three-month target',money(state.essential*3))}<small>Reserve and monthly essentials are entered in Planning.</small></section>`;$('#period').onchange=e=>{period=e.target.value;render()};$('#anchor').onchange=e=>{if(e.target.value){anchor=e.target.value;render()}}}
let transactionSearchOpen = false;

function renderTransactionResults() {
    const transactions = state.transactions.filter(transaction =>
        Object.entries(filters).every(([key, value]) => {
            if (!value) return true;
            if (key === 'search') {
                return [transaction.description, transaction.statement, transaction.category,
                    transaction.subcategory, transaction.subtype].join(' ').toLowerCase()
                    .includes(value.toLowerCase());
            }
            if (key === 'month') return transaction.date.startsWith(value);
            return String(transaction[key] ?? '') === value;
        })
    ).sort((a, b) => b.date.localeCompare(a.date));

    $('#transaction-count').textContent = transactions.length + ' transactions';
    $('#transaction-results').innerHTML = `${transactions.map(t=>`<div class="line"><div><strong>${esc(t.description||t.category||t.direction)}</strong><br><small>${t.date} · ${esc(accountName(t.account))}${t.direction==='Transfer'?' → '+esc(accountName(t.destination)):' · '+esc(t.type)}<br>${esc([t.subtype,t.category,t.subcategory].filter(Boolean).join(' / '))}</small></div><div style="text-align:right"><strong class="${t.direction==='In'?'positive':''}">${t.necessity?`<span class="dot ${esc(t.necessity)}"></span>`:''}${t.direction==='In'?'+':t.direction==='Out'?'−':''}${money(t.amount)}</strong><br><button data-edit="${esc(t.id)}">Edit</button></div></div>`).join('')||'<p>No transactions yet.</p>'}`;
    main.querySelectorAll('[data-edit]').forEach(button => {
        button.onclick = () => transactionForm(state.transactions.find(t => t.id === button.dataset.edit));
    });
}

function transactions() {
    const dynamic = ['subtype', 'category', 'subcategory'].map(key => {
        const values = [...new Set(state.transactions.map(t => t[key]).filter(Boolean))];
        return select(key[0].toUpperCase() + key.slice(1), key, ['', ...values], filters[key] || '');
    }).join('');
    const typeButtons = ['', ...types].map(type => {
        const label = type === 'YourVIPHealth' ? 'YourVIP Health' : type || 'All';
        const selected = type === (filters.type || '');
        return `<button type="button" data-transaction-type="${esc(type)}" aria-pressed="${selected}">${esc(label)}</button>`;
    }).join('');

    main.innerHTML = `
        <div class="transaction-heading">
            <h2>Transactions</h2>
            <button type="button" id="toggle-transaction-search" aria-controls="transaction-search"
                aria-expanded="${transactionSearchOpen}">Search</button>
        </div>
        <div class="transaction-types" role="group" aria-label="Transaction type">${typeButtons}</div>
        <section id="transaction-search" ${transactionSearchOpen ? '' : 'hidden'}>
            <form id="filters">
                ${field('Search', 'search', filters.search || '', 'type="search" placeholder="Description, statement or category"')}
                <div class="grid">
                    ${field('Month', 'month', filters.month || '', 'type="month"')}
                    ${select('Direction', 'direction', ['', 'In', 'Out', 'Transfer'], filters.direction)}
                    ${select('Account', 'account', [{value:'',label:'All'}, ...accounts()], filters.account)}
                    ${dynamic}
                    ${select('Necessity', 'necessity', ['', 'red', 'amber', 'green'], filters.necessity)}
                    ${select('Fixed', 'fixed', [{value:'',label:'All'}, {value:'true',label:'Fixed'}, {value:'false',label:'Unfixed'}], filters.fixed)}
                </div>
                <div class="actions"><button class="primary">Filter</button><button type="button" id="clear">Clear</button></div>
            </form>
        </section>
        <small id="transaction-count" aria-live="polite"></small>
        <section id="transaction-results"></section>`;

    const searchButton = $('#toggle-transaction-search');
    searchButton.onclick = () => {
        transactionSearchOpen = !transactionSearchOpen;
        searchButton.setAttribute('aria-expanded', String(transactionSearchOpen));
        $('#transaction-search').hidden = !transactionSearchOpen;
        if (transactionSearchOpen) {
            $('#search').focus();
        } else {
            $('#search').value = '';
            delete filters.search;
            renderTransactionResults();
        }
    };

    const buttons = main.querySelectorAll('[data-transaction-type]');
    buttons.forEach(button => {
        button.onclick = () => {
            filters.type = button.dataset.transactionType;
            buttons.forEach(option => option.setAttribute('aria-pressed', String(option === button)));
            renderTransactionResults();
        };
    });
    $('#filters').onsubmit = event => {
        event.preventDefault();
        filters = { ...Object.fromEntries(new FormData(event.target)), type: filters.type || '' };
        renderTransactionResults();
    };
    $('#clear').onclick = () => {
        filters = {};
        render();
        $('#clear').focus();
    };
    renderTransactionResults();
}
function modal(html){dlg.innerHTML=html;dlg.showModal();dlg.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>dlg.close())}
function transactionForm(old={},planId=null){let t={date:today(),direction:'Out',account:state.accounts[0]?.id,type:'Personal',fixed:false,necessity:'',...old};modal(`<form id="tx"><h2>${old.id?'Edit':'Add'} transaction</h2>${field('Date','date',t.date,'type="date" required')}${field('Amount (£)','amount',t.amount==null?'':(t.amount/100).toFixed(2),'type="number" min="0.01" step="0.01" required inputmode="decimal"')}${select('Direction','direction',['In','Out','Transfer'],t.direction)}${select('Account','account',accounts(),t.account)}<div id="destinationWrap">${select('Destination account','destination',accounts(),t.destination)}</div>${field('Account statement','statement',t.statement)}${field('Description','description',t.description)}<div id="classification">${select('Type','type',types,t.type)}${field('Subtype','subtype',t.subtype,'list="subtypeList" autocomplete="off"')}<datalist id="subtypeList"></datalist>${field('Category','category',t.category,'list="categoryList" autocomplete="off"')}<datalist id="categoryList"></datalist>${field('Subcategory','subcategory',t.subcategory,'list="subcategoryList" autocomplete="off"')}<datalist id="subcategoryList"></datalist></div><div id="outFields"><label>Necessity</label><div class="row">${['red','amber','green'].map(c=>`<button type="button" aria-label="${c}" class="colour ${c}" data-colour="${c}" aria-pressed="${t.necessity===c}"></button>`).join('')}<button type="button" data-colour="">None</button></div><label><input type="checkbox" name="fixed" ${t.fixed?'checked':''}> Fixed expense</label></div><div class="actions"><button class="primary">Save</button><button type="button" data-close>Cancel</button>${old.id?'<button type="button" id="delete" class="danger">Delete</button>':''}</div></form>`);let necessity=t.necessity;const f=$('#tx');function update(){let d=f.elements.direction.value,ty=f.elements.type.value,cat=f.elements.category.value.trim().toLowerCase();$('#destinationWrap').hidden=d!=='Transfer';$('#classification').hidden=d==='Transfer';$('#outFields').hidden=d!=='Out';for(let k of ['subtype','category','subcategory']){let values=state.suggestions.filter(x=>x.type===ty&&x.direction===d&&(k!=='subcategory'||x.category.toLowerCase()===cat)).map(x=>x[k]).filter(Boolean);$('#'+k+'List').innerHTML=[...new Set(values)].map(v=>`<option value="${esc(v)}">`).join('')}}f.elements.direction.onchange=update;f.elements.type.onchange=update;f.elements.category.oninput=update;dlg.querySelectorAll('[data-colour]').forEach(b=>b.onclick=()=>{necessity=b.dataset.colour;dlg.querySelectorAll('[data-colour]').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.colour===necessity)))});update();f.onsubmit=async e=>{e.preventDefault();let x=Object.fromEntries(new FormData(f)),n=pence(x.amount);if(!Number.isSafeInteger(n)||n<=0)return alert('Enter a valid positive amount.');if(x.direction==='Transfer'&&x.account===x.destination)return alert('Choose different accounts.');let next=structuredClone(state);let record={...x,id:old.id||id(),amount:n,fixed:x.direction==='Out'&&f.elements.fixed.checked,necessity:x.direction==='Out'?necessity:'',destination:x.direction==='Transfer'?x.destination:''};for(let k of ['subtype','category','subcategory'])record[k]=record[k].trim();if(x.direction==='Transfer'){for(let k of ['type','subtype','category','subcategory'])record[k]=''}else{for(let k of ['subtype','category','subcategory']){let match=next.suggestions.find(s=>s.type===record.type&&s.direction===record.direction&&(k!=='subcategory'||s.category.toLowerCase()===record.category.toLowerCase())&&s[k].toLowerCase()===record[k].toLowerCase());if(match)record[k]=match[k]}let suggestion=Object.fromEntries(['type','direction','subtype','category','subcategory'].map(k=>[k,record[k]]));if(!next.suggestions.some(s=>JSON.stringify(s)===JSON.stringify(suggestion)))next.suggestions.push(suggestion)}next.transactions=next.transactions.filter(a=>a.id!==record.id);next.transactions.push(record);if(planId){let p=next.plans.find(a=>a.id===planId);if(p.repeat==='once')next.plans=next.plans.filter(a=>a.id!==planId);else p.date=advance(p.date,p.repeat)}if(await commit(next))dlg.close()};if(old.id)$('#delete').onclick=async()=>{if(confirm('Delete this transaction?')){let next=structuredClone(state);next.transactions=next.transactions.filter(a=>a.id!==old.id);if(await commit(next))dlg.close()}}}
function advance(date,repeat){let d=new Date(date+'T12:00:00'),day=d.getDate();if(repeat==='weekly')d.setDate(day+7);else{d.setDate(1);d.setMonth(d.getMonth()+(repeat==='monthly'?1:12));d.setDate(Math.min(day,new Date(d.getFullYear(),d.getMonth()+1,0).getDate()))}return today(d)}
function planning(){main.innerHTML=`<h2>Planning</h2><section><h3>Targets</h3><form id="targets">${field('Monthly income target (£)','target',state.target/100,'type="number" min="0" step="0.01" required')}${field('Essential monthly expenses (£)','essential',state.essential/100,'type="number" min="0" step="0.01" required')}${field('Available financial reserve (£)','reserve',state.reserve/100,'type="number" min="0" step="0.01" required')}<div class="actions"><button class="primary">Save targets</button></div></form></section><section><h3>Expected income and bills</h3><small>Nothing is posted until you confirm a transaction.</small>${[...state.plans].sort((a,b)=>a.date.localeCompare(b.date)).map(p=>`<div class="line"><div><strong>${esc(p.description)}</strong><br><small>${p.date} · ${p.repeat} · ${p.direction}</small><br>${money(p.amount)}</div><div class="actions"><button data-post="${esc(p.id)}">Record</button><button data-plan="${esc(p.id)}">Edit</button></div></div>`).join('')}<div class="actions"><button id="newPlan">+ Expected payment</button></div></section><section><h3>Savings and debt goals</h3>${state.goals.map(g=>`<div class="line"><div style="flex:1"><strong>${esc(g.name)}</strong><br><small>${g.kind==='Debt'?'Repaid':'Saved'} ${money(g.progress)} / ${money(g.target)}</small><progress max="${g.target||1}" value="${g.progress}"></progress></div><button data-goal="${esc(g.id)}">Edit</button></div>`).join('')}<div class="actions"><button id="newGoal">+ Goal</button></div><small>Goal progress is manually updated.</small></section>`;$('#targets').onsubmit=async e=>{e.preventDefault();let n=structuredClone(state);for(let [k,v] of new FormData(e.target))n[k]=pence(v);await commit(n)};$('#newPlan').onclick=()=>planForm();$('#newGoal').onclick=()=>goalForm();main.querySelectorAll('[data-plan]').forEach(b=>b.onclick=()=>planForm(state.plans.find(p=>p.id===b.dataset.plan)));main.querySelectorAll('[data-post]').forEach(b=>b.onclick=()=>{let p=state.plans.find(x=>x.id===b.dataset.post);transactionForm({date:today(),description:p.description,amount:p.amount,direction:p.direction,account:p.account,type:p.type,fixed:true},p.id)});main.querySelectorAll('[data-goal]').forEach(b=>b.onclick=()=>goalForm(state.goals.find(g=>g.id===b.dataset.goal)))}
function editItem(collection,old,html,convert){modal(`<form id="item"><h2>${old.id?'Edit':'Add'} ${collection==='plans'?'expected payment':'goal'}</h2>${html}<div class="actions"><button class="primary">Save</button><button type="button" data-close>Cancel</button>${old.id?'<button type="button" id="removeItem" class="danger">Delete</button>':''}</div></form>`);$('#item').onsubmit=async e=>{e.preventDefault();let n=structuredClone(state),x=convert(Object.fromEntries(new FormData(e.target)));x.id=old.id||id();n[collection]=n[collection].filter(a=>a.id!==x.id);n[collection].push(x);if(await commit(n))dlg.close()};if(old.id)$('#removeItem').onclick=async()=>{if(confirm('Delete?')){let n=structuredClone(state);n[collection]=n[collection].filter(a=>a.id!==old.id);if(await commit(n))dlg.close()}}}
function planForm(p={}){editItem('plans',p,field('Description','description',p.description,'required')+field('Amount (£)','amount',p.amount==null?'':p.amount/100,'type="number" min="0.01" step="0.01" required')+field('Next due','date',p.date||today(),'type="date" required')+select('Direction','direction',['In','Out'],p.direction||'Out')+select('Account','account',accounts(),p.account)+select('Type','type',types,p.type)+select('Repeat','repeat',['once','weekly','monthly','yearly'],p.repeat),x=>({...x,amount:pence(x.amount)}))}
function goalForm(g={}){editItem('goals',g,field('Name','name',g.name,'required')+select('Kind','kind',['Savings','Debt'],g.kind)+field('Target (£)','target',g.target==null?'':g.target/100,'type="number" min="0.01" step="0.01" required')+field('Saved or repaid (£)','progress',(g.progress||0)/100,'type="number" min="0" step="0.01" required'),x=>({...x,target:pence(x.target),progress:pence(x.progress)}))}
function settings(){main.innerHTML=`<h2>Settings</h2><section><h3>Accounts and opening balances</h3><p class="muted">Enter balances immediately before your first recorded transaction. Credit card debt is negative, e.g. −300.</p><form id="balances">${state.accounts.map(a=>field(esc(a.name)+' (£)',a.id,a.opening/100,'type="number" step="0.01" required')).join('')}<div class="actions"><button class="primary">Save balances</button></div></form></section><section><h3>Backup and restore</h3><p class="muted">Your records live in this browser on this device. Clearing website data or deleting the app may remove them. Save backup files somewhere safe.</p><p>Last backup created: ${esc(state.lastBackup||'Never')}</p><div class="actions"><button id="backup">Create backup</button><button id="restore">Restore backup</button></div><input id="file" type="file" accept=".json,application/json" hidden></section>`;$('#balances').onsubmit=async e=>{e.preventDefault();let n=structuredClone(state);for(let a of n.accounts)a.opening=pence(e.target.elements[a.id].value);await commit(n)};$('#backup').onclick=async()=>{let n=structuredClone(state);n.lastBackup=today();let url=URL.createObjectURL(new Blob([JSON.stringify(n,null,2)],{type:'application/json'}));let a=document.createElement('a');a.href=url;a.download='finance-backup-'+today()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);await commit(n)};$('#restore').onclick=()=>$('#file').click();$('#file').onchange=async e=>{try{let n=JSON.parse(await e.target.files[0].text());if(!valid(n))throw Error('Invalid or unsupported backup');if(confirm('Replace all current records with this backup?'))await commit(n)}catch(err){alert('Restore failed: '+err.message)}}}
function valid(n){const integer=Number.isSafeInteger,str=x=>typeof x==='string',date=x=>str(x)&&/^\d{4}-\d{2}-\d{2}$/.test(x),unique=a=>new Set(a.map(x=>x.id)).size===a.length;return n?.version===1&&['accounts','transactions','plans','goals','suggestions'].every(k=>Array.isArray(n[k]))&&['target','essential','reserve'].every(k=>integer(n[k])&&n[k]>=0)&&n.accounts.length>0&&unique(n.accounts)&&n.accounts.every(a=>str(a.id)&&str(a.name)&&integer(a.opening))&&unique(n.transactions)&&n.transactions.every(t=>str(t.id)&&date(t.date)&&integer(t.amount)&&t.amount>0&&['In','Out','Transfer'].includes(t.direction)&&n.accounts.some(a=>a.id===t.account)&&(t.direction!=='Transfer'||(t.account!==t.destination&&n.accounts.some(a=>a.id===t.destination)))&&['description','statement','type','subtype','category','subcategory'].every(k=>str(t[k]))&&['','red','amber','green'].includes(t.necessity)&&typeof t.fixed==='boolean')&&unique(n.plans)&&n.plans.every(p=>str(p.id)&&str(p.description)&&date(p.date)&&integer(p.amount)&&p.amount>0&&['In','Out'].includes(p.direction)&&['once','weekly','monthly','yearly'].includes(p.repeat)&&n.accounts.some(a=>a.id===p.account)&&types.includes(p.type))&&unique(n.goals)&&n.goals.every(g=>str(g.id)&&str(g.name)&&['Savings','Debt'].includes(g.kind)&&integer(g.target)&&g.target>0&&integer(g.progress)&&g.progress>=0)&&n.suggestions.every(s=>['type','direction','subtype','category','subcategory'].every(k=>str(s[k])))}
(async()=>{try{db=await openDB();state=await read()||initial();await save();$('#add').onclick=()=>transactionForm();document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>{page=b.dataset.page;render()});render();if('serviceWorker'in navigator)navigator.serviceWorker.register('./sw.js').catch(console.warn)}catch(e){main.textContent='Unable to open local storage: '+e.message}})();

// Keep wheel scrolling from stepping a focused number field.
document.addEventListener('wheel', () => {
    if (document.activeElement?.type === 'number') document.activeElement.blur();
}, { passive: true, capture: true });

