const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto');
const cfg=require('./config.json'),PORT=process.env.PORT||3000,PASS=process.env.ADMIN_PASSWORD||'';
const DB=path.join(__dirname,'data.json');
const db=fs.existsSync(DB)?JSON.parse(fs.readFileSync(DB)):{appointments:[],messages:[]};
const save=()=>{fs.writeFileSync(DB+'.tmp',JSON.stringify(db,null,1));fs.renameSync(DB+'.tmp',DB)};
const send=(res,code,body,type='application/json')=>{res.writeHead(code,{'Content-Type':type+'; charset=utf-8','X-Content-Type-Options':'nosniff','Cache-Control':'no-store'});res.end(type==='application/json'?JSON.stringify(body):body)};
const clean=(v,n=100)=>String(v??'').trim().slice(0,n);
const now=()=>new Date(Date.now()+19800000).toISOString(); // India time
const open=d=>/^\d{4}-\d\d-\d\d$/.test(d)&&!isNaN(Date.parse(d))&&new Date(d).toISOString().startsWith(d)&&d>=now().slice(0,10)&&!cfg.closedDays.includes(new Date(d).getUTCDay());
const free=d=>!open(d)?[]:cfg.slots.filter(t=>`${d}T${t}`>now().slice(0,16)&&!db.appointments.some(a=>a.date===d&&a.time===t&&a.status!=='cancelled'));
const hits={};setInterval(()=>{for(const k in hits)delete hits[k]},600000).unref();
const limited=(req,k,max)=>(hits[k+req.socket.remoteAddress]=(hits[k+req.socket.remoteAddress]||0)+1)>max;
const hash=s=>crypto.createHash('sha256').update(s).digest();
const body=req=>new Promise((ok,no)=>{let s='';req.on('data',c=>{s+=c;if(s.length>5000){no();req.destroy()}});req.on('end',()=>{try{ok(JSON.parse(s)||{})}catch{no()}})});

http.createServer(async(req,res)=>{try{
 const url=new URL(req.url,'http://x'),p=url.pathname,m=req.method;
 const pages={'/':'index.html','/admin':'admin.html'};
 if(m==='GET'&&pages[p])return send(res,200,fs.readFileSync(path.join(__dirname,'public',pages[p])),'text/html');
 if(p==='/api/config')return send(res,200,cfg);
 if(p==='/api/slots')return send(res,200,free(url.searchParams.get('date')||''));
 if(m==='POST'&&(p==='/api/appointments'||p==='/api/messages')){
  if(limited(req,'post',20))return send(res,429,{error:'Too many requests. Please call the clinic.'});
  const b=await body(req),name=clean(b.name,60),phone=clean(b.phone,15).replace(/\D/g,'').slice(-10);
  if(!name||!/^[6-9]\d{9}$/.test(phone))return send(res,400,{error:'Enter your name and a 10-digit mobile number.'});
  const rec={id:crypto.randomUUID(),name,phone,created:now()};
  if(p==='/api/messages'){const text=clean(b.text,800);if(!text)return send(res,400,{error:'Write your message.'});db.messages.push({...rec,text})}
  else{const date=clean(b.date,10),time=clean(b.time,5);
   if(!free(date).includes(time))return send(res,409,{error:'That time is not available. Pick another.'});
   db.appointments.push({...rec,date,time,treatment:clean(b.treatment,60),note:clean(b.note,300),status:'requested'})}
  save();return send(res,201,{ok:true});
 }
 if(p.startsWith('/api/admin/')){
  if(!PASS)return send(res,503,{error:'Set ADMIN_PASSWORD to enable the dashboard.'});
  if((hits['bad'+req.socket.remoteAddress]||0)>10)return send(res,429,{error:'Locked for a few minutes.'});
  if(!crypto.timingSafeEqual(hash(req.headers['x-password']||''),hash(PASS))){limited(req,'bad',10);return send(res,401,{error:'Wrong password.'})}
  if(m==='GET'&&p==='/api/admin/data')return send(res,200,db);
  if(m==='POST'&&p==='/api/admin/status'){const b=await body(req),a=db.appointments.find(x=>x.id===b.id);
   if(!a||!['confirmed','cancelled','done'].includes(b.status))return send(res,400,{error:'Invalid request.'});
   if(a.status==='cancelled')return send(res,409,{error:'Cancelled bookings cannot be reopened.'});
   a.status=b.status;save();return send(res,200,{ok:true})}
 }
 send(res,404,{error:'Not found'});
}catch(e){if(!res.headersSent&&!res.destroyed)send(res,400,{error:'Could not process that request.'})}
}).listen(PORT,()=>console.log('http://localhost:'+PORT));
