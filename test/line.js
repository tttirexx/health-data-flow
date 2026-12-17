const puppeteer = require('/tmp/pt/node_modules/puppeteer-core');
(async () => {
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' });
  const p = await b.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.setViewport({ width: 390, height: 860 });
  await p.goto('http://localhost:4173/#family-home'); await new Promise(r => setTimeout(r, 800));
  const c = async s => { await p.evaluate(s => document.querySelector(s).click(), s); await new Promise(r => setTimeout(r, 400)); };
  await c('[data-act=simulate]'); await c('[data-act=line]');
  await p.screenshot({ path: '/home/user/hdf/shots/line-modal.png' });
  await p.evaluate(() => { document.getElementById('linepass').value = 'demo'; });
  await c('[data-act=line-send]'); await new Promise(r => setTimeout(r, 800));
  await p.evaluate(() => { const x = document.querySelector('[data-ch=line-auto]'); x.checked = true; x.dispatchEvent(new Event('change', { bubbles: true })); });
  await c('[data-act=close]');
  await p.select('[data-ch=case]', 'boonmee'); await new Promise(r => setTimeout(r, 300));
  await c('[data-act=simulate]'); await new Promise(r => setTimeout(r, 1000));
  console.log('errs', errs);
  await b.close();
})();
