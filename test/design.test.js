'use strict';
// Design guard (DESIGN.md §14): the app must keep looking like a plain
// verification tool — flat, one primary colour, semantic colours only.
// Fails if AI-look elements creep back: gradients, glow/shadows, pill
// buttons/badges, emoji icons, or hardcoded old brand hexes.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const pub = path.join(__dirname, '..', 'public');
const read = (f) => fs.readFileSync(path.join(pub, f), 'utf8');
const css = read('styles.css');
const pages = ['index.html', 'privacy.html', 'terms.html', 'about.html'];
const html = pages.map(read).join('\n');
const appJs = read('app.js');
const design = fs.readFileSync(path.join(__dirname, '..', 'DESIGN.md'), 'utf8');

test('design: no gradients, glow or shadows in public CSS/HTML/JS', () => {
  for (const [name, text] of [['styles.css', css], ['html', html], ['app.js', appJs]]) {
    assert.ok(!/gradient\s*\(/i.test(text), `${name} must not use gradients`);
    assert.ok(!/box-shadow|text-shadow|drop-shadow/i.test(text), `${name} must stay flat (borders, not shadows)`);
  }
});

test('design: no emoji icons anywhere in public text files', () => {
  const emoji = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}\u{FE0F}]/u;
  for (const f of [...pages, 'styles.css', 'app.js', 'i18n.js', 'manifest.webmanifest']) {
    assert.ok(!emoji.test(read(f)), `${f} must not contain emoji icons`);
  }
});

test('design: one primary colour + semantic tokens, documented in DESIGN.md', () => {
  for (const token of ['--primary: #0e5a4d', '--bg', '--card', '--text', '--muted',
    '--border', '--ok', '--warn', '--high', '--very']) {
    assert.ok(css.includes(token), `CSS token ${token} missing`);
    assert.ok(design.includes(token.split(':')[0]), `DESIGN.md must document ${token}`);
  }
  assert.ok(design.includes('#0e5a4d'), 'DESIGN.md must state the primary colour');
  // Old AI-blue brand must be gone from every public file.
  for (const f of [...pages, 'styles.css', 'app.js', 'manifest.webmanifest', 'icon.svg']) {
    assert.ok(!/#2456d6|#173a91|#f4f6fb/i.test(read(f)), `${f} still has the old blue palette`);
  }
});

test('design: normal rectangular controls, flat score block, AA targets', () => {
  assert.ok(!/border-radius:\s*(999px|50%)/.test(css), 'no pill buttons/badges or score circle');
  assert.match(css, /\.btn\s*\{[^}]*border-radius: var\(--radius-md\)/);
  assert.match(css, /\.btn\s*\{[^}]*min-height: 44px/);
  assert.ok(html.includes('scoreBlock'), 'result uses the flat score block');
  assert.ok(!html.includes('scoreCircle'), 'score circle ring is removed');
  assert.match(css, /:focus-visible/);
});

test('design: inline SVG line-icon brand mark on every page', () => {
  for (const f of pages) {
    const page = read(f);
    assert.ok(page.includes('class="brandMark"'), `${f} missing SVG brand mark`);
    assert.ok(page.includes('stroke="currentColor"'), `${f} brand mark must be a line icon`);
    assert.ok(page.includes('content="#0e5a4d"'), `${f} theme-color must match primary`);
  }
});

test('design: dark mode token set present; JS uses semantic variables', () => {
  assert.match(css, /@media \(prefers-color-scheme: dark\)/);
  assert.ok(appJs.includes("'var(--ok)'") && appJs.includes("'var(--very)'"),
    'level colours must come from CSS variables so dark mode works');
  assert.ok(!/#[0-9a-fA-F]{6}/.test(appJs), 'app.js must not hardcode colours');
  const manifest = JSON.parse(read('manifest.webmanifest'));
  assert.equal(manifest.theme_color, '#0e5a4d');
});
