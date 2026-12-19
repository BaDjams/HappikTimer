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
  card.secret='Un orchestre te suit.';
  card.reveal={weights:[1,3],index:1};
  for(let round=1;round<=2;round++){
    assert.equal((await send('play',{round:round-1,card},a)).phase,'vote');
    const one=await send('vote',{round,index:0,ms:1000},a);
    assert.equal(one.card.reveal,undefined);
    assert.equal(one.card.secret,undefined);assert.equal((await send("read",{},b)).card.secret,undefined);
    assert(!one.counts&&!('vote' in one.players[0]));
    assert((await send('vote',{round,index:1},a)).error);
    await send('vote',{round,index:1,ms:2000},b);
    const last=await send('vote',{round,index:1,ms:3000},c);
    assert.equal(last.card.secret,card.secret);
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
const scenarios=require('./www/packs/adventures.json');
test('Surnoms du Timer : trois choix distincts sans doublon avec les joueurs',()=>{
  const vm=require('node:vm'),source=require('node:fs').readFileSync('www/app.js','utf8');
  const code=source.slice(source.indexOf('const ANIMALS'),source.indexOf('const NB_ROUTES'))+
    source.match(/function pick\(arr\)[^]*?\n}/)[0]+source.match(/function makeNickname\(\)[^]*?\n}/)[0];
  const generate=vm.runInNewContext(code+'\nmakeNickname');
  const first=E.suggestions(generate);
  const second=E.suggestions(generate,first);
  assert.equal(new Set(first.concat(second)).size,6);
  assert.equal(E.suggestions(()=>first[0],first).length,0);
});
test('Roues pondérées : le milieu du secteur arrive sous le pointeur',()=>{
  for(const weights of [[1,2,4,1],Array(20).fill(1),[100,1]]){
    weights.forEach((w,i)=>{
      const {rotation,slices}=E.geometry(weights,i);
      const pointer=1440-rotation;
      assert(pointer>slices[i].start&&pointer<slices[i].end);
      assert(Math.abs(slices.at(-1).end-360)<1e-8);
    });
  }
});
test('Toutes les branches sont jouables, aucun cycle ni impasse',()=>{
  for(const p of scenarios){
    E.validateAdventure(p);
    if(p.kind==='fortune')continue;
    const visited=new Set();
    function visit(at,values){
      visited.add(at);
      const s=E.scene(p,{at,values});
      assert(!/\{\d+\}/.test(s.text));
      if(p.nodes[at].choices.length)assert(s.choices.length);
      for(const c of s.choices){assert(c.to>at);visit(c.to,values)}
    }
    for(const item of p.pools[0].items)visit(0,[item,...p.pools.slice(1).map(x=>x.items[0])]);
    assert.equal(visited.size,p.nodes.length);
    const broken=structuredClone(p);broken.nodes[0].choices[0].to=0;
    assert.throws(()=>E.validateAdventure(broken));
  }
});
test('Fortune, histoire, pari caché et dilemme roue par roue sur écran partagé',async()=>{
  const vm=require('node:vm'),fs=require('node:fs');
  let click;
  const fields={names:'Camille',scenario:'0',pack:'0'};
  const root={parentElement:{},addEventListener:(_,fn)=>click=fn,querySelector:()=>({})};
  const ctx=vm.createContext({clearInterval,PartyEngine:E,showScreen(){},location:{hash:''},localStorage:{getItem:()=>null,setItem(){}},
    performance,matchMedia:()=>({matches:true}),fetch:async path=>({json:()=>structuredClone(path.includes('adventures')?scenarios:pack)}),
    document:{querySelector:()=>root,getElementById:id=>({value:fields[id]||''})}});
  vm.runInContext(fs.readFileSync('www/games.js','utf8'),ctx);
  const tap=action=>click({target:{closest:()=>({dataset:{do:action}})}});
  for(const a of ['adv:fortune','adv:start','adv:spin:0','adv:spin:all','adv:go'])await tap(a);
  assert.match(root.innerHTML,/Rejouer/);
  fields.scenario='2';
  for(const a of ['home','adv:story','adv:start','adv:spin:all','adv:go','adv:choice:0','adv:choice:0','adv:choice:0','adv:end'])await tap(a);
  assert.match(root.innerHTML,/Camille · 6 pt/);
  for(const a of ['home','bet','local','play'])await tap(a);
  assert(!root.innerHTML.includes('Pour ceux qui ont accepté'));
  await tap('v0');assert.match(root.innerHTML,/Pour ceux qui ont accepté/);
  for(const a of ['home','dilemma','local','stage:menu','stage:0','play','play'])await tap(a);
  assert.match(root.innerHTML,/Tu préfères/);
  await tap('v1');assert.match(root.innerHTML,/Mérinos/);
});
test('Atelier : enregistrer, réouvrir et rejouer un pack personnel',async()=>{
  const vm=require('node:vm'),fs=require('node:fs');
  const db=new Map();
  const fields={title:'Balade',label0:'Objet',items0:'A\nB',text0:'Une surprise {0}',text1:'Bravo',
    'option0-0':'Suivant','points0-0':'5','to0-0':'1','condition0-0':'0',scenario:'4',names:'Gecko turbo'};
  function open(){
    let click;
    const root={parentElement:{},addEventListener:(_,fn)=>click=fn,querySelector:()=>({})};
    const ctx=vm.createContext({clearInterval,PartyEngine:E,showScreen(){},location:{hash:''},
      localStorage:{getItem:k=>db.get(k),setItem:(k,v)=>db.set(k,v)},matchMedia:()=>({matches:true}),
      fetch:async()=>({json:()=>structuredClone(scenarios)}),
      document:{querySelector:()=>root,getElementById:id=>({value:fields[id]||''})}});
    vm.runInContext(fs.readFileSync('www/games.js','utf8'),ctx);
    return async actions=>{
      for(const a of actions)await click({target:{closest:()=>({dataset:{do:a}})}});
      return root.innerHTML;
    };
  }
  assert.match(await open()(['adv:studio','adv:new:story','adv:save']),/Balade/);
  assert.match(await open()(['adv:story','adv:start','adv:spin:all','adv:go','adv:choice:0','adv:end']),/Gecko turbo · 5 pt/);
});
