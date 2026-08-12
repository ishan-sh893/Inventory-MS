const fs = require('fs');
const path = require('path');

const controllersDir = path.join(__dirname, '..', 'server', 'src', 'controllers');

fs.readdirSync(controllersDir).forEach(file => {
  if (file.endsWith('.ts')) {
    const filePath = path.join(controllersDir, file);
    let content = fs.readFileSync(filePath, 'utf8');
    
    // Replace all remaining `_req` with `req`
    const updatedContent = content.replace(/\b_req\b/g, 'req');
    
    if (content !== updatedContent) {
      fs.writeFileSync(filePath, updatedContent, 'utf8');
      console.log('Fixed _req in body of: ' + file);
    }
  }
});
