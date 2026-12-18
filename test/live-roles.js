// Roles + sharing tour against test/live-dev.js
const { chromium } = require('playwright');
const B = 'http://127.0.0.1:4174';
const W = +process.env.W || 390;
process.env.LINE_CHANNEL_SECRET = 'secret-test';
const { makeLink } = require('/home/user/hdf/vercel/api/_shared.js');
(async () => {
  const b = await chromium.launch(); const errs = [];
  const mk = async () => { const c = await b.newContext({ viewport: { width: W, height: 860 } }); const p = await c.newPage(); p.on('pageerror', (e) => errs.push(e.message)); return p; };
  const shot = (p, n) => p.screenshot({ path: `/home/user/hdf/shots/roles-${W}-${n}.png`, fullPage: true });
  const tag = Date.now();
  const signup = async (p, role, name, email) => {
    await p.goto(B + '/app#signup'); await p.waitForSelector('form[data-form=signup]');
    await p.click(`form[data-form=signup] [data-act=signrole][data-v=${role}]`);
    await p.fill('input[name=name]', name); await p.fill('input[name=email]', email); await p.fill('input[name=password]', 'longpassword1'); await p.check('input[name=consent]');
    await p.click('form[data-form=signup] button[type=submit]'); await p.waitForSelector('nav.bnav', { state: 'attached' });
  };
  const E = { d: `doc${tag}@x.test`, c: `care${tag}@x.test`, p1: `p1${tag}@x.test`, p2: `p2${tag}@x.test` };
  const D = await mk(), C = await mk(), P1 = await mk(), P2 = await mk();
  await D.goto(B + '/app'); await D.waitForSelector('.rolepick'); await D.click('[data-act=signrole][data-v=doctor]'); await shot(D, '01-login-doctor');
  await signup(D, 'doctor', 'Dr. Araya', E.d); console.log('doctor empty:', await D.locator('text=No patients yet').count()); await shot(D, '02-doctor-empty');
  await signup(C, 'caregiver', 'Prema', E.c); console.log('caregiver empty:', await C.locator('text=Nobody has shared').count());
  for (const [P, nm, em, sbp] of [[P1, 'Peam', E.p1, '168'], [P2, 'Boonmee', E.p2, '132']]) {
    await signup(P, 'patient', nm, em);
    await P.goto(B + '/app#log'); await P.fill('input[name=sbp]', sbp); await P.fill('input[name=dbp]', '95'); await P.click('form[data-form=log] button[type=submit]'); await P.waitForSelector('.status');
    await P.goto(B + '/app#profile'); await P.fill('input[name=conditions]', nm === 'Peam' ? 'Chronic low back pain' : 'Diabetes, hypertension'); await P.fill('input[name=allergies]', nm === 'Peam' ? 'Ibuprofen' : ''); await P.click('form[data-form=profile] button[type=submit]'); await P.waitForSelector('text=Profile saved');
    await P.goto(B + '/app#sharing'); await P.fill('form[data-form=share] input[name=email]', E.d); await P.selectOption('form[data-form=share] select[name=role]', 'doctor'); await P.click('form[data-form=share] button[type=submit]'); await P.waitForSelector('text=Access given');
  }
  await P1.fill('form[data-form=share] input[name=email]', E.c); await P1.selectOption('form[data-form=share] select[name=role]', 'doctor'); await P1.click('form[data-form=share] button[type=submit]'); await P1.waitForSelector('.note.err'); console.log('wrong role:', await P1.locator('.note.err').innerText());
  await P1.fill('form[data-form=share] input[name=email]', E.c); await P1.selectOption('form[data-form=share] select[name=role]', 'caregiver'); await P1.click('form[data-form=share] button[type=submit]'); await P1.waitForSelector('text=Access given');
  await P1.fill('form[data-form=share] input[name=email]', 'nobody@x.test'); await P1.click('form[data-form=share] button[type=submit]'); await P1.waitForSelector('.note.err'); console.log('unknown email:', await P1.locator('.note.err').innerText());
  await shot(P1, '03-patient-sharing');
  // doctor sees both
  await D.click('[data-act=refresh]'); await D.waitForSelector('.prow'); console.log('doctor patients:', await D.locator('.prow').count()); await shot(D, '04-doctor-list');
  await D.click('.prow >> text=Peam'); await D.waitForSelector('.pinfo'); console.log('doctor nav:', (await D.locator('nav.bnav a, nav.tabs a').allInnerTexts()).filter(Boolean).slice(0, 5).join('|'), 'log tab:', await D.locator('a[href="#log"]').count(), 'resolve btn:', await D.locator('[data-act=resolve]').count()); await shot(D, '05-doctor-peam');
  await D.selectOption('select[data-ch=patient]', { index: 1 }); await D.waitForTimeout(500); console.log('switched to:', await D.locator('main h1').innerText());
  await D.goto(B + '/app#history'); await D.waitForSelector('svg.chart'); console.log('doctor delete btns:', await D.locator('[data-act=delreading]').count());
  // caregiver
  await C.click('[data-act=refresh]').catch(() => { }); await C.goto(B + '/app#home'); await C.reload(); await C.waitForSelector('.viewbar'); console.log('caregiver nav:', (await C.locator('nav.bnav a').allInnerTexts()).join('|'), 'select:', await C.locator('select[data-ch=patient]').count(), 'patients tab:', await C.locator('a[href="#patients"]').count()); await shot(C, '06-caregiver');
  // both link LINE
  try { require('fs').unlinkSync('/tmp/live-line.json'); } catch (e) { }
  for (const [X, ch] of [[C, 'c'], [P1, 'b']]) { await X.goto(B + '/app#profile'); await X.fill('form[data-form=line-link] input[name=code]', makeLink('U' + ch.repeat(32))); await X.click('form[data-form=line-link] button'); await X.waitForSelector('text=LINE is linked.'); }
  console.log('caregiver LINE card:', await C.locator('.card', { hasText: 'LINE alerts' }).locator('p.muted').first().innerText());
  // caregiver logs a reading, a dose and care notes for the patient
  await C.goto(B + '/app#log'); await C.waitForSelector('form[data-form=log]'); console.log('caregiver log page:', await C.locator('main p.muted b').first().innerText());
  await C.fill('input[name=sbp]', '172'); await C.fill('input[name=dbp]', '101'); await C.click('form[data-form=log] button[type=submit]'); await C.waitForSelector('.status.s2, .status.s3'); console.log('caregiver reading result:', (await C.locator('.status h2').first().innerText()));
  await C.click('[data-act=care][data-v=backpain]'); await C.fill('form[data-form=care] textarea', 'Hard to stand up'); await C.click('form[data-form=care] button[type=submit]'); await C.waitForSelector('text=Hard to stand up');
  await C.click('[data-act=care][data-v=other]'); await C.fill('form[data-form=care] input[name=val]', 'Dizzy after lunch'); await C.click('form[data-form=care] button[type=submit]'); await C.waitForSelector('text=Dizzy after lunch');
  await shot(C, '06b-caregiver-log');
  { const sent = JSON.parse(require('fs').readFileSync('/tmp/live-line.json')); console.log('LINE pushes:', sent.length, sent.map((x) => x.body.to.slice(0, 3) + ' ' + JSON.stringify(x.body.messages[0]).match(/(contact[^"]*|Sit[^"]*)/)?.[0]).join(' || ')); }
  console.log('caregiver alert note:', await C.locator('.status .fine').allInnerTexts().catch(() => []));
  await C.goto(B + '/app#home'); await C.waitForSelector('.status'); console.log('caregiver home resolve btn:', await C.locator('[data-act=resolve]').count(), 'care notes:', (await C.locator('.card', { hasText: 'Care notes today' }).locator('li').allInnerTexts()).map((x) => x.replace(/\s+/g, ' ')).join(' | '));
  await C.goto(B + '/app#meds'); await C.waitForSelector('main h1'); console.log('caregiver add-med form:', await C.locator('form[data-form=med]').count(), 'stop btns:', await C.locator('[data-act=stop]').count());
  await C.goto(B + '/app#history'); await C.waitForSelector('main h1'); console.log('caregiver delete btns:', await C.locator('[data-act=delreading]').count());
  await D.goto(B + '/app#home'); await D.click('[data-act=refresh]').catch(() => { }); await D.waitForTimeout(500); await D.selectOption('select[data-ch=patient]', { index: 0 }); await D.waitForTimeout(800); console.log('doctor on:', await D.locator('main h1').innerText()); console.log('doctor sees care notes:', (await D.locator('.card', { hasText: 'Care notes today' }).locator('li').allInnerTexts()).map((x) => x.replace(/\s+/g, ' ')).join(' | '), '| doctor log tab:', await D.locator('a[href="#log"]').count());
  await D.goto(B + '/app#meds'); await D.waitForSelector('form[data-form=med]'); await D.fill('form[data-form=med] input[name=drug]', 'Amlodipine'); await D.fill('form[data-form=med] input[name=dose]', '5'); await D.locator('form[data-form=med] input[name=slot]').first().check(); await D.click('form[data-form=med] button[type=submit]'); await D.waitForSelector('text=Medicine added'); console.log('doctor heading:', await D.locator('main h3').nth(0).innerText().catch(()=>'')); console.log('doctor meds:', (await D.locator('.list li', { hasText: 'Amlodipine' }).allInnerTexts()).map((x) => x.replace(/\s+/g, ' ')).join(' | '), 'stop btns:', await D.locator('[data-act=stop]').count());
  await P1.goto(B + '/app#meds'); await P1.reload(); await P1.waitForSelector('text=Amlodipine'); console.log('patient meds:', (await P1.locator('.list li', { hasText: 'Amlodipine' }).allInnerTexts()).map((x) => x.replace(/\s+/g, ' ')).join(' | '));
  await P1.goto(B + '/app#home'); await P1.reload(); await P1.waitForSelector('.status'); console.log('patient sees:', (await P1.locator('.card', { hasText: 'Care notes today' }).locator('li').allInnerTexts()).map((x) => x.replace(/\s+/g, ' ')).join(' | '), '| alert:', await P1.locator('.status h2').first().innerText()); await shot(P1, '06c-patient-sees-care'); await P1.goto(B + '/app#sharing');
  // patient switches doctor off
  await P1.reload(); await P1.waitForSelector('.switch'); await P1.locator('.mem', { hasText: 'Dr. Araya' }).locator('.switch').click(); await P1.waitForTimeout(500);
  await D.goto(B + '/app#patients'); await D.click('[data-act=refresh]'); await D.waitForTimeout(500); console.log('after off, doctor sees:', (await D.locator('.prow b').allInnerTexts()).join(','));
  await P1.reload(); await P1.waitForSelector('.switch'); console.log('P1 log:', (await P1.locator('.card', { hasText: 'Who looked' }).locator('li').allInnerTexts()).slice(0, 6).map((x) => x.replace(/\s+/g, ' ')).join(' | ')); await shot(P1, '07-patient-after-off');
  // wrong role at login
  await D.goto(B + '/app#profile'); await D.click('[data-act=signout]'); await D.waitForSelector('form[data-form=signin]'); await D.click('[data-act=signrole][data-v=patient]');
  await D.fill('input[name=email]', E.d); await D.fill('input[name=password]', 'longpassword1'); await D.click('form[data-form=signin] button[type=submit]'); await D.waitForSelector('.note.err'); console.log('mismatch:', await D.locator('.note.err').innerText(), '| selected:', await D.locator('.rolepick .on').innerText()); await shot(D, '08-mismatch');
  await D.fill('input[name=email]', E.d); await D.fill('input[name=password]', 'longpassword1'); await D.click('form[data-form=signin] button[type=submit]'); await D.waitForSelector('.prow, .empty'); console.log('doctor back in on', await D.evaluate(() => location.hash));
  console.log('ERRORS', errs); await b.close();
})().catch((e) => { console.error('FAIL', e); process.exit(1); });
