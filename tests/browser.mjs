// Executar com Playwright instalado: npm install --no-save playwright
// npx playwright install chromium; node tests/browser.mjs
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {setTimeout as delay} from 'node:timers/promises';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
const root=path.resolve(path.dirname(new URL(import.meta.url).pathname),'..');
const dir=await mkdtemp(path.join(tmpdir(),'ems-qa-'));
const server=spawn('python3',['-m','http.server','8765','--bind','127.0.0.1'],{cwd:root,stdio:'ignore'});
let browser;
try{
  for(let i=0;i<60;i++){try{if((await fetch('http://127.0.0.1:8765/')).ok)break;}catch{}await delay(100);}
  browser=await chromium.launch({headless:true});
  const context=await browser.newContext({viewport:{width:1366,height:900},acceptDownloads:true});
  const page=await context.newPage();const errors=[];
  page.on('pageerror',err=>errors.push(err.message));
  page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text());});
  const visible=async(sel)=>{await page.locator(sel).waitFor({state:'visible'});assert(await page.locator(sel).isVisible(),sel+' indisponível');};
  async function saved(){await page.waitForFunction(()=>document.querySelector('#save-status').dataset.state==='ok');}
  async function login(email,pass){await page.fill('#login-email',email);await page.fill('#login-pass',pass);await page.click('#login-form button[type=submit]');}
  async function signup(email,pass){await page.click('#btnCriarConta');await page.fill('#su-name','Pessoa de teste fictícia');await page.fill('#su-email',email);await page.fill('#su-pass',pass);await page.fill('#su-pass2',pass);await page.check('#su-ack');await page.click('#su-submit');await page.waitForSelector('#app-screen:not(.hidden)');}
  const pass='Senha-QA-ficticia-2026';
  await page.goto('http://127.0.0.1:8765/');await visible('#login-screen');await page.waitForFunction(()=>document.querySelector('#login-logo img')?.naturalWidth>0);
  await page.click('#login-form button[type=submit]');await visible('#login-error');
  await page.click('#btnEsqueciSenha');await visible('#dlg-recover');await page.click('#rc-back');
  await signup('qa1@example.invalid',pass);await saved();
  await page.click('[data-page=clientes]');await page.click('#btn-new-client');await page.fill('#c-name','CLIENTE QA FICTÍCIO');await page.fill('#c-doc','52998224725');await page.click('#btn-save-client');await saved();assert((await page.locator('#clients-table').innerText()).includes('CLIENTE QA FICTÍCIO'));
  await page.click('#btn-new-client');await page.fill('#c-name','Duplicado QA');await page.fill('#c-doc','529.982.247-25');await page.click('#btn-save-client');await visible('#dlg-client');await page.locator('#dlg-client [data-dialog-close]').click();
  await page.click('[data-page=prazos]');await page.click('#btn-new-deadline');await page.fill('#d-desc','Prazo QA');await page.fill('#d-date','2030-01-01');await page.click('#btn-save-deadline');await saved();
  await page.click('[data-page=financeiro]');await page.click('#btn-new-fin');await page.fill('#f-desc','Lançamento QA');await page.fill('#f-value','50');await page.click('#btn-save-fin');await saved();
  await page.click('[data-page=config]');const dl=page.waitForEvent('download');await page.click('#btn-export-json');const backup=await dl;const backupPath=path.join(dir,'teste.emsbak');await backup.saveAs(backupPath);const raw=await readFile(backupPath,'utf8');assert(!raw.includes('CLIENTE QA FICTÍCIO'));assert.equal(JSON.parse(raw).format,'emsbak');
  assert.equal(await page.evaluate(()=>localStorage.length),0);await page.click('#logout-btn');await page.waitForSelector('#login-screen:not(.hidden)');
  await login('qa1@example.invalid','errada');await visible('#login-error');await login('qa1@example.invalid',pass);await page.waitForSelector('#app-screen:not(.hidden)');await page.click('[data-page=clientes]');assert((await page.locator('#clients-table').innerText()).includes('CLIENTE QA FICTÍCIO'));
  await page.click('#logout-btn');await page.waitForSelector('#login-screen:not(.hidden)');await signup('qa2@example.invalid',pass);await page.click('[data-page=clientes]');assert(!(await page.locator('#clients-table').innerText()).includes('CLIENTE QA FICTÍCIO'));
  await page.setViewportSize({width:360,height:800});await page.waitForFunction(()=>window.innerWidth===360);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+2),'Overflow móvel');await visible('#menu-toggle');await page.click('#menu-toggle');await page.click('[data-page=dashboard]');await page.click('#logout-btn');await page.waitForSelector('#login-screen:not(.hidden)');assert(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+2),'Overflow login móvel');
  assert.deepEqual(errors,[]);console.log('Teste real de navegador: cadastro, login, recuperação, cliente/duplicidade, agenda, financeiro, backup, persistência, isolamento, viewport móvel e console — OK.');
}finally{await browser?.close();server.kill();await rm(dir,{recursive:true,force:true});}
