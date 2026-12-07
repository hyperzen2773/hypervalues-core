// Checks of the tools of this repository (links.js and item_intake.js), on copies of the data in a temporary folder:
//   SITE=path/to/the/site node tools/check_tools.js
// They use the code of the site (see links.js), like the tools themselves.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const root = path.join(__dirname, '..');
const siteDir = path.resolve(process.env.SITE || (fs.existsSync(path.join(root, 'site')) ? path.join(root, 'site') : path.join(root, '..', 'hypervalues')));
process.env.SITE = siteDir;
const kit = require(path.join(siteDir, 'tools', 'linkkit.js'));

let failed = 0;
const check = (name, ok, detail) => {
    if (ok) console.log('ok    ' + name);
    else { failed++; console.log('FAIL  ' + name + (detail ? '\n        ' + detail : '')); }
};
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'hv-core-'));
const run = (script, args, cwd) => spawnSync(process.execPath, [path.join(cwd || root, 'tools', script), ...args], { encoding: 'utf8', env: Object.assign({}, process.env, { SITE: siteDir }) });
const readFile = file => kit.HVExt.readFileSync('', fs.readFileSync(file, 'utf8'));
const entryText = e => e.kind + ' ' + JSON.stringify(e.data);

// Reading the links takes a while (every link is unpacked), so the tools are tried on a part of links.txt: the extension, two
// categories with some of their values and pictures, and three ideologies
process.env.HV_LINKS = path.join(root, 'links.txt');
const whole = require(path.join(siteDir, 'tools', 'bundle.js')).record;     // the site keeps what it unpacked, so this is quick the second time
const ofKind = kind => whole.entries.filter(e => e.kind === kind);
const cats = ofKind('category').slice(0, 2).map(e => e.data.id);
const someValues = ofKind('value').filter(e => cats.includes(e.data.category)).slice(0, 6);
const part = [].concat(ofKind('extension').slice(0, 1), ofKind('category').slice(0, 2), someValues,
    ofKind('icon').filter(e => someValues.some(v => v.data.id === e.data.value)), ofKind('ideology').slice(0, 3));
const base = path.join(work, 'base.txt');
fs.writeFileSync(base, part.map(e => e.code).join('\n') + '\n');

// ----- links.js: export, then import, gives back the same links
const exported = path.join(work, 'export');
const exportRun = run('links.js', ['export', base, exported]);
const files = fs.existsSync(exported) ? fs.readdirSync(exported).filter(f => f.endsWith('.json')) : [];
const original = readFile(base);
check('links.js export writes one file for each link, in order', exportRun.status === 0 && files.length === original.entries.length && files.slice().sort().join() === files.join(), exportRun.stderr);
const imported = path.join(work, 'imported.txt');
const importRun = run('links.js', ['import', exported, imported]);
check('links.js import makes a file of links from the exported files', importRun.status === 0 && fs.existsSync(imported), importRun.stderr);
const again = fs.existsSync(imported) ? readFile(imported) : { entries: [], failed: [] };
check('export and import keep every link as it was (what each one holds, in order)', again.failed.length === 0 && again.entries.length === original.entries.length && original.entries.every((e, i) => entryText(e) === entryText(again.entries[i])));
check('export and import make the very same codes (so a pull request shows only what was changed)', again.entries.every((e, i) => e.code === original.entries[i].code));

// ----- links.js: add, and diff
const small = path.join(work, 'small.txt');
fs.copyFileSync(base, small);
const newCategory = path.join(work, 'category.json');
fs.writeFileSync(newCategory, JSON.stringify({ kind: 'category', id: 'zz_check', title: 'Check' }));
const addRun = run('links.js', ['add', newCategory, small]);
const afterAdd = readFile(small);
check('links.js add puts one link at the end', addRun.status === 0 && afterAdd.entries.length === original.entries.length + 1 && afterAdd.entries[afterAdd.entries.length - 1].data.id === 'zz_check', addRun.stderr);
const badJson = path.join(work, 'bad.json');
fs.writeFileSync(badJson, JSON.stringify({ kind: 'value', id: '1 bad id', category: 'x', name: '' }));
const badRun = run('links.js', ['add', badJson, small]);
check('links.js add refuses a link that is not valid, and leaves the file as it was', badRun.status === 1 && readFile(small).entries.length === afterAdd.entries.length, badRun.stderr);

