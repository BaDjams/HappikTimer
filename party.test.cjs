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
    const one=await send('vote',{round,index:0},a);
    assert(!one.counts&&!('vote' in one.players[0]));
    assert((await send('vote',{round,index:1},a)).error);
    await send('vote',{round,index:1},b);
    const last=await send('vote',{round,index:1},c);
    assert.deepEqual(last.counts,[1,2]);assert(!('vote' in last.players[0]));
  }
  const end=await send('finish',{},a);
  assert.equal(end.players[0].odd,2);assert.equal(end.players[2].sheep,2);
});
