const fs = require('fs');
const path = require('path');

const controllersDir = path.join(__dirname, '..', 'server', 'src', 'controllers');

function processFile(file) {
  let content = fs.readFileSync(file, 'utf8');
  const initial = content;

  // We look for common Mongoose queries like find({ ... }), countDocuments({ ... }), findOne({ ... })
  // and inject "...req.storeFilter," into the query object.
  // This is a basic regex approach and assumes the standard formatting in this project.

  // Match find({ }) or findOne({ }) or countDocuments({ })
  // where the first argument is an object literal.
  const queryRegex = /\b(find|findOne|countDocuments|findByIdAndUpdate|findOneAndUpdate|updateMany|deleteMany)\s*\(\s*\{/g;
  
  content = content.replace(queryRegex, (match, p1) => {
    return `${p1}({ ...(req as any).storeFilter, `;
  });

  // Aggregation pipelines typically start with [{ $match: { ... } }]
  const aggRegex = /\baggregate\s*\(\s*\[\s*\{\s*\$match\s*:\s*\{/g;
  content = content.replace(aggRegex, (match) => {
    return `aggregate([ { $match: { ...(req as any).storeFilter, `;
  });

  if (content !== initial) {
    fs.writeFileSync(file, content, 'utf8');
    console.log('Injected storeFilter into: ' + path.basename(file));
  }
}

fs.readdirSync(controllersDir).forEach(file => {
  if (file.endsWith('.ts') && file !== 'storeController.ts') {
    processFile(path.join(controllersDir, file));
  }
});

console.log('Controller audit complete.');
