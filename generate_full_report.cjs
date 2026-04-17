const fs = require('fs');
const path = require('path');

const EXCLUDE_DIRS = ['node_modules', '.git', 'dist', '.next', 'package-lock.json', 'PROJECT_CODE_REPORT.md'];
const EXCLUDE_EXTS = ['.png', '.jpg', '.jpeg', '.gif', '.ico', '.pdf', '.zip', '.woff', '.woff2', '.ttf', '.eot'];

let reportContent = '# Full Project Code Report - TravelBus Elite\n\n';
reportContent += 'This report contains the full source code of the project, organized by directory structure.\n\n';

function walk(dir) {
  const files = fs.readdirSync(dir);
  for (const file of files) {
    const fullPath = path.join(dir, file);
    const relativePath = path.relative(process.cwd(), fullPath);
    
    if (EXCLUDE_DIRS.some(exclude => relativePath === exclude || relativePath.startsWith(exclude + path.sep))) continue;
    
    const stats = fs.statSync(fullPath);
    if (stats.isDirectory()) {
      walk(fullPath);
    } else {
      const ext = path.extname(file).toLowerCase();
      if (EXCLUDE_EXTS.includes(ext)) {
        reportContent += `## File: ${relativePath}\n`;
        reportContent += `*(Binary file: ${ext.slice(1)} - Content omitted)*\n\n`;
        continue;
      }
      
      try {
        const content = fs.readFileSync(fullPath, 'utf8');
        reportContent += `## File: ${relativePath}\n`;
        // Determine language for markdown block
        let lang = ext.slice(1) || 'text';
        if (lang === 'tsx') lang = 'typescript';
        if (lang === 'ts') lang = 'typescript';
        
        reportContent += '```' + lang + '\n';
        reportContent += content + '\n';
        reportContent += '```\n\n';
      } catch (err) {
        reportContent += `## File: ${relativePath}\n`;
        reportContent += `*(Error reading file: ${err.message})*\n\n`;
      }
    }
  }
}

try {
  walk(process.cwd());
  fs.writeFileSync('PROJECT_CODE_REPORT.md', reportContent);
  console.log('Full report generated successfully: PROJECT_CODE_REPORT.md');
} catch (err) {
  console.error('Error generating report:', err);
}
