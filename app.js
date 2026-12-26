
/* ============================================================
   1. UTILITÁRIOS E PERSISTÊNCIA
   ============================================================ */
const BRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
const uid = (p = 'id') => p + '_' + crypto.randomUUID();
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const el = (tag, cls, ...kids) => { const n = document.createElement(tag); if (cls) n.className = cls; n.append(...kids); return n; };
const today = () => { const d=new Date(); return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-'); };
function fmtDate(iso) {
if (!iso) return '—';
const [y, m, d] = iso.split('-');
return `${d}/${m}/${y}`;
}
function daysBetween(iso) {
const [y, m, d] = iso.split('-').map(Number);
const target = new Date(y, m - 1, d);
const now = new Date();
now.setHours(0, 0, 0, 0);
return Math.round((target - now) / 86400000);
}
function addDays(n) {
const d = new Date(); d.setDate(d.getDate() + n);
return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
}
const toast = (msg, type = 'success', title) => window.skipUI.toast(msg, { type, title });
// Uma decisão por modal, inclusive após cancelamento ou Escape.
const confirmDialog = (title, text, onOk) => {
 const dlg=$('#dlg-confirm'), btn=$('#confirm-ok');
 $('#confirm-title').textContent=title;$('#confirm-text').textContent=text;
 btn.onclick=()=>{btn.onclick=null;dlg.close();Promise.resolve().then(onOk).catch(e=>toast(e.message,'error'));};
 if(!dlg.open)dlg.showModal();
};
$('#dlg-confirm').addEventListener('close',()=>{if(!$('#dlg-confirm').open)$('#confirm-ok').onclick=null;});

/* ============================================================
   2. CONVERSÃO DE VALOR PARA EXTENSO (R$)
   ============================================================ */
const UNIDADES = ['', 'um', 'dois', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove', 'dez', 'onze', 'doze', 'treze', 'quatorze', 'quinze', 'dezesseis', 'dezessete', 'dezoito', 'dezenove'];
const DEZENAS = ['', '', 'vinte', 'trinta', 'quarenta', 'cinquenta', 'sessenta', 'setenta', 'oitenta', 'noventa'];
const CENTENAS = ['', 'cento', 'duzentos', 'trezentos', 'quatrocentos', 'quinhentos', 'seiscentos', 'setecentos', 'oitocentos', 'novecentos'];
function ate999(n) {
if (n === 0) return '';
if (n === 100) return 'cem';
const c = Math.floor(n / 100), r = n % 100;
const partes = [];
if (c) partes.push(CENTENAS[c]);
if (r) {
if (r < 20) partes.push(UNIDADES[r]);
else { const d = Math.floor(r / 10), u = r % 10; partes.push(DEZENAS[d] + (u ? ' e ' + UNIDADES[u] : '')); }
}
return partes.join(' e ');
}
function numeroPorExtenso(n) {
if (n === 0) return 'zero';
const grupos = [
[1e9, 'bilhão', 'bilhões'], [1e6, 'milhão', 'milhões'], [1e3, 'mil', 'mil']
];
let resto = n;
const partes = [];
for (const [valor, sing, plur] of grupos) {
const q = Math.floor(resto / valor);
if (q) {
if (valor === 1e3 && q === 1) partes.push('mil');
else partes.push(ate999(q) + ' ' + (q === 1 ? sing : plur));
resto %= valor;
}
}
if (resto) partes.push(ate999(resto));
let txt = partes.join(' ');
txt = txt.replace(/\s+/g, ' ').trim();
return txt;
}
function valorPorExtenso(valor) {
const v = Math.round((Number(valor) || 0) * 100) / 100;
const inteiro = Math.floor(v);
const centavos = Math.round((v - inteiro) * 100);
let txt = '';
if (inteiro === 0 && centavos === 0) return 'zero reais';
txt += inteiro === 0 ? '' : numeroPorExtenso(inteiro) + (inteiro === 1 ? ' real' : ' reais');
if (centavos > 0) {
txt += (inteiro > 0 ? ' e ' : '') + numeroPorExtenso(centavos) + (centavos === 1 ? ' centavo' : ' centavos');
}
return txt;
}

/* ============================================================
   3. DADOS DE EXEMPLO E MODELOS PADRÃO
   ============================================================ */
const MODELOS_PADRAO = [
{ id: 'm_proc_prev', titulo: 'Procuração previdenciária (INSS)', categoria: 'Previdenciário', texto:
`PROCURAÇÃO AD JUDICIA ET EXTRA

OUTORGANTE: {{nome_cliente}}, inscrito(a) no CPF nº {{cpf_cliente}}, residente em {{endereco_cliente}}.

OUTORGADOS: MENDONÇA & SANTOS — ADVOCACIA PREVIDENCIÁRIA, sociedade com endereço profissional na Av. João Pinheiro, 1400, Centro, Uberlândia - MG, representada pelas advogadas Dra. Elis Santos, OAB/MG 118.026, telefone (34) 99977-2960, e Dra. Elaine Mendonça, OAB/MG 114.196, telefone (34) 98834-0673.

PODERES: Pelo presente instrumento, o outorgante nomeia e constitui as outorgadas para representá-lo perante o Instituto Nacional do Seguro Social — INSS e demais órgãos da Administração Pública e do Poder Judiciário em qualquer instância ou tribunal, podendo requerer, acompanhar, recorrer, transigir, dar quitação e praticar todos os atos necessários à defesa de seus interesses previdenciários, inclusive relativos ao processo nº {{numero_processo}}.

{{cidade}}, {{data}}.

_______________________________
{{nome_cliente}}` },
{ id: 'm_proc_civel', titulo: 'Procuração cível', categoria: 'Cível', texto:
`PROCURAÇÃO AD JUDICIA

OUTORGANTE: {{nome_cliente}}, CPF nº {{cpf_cliente}}, residente em {{endereco_cliente}}.

OUTORGADOS: Dra. Elis Santos, OAB/MG 118.026, e Dra. Elaine Mendonça, OAB/MG 114.196, integrantes de Mendonça & Santos — Advocacia Previdenciária, com sede na Av. João Pinheiro, 1400, Centro, Uberlândia - MG.

PODERES: Poderes gerais para o foro em geral, com a cláusula ad judicia, para representar o outorgante nos autos do processo nº {{numero_processo}}, podendo transigir, desistir, renunciar, acordar e receber valores, nos termos do art. 105 do Código de Processo Civil.

{{cidade}}, {{data}}.

_______________________________
{{nome_cliente}}` },
{ id: 'm_pi_prev', titulo: 'Petição inicial previdenciária (esqueleto)', categoria: 'Previdenciário', texto:
`EXCELENTÍSSIMO(A) SENHOR(A) JUIZ(A) FEDERAL DA VARA FEDERAL DE UBERLÂNDIA/MG

{{nome_cliente}}, CPF {{cpf_cliente}}, por suas advogadas signatárias, Dra. Elis Santos (OAB/MG 118.026) e Dra. Elaine Mendonça (OAB/MG 114.196), integrantes de Mendonça & Santos — Advocacia Previdenciária, com escritório na Av. João Pinheiro, 1400, Centro, Uberlândia - MG, vem propor AÇÃO PREVIDENCIÁRIA DE CONCESSÃO/REVISÃO DE BENEFÍCIO em face do INSTITUTO NACIONAL DO SEGURO SOCIAL — INSS, pelos fatos e fundamentos a seguir.

I — DOS FATOS
[Descrever o histórico contributivo e o requerimento administrativo.]

II — DO DIREITO
[Fundamentar com a Lei nº 8.213/91 e jurisprudência pacificada.]

III — DOS PEDIDOS
[Listar os pedidos.]

Valor da causa: [valor].
Processo administrativo/judicial de referência: {{numero_processo}}.

{{cidade}}, {{data}}.

Dra. Elis Santos — OAB/MG 118.026
Dra. Elaine Mendonça — OAB/MG 114.196` },
{ id: 'm_pi_civel', titulo: 'Petição inicial cível (esqueleto)', categoria: 'Cível', texto:
`EXCELENTÍSSIMO(A) SENHOR(A) DOUTOR(A) JUIZ(A) DE DIREITO DA COMARCA DE UBERLÂNDIA/MG

{{nome_cliente}}, CPF {{cpf_cliente}}, residente em {{endereco_cliente}}, por suas advogadas, Dra. Elis Santos (OAB/MG 118.026) e Dra. Elaine Mendonça (OAB/MG 114.196), vem propor AÇÃO ORDINÁRIA em face de [PARTE CONTRÁRIA], pelos fundamentos seguintes.

I — DOS FATOS
[Narrar os fatos.]

II — DO DIREITO
[Fundamentar com a legislação civil e processual aplicável.]

III — DOS PEDIDOS
[Listar os pedidos.]

Processo de referência: {{numero_processo}}.

{{cidade}}, {{data}}.

Dra. Elis Santos — OAB/MG 118.026
Dra. Elaine Mendonça — OAB/MG 114.196` },
{ id: 'm_req_inss', titulo: 'Requerimento administrativo INSS', categoria: 'Administrativo', texto:
`REQUERIMENTO ADMINISTRATIVO PREVIDENCIÁRIO

Ao Instituto Nacional do Seguro Social — INSS
Agência da Previdência Social de Uberlândia - MG

{{nome_cliente}}, CPF {{cpf_cliente}}, por sua procuradora constituída Dra. Elis Santos (OAB/MG 118.026), vem requerer a concessão do benefício previdenciário, nos termos da Lei nº 8.213/91, instruído com a documentação em anexo.

Termos em que pede deferimento.

{{cidade}}, {{data}}.

_______________________________
{{nome_cliente}}` },
{ id: 'm_contest', titulo: 'Contestação (esqueleto)', categoria: 'Cível', texto:
`EXCELENTÍSSIMO(A) SENHOR(A) JUIZ(A) DE DIREITO DA COMARCA DE UBERLÂNDIA/MG

Processo nº {{numero_processo}}

{{nome_cliente}}, já qualificado nos autos, por suas procuradoras Dra. Elis Santos (OAB/MG 118.026) e Dra. Elaine Mendonça (OAB/MG 114.196), vem apresentar CONTESTAÇÃO aos termos da inicial.

I — PRELIMINARES
[Se houver.]

II — DO MÉRITO
[Impugnar os fatos e fundamentos da inicial.]

III — DOS PEDIDOS
Requer a improcedência total dos pedidos da exordial.

{{cidade}}, {{data}}.

Dra. Elis Santos — OAB/MG 118.026
Dra. Elaine Mendonça — OAB/MG 114.196` },
{ id: 'm_recurso', titulo: 'Recurso administrativo INSS', categoria: 'Administrativo', texto:
`RECURSO ORDINÁRIO ADMINISTRATIVO

À Junta de Recursos da Previdência Social — CRPS

Recorrente: {{nome_cliente}}, CPF {{cpf_cliente}}.
Processo administrativo nº: {{numero_processo}}.

Por intermédio de suas procuradoras Dra. Elis Santos (OAB/MG 118.026) e Dra. Elaine Mendonça (OAB/MG 114.196), vem interpor RECURSO ORDINÁRIO contra a decisão de indeferimento proferida pelo INSS, nos termos da Lei nº 8.213/91 e do Decreto nº 3.048/99.

{{cidade}}, {{data}}.

_______________________________
{{nome_cliente}}` }
];

const SAMPLE = {
clientes: [
{ id: 'cl_1', nome: 'Antônio Carlos Ferreira (exemplo)', cpf: '123.456.789-00', rg: '12.345.678-9', telefone: '(19) 90000-1001', email: 'antonio.exemplo@mail.com', endereco: 'Rua das Acácias, 120, Centro', cidade: 'Campinas/SP', area: 'Previdenciário', tipo: 'Aposentadoria por tempo de contribuição', processo: '5001234-10.2024.4.03.6105', situacao: 'Ativo', obs: 'Cliente fictício para demonstração.', criado: addDays(-40) },
{ id: 'cl_2', nome: 'Beatriz Lima Mendes (exemplo)', cpf: '987.654.321-00', rg: '98.765.432-1', telefone: '(19) 90000-1002', email: 'beatriz.exemplo@mail.com', endereco: 'Av. Brasil, 455, Jardim Europa', cidade: 'Valinhos/SP', area: 'Cível', tipo: 'Indenização por danos morais', processo: '1002345-22.2025.8.26.0114', situacao: 'Aguardando', obs: 'Aguardando contestação.', criado: addDays(-12) },
{ id: 'cl_3', nome: 'Construtora Exemplo Ltda. (fictícia)', cpf: '00.111.222/0001-33', rg: '—', telefone: '(19) 3000-1003', email: 'contato@exemplo.com', endereco: 'Rua Fictícia, 900, Distrito Industrial', cidade: 'Campinas/SP', area: 'Cível', tipo: 'Cobrança de honorários', processo: '', situacao: 'Ativo', obs: '', criado: addDays(-3) }
],
casos: [
{ id: 'cs_1', clienteId: 'cl_1', area: 'Previdenciário', tipo: 'Aposentadoria por tempo de contribuição', processo: '5001234-10.2024.4.03.6105', tribunal: 'TRF3', comarca: 'Campinas', vara: '2ª Vara Federal', valor: 85000, distribuicao: addDays(-120), situacao: 'Ativo', notas: 'Aguardando perícia contábil.', criado: addDays(-40) },
{ id: 'cs_2', clienteId: 'cl_2', area: 'Cível', tipo: 'Indenização por danos morais', processo: '1002345-22.2025.8.26.0114', tribunal: 'TJSP', comarca: 'Valinhos', vara: '1ª Vara Cível', valor: 25000, distribuicao: addDays(-30), situacao: 'Aguardando', notas: 'Prazo para contestação em curso.', criado: addDays(-12) },
{ id: 'cs_3', clienteId: 'cl_3', area: 'Cível', tipo: 'Cobrança de honorários', processo: '', tribunal: '', comarca: 'Campinas', vara: '', valor: 42000, distribuicao: '', situacao: 'Ativo', notas: 'Caso em fase de consultoria.', criado: addDays(-3) }
],
prazos: [
{ id: 'p_1', tipo: 'Prazo', descricao: 'Manifestação sobre laudo pericial', data: addDays(1), hora: '09:00', clienteId: 'cl_1', responsavel: 'Dra. Helena Duarte', status: 'Pendente', prioridade: 'Alta' },
{ id: 'p_2', tipo: 'Audiência', descricao: 'Audiência de conciliação (exemplo)', data: addDays(5), hora: '14:30', clienteId: 'cl_2', responsavel: 'Dr. Rafael Nogueira', status: 'Pendente', prioridade: 'Alta' },
{ id: 'p_3', tipo: 'Perícia médica', descricao: 'Perícia médica INSS (exemplo)', data: addDays(-2), hora: '08:00', clienteId: 'cl_1', responsavel: 'Dra. Helena Duarte', status: 'Pendente', prioridade: 'Média' },
{ id: 'p_4', tipo: 'Reunião', descricao: 'Reunião de alinhamento de estratégia', data: addDays(12), hora: '10:00', clienteId: 'cl_3', responsavel: 'Dr. Rafael Nogueira', status: 'Pendente', prioridade: 'Baixa' }
],
financeiro: [
{ id: 'f_1', clienteId: 'cl_1', descricao: 'Honorário inicial — revisão de benefício', tipo: 'Honorário inicial', valor: 2500, forma: 'Pix', vencimento: addDays(-15), status: 'Pago', pagamento: addDays(-14) },
{ id: 'f_2', clienteId: 'cl_2', descricao: 'Parcela 1/3 — ação cível', tipo: 'Honorário inicial', valor: 1800, forma: 'Boleto', vencimento: addDays(-4), status: 'Atrasado', pagamento: '' },
{ id: 'f_3', clienteId: 'cl_3', descricao: 'Consultoria mensal', tipo: 'Consultoria', valor: 1200, forma: 'Transferência', vencimento: addDays(6), status: 'Pendente', pagamento: '' },
{ id: 'f_4', clienteId: 'cl_1', descricao: 'Êxito estimado — sentença favorável', tipo: 'Êxito', valor: 9500, forma: 'Transferência', vencimento: addDays(30), status: 'Pendente', pagamento: '' }
]
};

const CONFIG_PADRAO = {
sigla: 'EMS',
escritorio: 'Mendonça & Santos — Advocacia Previdenciária',
subtitulo: 'Advocacia Previdenciária',
razao: 'Mendonça & Santos Sociedade de Advogadas',
areaAtuacao: 'Previdenciário e Cível',
endereco: 'Av. João Pinheiro, 1400, Centro, Uberlândia - MG',
cidade: 'Uberlândia - MG',
telefone: '(34) 99977-2960',
email: 'elissantos@emsadvogados.com.br',
site: 'emsadvogados.com.br',
instagram: 'emsadvprevidenciario',
cidadePadrao: 'Uberlândia - MG',
rodape: 'Av. João Pinheiro, 1400, Centro, Uberlândia - MG · Tel.: (34) 99977-2960 · emsadvogados.com.br · OAB/MG 118.026 — OAB/MG 114.196',
advogadas: [
{ nome: 'Dra. Elis Santos', oab: 'OAB/MG 118.026', telefone: '(34) 99977-2960', email: 'elissantos@emsadvogados.com.br' },
{ nome: 'Dra. Elaine Mendonça', oab: 'OAB/MG 114.196', telefone: '(34) 98834-0673', email: 'elainemendonca@emsadvogados.com.br' }
]
};

function loadSample() {
S.clientes.set(structuredClone(SAMPLE.clientes));
S.casos.set(structuredClone(SAMPLE.casos));
S.prazos.set(structuredClone(SAMPLE.prazos));
S.financeiro.set(structuredClone(SAMPLE.financeiro));
}

/* ============================================================
   4. SESSÃO E LOGIN
   ============================================================ */
/* ============================================================
   5. NAVEGAÇÃO E MENU
   ============================================================ */
function showView(name) {
$$('[data-view]').forEach(v => v.classList.toggle('hidden', v.dataset.view !== name));
$$('.nav-item').forEach(b => b.classList.toggle('active', b.dataset.page === name));
$('#sidebar').classList.remove('open');
renderAll();
}
function bindNav() {
$$('.nav-item').forEach(b => b.addEventListener('click', () => showView(b.dataset.page)));
$('#menu-toggle').addEventListener('click', () => $('#sidebar').classList.toggle('open'));
}
function monogramSVG(uid) {
return `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="EMS"><defs><linearGradient id="gold-${uid}" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#8C6A20"/><stop offset="50%" stop-color="#D4AF37"/><stop offset="100%" stop-color="#F4E08B"/></linearGradient></defs><path d="M96 34 A46 46 0 1 0 96 86" fill="none" stroke="url(#gold-${uid})" stroke-width="2.2" stroke-linecap="round"/><text x="60" y="72" text-anchor="middle" font-family="Georgia, serif" font-size="34" font-weight="700" fill="url(#gold-${uid})" letter-spacing="2">EMS</text></svg>`;
}
let fileLogoState = 'loading';
let fileLogoSrc = '';
const LOGO_FILE = 'logo.webp';
function logoSource() {
const uploaded = S.configuracoes.get().logoPng;
if (validLogo(uploaded)) return { kind: 'uploaded', src: uploaded };
if (fileLogoState === 'ok') return { kind: 'file', src: fileLogoSrc };
return { kind: 'monogram', src: '' };
}
function logoLabel() {
const k = logoSource().kind;
return k === 'uploaded' ? 'Logo enviada' : k === 'file' ? 'Logomarca oficial do escritório' : 'Monograma vetorial padrão';
}
function logoMarkup(uid, cls) {
const src = logoSource();
if (src.kind === 'monogram') return monogramSVG(uid);
return `<img class="logo-file${cls ? ' ' + cls : ''}" src="${src.src.replace(/"/g, '')}" alt="Logo do escritório">`;
}
function docLogoMarkup() {
const src = logoSource();
if (src.kind === 'monogram') return `<div class="doc-monogram">${esc(S.configuracoes.get().sigla || 'EMS')}</div>`;
return `<span class="doc-logo-box"><img class="logo-file" src="${src.src.replace(/"/g, '')}" alt="Logo do escritório"></span>`;
}
function renderLogos() {
const login = $('#login-logo');
if (login) login.innerHTML = logoMarkup('login') + '<span class="brand-rule"></span>';
const side = $('#sidebar-logo');
if (side) side.innerHTML = logoMarkup('side');
const prev = $('#logo-preview');
if (prev) prev.innerHTML = logoMarkup('prev');
const status = $('#logo-status');
if (status) status.textContent = 'Fonte em uso: ' + logoLabel();
}
function loadFileLogo() {
const img = new Image();
img.onload = () => { fileLogoSrc = LOGO_FILE; fileLogoState = 'ok'; renderLogos(); fetch(LOGO_FILE).then(r=>{if(!r.ok)throw Error();return r.blob();}).then(blob=>{const rd=new FileReader();rd.onload=()=>{fileLogoSrc=rd.result;renderLogos();if(sessionActive()&&!$('#app-screen').classList.contains('hidden'))renderAll();};rd.readAsDataURL(blob);}).catch(()=>{}); };
img.onerror = () => { fileLogoState = 'error'; renderLogos(); };
img.src = LOGO_FILE;
}
function refreshOfficeName() {
renderLogos();
const c = S.configuracoes.get();
$('#office-name-top').textContent = c.escritorio || 'Mendonça & Santos — Advocacia Previdenciária';
const addrEl = $('#office-addr-top');
if (addrEl) addrEl.textContent = c.endereco || 'Av. João Pinheiro, 1400, Centro, Uberlândia - MG';
}

/* ============================================================
   6. HELPERS DE DADOS
   ============================================================ */
const clientName = id => (S.clientes.get().find(c => c.id === id) || {}).nome || '—';
const clientOf = id => S.clientes.get().find(c => c.id === id);
function clientOptions(selectEl, includeBlank = true) {
const list = S.clientes.get();
selectEl.replaceChildren(...(includeBlank ? [el('option', '', '— selecione —')] : []));
list.forEach(c => { const o = el('option', '', c.nome); o.value = c.id; selectEl.append(o); });
}
function statusBadge(text, kind) {
return window.skipUI.badge(text, kind);
}
function situacaoBadge(s) {
const kind = s === 'Ativo' ? 'secondary' : s === 'Aguardando' ? 'outline' : 'destructive';
return window.skipUI.badge(s, kind);
}
function deadlineState(d) {
const n = daysBetween(d.data);
if (d.status === 'Cumprido') return { cls: '', label: 'Cumprido', n };
if (d.status === 'Perdido') return { cls: 'row-late', label: 'Perdido', n };
if (n < 0) return { cls: 'row-late', label: `Atrasado há ${Math.abs(n)} d`, n };
if (n <= 2) return { cls: 'row-urgent', label: n === 0 ? 'Hoje' : `Faltam ${n} d`, n };
return { cls: '', label: `Faltam ${n} d`, n };
}
const finStatusNow = f => (f.status !== 'Pago' && f.vencimento < today()) ? 'Atrasado' : f.status;

/* ============================================================
   7. PAINEL
   ============================================================ */
function renderDashboard() {
const clientes = S.clientes.get(), prazos = S.prazos.get(), fin = S.financeiro.get(), casos = S.casos.get();
const ativos = clientes.filter(c => c.situacao === 'Ativo').length;
const prox7 = prazos.filter(p => p.status === 'Pendente' && daysBetween(p.data) >= 0 && daysBetween(p.data) <= 7).length;
const mes = today().slice(0, 7);
const audMes = prazos.filter(p => p.tipo === 'Audiência' && p.data.startsWith(mes)).length;
const emAberto = fin.filter(f => finStatusNow(f) !== 'Pago').reduce((s, f) => s + Number(f.valor), 0);
const recMes = fin.filter(f => f.status === 'Pago' && (f.pagamento || '').startsWith(mes)).reduce((s, f) => s + Number(f.valor), 0);
const kpis = [
{ label: 'Clientes ativos', value: ativos, cap: `de ${clientes.length} cadastrados` },
{ label: 'Prazos em 7 dias', value: prox7, cap: 'compromissos pendentes' },
{ label: 'Audiências no mês', value: audMes, cap: 'agendadas no mês atual' },
{ label: 'Honorários em aberto', value: BRL.format(emAberto), cap: 'pendentes e atrasados' },
{ label: 'Recebido no mês', value: BRL.format(recMes), cap: 'lançamentos pagos no mês' }
];
$('#dash-kpis').replaceChildren(...kpis.map(k => el('div', 'kpi-card',
el('div', 'label', k.label), el('div', 'value', String(k.value)), el('div', 'caption', k.cap))));

const upcoming = prazos.filter(p => p.status === 'Pendente').sort((a, b) => (a.data + a.hora).localeCompare(b.data + b.hora)).slice(0, 6);
$('#dash-upcoming').replaceChildren(...(upcoming.length ? upcoming.map(p => {
const st = deadlineState(p);
return el('div', 'list-item',
el('div', '', el('div', 'font-semibold text-sm', `${p.tipo}: ${p.descricao}`), el('div', 'meta', `${fmtDate(p.data)} às ${p.hora || '—'} · ${clientName(p.clienteId)}`)),
window.skipUI.badge(st.label, st.cls ? 'destructive' : 'outline'));
}) : [el('p', 'muted text-sm', 'Nenhum compromisso pendente. Cadastre um prazo para acompanhar aqui.')]));

const lastCases = casos.slice().sort((a, b) => (b.criado || '').localeCompare(a.criado || '')).slice(0, 5);
$('#dash-cases').replaceChildren(...(lastCases.length ? lastCases.map(c =>
el('div', 'list-item',
el('div', '', el('div', 'font-semibold text-sm', c.tipo || c.area), el('div', 'meta', `${clientName(c.clienteId)} · ${c.area}`)),
situacaoBadge(c.situacao))) : [el('p', 'muted text-sm', 'Nenhum caso cadastrado ainda.')]));
}

/* ============================================================
   8. CLIENTES E CASOS
   ============================================================ */
let clientTable = null;
function filteredClients() {
const q = $('#client-search').value.trim().toLowerCase();
const area = $('#client-area').value, sit = $('#client-status').value;
const casos = S.casos.get();
return S.clientes.get().filter(c => {
const procs = casos.filter(k => k.clienteId === c.id).map(k => k.processo).join(' ');
const matchQ = !q || [c.nome, c.cpf, c.processo, procs].join(' ').toLowerCase().includes(q);
const matchA = !area || c.area === area;
const matchS = !sit || c.situacao === sit;
return matchQ && matchA && matchS;
});
}
function renderClients() {
const rows = filteredClients().map(c => ({ ...c, casosCount: S.casos.get().filter(k => k.clienteId === c.id).length }));
const columns = [
{ key: 'nome', label: 'Cliente', sortable: true, render: (v, r) => el('div', '', el('div', 'font-semibold', v), el('div', 'text-xs muted', `${r.cpf} · ${r.cidade || ''}`)) },
{ key: 'area', label: 'Área', sortable: true, render: v => window.skipUI.badge(v, 'outline') },
{ key: 'tipo', label: 'Benefício / ação' },
{ key: 'processo', label: 'Processo', render: v => v || '—' },
{ key: 'casosCount', label: 'Casos', align: 'right' },
{ key: 'situacao', label: 'Situação', render: v => situacaoBadge(v) },
{ key: 'id', label: 'Ações', render: (v) => {
const box = el('div', 'actions');
const mk = (t, variant, fn) => { const b = el('button', 'btn', t); b.dataset.variant = variant; b.dataset.size = 'sm'; b.addEventListener('click', e => { e.stopPropagation(); fn(v); }); return b; };
box.append(mk('Ficha', 'outline', openFile), mk('Editar', 'ghost', editClient), mk('Excluir', 'destructive', deleteClient));
return box;
} }
];
if (!clientTable) {
clientTable = window.skipUI.table('#clients-table', { columns, rows, pageSize: 8, empty: 'Nenhum cliente encontrado com os filtros atuais.' });
} else clientTable.setRows(rows);
}
function openClientDialog(client) {
const isEdit = !!client;
$('#dlg-client-title').textContent = isEdit ? 'Editar cliente' : 'Novo cliente';
const map = { 'c-name': 'nome', 'c-doc': 'cpf', 'c-rg': 'rg', 'c-phone': 'telefone', 'c-email': 'email', 'c-address': 'endereco', 'c-city': 'cidade', 'c-status': 'situacao', 'c-area': 'area', 'c-type': 'tipo', 'c-proc': 'processo', 'c-notes': 'obs' };
Object.entries(map).forEach(([id, key]) => $('#' + id).value = client ? (client[key] || '') : (id === 'c-status' ? 'Ativo' : id === 'c-area' ? 'Previdenciário' : ''));
['k-court', 'k-comarca', 'k-vara', 'k-value', 'k-dist', 'x-notes'].forEach(id => { const e = $('#' + id); if (e) e.value = ''; });
$('#k-sit').value = 'Ativo';
$('#k-court').closest('.detail-section').hidden = isEdit;
$('#btn-save-client').dataset.editing = client ? client.id : '';
$('#dlg-client').showModal();
}
function validClient() {
const nome = $('#c-name').value.trim();
const cpf = docDigits($('#c-doc').value);
if (nome.length < 3) { toast('Informe o nome completo do cliente (mínimo 3 letras).', 'error', 'Campo obrigatório'); return null; }
if (!validDocument(cpf)) { toast('Informe um CPF ou CNPJ válido (dígitos verificadores).', 'error', 'Documento inválido'); return null; }
if ($('#c-email').value.trim()&&!emailOk($('#c-email').value.trim())) {toast('Informe um e-mail válido.','error');return null;}
if ($('#k-value').value && (!Number.isFinite(Number($('#k-value').value))||Number($('#k-value').value)<0)){toast('O valor da causa não pode ser negativo.','error');return null;}
const dup = S.clientes.get().find(c => docDigits(c.cpf) === cpf && c.id !== $('#btn-save-client').dataset.editing);
if (dup) { toast('Já existe um cliente com este CPF/CNPJ.', 'error', 'Duplicado'); return null; }
return {
nome, cpf,
rg: $('#c-rg').value.trim(), telefone: $('#c-phone').value.trim(), email: $('#c-email').value.trim(),
endereco: $('#c-address').value.trim(), cidade: $('#c-city').value.trim(), situacao: $('#c-status').value,
area: $('#c-area').value, tipo: $('#c-type').value.trim(), processo: $('#c-proc').value.trim(), obs: $('#c-notes').value.trim()
};
}
function saveClient() {
const data = validClient(); if (!data) return;
const editing = $('#btn-save-client').dataset.editing;
if (editing) {
S.clientes.set(S.clientes.get().map(c => c.id === editing ? { ...c, ...data } : c));
toast('Cliente atualizado com sucesso.');
} else {
const id = uid('cl');
S.clientes.set([...S.clientes.get(), { id, ...data, criado: today() }]);
const comarca = $('#k-comarca').value.trim();
if (comarca || $('#k-court').value.trim() || data.processo) {
S.casos.set([...S.casos.get(), {
id: uid('cs'), clienteId: id, area: data.area, tipo: data.tipo, processo: data.processo,
tribunal: $('#k-court').value.trim(), comarca, vara: $('#k-vara').value.trim(),
valor: Number($('#k-value').value) || 0, distribuicao: $('#k-dist').value, situacao: $('#k-sit').value,
notas: data.obs, criado: today()
}]);
}
toast('Cliente cadastrado com sucesso.', 'success', 'Salvo');
}
$('#dlg-client').close();
renderAll();
}
function editClient(id) { openClientDialog(S.clientes.get().find(c => c.id === id)); }
function deleteClient(id) {
const c = S.clientes.get().find(x => x.id === id); if(!c)return;
confirmDialog('Excluir cliente', `Excluir ${c.nome}? Casos, prazos, lançamentos, documentos e contratos vinculados serão movidos para a lixeira.`, () => {
S.clientes.set(S.clientes.get().filter(x => x.id !== id));
S.casos.set(S.casos.get().filter(x => x.clienteId !== id));
S.prazos.set(S.prazos.get().filter(x => x.clienteId !== id));
S.financeiro.set(S.financeiro.get().filter(x => x.clienteId !== id));
S.contratos.set(S.contratos.get().filter(x=>x.clienteId!==id));
S.documentos.set(S.documentos.get().filter(x=>x.clienteId!==id));
toast('Cliente excluído.', 'success');
renderAll();
});
}
function openCaseDialog(clientId, existing=null) {
['x-type', 'x-proc', 'x-court', 'x-comarca', 'x-vara', 'x-value', 'x-dist', 'x-notes'].forEach(id => $('#' + id).value = '');
$('#x-area').value = existing?.area || 'Previdenciário';
$('#x-status').value=existing?.situacao||'Ativo';
for(const [id,k] of Object.entries({'x-type':'tipo','x-proc':'processo','x-court':'tribunal','x-comarca':'comarca','x-vara':'vara','x-value':'valor','x-dist':'distribuicao','x-notes':'notas'}))if(existing)$('#'+id).value=existing[k]??'';
$('#dlg-case h2').textContent=existing?'Editar caso':'Novo caso';
$('#btn-save-case').dataset.editing=existing?.id||'';
$('#btn-save-case').dataset.client = clientId;
$('#dlg-case').showModal();
}
function saveCase() {
const clientId = $('#btn-save-case').dataset.client;
const tipo = $('#x-type').value.trim();
if(!clientOf(clientId)){toast('Cliente não encontrado.','error');return;}
if($('#x-value').value && (!Number.isFinite(Number($('#x-value').value))||Number($('#x-value').value)<0)){toast('Valor da causa inválido.','error');return;}
if (!tipo) { toast('Informe o tipo de benefício ou ação.', 'error', 'Campo obrigatório'); return; }
const caso = {
id: $('#btn-save-case').dataset.editing||uid('cs'), clienteId: clientId, area: $('#x-area').value, tipo, processo: $('#x-proc').value.trim(),
tribunal: $('#x-court').value.trim(), comarca: $('#x-comarca').value.trim(), vara: $('#x-vara').value.trim(),
valor: Number($('#x-value').value) || 0, distribuicao: $('#x-dist').value, situacao: $('#x-status').value,
notas: $('#x-notes').value.trim(), criado: today()
};
const editing=$('#btn-save-case').dataset.editing;
S.casos.set(editing?S.casos.get().map(k=>k.id===editing?{...k,...caso,criado:k.criado}:k):[...S.casos.get(),caso]);
$('#dlg-case').close();
toast('Caso vinculado ao cliente.', 'success');
renderAll();
openFile(clientId);
}
function openFile(clientId) {
const c = clientOf(clientId); if (!c) return;
$('#file-title').textContent = c.nome;
$('#file-sub').textContent = `${c.cpf} · ${c.area} · ${c.situacao}`;
$('#file-add-case').dataset.client = clientId;
$('#file-copy').dataset.client = clientId;
const casos = S.casos.get().filter(k => k.clienteId === clientId);
const prazos = S.prazos.get().filter(p => p.clienteId === clientId);
const fin = S.financeiro.get().filter(f => f.clienteId === clientId);
const contratos = S.contratos.get().filter(k => k.clienteId === clientId);
const dados = el('div', 'form-grid',
el('div', '', el('div', 'text-xs muted', 'Telefone'), el('div', '', c.telefone || '—')),
el('div', '', el('div', 'text-xs muted', 'E-mail'), el('div', '', c.email || '—')),
el('div', '', el('div', 'text-xs muted', 'RG'), el('div', '', c.rg || '—')),
el('div', '', el('div', 'text-xs muted', 'Cidade/UF'), el('div', '', c.cidade || '—')),
el('div', 'full', el('div', 'text-xs muted', 'Endereço'), el('div', '', c.endereco || '—')),
el('div', 'full', el('div', 'text-xs muted', 'Observações'), el('div', '', c.obs || '—')));
const section = (title, nodes) => el('div', 'detail-section', el('h4', '', title), ...(nodes.length ? nodes : [el('p', 'muted text-sm', 'Nenhum registro.')]));
$('#file-body').replaceChildren(
dados,
section(`Casos (${casos.length})`, casos.map(k => el('div', 'list-item', el('div', '', el('div', 'font-semibold text-sm', k.tipo), el('div', 'meta', `${k.processo || 'sem processo'} · ${k.tribunal || ''} ${k.comarca || ''} · ${k.vara || ''}`)), (()=>{const b=el('button','btn','Editar');b.dataset.variant='outline';b.dataset.size='sm';b.addEventListener('click',()=>{$('#dlg-client-file').close();openCaseDialog(clientId,k);});return el('div','actions',situacaoBadge(k.situacao),b);})()))),
section(`Prazos e audiências (${prazos.length})`, prazos.map(p => el('div', 'list-item', el('span', '', `${p.tipo}: ${p.descricao}`), el('span', 'meta', `${fmtDate(p.data)} ${p.hora || ''}`)))),
section(`Lançamentos (${fin.length})`, fin.map(f => el('div', 'list-item', el('span', '', `${f.descricao} — ${BRL.format(f.valor)}`), statusBadge(finStatusNow(f), finStatusNow(f) === 'Pago' ? 'secondary' : finStatusNow(f) === 'Atrasado' ? 'destructive' : 'outline')))),
section(`Contratos gerados (${contratos.length})`, contratos.map(k => el('div', 'list-item', el('span', '', k.titulo), el('span', 'meta', `${fmtDate(k.data)} · ${k.tipo}`))))
);
renderAttachments(clientId);
if(!$('#dlg-client-file').open)$('#dlg-client-file').showModal();
}
function bindClients() {
['client-search', 'client-area', 'client-status'].forEach(id => $('#' + id).addEventListener('input', renderClients));
$('#client-area').addEventListener('change', renderClients);
$('#client-status').addEventListener('change', renderClients);
$('#btn-new-client').addEventListener('click', () => openClientDialog(null));
$('#btn-save-client').addEventListener('click', saveClient);
$('#btn-save-case').addEventListener('click', saveCase);
$('#file-add-case').addEventListener('click', e => { $('#dlg-client-file').close(); openCaseDialog(e.currentTarget.dataset.client); });
$('#file-copy').addEventListener('click', e => {
const c = clientOf(e.currentTarget.dataset.client); if (!c) return;
const txt = `Cliente: ${c.nome}\nCPF/CNPJ: ${c.cpf}\nÁrea: ${c.area}\nSituação: ${c.situacao}\nProcessos: ${S.casos.get().filter(k => k.clienteId === c.id).map(k => k.processo || 'sem processo').join(', ') || '—'}`;
navigator.clipboard?.writeText(txt).then(() => toast('Resumo do cliente copiado.'), () => toast('Não foi possível copiar.', 'error'));
});
$('#file-print').addEventListener('click', () => { const wrap=el('div','a4-sheet',el('div','a4-title','Ficha do cliente — '+$('#file-title').textContent),el('div','a4-body',$('#file-sub').textContent),$('#file-body').cloneNode(true)); wrap.querySelectorAll('button,input').forEach(e=>e.remove()); $('#print-root').replaceChildren(wrap);setTimeout(()=>window.print(),150); });
$('#btn-export-clients').addEventListener('click', () => {
const rows = S.clientes.get();
const head = ['Nome', 'CPF/CNPJ', 'Telefone', 'E-mail', 'Área', 'Situação'];
const csv = [head.join(';'), ...rows.map(c => [c.nome, c.cpf, c.telefone, c.email, c.area, c.situacao].map(v => `"${String(v || '').replace(/^[=+@\-\t\r]/, m=>"'"+m).replace(/"/g, '""')}"`).join(';'))].join('\n');
confirmDialog('Exportar CSV sem criptografia','O arquivo conterá dados pessoais em texto claro. Guarde-o em local seguro.',()=>{downloadBlob(new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8'}),'ems-clientes.csv');toast('CSV exportado.');});
});
}

/* ============================================================
   9. PRAZOS E AUDIÊNCIAS
   ============================================================ */
let dlTable = null;
function renderDeadlines() {
const type = $('#dl-type').value, status = $('#dl-status').value, period = $('#dl-period').value;
const mes = today().slice(0, 7);
let rows = S.prazos.get().filter(p => {
if (type && p.tipo !== type) return false;
if (status && p.status !== status) return false;
const n = daysBetween(p.data);
if (period === 'today' && n !== 0) return false;
if (period === '7' && (n < 0 || n > 7)) return false;
if (period === 'month' && !p.data.startsWith(mes)) return false;
return true;
}).map(p => ({ ...p, cliente: clientName(p.clienteId), state: deadlineState(p) }));
rows.sort((a, b) => (a.data + a.hora).localeCompare(b.data + b.hora));
const columns = [
{ key: 'data', label: 'Data', sortable: true, render: (v, r) => el('div', '', el('div', 'font-semibold', fmtDate(v)), el('div', 'text-xs muted', r.hora || '—')) },
{ key: 'tipo', label: 'Tipo', render: v => window.skipUI.badge(v, 'outline') },
{ key: 'descricao', label: 'Descrição' },
{ key: 'cliente', label: 'Cliente' },
{ key: 'responsavel', label: 'Responsável' },
{ key: 'state', label: 'Contagem', render: s => el('span', 'countdown', s.label) },
{ key: 'prioridade', label: 'Prioridade', render: v => window.skipUI.badge(v, v === 'Alta' ? 'destructive' : v === 'Média' ? 'outline' : 'secondary') },
{ key: 'status', label: 'Status', render: v => window.skipUI.badge(v, v === 'Cumprido' ? 'secondary' : v === 'Perdido' ? 'destructive' : 'outline') },
{ key: 'id', label: 'Ações', render: id => {
const box = el('div', 'actions');
const mk = (t, v, fn) => { const b = el('button', 'btn', t); b.dataset.variant = v; b.dataset.size = 'sm'; b.addEventListener('click', () => fn(id)); return b; };
box.append(mk('Cumprido', 'secondary', id => setDeadlineStatus(id, 'Cumprido')), mk('Editar', 'ghost', editDeadline), mk('Excluir', 'destructive', deleteDeadline));
return box;
} }
];
const cleaned = rows.map(r => ({ ...r }));
if (!dlTable) dlTable = window.skipUI.table('#deadlines-table', { columns, rows: cleaned, pageSize: 10, empty: 'Nenhum compromisso neste filtro.' });
else dlTable.setRows(cleaned);
$$('#deadlines-table tbody tr').forEach((tr, i) => { const r = cleaned[i]; if (r && r.state.cls) tr.classList.add(r.state.cls); });
}
function openDeadlineDialog(d) {
$('#dlg-dl-title').textContent = d ? 'Editar compromisso' : 'Novo compromisso';
$('#d-type').value = d?.tipo || 'Prazo';
$('#d-status').value = d?.status || 'Pendente';
$('#d-desc').value = d?.descricao || '';
$('#d-date').value = d?.data || '';
$('#d-time').value = d?.hora || '';
clientOptions($('#d-client'));
$('#d-client').value = d?.clienteId || '';
$('#d-resp').value = d?.responsavel || '';
$('#d-prio').value = d?.prioridade || 'Média';
$('#btn-save-deadline').dataset.editing = d?.id || '';
$('#dlg-deadline').showModal();
}
function saveDeadline() {
const desc = $('#d-desc').value.trim(), date = $('#d-date').value;
if (!desc) { toast('Descreva o compromisso.', 'error', 'Campo obrigatório'); return; }
if (!validDate(date)) { toast('Informe a data do compromisso.', 'error', 'Campo obrigatório'); return; }
const data = { tipo: $('#d-type').value, status: $('#d-status').value, descricao: desc, data: date, hora: $('#d-time').value, clienteId: $('#d-client').value, responsavel: $('#d-resp').value.trim(), prioridade: $('#d-prio').value };
const editing = $('#btn-save-deadline').dataset.editing;
if (editing) S.prazos.set(S.prazos.get().map(p => p.id === editing ? { ...p, ...data } : p));
else S.prazos.set([...S.prazos.get(), { id: uid('p'), ...data }]);
$('#dlg-deadline').close();
toast('Compromisso salvo.');
renderAll();
}
function setDeadlineStatus(id, status) {
S.prazos.set(S.prazos.get().map(p => p.id === id ? { ...p, status } : p));
toast(`Compromisso marcado como ${status.toLowerCase()}.`);
renderAll();
}
function editDeadline(id) { openDeadlineDialog(S.prazos.get().find(p => p.id === id)); }
function deleteDeadline(id) {
confirmDialog('Excluir compromisso', 'Este compromisso será removido da agenda.', () => {
S.prazos.set(S.prazos.get().filter(p => p.id !== id));
toast('Compromisso excluído.');
renderAll();
});
}
function bindDeadlines() {
['dl-type', 'dl-status', 'dl-period'].forEach(id => $('#' + id).addEventListener('change', renderDeadlines));
$('#btn-new-deadline').addEventListener('click', () => openDeadlineDialog(null));
$('#btn-save-deadline').addEventListener('click', saveDeadline);
}

/* ============================================================
   10. FINANCEIRO
   ============================================================ */
let finTable = null;
function renderFinance() {
const all = S.financeiro.get().map(f => ({ ...f, statusAtual: finStatusNow(f) }));
const sum = s => all.filter(f => f.statusAtual === s).reduce((a, f) => a + Number(f.valor), 0);
const recebido = sum('Pago'), aReceber = sum('Pendente'), atrasado = sum('Atrasado');
$('#fin-kpis').replaceChildren(
...[['Recebido', recebido, 'lançamentos pagos'], ['A receber', aReceber, 'vencimentos futuros'], ['Atrasado', atrasado, 'pagamentos vencidos']].map(([l, v, c]) =>
el('div', 'kpi-card', el('div', 'label', l), el('div', 'value', BRL.format(v)), el('div', 'caption', c))));
const q = $('#fin-search').value.trim().toLowerCase(), st = $('#fin-status').value, per = $('#fin-period').value;
const mes = today().slice(0, 7);
const rows = all.filter(f => {
if (q && !clientName(f.clienteId).toLowerCase().includes(q)) return false;
if (st && f.statusAtual !== st) return false;
if (per === 'month' && !f.vencimento.startsWith(mes)) return false;
if (per === '7') { const n = daysBetween(f.vencimento); if (n < -3650 || n > 7) return false; }
return true;
}).map(f => ({ ...f, cliente: clientName(f.clienteId) }));
const columns = [
{ key: 'cliente', label: 'Cliente', sortable: true, render: (v, r) => el('div', '', el('div', 'font-semibold', v), el('div', 'text-xs muted', r.descricao)) },
{ key: 'tipo', label: 'Tipo', render: v => window.skipUI.badge(v, 'outline') },
{ key: 'valor', label: 'Valor', align: 'right', sortable: true, format: 'brl' },
{ key: 'forma', label: 'Forma' },
{ key: 'vencimento', label: 'Vencimento', render: v => fmtDate(v) },
{ key: 'statusAtual', label: 'Status', render: v => window.skipUI.badge(v, v === 'Pago' ? 'secondary' : v === 'Atrasado' ? 'destructive' : 'outline') },
{ key: 'id', label: 'Ações', render: id => {
const f = S.financeiro.get().find(x => x.id === id);
const box = el('div', 'actions');
const mk = (t, v, fn) => { const b = el('button', 'btn', t); b.dataset.variant = v; b.dataset.size = 'sm'; b.addEventListener('click', () => fn(id)); return b; };
if (f.status === 'Pago') box.append(mk('Gerar recibo', 'outline', openReceipt));
else box.append(mk('Marcar pago', 'secondary', markPaid));
box.append(mk('Editar', 'ghost', editFin), mk('Excluir', 'destructive', deleteFin));
return box;
} }
];
if (!finTable) finTable = window.skipUI.table('#fin-table', { columns, rows, pageSize: 10, empty: 'Nenhum lançamento neste filtro.' });
else finTable.setRows(rows);
}
function openFinDialog(f) {
$('#dlg-fin-title').textContent = f ? 'Editar lançamento' : 'Novo lançamento';
clientOptions($('#f-client'), false);
$('#f-client').value = f?.clienteId || S.clientes.get()[0]?.id || '';
$('#f-desc').value = f?.descricao || '';
$('#f-type').value = f?.tipo || 'Honorário inicial';
$('#f-value').value = f?.valor ?? '';
$('#f-pay').value = f?.forma || 'Pix';
$('#f-due').value = f?.vencimento || today();
$('#f-status').value = f?.status || 'Pendente';
$('#f-paid').value = f?.pagamento || '';
$('#btn-save-fin').dataset.editing = f?.id || '';
$('#dlg-fin').showModal();
}
function saveFin() {
const valor = Number($('#f-value').value), desc = $('#f-desc').value.trim();
if (!$('#f-client').value) { toast('Selecione o cliente do lançamento.', 'error', 'Campo obrigatório'); return; }
if (!desc) { toast('Descreva o lançamento.', 'error', 'Campo obrigatório'); return; }
if (!Number.isFinite(valor)||!(valor > 0)) { toast('Informe um valor maior que zero.', 'error', 'Valor inválido'); return; }
if(!validDate($('#f-due').value)){toast('Informe uma data de vencimento válida.','error');return;}
const status = $('#f-status').value;
const pag = $('#f-paid').value;
if (status === 'Pago' && (!validDate(pag)||pag>today())) { toast('Informe a data do pagamento para lançamentos pagos.', 'error', 'Data obrigatória'); return; }
const data = { clienteId: $('#f-client').value, descricao: desc, tipo: $('#f-type').value, valor, forma: $('#f-pay').value, vencimento: $('#f-due').value, status, pagamento: status === 'Pago' ? pag : '' };
const editing = $('#btn-save-fin').dataset.editing;
if (editing) S.financeiro.set(S.financeiro.get().map(f => f.id === editing ? { ...f, ...data } : f));
else S.financeiro.set([...S.financeiro.get(), { id: uid('f'), ...data }]);
$('#dlg-fin').close();
toast('Lançamento salvo.');
renderAll();
}
function markPaid(id) {
S.financeiro.set(S.financeiro.get().map(f => f.id === id ? { ...f, status: 'Pago', pagamento: today() } : f));
toast('Pagamento registrado. O recibo já pode ser gerado.', 'success', 'Pago');
renderAll();
}
function editFin(id) { openFinDialog(S.financeiro.get().find(f => f.id === id)); }
function deleteFin(id) {
confirmDialog('Excluir lançamento', 'Este lançamento financeiro será removido.', () => {
S.financeiro.set(S.financeiro.get().filter(f => f.id !== id));
toast('Lançamento excluído.');
renderAll();
});
}
function openReceipt(id) {
const f = S.financeiro.get().find(x => x.id === id);
const c = clientOf(f.clienteId) || {};
const cfg = S.configuracoes.get();
const advs = (cfg.advogadas && cfg.advogadas.length) ? cfg.advogadas : CONFIG_PADRAO.advogadas;
const advSigns = advs.map(a => `<div style="text-align:center;min-width:200px;">________________________________________<br><strong>${esc(a.nome)}</strong><br><span style="font-size:11px;color:#4b5563;">${esc(a.oab)}</span></div>`).join('');
const oabsStr = advs.map(a => a.oab).filter(Boolean).join(' — ');
const siteStr = [cfg.site, cfg.instagram ? `@${cfg.instagram}` : ''].filter(Boolean).join(' · ');

const body = $('#receipt-body');
body.replaceChildren(el('div', 'receipt', (() => {
const wrap = document.createElement('div');
wrap.innerHTML = `
<div style="border-bottom:2px solid #1e3a5f;padding-bottom:12px;">
<div style="display:flex;align-items:center;justify-content:flex-start;gap:14px;text-align:left;">
${docLogoMarkup()}
<div>
<div style="font-size:16px;font-weight:700;color:#1e3a5f;">${esc(cfg.escritorio || 'Mendonça & Santos — Advocacia Previdenciária')}</div>
<div style="font-size:11.5px;font-weight:600;color:#7a5d1c;letter-spacing:0.04em;">${esc(cfg.subtitulo || 'Advocacia Previdenciária')}</div>
<div style="font-size:10.5px;color:#374151;margin-top:2px;">${esc(cfg.endereco)}</div>
<div style="font-size:10px;color:#4b5563;">Tel.: ${esc(cfg.telefone)} · E-mail: ${esc(cfg.email)}${siteStr ? ` · ${esc(siteStr)}` : ''}</div>
</div>
</div>
</div>
<h3 style="text-align:center;margin:18px 0 10px;text-transform:uppercase;letter-spacing:0.04em;">Recibo de Pagamento</h3>
<p style="text-align:justify;line-height:1.7;">Recebemos de <strong>${esc(c.nome || 'Cliente')}</strong>, inscrito(a) no CPF/CNPJ nº <strong>${esc(c.cpf || '—')}</strong>, a importância discriminada abaixo:</p>
<div class="amount-box" style="border:2px solid #1e3a5f;padding:12px;text-align:center;font-size:22px;font-weight:700;margin:14px 0;background:rgba(200,162,74,0.08);">${BRL.format(f.valor)}</div>
<p style="text-align:justify;line-height:1.7;">(${esc(valorPorExtenso(f.valor))}), referente a <strong>${esc(f.descricao)}</strong> (${esc(f.tipo)}), recebida via ${esc(f.forma)} em ${fmtDate(f.pagamento || f.vencimento)}.</p>
<p style="margin-top:16px;">${esc(cfg.cidadePadrao || 'Uberlândia - MG')}, ${fmtDate(f.pagamento || today())}.</p>
<div style="margin-top:38px;display:flex;justify-content:space-around;gap:20px;flex-wrap:wrap;">
${advSigns}
</div>
<div style="margin-top:30px;font-size:10px;color:#6b7280;text-align:center;border-top:1px solid #e5e7eb;padding-top:8px;">
${esc(cfg.endereco)} · Tel.: ${esc(cfg.telefone)} · ${esc(cfg.site)} · ${esc(oabsStr)}
</div>`;
return wrap;
})()));
$('#dlg-receipt').showModal();
}
function bindFinance() {
['fin-search', 'fin-status', 'fin-period'].forEach(id => $('#' + id).addEventListener('input', renderFinance));
$('#fin-status').addEventListener('change', renderFinance);
$('#fin-period').addEventListener('change', renderFinance);
$('#btn-new-fin').addEventListener('click', () => openFinDialog(null));
$('#btn-save-fin').addEventListener('click', saveFin);
$('#btn-print-receipt').addEventListener('click', () => {
const root = $('#print-root');
root.replaceChildren(...$('#receipt-body').cloneNode(true).childNodes);
toast('Abrindo visualização de impressão do recibo...');
setTimeout(() => window.print(), 150);
});
}

/* ============================================================
   11. MODELOS
   ============================================================ */
let modelTable = null;
function renderModels() {
const rows = S.modelos.get().map(m => ({ ...m }));
const columns = [
{ key: 'titulo', label: 'Modelo', sortable: true, render: (v, r) => el('div', '', el('div', 'font-semibold', v), el('div', 'text-xs muted', (r.texto || '').slice(0, 90) + '…')) },
{ key: 'categoria', label: 'Categoria', render: v => window.skipUI.badge(v, 'outline') },
{ key: 'id', label: 'Ações', render: id => {
const box = el('div', 'actions');
const mk = (t, v, fn) => { const b = el('button', 'btn', t); b.dataset.variant = v; b.dataset.size = 'sm'; b.addEventListener('click', () => fn(id)); return b; };
box.append(mk('Editar', 'outline', editModel), mk('Duplicar', 'ghost', dupModel), mk('Excluir', 'destructive', delModel));
return box;
} }
];
if (!modelTable) modelTable = window.skipUI.table('#models-table', { columns, rows, pageSize: 10 });
else modelTable.setRows(rows);
}
function openModelDialog(m) {
$('#dlg-model-title').textContent = m ? 'Editar modelo' : 'Novo modelo';
$('#m-title').value = m?.titulo || '';
$('#m-cat').value = m?.categoria || 'Previdenciário';
$('#m-text').value = m?.texto || '';
$('#btn-save-model').dataset.editing = m?.id || '';
$('#dlg-model').showModal();
}
function editModel(id) { openModelDialog(S.modelos.get().find(m => m.id === id)); }
function dupModel(id) {
const m = S.modelos.get().find(x => x.id === id);
S.modelos.set([...S.modelos.get(), { ...m, id: uid('m'), titulo: m.titulo + ' (cópia)' }]);
toast('Modelo duplicado.');
renderModels();
}
function delModel(id) {
confirmDialog('Excluir modelo', 'O modelo será removido da biblioteca.', () => {
S.modelos.set(S.modelos.get().filter(m => m.id !== id));
toast('Modelo excluído.');
renderModels();
});
}
function bindModels() {
$('#btn-new-model').addEventListener('click', () => openModelDialog(null));
$('#btn-save-model').addEventListener('click', () => {
const titulo = $('#m-title').value.trim(), texto = $('#m-text').value.trim();
if (!titulo) { toast('Informe o título do modelo.', 'error', 'Campo obrigatório'); return; }
if (!texto) { toast('O texto do modelo não pode estar vazio.', 'error', 'Campo obrigatório'); return; }
const data = { titulo, categoria: $('#m-cat').value, texto };
const editing = $('#btn-save-model').dataset.editing;
if (editing) S.modelos.set(S.modelos.get().map(m => m.id === editing ? { ...m, ...data } : m));
else S.modelos.set([...S.modelos.get(), { id: uid('m'), ...data }]);
$('#dlg-model').close();
toast('Modelo salvo.');
renderModels();
});
}

/* ============================================================
   12. GERADOR DE CONTRATOS
   ============================================================ */
const TIPOS = {
hon_prev: 'Contrato de honorários previdenciários',
hon_civel: 'Contrato de honorários cível',
proc_prev: 'Procuração previdenciária',
proc_civel: 'Procuração cível',
consultoria: 'Contrato de consultoria jurídica',
rescisao: 'Termo de rescisão de contrato'
};
function formData() {
const cfg = S.configuracoes.get();
const g = id => $('#' + id).value.trim();
const cliId = $('#g-client').value;
const cli = clientOf(cliId);
return {
tipo: $('#g-type').value,
nome: g('g-name') || (cli?.nome || ''),
cpf: g('g-cpf') || (cli?.cpf || ''),
endereco: g('g-address') || (cli?.endereco || ''),
clienteId: cliId,
processo: g('g-proc') || (cli?.processo || ''),
beneficio: g('g-benefit') || (cli?.tipo || ''),
valorCausa: Number($('#g-value').value) || 0,
honorarios: Number($('#g-fee').value) || 0,
exito: Number($('#g-success').value) || 0,
pagamento: g('g-payment') || 'Pix em parcela única',
vigencia: g('g-term') || '12 meses',
foro: g('g-forum') || ('Comarca de ' + (cfg.cidadePadrao || 'Uberlândia - MG')),
data: $('#g-date').value || today(),
cidade: cfg.cidadePadrao || 'Uberlândia - MG',
clausulas: {
exito: $('#c-exito').checked, despesas: $('#c-despesas').checked, rescisao: $('#c-rescisao').checked, confid: $('#c-confid').checked
}
};
}
function escritorioQualif() {
const c = S.configuracoes.get();
const advs = (c.advogadas && c.advogadas.length) ? c.advogadas : CONFIG_PADRAO.advogadas;
const repStr = advs.map(a => `${a.nome}, inscrita na ${a.oab}`).join(' e ');
return `${c.escritorio || 'Mendonça & Santos — Advocacia Previdenciária'}, com sede na ${c.endereco || 'Av. João Pinheiro, 1400, Centro, Uberlândia - MG'}, representada por suas advogadas ${repStr}`;
}
function clauseText(f, ordem) {
const c = f.clausulas;
const out = [];
let n = ordem;
const add = (t) => out.push(`CLÁUSULA ${n++}ª — ${t}`);
const ex = f.exito ? `${f.exito}% (${f.exito} por cento)` : 'o percentual a ser ajustado';
if (c.exito) add(`DO ÊXITO: Os honorários de êxito serão de ${ex} sobre os valores atrasados e/ou proveito econômico efetivamente obtido pelo CONTRATANTE, devidos apenas após o recebimento dos valores, conforme ajustado entre as partes.`);
if (c.despesas) add('DAS DESPESAS PROCESSUAIS: Custas, taxas, perícias, diligências e demais despesas processuais correrão por conta do CONTRATANTE, mediante prévia comunicação e comprovação.');
if (c.rescisao) add('DA RESCISÃO: O presente contrato poderá ser rescindido por qualquer das partes, mediante notificação escrita com antecedência mínima de 30 (trinta) dias, ficando o CONTRATANTE obrigado ao pagamento proporcional dos serviços já prestados.');
if (c.confid) add('DA CONFIDENCIALIDADE: As partes obrigam-se a manter sigilo sobre todas as informações trocadas em razão deste contrato, sob as penas da lei e do Código de Ética e Disciplina da OAB.');
return out;
}
function generateText(f) {
const cfg = S.configuracoes.get();
const parte = `CONTRATANTE: ${f.nome || '[Nome do contratante]'}, inscrito(a) no CPF/CNPJ nº ${f.cpf || '[CPF]'}, residente e domiciliado(a) em ${f.endereco || '[endereço]'}`;
const contratado = `CONTRATADO: ${escritorioQualif()}, doravante denominado CONTRATADO.`;
const valoresHon = `Honorários fixos de ${BRL.format(f.honorarios)} (${valorPorExtenso(f.honorarios)}), pagos conforme ${f.pagamento}.`;
const dataTxt = fmtDate(f.data);
const advs = (cfg.advogadas && cfg.advogadas.length) ? cfg.advogadas : CONFIG_PADRAO.advogadas;
const adv1 = advs[0] || { nome: 'Dra. Elis Santos', oab: 'OAB/MG 118.026' };
const adv2 = advs[1];
const assinaturas = (label) => `

${cfg.cidadePadrao || f.cidade || 'Uberlândia - MG'}, ${dataTxt}.

_________________________________        _________________________________
${f.nome || 'CONTRATANTE'}                          ${adv1.nome}
CONTRATANTE                                        ${adv1.oab} — CONTRATADA

${adv2 ? `                                         _________________________________
                                         ${adv2.nome}
                                         ${adv2.oab} — CONTRATADA\n` : ''}
_________________________________        _________________________________
Testemunha 1 — Nome: __________________   Testemunha 2 — Nome: __________________
CPF: ___________________________          CPF: ___________________________`;
const clauses = clauseText(f, 0);
const head = (titulo) => `${titulo}\n\nPREÂMBULO\n${parte}\n${contratado}\n\nAs partes acima qualificadas celebram o presente instrumento, que se regerá pelas cláusulas seguintes e pela legislação aplicável.`;

const prev = f.tipo === 'hon_prev';
const civ = f.tipo === 'hon_civel';

if (prev) {
return `${head('CONTRATO DE HONORÁRIOS ADVOCATÍCIOS PREVIDENCIÁRIOS')}

CLÁUSULA 1ª — DO OBJETO: O CONTRATADO prestará serviços advocatícios previdenciários ao CONTRATANTE, consistentes na análise, requerimento administrativo e judicial de ${f.beneficio || '[benefício]'}, junto ao Instituto Nacional do Seguro Social — INSS, nos termos da Lei nº 8.213/91 e demais normas aplicáveis${f.processo ? `, referente ao processo nº ${f.processo}` : ''}.

CLÁUSULA 2ª — DOS HONORÁRIOS: ${valoresHon} Valor da causa estimado: ${BRL.format(f.valorCausa)}.

CLÁUSULA 3ª — DA FORMA DE PAGAMENTO: Os honorários serão pagos na forma: ${f.pagamento}.

CLÁUSULA 4ª — DAS OBRIGAÇÕES DO CONTRATADO: Atuar com zelo e diligência, comunicar andamentos relevantes, observar a Lei nº 8.906/94 (Estatuto da Advocacia) e o Código de Ética e Disciplina da OAB.

CLÁUSULA 5ª — DAS OBRIGAÇÕES DO CONTRATANTE: Fornecer documentos e informações verdadeiras, comparecer às perícias e audiências designadas e efetuar os pagamentos ajustados.

${clauses.join('\n\n')}

CLÁUSULA ${6 + clauses.length}ª — DA VIGÊNCIA: Este contrato vigorará pelo prazo de ${f.vigencia}, podendo ser prorrogado mediante termo aditivo escrito.

CLÁUSULA ${7 + clauses.length}ª — DO FORO: Fica eleito o foro da ${f.foro.replace(/^Comarca de /, 'Comarca de ')}, com renúncia a qualquer outro, por mais privilegiado que seja.

Observância: O presente contrato observa integralmente a Lei nº 8.213/91, a Lei nº 8.906/94 (Estatuto da Advocacia) e o Código de Ética e Disciplina da OAB, especialmente quanto à cobrança de honorários, que se limitará aos valores pactuados por escrito.${assinaturas()}`;
}

if (civ) {
return `${head('CONTRATO DE HONORÁRIOS ADVOCATÍCIOS CÍVEIS')}

CLÁUSULA 1ª — DO OBJETO: O CONTRATADO patrocinará os interesses do CONTRATANTE em ação cível ${f.beneficio ? 'de ' + f.beneficio : ''}${f.processo ? `, processo nº ${f.processo}` : ''}, em todas as instâncias.

CLÁUSULA 2ª — DOS HONORÁRIOS: ${valoresHon} Valor da causa: ${BRL.format(f.valorCausa)}.

CLÁUSULA 3ª — DA FORMA DE PAGAMENTO: ${f.pagamento}.

CLÁUSULA 4ª — DAS OBRIGAÇÕES DO CONTRATADO: Patrocinar a causa com zelo, observando a Lei nº 8.906/94 e o Código de Ética e Disciplina da OAB.

CLÁUSULA 5ª — DAS OBRIGAÇÕES DO CONTRATANTE: Prestar informações verdadeiras, fornecer documentos e efetuar os pagamentos ajustados.

${clauses.join('\n\n')}

CLÁUSULA ${6 + clauses.length}ª — DA VIGÊNCIA: ${f.vigencia}.

CLÁUSULA ${7 + clauses.length}ª — DO FORO: ${f.foro}, com renúncia a qualquer outro.${assinaturas()}`;
}

if (f.tipo === 'proc_prev') {
return `PROCURAÇÃO AD JUDICIA ET EXTRA — PREVIDENCIÁRIA

OUTORGANTE: ${f.nome || '[Nome]'}, CPF ${f.cpf || '[CPF]'}, residente em ${f.endereco || '[endereço]'}.

OUTORGADO: ${escritorioQualif()}.

PODERES: Representar o outorgante perante o INSS e o Poder Judiciário, requerendo, acompanhando, recorrendo e praticando todos os atos necessários a ${f.beneficio || 'seu benefício previdenciário'}${f.processo ? `, processo nº ${f.processo}` : ''}, nos termos da Lei nº 8.213/91.${assinaturas()}`;
}
if (f.tipo === 'proc_civel') {
return `PROCURAÇÃO AD JUDICIA — CÍVEL

OUTORGANTE: ${f.nome || '[Nome]'}, CPF ${f.cpf || '[CPF]'}, residente em ${f.endereco || '[endereço]'}.

OUTORGADO: ${escritorioQualif()}.

PODERES: Poderes gerais para o foro em geral, com a cláusula ad judicia, para representar o outorgante ${f.processo ? `no processo nº ${f.processo}` : 'em juízo'}, podendo transigir, desistir e receber valores, nos termos do Código de Processo Civil.${assinaturas()}`;
}
if (f.tipo === 'consultoria') {
return `${head('CONTRATO DE CONSULTORIA JURÍDICA')}

CLÁUSULA 1ª — DO OBJETO: Prestação de consultoria jurídica ${f.beneficio ? 'sobre ' + f.beneficio : 'geral'}, mediante pareceres, orientações e análise de documentos.

CLÁUSULA 2ª — DOS HONORÁRIOS: ${valoresHon}

CLÁUSULA 3ª — DA FORMA DE PAGAMENTO: ${f.pagamento}.

CLÁUSULA 4ª — DAS OBRIGAÇÕES DO CONTRATADO: Prestar a consultoria com diligência e sigilo, observando a Lei nº 8.906/94 e o Código de Ética da OAB.

CLÁUSULA 5ª — DAS OBRIGAÇÕES DO CONTRATANTE: Fornecer informações e documentos necessários e efetuar os pagamentos.

${clauses.join('\n\n')}

CLÁUSULA ${6 + clauses.length}ª — DA VIGÊNCIA: ${f.vigencia}.

CLÁUSULA ${7 + clauses.length}ª — DO FORO: ${f.foro}.${assinaturas()}`;
}
// rescisão
return `TERMO DE RESCISÃO DE CONTRATO DE HONORÁRIOS

Pelo presente instrumento, ${parte.replace('CONTRATANTE: ', '')}, e de outro lado ${escritorioQualif()}, resolvem, de comum acordo, rescindir o contrato de prestação de serviços advocatícios firmado anteriormente${f.processo ? ` relativo ao processo nº ${f.processo}` : ''}.

CLÁUSULA 1ª — DA RESCISÃO: As partes dão por encerrado o vínculo contratual a partir da data de assinatura deste termo.

CLÁUSULA 2ª — DOS HONORÁRIOS PROPORCIONAIS: O CONTRATANTE pagará os serviços já prestados no valor de ${BRL.format(f.honorarios)} (${valorPorExtenso(f.honorarios)}), conforme ${f.pagamento}.

CLÁUSULA 3ª — DA DEVOLUÇÃO DE DOCUMENTOS: O CONTRATADO devolverá ao CONTRATANTE, no prazo de 5 dias úteis, os documentos originais em seu poder.

CLÁUSULA 4ª — DO SIGILO: As partes manterão sigilo sobre as informações do caso, conforme o Código de Ética da OAB.

CLÁUSULA 5ª — DO FORO: ${f.foro}.${assinaturas()}`;
}

function renderPreview() {
const f = formData();
const cfg = S.configuracoes.get();
const total = f.honorarios + (f.exito ? f.valorCausa * f.exito / 100 : 0);
$('#hero-total').textContent = BRL.format(total);
$('#hero-caption').textContent = `Honorário fixo ${BRL.format(f.honorarios)} + êxito estimado de ${f.exito}% sobre a causa (${BRL.format(f.valorCausa)}).`;
const sheet = $('#a4-preview');

const advs = (cfg.advogadas && cfg.advogadas.length) ? cfg.advogadas : CONFIG_PADRAO.advogadas;
const oabsStr = advs.map(a => a.oab).filter(Boolean).join(' — ');
const siteStr = [cfg.site, cfg.instagram ? `@${cfg.instagram}` : ''].filter(Boolean).join(' · ');
const rodapeTxt = cfg.rodape || `${cfg.endereco} · Tel.: ${cfg.telefone} · ${cfg.site} · ${oabsStr}`;

const headEl = el('div', 'a4-head');
headEl.innerHTML = `
<div class="a4-head-flex">
${docLogoMarkup()}
<div>
<div class="off">${esc(cfg.escritorio || 'Mendonça & Santos — Advocacia Previdenciária')}</div>
<div class="off-sub">${esc(cfg.subtitulo || 'Advocacia Previdenciária')}</div>
<div class="meta">${esc(cfg.endereco || '')}</div>
<div class="meta">Tel.: ${esc(cfg.telefone || '')} · E-mail: ${esc(cfg.email || '')}${siteStr ? ` · ${esc(siteStr)}` : ''}</div>
</div>
</div>`;

sheet.replaceChildren(
headEl,
el('div', 'a4-title', TIPOS[f.tipo]),
el('div', 'a4-body', generateText(f)),
el('div', 'a4-foot', rodapeTxt)
);
}

let currentDocTitle = '';
function documentHTML() {
const cfg = S.configuracoes.get();
return `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8"><title>${esc(currentDocTitle)}</title>
<style>
body{font-family:Georgia,serif;font-size:12.5px;line-height:1.6;max-width:640px;margin:30px auto;padding:24px;color:#111}
.a4-body{text-align:justify;white-space:pre-wrap}
.a4-head{border-bottom:2px solid #1e3a5f;padding-bottom:12px;margin-bottom:14px}
.a4-head-flex{display:flex;align-items:center;gap:14px;text-align:left}
.doc-monogram{display:inline-flex;align-items:center;justify-content:center;width:48px;height:48px;background:#1e3a5f;color:#c8a24a;border:1.5px solid #c8a24a;border-radius:8px;font-family:Georgia,serif;font-weight:700;font-size:19px;letter-spacing:1px;flex-shrink:0}
.a4-head .off{font-size:15px;font-weight:700;color:#1e3a5f;line-height:1.25}
.a4-head .off-sub{font-size:11px;font-weight:600;color:#7a5d1c;letter-spacing:0.04em;margin-top:1px}
.a4-head .meta{font-size:10px;color:#374151;font-family:Arial,sans-serif;line-height:1.4}
.a4-title{text-align:center;font-weight:700;margin:14px 0;text-transform:uppercase;letter-spacing:0.03em}
.a4-foot{margin-top:30px;font-size:10px;color:#555;border-top:1px solid #ccc;padding-top:6px;text-align:center;font-family:Arial,sans-serif}
@page{size:A4;margin:18mm}
@media print{body{max-width:none;margin:0;padding:0}.doc-monogram{-webkit-print-color-adjust:exact;print-color-adjust:exact}}
</style></head><body>${$('#a4-preview').innerHTML}</body></html>`;
}
function saveContract() {
const f = formData();
if (!f.nome || f.nome.length < 3) { toast('Informe o nome do contratante (mínimo 3 letras).', 'error', 'Campo obrigatório'); return; }
if (!validDocument(f.cpf)) { toast('Informe CPF/CNPJ válido do contratante.', 'error'); return; }
if([f.honorarios,f.valorCausa,f.exito].some(n=>!Number.isFinite(n)||n<0)||f.exito>100){toast('Valores ou percentual de êxito inválidos.','error');return;}
if(!validDate(f.data)){toast('Data de assinatura inválida.','error');return;}
if (!$('#g-date').value) { toast('Informe a data de assinatura.', 'error', 'Campo obrigatório'); return; }
if (f.tipo.startsWith('hon') && !f.honorarios && !f.exito) { toast('Informe os honorários fixos ou o percentual de êxito.', 'error', 'Honorários'); return; }
if (f.tipo === 'hon_prev' && !f.exito) { toast('Contratos previdenciários exigem o percentual de êxito sobre atrasados.', 'error', 'Êxito obrigatório'); return; }
const entrada = {
id: uid('ct'), clienteId: f.clienteId, nomeCliente: f.nome, tipo: f.tipo,
titulo: TIPOS[f.tipo], data: f.data, criadoEm: today(), html: $('#a4-preview').innerHTML,
texto: generateText(f), dados: structuredClone(f)
};
S.contratos.set([entrada, ...S.contratos.get()]);
toast(`${TIPOS[f.tipo]} salvo no histórico.`, 'success', 'Contrato salvo');
renderAll();
}
function printContract() {
const root = $('#print-root');
root.replaceChildren(...$('#a4-preview').cloneNode(true).childNodes);
const wrap = el('div', 'a4-sheet');
wrap.replaceChildren(...root.childNodes);
root.replaceChildren(wrap);
setTimeout(() => window.print(), 120);
}
function bindGenerator() {
const inputs = ['g-type', 'g-name', 'g-cpf', 'g-address', 'g-proc', 'g-benefit', 'g-value', 'g-fee', 'g-success', 'g-payment', 'g-term', 'g-forum', 'g-date', 'c-exito', 'c-despesas', 'c-rescisao', 'c-confid'];
inputs.forEach(id => $('#' + id).addEventListener('input', renderPreview));
inputs.forEach(id => $('#' + id).addEventListener('change', renderPreview));
$('#g-client').addEventListener('change', () => {
const c = clientOf($('#g-client').value);
if (c) {
$('#g-name').value = c.nome;
$('#g-cpf').value = c.cpf;
$('#g-address').value = c.endereco || '';
$('#g-proc').value = c.processo || '';
$('#g-benefit').value = c.tipo || '';
toast(`Dados de ${c.nome} preenchidos a partir do cadastro.`);
}
renderPreview();
});
$('#btn-save-contract').addEventListener('click', saveContract);
$('#btn-print-contract').addEventListener('click', () => {
const f = formData();
if (!f.nome) { toast('Preencha o nome do contratante antes de imprimir.', 'error', 'Campo obrigatório'); return; }
printContract();
toast('Abrindo impressão em A4.');
});
$('#btn-download-html').addEventListener('click', () => {
const f = formData();
if (!f.nome) { toast('Preencha o nome do contratante antes de baixar.', 'error', 'Campo obrigatório'); return; }
currentDocTitle = TIPOS[f.tipo];
const content=documentHTML(),name=TIPOS[f.tipo].replace(/\s+/g,'_').toLowerCase()+'.html';
confirmDialog('Baixar documento sem criptografia','O arquivo HTML conterá dados pessoais em texto claro. Guarde-o em local seguro.',()=>{downloadBlob(new Blob([content],{type:'text/html;charset=utf-8'}),name);toast('Documento baixado.');});
});
$('#btn-copy-text').addEventListener('click', () => {
const txt = generateText(formData());
navigator.clipboard?.writeText(txt).then(() => toast('Texto do documento copiado.'), () => toast('Não foi possível copiar.', 'error'));
});
$('#btn-gen-history').addEventListener('click', openHistory);
['hist-search', 'hist-type', 'hist-client'].forEach(id => $('#' + id).addEventListener('input', renderHistory));
$('#hist-type').addEventListener('change', renderHistory);
$('#hist-client').addEventListener('change', renderHistory);
}
function populateGenerator() {
const currentClient=$('#g-client').value; clientOptions($('#g-client')); if(clientOf(currentClient))$('#g-client').value=currentClient;
const tipoSel = $('#hist-type');
tipoSel.replaceChildren(el('option', '', 'Todos os tipos'), ...Object.entries(TIPOS).map(([k, v]) => { const o = el('option', '', v); o.value = k; return o; }));
const cliSel = $('#hist-client');
cliSel.replaceChildren(el('option', '', 'Todos os clientes'), ...S.clientes.get().map(c => { const o = el('option', '', c.nome); o.value = c.id; return o; }));
if (!$('#g-date').value) $('#g-date').value = today();
}
let histTable = null;
function openHistory() {
populateGenerator();
renderHistory();
$('#dlg-history').showModal();
}
function renderHistory() {
const q = $('#hist-search').value.trim().toLowerCase(), t = $('#hist-type').value, c = $('#hist-client').value;
const rows = S.contratos.get().filter(k => (!q || (k.nomeCliente + ' ' + k.titulo).toLowerCase().includes(q)) && (!t || k.tipo === t) && (!c || k.clienteId === c)).map(k => ({ ...k, cliente: clientName(k.clienteId) !== '—' ? clientName(k.clienteId) : k.nomeCliente }));
const columns = [
{ key: 'cliente', label: 'Cliente', sortable: true },
{ key: 'titulo', label: 'Documento', render: v => el('span', 'font-semibold text-sm', v) },
{ key: 'data', label: 'Data', render: v => fmtDate(v) },
{ key: 'criadoEm', label: 'Salvo em', render: v => fmtDate(v) },
{ key: 'id', label: 'Ações', render: id => {
const box = el('div', 'actions');
const mk = (t, v, fn) => { const b = el('button', 'btn', t); b.dataset.variant = v; b.dataset.size = 'sm'; b.addEventListener('click', () => fn(id)); return b; };
box.append(mk('Reabrir', 'outline', reopenContract), mk('Reimprimir', 'ghost', reprintContract), mk('Excluir', 'destructive', deleteContract));
return box;
} }
];
if (!histTable) histTable = window.skipUI.table('#history-table', { columns, rows, pageSize: 6, empty: 'Nenhum contrato salvo ainda. Use "Salvar contrato" no gerador.' });
else histTable.setRows(rows);
}
function reopenContract(id) {
 const k=S.contratos.get().find(x=>x.id===id);if(!k)return;
 if($('#dlg-history').open)$('#dlg-history').close();
 if(!k.dados||typeof k.dados!=='object'){
   $('#historical-title').textContent=k.titulo;
   $('#historical-content').replaceChildren(el('div','a4-body',k.texto||''));
   $('#dlg-historical').showModal();return;
 }
 showView('gerador');
 const f=k.dados;
 const fields={'g-type':'tipo','g-client':'clienteId','g-name':'nome','g-cpf':'cpf','g-address':'endereco','g-proc':'processo','g-benefit':'beneficio','g-value':'valorCausa','g-fee':'honorarios','g-success':'exito','g-payment':'pagamento','g-term':'vigencia','g-forum':'foro','g-date':'data'};
 for(const [id,key] of Object.entries(fields))$('#'+id).value=f[key]??'';
 for(const [id,key] of Object.entries({'c-exito':'exito','c-despesas':'despesas','c-rescisao':'rescisao','c-confid':'confid'}))$('#'+id).checked=!!f.clausulas?.[key];
 renderPreview();toast('Contrato reaberto com os dados salvos.');
}
// Histórico importado não pode injetar HTML ativo, URLs externas ou eventos.
function sanitizedContract(html,text){
 const t=document.createElement('template');t.innerHTML=typeof html==='string'?html:'';
 const ok=new Set(['DIV','SPAN','P','BR','STRONG','B','EM','I','H1','H2','H3','IMG']);
 for(const e of [...t.content.querySelectorAll('*')]){
   if(!ok.has(e.tagName)){e.remove();continue;}
   for(const a of [...e.attributes]){
     if(a.name==='class'&&/^[ A-Za-z0-9_-]*$/.test(a.value))continue;
     if(e.tagName==='IMG'&&a.name==='src'&&(validLogo(a.value)||a.value===LOGO_FILE))continue;
     if(e.tagName==='IMG'&&a.name==='alt')continue;
     e.removeAttribute(a.name);
   }
   if(e.tagName==='IMG'&&!e.getAttribute('src'))e.remove();
 }
 return t.content.childNodes.length?t.content:el('div','a4-body',text||'');
}
function reprintContract(id) {
 const k=S.contratos.get().find(x=>x.id===id);if(!k)return;
 $('#print-root').replaceChildren(el('div','a4-sheet',sanitizedContract(k.html,k.texto)));
 setTimeout(()=>window.print(),120);toast('Abrindo reimpressão.');
}
function deleteContract(id) {
confirmDialog('Excluir contrato', 'O contrato será removido do histórico do cliente.', () => {
S.contratos.set(S.contratos.get().filter(k => k.id !== id));
toast('Contrato excluído.');
renderHistory();
renderAll();
});
}

/* ============================================================
   13. CONFIGURAÇÕES
   ============================================================ */
const CONFIG_FIELDS_OFFICE = [
['escritorio', 'Nome / Razão social', 'Ex.: Mendonça & Santos — Advocacia Previdenciária', 'Nome principal exibido no cabeçalho dos documentos.'],
['sigla', 'Sigla / Logo textual', 'EMS', 'Exibida em dourado no bloco/monograma.'],
['subtitulo', 'Subtítulo', 'Advocacia Previdenciária', 'Subtítulo que acompanha o nome nos documentos.'],
['areaAtuacao', 'Área de atuação', 'Previdenciário e Cível', 'Áreas de atuação do escritório.'],
['endereco', 'Endereço completo', 'Av. João Pinheiro, 1400, Centro, Uberlândia - MG', 'Endereço físico exibido no cabeçalho e rodapé.'],
['cidade', 'Cidade/UF', 'Uberlândia - MG', 'Cidade e Estado sede.'],
['telefone', 'Telefone principal', '(34) 99977-2960', 'Telefone institucional com DDD.'],
['email', 'E-mail institucional', 'elissantos@emsadvogados.com.br', 'E-mail geral de contato.'],
['site', 'Site', 'emsadvogados.com.br', 'Endereço web do escritório.'],
['instagram', 'Instagram', 'emsadvprevidenciario', 'Perfil oficial (sem @).']
];
const CONFIG_FIELDS_DOC = [
['cidadePadrao', 'Cidade padrão de assinatura', 'Uberlândia - MG', 'Usada no fechamento de contratos, procurações e recibos.'],
['rodape', 'Texto do rodapé dos documentos', 'Av. João Pinheiro, 1400, Centro, Uberlândia - MG · Tel.: (34) 99977-2960 · emsadvogados.com.br · OAB/MG 118.026 — OAB/MG 114.196', 'Aparece no rodapé de todas as folhas A4 e recibos.']
];

function createLawyerCard(lawyer = {}, index = 0, total = 1) {
const wrap = el('div', 'lawyer-card lawyer-item');
wrap.dataset.index = index;

const topRow = el('div', 'row between mb-2');
const title = el('div', 'font-semibold text-sm', `Advogado(a) ${index + 1}`);
topRow.append(title);

if (total > 1) {
const btnRem = el('button', 'btn', 'Remover');
btnRem.type = 'button';
btnRem.dataset.variant = 'ghost';
btnRem.dataset.size = 'sm';
btnRem.style.color = 'var(--danger)';
btnRem.addEventListener('click', () => {
wrap.remove();
toast('Advogado(a) removido(a) da lista.');
});
topRow.append(btnRem);
}

const grid = el('div', 'form-grid');
const fNome = el('div', 'field', el('label', '', 'Nome completo *'), Object.assign(el('input', 'input lawyer-nome'), { value: lawyer.nome || '', placeholder: 'Ex.: Dra. Elis Santos' }));
const fOab = el('div', 'field', el('label', '', 'OAB/UF *'), Object.assign(el('input', 'input lawyer-oab'), { value: lawyer.oab || '', placeholder: 'Ex.: OAB/MG 118.026' }));
const fTel = el('div', 'field', el('label', '', 'Telefone direto'), Object.assign(el('input', 'input lawyer-tel'), { value: lawyer.telefone || '', placeholder: '(34) 99977-2960' }));
const fEmail = el('div', 'field', el('label', '', 'E-mail profissional'), Object.assign(el('input', 'input lawyer-email'), { value: lawyer.email || '', placeholder: 'nome@emsadvogados.com.br' }));
grid.append(fNome, fOab, fTel, fEmail);

wrap.append(topRow, grid);
return wrap;
}

function renderConfig() {
const cfg = S.configuracoes.get();
$('#config-office').replaceChildren(...CONFIG_FIELDS_OFFICE.map(([k, label, ph, help]) => {
const i = el('input', 'input'); i.id = 'cfg-' + k; i.value = cfg[k] || ''; i.placeholder = ph;
return el('div', 'field', el('label', '', label), i, el('small', '', help));
}));

const lawyers = (cfg.advogadas && cfg.advogadas.length) ? cfg.advogadas : CONFIG_PADRAO.advogadas;
const list = $('#config-lawyers-list');
list.replaceChildren(...lawyers.map((l, idx) => createLawyerCard(l, idx, lawyers.length)));

$('#config-doc').replaceChildren(...CONFIG_FIELDS_DOC.map(([k, label, ph, help]) => {
const i = el('input', 'input'); i.id = 'cfg-' + k; i.value = cfg[k] || ''; i.placeholder = ph;
return el('div', 'field full', el('label', '', label), i, el('small', '', help));
}));
}

function bindConfig() {
$('#logo-upload').addEventListener('change', e => {
const file = e.target.files[0]; if (!file) return;
if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>2*1024*1024){toast('Use PNG, JPG ou WebP de até 2 MB.','error');e.target.value='';return;}
const reader = new FileReader();
reader.onload = () => {
if(!validLogo(reader.result)){toast('Imagem inválida.','error');return;}
const cfg = { ...S.configuracoes.get(), logoPng: reader.result };
S.configuracoes.set(cfg);
renderLogos();
toast('Logo enviada e aplicada.');
renderPreview();
};
reader.readAsDataURL(file);
});
$('#btn-add-lawyer').addEventListener('click', () => {
const list = $('#config-lawyers-list');
const count = list.children.length;
list.append(createLawyerCard({ nome: '', oab: '', telefone: '', email: '' }, count, count + 1));
toast('Novo campo de advogado(a) adicionado.');
});

$('#btn-save-config').addEventListener('click', () => {
const cfg = { ...S.configuracoes.get() };
[...CONFIG_FIELDS_OFFICE, ...CONFIG_FIELDS_DOC].forEach(([k]) => {
const input = $('#cfg-' + k);
if (input) cfg[k] = input.value.trim();
});

const lawyerItems = $$('.lawyer-item');
const advogadas = lawyerItems.map(item => ({
nome: item.querySelector('.lawyer-nome')?.value.trim() || '',
oab: item.querySelector('.lawyer-oab')?.value.trim() || '',
telefone: item.querySelector('.lawyer-tel')?.value.trim() || '',
email: item.querySelector('.lawyer-email')?.value.trim() || ''
})).filter(a => a.nome || a.oab);

cfg.advogadas = advogadas.length ? advogadas : structuredClone(CONFIG_PADRAO.advogadas);

S.configuracoes.set(cfg);
refreshOfficeName();
toast('Configurações salvas. Cabeçalhos, rodapés e recibos foram atualizados com sucesso.', 'success', 'Salvo');
renderPreview();
});
$('#btn-sample').addEventListener('click', () => {
 if(['clientes','casos','prazos','financeiro','contratos','documentos'].some(k=>S[k].get().length)){toast('Amostras só podem ser carregadas em uma base vazia.','error');return;}
 confirmDialog('Carregar dados de exemplo','Incluir registros fictícios na base vazia?',()=>{loadSample();toast('Dados fictícios carregados.');renderAll();});
});
$('#btn-clear-all').addEventListener('click', () => {
 confirmDialog('Mover registros para a lixeira','Clientes, casos, prazos, lançamentos, documentos e contratos serão movidos para a lixeira recuperável.', () => {
   ['clientes','casos','prazos','financeiro','contratos','documentos'].forEach(k=>S[k].set([]));
   toast('Registros movidos para a lixeira.');renderAll();
 });
});
}

/* ============================================================
   14. QUICK ACTIONS, RENDER GERAL E INICIALIZAÇÃO
   ============================================================ */
function bindQuick() {
$$('[data-quick]').forEach(b => b.addEventListener('click', () => {
const k = b.dataset.quick;
if (k === 'cliente') { showView('clientes'); openClientDialog(null); }
if (k === 'contrato') { showView('gerador'); }
if (k === 'lancamento') { showView('financeiro'); openFinDialog(null); }
}));
}
function renderAll() {
if ($('#app-screen').classList.contains('hidden')) return;
const active = $$('[data-view]').find(v => !v.classList.contains('hidden'))?.dataset.view || 'dashboard';
if (active === 'dashboard') renderDashboard();
if (active === 'clientes') renderClients();
if (active === 'prazos') renderDeadlines();
if (active === 'financeiro') renderFinance();
if (active === 'modelos') renderModels();
if (active === 'gerador') { populateGenerator(); renderPreview(); }
if (active === 'config') {renderConfig();renderVaultPanels();}
updateDeadlineAlert();
renderDashboard();
}


document.addEventListener('DOMContentLoaded', async () => {
  bindAuth();bindNav();loadFileLogo();renderLogos();bindClients();bindDeadlines();bindFinance();bindModels();bindGenerator();bindConfig();bindQuick();bindVaultTools();bindExtras();
  showLogin();await refreshSignupHint();
});
window.addEventListener('unhandledrejection',e=>{console.error(e.reason);if(sessionActive())toast(e.reason?.message||'Erro inesperado.','error');});
