const puppeteer = require('/tmp/pt/node_modules/puppeteer-core');
(async () => {
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox','--allow-file-access-from-files'], headless: 'new' });
  const p = await b.newPage();
  const errs = [];
  p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  p.on('pageerror', e => errs.push('PAGEERR ' + e.message));
  const W = +process.env.W || 1280;
  await p.setViewport({ width: W, height: 900 });
  const url = 'file:///home/user/hdf/dist/index.html';
  await p.goto(url + '#start'); await new Promise(r=>setTimeout(r,600));
  const shot = async (n) => { await new Promise(r=>setTimeout(r,350)); await p.screenshot({ path: `/home/user/hdf/shots/${W}-${n}.png`, fullPage: true }); };
  const go = async (h) => { await p.evaluate(h => location.hash = h, h); await new Promise(r=>setTimeout(r,300)); };
  const click = async (sel) => { await p.evaluate(s => { const e = document.querySelector(s); if (!e) throw new Error('no ' + s); e.click(); }, sel); await new Promise(r=>setTimeout(r,250)); };
  await shot('00-landing');
  const routes = ['patient-home','patient-log','patient-meds','patient-timeline','patient-sharing','family-home','family-care-log','family-timeline','clinician-summary','clinician-trends','clinician-history','data'];
  for (const r of routes) { await go(r); await shot('a-' + r); }
  // flow: peam flare
  await go('patient-home'); await click('[data-act=simulate]'); await shot('b1-peam-flare');
  await click('[data-act=why]'); await shot('b2-why'); await click('.mx');
  await click('[data-act=take]'); await shot('b3-taken');
  await go('family-home'); await shot('b4-family');
  await go('clinician-summary'); await shot('b5-clin');
  await go('clinician-trends'); await shot('b6-trends');
  await go('patient-home'); await click('[data-act=retest]'); await shot('b7-retestmodal');
  await click('form[data-form=retest] button[type=submit]'); await shot('b8-retested');
  // kittipong gate + approve
  await go('clinician-summary');
  await p.select('[data-ch=persona-clin]', 'u_kittipong'); await new Promise(r=>setTimeout(r,300)); await shot('c1-gate');
  await go('patient-home'); await click('[data-act=req-ans][data-a="1"]');
  await go('clinician-summary'); await shot('c2-kitti-in');
  await go('patient-sharing'); await click('[data-act=pass]'); await new Promise(r=>setTimeout(r,800)); await shot('c3-sharing');
  // grandma
  await go('clinician-summary'); await p.select('[data-ch=case]', 'boonmee'); await new Promise(r=>setTimeout(r,300));
  await click('[data-act=simulate]'); await go('family-home'); await shot('d1-boonmee-family');
  await go('family-care-log'); await shot('d2-carelog');
  // soe
  await go('clinician-summary'); await p.select('[data-ch=case]', 'soe'); await new Promise(r=>setTimeout(r,300));
  await click('[data-act=simulate]'); await go('family-home'); await shot('e1-soe-family');
  await go('family-timeline'); await shot('e2-soe-days');
  await go('clinician-history'); await shot('e3-soe-hist');
  await p.select('[data-ch=persona-clin]', 'u_araya');
  await go('clinician-summary'); await shot('e4-soe-summary');
  // TH
  await click('[data-act=lang][data-v=th]'); await go('patient-home'); await shot('f1-th');
  await click('[data-act=lang][data-v=ja]'); await go('clinician-summary'); await p.select('[data-ch=case]', 'peam'); await new Promise(r=>setTimeout(r,300));
  for (const r of routes) { await go(r); await shot('j-' + r); }
  await go('patient-home'); await click('[data-act=cbtoggle]'); await shot('j-cbopen'); await click('[data-act=cbtoggle]');
  await click('[data-act=why]'); await shot('j-why');
  console.log('ERRORS', JSON.stringify(errs, null, 1));
  await b.close();
})().catch(e => { console.error('FAIL', e); process.exit(1); });
