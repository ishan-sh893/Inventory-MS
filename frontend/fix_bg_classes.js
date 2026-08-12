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

  // Replace invalid opacity chains like dark:bg-slate-900/50/50 or dark:bg-slate-900/50/80
  // with a valid single one like dark:bg-slate-900/50
  content = content.replace(/(dark:bg-slate-\d00)(\/\d+){2,}/g, '$1/50');
  // Or handle arbitrary other colors
  content = content.replace(/(dark:bg-[a-z]+-\d00)(\/\d+){2,}/g, '$1/50');

  if (content !== original) {
    fs.writeFileSync(file, content);
    totalFixed++;
  }
});

console.log(`Fixed invalid background classes in ${totalFixed} files.`);
