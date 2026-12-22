/* DOM smoke test for every script referenced by index.html.
 * Deliberately dependency-free: run with `node tests/index-dom.cjs`.
 */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const index = read('index.html');
const scripts = [...index.matchAll(/<script[^>]+src="([^"]+)"/g)].map(m => m[1].split('?')[0]);
assert.deepStrictEqual(scripts, ['domain.js', 'generator.js', 'export.js', 'app.js', 'ui-fixes.js', 'bank-ui.js']);

class Element {
  constructor(tag = 'div', id = '') {
    this.tagName = tag.toUpperCase(); this.id = id; this.value = ''; this.textContent = '';
    this._innerHTML = ''; Object.defineProperty(this, 'innerHTML', { get: () => this._innerHTML, set: value => { this._innerHTML = String(value); this.children = []; } });
    this.className = ''; this.style = { setProperty(key,value) { this[key]=String(value); }, gridTemplateColumns: '' };
    this.children = []; this.parentNode = null; this.attributes = {};
    this.onclick = this.onchange = this.oninput = this.onkeydown = null;
  }
  append(...nodes) { for (const node of nodes) { if (node) { node.parentNode = this; this.children.push(node); } } }
  appendChild(node) { this.append(node); return node; }
  insertBefore(node, before) { node.parentNode = this; const i = this.children.indexOf(before); this.children.splice(i < 0 ? this.children.length : i, 0, node); }
  setAttribute(name, value) { this.attributes[name] = String(value); }
  addEventListener(type, fn) { this['on' + type] = fn; }
  click() { if (typeof this.onclick === 'function') this.onclick({ target: this }); }
}

const ids = [...index.matchAll(/id="([^"]+)"/g)].map(m => m[1]);
const elements = new Map(ids.map(id => [id, new Element('div', id)]));
const bankHost = new Element('div', 'bankHost');
bankHost.append(elements.get('bankText'), elements.get('importTextBtn'), elements.get('bankStats'));
for (const id of ['title', 'width', 'height', 'seed', 'mode', 'lang', 'styleBg', 'styleBlocked', 'styleBorder', 'styleFont', 'styleFontSize', 'dpi']) elements.get(id).value = id === 'width' || id === 'height' ? '9' : (id === 'mode' ? 'free' : '');
elements.get('mode').value = 'free'; elements.get('lang').value = 'es';
const doc = {
  querySelector(s) { return s.startsWith('#') ? elements.get(s.slice(1)) || null : null; },
  querySelectorAll() { return []; },
  createElement(tag) { return new Element(tag); },
  documentElement: new Element('html', 'root')
};
const downloads = [];
const context = {
  console, document: doc, Blob: function(parts, opts) { this.parts = parts; this.type = opts && opts.type; },
  URL: { createObjectURL(blob) { return 'blob:' + downloads.length; }, revokeObjectURL() {} },
  setTimeout(fn) { if (fn) fn(); }, clearTimeout() {},
  FileReader: class { readAsText(file) { this.result = file.text; if (this.onload) this.onload(); } }
};
context.window = context;
vm.createContext(context);
for (const file of scripts) vm.runInContext(read(file), context, { filename: file });

const studio = context.CrosswordStudio;
assert(studio && studio.getProject, 'CrosswordStudio should initialize');
const project = studio.getProject();
assert.strictEqual(project.bank.length, 0);

// bank-ui provides the mode selector and an editable row table.
const mode = bankHost.children.find(x => x.id === 'importMode');
assert(mode, 'bank-ui should add importMode');
elements.get('bankText').value = 'ÁRBOL;Planta con tronco\nNIÑO;Persona joven';
elements.get('importTextBtn').click();
assert.deepStrictEqual([...project.bank.map(r => r.answer)], ['ÁRBOL', 'NIÑO']);
assert.strictEqual(project.bank[1].clue, 'Persona joven');

mode.value = 'replace';
elements.get('bankText').value = 'ÁRBOL;Árbol actualizado\nÁRBOL;Duplicado\nNIÑO;Niño actualizado';
elements.get('importTextBtn').click();
assert.deepStrictEqual([...project.bank.map(r => r.answer)], ['ÁRBOL', 'NIÑO']);
assert.strictEqual(project.bank[0].clue, 'Planta con tronco', 'duplicate replace must be rejected atomically');
elements.get('bankText').value = 'ÁRBOL;Árbol actualizado\nNIÑO;Niño actualizado';
elements.get('importTextBtn').click();
assert.strictEqual(project.bank[0].clue, 'Árbol actualizado');

