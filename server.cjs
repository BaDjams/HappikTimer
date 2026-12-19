// Serveur facultatif pour un réseau local de confiance. Node 20+.
const http=require('node:http'), fs=require('node:fs'), path=require('node:path');
const {randomInt,randomBytes}=require('node:crypto');
const {award,review,points,durations}=require('./www/engine.js');
const rooms=new Map();
const fail=message=>{throw Error(message)};
const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function act({action,code,token,name,card,index,round,game,ms,limit,duration,bet}){
  name=typeof name==='string'?name.trim().slice(0,22):'';
  if(action==='create'){
    if(!name||!['quiz','dilemma'].includes(game)||rooms.size>=200) fail('Création impossible');
    do {code=Array.from({length:6},()=>alphabet[randomInt(alphabet.length)]).join('')} while(rooms.has(code));
    rooms.set(code,{game,bet:game==="dilemma"&&bet===true,duration:game==="quiz"&&durations.includes(duration)?duration:0,limit:game==="quiz"&&limit===10?10:0,players:[],summary:{},round:0,phase:'lobby'});
    action='join';
  }
  const r=rooms.get(code);
  if(!r) fail('Salon introuvable ou expiré');
  if(action==='join'){
    if(r.phase!=='lobby'||!name||r.players.length>=24) fail('Partie commencée, salon plein ou pseudo manquant');
    if(r.players.some(p=>p.name.toLowerCase()===name.toLowerCase())) fail('Pseudo déjà pris');
    token=randomBytes(24).toString('hex');
    r.players.push({name,token,score:0});
  }
  const me=r.players.find(p=>p.token===token);
  if(!me) fail('Session inconnue');
  const host=r.players[0]===me;
  if(action==='start'){
    if(!host||r.phase!=='lobby'||r.players.length<2) fail('Il faut au moins deux joueurs');
    r.phase='ready';
  }
  if(action==='play'){
    if(!host||!['ready','result'].includes(r.phase)||round!==r.round) fail('Manche déjà lancée');
    if(!Array.isArray(card?.options)||card.options.length!==(r.game==='quiz'?4:2)||
      !Array.isArray(card.values)||card.values.length>4||
      ![card.title,card.question,...card.options,...card.values].every(x=>typeof x==='string'&&x.length<=4000)||
      (r.game==='quiz'&&(!Number.isInteger(card.answer)||card.answer<0||card.answer>3))) fail('Carte invalide');
    if(card.spins&&(!Array.isArray(card.spins)||card.spins.length!==card.values.length||
      card.spins.some(s=>!Array.isArray(s?.weights)||s.weights.length<2||s.weights.length>100||
      s.weights.some(w=>!Number.isInteger(w)||w<1||w>100)||!Number.isInteger(s.index)||!s.weights[s.index])))fail('Roue invalide');
    if(card.reveal&&(!Array.isArray(card.reveal.weights)||card.reveal.weights.length<2||card.reveal.weights.length>100||
      card.reveal.weights.some(w=>!Number.isInteger(w)||w<1||w>100)||!Number.isInteger(card.reveal.index)||
      !card.reveal.weights[card.reveal.index]))fail('Roue mystère invalide');
    if(card.secret!==undefined&&typeof card.secret!=='string')fail('Conséquence invalide');
    if(card.topic!==undefined&&typeof card.topic!=='string')fail('Thème invalide');
    r.card=card;r.phase='vote';r.round++;
    r.players.forEach(p=>delete p.vote);
  }
  if(action==='vote'){
    if(r.phase!=='vote'||round!==r.round||me.vote!=null||!Number.isInteger(index)||(!r.card.options[index]&&!(r.duration&&index===-1))) fail('Vote impossible');
    if(r.duration&&(!Number.isSafeInteger(ms)||ms<0))fail('Durée invalide');
    me.vote=r.duration&&ms>=r.duration?-1:index;
    me.ms=Number.isSafeInteger(ms)&&ms>=0?ms:null;
  }
  if(action==='reveal'&&(!host||r.phase!=='vote'||round!==r.round)) fail('Action impossible');
  if(r.phase==='vote'&&(action==='reveal'||r.players.every(p=>p.vote!=null))){
    review(r.summary,r.round,r.card,r.players);
    r.phase='result';
    if(r.game==='quiz') r.players.forEach(p=>{
      p.gain=points(r.card.answer,p.vote,p.ms,r.duration);
      p.score+=p.gain;
    });
    else r.counts=award(r.players);
    if(r.round===r.limit)r.phase='finished';
  }
  if(action==='finish'&&host&&r.phase==='result')r.phase='finished';
  if(action==='leave'){
    if(host) rooms.delete(code);
    else if(r.phase==='lobby') r.players.splice(r.players.indexOf(me),1);
    return {};
  }
  r.time=Date.now();
  const result=r.phase==='result'||r.phase==='finished';
  return {code,token,host,bet:r.bet,duration:r.duration,limit:r.limit,summary:r.phase==='finished'?r.summary:undefined,game:r.game,round:r.round,phase:r.phase,counts:result?r.counts:undefined,voted:me.vote!=null,
    card:r.card&&{...r.card,reveal:result?r.card.reveal:undefined,secret:result?r.card.secret:undefined,answer:result?r.card.answer:undefined},
    players:r.players.map(p=>({name:p.name,score:p.score,gain:result?p.gain:undefined,voted:p.vote!=null,vote:result&&r.game==='quiz'?p.vote:undefined,
      ...(r.phase==='finished'?{sheep:p.sheep,odd:p.odd,played:p.played,agree:p.agree}:{})}))};
}
setInterval(()=>{for(const [id,r] of rooms) if(Date.now()-r.time>7200000)rooms.delete(id)},60000).unref();
const types={'.html':'text/html','.css':'text/css','.js':'text/javascript','.png':'image/png','.json':'application/json','.webmanifest':'application/manifest+json'};
http.createServer(async(req,res)=>{
  res.setHeader('X-Content-Type-Options','nosniff');
  const url=req.url.split('?')[0];
  if(url==='/room'&&req.method==='POST'){
    res.setHeader('Content-Type','application/json');res.setHeader('Cache-Control','no-store');
    try{
      if(req.headers['content-type']!=='application/json') fail('Format invalide');
      let raw='';req.setEncoding('utf8');
      for await(const part of req){raw+=part;if(raw.length>32000)fail('Trop long')}
      res.end(JSON.stringify(act(JSON.parse(raw))));
    }catch(e){res.statusCode=400;res.end(JSON.stringify({error:e.message}))}
    return;
  }
  const file=url==='/'?'index.html':url.slice(1);
  const type=types[path.extname(file)];
  if(!type||!/^([\w-]+\/)*[\w.-]+$/.test(file)){res.writeHead(404).end();return}
  fs.readFile(path.join(__dirname,'www',file),(err,data)=>{
    if(err)res.writeHead(404).end();else res.writeHead(200,{'Content-Type':type}).end(data);
  });
}).listen(Number(process.env.PORT||8787),'0.0.0.0',function(){
  try {
  for(const a of Object.values(require('node:os').networkInterfaces()).flat())
    if(a.family==='IPv4') console.log('Happy Games  http://'+a.address+':'+this.address().port);
  } catch { console.log("Happy Games http://127.0.0.1:"+this.address().port) }
});
