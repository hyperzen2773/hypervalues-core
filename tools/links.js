// The tools for files of links (links.txt, community.txt). They use the code of the site: clone the site next to this
// repository (or into ./site), or set SITE=path/to/the/site.
//
//   node tools/links.js check [file]            reads every link of the file and checks it (and how they fit together)
//   node tools/links.js export [file] <folder>  writes what each link holds as a readable JSON file, one for each link, in order
//   node tools/links.js import <folder> [file]  makes the file of links from such a folder (to change things, export, edit, import)
//   node tools/links.js add <json> [file]       adds one link made from a JSON file (it has a "kind") to the end of the file
//   node tools/links.js diff <old> <new>        what changed between two versions of a file of links, readable (Markdown)
// The default file is links.txt.
const fs = require('fs');
const path = require('path');
const siteDir = path.resolve(process.env.SITE || (fs.existsSync(path.join(__dirname, '..', 'site')) ? path.join(__dirname, '..', 'site') : path.join(__dirname, '..', '..', 'hypervalues')));
if (!fs.existsSync(path.join(siteDir, 'tools', 'linkkit.js'))) { console.error('The code of the site is not here. Clone https://github.com/hyperzen2773/hypervalues next to this repository (or into ./site), or set SITE=path.'); process.exit(2); }
process.env.SITE = siteDir;
const kit = require(path.join(siteDir, 'tools', 'linkkit.js'));
const [command, ...rest] = process.argv.slice(2);
const root = path.join(__dirname, '..');
const read = file => kit.HVExt.readFileSync('', fs.readFileSync(file, 'utf8'));
const dflt = file => file || path.join(root, 'links.txt');

function check(file) {
    const record = read(file);
    const result = kit.HVExt.validateRecord(record);
    result.warnings.slice(0, 15).forEach(w => console.log('warning: ' + w));
    if (result.warnings.length > 15) console.log('warning: and ' + (result.warnings.length - 15) + ' more');
    if (result.errors.length) { result.errors.slice(0, 30).forEach(e => console.log('error: ' + e)); process.exit(1); }
    const s = result.stats;
    console.log(path.basename(file) + ' is valid: ' + s.categories + ' categories, ' + s.values + ' values, ' + s.icons + ' pictures, ' + s.ideologies + ' ideologies, ' + s.questions + ' questions');
}
function exportTo(file, dir) {
    const record = read(file);
    fs.mkdirSync(dir, { recursive: true });
    const width = String(record.entries.length).length + 1;
    record.entries.forEach((e, n) => {
        const label = String(e.data.id || e.data.name || e.data.value || e.data.category || e.data.ideology || e.kind).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
        const name = String(n + 1).padStart(width, '0') + '-' + e.kind + '-' + label + '.json';
        fs.writeFileSync(path.join(dir, name), JSON.stringify(Object.assign({ kind: e.kind }, e.data), null, 2) + '\n');
    });
    console.log('wrote ' + record.entries.length + ' files to ' + dir);
}
function importFrom(dir, file) {
    const names = fs.readdirSync(dir).filter(f => f.endsWith('.json')).sort();
    const out = [];
    names.forEach(f => {
        const raw = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
        const kind = raw.kind;
        delete raw.kind;
        const errors = kit.HVExt.validateItem(kind, raw);
        if (errors.length) { console.error(f + ': ' + errors[0]); process.exit(1); }
        const code = kit.HVItems.encode(kind, kit.HVExt.normalize(kind, raw));
        if (!code) { console.error(f + ': too big for a link'); process.exit(1); }
        out.push(code);
    });
    fs.writeFileSync(file, out.join('\n') + '\n');
    console.log('wrote ' + out.length + ' links to ' + file);
}
function add(jsonFile, file) {
    const raw = JSON.parse(fs.readFileSync(jsonFile, 'utf8'));
    const kind = raw.kind;
    delete raw.kind;
    const errors = kit.HVExt.validateItem(kind, raw);
    if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
    const code = kit.HVItems.encode(kind, kit.HVExt.normalize(kind, raw));
    fs.appendFileSync(file, code + '\n');
    console.log('added a link of kind ' + kind + ' (' + code.length + ' characters)');
}
// a key that says which thing a link is about, so that two versions can be compared
const keyOf = e => {
    const d = e.data;
    switch (e.kind) {
        case 'extension': return 'extension';
        case 'category': return 'category ' + d.id;
        case 'value': return 'value ' + d.id;
        case 'icon': return 'picture of ' + d.value;
        case 'ideology': return 'ideology ' + d.name;
        case 'questions': return 'questions of ' + d.category;
        case 'question': return 'question ' + d.category + '/' + d.question.id;
        case 'order': return 'order of groups';
        case 'description': return 'text of ' + d.name;
        case 'stance': return 'stance ' + d.ideology + ' / ' + d.value;
        default: return e.kind + ' ' + e.code.slice(0, 12);
    }
};
const short = v => { const t = typeof v === 'string' ? v : JSON.stringify(v); return t.length > 90 ? t.slice(0, 90) + '\u2026' : t; };
function diff(oldFile, newFile) {
    const mapOf = f => { const m = new Map(); (fs.existsSync(f) ? read(f).entries : []).forEach(e => m.set(keyOf(e), e)); return m; };
    const a = mapOf(oldFile), b = mapOf(newFile);
    const lines = [];
    b.forEach((e, key) => {
        if (!a.has(key)) { lines.push('- **added** ' + key + (e.data.name && e.kind !== 'ideology' ? ': ' + short(e.data.name) : '')); return; }
        const old = a.get(key);
        if (old.code === e.code) return;
        const fields = Array.from(new Set(Object.keys(old.data).concat(Object.keys(e.data)))).filter(k => JSON.stringify(old.data[k]) !== JSON.stringify(e.data[k]));
        lines.push('- **changed** ' + key + ': ' + fields.map(k => k === 'svg' ? 'the picture' : k + ' (' + short(old.data[k]) + ' \u2192 ' + short(e.data[k]) + ')').join('; '));
    });
    a.forEach((e, key) => { if (!b.has(key)) lines.push('- **removed** ' + key); });
    console.log(lines.length ? lines.join('\n') : 'No link changed.');
}

try {
    if (command === 'check') check(rest[0] || dflt());
    else if (command === 'export') { const [x, y] = rest; if (y) exportTo(x, y); else exportTo(dflt(), x); }
    else if (command === 'import') importFrom(rest[0], rest[1] || dflt());
    else if (command === 'add') add(rest[0], rest[1] || dflt());
    else if (command === 'diff') diff(rest[0], rest[1]);
    else { console.log(fs.readFileSync(__filename, 'utf8').split('\n').slice(0, 11).join('\n')); process.exit(command ? 1 : 0); }
} catch (e) { console.error(e.message); process.exit(1); }
