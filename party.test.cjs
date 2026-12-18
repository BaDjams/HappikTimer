const test=require('node:test');
const assert=require('node:assert/strict');
const E=require('./www/engine.js');
const pack=require('./www/packs/party.json');
test('Tirages et validation des packs',()=>{
  for(const d of pack.decks){
    const deck=E.validate({...d,wheels:d.wheels.map(k=>pack.pools[k].map(text=>({text,weight:1})))});
    for(let i=0;i<100;i++){
      const c=E.roll(deck);
      assert(!JSON.stringify(c).includes('{0}'));
      assert.notEqual(c.options[0],c.options[1]);
    }
  }
  for(const q of pack.quiz){
    const c=E.quiz(q);assert.equal(c.options[c.answer],q[1]);
  }
});
test('Mouton, Bizarre, égalité, abstention et duo',()=>{
  const p=[0,0,1,null].map(vote=>({vote}));
  assert.deepEqual(E.award(p),[2,1]);
  assert.equal(p[0].sheep,1);assert.equal(p[2].odd,1);assert.equal(p[3].odd,undefined);
  p[3].vote=1;E.award(p);assert.equal(p[0].sheep,1);assert.equal(p[2].odd,1);
  const duo=p.slice(0,2);E.award(duo);duo[0].vote=1;E.award(duo);
  assert.equal(duo[0].played,2);assert.equal(duo[0].agree,1);
});
test('Salon à trois clients, secrets et bilan',async t=>{
  const child=require('node:child_process').spawn(process.execPath,['server.cjs'],{env:{...process.env,PORT:'0'}});
  t.after(()=>child.kill());
  const [msg]=await require('node:events').once(child.stdout,'data');
  const url='http://127.0.0.1:'+String(msg).match(/:(\d+)/)[1];
  async function send(action,extra={},user={}){
    const res=await fetch(url+'/room',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({action,code:user.code,token:user.token,...extra})});
    return res.json();
  }
  const a=await send('create',{game:'dilemma',name:'A'});
  const b=await send('join',{code:a.code,name:'B'}),c=await send('join',{code:a.code,name:'C'});
  assert.equal((await send('start',{},a)).phase,'ready');
  const card=E.roll(pack.decks[5]);
  for(let round=1;round<=2;round++){
    assert.equal((await send('play',{round:round-1,card},a)).phase,'vote');
    const one=await send('vote',{round,index:0,ms:1000},a);
    assert(!one.counts&&!('vote' in one.players[0]));
    assert((await send('vote',{round,index:1},a)).error);
    await send('vote',{round,index:1,ms:2000},b);
    const last=await send('vote',{round,index:1,ms:3000},c);
    assert.deepEqual(last.counts,[1,2]);assert(!('vote' in last.players[0]));
  }
  const end=await send('finish',{},a);
  assert.equal(end.summary.slow.score,2000);assert.equal(end.summary.split.ties,2);assert.equal(end.summary.agreement.round,1);
  assert.equal(end.players[0].odd,2);assert.equal(end.players[2].sheep,2);
  const host=await send("create",{game:"quiz",name:"A",limit:10});
  const guest=await send("join",{code:host.code,name:"B"});
  await send("start",{},host);
  const series=E.series(pack,'mix');
  for(const [index,card] of series.entries()){
    const round=index+1;
    const first=await send("play",{round:index,card},host);
    const second=await send("read",{},guest);
    assert.deepEqual(first.card,second.card);assert.equal(second.card.answer,undefined);
    assert.equal(second.limit,10);
    await send("vote",{round,index:card.answer,ms:2400},guest);
    const result=await send("vote",{round,index:card.answer,ms:1200},host);
    assert.equal(result.card.answer,card.answer);assert.equal(result.players[1].score,round);
    assert.equal(result.phase,round===10?'finished':'result');
  }
  const timed=await send('create',{name:'A',game:'quiz',duration:15000});
  const other=await send('join',{code:timed.code,name:'B'});
  await send('start',{},timed);
  const question=series[0];
  await send('play',{round:0,card:question},timed);
  assert.equal((await send('read',{},other)).duration,15000);
  await send('vote',{round:1,index:question.answer,ms:3456},timed);
  const timedResult=await send('vote',{round:1,index:question.answer,ms:15000},other);
  assert.deepEqual(timedResult.players.map(p=>p.score),[11544,0]);
  assert.equal(timedResult.players[1].vote,-1);
  const done=await send('read',{},guest);
  assert.equal(done.phase,'finished');assert.equal(done.summary.slow.ties,10);
  assert((await send('play',{round:10,card:series[0]},host)).error);
});
test('Temps forts : unanimité, partage à deux ou quatre, durées et abstentions',()=>{
  const summary={};
  const add=(round,options,votes)=>E.review(summary,round,{question:'Q'+round,options},
    votes.map(([vote,ms])=>({vote,ms})));
  add(1,['A','B'],[[1,100],[1,200],[1,300]]);
  assert.equal(summary.agreement.score,1);assert(!summary.split);
  add(2,['A','B'],[[0,6000],[1,4000],[null,90000]]);
  assert.equal(summary.split.score,1);assert.equal(summary.slow.score,5000);
  add(3,['A','B'],[[0,10000],[1,10],[1,10]]);
  assert.equal(summary.slow.round,2);
  add(4,['A','B'],[[1,99999],[null,0]]);
  assert.equal(summary.agreement.ties,1);assert.equal(summary.slow.round,2);
  const quiz={};
  for(const [i,votes] of [[1,[0,0,1,1]],[2,[0,1,2,3]]])
    E.review(quiz,i,{question:'Test',options:['A','B','C','D']},votes.map(vote=>({vote,ms:123})));
  assert.equal(quiz.split.round,2);assert.deepEqual(quiz.split.counts,[1,1,1,1]);
  assert.equal(quiz.slow.ties,2);assert(!quiz.agreement);
});
test('Écran partagé : temps de passage exclu et bilan affiché',async()=>{
  const vm=require('node:vm'),fs=require('node:fs');
  let click,clock=0;
  const root={parentElement:{},addEventListener:(_,fn)=>click=fn,querySelector:()=>({})};
  const ctx=vm.createContext({clearInterval,PartyEngine:E,showScreen(){},location:{hash:''},localStorage:{getItem:()=>null},
    performance:{now:()=>clock},fetch:async()=>({json:()=>structuredClone(pack)}),
    document:{querySelector:()=>root,getElementById:id=>({value:id==='names'?'Alice\nBob':'5'})}});
  vm.runInContext(fs.readFileSync('www/games.js','utf8'),ctx);
  const tap=action=>click({target:{closest:()=>({dataset:{do:action}})}});
  await tap('dilemma');await tap('local');await tap('play');
  clock=2000;await tap('v0');clock+=55000;await tap('pass');clock+=4000;
  await tap('v1');await tap('finish');
  assert.match(root.innerHTML,/3,0 s en moyenne/);
  assert.match(root.innerHTML,/50 \/ 50 %/);
});
test('Trouve le jeu : roue, vingt indices sans répétition, réponse et reprise',async()=>{
  const vm=require('node:vm'),fs=require('node:fs');
  let click;
  const root={parentElement:{},addEventListener:(_,fn)=>click=fn,querySelector:()=>({})};
  const ctx=vm.createContext({clearInterval,PartyEngine:E,showScreen(){},location:{hash:''},localStorage:{getItem:()=>null},
    performance,matchMedia:()=>({matches:true}),fetch:async()=>({json:()=>structuredClone(pack)}),
    document:{querySelector:()=>root,getElementById:id=>({value:id==='names'?'Alice':'video'})}});
  vm.runInContext(fs.readFileSync('www/games.js','utf8'),ctx);
  const tap=action=>click({target:{closest:()=>({dataset:{do:action}})}});
  await tap('quiz');await tap('local');
  const seen=new Set();
  for(let i=0;i<=20;i++){
    assert.match(root.innerHTML,/Tourner la roue/);
    await tap('play');
    const q=pack.videoGames.find(([clue])=>root.innerHTML.includes(clue));
    assert(q);if(i<20)assert(!seen.has(q));seen.add(q);
    const options=Array.from(root.innerHTML.matchAll(/data-do="v[0-3]">([^<]+)/g),m=>m[1].replaceAll('&amp;','&'));
    assert.equal(new Set(options).size,4);
    await tap('v'+options.indexOf(q[1]));
    assert(root.innerHTML.includes('Alice · '+(i+1)+' pt'));
    await tap('next');
  }
  assert.equal(seen.size,20);
});

