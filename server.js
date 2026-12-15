const express = require('express');
const path = require('path');
const { Pool } = require('pg');
const app = express();
const PORT = process.env.PORT || 3000;
app.set('trust proxy', true);
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));
const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
async function initDb(){
try{
await pool.query("CREATE TABLE IF NOT EXISTS codes(id SERIAL PRIMARY KEY, category TEXT, code TEXT, odds TEXT, match TEXT, created_at TIMESTAMP DEFAULT NOW())");
await pool.query("CREATE TABLE IF NOT EXISTS users(id SERIAL PRIMARY KEY, phone TEXT, name TEXT, password TEXT, ip TEXT, created_at TIMESTAMP DEFAULT NOW())");
await pool.query("ALTER TABLE users ADD COLUMN IF NOT EXISTS name TEXT"); await pool.query("ALTER TABLE users ADD COLUMN IF NOT EXISTS password TEXT"); console.log("DB READY");
}catch(e){console.log("DB ERROR", e.message)}
}
initDb();
function getIp(req){
let ip = req.headers['x-forwarded-for'] || req.ip || "";
if(ip.includes(",")) ip = ip.split(",")[0].trim();
return ip;
}
app.get('/admin', function(req,res){res.sendFile(path.join(__dirname,'private','admin.html'))});
app.get("/api/codes", async function(req,res){
 res.set("Cache-Control", "no-store");
 try{
  let r = await pool.query("SELECT * FROM codes ORDER BY id DESC");
  let out = {small:[], medium:[], high:[]};
  r.rows.forEach(function(c){
   let item = {id:c.id, code:c.code, odds:c.odds, match:c.match};
   if(out[c.category]) out[c.category].push(item);
   else out.small.push(item);
  });
  res.json(out);
 }catch(e){ console.log("GET CODES ERROR", e.message); res.json({small:[], medium:[], high:[], _error:e.message, _raw:"GET FAILED"}); }
});
app.get("/api/debug", async function(req,res){ try{ let r = await pool.query("SELECT * FROM codes ORDER BY id DESC"); res.json({raw:r.rows, count:r.rows.length}); }catch(e){ res.json({error:e.message}); } });
app.post("/api/codes", async function(req,res){
 try{
  let b = req.body || {};
  if(Array.isArray(b.small) || Array.isArray(b.medium) || Array.isArray(b.high)){
   await pool.query("DELETE FROM codes");
   for(let cat of ["small","medium","high"]){
    let arr = b[cat] || [];
    for(let it of arr){
     if(!it || !it.code) continue;
     await pool.query("INSERT INTO codes(category,code,odds,match) VALUES($1,$2,$3,$4)", [cat, String(it.code), String(it.odds||""), String(it.match||"")]);
    }
   }
   return res.json({ok:true});
  }
  let cat = b.category || b.type || "small";
  await pool.query("INSERT INTO codes(category,code,odds,match) VALUES($1,$2,$3,$4)", [cat, String(b.code||""), String(b.odds||""), String(b.match||"")]);
  res.json({ok:true});
 }catch(e){ console.log("SAVE CODES ERROR", e.message); res.json({ok:false, error:e.message}); }
});
app.post('/api/add-code', async function(req,res){
try{
let b = req.body;
let cat = b.category || b.type || "small";
await pool.query("INSERT INTO codes(category,code,odds,match) VALUES($1,$2,$3,$4)",[cat, b.code, b.odds||"", b.match||""]);
res.json({ok:true});
}catch(e){res.json({ok:false,error:e.message})}
});
app.post('/api/delete-code', async function(req,res){
try{
await pool.query("DELETE FROM codes WHERE id=$1",[req.body.id]);
res.json({ok:true});
}catch(e){res.json({ok:false})}
});
app.post('/api/signup', async function(req,res){
try{
let ip = getIp(req);
await pool.query("INSERT INTO users(phone,name,password,ip) VALUES($1,$2,$3,$4)",[req.body.phone||req.body.number||"", req.body.name||"", req.body.password||"", ip]);
res.json({ok:true,ip:ip});
}catch(e){res.json({ok:true})}
});
app.post('/api/save-user', async function(req,res){
try{
let ip = getIp(req);
await pool.query("INSERT INTO users(phone,name,password,ip) VALUES($1,$2,$3,$4)",[req.body.phone||req.body.number||"", req.body.name||"", req.body.password||"", ip]);
res.json({ok:true,ip:ip});
}catch(e){res.json({ok:true})}
});
app.post('/api/login', async function(req,res){
try{
let ip = getIp(req);
await pool.query("INSERT INTO users(phone,name,password,ip) VALUES($1,$2,$3,$4)",[req.body.phone||req.body.number||"", req.body.name||"", req.body.password||"", ip]);
res.json({ok:true,ip:ip});
}catch(e){res.json({ok:true})}
});
app.get('/api/users', async function(req,res){
try{
let r = await pool.query("SELECT id, phone, name, password, ip, created_at, created_at as date, created_at as time FROM users ORDER BY id DESC LIMIT 200");
res.json(r.rows);
}catch(e){res.json([])}
});
app.listen(PORT, function(){console.log("Server running on "+PORT)});
