// What happens when someone sends one link (the "Send a link" issue form):
//   node tools/item_intake.js issue_body.txt result.json [--register]
// It finds the link in the text (the whole address, or only its code), reads it, checks what it holds, and with
// --register adds it to the end of community.txt (the extension of what people sent in; nobody of the project has read it).
// A conflict with something in core is not a reason to refuse: the people who use both decide for themselves on the site.
// Exit code: 0 good, 1 not good, 2 no link.
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const siteDir = path.resolve(process.env.SITE || (fs.existsSync(path.join(root, 'site')) ? path.join(root, 'site') : path.join(root, '..', 'hypervalues')));
process.env.SITE = siteDir;
const kit = require(path.join(siteDir, 'tools', 'linkkit.js'));
const [bodyFile, outFile] = process.argv.slice(2);
const register = process.argv.includes('--register');
const finish = (result, code) => { fs.writeFileSync(outFile, JSON.stringify(result)); console.log(result.report); process.exit(code); };

const body = fs.readFileSync(bodyFile, 'utf8');
// a link with # (any address), or a bare code (what starts with the letter of the version and has only the letters of codes)
const match = body.match(/https?:\/\/[^\s<>()"'`]*#[A-Za-z0-9_-]+/) || body.match(/(?:^|\s)(a[A-Za-z0-9_-]{15,})(?=\s|$)/m);
if (!match) finish({ ok: false, report: 'No link was found. Paste the link that link.html gives you (or its code).' }, 2);
const code = kit.HVItems.codeFrom(match[1] || match[0]);
const got = kit.HVItems.decode(code);
if (got.error) finish({ ok: false, report: 'The link could not be read: ' + got.error }, 1);
const errors = kit.HVExt.validateItem(got.kind, got.data);
if (errors.length) finish({ ok: false, kind: got.kind, report: 'The link holds ' + got.kind + ' but is **not valid**:\n\n' + errors.slice(0, 8).map(e => '- ' + e).join('\n') }, 1);
if (got.kind === 'extension') finish({ ok: false, kind: got.kind, report: 'This link is the name of an extension. To list an extension, use the form **Send an extension** in the site\'s repository.' }, 1);
const what = { category: 'category ' + got.data.id, value: 'value ' + got.data.id + ' (' + got.data.name + ')', icon: 'picture of the value ' + got.data.value, ideology: 'ideology ' + got.data.name, questions: 'questions of ' + got.data.category, question: 'a question of ' + got.data.category, order: 'order of groups', description: 'text of ' + got.data.name, stance: 'stance of ' + got.data.ideology, collection: 'a collection of ' + (got.data.codes || []).length + ' links' }[got.kind] || got.kind;
const file = path.join(root, 'community.txt');
const text = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
const already = text.split(/\r?\n/).some(l => kit.HVItems.codeFrom(l) === code);
let listed = false;
if (register && !already) { fs.appendFileSync(file, (text.endsWith('\n') || !text ? '' : '\n') + code + '\n'); listed = true; }
finish({ ok: true, kind: got.kind, listed, report: 'The link is **valid**: the ' + what + '.' + (already ? '\n\nIt is already in the community extension.' : (listed ? '\n\nIt is added to the community extension as *not reviewed*. Anyone can choose that extension on the Extensions page of the site.' : '')) }, 0);
