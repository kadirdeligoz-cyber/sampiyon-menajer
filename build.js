// Tek dosyalık derleme: dist/index.html (bağımsız/PWA) ve dist/artifact.html (gövde)
const fs = require('fs');
const r = f => fs.readFileSync(f, 'utf8');
let body = r('src/index.html')
  .replace('/*CSS*/', () => r('src/style.css'))
  .replace('/*LZ*/', () => r('node_modules/lz-string/libs/lz-string.min.js'))
  .replace('/*CORE*/', () => ['ENG', 'ESP', 'ITA', 'GER', 'TUR', 'STAFF'].map(f => r('src/data/' + f + '.js')).join('\n') + '\n' + r('src/core.js'))
  .replace('/*UI*/', () => r('src/ui.js'));
fs.mkdirSync('dist', { recursive: true });
fs.writeFileSync('dist/artifact.html', body);
const full = `<!doctype html>
<html lang="tr"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<style>:root{padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}[hidden]{display:none!important}</style>
</head><body>
${body}
</body></html>`;
fs.writeFileSync('dist/index.html', full);
console.log('dist/index.html', (full.length / 1024).toFixed(0) + ' KB');
