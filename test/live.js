// End-to-end tour of the signed-in app against test/live-dev.js
const { chromium } = require('playwright');
process.env.LINE_CHANNEL_SECRET = 'secret-test';
const { makeLink } = require('/home/user/hdf/vercel/api/_shared.js');
const W = +process.env.W || 390;
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: W, height: 860 } });
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', (e) => errs.push('pageerror ' + e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/fonts|ERR_TUNNEL|Failed to load resource/.test(m.text())) errs.push(m.text()); });
  const shot = async (n) => { await p.waitForTimeout(300); await p.screenshot({ path: `/home/user/hdf/shots/live-${W}-${n}.png`, fullPage: true }); };
  const B = 'http://127.0.0.1:4174';
  await p.goto(B + '/app'); await p.waitForSelector('form[data-form=signin]'); await shot('01-signin');
  await p.click('a[href="#signup"]'); await p.fill('input[name=name]', 'Test Person'); await p.fill('input[name=email]', `t${Date.now()}@example.test`); await p.fill('input[name=password]', 'longpassword1');
  await p.check('input[name=consent]'); await shot('02-signup'); await p.click('form[data-form=signup] button[type=submit]');
  await p.waitForSelector('.status'); await shot('03-home-empty');
  // log a normal reading
  await p.goto(B + '/app#log'); await p.fill('input[name=sbp]', '122'); await p.fill('input[name=dbp]', '78'); await p.fill('input[name=hr]', '72');
  await p.click('form[data-form=log] button[type=submit]'); await p.waitForSelector('.status.s0'); await shot('04-logged-normal');
  // impossible value
  await p.fill('input[name=hr]', '400'); await p.fill('input[name=glu]', '95'); await p.click('form[data-form=log] button[type=submit]'); await p.waitForTimeout(400);
  console.log('reject shown:', await p.locator('text=outside possible range').count());
  // link LINE
  await p.goto(B + '/app#profile'); const code = makeLink('U' + 'a'.repeat(32)); await p.fill('form[data-form=line-link] input[name=code]', code); await p.click('form[data-form=line-link] button'); await p.waitForSelector('text=LINE is linked');
  await p.fill('input[name=birth_year]', '1975'); await p.fill('input[name=conditions]', 'high blood pressure'); await p.click('form[data-form=profile] button[type=submit]'); await p.waitForTimeout(400); await shot('05-profile');
  // high BP -> Act + LINE
  await p.goto(B + '/app#log'); await p.fill('input[name=sbp]', '168'); await p.fill('input[name=dbp]', '102'); await p.click('form[data-form=log] button[type=submit]'); await p.waitForSelector('.status.s2'); await shot('06-logged-act');
  console.log('line note:', await p.locator('text=Also sent to your LINE').count());
  await p.goto(B + '/app#home'); await p.waitForSelector('.status.s2'); await shot('07-home-alert');
  // meds
  await p.goto(B + '/app#meds'); await p.fill('input[name=drug]', 'Amlodipine'); await p.fill('input[name=dose]', '5'); await p.check('input[name=slot][value="08:00"]'); await p.check('input[name=slot][value="18:00"]'); await p.click('form[data-form=med] button[type=submit]');
  await p.waitForSelector('[data-act=take]'); await p.click('[data-act=take] >> nth=0'); await p.waitForSelector('.taken');
  await p.click('[data-act=take] >> nth=0'); await p.waitForTimeout(300); console.log('double-dose guard:', await p.locator('text=Already taken recently').count()); await shot('08-meds-guard'); await p.click('[data-act=close]');
  // history
  await p.goto(B + '/app#history'); await p.waitForSelector('svg.chart'); await shot('09-history');
  await p.click('[data-act=lang][data-v=th]'); await p.waitForTimeout(200); await shot('10-history-th'); await p.click('[data-act=lang][data-v=ja]'); await p.goto(B + '/app#home'); await shot('11-home-ja'); await p.click('[data-act=lang][data-v=en]');
  // re-test normal resolves alert
  await p.goto(B + '/app#log'); await p.fill('input[name=sbp]', '128'); await p.fill('input[name=dbp]', '82'); await p.click('form[data-form=log] button[type=submit]'); await p.waitForSelector('.status.s0');
  await p.goto(B + '/app#home'); console.log('alert cleared:', await p.locator('.status.s0').count());
  // reload keeps session
  await p.reload(); await p.waitForSelector('.tiles'); console.log('session kept after reload: yes');
  // export
  await p.goto(B + '/app#profile'); const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-act=export-json]')]); console.log('export:', dl.suggestedFilename());
  // wipe
  await p.click('[data-act=wipe]'); await p.fill('form[data-form=wipe] input', 'DELETE'); await p.click('form[data-form=wipe] button[type=submit]'); await p.waitForSelector('text=All your health data was deleted');
  const dbs = await (await fetch(B + '/__db')).json(); console.log('rows after wipe:', ['chartevents', 'prescriptions', 'emar', 'alerts'].map((t) => t + '=' + dbs.db[t].length).join(' '), 'audit=' + dbs.db.audit_view_logs.length);
  // sign out / in
  const email = dbs.users[dbs.users.length - 1].email;
  await p.click('[data-act=signout]'); await p.waitForSelector('form[data-form=signin]');
  await p.fill('input[name=email]', email); await p.fill('input[name=password]', 'wrongpass'); await p.click('form[data-form=signin] button[type=submit]'); await p.waitForSelector('.note.err'); console.log('bad password message:', await p.locator('.note.err').innerText());
  await p.fill('input[name=email]', email); await p.fill('input[name=password]', 'longpassword1'); await p.click('form[data-form=signin] button[type=submit]'); await p.waitForSelector('.status'); console.log('signed back in');
  const sent = require('fs').existsSync('/tmp/live-line.json') ? JSON.parse(require('fs').readFileSync('/tmp/live-line.json')) : [];
  console.log('LINE pushes:', sent.length, sent.map((s) => s.u.split('/').pop() + ' to=' + s.body.to + ' alt=' + s.body.messages[0].altText).join(' | '));
  console.log('ERRORS', errs);
  await b.close();
})().catch((e) => { console.error('FAIL', e); process.exit(1); });
