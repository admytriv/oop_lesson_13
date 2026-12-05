const http = require('node:http');
const {amber,lisa,jean}=require('./catalog14.cjs');
const responses={'/characters':['lisa','amber','jean'],'/characters/amber':amber,'/characters/lisa':lisa,'/characters/jean':jean};
const server=http.createServer((req,res)=>{
    const key=new URL(req.url,'http://localhost').pathname;
    const data=Object.hasOwn(responses,key)?responses[key]:undefined;
    res.writeHead(data?200:404,{'Content-Type':'application/json'});
    res.end(JSON.stringify(data??{error:'Not found'}));
});
server.listen(Number(process.env.PORT||18778),'127.0.0.1',()=>console.log(`Lesson 14 synthetic JSON server on port ${server.address().port}`));
