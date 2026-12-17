const test = require('node:test');
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const {readFileSync, existsSync} = require('node:fs');
const {join} = require('node:path');
const source = require('./fixtures/kafaat-source.json');
const theme = require('../twilight.json');
const file = name => join(__dirname, '..', name);
const digest = data => createHash('sha256').update(data).digest('hex');

function flatten(values, prefix = '') {
  return Object.entries(values).flatMap(([k, v]) =>
    typeof v === 'object' ? flatten(v, prefix + k + '.') : [[prefix + k, v]]);
}

for (const [lang, reference] of Object.entries(source.locales)) {
  test(lang + ' preserves every original translation', () => {
    const strings = Object.fromEntries(flatten(require('../src/locales/' + lang + '.json')));
    const pairs = Object.keys(strings).filter(key => !reference.added.includes(key))
      .sort().map(key => [key, strings[key]]);
    assert.equal(pairs.length, reference.count);
    assert.equal(digest(JSON.stringify(pairs)), reference.sha256);
  });
}

test('Kafaat images, logos and CSS match the React snapshot byte for byte', () => {
  for (const [name, checksum] of Object.entries(source.images)) {
    for (const dir of ['src/assets/images/uoctc/', 'public/images/uoctc/']) {
      assert.equal(digest(readFileSync(file(dir + name))), checksum, dir + name);
    }
  }
  for (const [name, checksum] of Object.entries(source.styles)) {
    assert.equal(digest(readFileSync(file('src/assets/styles/uoctc/' + name))), checksum, name);
  }
});

test('compiled assets keep all four local Arial faces without bundling a font', () => {
  const css = readFileSync(file('public/kafaat.css'), 'utf8');
  const faces = css.match(/@font-face\{[^}]*UOArial[^}]*\}/g);
  assert.equal(faces.length, 4);
  for (const face of faces) {
    assert.match(face, /src:local\("Arial/);
    assert.doesNotMatch(face, /url\(/);
  }
  assert.ok(existsSync(file('public/kafaat.js')));
  assert.ok(!require('../package.json').dependencies.react);
});

test('source sections, settings and taxonomy are intact and mapped to native Twig components', () => {
  assert.equal(digest(JSON.stringify(theme.components)), source.components);
  assert.equal(digest(JSON.stringify(theme.settings.slice(0, 40))), source.settings);
  for (const {path} of theme.components) {
    assert.ok(existsSync(file('src/views/components/' + path.replaceAll('.', '/') + '.twig')), path);
  }
  assert.equal(digest(readFileSync(file('src/assets/js/kafaat/data/site.ts'))), source.taxonomy);
});

test('no fabricated Salla destinations', () => {
  const pages = theme.settings.filter(({id}) => id.startsWith('kafaat_page_'));
  assert.equal(pages.length, 8);
  for (const page of pages) {
    assert.equal(page.value, null);
    assert.ok(page.multilanguage);
  }
});

test('all Twig templates compile and both locales render with and without mapped pages', {
  skip: !process.env.TWIG_AUTOLOAD && 'Set TWIG_AUTOLOAD to a Composer autoloader with Twig'
}, () => {
  const result = require('node:child_process').execFileSync('php', [file('scripts/verify-twig.php')], {encoding: 'utf8'});
  assert.match(result, /0 compilation errors/);
  assert.match(result, /Rendering, fallback and dispatch passed/);
});
