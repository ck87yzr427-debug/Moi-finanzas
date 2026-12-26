/* Browser regressions. All users, credentials and Supabase responses are TEST ONLY.
 * Run with Node and Playwright installed; optionally set PLAYWRIGHT_MODULE and
 * CHROME_PATH. No production requests or real authentication are made.
 */
'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');

const ROOT = path.resolve(__dirname, '..');
const ARTIFACTS = path.resolve(ROOT, '..', 'browser-smoke-artifacts');
const KEY = 'moi_finanzas_v4';
const DIRTY = 'moi_finanzas_cloud_dirty_v1';
const EMAIL_A = 'account-a@example.test';
const EMAIL_B = 'account-b@example.test';
const PASSWORD = 'test-only-password-123';
const OWNER_A = 'test-account-a';
const OWNER_B = 'test-account-b';
const users = {
  [EMAIL_A]: { id: OWNER_A, email: EMAIL_A },
  [EMAIL_B]: { id: OWNER_B, email: EMAIL_B }
};
const clone = value => JSON.parse(JSON.stringify(value));
const state = (ownerId = OWNER_A, overrides = {}) => ({
  projects: [], movements: [], personalMovements: [], transfers: [], budgets: [],
  ownerId, settings: { consumption: 7.5, fuelPrice: 1.65, extraKmCost: 0 },
  createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z',
  schemaVersion: 6, ...overrides
});
const sampleBudget = (id, name) => ({
  id, name, client: 'Cliente de prueba', status: 'borrador', start: '2026-09-13',
  timeUnit: 'horas', timeQty: 1, hoursPerDay: 8, hourlyRate: 25,
  trips: 1, roundTrip: 'si', consumption: 7.5, fuelPrice: 1.65,
  contingencyPct: 0, items: [{ id: `${id}-item`, name: 'Material remoto', qty: 2, unit: 'unidad', unitPrice: 5 }],
  createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z'
});
const sampleProject = (id, name, extra = {}) => ({
  id, name, client: 'Cliente test', status: 'activo', start: '2026-09-13', end: '',
  revenue: 100, paymentTracking: true, legacyCollected: 0,
  plannedItems: [{ id: `${id}-material`, name: 'Material planificado', qty: 2, unit: 'unidad', unitPrice: 10 }],
  estimatedOtherCosts: 20, additionalEstimatedCosts: 0, estimatedHours: 2,
  targetHourlyRate: 20, actualHours: 0, trips: 1, roundTrip: 'si',
  consumption: 7.5, fuelPrice: 1.65, ...extra
});

// Served instead of the Supabase CDN script. Session deliberately stays in
// memory: every new document starts locked and requires the test credentials.
const SDK_MOCK = `(() => {
  let session = null;
  const listeners = new Set();
  const emit = event => listeners.forEach(cb => setTimeout(() => cb(event, session), 0));
  const request = (method, args) => window.__moiMockRequest({method, args, ownerId:session?.user?.id});
  window.__MOI_TEST_SDK__ = true;
  window.supabase = { createClient(url, key, options) {
    window.__MOI_TEST_AUTH_OPTIONS__ = options.auth;
    return {
      auth: {
        async getSession(){ return {data:{session},error:null}; },
        async getUser(){ return {data:{user:session?.user || null},error:null}; },
        onAuthStateChange(cb){ listeners.add(cb); setTimeout(() => cb('INITIAL_SESSION',session),0); return {data:{subscription:{unsubscribe(){listeners.delete(cb);}}}}; },
        async signInWithPassword(credentials){
          const result = await request('login', credentials);
          if (result.error) return result;
          session={access_token:'test-token-only',user:result.data.user};
          emit('SIGNED_IN');
          return {data:{session,user:session.user},error:null};
        },
        async signOut(){session=null;emit('SIGNED_OUT');return {error:null};},
        async signUp(){return {data:{session:null},error:null};},
        async resend(){return {error:null};},
        async resetPasswordForEmail(){return {error:null};},
        async updateUser(){return {error:null};}
      },
      rpc(method,args){return request(method,args);}
    };
  }};
})();`;

function serve() {
  const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml' };
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost');
    const filename = path.resolve(ROOT, '.' + decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname));
    if (filename !== ROOT && !filename.startsWith(ROOT + path.sep)) { res.writeHead(403).end(); return; }
    fs.readFile(filename, (error, content) => {
      if (error) { res.writeHead(404).end(); return; }
      res.writeHead(200, { 'Content-Type': mime[path.extname(filename)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
      res.end(content);
    });
  });
  return new Promise(resolve => server.listen(0, '127.0.0.1', () => resolve(server)));
}

async function fixture(browser, origin, options = {}) {
  const backend = {
    states: { [OWNER_A]: state(), [OWNER_B]: state(OWNER_B), ...clone(options.remote || {}) },
    calls: [], failLoadsFor: null, rejectConfirmation: false,
  };
  const context = await browser.newContext({
    viewport: options.mobile ? { width: 390, height: 844 } : { width: 1365, height: 1000 },
    deviceScaleFactor: 1, isMobile: !!options.mobile, hasTouch: !!options.mobile,
    serviceWorkers: 'block'
  });
  await context.exposeBinding('__moiMockRequest', async (_source, input) => {
    backend.calls.push({ ...clone(input), at: Date.now() });
    if (input.method === 'login') {
      const user = users[input.args.email];
      return user && input.args.password === PASSWORD
        ? { data: { user }, error: null }
        : { data: {}, error: { message: 'Invalid login credentials' } };
    }
    if (!input.ownerId) return { data: null, error: { message: 'Mock requires authentication' } };
    if (input.method === 'get_my_app_state') {
      if (backend.failLoadsFor === input.ownerId) return { data: null, error: { message: 'Test simulated network restore failure' } };
      const payload = backend.states[input.ownerId];
      // Exercise the SQL RPC array response, including the empty-array case.
      return { data: payload ? [{ payload: clone(payload), updated_at: payload.updatedAt }] : [], error: null };
    }
    if (input.method === 'save_my_app_state') {
      assert.equal(input.args.p_payload.ownerId, input.ownerId, 'Save must belong to authenticated account');
      if (!backend.rejectConfirmation) backend.states[input.ownerId] = clone(input.args.p_payload);
      return { data: null, error: null };
    }
    throw new Error(`Unexpected mock operation: ${input.method}`);
  });
  await context.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.hostname === 'cdn.jsdelivr.net' && url.pathname.includes('@supabase/supabase-js')) {
      return route.fulfill({ status: 200, contentType: 'text/javascript', body: SDK_MOCK });
    }
    if (url.origin !== origin) return route.abort('blockedbyclient');
    return route.continue();
  });
  if (options.local || options.dirty) {
    await context.addInitScript(({ local, dirty, origin, key, dirtyKey }) => {
      if (location.origin !== origin || sessionStorage.getItem('__moi_seeded')) return;
      if (local) localStorage.setItem(key, JSON.stringify(local));
      if (dirty) localStorage.setItem(dirtyKey, '1');
      sessionStorage.setItem('__moi_seeded', '1');
    }, { local: options.local, dirty: options.dirty, origin, key: KEY, dirtyKey: DIRTY });
  }
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('dialog', dialog => dialog.accept());
  page.setDefaultTimeout(7000);
  await page.goto(origin, { waitUntil: 'load' });
  try {
    await page.waitForFunction(() => window.__MOI_TEST_SDK__ && document.querySelector('#gateStatus').textContent.includes('Inicia sesión'));
  } catch (error) {
    console.error('Fixture startup:', JSON.stringify({ errors, gate: await page.locator('#gateStatus').textContent() }));
    await context.close();
    throw error;
  }
  // Let initial IDB/cache restore finish before exercising explicit credentials.
  await page.waitForFunction(key => !!localStorage.getItem(key), KEY);
  return { backend, context, page, errors };
}

async function login(page, email = EMAIL_A) {
  await page.locator('#gateEmail').fill(email);
  await page.locator('#gatePassword').fill(PASSWORD);
  await page.locator('#gateSignIn').click();
  await page.waitForFunction(() => !document.body.classList.contains('auth-locked'));
}
async function currentState(page) {
  return page.evaluate(key => JSON.parse(localStorage.getItem(key)), KEY);
}
async function synced(page) {
  await page.waitForFunction(dirty => !localStorage.getItem(dirty) && document.querySelector('#cloudStatus').textContent.includes('Supabase'), DIRTY);
}
async function navigate(page, name) {
  const button = page.locator(`[data-view="${name}"]`).first();
  if (await button.count()) await button.click();
  else await page.evaluate(view => showView(view), name);
  if(name==='projects')for(const id of ['budgetsSection','activeProjectsSection']){const el=page.locator('#'+id);if(!(await el.evaluate(d=>d.open)))await el.locator(':scope > summary').click();}
}
async function createBudgetUI(page) {
  await navigate(page, 'projects');
  const explicit = page.locator('#newBudget');
  if (await explicit.count()) await explicit.click();
  else await page.locator('#newProject').click();
  await page.locator('#budgetDialog').waitFor({ state: 'visible' });
  await page.locator('#budgetName').fill('Reforma de prueba');
  await page.locator('#budgetClient').fill('Cliente test');
  await page.locator('#budgetTimeQty').fill('2');
  await page.locator('#budgetHourlyRate').fill('25');
  await page.locator('#budgetContingency').fill('0');
  for (const item of [{ name: 'Pintura blanca', qty: '2', price: '12.50' }, { name: 'Brocha', qty: '1', price: '6' }]) {
    await page.locator('#addBudgetItem').click();
    const row = page.locator('#budgetItems .budget-item').last();
    await row.locator('.bi-name').fill(item.name);
    await row.locator('.bi-qty').fill(item.qty);
    await row.locator('.bi-price').fill(item.price);
  }
  await page.locator('#budgetForm button[type="submit"]').click();
  await page.locator('#budgetDialog').waitFor({ state: 'hidden' });
  await synced(page);
}
async function editBudgetUI(page) {
  if (!(await page.locator('#budgetDetailDialog').isVisible())) {
    const row = page.locator('#budgetList .budget-row').filter({ hasText: 'Reforma de prueba' });
    await row.getByRole('button', { name: /^Ver/ }).click();
  }
  await page.locator('#budgetDetailDialog').waitFor({ state: 'visible' });
  await page.locator('#budgetDetail [data-budget-action="materials"]').click();
  await page.locator('#budgetDialog').waitFor({ state: 'visible' });
}
async function projectMetric(page, label) {
  const labels = {
    'Acordado + extras': /^Acordado(?: \+ extras)?$/,
    'Pendiente de cobrar': /^Pendiente(?: de cobrar)?$/,
    'Costes reales del proyecto': /^Costes reales(?: del proyecto)?$/,
    'Margen con costes reales': /^(?:Margen con costes reales|Beneficio)$/
  };
  const card = page.locator('#projectDetail .finance-metrics .card').filter({ has: page.getByText(labels[label] || label, { exact: true }) });
  return Number((await card.locator('strong').textContent()).replace(/[^0-9,.-]/g, '').replace(/\./g, '').replace(',', '.'));
}
async function addPaymentUI(page, amount, concept) {
  await page.locator('#projectDetail [data-project-action="payment"]').click();
  await page.locator('#paymentAmount').fill(String(amount));
  await page.locator('#paymentConcept').fill(concept);
  await page.locator('#paymentForm button[type="submit"]').click();
  await page.locator('#projectDetailDialog').waitFor({ state: 'visible' });
  await synced(page);
}

