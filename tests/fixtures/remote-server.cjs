const http=require('node:http');
const {responses}=require('./remote.cjs');
function createServer(){return http.createServer((req,res)=>{const key=new URL(req.url,'http://localhost').pathname; const exists=Object.hasOwn(responses,key); res.writeHead(exists?200:404,{'Content-Type':'application/json'});res.end(JSON.stringify(exists?responses[key]:{error:'Not found'}));});}
if(require.main===module){const server=createServer();server.listen(Number(process.env.PORT||18777),'127.0.0.1',()=>console.log('Local fixture API ready'));}
module.exports={createServer};