const table = bankHost.children.find(x => x.id === 'bankTable');
const addButton = table.parentNode.children.find(x => x.textContent === 'Añadir fila');
assert(addButton, 'bank-ui should add Añadir fila');
addButton.click();
assert.strictEqual(project.bank.length, 3);
const editable = table.children[2];
editable.children[0].value = ' hoja ';
editable.children[0].onchange();
editable.children[1].value = 'Pista editada';
editable.children[1].onchange();
assert.strictEqual(project.bank[2].answer, 'HOJA');
assert.strictEqual(project.bank[2].clue, 'Pista editada');

// CSV file import exercises the same browser path used by #fileInput.
elements.get('mode').value = 'free';
elements.get('fileInput').onchange({ target: { files: [{ name: 'banco.csv', text: 'SOL;Astro\nLUNA;Satélite' }] } });
assert(project.bank.some(r => r.answer === 'SOL') && project.bank.some(r => r.answer === 'LUNA'));

// Color picker input events update the preview before the picker closes.
const grid=elements.get('grid'), firstCell=grid.children[0];
for (const [id, key, prop, value] of [
  ['styleBg','background','--grid-bg','#ffcc00'],
  ['styleBlocked','blocked','--grid-blocked','#336699'],
  ['styleBorder','border','--grid-border','#cc0044'],
]) {
  const picker=elements.get(id); picker.value=value; picker.oninput();
  assert.strictEqual(studio.getProject().preferences.style[key],value);
  assert.strictEqual(grid.style[prop],value);
  assert.strictEqual(grid.children[0],firstCell,'color edits must not rebuild the grid');
}
// Styling controls must update the project and survive JSON reload.
elements.get('styleBorderWidth').value='6';
elements.get('styleFont').value='Times New Roman';
elements.get('styleFontSize').value='25';
elements.get('styleBorderWidth').onchange();
assert.strictEqual(studio.getProject().preferences.style.borderWidth,6);
assert.strictEqual(studio.getProject().preferences.style.fontFamily,'Times New Roman');
assert.strictEqual(studio.getProject().preferences.style.fontSize,25);

// JSON save/load path: capture the generated Blob and feed its JSON back in.
const originalCreate = context.URL.createObjectURL;
context.URL.createObjectURL = blob => { downloads.push(blob); return originalCreate(blob); };
elements.get('saveBtn').click();
assert(downloads.length > 0 && downloads[0].type === 'application/json');
const json = downloads[0].parts.join('');
assert.strictEqual(JSON.parse(json).version, 1);
elements.get('fileInput').onchange({ target: { files: [{ name: 'project.json', text: json }] } });
assert.strictEqual(studio.getProject().version, 1);
assert.strictEqual(studio.getProject().preferences.style.borderWidth,6);
assert.strictEqual(elements.get('styleBorderWidth').value,6);
assert.strictEqual(elements.get('styleFont').value,'Times New Roman');
assert.strictEqual(elements.get('styleFontSize').value,25);
assert.strictEqual(elements.get('styleBg').value,'#ffcc00');
assert.strictEqual(elements.get('styleBlocked').value,'#336699');
assert.strictEqual(elements.get('styleBorder').value,'#cc0044');
assert.strictEqual(grid.style['--grid-bg'],'#ffcc00');

// UI generation contract: failed null-cell output preserves the current grid;
// partial output reports omissions, while a clean result clears diagnostics.
const originalGenerator = context.CrosswordGenerator.generate;
const beforeCells = studio.getProject().cells;
context.CrosswordGenerator.generate = () => ({ ok: false, cells: null, counts: { placed: 0, omitted: 1 }, omitted: [{ answer: 'X', reason: 'no fit' }], diagnostics: [{ code: 'E-TEST', message: 'stub failure' }] });
elements.get('generateBtn').click();
assert.strictEqual(studio.getProject().cells, beforeCells);
assert(elements.get('diagnostics').textContent.includes('E-TEST') && elements.get('diagnostics').textContent.includes('X: no fit'));
context.CrosswordGenerator.generate = () => ({ ok: true, cells: beforeCells, clues: {}, counts: { placed: 1, omitted: 1 }, omitted: [{ answer: 'Y', reason: 'blocked' }], diagnostics: [] });
elements.get('generateBtn').click();
assert.strictEqual(elements.get('status').className, 'warn');
assert(elements.get('diagnostics').textContent.includes('Y: blocked'));
context.CrosswordGenerator.generate = () => ({ ok: true, cells: beforeCells, clues: {}, counts: { placed: 1, omitted: 0 }, omitted: [], diagnostics: [] });
elements.get('generateBtn').click();
assert.strictEqual(elements.get('diagnostics').textContent, '');
context.CrosswordGenerator.generate = originalGenerator;

console.log('ok: scripts', scripts.length, '| bank rows', studio.getProject().bank.length, '| JSON round-trip');

