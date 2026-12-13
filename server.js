const express = require('express');
const fs = require('fs');
const path = require('path');
const app = express();
const PORT = 3000;
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));
app.get('/admin', function(req, res){ res.sendFile(path.join(__dirname, 'private', 'admin.html')); });
function readCodes(){ try{ let d = fs.readFileSync('codes.json','utf8'); return JSON.parse(d); }catch(e){ return {small:[],medium:[],high:[]}; } }
function readUsers(){ try{ let d = fs.readFileSync('users.json','utf8'); return JSON.parse(d); }catch(e){ return []; } }
function getIp(req){ let ip = req.headers['x-forwarded-for'] || req.socket.remoteAddress || req.ip || 'Unknown'; if(typeof ip === 'string' && ip.indexOf(',') !== -1){ ip = ip.split(',')[0].trim(); } return ip; }
app.get('/api/codes', function(req, res){ res.json(readCodes()); });
app.post('/api/codes', function(req, res){ let data = req.body; if(!data.small){ data = {small:[],medium:[],high:[]}; } fs.writeFileSync('codes.json', JSON.stringify(data)); res.json({ok:true, success:true}); });
app.post('/api/add-code', function(req, res){ let codes = readCodes(); let body = req.body; let newCode = {code: body.code, match: body.match, odds: body.odds}; if(body.category === 'small'){ codes.small.push(newCode); } if(body.category === 'medium'){ codes.medium.push(newCode); } if(body.category === 'high'){ codes.high.push(newCode); } fs.writeFileSync('codes.json', JSON.stringify(codes)); res.json({success:true, ok:true}); });
app.post('/api/signup', function(req, res){ let users = readUsers(); let body = req.body; let exist = users.find(function(u){ return u.phone === body.phone; }); if(exist){ return res.json({ok:false, success:false, msg:'number already available'}); } let ip = getIp(req); let user = {name: body.phone, phone: body.phone, password: body.password, ip: ip, userAgent: req.headers['user-agent'] || '', date: new Date().toString()}; users.push(user); fs.writeFileSync('users.json', JSON.stringify(users)); res.json({ok:true, success:true, user:{name:user.name, phone:user.phone}}); });
app.post('/api/save-user', function(req, res){ let users = readUsers(); let body = req.body; let exist = users.find(function(u){ return u.phone === body.phone; }); if(exist){ return res.json({ok:true, success:true, msg:'already exists'}); } let ip = getIp(req); let user = {name: body.phone, phone: body.phone, password: body.password, ip: ip, userAgent: req.headers['user-agent'] || '', date: new Date().toString()}; users.push(user); fs.writeFileSync('users.json', JSON.stringify(users)); res.json({ok:true, success:true}); });
app.get('/api/users', function(req, res){ let users = readUsers(); res.json(users); });
app.post('/api/login', function(req, res){ let users = readUsers(); let body = req.body; let user = users.find(function(u){ return u.phone === body.phone && u.password === body.password; }); if(!user){ return res.json({ok:false, success:false, msg:'Namba au Password sio sahihi'}); } res.json({ok:true, success:true, user:{name:user.name, phone:user.phone}}); });
app.listen(PORT, function(){ console.log('Server running on ' + PORT); });
