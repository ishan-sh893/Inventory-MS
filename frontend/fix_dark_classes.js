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

  // Regex to find occurrences like `dark:text-slate-400 dark:text-slate-500`
  // and replace with just the first one.
  content = content.replace(/dark:text-slate-(\d00)\s+dark:text-slate-(\d00)/g, 'dark:text-slate-$1');
  
  // also handle triple duplicates
  content = content.replace(/dark:text-slate-(\d00)\s+dark:text-slate-(\d00)\s+dark:text-slate-(\d00)/g, 'dark:text-slate-$1');

  if (content !== original) {
    fs.writeFileSync(file, content);
    totalFixed++;
  }
});

console.log(`Fixed duplicate dark mode text classes in ${totalFixed} files.`);
