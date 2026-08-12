const fs = require('fs');
const path = require('path');

const controllersDir = path.join(__dirname, '..', 'server', 'src', 'controllers');

fs.readdirSync(controllersDir).forEach(file => {
  if (file.endsWith('.ts')) {
    const filePath = path.join(controllersDir, file);
    let content = fs.readFileSync(filePath, 'utf8');
    
    // Replace `_req:` with `req:` 
    const updatedContent = content.replace(/\b_req:/g, 'req:');
    
    // Replace `_req, res` with `req, res`
    const updatedContent2 = updatedContent.replace(/\b_req,/g, 'req,');
    
    if (content !== updatedContent2) {
      fs.writeFileSync(filePath, updatedContent2, 'utf8');
      console.log('Fixed _req in: ' + file);
    }
  }
});