test('Séries thématiques et mixtes sans doublons',()=>{
  for(const [mode,count] of [['general',0],['video',10],['find',10]]){
    const cards=E.series(pack,mode);
    assert.equal(cards.length,10);
    assert.equal(new Set(cards.map(c=>c.question)).size,10);
    assert.equal(cards.filter(c=>c.values.length).length,count);
  }
});
test('Mix local : bilan automatique à la dixième réponse',async()=>{
  const vm=require('node:vm'),fs=require('node:fs');
  let click;
  const root={parentElement:{},addEventListener:(_,fn)=>click=fn,querySelector:()=>({})};
  const ctx=vm.createContext({clearInterval,PartyEngine:E,showScreen(){},location:{hash:''},localStorage:{getItem:()=>null},
    performance,matchMedia:()=>({matches:true}),fetch:async()=>({json:()=>structuredClone(pack)}),
    document:{querySelector:()=>root,getElementById:id=>({value:id==='names'?'Alice':id==='length'?'10':'mix'})}});
  vm.runInContext(fs.readFileSync('www/games.js','utf8'),ctx);
  const tap=action=>click({target:{closest:()=>({dataset:{do:action}})}});
  await tap('quiz');await tap('local');

  let wheels=0;
  for(let n=1;n<=10;n++){
    assert(root.innerHTML.includes('Question '+n+' / 10'));
    if(root.innerHTML.includes('Tourner la roue'))wheels++;
    await tap('play');await tap('v0');
    if(n<10)await tap('next');
  }
  assert([8,9].includes(wheels));
  assert.match(root.innerHTML,/Bilan · 10 questions/);
  assert.match(root.innerHTML,/Bonne réponse/);
  assert(!root.innerHTML.includes('Manche suivante'));
});
test('Points au millième et borne de fin',()=>{
  for(const d of E.durations){
    assert.equal(E.points(1,1,d-1,d),1);
    assert.equal(E.points(1,1,d,d),0);
    assert.equal(E.points(1,1,d+1,d),0);
    assert.equal(E.points(1,2,1,d),0);
    assert.equal(E.points(1,1,-1,d),0);
    assert.equal(E.points(1,1,3456,d),d-3456);
  }
});
test('Chrono local : points puis expiration sans clic',async()=>{
  const vm=require('node:vm'),fs=require('node:fs');
  let click,clock=0,tick;
  const root={parentElement:{},addEventListener:(_,fn)=>click=fn,querySelector:()=>({})};
  const ctx=vm.createContext({clearInterval(){},setInterval(fn){tick=fn;return 1},
    PartyEngine:E,showScreen(){},location:{hash:''},localStorage:{getItem:()=>null},
    performance:{now:()=>clock},fetch:async()=>({json:()=>structuredClone(pack)}),
    document:{querySelector:()=>root,getElementById:id=>({value:({names:'Alice',pack:'general',duration:'15000',length:'10'})[id]})}});
  vm.runInContext(fs.readFileSync('www/games.js','utf8'),ctx);
  const tap=action=>click({target:{closest:()=>({dataset:{do:action}})}});
  await tap('quiz');await tap('local');await tap('play');
  const q=pack.quiz.find(([question])=>root.innerHTML.includes(question));
  const options=Array.from(root.innerHTML.matchAll(/data-do="v[0-3]">([^<]+)/g),m=>m[1]);
  clock=3456;await tap('v'+options.indexOf(q[1]));
  assert.match(root.innerHTML,/Alice · 11544 pt/);
  await tap('next');await tap('play');clock+=15000;tick();
  assert.match(root.innerHTML,/Temps écoulé/);
  assert.match(root.innerHTML,/Alice · 11544 pt/);
});
test('Famille Trouve le… : 120 cartes, six roues, choix distincts et corrigés',()=>{
  const themes=E.themes.filter(t=>t.family==='find');
  assert.equal(themes.length,6);
  const clues=new Set();
  for(const t of themes){
    const cards=E.series(pack,t.id,0);
    assert.equal(cards.length,20);
    assert.equal(E.series(pack,t.id).length,10);
    for(const c of cards){
      assert.equal(c.topic,t.label);
      assert.equal(c.values.length,1);
      const clue=c.values[0];
      assert(!clues.has(clue));clues.add(clue);
      const row=pack[t.source].find(r=>r[0]===clue);
      assert.equal(c.options[c.answer],row[1]);
      assert.equal(new Set(c.options).size,4);
      assert.equal(c.options.length,4);
      assert(c.question.includes(clue));
    }
  }
  assert.equal(clues.size,120);
});
test('Famille seule et Mix & Match couvrent leurs thèmes sans doublon',()=>{
  for(const [mode,size,topics] of [['find',120,6],['mix',136,7]]){
    assert.equal(E.series(pack,mode,0).length,size);
    for(let i=0;i<50;i++){
      const cards=E.series(pack,mode);
      assert.equal(new Set(cards.map(c=>c.question)).size,10);
      const labels=new Set(cards.map(c=>c.topic));
      assert.equal(labels.size,topics);
      assert.equal(labels.has('Culture générale'),mode==='mix');
      for(const label of labels)assert(cards.filter(c=>c.topic===label).length<=2);
    }
  }
});
