const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = 3000;
const API_TARGET = 'http://127.0.0.1:8000';
const ROOT = __dirname;

const MIME = {
    '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css',
    '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg',
    '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.woff2': 'font/woff2'
};

http.createServer((req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Headers', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
    if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }

    if (req.url.startsWith('/api')) {
        const urlObj = new URL(req.url, `http://${req.headers.host}`);
        const tokenParam = urlObj.searchParams.get('token');
        urlObj.searchParams.delete('token');
        const cleanPath = urlObj.pathname + urlObj.search;
        const target = API_TARGET + cleanPath;
        const accept = req.headers['accept'] || 'application/json';
        const contentType = req.headers['content-type'] || (req.method === 'GET' ? '' : 'application/json');
        const headers = { 'Accept': accept, 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36', 'ngrok-skip-browser-warning': 'true' };
        if (contentType) headers['Content-Type'] = contentType;
        if (tokenParam) headers['Authorization'] = `Bearer ${tokenParam}`;
        else if (req.headers['authorization']) headers['Authorization'] = req.headers['authorization'];

        const opts = { method: req.method, headers };
        if (req.method !== 'GET' && req.method !== 'HEAD') {
            let body = '';
            req.on('data', c => body += c);
            req.on('end', () => {
                opts.headers['Content-Length'] = Buffer.byteLength(body);
                proxyRequest(target, opts, body, res);
            });
        } else {
            proxyRequest(target, opts, null, res);
        }
        return;
    }

    // Route /admin/* to admin/ subdirectory
    const urlPath = req.url.split('?')[0];
    if (urlPath.startsWith('/admin/')) {
        let filePath = path.join(ROOT, urlPath);
        const ext = path.extname(filePath);
        fs.readFile(filePath, (err, data) => {
            if (err) {
                res.writeHead(404, { 'Content-Type': 'text/html' });
                return res.end('<h1>404 Not Found</h1>');
            }
            res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
            res.end(data);
        });
        return;
    }

    // Serve public pages from root, default to index.html
    const cleanPath = urlPath === '/' ? 'index.html' : urlPath;
    let filePath = path.join(ROOT, cleanPath);
    const ext = path.extname(filePath);
    fs.readFile(filePath, (err, data) => {
        if (err) {
            res.writeHead(404, { 'Content-Type': 'text/html' });
            return res.end('<h1>404 Not Found</h1>');
        }
        res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
        res.end(data);
    });
}).listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
    console.log(`  Public:  http://localhost:${PORT}/`);
    console.log(`  Admin:   http://localhost:${PORT}/admin/overview.html`);
    console.log(`  Login:   http://localhost:${PORT}/login.html`);
});

function proxyRequest(target, opts, body, res) {
    const lib = target.startsWith('https') ? require('https') : require('http');
    
    // Force AJAX headers so Laravel never attempts a web redirect
    opts.headers['X-Requested-With'] = 'XMLHttpRequest';

    const req = lib.request(target, opts, proxyRes => {
        const chunks = [];
        proxyRes.on('data', c => chunks.push(c));
        proxyRes.on('end', () => {
            const buf = Buffer.concat(chunks);
            
            // Clean up headers from backend to prevent unintended redirects in the browser
            const headers = {
                ...proxyRes.headers,
                'Access-Control-Allow-Origin': '*',
                'Access-Control-Allow-Headers': '*',
                'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS'
            };

            // ⚠️ FIX: Strip Location header if Laravel tries to redirect to standard HTTP web pages
            if (proxyRes.statusCode >= 300 && proxyRes.statusCode < 400 && headers.location) {
                delete headers.location;
            }

            res.writeHead(proxyRes.statusCode, headers);
            res.end(buf);
        });
    });

    req.on('error', (err) => {
        console.error('Proxy Error:', err.message);
        res.writeHead(502, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, message: 'Backend unavailable' }));
    });

    if (body) req.write(body);
    req.end();
}
