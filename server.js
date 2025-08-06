const http = require('http');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const hostname = '127.0.0.1';
const port = 80;

// MIME类型映射
const mimeTypes = {
    '.html': 'text/html',
    '.css': 'text/css',
    '.js': 'text/javascript',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.gif': 'image/gif',
    '.webp': 'image/webp',
    '.ico': 'image/x-icon',
    '.json': 'application/json',
    '.pdf': 'application/pdf',
    '.zip': 'application/zip',
    '.txt': 'text/plain'
};

// 缓存静态资源
const cache = {};

const server = http.createServer((req, res) => {
    console.log(`${new Date().toISOString()} - ${req.method} ${req.url}`);

    // 处理重定向
    if (req.url === '/' || req.url === '/index.html') {
        res.writeHead(301, { 'Location': 'https://www.dwmc.fun/' });
        res.end();
        return;
    }

    // 构建文件路径
    let filePath = path.join(__dirname, req.url);
    
    // 确保路径在网站根目录内
    if (!filePath.startsWith(__dirname)) {
        res.writeHead(403, { 'Content-Type': 'text/plain' });
        res.end('403 Forbidden');
        return;
    }

    // 获取文件扩展名
    const extname = path.extname(filePath).toLowerCase();
    
    // 设置Content-Type
    const contentType = mimeTypes[extname] || 'application/octet-stream';

    // 检查缓存
    if (cache[filePath]) {
        // 检查文件是否已修改
        fs.stat(filePath, (err, stats) => {
            if (err || stats.mtime > cache[filePath].mtime) {
                // 文件已修改，重新读取
                serveFile(filePath, contentType, res);
            } else {
                // 使用缓存
                sendResponse(res, cache[filePath].content, contentType, stats.size);
            }
        });
    } else {
        // 读取文件
        serveFile(filePath, contentType, res);
    }
});

function serveFile(filePath, contentType, res) {
    fs.readFile(filePath, (err, content) => {
        if (err) {
            if (err.code === 'ENOENT') {
                // 文件未找到
                res.writeHead(404, { 'Content-Type': 'text/html' });
                res.end('<h1>404 Not Found</h1><p>The page you are looking for does not exist.</p>', 'utf-8');
            } else {
                // 其他错误
                res.writeHead(500, { 'Content-Type': 'text/html' });
                res.end('<h1>500 Internal Server Error</h1><p>Sorry, there was an error loading the page.</p>', 'utf-8');
            }
        } else {
            // 缓存文件内容和修改时间
            fs.stat(filePath, (err, stats) => {
                if (!err) {
                    cache[filePath] = {
                        content: content,
                        mtime: stats.mtime
                    };
                }
                sendResponse(res, content, contentType, stats.size);
            });
        }
    });
}

function sendResponse(res, content, contentType, contentLength) {
    // 设置响应头
    res.setHeader('Content-Type', contentType);
    res.setHeader('Cache-Control', 'public, max-age=3600'); // 缓存1小时
    
    // 检查是否支持gzip压缩
    const acceptEncoding = res.req.headers['accept-encoding'] || '';
    const shouldGzip = acceptEncoding.includes('gzip') && 
                      (contentType.startsWith('text/') || 
                       contentType === 'application/javascript' || 
                       contentType === 'application/json');
    
    if (shouldGzip) {
        // 使用gzip压缩
        const gzip = zlib.createGzip();
        res.setHeader('Content-Encoding', 'gzip');
        res.writeHead(200);
        res.end(zlib.gzipSync(content));
    } else {
        // 不使用压缩
        res.setHeader('Content-Length', contentLength);
        res.writeHead(200);
        res.end(content);
    }
}

server.listen(port, hostname, () => {
    console.log(`Server running at http://${hostname}:${port}/`);
});