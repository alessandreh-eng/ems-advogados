'use strict';
// Recursos complementares, sempre limitados à base da sessão ativa.
function updateDeadlineAlert(){
  if(!sessionActive())return;
  const count=upcomingAlerts().length;$('#btn-deadline-alert').textContent='Prazos ('+count+')';$('#btn-deadline-alert').dataset.variant=count?'outline':'ghost';
}
function upcomingAlerts(){return S.prazos.get().filter(p=>p.status==='Pendente'&&daysBetween(p.data)<=7).sort((a,b)=>a.data.localeCompare(b.data));}
function openAlerts(){
  const result=$('#alert-results'),items=upcomingAlerts();result.replaceChildren();
  for(const p of items){
    const remaining=daysBetween(p.data);
    const go=el('button','btn','Abrir agenda');go.dataset.variant='outline';go.dataset.size='sm';
    go.addEventListener('click',()=>{$('#dlg-alerts').close();showView('prazos');editDeadline(p.id);});
    result.append(el('div','row between vault-row',el('div','',el('strong','',p.descricao),el('div','muted text-sm',fmtDate(p.data)+' · '+(remaining<0?'Vencido':remaining===0?'Hoje':remaining+' dia(s)')+' · '+clientName(p.clienteId))),go));
  }
  if(!items.length)result.append(el('p','muted','Sem compromissos pendentes no período.'));
  $('#dlg-alerts').showModal();
}
function searchAll(){
  const q=$('#global-query').value.trim().toLocaleLowerCase('pt-BR'),out=$('#global-results');out.replaceChildren();
  if(q.length<2){out.append(el('p','muted text-sm','Digite pelo menos dois caracteres.'));return;}
  const rows=[];
  const add=(kind,label,detail,action)=>{if((label+' '+detail).toLocaleLowerCase('pt-BR').includes(q))rows.push({kind,label,detail,action});};
  for(const c of S.clientes.get())add('Cliente',c.nome,[c.cpf,c.processo,c.cidade,c.tipo].filter(Boolean).join(' · '),()=>{showView('clientes');openFile(c.id);});
  for(const k of S.casos.get())add('Processo',k.processo||k.tipo,[k.tipo,clientName(k.clienteId),k.tribunal,k.comarca].filter(Boolean).join(' · '),()=>{showView('clientes');openCaseDialog(k.clienteId,k);});
  for(const p of S.prazos.get())add('Prazo',p.descricao,fmtDate(p.data)+' · '+clientName(p.clienteId),()=>{showView('prazos');editDeadline(p.id);});
  for(const f of S.financeiro.get())add('Financeiro',f.descricao,clientName(f.clienteId)+' · '+BRL.format(f.valor),()=>{showView('financeiro');editFin(f.id);});
  for(const d of S.contratos.get())add('Contrato',d.titulo,d.nomeCliente+' · '+fmtDate(d.data),()=>reopenContract(d.id));
  for(const d of S.documentos.get())add('Documento',d.nome,clientName(d.clienteId),()=>{showView('clientes');openFile(d.clienteId);});
  for(const r of rows.slice(0,100)){
    const b=el('button','btn','Abrir');b.dataset.variant='outline';b.dataset.size='sm';
    b.addEventListener('click',()=>{$('#dlg-search').close();r.action();});
    out.append(el('div','row between vault-row',el('div','',el('div','text-xs muted',r.kind),el('strong','',r.label),el('div','text-xs',r.detail)),b));
  }
  if(!rows.length)out.append(el('p','muted','Nenhum resultado.'));
  if(rows.length>100)out.append(el('p','muted','Refine a busca para ver mais resultados.'));
}
function detectMime(file,bytes){
  const head=[...bytes.slice(0,12)],starts=(...a)=>a.every((v,i)=>head[i]===v);
  if(starts(37,80,68,70,45)&&/\.pdf$/i.test(file.name))return 'application/pdf';
  if(starts(137,80,78,71,13,10,26,10)&&/\.png$/i.test(file.name))return 'image/png';
  if(starts(255,216,255)&&/\.jpe?g$/i.test(file.name))return 'image/jpeg';
  if(starts(82,73,70,70)&&head.slice(8,12).join(',')==='87,69,66,80'&&/\.webp$/i.test(file.name))return 'image/webp';
  if(starts(80,75,3,4)&&/\.docx$/i.test(file.name))return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  return '';
}
let currentAttachmentClient='';
function renderAttachments(clientId){
  currentAttachmentClient=clientId;
  const box=$('#client-documents');box.replaceChildren();
  for(const d of S.documentos.get().filter(x=>x.clienteId===clientId)){
    const download=el('button','btn','Baixar');download.dataset.variant='outline';download.dataset.size='sm';
    download.addEventListener('click',()=>{if(!allowedAttachment(d.mime))return;downloadBlob(new Blob([unb64(d.conteudo)],{type:d.mime}),d.nome.replace(/[\\/:*?"<>|]/g,'_'));});
    const remove=el('button','btn','Excluir');remove.dataset.variant='destructive';remove.dataset.size='sm';
    remove.addEventListener('click',()=>confirmDialog('Mover documento para lixeira','O arquivo poderá ser recuperado nas configurações.',()=>{S.documentos.set(S.documentos.get().filter(x=>x.id!==d.id));renderAttachments(clientId);toast('Documento movido para a lixeira.');}));
    box.append(el('div','row between vault-row',el('div','',el('strong','',d.nome),el('div','muted text-xs',Math.ceil(d.tamanho/1024)+' KB')),el('div','actions',download,remove)));
  }
  if(!box.children.length)box.append(el('p','muted text-sm','Nenhum documento anexado.'));
}
async function attachDocument(e){
  const file=e.target.files[0],client=currentAttachmentClient,account=activeRecord?.email;e.target.value='';
  if(!file||!clientOf(client)||!sessionActive())return;
  if(!file.size||file.size>MAX_FILE_BYTES){toast('Arquivo vazio ou maior que 8 MB.','error');return;}
  try{
    const bytes=new Uint8Array(await file.arrayBuffer()),mime=detectMime(file,bytes);
    if(!mime)throw new Error('Arquivo não corresponde a um formato permitido.');
    if(activeRecord?.email!==account||!clientOf(client))throw new Error('Sessão ou cliente alterado.');
    const next=S.documentos.get(),conteudo=b64(bytes);
    if(next.some(d=>d.clienteId===client&&d.nome===file.name&&d.conteudo===conteudo))throw new Error('Este documento já está anexado.');
    next.push({id:uid('doc'),clienteId:client,nome:file.name,mime,tamanho:file.size,conteudo,criado:today()});
    const draft=currentData();draft.documentos=next;if(utf8.encode(JSON.stringify(draft)).length>MAX_DB_BYTES)throw new Error('O anexo excede o limite total de armazenamento da conta.');
    S.documentos.set(next);renderAttachments(client);toast('Documento anexado. Aguarde a confirmação de salvamento.');
  }catch(err){toast(err.message,'error');}
}
function bindExtras(){
  $('#btn-global-search').addEventListener('click',()=>{$('#global-query').value='';searchAll();$('#dlg-search').showModal();$('#global-query').focus();});
  $('#global-query').addEventListener('input',searchAll);
  $('#btn-deadline-alert').addEventListener('click',openAlerts);
  $('#client-document').addEventListener('change',attachDocument);
  setInterval(()=>{if(sessionActive())updateDeadlineAlert();},60000);
}
