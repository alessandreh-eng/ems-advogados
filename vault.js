'use strict';
// EMS — cofre local. Nenhum dado de cliente é gravado em texto claro pelo novo código.
// A base é desbloqueada apenas em memória. IndexedDB contém envelopes autenticados.
const EMS_VERSION = '2.0.0-rc1';
const EMS_KDF = 600000, LEGACY_KDF = 150000;
const MAX_DB_BYTES = 32 * 1024 * 1024, MAX_FILE_BYTES = 8 * 1024 * 1024;
const IDLE_MS = 15 * 60 * 1000;
const CORE_KEYS = ['clientes','casos','prazos','financeiro','modelos','contratos','configuracoes'];
const DATA_KEYS = [...CORE_KEYS,'documentos','lixeira','auditoria'];
const ARRAY_KEYS = DATA_KEYS.filter(k=> k !== 'configuracoes');
const emailOk = e => typeof e==='string' && e.length<=254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
const utf8 = new TextEncoder();
const b64 = buf => { const bytes=new Uint8Array(buf); let out=''; for(let i=0;i<bytes.length;i+=0x4000) out+=String.fromCharCode(...bytes.subarray(i,i+0x4000)); return btoa(out); };
const unb64 = text => Uint8Array.from(atob(text),c=>c.charCodeAt(0));
const plainObject = x => x!==null && typeof x==='object' && !Array.isArray(x) && (Object.getPrototypeOf(x)===Object.prototype || Object.getPrototypeOf(x)===null);
const safeReadLegacy = k => { try { return JSON.parse(localStorage.getItem('lexprev_'+k)||'null'); } catch { return null; } };
const legacyAccounts = () => { const rows=safeReadLegacy('contas'); return Array.isArray(rows)?rows.filter(a=>plainObject(a)&&emailOk(a.email)&&typeof a.id==='string'):[]; };
const hasLegacyPlaintext = () => {try{return CORE_KEYS.some(k=>localStorage.getItem('lexprev_'+k)!==null);}catch{return false;}};
let blockedWithPending=false;
let dbPromise, activeRecord=null, activeKey=null, dbState=null, saveTail=Promise.resolve(), scheduled=false, saving=0, writeError=null, forceSnapshot=false, idleTimer=null, authBusy=false, pendingRestore=null, pendingImport=null, locking=false, opGroup=null;
const emptyDatabase = () => Object.fromEntries(DATA_KEYS.map(k=>[k,k==='configuracoes'?structuredClone(CONFIG_PADRAO):k==='modelos'?structuredClone(MODELOS_PADRAO):[]]));
const currentData = () => structuredClone(dbState);
const sessionActive = () => !!(activeRecord&&activeKey&&dbState);
const nowStamp = () => new Date().toISOString();

