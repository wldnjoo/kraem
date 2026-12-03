'use strict';
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const skipped = new Set(['_reference', '_checks', 'tools', '.git', '.agents', '.codex']);
function walk(folder = root) {
  return fs.readdirSync(folder, {withFileTypes:true}).flatMap(entry => {
    if (skipped.has(entry.name) || entry.name.startsWith('.')) return [];
    const file = path.join(folder, entry.name);
    return entry.isDirectory() ? walk(file) : [path.relative(root,file).replaceAll('\\','/')];
  });
}
function local(raw, file) {
  if (!raw || /^(?:#|data:|javascript:|mailto:|tel:|blob:)/i.test(raw) || /\$\{|[{}]/.test(raw)) return null;
  try {
    const url = new URL(raw.replace(/&amp;/g,'&'), 'http://local/' + file);
    if (url.origin !== 'http://local') return null;
    return decodeURIComponent(url.pathname).slice(1) || 'index.html';
  } catch { return null; }
}
function references(file, text) {
  const output = new Set();
  const add = value => { const target=local(value,file); if(target) output.add(target); };
  if (/\.html$/i.test(file)) {
    const markup=text.replace(/<!--[\s\S]*?-->|<script\b[^>]*>[\s\S]*?<\/script>/gi, block=>block.startsWith('<script') ? block.match(/^<script\b[^>]*>/i)[0] : '');
    for (const m of markup.matchAll(/\b(?:href|src|poster|data-include|data-bg|data-image|data-background|background)\s*=\s*(['"])(.*?)\1/gi)) add(m[2]);
    for (const m of markup.matchAll(/<meta\b[^>]*content=['"]([^'"]+\.(?:png|jpe?g|webp|ico))['"][^>]*>/gi)) add(m[1]);
  }
  if (/\.(?:html|css)$/i.test(file)) {
    for (const m of text.replace(/\/\*[\s\S]*?\*\//g,'').matchAll(/url\(\s*(['"]?)([^)'"\s]+)\1\s*\)|@import\s+['"]([^'"]+)['"]/gi)) add(m[2]||m[3]);
  }
  if (/\.js$/i.test(file) && file !== 'includes/cache.js') {
    for (const m of text.matchAll(/(['"])((?:\.{0,2}\/)?[\w./%-]+\.(?:png|jpe?g|webp|gif|svg|woff2?|css|js|html)(?:[?#][^'"\s]*)?)\1/g)) {
      const target=local(m[2],file);
      if (target && fs.existsSync(path.join(root,target))) output.add(target);
    }
  }
  return [...output];
}
function analyze() {
  const files=walk();
  const available=new Set(files);
  const kept=new Set();
  const missing=[];
  const pending=['index.html','includes/cache.js'];
  while(pending.length) {
    const file=pending.shift();
    if(kept.has(file)) continue;
    if(!available.has(file)) { missing.push(file); continue; }
    kept.add(file);
    if(/\.(?:html|css|js)$/i.test(file)) pending.push(...references(file,fs.readFileSync(path.join(root,file),'utf8')));
  }
  return {files, kept:[...kept].sort(), pages:[...kept].filter(f=>/\.html$/i.test(f) && !f.includes('includes/')).sort(), remove:files.filter(f=>!kept.has(f)), missing:[...new Set(missing)]};
}
module.exports={root,walk,local,references,analyze};
if(require.main===module) {
 const result=analyze();
 fs.mkdirSync(path.join(root,'_checks'),{recursive:true});
 fs.writeFileSync(path.join(root,'_checks','file-plan.json'),JSON.stringify(result,null,2));
 console.log(JSON.stringify({pages:result.pages.length,kept:result.kept.length,remove:result.remove.length,unusedPages:result.remove.filter(f=>f.endsWith('.html')),missing:result.missing}));
}
