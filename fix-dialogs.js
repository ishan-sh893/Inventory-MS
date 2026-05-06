const fs = require('fs');
const path = require('path');

function walk(dir) {
    let results = [];
    const list = fs.readdirSync(dir);
    list.forEach(function(file) {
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

const files = walk('c:/Users/lenovo/Desktop/Inventory Management System Design555/frontend/src/components');

files.forEach(file => {
    let content = fs.readFileSync(file, 'utf8');
    let original = content;
    content = content.replace(/<DialogContent(\s+(?!aria-describedby)[a-zA-Z\-]+(=({.*?}|".*?"))?)*\s*>/g, (match) => {
        if (match.includes('aria-describedby')) return match;
        return match.replace('<DialogContent', '<DialogContent aria-describedby={undefined}');
    });
    if (original !== content) {
        fs.writeFileSync(file, content);
        console.log(`Updated ${file}`);
    }
});
