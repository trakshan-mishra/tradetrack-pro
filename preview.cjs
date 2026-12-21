// Local SPA preview for the production build and Playwright tests.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, 'frontend/build');
const port = Number(process.env.PORT || 3000);
const mime = {
  '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon',
};

http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const file = path.resolve(root, '.' + url.pathname);
  const asset = file.startsWith(root + path.sep) && fs.statSync(file, { throwIfNoEntry: false })?.isFile();
  res.setHeader('Content-Type', asset ? mime[path.extname(file)] || 'application/octet-stream' : 'text/html');
  res.setHeader('Cache-Control', 'no-store');
  fs.createReadStream(asset ? file : path.join(root, 'index.html'))
    .on('error', () => { res.writeHead(503); res.end('Build the frontend first.'); })
    .pipe(res);
}).listen(port, '127.0.0.1', () => console.log('Preview at http://localhost:' + port));
