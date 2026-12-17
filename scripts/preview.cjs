// Only pre-rendered pages and the compiled theme assets are served.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.webp':'image/webp','.svg':'image/svg+xml','.png':'image/png'};
const port = Number(process.env.PORT || 3000);
http.createServer((req,res)=>{
  const uri = req.url.split('?')[0];
  const page = /^\/(ar|en)(?:\/([a-z-]+))?\/?$/.exec(uri);
  const asset = /^\/assets\/((?:images\/(?:uoctc\/)?)?[a-zA-Z0-9_.-]+\.(?:css|js|webp|png|svg))$/.exec(uri);
  const dest = uri==='/' ? '.preview/ar-home.html' :
      page ? '.preview/'+page[1]+'-'+(page[2]||'home')+'.html' :
      asset ? 'public/'+asset[1] : '';
  if (!dest || !['GET','HEAD'].includes(req.method)) return res.writeHead(404).end();
  fs.readFile(path.join(__dirname,'..',dest),(e,body)=>{
    if(e) return res.writeHead(404).end();
    res.writeHead(200,{'Content-Type':types[path.extname(dest)],'Cache-Control':'no-cache','X-Robots-Tag':'noindex, nofollow','X-Content-Type-Options':'nosniff'});
    res.end(body);
  });
}).listen(port,'127.0.0.1',()=>console.log('http://127.0.0.1:'+port+'/'));
