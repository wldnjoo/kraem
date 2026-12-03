'use strict';
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');

function buildComponents() {
  const fragments = {};
  for (const name of ['includes/header.html', 'includes/footer.html', 'includes/submenu.html', 'en/includes/header.html', 'en/includes/footer.html']) {
    fragments[name] = fs.readFileSync(path.join(root, name), 'utf8');
  }
  const content = '// Generated from includes/*.html and en/includes/*.html. Edit those HTML files.\n'
    + 'window.__siteFragments = ' + JSON.stringify(fragments) + ';\n';
  const filename = path.join(root, 'includes', 'cache.js');
  if (!fs.existsSync(filename) || fs.readFileSync(filename, 'utf8') !== content) fs.writeFileSync(filename, content);
  return Object.keys(fragments).length;
}
module.exports = { buildComponents };
if (require.main === module) console.log('Saved shared fragments: ' + buildComponents());
