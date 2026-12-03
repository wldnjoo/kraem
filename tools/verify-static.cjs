'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
process.chdir(root);
const { walk, analyze } = require('./site-files.cjs');
const { inspectStructure, expandedHTML } = require('./html-structure.cjs');
const site = analyze();
const pages = walk().filter(file => file.endsWith('.html') && !file.includes('includes/')).map(file => ({ file }));
const problems = [];
const external = new Set();
const resources = new Set();
let scripts = 0;
function reference(raw, file) {
  if (!raw || /^(?:#|data:|blob:|mailto:|tel:|javascript:)/i.test(raw) || raw.includes('${')) return;
  // Check both domain-root hosting and a project inside a parent workspace.
  for (const mount of ['/', '/preview/kraem/']) checkReference(raw, file, mount);
}
function checkReference(raw, file, mount) {
  const base = 'http://127.0.0.1:4173' + mount + file;
  let url;
  try { url = new URL(raw.replace(/&amp;/g, '&'), base); } catch { problems.push({ file, invalidURL: raw }); return; }
  if (url.origin !== 'http://127.0.0.1:4173') { external.add(url.href); return; }
  if (!url.pathname.startsWith(mount)) { problems.push({ file, mount, outsideProject: raw }); return; }
  let local = decodeURIComponent(url.pathname.slice(mount.length));
  if (!local || local.endsWith('/')) local += 'index.html';
  if (!fs.existsSync(local)) problems.push({ file, missing: local });
  else resources.add(local);
}
function syntax(code, filename) {
  try { new vm.Script(code, { filename }); scripts++; }
  catch (error) { problems.push({ file: filename, syntax: error.message }); }
}
function inspectHTML(file) {
  const html = fs.readFileSync(file, 'utf8').replace(/<!--[\s\S]*?-->/g, '');
  const fragment = file.includes('includes/');
  for (const problem of inspectStructure(html, { fragment })) problems.push({ file, ...problem });
  if (!fragment) for (const problem of inspectStructure(expandedHTML(file), { expanded: true })) problems.push({ file, assembled: true, ...problem });
  const markup = html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, block => block.replace(/[^\r\n]/g, ' '));
  for (const match of markup.matchAll(/<(?!\/?[A-Za-z][\w:-]*(?:\s[^<>]*?)?\/?>|!DOCTYPE[^>]*>)/gi)) {
    problems.push({ file, line: markup.slice(0, match.index).split('\n').length, markup: 'Stray <; escape text brackets as &lt;' });
  }
  for (const match of html.matchAll(/<(?:[a-z][\w:-]*)\b[^>]*>/gi)) {
    const tag = match[0];
    for (const attr of tag.matchAll(/\b(?:href|src|poster|data-include|data-home|data-bg|data-image|data-background)\s*=\s*(["'])(.*?)\1/gi)) reference(attr[2], file);
  }
  for (const match of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    if (/\bsrc\s*=|type\s*=\s*['"]application\//i.test(match[1])) continue;
    syntax(match[2], file + ':inline');
  }
  if (!file.includes('includes/')) {
    if (!/data-include="(?:[^"]*\/)?includes\/header\.html"/.test(html)) problems.push({ file, include: 'missing header' });
    if (!/data-include="(?:[^"]*\/)?includes\/footer\.html"/.test(html)) problems.push({ file, include: 'missing footer' });
    if (!/jquery-1\.8\.3\.min\.js[\s\S]*?js\/include\.js[\s\S]*?js\/site\.js/.test(html)) problems.push({ file, order: 'include loader must precede menu setup' });
    if (/hd_pops|popups\.html|g5_url|fwrite_submit|excute_good/.test(html)) problems.push({ file, cleanup: 'obsolete template code remains' });
    for (const form of html.matchAll(/<form\b[^>]*>/gi)) if (!/data-static-form/.test(form[0])) problems.push({ file, form: 'active form endpoint' });
  } else if (/<script\b/i.test(html)) problems.push({ file, include: 'script inside fragment' });
  for (const match of html.matchAll(/url\(\s*(['"]?)([^)'"\s]+)\1\s*\)/gi)) reference(match[2], file);
}
async function main() {
  for (const page of pages) inspectHTML(page.file);
  for (const prefix of ['', 'en/']) for (const name of ['header', 'footer']) inspectHTML(prefix + 'includes/' + name + '.html');
  inspectHTML('includes/submenu.html');
  const assets = site.kept.filter(file => !file.endsWith('.html')).map(local => ({ local }));
  for (const missing of site.missing) problems.push({ file: missing, missing: true });
  for (const asset of assets) {
    if (/\.css$/i.test(asset.local)) {
      const css = fs.readFileSync(asset.local, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
      for (const match of css.matchAll(/url\(\s*(['"]?)([^)'"\s]+)\1\s*\)|@import\s+['"]([^'"]+)['"]/gi)) reference(match[2] || match[3], asset.local);
    } else if (/\.js$/i.test(asset.local)) syntax(fs.readFileSync(asset.local, 'utf8'), asset.local);
  }
  resources.add('includes/cache.js');
  const queue = [...new Set([...resources, ...pages.map(p => p.file)])];
  let responses = 0;
  while (queue.length) {
    await Promise.all(queue.splice(0, 6).map(async file => {
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          const response = await fetch('http://127.0.0.1:4173/' + file.split('/').map(encodeURIComponent).join('/'), { method: 'HEAD', headers: { Connection: 'close' }, signal: AbortSignal.timeout(10000) });
          if (!response.ok) problems.push({ file, http: response.status });
          else responses++;
          return;
        } catch (error) { if (attempt === 1) problems.push({ file, http: error.message }); }
      }
    }));
  }
  const report = { pages: pages.length, htmlStructuresChecked: pages.length * 2 + 5, scriptsCompiled: scripts, localResponses: responses, externalReferences: [...external].sort(), problems };
  fs.mkdirSync('_checks', { recursive: true });
  fs.writeFileSync('_checks/verification.json', JSON.stringify(report, null, 2) + '\n');
  console.log(JSON.stringify(report, null, 2));
  if (problems.length) process.exitCode = 1;
}
main().catch(error => { console.error(error); process.exitCode = 1; });
