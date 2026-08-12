const fs = require('fs');
const path = require('path');

function walk(dir, callback) {
    fs.readdir(dir, function(err, list) {
        if (err) return callback(err);
        let pending = list.length;
        if (!pending) return callback(null);
        list.forEach(function(file) {
            file = path.resolve(dir, file);
            fs.stat(file, function(err, stat) {
                if (stat && stat.isDirectory()) {
                    walk(file, function(err, res) {
                        if (!--pending) callback(null);
                    });
                } else {
                    if (file.endsWith('.tsx') || file.endsWith('.jsx')) {
                        processFile(file);
                    }
                    if (!--pending) callback(null);
                }
            });
        });
    });
}

function processFile(file) {
    const content = fs.readFileSync(file, 'utf8');
    let updated = content;

    // Base text colors (slate/gray)
    updated = updated.replace(/\b(text-(?:gray|slate)-900)(?! dark:text-)\b/g, "$1 dark:text-white");
    updated = updated.replace(/\b(text-(?:gray|slate)-800)(?! dark:text-)\b/g, "$1 dark:text-slate-200");
    updated = updated.replace(/\b(text-(?:gray|slate)-700)(?! dark:text-)\b/g, "$1 dark:text-slate-300");
    updated = updated.replace(/\b(text-(?:gray|slate)-600)(?! dark:text-)\b/g, "$1 dark:text-slate-400");
    updated = updated.replace(/\b(text-(?:gray|slate)-500)(?! dark:text-)\b/g, "$1 dark:text-slate-400");
    updated = updated.replace(/\b(text-(?:gray|slate)-400)(?! dark:text-)\b/g, "$1 dark:text-slate-500");
    updated = updated.replace(/\b(text-(?:gray|slate)-300)(?! dark:text-)\b/g, "$1 dark:text-slate-600");

    // Colored Text
    const colors = ["blue", "green", "red", "yellow", "amber", "rose", "emerald", "indigo", "sky", "teal", "purple", "fuchsia", "pink", "cyan"];
    for (const c of colors) {
        updated = updated.replace(new RegExp(`\\b(text-${c}-800)(?! dark:text-)\\b`, 'g'), `$1 dark:text-${c}-200`);
        updated = updated.replace(new RegExp(`\\b(text-${c}-700)(?! dark:text-)\\b`, 'g'), `$1 dark:text-${c}-300`);
        updated = updated.replace(new RegExp(`\\b(text-${c}-600)(?! dark:text-)\\b`, 'g'), `$1 dark:text-${c}-400`);
        updated = updated.replace(new RegExp(`\\b(text-${c}-500)(?! dark:text-)\\b`, 'g'), `$1 dark:text-${c}-400`);
        
        // Backgrounds
        updated = updated.replace(new RegExp(`\\b(bg-${c}-50)(?! dark:bg-)\\b`, 'g'), `$1 dark:bg-${c}-900/30`);
        updated = updated.replace(new RegExp(`\\b(bg-${c}-100)(?! dark:bg-)\\b`, 'g'), `$1 dark:bg-${c}-900/50`);
        
        // Borders
        updated = updated.replace(new RegExp(`\\b(border-${c}-200)(?! dark:border-)\\b`, 'g'), `$1 dark:border-${c}-800`);
        updated = updated.replace(new RegExp(`\\b(border-${c}-100)(?! dark:border-)\\b`, 'g'), `$1 dark:border-${c}-800/50`);
    }

    // Neutral Backgrounds
    updated = updated.replace(/\bbg-white(?! dark:bg-)\b/g, "bg-white dark:bg-slate-900");
    updated = updated.replace(/\b(bg-(?:gray|slate)-50)(?! dark:bg-)\b/g, "$1 dark:bg-slate-900/50");
    updated = updated.replace(/\b(bg-(?:gray|slate)-100)(?! dark:bg-)\b/g, "$1 dark:bg-slate-800");
    updated = updated.replace(/\b(bg-(?:gray|slate)-200)(?! dark:bg-)\b/g, "$1 dark:bg-slate-700");
    
    // Hovers
    updated = updated.replace(/\b(hover:bg-(?:gray|slate)-50)(?! dark:hover:bg-)\b/g, "$1 dark:hover:bg-slate-800/50");
    updated = updated.replace(/\b(hover:bg-(?:gray|slate)-100)(?! dark:hover:bg-)\b/g, "$1 dark:hover:bg-slate-700");
    updated = updated.replace(/\b(hover:text-(?:gray|slate)-900)(?! dark:hover:text-)\b/g, "$1 dark:hover:text-white");
    
    // Borders
    updated = updated.replace(/\b(border-(?:gray|slate)-200)(?! dark:border-)\b/g, "$1 dark:border-slate-700");
    updated = updated.replace(/\b(border-(?:gray|slate)-300)(?! dark:border-)\b/g, "$1 dark:border-slate-600");
    
    // Placeholder
    updated = updated.replace(/\b(placeholder-(?:gray|slate)-400)(?! dark:placeholder-)\b/g, "$1 dark:placeholder-slate-500");

    if (content !== updated) {
        fs.writeFileSync(file, updated, 'utf8');
        console.log('Updated: ' + file);
    }
}

walk(path.join(__dirname, '..', 'frontend', 'src'), function(err) {
    if (err) throw err;
    console.log('Done replacing classes');
});
