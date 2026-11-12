const fs = require('node:fs'), path = require('node:path');
const root = path.resolve(__dirname, '..');

function uiFiles(directory) {
  return fs.readdirSync(path.join(root, directory), { withFileTypes: true }).flatMap(entry => {
    const file = `${directory}/${entry.name}`;
    return entry.isDirectory() ? uiFiles(file) : /\.(?:[jt]sx?|css|html)$/.test(entry.name) ? [file] : [];
  });
}

function inspectFonts(source, file) {
  const bad = [];
  source.split(/\r?\n/).forEach((line, i) => {
    for (const match of line.matchAll(/(?:fontSize\s*:\s*|fontSize\s*=\s*\{\s*|fontSize\s*=\s*["']|font-size\s*:\s*)(\d+(?:\.\d+)?)/g)) {
      if (Number(match[1]) < 13) bad.push(`${file}:${i + 1} font ${match[1]} is smaller than 13px`);
    }
    if (/adjustsFontSizeToFit|minimumFontScale/.test(line)) bad.push(`${file}:${i + 1} automatic text shrinking needs review`);
  });
  return bad;
}

if (require.main === module) {
  const files = uiFiles('src');
  const bad = files.flatMap(file => inspectFonts(fs.readFileSync(path.join(root, file), 'utf8'), file));
  if (bad.length) { console.error(bad.join('\n')); process.exit(1); }
  console.log(`Typography check passed: ${files.length} UI source files, minimum 13px.`);
}

module.exports = { inspectFonts };
