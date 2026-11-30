const fs = require('fs');
const path = require('path');

function checkDir(dir) {
  const files = fs.readdirSync(dir);
  for (const f of files) {
    const full = path.join(dir, f);
    const stat = fs.statSync(full);
    if (stat.isDirectory()) {
      if (f !== 'node_modules' && f !== '.git' && f !== 'img') checkDir(full);
    } else if (f.endsWith('.html') || f.endsWith('.js') || f.endsWith('.css') || f.endsWith('.sql')) {
      const content = fs.readFileSync(full, 'utf8');
      // Detect double UTF-8 encoding (mojibake) like Ã¡, Ã©, Ã­, Ã³, Ãº, Ã±, etc.
      const matches = content.match(/(\u00C3[\u0080-\u00BF]|\u00C2[\u0080-\u00BF]|\u00E2\u0080[\u0090-\u009F]|\u00EF\u00BF\u00BD)/g);
      if (matches && matches.length > 0) {
        console.log(`MOJIBAKE en ${full}: ${matches.length} casos. Muestra: ${matches.slice(0, 5).join(' ')}`);
      }
    }
  }
}

console.log('--- REVISIÓN DE CODIFICACIÓN UTF-8 (MOJIBAKE) ---');
checkDir('frontend');
checkDir('backend');
