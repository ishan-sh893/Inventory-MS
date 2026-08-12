const fs = require('fs');
const path = require('path');

function walk(dir) {
  let results = [];
  const list = fs.readdirSync(dir);
  list.forEach(file => {
    file = path.join(dir, file);
    const stat = fs.statSync(file);
    if (stat && stat.isDirectory()) {
      results = results.concat(walk(file));
    } else if (file.endsWith('.tsx') || file.endsWith('.ts')) {
      results.push(file);
    }
  });
  return results;
}

const files = walk(path.join(__dirname, 'src', 'components'));

let totalFixed = 0;

files.forEach(file => {
  let content = fs.readFileSync(file, 'utf8');
  let original = content;

  // 1. Inverted pairs: text-slate-300 dark:text-slate-600 -> text-slate-600 dark:text-slate-300
  content = content.replace(/text-slate-300\s+dark:text-slate-600/g, 'text-slate-600 dark:text-slate-300');
  content = content.replace(/text-slate-400\s+dark:text-slate-500/g, 'text-slate-500 dark:text-slate-400');
  content = content.replace(/text-slate-200\s+dark:text-slate-700/g, 'text-slate-700 dark:text-slate-200');
  content = content.replace(/text-slate-100\s+dark:text-slate-800/g, 'text-slate-800 dark:text-slate-100');

  // 2. Just dark:text-slate-500 -> dark:text-slate-400
  // Wait, if it's text-slate-500 dark:text-slate-500, we should change it.
  content = content.replace(/text-slate-500\s+dark:text-slate-500/g, 'text-slate-500 dark:text-slate-400');

  // 3. Just universally making `dark:text-slate-500` into `dark:text-slate-400` and `dark:text-slate-600` into `dark:text-slate-300`
  // But ONLY in `class="` or `className="` strings to be safe?
  // Let's just do a global replace for dark text on th and td.
  // We'll replace it throughout since dark:text-slate-500/600 is rarely legible on dark mode bg.
  content = content.replace(/dark:text-slate-500/g, 'dark:text-slate-400');
  content = content.replace(/dark:text-slate-600/g, 'dark:text-slate-300');
  content = content.replace(/dark:text-gray-500/g, 'dark:text-gray-400');
  content = content.replace(/dark:text-gray-600/g, 'dark:text-gray-300');
  
  if (content !== original) {
    fs.writeFileSync(file, content);
    totalFixed++;
  }
});

console.log(`Fixed inverted or dark-on-dark text colors in ${totalFixed} files.`);