function openVault(){
  if(!window.isSecureContext || !window.crypto?.subtle || !window.indexedDB) return Promise.reject(new Error('Use HTTPS ou localhost, com armazenamento habilitado.'));
  if(!dbPromise) dbPromise=new Promise((resolve,reject)=>{
    const req=indexedDB.open('ems-vault-v2',1);
    req.onupgradeneeded=()=>{ const db=req.result; if(!db.objectStoreNames.contains('accounts')) db.createObjectStore('accounts',{keyPath:'email'}); };
    req.onsuccess=()=>resolve(req.result);
    req.onerror=()=>reject(new Error('Não foi possível abrir o cofre local.'));
    req.onblocked=()=>reject(new Error('Feche outras abas antigas do EMS e tente novamente.'));
  }).catch(err=>{dbPromise=null;throw err;});
  return dbPromise;
}
async function readRecord(email){
  const db=await openVault();
  return new Promise((resolve,reject)=>{const r=db.transaction('accounts','readonly').objectStore('accounts').get(email);r.onsuccess=()=>resolve(r.result||null);r.onerror=()=>reject(r.error);});
}
async function countAccounts(){
  const db=await openVault();return new Promise((res,rej)=>{const r=db.transaction('accounts').objectStore('accounts').count();r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error);});
}
// Compare-and-swap transacional: uma aba desatualizada não sobrescreve a base de outra.
async function writeRecord(next, expectedRev=null){
  const db=await openVault();
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('accounts','readwrite'), store=tx.objectStore('accounts'); let issue=null;
    const get=store.get(next.email);
    get.onsuccess=()=>{
      const old=get.result;
      if((expectedRev===null && old) || (expectedRev!==null && (!old || old.rev!==expectedRev))){
        issue=new Error('Conflito de sessão: outra aba alterou esta conta. Exporte uma cópia criptografada das alterações pendentes antes de reabrir.');
        tx.abort(); return;
      }
      store.put(next);
    };
    get.onerror=()=>{issue=get.error;};
    tx.oncomplete=()=>resolve(next);tx.onabort=()=>reject(issue||tx.error||new Error('Gravação cancelada.'));tx.onerror=()=>reject(issue||tx.error||new Error('Falha de gravação.'));
  });
}
async function deriveKey(pass,salt,iterations=EMS_KDF){
  if(![EMS_KDF,LEGACY_KDF].includes(iterations) || salt.length!==16) throw new Error('Parâmetros de criptografia inválidos.');
  const base=await crypto.subtle.importKey('raw',utf8.encode(pass),'PBKDF2',false,['deriveKey']);
  return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt,iterations},base,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
}
function aad(email){return utf8.encode('EMS-vault-v2:'+email);}
async function seal(key,data,email,legacy=false){
  const serialized=utf8.encode(JSON.stringify(data));if(serialized.length>MAX_DB_BYTES) throw new Error('Limite de armazenamento da base atingido (32 MB). Exporte um backup e reduza anexos.');
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const params={name:'AES-GCM',iv};if(!legacy)params.additionalData=aad(email);
  const ct=await crypto.subtle.encrypt(params,key,serialized);
  return {iv:b64(iv),ct:b64(ct)};
}
async function unseal(key,blob,email,legacy=false){
  if(!plainObject(blob)||typeof blob.iv!=='string'||typeof blob.ct!=='string'||blob.ct.length>MAX_DB_BYTES*1.4+256) throw new Error('Envelope inválido.');
  const iv=unb64(blob.iv);if(iv.length!==12) throw new Error('Envelope inválido.');
  const params={name:'AES-GCM',iv};if(!legacy)params.additionalData=aad(email);
  const raw=await crypto.subtle.decrypt(params,key,unb64(blob.ct));
  return JSON.parse(new TextDecoder().decode(raw));
}
function validDate(s){if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s))return false;const d=new Date(s+'T00:00:00Z');return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===s;}
function docDigits(s){return String(s||'').replace(/[^0-9A-Za-z]/g,'').toUpperCase();}
function validDocument(value){
  const s=docDigits(value);
  const dv=(body,weights)=>{const sum=[...body].reduce((a,c,i)=>a+(c.charCodeAt(0)-48)*weights[i],0);return sum%11<2?0:11-sum%11;};
  if(/^\d{11}$/.test(s)&&!/^([0-9])\1{10}$/.test(s)){
    const a=dv(s.slice(0,9),[10,9,8,7,6,5,4,3,2]), b=dv(s.slice(0,10),[11,10,9,8,7,6,5,4,3,2]);return s.endsWith(''+a+b);
  }
  // CNPJ numérico e formato alfanumérico (12 caracteres base + 2 dígitos).
  if(/^[A-Z0-9]{12}\d{2}$/.test(s)&&!/^([0-9])\1{13}$/.test(s)){
    const a=dv(s.slice(0,12),[5,4,3,2,9,8,7,6,5,4,3,2]),b=dv(s.slice(0,13),[6,5,4,3,2,9,8,7,6,5,4,3,2]);return s.endsWith(''+a+b);
  }
  return false;
}
function validLogo(src){return typeof src==='string'&&src.length<=MAX_FILE_BYTES*1.4&&/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(src);}
function requireText(obj,keys,label){for(const k of keys) if(typeof obj[k]!=='string') throw new Error(label+': campo '+k+' inválido.');}
function checkJSON(value,depth=0){
  if(depth>20) throw new Error('Estrutura de backup excessivamente profunda.');
  if(Array.isArray(value)){if(value.length>100000)throw new Error('Quantidade de itens excessiva.');value.forEach(x=>checkJSON(x,depth+1));}
  else if(plainObject(value)){for(const [k,v] of Object.entries(value)){if(['__proto__','constructor','prototype'].includes(k))throw new Error('Chave de objeto proibida.');checkJSON(v,depth+1);}}
  else if(value!==null && !['string','number','boolean'].includes(typeof value))throw new Error('Valor inválido no backup.');
  else if(typeof value==='number'&&!Number.isFinite(value)) throw new Error('Número inválido.');
}
// A validação não corrige nem elimina registros legados silenciosamente.
function validateDatabase(input){
  if(!plainObject(input)) throw new Error('O backup não contém uma base válida.');
  checkJSON(input);
  for(const k of CORE_KEYS) if(!(k in input)) throw new Error('Backup incompleto: falta '+k+'.');
  const out=emptyDatabase();
  for(const k of DATA_KEYS) if(Object.hasOwn(input,k))out[k]=structuredClone(input[k]);
  for(const k of ARRAY_KEYS) if(!Array.isArray(out[k]))throw new Error('Coleção inválida: '+k+'.');
  if(!plainObject(out.configuracoes))throw new Error('Configurações inválidas.');
  out.configuracoes={...structuredClone(CONFIG_PADRAO),...out.configuracoes};
  if(!Array.isArray(out.configuracoes.advogadas)||out.configuracoes.advogadas.some(x=>!plainObject(x)||typeof x.nome!=='string'||typeof x.oab!=='string'))throw new Error('Cadastro de profissionais inválido.');
  if(out.configuracoes.logoPng&&!validLogo(out.configuracoes.logoPng))throw new Error('Formato da logomarca inválido.');
  for(const k of ARRAY_KEYS){
    const ids=new Set(); for(const row of out[k]){
      if(!plainObject(row)||typeof row.id!=='string'||!row.id||ids.has(row.id))throw new Error('Registro sem identificação ou duplicado em '+k+'.');
      ids.add(row.id);
    }
  }
  const clients=new Set(out.clientes.map(x=>x.id));
  const ref=(row,required=false)=>{if((required||row.clienteId)&&!clients.has(row.clienteId))throw new Error('Cliente vinculado inexistente no registro '+row.id+'.');};
  const amount=(x)=>typeof x==='number'&&Number.isFinite(x)&&x>=0;
  const docs=new Set();out.clientes.forEach(x=>{requireText(x,['nome','cpf','area','situacao'],'Cliente');const d=docDigits(x.cpf);if(!d||docs.has(d))throw new Error('CPF/CNPJ duplicado ou ausente na base.');docs.add(d);});
  out.casos.forEach(x=>{requireText(x,['clienteId','tipo'],'Caso');ref(x,true);if(!amount(x.valor))throw new Error('Valor de causa inválido.');});
  out.prazos.forEach(x=>{requireText(x,['tipo','descricao','data','status'],'Prazo');if(!validDate(x.data))throw new Error('Data de prazo inválida.');ref(x);});
  out.financeiro.forEach(x=>{requireText(x,['clienteId','descricao','tipo','vencimento','status'],'Financeiro');ref(x,true);if(!amount(x.valor)||!validDate(x.vencimento))throw new Error('Lançamento financeiro inválido.');});
  out.modelos.forEach(x=>requireText(x,['titulo','texto','categoria'],'Modelo'));
  out.contratos.forEach(x=>{requireText(x,['nomeCliente','tipo','titulo','data','texto'],'Contrato');if(!validDate(x.data))throw new Error('Data contratual inválida.'); /* Contratos avulsos e históricos legados podem não ter cliente vinculado. */});
  out.documentos.forEach(x=>{requireText(x,['clienteId','nome','mime','conteudo'],'Documento');ref(x,true);if(!allowedAttachment(x.mime)||x.conteudo.length>MAX_FILE_BYTES*1.4+8||!/^([A-Za-z0-9+/]*={0,2})$/.test(x.conteudo))throw new Error('Anexo inválido.');});
  out.lixeira.forEach(x=>{if(!ARRAY_KEYS.includes(x.colecao)||['lixeira','auditoria'].includes(x.colecao)||!plainObject(x.registro)||typeof x.registro.id!=='string'||typeof x.grupo!=='string')throw new Error('Registro da lixeira inválido.');});
  out.auditoria.forEach(x=>requireText(x,['quando','acao','colecao'],'Histórico'));
  if(utf8.encode(JSON.stringify(out)).length>MAX_DB_BYTES)throw new Error('Base excede 32 MB.');
  return out;
}
const allowedAttachment = mime=>['application/pdf','image/png','image/jpeg','image/webp','application/vnd.openxmlformats-officedocument.wordprocessingml.document'].includes(mime);
function recordAudit(acao,colecao,quantidade=1){
  dbState.auditoria.unshift({id:uid('aud'),quando:nowStamp(),acao,colecao,quantidade});
  dbState.auditoria=dbState.auditoria.slice(0,2000);
}
const S=Object.fromEntries(DATA_KEYS.map(k=>[k,{
  get(){return structuredClone(dbState?.[k]??(k==='configuracoes'?{}:[]));},
  set(value){
    if(!sessionActive()||locking)throw new Error('Sessão bloqueada.');
    const next=structuredClone(value), previous=dbState[k];
    if(k!=='configuracoes'&&!Array.isArray(next))throw new Error('Coleção inválida.');
    if(k==='configuracoes'&&!plainObject(next))throw new Error('Configuração inválida.');
    if(k!=='lixeira'&&k!=='auditoria'&&Array.isArray(previous)){
      const ids=new Set(next.map(x=>x.id));
      const removed=previous.filter(x=>!ids.has(x.id));
      if(removed.length){
        if(!opGroup)opGroup=uid('trash');
        dbState.lixeira.unshift(...removed.map(registro=>({id:uid('bin'),grupo:opGroup,colecao:k,quando:nowStamp(),registro})));
        recordAudit('Removido para lixeira',k,removed.length);
      }
      if(JSON.stringify(previous)!==JSON.stringify(next))recordAudit('Atualização',k,next.length);
    } else if(k==='configuracoes')recordAudit('Configuração alterada',k);
    dbState[k]=next; scheduleSave();
  }
}]));
function storageStatus(text, kind='normal'){
  const e=document.getElementById('save-status');if(e){e.textContent=text;e.dataset.state=kind; e.title=text;}
  const retry=document.getElementById('btn-retry-save');if(retry)retry.hidden=kind!=='error';
}
function scheduleSave(){
  if(!sessionActive())return;
  storageStatus('Salvando…','pending');
  if(scheduled)return;scheduled=true;
  queueMicrotask(()=>{
    scheduled=false;opGroup=null;
    if(!sessionActive())return;
    const snapshot=currentData(), key=activeKey, email=activeRecord.email, force=forceSnapshot;forceSnapshot=false;
    saving++;
    saveTail=saveTail.then(async()=>{
      if(!activeRecord||activeRecord.email!==email||activeKey!==key)throw new Error('Sessão alterada durante a gravação.');
      if(writeError)throw writeError;
      const previous=activeRecord;
      const blob=await seal(key,validateDatabase(snapshot),email);
      let history=Array.isArray(previous.history)?previous.history.slice():[];
      const day=nowStamp().slice(0,10);
      if(force||!history.some(h=>h.at.slice(0,10)===day)){
        history.unshift({at:nowStamp(),blob:previous.blob,rev:previous.rev});
        history=history.slice(0,5);
      }
      activeRecord=await writeRecord({...previous,rev:previous.rev+1,updatedAt:nowStamp(),blob,history},previous.rev);
    }).catch(err=>{
      writeError=err;storageStatus('Falha ao salvar — exporte um backup ou tente novamente','error');
      toast('Alterações ainda não gravadas: '+err.message,'error','Atenção');
    }).finally(()=>{
      saving--;
      if(!saving&&!scheduled&&!writeError){storageStatus('Salvo localmente','ok');if(document.querySelector('[data-view=config]:not(.hidden)'))renderVaultPanels();}
    });
  });
}
async function flushSaves(){
  while(scheduled||saving){await Promise.resolve();await saveTail;}
  if(writeError)throw writeError;
}
async function retrySave(){
  if(!sessionActive())return;await saveTail;
  writeError=null;scheduleSave();
  try{await flushSaves();toast('Dados gravados.');}catch{/* status persistente */}
}
async function createEncryptedRecord(email,pass,data,previous=null){
  const salt=crypto.getRandomValues(new Uint8Array(16)), key=await deriveKey(pass,salt);
  const blob=await seal(key,data,email);
  const record={email,salt:b64(salt),iterations:EMS_KDF,rev:previous?previous.rev+1:1,updatedAt:nowStamp(),blob,history:[]};
  if(previous?.history?.length){
    // Recriptografa também os pontos de restauração durante troca de senha.
    const oldKey=previous.oldKey;
    for(const h of previous.history){const d=await unseal(oldKey,h.blob,email);record.history.push({at:h.at,rev:h.rev,blob:await seal(key,d,email)});}
  }
  await writeRecord(record,previous?previous.rev:null);
  return {record,key};
}
async function lookupAccount(email){
  const record=await readRecord(email);
  if(record)return {record,legacy:false};
  const legacy=legacyAccounts().find(a=>a.email.trim().toLowerCase()===email);
  return legacy?{record:legacy,legacy:true}:null;
}
async function readAccount(email,pass,{upgrade=true}={}){
  const found=await lookupAccount(email);if(!found)throw new Error('Conta não encontrada neste navegador. Crie uma conta ou restaure um backup.');
  const {record,legacy}=found;
  let data,key;
  try{
    key=await deriveKey(pass,unb64(record.salt),legacy?LEGACY_KDF:record.iterations);
    const blob=legacy?safeReadLegacy('base_'+record.id):record.blob;
    data=await unseal(key,blob,email,legacy);
  }catch(e){throw new Error('Senha incorreta ou base criptografada indisponível.');}
  data=validateDatabase(data);
  if(legacy&&upgrade){
    const newer=await createEncryptedRecord(email,pass,data);
    return {...newer,data,migrated:true};
  }
  return {record,key,data,legacy};
}
function showLogin(){ $('#app-screen').classList.add('hidden');$('#login-screen').classList.remove('hidden'); }
function showApp(){
  $('#login-screen').classList.add('hidden');$('#app-screen').classList.remove('hidden');
  $('#user-badge').textContent=activeRecord.email;
  refreshOfficeName();showView('dashboard');renderVaultPanels();resetIdle();
  if(hasLegacyPlaintext())toast('Existe armazenamento antigo em texto claro. Use Configurações para revisar e migrar sem sobrescrever sua conta.','info','Migração de dados');
}
function activateSession(record,key,data){
  activeRecord=record;activeKey=key;dbState=structuredClone(data);writeError=null;scheduled=false;saving=0;saveTail=Promise.resolve();
  storageStatus('Salvo localmente','ok');showApp();
}
function resetIdle(){if(!sessionActive()||locking||blockedWithPending)return;clearTimeout(idleTimer);idleTimer=setTimeout(()=>endSession(true),IDLE_MS);}
async function endSession(idle=false){
  if(!sessionActive()||locking)return;
  locking=true;$('#logout-btn').disabled=true;
  try{
    await flushSaves(); clearTimeout(idleTimer);
    activeKey=null;activeRecord=null;dbState=null;
    location.reload(); // limpa todo o DOM, formulários, prévias, tabelas e chaves em memória
  }catch(e){
    locking=false;$('#logout-btn').disabled=false;
    storageStatus('Falha ao salvar — sessão ainda aberta','error');
    if(idle){blockedWithPending=true;for(const dlg of document.querySelectorAll('dialog[open]'))dlg.close();showLogin();$('#login-email').value=activeRecord.email;$('#login-pass').value='';loginError('Sessão bloqueada com alterações pendentes. Desbloqueie com a senha atual, exporte um backup e resolva a falha de gravação.');}
    else{toast('Não foi possível encerrar com segurança. Exporte um backup criptografado antes de fechar.','error');resetIdle();}
  }
}
function setMsg(id,text,ok=false){const e=$('#'+id);e.textContent=text;e.classList.toggle('ok',ok);}
function strengthOf(p){if(p.length<12)return 'curta';let s=0;if(p.length>=16)s++;if(/[A-Z]/.test(p)&&/[a-z]/.test(p))s++;if(/\d/.test(p))s++;if(/[^A-Za-z0-9]/.test(p))s++;return s>=3?'forte':s>=2?'média':'básica';}
function loginError(text){const e=$('#login-error');e.textContent=text;e.hidden=!text;}
function checkPassword(p){return typeof p==='string'&&p.length>=12&&p.length<=256;}
async function busy(button,fn,onError){
  if(authBusy)return;authBusy=true;button.disabled=true;
  try{await fn();}catch(e){onError(e.message||'Erro inesperado.');}finally{authBusy=false;button.disabled=false;}
}
function clearAuthDialog(dlg){for(const e of dlg.querySelectorAll('input')){if(e.type==='checkbox')e.checked=false;else e.value='';}for(const e of dlg.querySelectorAll('.auth-msg,.auth-strength'))e.textContent='';}
async function refreshSignupHint(){try{const count=await countAccounts();$('#signup-hint').hidden=count+legacyAccounts().length>0;}catch(e){loginError(e.message);}}
function openSignup(){if(blockedWithPending){loginError('Desbloqueie primeiro a sessão pendente.');return;}clearAuthDialog($('#dlg-signup'));$('#dlg-signup').showModal();}
async function createAccount(){
  await busy($('#su-submit'),async()=>{
    const nome=$('#su-name').value.trim(),email=$('#su-email').value.trim().toLowerCase(),p=$('#su-pass').value,q=$('#su-pass2').value;
    let ok=true;
    for(const [id,cond,msg] of [['su-name-err',nome.length>=3,'Informe seu nome completo.'],['su-email-err',emailOk(email),'Informe um e-mail válido.'],['su-pass-err',checkPassword(p),'Use de 12 a 256 caracteres.'],['su-pass2-err',p===q,'As senhas não coincidem.'],['su-ack-err',$('#su-ack').checked,'Confirme que compreendeu o armazenamento local.']]){
      setMsg(id,cond?'':msg);if(!cond)ok=false;
    }
    if(!ok)return;
    if(await lookupAccount(email)){setMsg('su-email-err','Já existe uma conta com este e-mail.');return;}
    const data=emptyDatabase();
    const {record,key}=await createEncryptedRecord(email,p,data);
    $('#dlg-signup').close();clearAuthDialog($('#dlg-signup'));activateSession(record,key,data);
    toast('Conta criada. Faça um backup criptografado assim que cadastrar dados.');
  },text=>setMsg('su-ack-err',text));
}
async function doLogin(){
  await busy($('#login-form button[type=submit]'),async()=>{
    loginError('');
    const email=$('#login-email').value.trim().toLowerCase(),pass=$('#login-pass').value;
    if(!emailOk(email)||!pass){loginError('Informe um e-mail válido e sua senha.');return;}
    if(blockedWithPending){
      if(email!==activeRecord.email)throw new Error('Desbloqueie a conta que contém as alterações pendentes.');
      try{const k=await deriveKey(pass,unb64(activeRecord.salt),activeRecord.iterations);await unseal(k,activeRecord.blob,email);}catch{throw new Error('Senha incorreta.');}
      blockedWithPending=false;$('#login-pass').value='';showApp();storageStatus('Falha ao salvar — exporte um backup ou tente novamente','error');return;
    }
    const {record,key,data,migrated}=await readAccount(email,pass);
    $('#login-pass').value='';activateSession(record,key,data);toast(migrated?'Base criptografada antiga migrada sem apagar a original.':'Bem-vindo(a) ao EMS.');
  },loginError);
}
function openRecover(){
  if(blockedWithPending){loginError('Desbloqueie primeiro a sessão pendente.');return;}
  clearAuthDialog($('#dlg-recover'));pendingRestore=null;
  $('#rc-form').hidden=true;$('#rc-pass-field').hidden=true;$('#rc-newpass-note').hidden=true;
  $('#rc-cur-pass').closest('.field').hidden=false;$('#rc-change-submit').textContent='Concluir troca de senha';
  $('#dlg-recover').showModal();
}
async function parseBackup(file,password){
  if(!file||file.size>MAX_DB_BYTES*1.5+10240)throw new Error('Selecione um arquivo válido de até 48 MB.');
  let obj;try{obj=JSON.parse(await file.text());}catch{throw new Error('Arquivo JSON inválido.');}
  if(!plainObject(obj))throw new Error('Formato de backup inválido.');
  if(obj.format==='emsbak'){
    if(!password)throw new Error('Informe a senha do backup.');
    const legacy=obj.version!==2;const email=(obj.email||'').trim().toLowerCase();
    if(!legacy&&!emailOk(email))throw new Error('E-mail do backup inválido.');
    try{const key=await deriveKey(password,unb64(obj.salt),legacy?LEGACY_KDF:obj.iterations);return {data:validateDatabase(await unseal(key,obj.blob,email,legacy)),email};}
    catch(e){throw new Error('Senha incorreta, backup corrompido ou estrutura incompatível: '+(e.name==='OperationError'?'falha de autenticação':e.message));}
  }
  return {data:validateDatabase(obj),email:typeof obj.sessaoEmail==='string'?obj.sessaoEmail:''};
}
async function restoreFromFile(){
  await busy($('#rc-restore'),async()=>{
    pendingRestore=null;const file=$('#rc-file').files[0];
    if(!file)throw new Error('Selecione um arquivo .emsbak ou JSON legado.');
    $('#rc-pass-field').hidden=false;
    pendingRestore=await parseBackup(file,$('#rc-backup-pass').value);
    $('#rc-form').hidden=false;$('#rc-cur-pass').closest('.field').hidden=true;$('#rc-change-submit').textContent='Criar conta restaurada';
    $('#rc-cur-email').value=pendingRestore.email||'';
    $('#rc-newpass-note').hidden=false;$('#rc-newpass-note').textContent='Use um e-mail sem conta neste navegador. Para substituir uma base existente, entre nela e importe o backup em Configurações.';
    setMsg('rc-msg','Backup validado. Defina e-mail e nova senha.',true);
  },text=>setMsg('rc-msg',text));
}
async function changePassword(){
  await busy($('#rc-change-submit'),async()=>{
    const email=$('#rc-cur-email').value.trim().toLowerCase(),p=$('#rc-new-pass').value,q=$('#rc-new-pass2').value;
    if(!emailOk(email)||!checkPassword(p)||p!==q)throw new Error('Informe e-mail válido e senhas iguais de 12 a 256 caracteres.');
    if(pendingRestore){
      if(await lookupAccount(email))throw new Error('Esta conta já existe. Entre nela para restaurar o backup, sem sobrescrever uma conta existente.');
      const data=pendingRestore.data,{record,key}=await createEncryptedRecord(email,p,data);
      pendingRestore=null;$('#dlg-recover').close();clearAuthDialog($('#dlg-recover'));activateSession(record,key,data);toast('Backup restaurado em uma nova conta criptografada.');return;
    }
    const old=await readAccount(email,$('#rc-cur-pass').value,{upgrade:false});
    if(old.legacy)await createEncryptedRecord(email,p,old.data);
    else await createEncryptedRecord(email,p,old.data,{...old.record,oldKey:old.key});
    clearAuthDialog($('#dlg-recover'));$('#rc-form').hidden=true;
    setMsg('rc-msg','Senha alterada. Entre com a nova senha.',true);
  },text=>setMsg('rc-msg',text));
}
function bindAuth(){
  $('#login-form').addEventListener('submit',e=>{e.preventDefault();doLogin();});
  $('#btnCriarConta').addEventListener('click',openSignup);
  $('#btnEsqueciSenha').addEventListener('click',openRecover);
  $('#su-pass').addEventListener('input',()=>{$('#su-strength').textContent=$('#su-pass').value?'Força da senha: '+strengthOf($('#su-pass').value):'';});
  $('#su-submit').addEventListener('click',createAccount);
  $('#su-back').addEventListener('click',()=>$('#dlg-signup').close());
  $('#dlg-signup').addEventListener('close',()=>clearAuthDialog($('#dlg-signup')));
  $('#rc-back').addEventListener('click',()=>$('#dlg-recover').close());
  $('#dlg-recover').addEventListener('close',()=>{pendingRestore=null;clearAuthDialog($('#dlg-recover'));});
  $('#rc-restore').addEventListener('click',restoreFromFile);
  $('#rc-change-open').addEventListener('click',()=>{pendingRestore=null;$('#rc-form').hidden=false;$('#rc-cur-pass').closest('.field').hidden=false;$('#rc-change-submit').textContent='Concluir troca de senha';$('#rc-newpass-note').hidden=true;setMsg('rc-msg','');});
  $('#rc-change-submit').addEventListener('click',changePassword);
  $('#rc-file').addEventListener('change',()=>{pendingRestore=null;$('#rc-form').hidden=true;$('#rc-pass-field').hidden=false;setMsg('rc-msg','');});
  $('#logout-btn').addEventListener('click',()=>endSession());
  for(const event of ['pointerdown','keydown','touchstart'])document.addEventListener(event,resetIdle,{passive:true});
  window.addEventListener('beforeunload',e=>{if(saving||scheduled||writeError){e.preventDefault();e.returnValue='';}});
}
function downloadBlob(blob,name){const url=URL.createObjectURL(blob),a=el('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);}
async function exportEncryptedBackup(){
  if(!sessionActive())return;
  // Mesmo com erro de armazenamento, salva o estado de memória em um arquivo autenticado.
  const snapshot=currentData(),blob=await seal(activeKey,snapshot,activeRecord.email);
  const envelope={format:'emsbak',version:2,email:activeRecord.email,createdAt:nowStamp(),salt:activeRecord.salt,iterations:activeRecord.iterations,blob};
  downloadBlob(new Blob([JSON.stringify(envelope)],{type:'application/json'}),'EMS-backup-'+today()+'.emsbak');
  toast('Backup criptografado exportado. A senha é a senha atual desta conta.');
}
async function replaceDatabase(data,reason){
  if(!sessionActive()||locking)throw new Error('Entre na conta e aguarde a operação atual.');
  locking=true;const app=$('#app-screen');app.inert=true;
  try{
    await flushSaves();const previous=activeRecord;
    const fresh=validateDatabase(data);
    fresh.auditoria.unshift({id:uid('aud'),quando:nowStamp(),acao:reason,colecao:'base',quantidade:1});fresh.auditoria=fresh.auditoria.slice(0,2000);
    const history=[{at:nowStamp(),rev:previous.rev,blob:previous.blob},...(previous.history||[])].slice(0,5);
    const blob=await seal(activeKey,fresh,previous.email);
    activeRecord=await writeRecord({...previous,rev:previous.rev+1,updatedAt:nowStamp(),blob,history},previous.rev);
    dbState=fresh;storageStatus('Salvo localmente','ok');refreshOfficeName();renderAll();renderVaultPanels();
  }finally{locking=false;app.inert=false;resetIdle();}
}
function renderVaultPanels(){
  if(!sessionActive())return;
  const legacy=$('#legacy-warning');if(legacy)legacy.hidden=!hasLegacyPlaintext();
  const hist=$('#backup-history');if(hist){
    hist.replaceChildren();
    for(const h of activeRecord.history||[]){
      const b=el('button','btn','Restaurar');b.dataset.variant='outline';b.dataset.size='sm';
      b.addEventListener('click',()=>confirmDialog('Restaurar ponto local','A base atual será arquivada no histórico antes de restaurar este ponto.',async()=>{try{const data=await unseal(activeKey,h.blob,activeRecord.email);await replaceDatabase(data,'Ponto de restauração recuperado');toast('Ponto recuperado.');}catch(e){toast(e.message,'error');}}));
      hist.append(el('div','row between vault-row',el('span','',new Date(h.at).toLocaleString('pt-BR')+' · revisão '+h.rev),b));
    }
    if(!hist.children.length)hist.append(el('p','muted text-sm','Os pontos criptografados aparecem após as primeiras alterações.'));
  }
  const audit=$('#audit-list');if(audit){
    audit.replaceChildren(...dbState.auditoria.slice(0,30).map(x=>el('div','vault-row',el('strong','',x.acao+' — '+x.colecao),el('div','muted text-xs',new Date(x.quando).toLocaleString('pt-BR')+' · '+(x.quantidade??1)+' registro(s)'))));
    if(!audit.children.length)audit.append(el('p','muted text-sm','Nenhuma alteração registrada.'));
  }
  const box=$('#trash-list');if(box){
    const groups=new Map();
    for(const x of dbState.lixeira){if(!groups.has(x.grupo))groups.set(x.grupo,[]);groups.get(x.grupo).push(x);}
    box.replaceChildren();
    for(const [gid,rows] of groups){
      const b=el('button','btn','Restaurar');b.dataset.variant='outline';b.dataset.size='sm';
      b.addEventListener('click',()=>{
        try{
          const next=currentData();
          for(const x of rows){if(next[x.colecao].some(z=>z.id===x.registro.id))throw new Error('Já existe um registro com a mesma identificação.');next[x.colecao].push(structuredClone(x.registro));}
          next.lixeira=next.lixeira.filter(x=>x.grupo!==gid);const data=validateDatabase(next);
          confirmDialog('Restaurar itens da lixeira','Recuperar '+rows.length+' registro(s) e seus vínculos?',()=>replaceDatabase(data,'Restaurado da lixeira').then(()=>toast('Itens restaurados.')).catch(e=>toast(e.message,'error')));
        }catch(e){toast(e.message,'error');}
      });
      const label=rows.map(r=>r.colecao).filter((v,i,a)=>a.indexOf(v)===i).join(', ');
      box.append(el('div','row between vault-row',el('div','',el('strong','',rows.length+' registro(s) — '+label),el('div','muted text-xs',new Date(rows[0].quando).toLocaleString('pt-BR'))),b));
    }
    if(!box.children.length)box.append(el('p','muted text-sm','Lixeira vazia.'));
  }
}
function bindVaultTools(){
  $('#btn-retry-save').addEventListener('click',retrySave);
  $('#btn-export-json').addEventListener('click',()=>exportEncryptedBackup().catch(e=>toast(e.message,'error')));
  $('#btn-import-json').addEventListener('click',()=>{$('#import-file').value='';$('#import-file').click();});
  $('#import-file').addEventListener('change',()=>{
    if(!$('#import-file').files[0])return;
    $('#import-backup-password').value='';$('#import-message').textContent='';$('#dlg-import').showModal();
  });
  $('#btn-confirm-import').addEventListener('click',async()=>{
    await busy($('#btn-confirm-import'),async()=>{
      const b=await parseBackup($('#import-file').files[0],$('#import-backup-password').value);
      $('#dlg-import').close();
      confirmDialog('Substituir base?','Um ponto de restauração criptografado da base atual será mantido. Todos os módulos serão substituídos pelo conteúdo validado do backup.',async()=>{try{await replaceDatabase(b.data,'Backup importado');toast('Backup validado e importado.');}catch(e){toast(e.message,'error');}});
    },text=>{$('#import-message').textContent=text;});
  });
  $('#dlg-import').addEventListener('close',()=>{$('#import-backup-password').value='';$('#import-file').value='';});
  $('#btn-legacy-import').addEventListener('click',()=>{
    try{
      const old=emptyDatabase();for(const k of CORE_KEYS){const raw=localStorage.getItem('lexprev_'+k);if(raw!==null)old[k]=JSON.parse(raw);}
      const d=validateDatabase(old);
      confirmDialog('Migrar dados legados','A base antiga não é vinculada a uma conta. Confirme que ela pertence a você; a base atual será arquivada e substituída, sem apagar os dados antigos.',async()=>{try{await replaceDatabase(d,'Base legada importada');toast('Base antiga importada. Confira os dados e exporte um backup antes da limpeza.');}catch(e){toast(e.message,'error');}});
    }catch(e){toast('Não é possível migrar automaticamente: '+e.message+' Preserve os dados originais.','error');}
  });
  // A limpeza não é automática: o usuário deve confirmar que verificou e exportou a base migrada.
  $('#btn-legacy-clean').addEventListener('click',()=>confirmDialog('Remover cópia antiga em texto claro','Faça isso apenas após conferir a migração e exportar um backup criptografado. As bases legadas cifradas e contas antigas serão preservadas. Não será possível recuperar as chaves em texto claro removidas.',async()=>{
    try{await flushSaves();for(const k of [...CORE_KEYS,'sessao'])localStorage.removeItem('lexprev_'+k);renderVaultPanels();toast('Cópia antiga em texto claro removida deste navegador.');}catch(e){toast(e.message,'error');}
  }));
  $('#btn-snapshot').addEventListener('click',async()=>{
    try{await flushSaves();forceSnapshot=true;scheduleSave();await flushSaves();renderVaultPanels();toast('Ponto de restauração criado.');}catch(e){toast(e.message,'error');}
  });
}