async function run() {
  fs.mkdirSync(ARTIFACTS, { recursive: true });
  const server = await serve();
  const origin = `http://127.0.0.1:${server.address().port}`;
  const executablePath = process.env.CHROME_PATH || [
    process.env.ProgramFiles && path.join(process.env.ProgramFiles, 'Google/Chrome/Application/chrome.exe'),
    process.env['ProgramFiles(x86)'] && path.join(process.env['ProgramFiles(x86)'], 'Microsoft/Edge/Application/msedge.exe')
  ].find(file => file && fs.existsSync(file));
  let browser;
  const results = [];
  async function test(name, callback) {
    if (process.env.TEST_FILTER && !name.toLowerCase().includes(process.env.TEST_FILTER.toLowerCase())) return;
    const started = Date.now();
    try { await callback(); results.push({ name, passed: true, durationMs: Date.now() - started }); console.log(`PASS ${name}`); }
    catch (error) { results.push({ name, passed: false, durationMs: Date.now() - started, error: error.stack }); console.error(`FAIL ${name}\n${error.stack}`); }
  }
  try {
    browser = await chromium.launch({ executablePath, headless: true, args: ['--no-first-run'] });
    await test('Remembered username survives reload, failed login and opt-out without storing a password', async () => {
      const f=await fixture(browser,origin);
      const pref='moi_login_preference_v1';
      try{
        await login(f.page);await synced(f.page);
        await f.page.reload();
        await f.page.waitForFunction(()=>document.querySelector('#gateStatus').textContent.includes('Inicia sesión'));
        assert.equal(await f.page.locator('#gateEmail').inputValue(),EMAIL_A);
        assert.equal(await f.page.locator('#gatePassword').inputValue(),'');
        assert.equal(await f.page.locator('.app').isVisible(),false);
        await f.page.locator('#gateEmail').fill(EMAIL_B);
        await f.page.locator('#gatePassword').fill('wrong-password');
        await f.page.locator('#gatePassword').press('Enter');
        await f.page.waitForFunction(()=>document.querySelector('#gateStatus').textContent.includes('incorrectos'));
        assert.deepEqual(await f.page.evaluate(key=>JSON.parse(localStorage.getItem(key)),pref),{remember:true,email:EMAIL_A});
        await f.page.locator('#gateRemember').uncheck();
        await login(f.page,EMAIL_B);await synced(f.page);
        assert.deepEqual(await f.page.evaluate(key=>JSON.parse(localStorage.getItem(key)),pref),{remember:false});
        await f.page.reload();
        await f.page.waitForFunction(()=>document.querySelector('#gateStatus').textContent.includes('Inicia sesión'));
        assert.equal(await f.page.locator('#gateEmail').inputValue(),'');
        assert.equal(await f.page.locator('#gateRemember').isChecked(),false);
        await f.page.locator('#gateRemember').check();
        await login(f.page);await synced(f.page);
        await navigate(f.page,'settings');
        await f.page.locator('#cloudSignOut').click();
        await f.page.waitForFunction(()=>document.body.classList.contains('auth-locked'));
        assert.equal(await f.page.locator('#gateEmail').inputValue(),EMAIL_A);
        assert.equal(await f.page.locator('#gatePassword').inputValue(),'');
        assert.equal(await f.page.evaluate(()=>JSON.stringify({...localStorage}).includes('test-only-password')),false);
        assert.deepEqual(f.errors,[]);
      }finally{await f.context.close();}
    });
    await test('Remembered username storage failure does not block login',async()=>{
      const f=await fixture(browser,origin);
      try{
        await f.page.evaluate(()=>{const original=Storage.prototype.setItem;Storage.prototype.setItem=function(key,value){if(key==='moi_login_preference_v1')throw new Error('Test storage denied');return original.call(this,key,value);};});
        await login(f.page);await synced(f.page);assert.deepEqual(f.errors,[]);
      }finally{await f.context.close();}
    });
    for(const mobile of [false,true])await test(`Daily cash workflow: quick collection, expense, edit, search and cancellation (${mobile?'mobile':'desktop'})`,async()=>{
      const p=sampleProject('daily','Reforma baño',{client:'Cliente Álvarez'});
      const final=sampleProject('finished','Cocina finalizada',{status:'finalizado'});
      const f=await fixture(browser,origin,{mobile,remote:{[OWNER_A]:state(OWNER_A,{projects:[p,final]})}});
      try{
        await login(f.page);
        await f.page.locator('#quickPayment').click();
        assert.equal(await f.page.locator('#paymentPickProject').inputValue(),'');
        assert.ok((await f.page.locator('#paymentPickProject').textContent()).includes('Finalizado'));
        await f.page.locator('#paymentPickProject').selectOption(p.id);
        await f.page.locator('#paymentPickContinue').click();
        await f.page.locator('#paymentAmount').fill('40');
        await f.page.locator('#paymentConcept').fill('Adelanto de baño');
        await f.page.screenshot({path:path.join(ARTIFACTS,`daily-payment-${mobile?'mobile':'desktop'}.png`)});
        await f.page.locator('#paymentForm button[type="submit"]').click();
        await synced(f.page);
        // A second queued submit cannot register a second payment after the dialog closed.
        await f.page.evaluate(()=>document.querySelector('#paymentForm').dispatchEvent(new Event('submit',{cancelable:true})));
        let saved=await currentState(f.page);
        assert.equal(saved.movements.length,1);
        assert.equal(await projectMetric(f.page,'Pendiente de cobrar'),60);
        assert.ok((await f.page.locator('#projectSaveNotice').textContent()).includes('40,00'));
        await f.page.locator('#projectDetail summary').filter({hasText:'Abonos e ingresos'}).click();
        await f.page.locator(`[data-edit-movement="${saved.movements[0].id}"]`).click();
        assert.equal(await f.page.locator('#paymentAmount').inputValue(),'40');
        await f.page.locator('#paymentAmount').fill('50');
        await f.page.locator('#paymentForm button[type="submit"]').click();await synced(f.page);
        assert.equal((await currentState(f.page)).movements.length,1);
        assert.equal(await projectMetric(f.page,'Pendiente de cobrar'),50);
        await f.page.locator('#projectDetail [data-project-action="expense"]').click();
        assert.equal(await f.page.locator('#movementMore').evaluate(d=>d.open),false);
        assert.equal(await f.page.locator('#movementType').isVisible(),false);
        await f.page.locator('#movementAmount').fill('12.50');
        await f.page.locator('#movementConcept').fill('Cerámica baño');
        assert.ok((await f.page.locator('#movementPreview').textContent()).includes('37,50'));
        await f.page.screenshot({path:path.join(ARTIFACTS,`daily-expense-${mobile?'mobile':'desktop'}.png`)});
        assert.equal(await f.page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
        await f.page.locator('#saveMovement').click();await synced(f.page);
        await f.page.evaluate(()=>document.querySelector('#movementForm').dispatchEvent(new Event('submit',{cancelable:true})));
        saved=await currentState(f.page);
        assert.equal(saved.movements.length,2);
        assert.equal(saved.projects[0].revenue,100);
        assert.deepEqual(saved.projects[0].plannedItems,p.plannedItems);
        assert.equal(await projectMetric(f.page,'Costes reales del proyecto'),12.5);
        await f.page.locator('#projectDetail [data-project-action="expense"]').click();
        await f.page.locator('#movementAmount').fill('999');
        await f.page.locator('#cancelMovement').click();
        assert.equal(await f.page.locator('#projectDetailDialog').isVisible(),true);
        assert.equal((await currentState(f.page)).movements.length,2);
        await f.page.locator('#projectDetail [data-project-action="close"]').click();
        await navigate(f.page,'movements');
        await f.page.locator('#filterSearch').fill('ceramica');
        assert.equal(await f.page.locator('#movementTable .finance-line').count(),1);
        await f.page.locator('#filterType').selectOption('ingreso');
        assert.equal(await f.page.locator('#movementTable .finance-line').count(),0);
        await f.page.locator('#filterSearch').fill('alvarez');
        assert.equal(await f.page.locator('#movementTable .finance-line').count(),1);
        await f.page.locator('#clearMovementFilters').click();
        assert.equal(await f.page.locator('#movementTable .finance-line').count(),2);
        await f.page.screenshot({path:path.join(ARTIFACTS,`daily-history-${mobile?'mobile':'desktop'}.png`),fullPage:true});
        await f.page.locator('#newPayment').click();
        await f.page.locator('#paymentPickProject').selectOption(p.id);
        await f.page.locator('#paymentPickContinue').click();
        await f.page.locator('#paymentFillPending').click();
        assert.equal(await f.page.locator('#paymentAmount').inputValue(),'50');
        await f.page.locator('#paymentForm button[type="submit"]').click();await synced(f.page);
        assert.equal(await projectMetric(f.page,'Pendiente de cobrar'),0);
        assert.equal((await currentState(f.page)).movements.length,3);
        // Losing the session must hide even an open modal outside the app container.
        await f.page.evaluate(()=>document.querySelector('#cloudSignOut').click());
        await f.page.waitForFunction(()=>document.body.classList.contains('auth-locked'));
        assert.equal(await f.page.locator('dialog[open]').count(),0);
        assert.deepEqual(f.errors,[]);
      }finally{await f.context.close();}
    });
    await test('Daily quick collection with no projects makes no financial changes',async()=>{
      const f=await fixture(browser,origin);
      try{await login(f.page);await f.page.locator('#quickPayment').click();assert.equal(await f.page.locator('#paymentPickContinue').isDisabled(),true);assert.equal((await currentState(f.page)).movements.length,0);assert.deepEqual(f.errors,[]);}finally{await f.context.close();}
    });
    await test('Login gate, invalid credentials and fresh reload require authentication', async () => {
      const f = await fixture(browser, origin);
      try {
        assert.equal(await f.page.locator('.app').isVisible(), false);
        await f.page.locator('#gateEmail').fill(EMAIL_A);
        await f.page.locator('#gatePassword').fill('wrong-test-password');
        await f.page.locator('#gateSignIn').click();
        await f.page.waitForFunction(() => document.querySelector('#gateStatus').textContent.includes('incorrectos'));
        assert.equal(await f.page.locator('.app').isVisible(), false);
        await login(f.page);
        assert.equal(await f.page.evaluate(() => window.__MOI_TEST_AUTH_OPTIONS__.persistSession), false);
        await f.page.reload({ waitUntil: 'load' });
        await f.page.waitForFunction(() => document.querySelector('#gateStatus').textContent.includes('Inicia sesión'));
        assert.equal(await f.page.locator('.app').isVisible(), false);
        assert.deepEqual(f.errors, []);
      } finally { await f.context.close(); }
    });
    await test('Empty local storage restores array RPC cloud data and mirrors all stores', async () => {
      const remote = state(OWNER_A, { budgets: [sampleBudget('remote-budget', 'Remoto restaurado')] });
      const f = await fixture(browser, origin, { remote: { [OWNER_A]: remote } });
      try {
        await login(f.page);
        await f.page.waitForFunction(key => JSON.parse(localStorage.getItem(key)).budgets.some(b => b.id === 'remote-budget'), KEY);
        const copies = await f.page.evaluate(async () => ({ idb: await idbGet(), cache: await cacheGet() }));
        assert.equal(copies.idb.budgets[0].name, 'Remoto restaurado');
        assert.equal(copies.cache.budgets[0].name, 'Remoto restaurado');
        assert.equal((await currentState(f.page)).ownerId, OWNER_A);
        assert.equal(f.backend.calls.filter(c => c.method === 'save_my_app_state').length, 0);
        assert.deepEqual(f.errors, []);
      } finally { await f.context.close(); }
    });
    await test('Missing cloud row seeds only the authenticated local account and verifies the write', async () => {
      const local = state(OWNER_A, { budgets: [sampleBudget('migrated-local', 'Primer guardado local')] });
      const f = await fixture(browser, origin, { local, remote: { [OWNER_A]: null } });
      try {
        await login(f.page);
        await synced(f.page);
        assert.equal(f.backend.states[OWNER_A].ownerId, OWNER_A);
        assert.equal(f.backend.states[OWNER_A].budgets[0].id, 'migrated-local');
        const firstSave = f.backend.calls.findIndex(call => call.method === 'save_my_app_state');
        assert.ok(firstSave >= 0);
        assert.ok(f.backend.calls.slice(firstSave + 1).some(call => call.method === 'get_my_app_state'));
        assert.deepEqual(f.errors, []);
      } finally { await f.context.close(); }
    });
    await test('Save is read-after-write verified; failed verification keeps pending marker', async () => {
      const f = await fixture(browser, origin);
      try {
        await login(f.page);
        await f.page.evaluate(() => { db.settings.fuelPrice = 1.99; saveDB(); });
        await synced(f.page);
        const saveIndex = f.backend.calls.findIndex(c => c.method === 'save_my_app_state');
        assert.ok(saveIndex >= 0);
        assert.ok(f.backend.calls.slice(saveIndex + 1).some(c => c.method === 'get_my_app_state'));
        assert.equal(f.backend.states[OWNER_A].settings.fuelPrice, 1.99);
        f.backend.rejectConfirmation = true;
        await f.page.evaluate(() => { db.settings.fuelPrice = 2.22; saveDB(); });
        await f.page.waitForFunction(() => document.querySelector('#cloudStatus').textContent.includes('Pendiente de sincronizar'));
        assert.equal(await f.page.evaluate(key => localStorage.getItem(key), DIRTY), '1');
        assert.equal(f.backend.states[OWNER_A].settings.fuelPrice, 1.99);
        f.backend.rejectConfirmation = false;
        await f.page.evaluate(() => window.dispatchEvent(new Event('online')));
        await synced(f.page);
        assert.equal(f.backend.states[OWNER_A].settings.fuelPrice, 2.22);
        assert.deepEqual(f.errors, []);
      } finally { await f.context.close(); }
    });
    for (const localIsNewer of [false, true]) await test(`Pending marker reconciliation uses ${localIsNewer ? 'newer local' : 'newer remote'} revision`, async () => {
      const local = state(OWNER_A, { budgets: [sampleBudget('local', 'Borrador local')], updatedAt: localIsNewer ? '2026-09-02T00:00:00.000Z' : '2026-08-01T00:00:00.000Z' });
      const remote = state(OWNER_A, { budgets: [sampleBudget('remote', 'Borrador remoto')], updatedAt: '2026-09-01T00:00:00.000Z' });
      const f = await fixture(browser, origin, { local, dirty: true, remote: { [OWNER_A]: remote } });
      try {
        await login(f.page);
        await synced(f.page);
        const expected = localIsNewer ? 'local' : 'remote';
        assert.equal((await currentState(f.page)).budgets[0].id, expected);
        assert.equal(f.backend.states[OWNER_A].budgets[0].id, expected);
        assert.equal(await f.page.evaluate(key => localStorage.getItem(key), DIRTY), null);
        assert.deepEqual(f.errors, []);
      } finally { await f.context.close(); }
    });
    await test('Changing account replaces the full dataset without mixing or uploading previous account', async () => {
      const a = state(OWNER_A, {
        budgets: [sampleBudget('a-secret', 'Privado cuenta A')],
        projects: [sampleProject('a-project', 'Proyecto privado A', { legacyCollected: 4, finalNotes: 'Notas A', budgetId: 'a-secret' })],
        movements: [
          { id: 'a-payment', type: 'ingreso', incomeKind: 'payment', amount: 20, date: '2026-09-13', projectId: 'a-project', concept: 'Abono privado A' },
          { id: 'a-tool', type: 'gasto', investment: true, amount: 5, date: '2026-09-13', projectId: '', category: 'Herramientas', concept: 'Herramienta privada A' }
        ],
        transfers: [{ id: 'a-transfer', projectId: 'a-project', amount: 3, date: '2026-09-13', concept: 'Transferencia A' }]
      });
      const b = state(OWNER_B, { budgets: [sampleBudget('b-only', 'Solo cuenta B')] });
      const f = await fixture(browser, origin, { local: a, remote: { [OWNER_A]: a, [OWNER_B]: b } });
      try {
        await login(f.page);
        await navigate(f.page, 'settings');
        await f.page.locator('#cloudSignOut').click();
        await f.page.waitForFunction(() => document.body.classList.contains('auth-locked'));
        await login(f.page, EMAIL_B);
        const loaded = await currentState(f.page);
        assert.equal(loaded.ownerId, OWNER_B);
        assert.deepEqual(loaded.budgets.map(x => x.id), ['b-only']);
        assert.deepEqual(loaded.projects, []);
        assert.deepEqual(loaded.movements, []);
        assert.deepEqual(loaded.transfers, []);
        assert.equal(await f.page.evaluate(() => totalWorkAvailable()), 0);
        assert.ok(!f.backend.calls.some(c => c.method === 'save_my_app_state' && c.ownerId === OWNER_B && c.args.p_payload.budgets.some(b => b.id === 'a-secret')));
        assert.deepEqual(f.errors, []);
      } finally { await f.context.close(); }
    });
    await test('Failed account-B restore never unlocks account-A data or falsely reports verified recovery', async () => {
      const a = state(OWNER_A, { budgets: [sampleBudget('a-secret', 'Privado cuenta A')] });
      const f = await fixture(browser, origin, { local: a, remote: { [OWNER_A]: a } });
      try {
        await login(f.page);
        await navigate(f.page, 'settings');
        await f.page.locator('#cloudSignOut').click();
        await f.page.waitForFunction(() => document.body.classList.contains('auth-locked'));
        f.backend.failLoadsFor = OWNER_B;
        await f.page.locator('#gateEmail').fill(EMAIL_B);
        await f.page.locator('#gatePassword').fill(PASSWORD);
        await f.page.locator('#gateSignIn').click();
        await f.page.waitForFunction(() => !document.querySelector('#gateStatus').textContent.includes('Iniciando sesión'));
        await f.page.waitForTimeout(300);
        const locked = await f.page.evaluate(() => document.body.classList.contains('auth-locked'));
        const loaded = await currentState(f.page);
        assert.ok(locked || (loaded.ownerId === OWNER_B && !loaded.budgets.some(b => b.id === 'a-secret')), 'Foreign-account data must remain inaccessible when cloud load fails');
        assert.ok(!(await f.page.locator('#cloudStatus').textContent()).includes('Datos recuperados y verificados'), 'Failed restore must not claim successful verification');
        assert.deepEqual(f.errors, []);
      } finally { await f.context.close(); }
    });
    await test('Settings JSON and CSV exports preserve payments, investments and material references', async () => {
      const project = sampleProject('export-project', 'Proyecto para exportar', { budgetId: 'export-budget', actualDays: 2, finalNotes: 'Nota final de exportación' });
      const seed = state(OWNER_A, {
        projects: [project], budgets: [sampleBudget('export-budget', 'Presupuesto para exportar')],
        movements: [
          { id: 'export-payment', type: 'ingreso', incomeKind: 'payment', amount: 80, date: '2026-09-13', projectId: project.id, category: 'Cobro de proyecto', concept: 'Abono exportado', projectCost: 'no', costType: 'directo', investment: false, notes: '' },
          { id: 'export-tool', type: 'gasto', investment: true, amount: 12, date: '2026-09-13', projectId: '', category: 'Herramientas', concept: 'Taladro exportado', projectCost: 'no', costType: 'herramienta', notes: '' },
          { id: 'export-material', type: 'gasto', amount: 20, date: '2026-09-13', projectId: project.id, plannedItemId: project.plannedItems[0].id, category: 'Materiales', concept: 'Compra exportada', projectCost: 'si', costType: 'directo', notes: '' }
        ],
        transfers: [{ id: 'export-transfer', projectId: project.id, amount: 10, date: '2026-09-13', concept: 'Retirada exportada' }]
      });
      const f = await fixture(browser, origin, { remote: { [OWNER_A]: seed } });
      try {
        await login(f.page);
        await navigate(f.page, 'settings');
        const [jsonDownload] = await Promise.all([
          f.page.waitForEvent('download'), f.page.locator('#exportJson').click()
        ]);
        assert.equal(jsonDownload.suggestedFilename(), 'moi-finanzas-copia.json');
        const json = JSON.parse(fs.readFileSync(await jsonDownload.path(), 'utf8'));
        assert.deepEqual(json, await currentState(f.page));
        assert.equal(json.ownerId, OWNER_A);
        assert.equal(json.movements.find(m => m.id === 'export-payment').incomeKind, 'payment');
        assert.equal(json.movements.find(m => m.id === 'export-tool').investment, true);
        assert.equal(json.movements.find(m => m.id === 'export-material').plannedItemId, project.plannedItems[0].id);
        assert.equal(json.projects[0].paymentTracking, true);
        assert.equal(json.projects[0].legacyCollected, 0);
        assert.equal(json.projects[0].budgetId, 'export-budget');
        assert.equal(json.projects[0].actualDays, 2);
        assert.equal(json.projects[0].finalNotes, project.finalNotes);
        const [csvDownload] = await Promise.all([
          f.page.waitForEvent('download'), f.page.locator('#exportCsv').click()
        ]);
        assert.equal(csvDownload.suggestedFilename(), 'moi-finanzas-movimientos.csv');
        const csv = fs.readFileSync(await csvDownload.path(), 'utf8');
        const lines = csv.trim().split(/\r?\n/);
        assert.equal(lines.length, 4);
        assert.ok(lines[0].endsWith('"tipo_ingreso","inversion","material_id"'));
        assert.ok(lines.find(line => line.includes('"Abono exportado"')).endsWith('"payment","no",""'));
        assert.ok(lines.find(line => line.includes('"Taladro exportado"')).endsWith('"","si",""'));
        assert.ok(lines.find(line => line.includes('"Compra exportada"')).endsWith(`"","no","${project.plannedItems[0].id}"`));
        assert.deepEqual(f.errors, []);
      } finally { await f.context.close(); }
    });
    await test('Settings reset cancellation preserves data; confirmation saves empty state with current owner and survives reload', async () => {
      const seed = state(OWNER_B, {
        budgets: [sampleBudget('reset-budget', 'Presupuesto de prueba para borrar')],
        projects: [sampleProject('reset-project', 'Proyecto de prueba para borrar')],
        movements: [{ id: 'reset-investment', type: 'gasto', investment: true, amount: 5, date: '2026-09-13', projectId: '', category: 'Herramientas', concept: 'Equipo de prueba' }],
        personalMovements: [{ id: 'reset-personal', type: 'ingreso', amount: 8, date: '2026-09-13', category: 'Otros', concept: 'Ingreso personal de prueba' }],
        transfers: [{ id: 'reset-transfer', projectId: 'reset-project', amount: 2, date: '2026-09-13', concept: 'Transferencia de prueba' }]
      });
      const f = await fixture(browser, origin, { remote: { [OWNER_B]: seed } });
      try {
        await login(f.page, EMAIL_B);
        await navigate(f.page, 'settings');
        await f.page.locator('#view-settings summary').filter({ hasText: 'Restablecer datos' }).click();
        f.page.removeAllListeners('dialog');
        let acceptReset = false;
        let confirmationCount = 0;
        f.page.on('dialog', dialog => {
          assert.equal(dialog.type(), 'confirm');
          assert.ok(dialog.message().includes('sincronizará el borrado'));
          confirmationCount += 1;
          return acceptReset ? dialog.accept() : dialog.dismiss();
        });
        const before = await currentState(f.page);
        const savesBefore = f.backend.calls.filter(c => c.method === 'save_my_app_state').length;
        await f.page.locator('#wipeData').click();
        assert.equal(confirmationCount, 1);
        assert.deepEqual(await currentState(f.page), before);
        assert.equal(f.backend.calls.filter(c => c.method === 'save_my_app_state').length, savesBefore);
        acceptReset = true;
        await f.page.locator('#wipeData').click();
        await synced(f.page);
        await f.page.evaluate(async () => await saveQueue);
        assert.equal(confirmationCount, 2);
        const cleared = await currentState(f.page);
        assert.equal(cleared.ownerId, OWNER_B);
        for (const key of ['projects', 'budgets', 'movements', 'personalMovements', 'transfers']) assert.deepEqual(cleared[key], []);
        assert.deepEqual(f.backend.states[OWNER_B], cleared);
        const copies = await f.page.evaluate(async () => ({ idb: await idbGet(), cache: await cacheGet() }));
        assert.deepEqual(copies.idb, cleared);
        assert.deepEqual(copies.cache, cleared);
        const saveIndex = f.backend.calls.findLastIndex(c => c.method === 'save_my_app_state');
        assert.ok(saveIndex >= 0);
        assert.ok(f.backend.calls.slice(saveIndex + 1).some(c => c.method === 'get_my_app_state' && c.ownerId === OWNER_B));
        await f.page.reload({ waitUntil: 'load' });
        await f.page.waitForFunction(() => document.querySelector('#gateStatus').textContent.includes('Inicia sesión'));
        await login(f.page, EMAIL_B);
        const restored = await currentState(f.page);
        // The existing unload persistence may advance the revision timestamp.
        assert.deepEqual({ ...restored, updatedAt: cleared.updatedAt }, cleared);
        assert.deepEqual(f.errors, []);
      } finally { await f.context.close(); }
    });
    await test('Deleting a budget preserves its project; deleting the project preserves ledger, transfers and opening collected cash', async () => {
      const project = sampleProject('delete-project', 'Proyecto para eliminar', { budgetId: 'delete-budget', legacyCollected: 40 });
      const budget = { ...sampleBudget('delete-budget', 'Presupuesto para eliminar'), convertedAt: '2026-09-13T00:00:00.000Z', status: 'aprobado' };
      const seed = state(OWNER_A, {
        projects: [project], budgets: [budget],
        movements: [
          { id: 'keep-payment', type: 'ingreso', incomeKind: 'payment', amount: 20, date: '2026-09-13', projectId: project.id, category: 'Cobro de proyecto', concept: 'Abono a conservar', projectCost: 'no' },
          { id: 'keep-cost', type: 'gasto', amount: 15, date: '2026-09-13', projectId: project.id, category: 'Materiales', concept: 'Compra a conservar', projectCost: 'si' },
          { id: 'keep-tool', type: 'gasto', amount: 5, date: '2026-09-13', projectId: '', category: 'Herramientas', concept: 'Equipo general a conservar', projectCost: 'no', investment: true }
        ],
        transfers: [{ id: 'keep-transfer', projectId: project.id, amount: 10, date: '2026-09-13', concept: 'Retirada a conservar' }]
      });
      const f = await fixture(browser, origin, { remote: { [OWNER_A]: seed } });
      try {
        await login(f.page);
        assert.equal(await f.page.evaluate(() => totalWorkAvailable()), 30);
        await navigate(f.page, 'projects');
        assert.equal(await f.page.locator('#budgetList .budget-row').count(),0);
        await f.page.locator('#projectList').getByRole('button', { name: 'Ver', exact: true }).click();
        await f.page.locator('#projectDetail [data-project-action="quote"]').click();
        await f.page.locator('#budgetDetail [data-budget-action="delete"]').click();
        await synced(f.page);
        let saved = await currentState(f.page);
        assert.deepEqual(saved.budgets, []);
        assert.equal(saved.projects.length, 1);
        assert.equal(saved.projects[0].id, project.id);
        assert.deepEqual(saved.movements, seed.movements);
        assert.deepEqual(saved.transfers, seed.transfers);
        await f.page.locator('#projectList').getByRole('button', { name: 'Ver', exact: true }).click();
        await f.page.locator('#projectDetail summary').filter({ hasText: 'Notas y otras acciones' }).click();
        await f.page.locator('#projectDetail [data-project-action="delete"]').click();
        await synced(f.page);
        saved = await currentState(f.page);
        assert.deepEqual(saved.projects, []);
        for (const original of seed.movements) assert.deepEqual(saved.movements.find(m => m.id === original.id), { ...original, projectId: '' });
        assert.deepEqual(saved.transfers, [{ ...seed.transfers[0], projectId: '' }]);
        const preserved = saved.movements.filter(m => m.preservedProjectId === project.id);
        assert.equal(preserved.length, 1);
        assert.equal(preserved[0].amount, 40);
        assert.equal(preserved[0].type, 'ingreso');
        assert.equal(preserved[0].projectId, '');
        assert.equal(saved.movements.length, seed.movements.length + 1);
        assert.equal(await f.page.evaluate(() => totalWorkAvailable()), 30);
        assert.equal(await f.page.evaluate(() => personalBalance()), 10);
        assert.deepEqual(f.errors, []);
      } finally { await f.context.close(); }
    });
    await test('Painting assistant starts collapsed, adds zero-price materials, and generated materials remain editable after saving', async () => {
      const f = await fixture(browser, origin, { mobile: true });
      try {
        await login(f.page);
        await navigate(f.page, 'projects');
        await f.page.locator('#newProject').click();
        await f.page.locator('#budgetDialog').waitFor({ state: 'visible' });
        await f.page.locator('#workAssistant').waitFor({ state: 'visible' });
        assert.equal(await f.page.locator('#workAssistant').evaluate(details => details.open), false);
        await f.page.locator('#budgetName').fill('Pintura con asistente');
        await f.page.locator('#workAssistant > summary').click();
        await f.page.locator('#waPaintArea').fill('20');
        await f.page.locator('#waPaintCondition').selectOption('good');
        await f.page.locator('#waCalcPaint').click();
        await f.page.locator('#waPaintResult [data-wa-add="paint"]').click();
        const rows = f.page.locator('#budgetItems .budget-item');
        const count = await rows.count();
        assert.ok(count > 1);
        assert.deepEqual(await f.page.locator('#budgetItems .bi-price').evaluateAll(inputs => inputs.map(input => Number(input.value))), Array(count).fill(0));
        await rows.first().locator('summary').click();
        await rows.first().locator('.bi-name').fill('Pintura lavable revisada');
        await rows.first().locator('.bi-price').fill('7.50');
        await f.page.locator('#budgetForm button[type="submit"]').click();
        await synced(f.page);
        await f.page.locator('#budgetDetail [data-budget-action="materials"]').click();
        assert.equal(await f.page.locator('#workAssistant').evaluate(details => details.open), false);
        assert.equal(await rows.count(), count);
        assert.equal(await rows.first().locator('.bi-name').inputValue(), 'Pintura lavable revisada');
        assert.equal(await rows.first().locator('.bi-price').inputValue(), '7.5');
        await f.page.locator('#budgetForm button[type="submit"]').click();
        await synced(f.page);
        const saved = await currentState(f.page);
        assert.equal(saved.budgets.length, 1);
        assert.equal(saved.budgets[0].items.length, count);
        assert.equal(saved.budgets[0].items[0].unitPrice, 7.5);
        assert.deepEqual(f.errors, []);
      } finally { await f.context.close(); }
    });
    await test('Legacy project requires explicit collection review; payment edits, deletion and overpayment remain consistent', async () => {
      const legacyProject = sampleProject('legacy-project', 'Proyecto anterior', { paymentTracking: undefined, legacyCollected: undefined });
      const oldIncome = { id: 'old-extra', type: 'ingreso', amount: 15, date: '2026-09-12', category: 'Otros', concept: 'Extra antiguo', projectId: legacyProject.id, projectCost: 'no' };
      const f = await fixture(browser, origin, { remote: { [OWNER_A]: state(OWNER_A, { projects: [legacyProject], movements: [oldIncome] }) } });
      try {
        await login(f.page);
        await navigate(f.page, 'projects');
        await f.page.locator('#projectList').getByRole('button', { name: 'Ver', exact: true }).click();
        assert.ok((await f.page.locator('#projectDetail').textContent()).includes('Revisa los cobros anteriores'));
        await f.page.locator('#projectDetail [data-project-action="payment"]').click();
        assert.equal(await f.page.locator('#paymentLegacyWrap').isVisible(), true);
        await f.page.locator('#paymentAmount').fill('30');
        await f.page.locator('#paymentForm button[type="submit"]').click();
        assert.equal(await f.page.locator('#paymentDialog').isVisible(), true);
        assert.equal((await currentState(f.page)).movements.length, 1, 'No assumption is saved without reviewing the legacy amount');
        await f.page.locator('#paymentLegacyChoice').selectOption('agreed');
        await f.page.locator('#paymentForm button[type="submit"]').click();
        await synced(f.page);
        assert.equal(await projectMetric(f.page, 'Acordado + extras'), 115);
        assert.equal(await projectMetric(f.page, 'Cobrado'), 45);
        assert.equal(await projectMetric(f.page, 'Pendiente de cobrar'), 70);
        let saved = await currentState(f.page);
        assert.equal(saved.projects[0].legacyCollected, 0);
        assert.equal(saved.projects[0].paymentTracking, true);
        assert.deepEqual(saved.movements.find(m => m.id === oldIncome.id), oldIncome);
        const payment = saved.movements.find(m => m.incomeKind === 'payment');
        await f.page.locator('#projectDetail summary').filter({ hasText: 'Abonos e ingresos' }).click();
        await f.page.locator(`#projectDetail [data-edit-movement="${payment.id}"]`).click();
        await f.page.locator('#paymentAmount').fill('40');
        await f.page.locator('#paymentForm button[type=submit]').click();
        await synced(f.page);
        assert.equal(await projectMetric(f.page, 'Pendiente de cobrar'), 60);
        assert.equal((await currentState(f.page)).movements.length, 2);
        await f.page.locator('#projectDetail summary').filter({ hasText: 'Abonos e ingresos' }).click();
        await f.page.locator(`#projectDetail [data-delete-movement="${payment.id}"]`).click();
        await synced(f.page);
        assert.equal(await projectMetric(f.page, 'Cobrado'), 15);
        assert.equal(await projectMetric(f.page, 'Pendiente de cobrar'), 100);
        await addPaymentUI(f.page, 100, 'Liquidación revisada');
        await addPaymentUI(f.page, 10, 'Abono por encima del pendiente');
        assert.equal(await projectMetric(f.page, 'Pendiente de cobrar'), 0);
        assert.equal(await projectMetric(f.page, 'Cobrado'), 125);
        assert.ok((await f.page.locator('#projectDetail').textContent()).includes('cobrados por encima del importe acordado'));
        saved = await currentState(f.page);
        assert.deepEqual(saved.movements.find(m => m.id === oldIncome.id), oldIncome);
        assert.deepEqual(f.errors, []);
      } finally { await f.context.close(); }
    });
    for (const originalType of ['gasto', 'ingreso']) await test(`Editing an existing legacy ${originalType} into a payment requires review and preserves the same movement ID`, async () => {
      const project = sampleProject('legacy-conversion', 'Proyecto por revisar', { paymentTracking: undefined, legacyCollected: undefined });
      const original = {
        id: 'existing-movement', type: originalType, amount: 30, date: '2026-09-12',
        category: originalType === 'gasto' ? 'Herramientas' : 'Otros', concept: 'Movimiento por corregir',
        projectId: project.id, projectCost: originalType === 'gasto' ? 'si' : 'no',
        ...(originalType === 'gasto' ? { investment: true, plannedItemId: project.plannedItems[0].id } : { incomeKind: 'extra' }),
        notes: 'Nota original conservada'
      };
      const f = await fixture(browser, origin, { remote: { [OWNER_A]: state(OWNER_A, { projects: [project], movements: [original] }) } });
      try {
        await login(f.page);
        await navigate(f.page, 'projects');
        await f.page.locator('#projectList').getByRole('button', { name: 'Ver', exact: true }).click();
        await f.page.locator('#projectDetail summary').filter({ hasText: originalType === 'gasto' ? 'Gastos y compras' : 'Abonos e ingresos' }).click();
        await f.page.locator('#projectDetail [data-edit-movement="existing-movement"]').click();
        await f.page.locator('#movementType').selectOption('ingreso');
        await f.page.locator('#movementIncomeKind').selectOption('payment');
        await f.page.locator('#saveMovement').click();
        await f.page.locator('#paymentDialog').waitFor({ state: 'visible' });
        assert.equal(await f.page.locator('#paymentMovementId').inputValue(), original.id);
        assert.equal(await f.page.locator('#paymentLegacyWrap').isVisible(), true);
        await f.page.locator('#paymentForm button[type="submit"]').click();
        assert.deepEqual((await currentState(f.page)).movements, [original], 'Existing ledger remains untouched while legacy review is missing');
        await f.page.locator('#paymentLegacyChoice').selectOption('agreed');
        await f.page.locator('#paymentForm button[type="submit"]').click();
        await synced(f.page);
        const saved = await currentState(f.page);
        assert.equal(saved.movements.length, 1);
        assert.equal(saved.movements[0].id, original.id);
        assert.equal(saved.movements[0].incomeKind, 'payment');
        assert.equal(saved.movements[0].type, 'ingreso');
        assert.equal(saved.movements[0].investment, false);
        assert.equal(saved.movements[0].plannedItemId, undefined);
        assert.equal(saved.movements[0].notes, original.notes);
        assert.equal(saved.projects[0].paymentTracking, true);
        assert.equal(saved.projects[0].legacyCollected, 0);
        assert.equal(await projectMetric(f.page, 'Acordado + extras'), 100);
        assert.equal(await projectMetric(f.page, 'Cobrado'), 30);
        assert.equal(await projectMetric(f.page, 'Pendiente de cobrar'), 70);
        assert.deepEqual(f.errors, []);
      } finally { await f.context.close(); }
    });
    await test('Fractional budget approval rounds agreed amount to cents and remains editable', async () => {
      const budget = { ...sampleBudget('fraction-budget', 'Presupuesto fraccionado'), items: [{ id: 'fraction-item', name: 'Fracción de material', qty: 0.25, unit: 'unidad', unitPrice: 0.33 }] };
      const f = await fixture(browser, origin, { remote: { [OWNER_A]: state(OWNER_A, { budgets: [budget] }) } });
      try {
        await login(f.page);
        await navigate(f.page, 'projects');
        await f.page.locator('#budgetList [data-budget-action="show"]').click();
        await f.page.locator('#budgetDetail [data-budget-action="base"]').click();
        await synced(f.page);
        assert.equal((await currentState(f.page)).projects[0].revenue, 25.08);
        assert.equal(await projectMetric(f.page, 'Acordado + extras'), 25.08);
        await f.page.locator('#projectDetail [data-project-action="edit"]').click();
        assert.equal(await f.page.locator('#projectAgreedAmount').inputValue(), '25.08');
        assert.equal(await f.page.locator('#projectAgreedAmount').evaluate(input => input.checkValidity()), true);
        await f.page.locator('#projectClient').fill('Cliente con importe fraccionado');
        await f.page.locator('#projectForm').getByRole('button', { name: 'Guardar', exact: true }).click();
        await f.page.locator('#projectDialog').waitFor({ state: 'hidden' });
        await synced(f.page);
        assert.equal((await currentState(f.page)).projects[0].revenue, 25.08);
        assert.equal((await currentState(f.page)).projects[0].client, 'Cliente con importe fraccionado');
        assert.deepEqual(f.errors, []);
      } finally { await f.context.close(); }
    });
    await test('Changing the project on a planned-material purchase does not attach another project material at the same index', async () => {
      const a = sampleProject('purchase-source-a', 'Origen de compra A');
      const b = sampleProject('purchase-destination-b', 'Destino de compra B');
      const f = await fixture(browser, origin, { remote: { [OWNER_A]: state(OWNER_A, { projects: [a, b] }) } });
      try {
        await login(f.page);
        await navigate(f.page, 'projects');
        await f.page.locator('#projectList .project').filter({ hasText: a.name }).getByRole('button', { name: 'Ver', exact: true }).click();
        await f.page.locator('#projectDetail [data-buy-item="0"]').click();
        await f.page.locator('#movementProject').selectOption(b.id);
        await f.page.locator('#saveMovement').click();
        await synced(f.page);
        const saved = await currentState(f.page);
        assert.equal(saved.movements.length, 1);
        assert.equal(saved.movements[0].projectId, b.id);
        assert.equal(saved.movements[0].plannedItemId, undefined);
        assert.equal(saved.projects[0].plannedItems[0].id, a.plannedItems[0].id);
        assert.equal(saved.projects[1].plannedItems[0].id, b.plannedItems[0].id);
        assert.equal(await projectMetric(f.page, 'Costes reales del proyecto'), 0);
        assert.deepEqual(f.errors, []);
      } finally { await f.context.close(); }
    });
    await test('Zero vehicle values and custom material units survive budget conversion and project editing', async () => {
      const budget = {
        ...sampleBudget('zero-budget', 'Presupuesto sin combustible'), distanceKm: 100, consumption: 0, fuelPrice: 0,
        items: [{ id: 'custom-project-item', name: 'Material en caja', qty: 2, unit: 'caja', unitPrice: 10 }]
      };
      const f = await fixture(browser, origin, { remote: { [OWNER_A]: state(OWNER_A, { budgets: [budget] }) } });
      try {
        await login(f.page);
        await navigate(f.page, 'projects');
        await f.page.locator('#budgetList [data-budget-action="show"]').click();
        await f.page.locator('#budgetDetail [data-budget-action="recommended"]').click();
        await synced(f.page);
        let saved = (await currentState(f.page)).projects[0];
        assert.equal(saved.consumption, 0);
        assert.equal(saved.fuelPrice, 0);
        assert.equal(saved.plannedItems[0].unit, 'caja');
        await f.page.locator('#projectDetail [data-project-action="materials"]').click();
        assert.equal(await f.page.locator('#projectConsumption').inputValue(), '0');
        assert.equal(await f.page.locator('#projectFuelPrice').inputValue(), '0');
        assert.equal(await f.page.locator('#projectPlannedItems .pi-unit').inputValue(), 'caja');
        await f.page.locator('#projectClient').fill('Cliente con consumo cero');
        await f.page.locator('#projectForm').getByRole('button', { name: 'Guardar', exact: true }).click();
        await synced(f.page);
        saved = (await currentState(f.page)).projects[0];
        assert.equal(saved.consumption, 0);
        assert.equal(saved.fuelPrice, 0);
        assert.equal(saved.plannedItems[0].unit, 'caja');
        assert.equal(saved.plannedItems[0].id, 'custom-project-item');
        assert.deepEqual(f.errors, []);
      } finally { await f.context.close(); }
    });
    await test('Project lifecycle: payments, actual material costs, retained metadata, tool investment and cash-limited transfer (mobile)', async () => {
      const f = await fixture(browser, origin, { mobile: true });
      try {
        await login(f.page);
        await createBudgetUI(f.page);
        await f.page.locator('#budgetDetail [data-budget-action="base"]').click();
        await f.page.locator('#projectDetailDialog').waitFor({ state: 'visible' });
        await synced(f.page);
        let saved = await currentState(f.page);
        const projectId = saved.projects[0].id;
        const budgetId = saved.budgets[0].id;
        const itemId = saved.projects[0].plannedItems[0].id;
        assert.equal(saved.projects[0].paymentTracking, true);
        assert.equal(saved.projects[0].revenue, 81);
        assert.equal(await projectMetric(f.page, 'Cobrado'), 0);
        assert.equal(await projectMetric(f.page, 'Pendiente de cobrar'), 81);
        await addPaymentUI(f.page, 20, 'Anticipo');
        assert.equal(await projectMetric(f.page, 'Cobrado'), 20);
        assert.equal(await projectMetric(f.page, 'Pendiente de cobrar'), 61);
        await addPaymentUI(f.page, 30, 'Segundo abono');
        assert.equal(await projectMetric(f.page, 'Acordado + extras'), 81, 'Payments must not increase agreed revenue');
        assert.equal(await projectMetric(f.page, 'Cobrado'), 50);
        assert.equal(await projectMetric(f.page, 'Pendiente de cobrar'), 31);
        await addPaymentUI(f.page, 31, 'Pago final');
        assert.equal(await projectMetric(f.page, 'Pendiente de cobrar'), 0);
        assert.equal(await projectMetric(f.page, 'Cobrado'), 81);
        await f.page.locator('#projectDetail [data-buy-item="0"]').click();
        assert.equal(await f.page.locator('#movementAmount').inputValue(), '25.00');
        await f.page.locator('#saveMovement').click();
        await f.page.locator('#projectDetailDialog').waitFor({ state: 'visible' });
        await synced(f.page);
        assert.equal(await projectMetric(f.page, 'Costes reales del proyecto'), 25);
        assert.equal(await projectMetric(f.page, 'Margen con costes reales'), 56);
        assert.equal(await projectMetric(f.page, 'Caja del proyecto'), 56);
        saved = await currentState(f.page);
        assert.equal(saved.movements.filter(m => m.plannedItemId === itemId).length, 1, 'Material purchase recorded exactly once');
        assert.equal(saved.movements.find(m => m.plannedItemId === itemId).amount, 25);
        await f.page.screenshot({ path: path.join(ARTIFACTS, 'project-finances-mobile.png'), fullPage: true });
        assert.equal(await f.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
        await f.page.locator('#projectDetail').getByRole('button', { name: 'Finalizar proyecto', exact: true }).click();
        await f.page.locator('#finishProjectHours').fill('2');
        await f.page.locator('#finishProjectDays').fill('1');
        await f.page.locator('#finishProjectNotes').fill('Finalizado y revisado');
        await f.page.locator('#finishProjectForm').getByRole('button', { name: 'Finalizar y calcular' }).click();
        await synced(f.page);
        assert.equal(await f.page.locator('#projectList .project').count(),0);
        await f.page.locator('#finishedProjectList').getByRole('button', { name: 'Ver', exact: true }).click();
        await f.page.locator('#projectDetail [data-project-action="materials"]').click();
        await f.page.locator('#projectClient').fill('Cliente editado después de finalizar');
        await f.page.locator('#projectPlannedItems .pi-qty').first().fill('3');
        await f.page.locator('#projectPlannedItems .pi-price').first().fill('9');
        await f.page.locator('#projectForm').getByRole('button', { name: 'Guardar', exact: true }).click();
        await synced(f.page);
        saved = await currentState(f.page);
        const project = saved.projects[0];
        assert.equal(project.budgetId, budgetId);
        assert.equal(project.finalNotes, 'Finalizado y revisado');
        assert.equal(project.actualDays, 1);
        assert.equal(project.actualHours, 2);
        assert.equal(project.status, 'finalizado');
        assert.equal(project.plannedItems[0].id, itemId);
        assert.equal(project.estimatedOtherCosts, 33);
        assert.equal(await projectMetric(f.page, 'Costes reales del proyecto'), 25, 'Editing planned materials must not add another actual cost');
        await f.page.locator('#projectDetailDialog').getByRole('button', { name: 'Cerrar', exact: true }).first().click();
        await navigate(f.page, 'movements');
        await f.page.locator('#investmentsSection > summary').click();
        await f.page.locator('#newInvestment').click();
        assert.equal(await f.page.locator('#movementInvestment').isChecked(), true);
        assert.equal(await f.page.locator('#movementProjectCost').inputValue(), 'no');
        await f.page.locator('#movementAmount').fill('10');
        await f.page.locator('#movementConcept').fill('Taladro de prueba');
        await f.page.locator('#saveMovement').click();
        await synced(f.page);
        saved = await currentState(f.page);
        const tool = saved.movements.find(m => m.investment);
        assert.equal(tool.projectId, '', 'Tool defaults to general business investment');
        assert.equal(tool.amount, 10);
        assert.equal(await f.page.evaluate(() => totalWorkAvailable()), 46);
        await f.page.locator('#investmentList [data-investment-edit]').click();
        await f.page.locator('#movementAmount').fill('12');
        await f.page.locator('#saveMovement').click();
        await synced(f.page);
        assert.equal((await currentState(f.page)).movements.filter(m => m.investment).length, 1);
        assert.equal(await f.page.evaluate(() => totalWorkAvailable()), 44);
        await f.page.screenshot({ path: path.join(ARTIFACTS, 'investments-mobile.png'), fullPage: true });
        await navigate(f.page, 'personal');
        await f.page.locator('#newTransfer').click();
        await f.page.locator('#transferProject').selectOption(projectId);
        await f.page.locator('#transferAmount').fill('50');
        await f.page.locator('#transferForm').getByRole('button', { name: 'Transferir', exact: true }).click();
        assert.equal(await f.page.locator('#transferDialog').isVisible(), true);
        assert.equal((await currentState(f.page)).transfers.length, 0, 'General investment limits withdrawals even when project cash is higher');
        await f.page.locator('#transferAmount').fill('44');
        await f.page.locator('#transferForm').getByRole('button', { name: 'Transferir', exact: true }).click();
        await synced(f.page);
        assert.equal(await f.page.evaluate(() => totalWorkAvailable()), 0);
        assert.equal(await f.page.evaluate(() => personalBalance()), 44);
        await f.page.reload({ waitUntil: 'load' });
        await f.page.waitForFunction(() => document.querySelector('#gateStatus').textContent.includes('Inicia sesión'));
        await login(f.page);
        saved = await currentState(f.page);
        assert.equal(saved.movements.filter(m => m.incomeKind === 'payment').length, 3);
        assert.equal(saved.movements.find(m => m.id === tool.id).amount, 12);
        assert.equal(saved.transfers[0].amount, 44);
        assert.equal(saved.projects[0].budgetId, budgetId);
        assert.equal(await f.page.evaluate(() => totalWorkAvailable()), 0);
        assert.deepEqual(f.errors, []);
      } finally { await f.context.close(); }
    });
    await test('Collapsed sections, fixed labor plus materials, automatic approval, archived PDF, finish and delete (mobile)', async () => {
      const f=await fixture(browser,origin,{mobile:true});
      try{
        await login(f.page);
        await f.page.locator('[data-view="projects"]').first().click();
        for(const id of ['budgetsSection','activeProjectsSection','finishedProjectsSection']){
          assert.equal(await f.page.locator('#'+id).evaluate(d=>d.open),false);
          await f.page.locator('#'+id+' > summary').click();
          assert.equal(await f.page.locator('#'+id).evaluate(d=>d.open),true);
          await f.page.locator('#'+id+' > summary').click();
        }
        await f.page.screenshot({path:path.join(ARTIFACTS,'sections-mobile.png'),fullPage:true});
        await f.page.locator('#newProject').click();
        await f.page.locator('#budgetName').fill('Reforma de cocina');
        await f.page.locator('#budgetClient').fill('Cliente ficticio');
        const jobs='Instalación de pica\nTrabajo de fontanería\nInstalación de cerámica\nAcabado final\nInstalación de puertas';
        await f.page.locator('#budgetWorkDescription').fill(jobs);
        await f.page.locator('#budgetLaborMode').selectOption('fixed');
        await f.page.locator('#budgetLaborAmount').fill('700');
        await f.page.locator('#budgetTimeUnit').selectOption('dias');
        await f.page.locator('#budgetTimeQty').fill('3');
        await f.page.locator('#budgetContingency').fill('0');
        assert.equal(await f.page.locator('#budgetHourlyRate').isVisible(),false);
        await f.page.locator('#addBudgetItem').click();
        const row=f.page.locator('#budgetItems .budget-item');
        await row.locator('.bi-name').fill('Pica y conexiones');
        await row.locator('.bi-qty').fill('2');await row.locator('.bi-price').fill('40');
        await row.locator('.bi-done').click();
        assert.equal(await row.locator('.bi-price').isVisible(),false);
        assert.equal(await row.locator('.bi-title').textContent(),'Pica y conexiones');
        const total=f.page.locator('#budgetTotals');
        assert.match(await total.innerText(),/700,00/);assert.match(await total.innerText(),/780,00/);
        await f.page.locator('#budgetForm button[type="submit"]').click();await synced(f.page);
        const saved=(await currentState(f.page)).budgets[0];assert.equal(saved.workDescription,jobs);
        const downloadPromise=f.page.waitForEvent('download');
        await f.page.locator('#budgetDetail [data-budget-action="pdf"]').click();
        const download=await downloadPromise;
        const pdfPath=path.join(ARTIFACTS,'presupuesto-ejemplo.pdf');await download.saveAs(pdfPath);
        const {PDFDocument}=require('../vendor/pdf-lib-1.17.1.min.js');
        assert.equal((await PDFDocument.load(fs.readFileSync(pdfPath))).getPageCount(),1);
        assert.match(download.suggestedFilename(),/Reforma de cocina\.pdf$/);
        await f.page.locator('#budgetDetail [data-budget-action="edit"]').click();
        assert.equal(await row.locator('.bi-price').isVisible(),false);
        await f.page.locator('#budgetStatus').selectOption('aprobado');
        await f.page.locator('#budgetForm button[type="submit"]').click();await synced(f.page);
        let p=(await currentState(f.page)).projects[0];
        assert.equal(p.revenue,780);assert.equal(p.estimatedOtherCosts,80);assert.equal(p.estimatedHours,24);
        await f.page.locator('#projectDetail [data-project-action="materials"]').click();
        assert.equal(await f.page.locator('#projectFixedLabor').inputValue(),'700');
        assert.equal(await f.page.locator('#projectTargetHourlyRate').isVisible(),false);
        assert.match(await f.page.locator('#budgetRecommendation').innerText(),/780,00/);
        await f.page.locator('#projectPlannedItems .pi-price').fill('45');
        assert.match(await f.page.locator('#budgetRecommendation').innerText(),/790,00/);
        await f.page.locator('#projectForm').getByRole('button',{name:'Guardar',exact:true}).click();await synced(f.page);
        p=(await currentState(f.page)).projects[0];assert.equal(p.laborAmount,700);assert.equal(p.revenue,780);
        assert.equal(await f.page.locator('#budgetList .budget-row').count(),0);
        assert.equal(await f.page.locator('#projectList .project').count(),1);
        await f.page.locator('#projectDetail [data-project-action="quote"]').click();
        await f.page.locator('#budgetDetail [data-budget-action="edit"]').click();
        await f.page.locator('#budgetLaborAmount').fill('950');
        await f.page.locator('#budgetForm button[type="submit"]').click();await synced(f.page);
        await f.page.locator('#budgetDetail [data-budget-action="project"]').click();
        assert.equal((await currentState(f.page)).projects.length,1);
        await f.page.evaluate(()=>{const original=MoiBudgetPdf.download;MoiBudgetPdf={...MoiBudgetPdf,download:(b,s,o)=>{window.__exportQuote={b,s,o};return original(b,s,o);}};});
        const approvedDownload=f.page.waitForEvent('download');
        await f.page.locator('#projectDetail [data-project-action="pdf"]').click();
        await (await approvedDownload).saveAs(path.join(ARTIFACTS,'presupuesto-aprobado.pdf'));
        assert.equal(await f.page.evaluate(()=>__exportQuote.b.laborAmount),700);
        await f.page.locator('#projectDetail').getByRole('button',{name:'Finalizar proyecto',exact:true}).click();
        await f.page.locator('#finishProjectHours').fill('24');
        await f.page.locator('#finishProjectForm').getByRole('button',{name:'Finalizar y calcular'}).click();await synced(f.page);
        assert.equal(await f.page.locator('#projectList .project').count(),0);
        assert.equal(await f.page.locator('#finishedProjectList .project').count(),1);
        await f.page.screenshot({path:path.join(ARTIFACTS,'finished-mobile.png'),fullPage:true});
        await f.page.locator('#finishedProjectList').getByRole('button',{name:'Eliminar',exact:true}).click();await synced(f.page);
        assert.equal((await currentState(f.page)).projects.length,0);
        // Deleting a project keeps its recoverable original quote accessible.
        if(!(await f.page.locator('#budgetsSection').evaluate(d=>d.open)))await f.page.locator('#budgetsSection > summary').click();
        await f.page.locator('#budgetList [data-budget-action="delete"]').click();await synced(f.page);
        assert.equal((await currentState(f.page)).budgets.length,0);
        assert.deepEqual(f.errors,[]);
      }finally{await f.context.close();}
    });
    for(const mobile of [false,true])await test(`Personalized project document edits quantities, preserves original/cash and exports work (${mobile?'mobile':'desktop'})`,async()=>{
      const b={...sampleBudget('styled-budget','Cambio de bañera por plato de ducha'),laborMode:'fixed',laborAmount:300,items:[{id:'plate',name:'Plato de ducha',qty:1,unit:'unidad',unitPrice:150}],workDescription:'Instalación de plato de ducha',contingencyPct:10,status:'aprobado'};
      const current={...clone(b),laborAmount:500};
      const p=sampleProject('styled-project',b.name,{budgetId:b.id,budgetSnapshot:clone(b),currentBudgetSnapshot:current,budgetSettings:{extraKmCost:0},agreedBudgetMode:'base',revenue:650,status:'finalizado',end:'2026-11-30',actualHours:16,plannedItems:clone(b.items),estimatedOtherCosts:150});
      const payment={id:'advance',type:'ingreso',incomeKind:'payment',amount:100,date:'2026-11-30',projectId:p.id,concept:'Anticipo',projectCost:'no'};
      const purchase={id:'purchase',type:'gasto',amount:150,date:'2026-11-30',projectId:p.id,plannedItemId:'plate',concept:'Compra plato',projectCost:'si'};
      const f=await fixture(browser,origin,{mobile,remote:{[OWNER_A]:state(OWNER_A,{projects:[p],budgets:[b],movements:[payment,purchase]})}});
      try{
        await login(f.page);await f.page.evaluate(()=>showProject('styled-project'));
        await f.page.locator('[data-project-action="edit-document"]').click();
        assert.equal(await f.page.locator('#budgetLaborAmount').inputValue(),'500');
        await f.page.locator('#budgetItems summary').first().click();
        await f.page.locator('.bi-qty').fill('1.25');await f.page.locator('.bi-price').fill('180');
        await f.page.locator('#budgetPdfDetails > summary').click();
        await f.page.locator('#budgetPdfPreset').selectOption('acabados');
        await f.page.locator('#budgetPdfService').fill('Renovación de baños');
        await f.page.locator('#budgetPdfAccent').fill('#ffffff');await f.page.locator('#budgetPdfSecondary').fill('#b56640');
        await f.page.locator('#budgetPdfType').selectOption('work');
        await f.page.locator('#budgetPdfReference').fill('TR-TEST-001');
        assert.equal(await f.page.locator('#budgetPdfPreviewTitle').innerText(),'TRABAJO REALIZADO');
        assert.match(await f.page.locator('#budgetPdfPreviewTotal').innerText(),/725,00/);
        assert.equal(await f.page.locator('#budgetPdfPreview').evaluate(el=>getComputedStyle(el).color),'rgb(0, 0, 0)');
        const draft=f.page.waitForEvent('download');await f.page.locator('#budgetPdfDownloadPreview').click();
        const preview=await draft;assert.match(preview.suggestedFilename(),/^Trabajo-realizado-/);
        assert.equal(await f.page.locator('#budgetDialog').evaluate(el=>el.open),true);
        assert.deepEqual((await currentState(f.page)).projects[0],p,'preview does not save');
        await f.page.screenshot({path:path.join(ARTIFACTS,`document-style-${mobile?'mobile':'desktop'}.png`),fullPage:true});
        if(mobile)assert.equal(await f.page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
        await f.page.locator('#budgetForm button[type="submit"]').click();await synced(f.page);
        let saved=await currentState(f.page),updated=saved.projects[0];
        assert.equal(updated.revenue,725);assert.equal(updated.currentBudgetSnapshot.laborAmount,500);assert.equal(updated.currentBudgetSnapshot.items[0].qty,1.25);
        assert.equal(updated.currentBudgetSnapshot.pdfStyle.font,'classic');assert.equal(updated.currentBudgetSnapshot.pdfStyle.service,'Renovación de baños');
        assert.deepEqual(updated.budgetSnapshot,b);assert.deepEqual(saved.budgets,[b]);assert.deepEqual(saved.movements,[payment,purchase]);
        assert.equal(updated.estimatedOtherCosts,225);assert.equal(updated.quoteRevisions.length,1);
        const work=f.page.waitForEvent('download');await f.page.locator('[data-project-action="work-pdf"]').click();await (await work).saveAs(path.join(ARTIFACTS,`trabajo-${mobile?'mobile':'desktop'}.pdf`));
        const original=f.page.waitForEvent('download');await f.page.locator('[data-project-action="original-pdf"]').click();await (await original).saveAs(path.join(ARTIFACTS,`styled-original-${mobile?'mobile':'desktop'}.pdf`));
        await f.page.reload({waitUntil:'load'});await f.page.waitForFunction(()=>document.querySelector('#gateStatus').textContent.includes('Inicia sesión'));await login(f.page);
        await f.page.evaluate(()=>showProject('styled-project'));await f.page.locator('[data-project-action="edit-document"]').click();
        assert.equal(await f.page.locator('#budgetPdfFont').inputValue(),'classic');assert.equal(await f.page.locator('#budgetPdfReference').inputValue(),'TR-TEST-001');
        assert.equal(await f.page.locator('.bi-qty').inputValue(),'1.25');
        await f.page.locator('#budgetLaborAmount').fill('999');await f.page.locator('#budgetForm').getByRole('button',{name:'Cancelar',exact:true}).click();
        assert.equal((await currentState(f.page)).projects[0].revenue,725);assert.deepEqual(f.errors,[]);
      }finally{await f.context.close();}
    });

    for(const mobile of [false,true])await test(`Receipt request, received advance and outgoing payment preserve accounting (${mobile?'mobile':'desktop'})`,async()=>{
      const p=sampleProject('receipt-project','Reforma de prueba',{revenue:825});
      const expense={id:'receipt-expense',projectId:p.id,type:'gasto',amount:20,date:'2026-12-07',concept:'Compra de prueba',projectCost:'si'};
      const f=await fixture(browser,origin,{mobile,remote:{[OWNER_A]:state(OWNER_A,{projects:[p],movements:[expense]})}});
      try{
        await login(f.page);await f.page.evaluate(()=>showProject('receipt-project'));
        await f.page.locator('[data-project-action="receipt"]').click();
        await f.page.locator('#receiptIssuerName').fill('Profesional de prueba');await f.page.locator('#receiptIssuerTax').fill('ID-FICTICIO');
        await f.page.locator('#receiptAmount').fill('325');await f.page.locator('#receiptDate').fill('2026-12-07');
        await f.page.locator('#receiptReference').fill('ANT-TEST');await f.page.locator('#receiptConcept').fill('Adelanto para materiales');
        await f.page.locator('#receiptBankDetails > summary').click();await f.page.locator('#receiptBankHolder').fill('Profesional de prueba');
        await f.page.locator('#receiptIban').fill('ES8200000000000000000001');await f.page.locator('#receiptDownload').click();
        assert.match(await f.page.locator('#receiptError').innerText(),/IBAN/);assert.equal((await currentState(f.page)).projects[0].paymentDocuments,undefined);
        await f.page.locator('#receiptIban').fill('ES82 0000 0000 0000 0000 0000');await f.page.locator('#receiptRemember').check();
        const requested=f.page.waitForEvent('download');await f.page.locator('#receiptDownload').click();await (await requested).saveAs(path.join(ARTIFACTS,`receipt-request-${mobile?'mobile':'desktop'}.pdf`));await synced(f.page);
        let saved=await currentState(f.page);assert.deepEqual(saved.movements,[expense]);assert.equal(saved.projects[0].revenue,825);assert.equal(saved.settings.receiptProfile.bank.iban,'ES8200000000000000000000');
        await f.page.locator('#receiptClose').click();await f.page.locator('[data-project-action="payment"]').click();
        await f.page.locator('#paymentAmount').fill('325');await f.page.locator('#paymentDate').fill('2026-12-07');await f.page.locator('#paymentConcept').fill('Adelanto recibido');
        await f.page.locator('#paymentSaveReceipt').click();await synced(f.page);
        assert.equal(await f.page.locator('#receiptKind').inputValue(),'received');assert.equal(await f.page.locator('#receiptAmount').inputValue(),'325');
        assert.equal(await f.page.locator('#receiptAmount').getAttribute('readonly'),'');assert.equal(await f.page.locator('#receiptIssuerName').inputValue(),'Profesional de prueba');
        const received=f.page.waitForEvent('download');await f.page.locator('#receiptDownload').click();await (await received).saveAs(path.join(ARTIFACTS,`receipt-received-${mobile?'mobile':'desktop'}.pdf`));await synced(f.page);
        saved=await currentState(f.page);const documents=saved.projects[0].paymentDocuments;assert.equal(documents.length,2);assert.equal(saved.movements.length,2);assert.equal(saved.projects[0].revenue,825);
        const repeated=f.page.waitForEvent('download');await f.page.locator('#receiptDownload').click();await repeated;await synced(f.page);
        assert.equal((await currentState(f.page)).movements.length,2);assert.equal((await currentState(f.page)).projects[0].paymentDocuments.length,2);
        await f.page.locator('#receiptSaved').selectOption('');await f.page.locator('#receiptKind').selectOption('paid');
        await f.page.locator('#receiptSource').selectOption('receipt-expense');await f.page.locator('#receiptClientName').fill('Proveedor de prueba');
        assert.equal(await f.page.locator('#receiptIban').inputValue(),'');assert.equal(await f.page.locator('#receiptAmount').inputValue(),'20');
        const paid=f.page.waitForEvent('download');await f.page.locator('#receiptDownload').click();await paid;await synced(f.page);
        assert.equal((await currentState(f.page)).projects[0].paymentDocuments.length,3);assert.equal((await currentState(f.page)).movements.length,2);
        await f.page.locator('#receiptClose').click();await f.page.reload({waitUntil:'load'});await f.page.waitForFunction(()=>document.querySelector('#gateStatus').textContent.includes('Inicia sesión'));await login(f.page);
        await f.page.evaluate(()=>showProject('receipt-project'));await f.page.locator('[data-project-action="receipt"]').click();
        assert.equal(await f.page.locator('#receiptSaved option').count(),4);await f.page.locator('#receiptSaved').selectOption(documents.find(d=>d.kind==='received').id);
        assert.equal(await f.page.locator('#receiptAmount').inputValue(),'325');assert.equal(await f.page.locator('#receiptIban').inputValue(),'ES8200000000000000000000');
        await f.page.locator('#receiptBankDetails > summary').click();await f.page.screenshot({path:path.join(ARTIFACTS,`receipt-form-${mobile?'mobile':'desktop'}.png`),fullPage:true});
        if(mobile)assert.equal(await f.page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
        assert.deepEqual(f.errors,[]);
      }finally{await f.context.close();}
    });
    await test('Receipt from unsaved budget returns to draft without losing changes or creating payments',async()=>{
      const f=await fixture(browser,origin,{mobile:true});
      try{
        await login(f.page);await f.page.evaluate(()=>openBudget());await f.page.locator('#budgetName').fill('Borrador con adelanto');await f.page.locator('#budgetClient').fill('Cliente ficticio');
        await f.page.locator('#budgetPdfDetails > summary').click();await f.page.locator('#budgetPdfReceipt').click();
        await f.page.locator('#receiptAmount').fill('50');await f.page.locator('#receiptDate').fill('2026-12-07');
        const dl=f.page.waitForEvent('download');await f.page.locator('#receiptDownload').click();await dl;
        assert.equal((await currentState(f.page)).budgets.length,0);await f.page.locator('#receiptClose').click();
        assert.equal(await f.page.locator('#budgetName').inputValue(),'Borrador con adelanto');
        await f.page.locator('#budgetForm button[type="submit"]').click();await synced(f.page);
        const saved=await currentState(f.page);assert.equal(saved.budgets[0].paymentDocuments.length,1);assert.equal(saved.movements.length,0);
        await f.page.evaluate(id=>createProjectFromBudget(id,'base'),saved.budgets[0].id);await synced(f.page);assert.deepEqual((await currentState(f.page)).projects[0].paymentDocuments,saved.budgets[0].paymentDocuments);
        assert.deepEqual(f.errors,[]);
      }finally{await f.context.close();}
    });

    await test('PDF library failure can be retried without modifying the budget',async()=>{
      const b=sampleBudget('pdf-retry','Prueba de descarga');
      const f=await fixture(browser,origin,{remote:{[OWNER_A]:state(OWNER_A,{budgets:[b]})}});
      try{
        await login(f.page);await navigate(f.page,'projects');
        await f.page.locator('#budgetList [data-budget-action="show"]').click();
        let loads=0;
        await f.page.route('**/vendor/pdf-lib-1.17.1.min.js',route=>++loads===1?route.abort():route.continue());
        const button=f.page.locator('#budgetDetail [data-budget-action="pdf"]');
        const alert=f.page.waitForEvent('dialog');await button.click();assert.match((await alert).message(),/No se pudo generar/);
        await f.page.waitForFunction(()=>!document.querySelector('#budgetDetail [data-budget-action="pdf"]').disabled);
        const retry=f.page.waitForEvent('download');await button.click();await retry;
        assert.equal(loads,2);assert.deepEqual((await currentState(f.page)).budgets[0],b);assert.deepEqual(f.errors,[]);
      }finally{await f.context.close();}
    });
    for(const mobile of [false,true])await test(`Labor revision to 500 preserves materials, receipts, original PDF and history (${mobile?'mobile':'desktop'})`,async()=>{
      const b={...sampleBudget('labor-budget','Cambio de bañera por plato de ducha'),timeQty:12,hourlyRate:25,items:[{id:'plate',name:'Plato de ducha',qty:1,unit:'unidad',unitPrice:150}],workDescription:'Retirada de bañera\nInstalación de plato de ducha',status:'aprobado'};
      const p=sampleProject('labor-project',b.name,{budgetId:b.id,budgetSnapshot:clone(b),budgetSettings:{extraKmCost:0},agreedBudgetMode:'base',revenue:450,plannedItems:clone(b.items),estimatedOtherCosts:150});
      const payment={id:'advance',type:'ingreso',incomeKind:'payment',amount:100,date:'2026-10-04',projectId:p.id,concept:'Anticipo',projectCost:'no'};
      const f=await fixture(browser,origin,{mobile,remote:{[OWNER_A]:state(OWNER_A,{projects:[p],budgets:[b],movements:[payment]})}});
      try{
        await login(f.page);await navigate(f.page,'projects');
        await f.page.locator('#projectList').getByRole('button',{name:'Ver',exact:true}).click();
        await f.page.locator('#projectDetail [data-project-action="quote"]').click();
        await f.page.locator('#budgetDetail [data-budget-action="labor"]').click();
        assert.equal(await f.page.locator('#laborPrevious').inputValue(),'300');
        await f.page.locator('#laborRevisionValue').fill('500');
        await f.page.locator('#laborRevisionReason').fill('Reparación adicional del desagüe');
        assert.match(await f.page.locator('#laborRevisionPreview').innerText(),/650,00/);
        assert.match(await f.page.locator('#laborRevisionPreview').innerText(),/550,00/);
        if(mobile)await f.page.screenshot({path:path.join(ARTIFACTS,'labor-revision-mobile.png'),fullPage:true});
        await f.page.locator('#laborRevisionForm button[type="submit"]').click();await synced(f.page);
        let saved=await currentState(f.page),updated=saved.projects[0];
        assert.equal(updated.revenue,650);assert.equal(updated.laborAmount,500);assert.equal(updated.laborRevisions.length,1);
        assert.deepEqual(updated.plannedItems,p.plannedItems);assert.equal(updated.estimatedOtherCosts,150);
        assert.deepEqual(saved.movements,[payment]);assert.deepEqual(updated.budgetSnapshot,b);assert.deepEqual(saved.budgets,[b]);
        assert.equal(await projectMetric(f.page,'Cobrado'),100);assert.equal(await projectMetric(f.page,'Pendiente de cobrar'),550);
        const downloaded=f.page.waitForEvent('download');await f.page.locator('#projectDetail [data-project-action="pdf"]').click();
        await (await downloaded).saveAs(path.join(ARTIFACTS,`revision-${mobile?'mobile':'desktop'}.pdf`));
        const original=f.page.waitForEvent('download');await f.page.locator('#projectDetail [data-project-action="original-pdf"]').click();
        await (await original).saveAs(path.join(ARTIFACTS,`revision-original-${mobile?'mobile':'desktop'}.pdf`));
        await f.page.locator('#projectDetail [data-project-action="labor"]').click();
        await f.page.locator('#laborRevisionMode').selectOption('extra');await f.page.locator('#laborRevisionValue').fill('50');
        await f.page.locator('#laborRevisionReason').fill('Remate adicional');
        await f.page.locator('#laborRevisionForm button[type="submit"]').click();await synced(f.page);
        assert.equal((await currentState(f.page)).projects[0].revenue,700);
        await f.page.locator('#projectDetail [data-project-action="labor"]').click();
        assert.equal(await f.page.locator('#laborPrevious').inputValue(),'550');
        await f.page.locator('#laborRevisionValue').fill('900');await f.page.locator('#laborRevisionCancel').click();
        assert.equal((await currentState(f.page)).projects[0].revenue,700);
        await f.page.reload({waitUntil:'load'});await f.page.waitForFunction(()=>document.querySelector('#gateStatus').textContent.includes('Inicia sesión'));await login(f.page);
        saved=await currentState(f.page);assert.equal(saved.projects[0].laborRevisions.length,2);assert.equal(saved.projects[0].currentBudgetSnapshot.laborAmount,550);
        assert.deepEqual(saved.movements,[payment]);assert.equal(saved.projects[0].revenue,700);
        assert.deepEqual(f.errors,[]);
      }finally{await f.context.close();}
    });
    await test('Existing budget retains zero quantity, custom units, item IDs and approval metadata when edited', async () => {
      const budget = {
        ...sampleBudget('legacy-budget', 'Materiales heredados'),
        convertedAt: '2026-08-15T00:00:00.000Z', externalReference: 'TEST-EXTERNAL-1',
        items: [{ id: 'stable-item-id', name: 'Caja sin utilizar', qty: 0, unit: 'caja', unitPrice: 0, supplier: 'Proveedor test' }]
      };
      const f = await fixture(browser, origin, { remote: { [OWNER_A]: state(OWNER_A, { budgets: [budget] }) } });
      try {
        await login(f.page);
        await navigate(f.page, 'projects');
        await f.page.locator('#budgetList [data-budget-action="edit"]').click();
        await f.page.locator('#budgetDialog').waitFor({ state: 'visible' });
        assert.equal(await f.page.locator('#budgetItems .bi-qty').inputValue(), '0');
        assert.equal(await f.page.locator('#budgetItems .bi-unit').inputValue(), 'caja');
        assert.equal(await f.page.locator('#budgetItems .bi-price').inputValue(), '0');
        assert.equal(await f.page.locator('#budgetContingency').inputValue(), '0');
        await f.page.locator('#budgetClient').fill('Cliente actualizado');
        await f.page.locator('#budgetForm button[type="submit"]').click();
        await synced(f.page);
        const saved = (await currentState(f.page)).budgets[0];
        assert.equal(saved.createdAt, budget.createdAt);
        assert.equal(saved.convertedAt, budget.convertedAt);
        assert.equal(saved.externalReference, budget.externalReference);
        assert.deepEqual(saved.items, budget.items);
        assert.deepEqual(f.errors, []);
      } finally { await f.context.close(); }
    });
    for (const mobile of [false, true]) await test(`Budget material create/edit/remove/add and repeat-save survive reload (${mobile ? 'mobile' : 'desktop'})`, async () => {
      const f = await fixture(browser, origin, { mobile });
      try {
        await login(f.page);
        await createBudgetUI(f.page);
        let saved = (await currentState(f.page)).budgets.find(b => b.name === 'Reforma de prueba');
        assert.equal(saved.items.length, 2);
        assert.equal(saved.items.reduce((sum, item) => sum + item.qty * item.unitPrice, 0), 31);
        const originalId = saved.id;
        await editBudgetUI(f.page);
        assert.equal(await f.page.locator('#budgetItems .budget-item').count(), 2);
        const first = f.page.locator('#budgetItems .budget-item').first();
        assert.equal(await first.locator('.bi-name').isVisible(),false);
        await first.locator('summary').click();
        await first.locator('.bi-name').fill('Pintura lavable');
        await first.locator('.bi-qty').fill('3');
        await first.locator('.bi-price').fill('15.75');
        await f.page.locator('#budgetItems .budget-item').last().locator('summary').click();
        await f.page.locator('#budgetItems .budget-item').last().locator('.bi-remove').click();
        await f.page.locator('#addBudgetItem').click();
        const second = f.page.locator('#budgetItems .budget-item').last();
        await second.locator('.bi-name').fill('Rodillo');
        await second.locator('.bi-qty').fill('2');
        await second.locator('.bi-price').fill('4');
        await f.page.locator('#budgetForm button[type="submit"]').click();
        await f.page.locator('#budgetDialog').waitFor({ state: 'hidden' });
        await synced(f.page);
        await editBudgetUI(f.page);
        assert.equal(await f.page.locator('#budgetItems .bi-name').first().inputValue(), 'Pintura lavable');
        assert.equal(await f.page.locator('#budgetItems .bi-price').first().inputValue(), '15.75');
        assert.equal(await f.page.locator('#budgetContingency').inputValue(), '0');
        await f.page.screenshot({ path: path.join(ARTIFACTS, `budget-edit-${mobile ? 'mobile' : 'desktop'}.png`), fullPage: true });
        if (mobile) assert.equal(await f.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, 'Mobile viewport must not scroll horizontally');
        await f.page.locator('#budgetForm button[type="submit"]').click();
        await synced(f.page);
        await f.page.reload({ waitUntil: 'load' });
        await f.page.waitForFunction(() => document.querySelector('#gateStatus').textContent.includes('Inicia sesión'));
        await login(f.page);
        await navigate(f.page, 'projects');
        await editBudgetUI(f.page);
        saved = (await currentState(f.page)).budgets.find(b => b.id === originalId);
        assert.equal((await currentState(f.page)).budgets.length, 1, 'Repeat save must update, not duplicate the budget');
        assert.deepEqual(saved.items.map(i => ({ name: i.name, qty: i.qty, unitPrice: i.unitPrice })), [
          { name: 'Pintura lavable', qty: 3, unitPrice: 15.75 }, { name: 'Rodillo', qty: 2, unitPrice: 4 }
        ]);
        assert.equal(saved.items.reduce((sum, item) => sum + item.qty * item.unitPrice, 0), 55.25);
        assert.equal(saved.contingencyPct, 0);
        assert.deepEqual(f.errors, []);
      } finally { await f.context.close(); }
    });
  } finally {
    if (browser) await browser.close();
    await new Promise(resolve => server.close(resolve));
    fs.writeFileSync(path.join(ARTIFACTS, 'report.json'), JSON.stringify(results, null, 2));
  }
  const failures = results.filter(result => !result.passed);
  console.log(`\n${results.length - failures.length}/${results.length} browser checks passed. Artifacts: ${ARTIFACTS}`);
  if (failures.length) process.exitCode = 1;
}

run().catch(error => { console.error(error.stack || error); process.exitCode = 1; });
