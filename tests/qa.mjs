// Tests that can run with Node alone: production JS in a VM, real Web Crypto,
// simulated DOM and IndexedDB. Not a replacement for a real-browser run.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {webcrypto} from 'node:crypto';
import assert from 'node:assert/strict';
const root=path.resolve(path.dirname(new URL(import.meta.url).pathname),'..');
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const files=['ui.js','vault.js','extras.js','app.js'];
for(const f of files)new vm.Script(fs.readFileSync(path.join(root,f),'utf8'),{filename:f});
const ids=[...html.matchAll(/\bid="([\w-]+)"/g)].map(m=>m[1]);
assert.equal(new Set(ids).size,ids.length,'IDs únicos');
for(const f of files){
 const code=fs.readFileSync(path.join(root,f),'utf8');
 for(const m of code.matchAll(/\$\('#([\w-]+)'\)/g))assert(ids.includes(m[1]),f+': elemento ausente '+m[1]);
}
assert(!/\sonclick=/i.test(html));assert(html.includes("script-src 'self'"));assert(fs.existsSync(path.join(root,'logo.webp')));
console.log('PASS 01 — Sintaxe JS, IDs HTML, CSP e ativo de logo');
const descriptors=[...html.matchAll(/<([a-zA-Z][\w-]*)\b([^<>]*?)>/g)].map(m=>[m[1],m[2]]).filter(([_,attrs])=>/\bid="[^"]+"|\bdata-page="[^"]+"|\bdata-view="[^"]+"/.test(attrs));
const logs=[];
const context=vm.createContext({console,TextEncoder,TextDecoder,crypto:webcrypto,btoa,atob,Blob,URL,setTimeout:()=>0,clearTimeout:()=>{},setInterval:()=>0,queueMicrotask,descriptors,logs});
function run(s){return vm.runInContext(s,context);}
run(`
const clone=v=>v===undefined?undefined:JSON.parse(JSON.stringify(v));
globalThis.structuredClone=clone;
class MockElement {
 constructor(tag='div',attrs=''){this.tagName=tag.toUpperCase();this.attrs={};this.dataset={};this.listeners={};this.children=[];this.style={};this.hidden=/\\bhidden(?:\\s|$)/.test(attrs);this.open=false;this.disabled=false;this.checked=false;this.value='';this.textContent='';this.innerHTML='';this.className='';this.id='';for(const m of attrs.matchAll(/([\\w-]+)="([^"]*)"/g)){this.attrs[m[1]]=m[2];if(m[1]==='id')this.id=m[2];if(m[1]==='class')this.className=m[2];if(m[1]==='value')this.value=m[2];if(m[1]==='type')this.type=m[2];if(m[1].startsWith('data-'))this.dataset[m[1].slice(5)]=m[2];}}
 get classList(){const e=this;return {contains:x=>e.className.split(' ').includes(x),add:x=>{if(!e.classList.contains(x))e.className+=' '+x;},remove:x=>e.className=e.className.split(' ').filter(c=>c!==x).join(' '),toggle:(x,v)=>{const next=v===undefined?!e.classList.contains(x):v;if(next)e.classList.add(x);else e.classList.remove(x);return next;}};}
 addEventListener(n,fn){(this.listeners[n]??=[]).push(fn);}
 async emit(n){for(const fn of this.listeners[n]||[])await fn({target:this,currentTarget:this,preventDefault(){},stopPropagation(){}});if(n==='click'&&this.onclick)await this.onclick();}
 append(...kids){this.children.push(...kids);}
 replaceChildren(...kids){this.children=[...kids];}
 cloneNode(){return this;}
 setAttribute(k,v){this.attrs[k]=String(v);}
 getAttribute(k){return this.attrs[k]??null;}
 removeAttribute(k){delete this.attrs[k];}
 querySelectorAll(){return [];}
 querySelector(){return new MockElement('input');}
 closest(){return new MockElement();}
 showModal(){this.open=true;}
 close(){this.open=false;for(const f of this.listeners.close||[])f({target:this});}
 click(){return this.emit('click');}
 remove(){}
 focus(){}
}
const nodes=descriptors.map(([t,a])=>new MockElement(t,a));const map=new Map(nodes.filter(n=>n.id).map(n=>[n.id,n]));const loginSubmit=new MockElement('button');
const docHandlers={};
globalThis.document={
 body:new MockElement('body'),createElement:t=>new MockElement(t),
 getElementById:id=>map.get(id)||null,
 querySelector(s){
   if(s==='#login-form button[type=submit]')return loginSubmit;
   if(/^#[\\w-]+$/.test(s))return map.get(s.slice(1))||null;
   if(s.startsWith('[data-view=config]'))return nodes.find(n=>n.dataset.view==='config'&&!n.classList.contains('hidden'))||null;
   if(s==='#dlg-case h2')return new MockElement('h2');
   return null;
 },
 querySelectorAll(s){
   if(s==='[data-view]')return nodes.filter(n=>n.dataset.view);
   if(s==='.nav-item')return nodes.filter(n=>n.dataset.page);
   if(s==='[data-quick]')return [];
   if(s==='dialog[open]')return nodes.filter(n=>n.open);
   return [];
 },
 addEventListener(n,f){(docHandlers[n]??=[]).push(f);}
};
globalThis.window=globalThis;globalThis.isSecureContext=true;globalThis.addEventListener=()=>{};
globalThis.Image=class {};globalThis.location={reload(){logs.push('reload');}};
globalThis.localStorage={_data:new Map(),getItem(k){return this._data.get(k)??null;},setItem(k,v){this._data.set(k,String(v));},removeItem(k){this._data.delete(k);}};
globalThis.skipUI={toast:(m,o)=>logs.push(m),badge:(t)=>new MockElement('span'),table:(selector,cfg)=>({setRows(){}})};
// Minimal asynchronous IndexedDB double. Exercises the production get/put and
// expected-revision checks; cannot establish browser durability or true concurrency.
const records=new Map();
const mkDB=()=>({objectStoreNames:{contains:()=>true},transaction(){
 let pending=0,aborted=false,done=false,working=new Map(records);
 let tx={error:null,oncomplete:null,onabort:null,onerror:null,abort(){aborted=true;queueMicrotask(()=>tx.onabort?.());}};
 function req(fn){const r={result:null,error:null,onsuccess:null,onerror:null};pending++;queueMicrotask(()=>{if(!aborted){try{r.result=fn();r.onsuccess?.();}catch(e){r.error=e;r.onerror?.();}}pending--;if(!pending&&!aborted&&!done){done=true;records.clear();for(const [k,v] of working)records.set(k,v);queueMicrotask(()=>tx.oncomplete?.());}});return r;}
 tx.objectStore=()=>({get:k=>req(()=>clone(working.get(k))),count:()=>req(()=>working.size),put:v=>req(()=>{working.set(v.email,clone(v));return v.email;})});return tx;
}});
globalThis.indexedDB={open(){const r={result:mkDB(),onsuccess:null};queueMicrotask(()=>r.onsuccess?.());return r;}};
globalThis.assertQA=(condition,message)=>{if(!condition)throw Error(message)};
globalThis.pass=(n,msg)=>console.log('PASS '+n+' — '+msg);
`);
const mockUI=context.skipUI;
vm.runInContext(fs.readFileSync(path.join(root,'ui.js'),'utf8'),context,{filename:'ui.js'});
assert.equal(typeof context.skipUI.table,'function','biblioteca UI não inicializou');context.skipUI=mockUI;
for(const f of ['vault.js','extras.js','app.js'])vm.runInContext(fs.readFileSync(path.join(root,f),'utf8'),context,{filename:f});
await run(`(async()=>{
 await docHandlers.DOMContentLoaded[0]();
 assertQA(!$('#login-error').textContent,'erro na inicialização');
 assertQA(!$('#login-screen').classList.contains('hidden'),'login não visível');
 pass('02','Inicialização e vínculo dos principais controles (DOM simulado)');
 assertQA(validDocument('52998224725')&&!validDocument('11111111111')&&!validDocument('123')&&validDocument('11222333000181'),'validação CPF/CNPJ');
 assertQA(validDate('2028-02-29')&&!validDate('2027-02-29'),'datas');
 pass('03','CPF/CNPJ e datas');
 $('#su-name').value='Conta fictícia';$('#su-email').value='qa1@example.invalid';$('#su-pass').value='Teste-Ficticio-2026';$('#su-pass2').value='Teste-Ficticio-2026';$('#su-ack').checked=true;
 await createAccount();assertQA(sessionActive(),'Cadastro não abriu sessão: '+logs.join(' | '));assertQA(S.clientes.get().length===0,'Base inicial não vazia');pass('04','Cadastro de conta local e inicialização sem amostras');
 const rec=await readRecord('qa1@example.invalid');assertQA(rec.iterations===600000&&!JSON.stringify(rec).includes('Mendonça & Santos'),'registro não cifrado');
 let failed=false;try{await readAccount('qa1@example.invalid','senha-errada');}catch{failed=true;}assertQA(failed,'senha incorreta aceita');pass('05','Senha errada recusada; cofre cifrado AES-GCM/PBKDF2');
 const sampleClient={id:'qa-cl',nome:'CLIENTE-TESTE-SEM-DADOS-REAIS',cpf:'52998224725',area:'Previdenciário',situacao:'Ativo',tipo:'Teste',processo:'QA'};
 S.clientes.set([sampleClient]);S.casos.set([{id:'qa-case',clienteId:'qa-cl',tipo:'Teste',valor:100,area:'Previdenciário',situacao:'Ativo'}]);
 S.prazos.set([{id:'qa-prazo',clienteId:'qa-cl',tipo:'Prazo',descricao:'Prazo fictício',status:'Pendente',data:'2030-01-01'}]);
 S.financeiro.set([{id:'qa-fin',clienteId:'qa-cl',tipo:'Honorário inicial',descricao:'Teste',vencimento:'2030-01-01',valor:20,status:'Pendente'}]);
 await flushSaves();const saved=await readAccount('qa1@example.invalid','Teste-Ficticio-2026');
 assertQA(saved.data.clientes.length===1&&saved.data.financeiro.length===1&&saved.data.prazos.length===1&&saved.data.casos.length===1,'alterações não persistidas');
 assertQA(localStorage._data.size===0,'novo código escreveu dados no localStorage');assertQA(!JSON.stringify(await readRecord('qa1@example.invalid')).includes('CLIENTE-TESTE'),'cliente em claro');
 pass('06','Gravação automática cifrada de clientes, casos, agenda e financeiro');
 const stale=saved.record;S.modelos.set([...S.modelos.get(),{id:'qa-modelo',titulo:'Teste',categoria:'Cível',texto:'Texto QA'}]);await flushSaves();
 failed=false;try{await writeRecord({...stale,rev:stale.rev+1},stale.rev);}catch{failed=true;}assertQA(failed,'escrita desatualizada aceita');pass('07','Revisão desatualizada recusada');
 let bad=clone(saved.record.blob);bad.ct=(bad.ct[0]==='A'?'B':'A')+bad.ct.slice(1);failed=false;try{await unseal(saved.key,bad,saved.record.email);}catch{failed=true;}assertQA(failed,'alteração de ciphertext não detectada');pass('08','AES-GCM detecta adulteração');
 const other=await createEncryptedRecord('qa2@example.invalid','Outra-Senha-2026',emptyDatabase());const d=await readAccount(other.record.email,'Outra-Senha-2026');assertQA(d.data.clientes.length===0&&saved.data.clientes.length===1,'isolamento falhou');pass('09','Isolamento de dados entre duas contas');
 const backup={format:'emsbak',version:2,email:saved.record.email,salt:saved.record.salt,iterations:saved.record.iterations,blob:saved.record.blob};const file=new Blob([JSON.stringify(backup)]);
 const recovered=await parseBackup(file,'Teste-Ficticio-2026');assertQA(recovered.data.clientes.length===1,'backup não recuperado');failed=false;try{await parseBackup(file,'errada');}catch{failed=true;}assertQA(failed,'senha incorreta de backup aceita');pass('10','Backup cifrado recuperável somente com a senha correspondente');
 failed=false;try{await parseBackup(new Blob([JSON.stringify({clientes:[]})]),'');}catch{failed=true;}assertQA(failed,'backup incompleto aceito');
 const broken=clone(saved.data);broken.casos[0].clienteId='inexistente';failed=false;try{validateDatabase(broken);}catch{failed=true;}assertQA(failed,'referência inválida aceita');pass('11','Validação de esquema e referências');
 const beforeDelete=currentData();S.clientes.set([]);S.casos.set([]);S.prazos.set([]);S.financeiro.set([]);await flushSaves();assertQA(S.lixeira.get().length===4&&new Set(S.lixeira.get().map(x=>x.grupo)).size===1,'lixeira inconsistente');
 await replaceDatabase(beforeDelete,'Restaurar teste');assertQA(S.clientes.get().length===1&&S.casos.get().length===1,'restauração falhou');pass('12','Lixeira agrupada e restauração com histórico');
 const active=await readAccount('qa1@example.invalid','Teste-Ficticio-2026');await createEncryptedRecord(active.record.email,'Nova-Senha-2026-A',active.data,{...active.record,oldKey:active.key});
 failed=false;try{await readAccount(active.record.email,'Teste-Ficticio-2026');}catch{failed=true;}assertQA(failed,'senha antiga aceita depois da troca');
 const rotated=await readAccount(active.record.email,'Nova-Senha-2026-A');assertQA(rotated.data.clientes.length===1,'dados perdidos na troca');if(rotated.record.history.length)await unseal(rotated.key,rotated.record.history[0].blob,rotated.record.email);pass('13','Troca de senha recriptografa base e histórico');
 const salt=crypto.getRandomValues(new Uint8Array(16)),legKey=await deriveKey('Legado-2026',salt,LEGACY_KDF),legData=emptyDatabase();legData.clientes=[sampleClient];const blob=await seal(legKey,legData,'legacy@example.invalid',true);
 localStorage.setItem('lexprev_contas',JSON.stringify([{id:'testlegacy',email:'legacy@example.invalid',salt:b64(salt)}]));localStorage.setItem('lexprev_base_testlegacy',JSON.stringify(blob));
 const migrated=await readAccount('legacy@example.invalid','Legado-2026');assertQA(migrated.migrated&&migrated.data.clientes.length===1&&localStorage.getItem('lexprev_base_testlegacy'),'migração legada falhou');pass('14','Migração de base antiga autenticada sem apagar original');
 // sample compatibility and invalid duplicate
 const sm=emptyDatabase();for(const k of ['clientes','casos','prazos','financeiro'])sm[k]=SAMPLE[k];validateDatabase(sm);
 sm.clientes.push({...sm.clientes[0],id:'duplicate'});failed=false;try{validateDatabase(sm);}catch{failed=true;}assertQA(failed,'duplicada aceita');pass('15','Compatibilidade com base legada e duplicidades rejeitadas');
 const c=$('#dlg-confirm');let actions=0;confirmDialog('Primeira','Cancelar',()=>actions+=100);c.close();confirmDialog('Segunda','Confirmar',()=>actions++);await $('#confirm-ok').click();await Promise.resolve();assertQA(actions===1,'confirmação acumulada');pass('16','Cancelamento de exclusão não deixa ação pendente');
 assertQA(detectMime({name:'doc.pdf'},new Uint8Array([37,80,68,70,45]))==='application/pdf'&&!detectMime({name:'doc.pdf'},new Uint8Array([60,104,116,109,108])),'validação de anexo');
 pass('17','Validação de assinatura de arquivo permitido');
 const newSession=await readAccount('qa2@example.invalid','Outra-Senha-2026');activateSession(newSession.record,newSession.key,newSession.data);
 $('#c-name').value='CLIENTE QA FUNCIONAL';$('#c-doc').value='11144477735';$('#c-email').value='qa@example.invalid';$('#c-status').value='Ativo';$('#c-area').value='Previdenciário';$('#c-type').value='Teste';$('#btn-save-client').dataset.editing='';
 saveClient();await flushSaves();const cl=S.clientes.get()[0];assertQA(cl?.nome==='CLIENTE QA FUNCIONAL','cadastro funcional não gravou');
 $('#c-name').value='Duplicado';saveClient();assertQA(S.clientes.get().length===1,'duplicado cadastrado');pass('18','Cadastro por função de formulário e bloqueio de duplicado');
 $('#btn-save-case').dataset.client=cl.id;$('#btn-save-case').dataset.editing='';$('#x-type').value='Caso QA';$('#x-area').value='Previdenciário';$('#x-status').value='Ativo';$('#x-value').value='1000';saveCase();await flushSaves();
 assertQA(S.casos.get()[0]?.clienteId===cl.id,'caso não vinculado');pass('19','Cadastro e vínculo de caso');
 $('#d-desc').value='Compromisso QA';$('#d-date').value=today();$('#d-client').value=cl.id;$('#d-type').value='Prazo';$('#d-status').value='Pendente';$('#d-prio').value='Alta';saveDeadline();await flushSaves();assertQA(upcomingAlerts().length===1,'alerta não incluiu prazo');pass('20','Cadastro de prazo e alerta interno');
 $('#f-client').value=cl.id;$('#f-desc').value='Honorário QA';$('#f-type').value='Honorário inicial';$('#f-value').value='150.50';$('#f-pay').value='Pix';$('#f-due').value=today();$('#f-status').value='Pendente';saveFin();await flushSaves();
 const fin=S.financeiro.get()[0];assertQA(fin?.valor===150.5,'lançamento não gravado');markPaid(fin.id);await flushSaves();assertQA(S.financeiro.get()[0].status==='Pago','pagamento não marcado');openReceipt(fin.id);assertQA($('#dlg-receipt').open,'recibo não abriu');pass('21','Lançamento, baixa e geração de recibo (DOM simulado)');
 $('#m-title').value='Modelo QA';$('#m-cat').value='Cível';$('#m-text').value='Teste de modelo';await $('#btn-save-model').emit('click');await flushSaves();assertQA(S.modelos.get().some(m=>m.titulo==='Modelo QA'),'modelo não salvo');pass('22','Cadastro de modelo');
 $('#g-type').value='hon_civel';$('#g-client').value=cl.id;$('#g-name').value=cl.nome;$('#g-cpf').value=cl.cpf;$('#g-fee').value='1200';$('#g-date').value=today();$('#g-address').value='Endereço fictício';$('#g-success').value='10';saveContract();await flushSaves();const ct=S.contratos.get()[0];assertQA(ct?.dados?.honorarios===1200&&ct.texto.includes('CLIENTE QA FUNCIONAL'),'contrato não salvo');
 reopenContract(ct.id);assertQA($('#g-fee').value===1200||$('#g-fee').value==='1200','valor perdido ao reabrir');pass('23','Geração, salvamento e reabertura de contrato (DOM simulado)');
 const reloaded=await readAccount('qa2@example.invalid','Outra-Senha-2026');assertQA(reloaded.data.contratos.length===1&&reloaded.data.financeiro[0].status==='Pago','releitura não preservou dados');await endSession();assertQA(!sessionActive()&&logs.includes('reload'),'logout não limpou sessão');pass('24','Releitura, persistência e encerramento da sessão');
 console.log('Todos os testes de laboratório concluídos.');
})()`);