const edited = path.join(work, 'edited.txt');
const ideology = original.entries.find(e => e.kind === 'ideology');
const value = original.entries.find(e => e.kind === 'value');
const lines = fs.readFileSync(small, 'utf8').split('\n').filter(l => l.trim() && l.trim()[0] !== '#');
const changed = Object.assign({}, ideology.data, { definition: ideology.data.definition + ' (changed)' });
const added = afterAdd.entries[afterAdd.entries.length - 1];
fs.writeFileSync(edited, lines.filter(l => ![value.code, ideology.code, added.code].includes(kit.HVItems.codeFrom(l))).concat(kit.HVItems.encode('ideology', changed)).join('\n') + '\n');
const diff = run('links.js', ['diff', small, edited]).stdout;
check('links.js diff says what was added, changed and removed', /\*\*changed\*\* ideology /.test(diff) && diff.includes('definition') && diff.includes('**removed** value ' + value.data.id) && diff.includes('**removed** category zz_check'), diff.slice(0, 300));
check('links.js diff of a file with itself says that nothing changed', run('links.js', ['diff', small, small]).stdout.trim() === 'No link changed.');

// ----- item_intake.js, on a copy of the repository in the temporary folder (it adds to community.txt there)
const copy = path.join(work, 'repo');
fs.mkdirSync(path.join(copy, 'tools'), { recursive: true });
['item_intake.js'].forEach(f => fs.copyFileSync(path.join(root, 'tools', f), path.join(copy, 'tools', f)));
fs.writeFileSync(path.join(copy, 'community.txt'), '# The community extension\n');
const intake = (body, register) => {
    const bodyFile = path.join(work, 'body.txt'), resultFile = path.join(work, 'result.json');
    fs.writeFileSync(bodyFile, body); fs.rmSync(resultFile, { force: true });
    const r = run('item_intake.js', [bodyFile, resultFile].concat(register ? ['--register'] : []), copy);
    return { status: r.status, result: fs.existsSync(resultFile) ? JSON.parse(fs.readFileSync(resultFile, 'utf8')) : null, stderr: r.stderr };
};
const community = () => fs.readFileSync(path.join(copy, 'community.txt'), 'utf8');
const good = kit.HVItems.encode('category', { id: 'zz_intake', title: 'Intake' });
const bodyOf = code => 'Here is my link:\n\nhttps://example.org/link.html#' + code + '\n\nThanks';

const none = intake('Nothing here, only words.', true);
check('item_intake: a text without a link is answered with exit code 2', none.status === 2 && none.result && none.result.ok === false, JSON.stringify(none));
const garbage = intake('https://example.org/link.html#aNotAValidCodeAtAll', true);
check('item_intake: a link that cannot be read is answered with exit code 1 and is not listed', garbage.status === 1 && garbage.result.ok === false && community() === '# The community extension\n', JSON.stringify(garbage.result));
const dry = intake(bodyOf(good), false);
check('item_intake: a valid link is valid, and without --register nothing is listed', dry.status === 0 && dry.result.ok && dry.result.listed === false && community() === '# The community extension\n', JSON.stringify(dry.result));
const first = intake(bodyOf(good), true);
check('item_intake: with --register a valid link is added to community.txt', first.status === 0 && first.result.listed === true && community().split('\n').includes(good), JSON.stringify(first.result));
const second = intake(bodyOf(good), true);
check('item_intake: the same link sent again is not listed twice', second.status === 0 && second.result.listed === false && community().split('\n').filter(l => l === good).length === 1 && /already/.test(second.result.report), JSON.stringify(second.result));
const bare = intake('my code: ' + kit.HVItems.encode('category', { id: 'zz_bare', title: 'Bare' }) + '\n', true);
check('item_intake: a bare code (not the whole address) is found too', bare.status === 0 && bare.result.listed === true, JSON.stringify(bare.result));
const invalid = intake(bodyOf(kit.HVItems.encode('value', { id: 'ok_id', category: 'Bad Category', name: 'Name' })), true);
check('item_intake: a link that holds something not valid says what is wrong and is not listed', invalid.status === 1 && /not valid/.test(invalid.result.report) && !community().includes(kit.HVItems.encode('value', { id: 'ok_id', category: 'Bad Category', name: 'Name' })), JSON.stringify(invalid.result));
const extension = intake(bodyOf(kit.HVItems.encode('extension', { name: 'Somebody\'s extension' })), true);
check('item_intake: the name of an extension is not listed (there is another form for that)', extension.status === 1 && extension.result.ok === false && !/zz_none/.test(community()), JSON.stringify(extension.result));
check('item_intake: community.txt is still a file that links.js can read', run('links.js', ['check', path.join(copy, 'community.txt')]).status === 0 || /no link of kind "extension"/.test(run('links.js', ['check', path.join(copy, 'community.txt')]).stdout));

fs.rmSync(work, { recursive: true, force: true });
console.log(failed ? '\n' + failed + ' check(s) failed' : '\nall tool checks passed');
process.exit(failed ? 1 : 0);
