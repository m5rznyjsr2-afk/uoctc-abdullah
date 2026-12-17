const { test } = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { JSDOM } = require('jsdom');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const skip = !process.env.TWIG_AUTOLOAD && 'Set TWIG_AUTOLOAD to a Composer autoloader with Twig';

// Exercise the shipped browser bundle with the genuine compiled default home.
// No Twilight SDK or external requests are used here.
test('all seven destinations open without store page IDs in Arabic and English', {skip}, async () => {
  execFileSync('php', [path.join(root, 'scripts/verify-twig.php'), '--preview']);
  const script = fs.readFileSync(path.join(root,'public/kafaat.js'), 'utf8');
  for (const lang of ['ar','en']) {
    const strings = require('../src/locales/'+lang+'.json').uoctc;
    const html = fs.readFileSync(path.join(root,'.preview',lang+'-home.html'), 'utf8');
    const dom = new JSDOM(html, {url: 'http://localhost/'+lang, runScripts:'outside-only', pretendToBeVisual:true});
    const w = dom.window;
    const doc = w.document;
    const errors = [];
    w.addEventListener('error', event => errors.push(event.message));
    w.matchMedia = () => ({ matches:true, addEventListener(){} });
    w.scrollTo = w.HTMLElement.prototype.scrollIntoView = () => {};
    w.eval(script);
    await new Promise(resolve => w.addEventListener('load', resolve, {once:true}));
    const go = (hash) => new Promise(resolve => {
      w.addEventListener('hashchange', resolve, {once:true});
      w.location.hash = hash;
    });
    try {
      const links = Array.from(doc.querySelectorAll('#navlinks > a[href], .header a.learn[href]'));
      assert.equal(links.length,7);
      for (const a of links) {
        assert.equal(a.pathname,'/'+lang);
        await go(a.hash);
        const page = doc.querySelector('[data-kafaat-page]');
        assert.equal(page.dataset.kafaatPage,a.hash.slice(2));
        const heading = page.querySelector('h1');
        assert.ok(heading.textContent.trim() || heading.querySelector('img')?.alt);
        const section = strings[page.dataset.kafaatPage];
        assert.equal(doc.title, (section.title || section.page.title) + ' - ' + strings.brand.name);
        assert.equal(doc.querySelector('[data-kafaat-home]').hidden,true);
      }
      await go('#/resources#guide');
      assert.ok(doc.querySelector('#guide'));
      assert.equal(doc.querySelectorAll('.issuer-entry').length,18);
      await go('#/preview');
      assert.equal(doc.querySelector('[data-kafaat-page]'),null);
      assert.equal(doc.querySelector('[data-kafaat-home]').hidden,false);
      assert.deepEqual(errors,[]);
    } finally { w.close(); }
  }
});
