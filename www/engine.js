const PartyEngine = (() => {
  function shuffle(list) {
    const a = list.slice();
    for(let i=a.length-1;i>0;i--){
      const j=Math.floor(Math.random()*(i+1));
      [a[i],a[j]]=[a[j],a[i]];
    }
    return a;
  }
  function draw(pool, exclude) {
    const choices=pool.filter(x=>x.text!==exclude);
    let r=Math.random()*choices.reduce((s,x)=>s+x.weight,0);
    return choices.find(x=>(r-=x.weight)<0).text;
  }
  function validate(d) {
    const ok=x=>typeof x==='string' && x.trim() && x.length<=200;
    if(!d || !ok(d.title)||!ok(d.question)||!Array.isArray(d.options)||d.options.length!==2||
       !d.options.every(ok)||!Array.isArray(d.wheels)||d.wheels.length>4) throw Error('Carte invalide');
    const template=[d.question,...d.options].join(' ');
    const refs=[...template.matchAll(/\{(\d+)\}/g)].map(m=>Number(m[1]));
    if(refs.some(i=>i>=d.wheels.length)||d.options[0]===d.options[1]) throw Error('Vérifie les choix et les numéros de roue.');
    d.wheels.forEach((pool,i)=>{
      if(!refs.includes(i)||!Array.isArray(pool)||pool.length<2||pool.length>100||
        pool.some(x=>!ok(x?.text)||!Number.isInteger(x.weight)||x.weight<1||x.weight>100)||
        new Set(pool.map(x=>x.text)).size!==pool.length) throw Error('Chaque roue doit être utilisée et contenir 2 à 100 valeurs distinctes, poids de 1 à 100.');
    });
    return d;
  }
  function roll(d) {
    const values=[];
    d.wheels.forEach((pool,i)=>values.push(draw(pool,values[d.wheels.findIndex(p=>JSON.stringify(p)===JSON.stringify(pool))])));
    const fill=s=>s.replace(/\{(\d+)\}/g,(_,i)=>values[i]);
    return {title:d.title,question:fill(d.question),options:d.options.map(fill),values};
  }
  function quiz([question,answer,...others]){
    const options=shuffle([answer,...others]);
    return {title:'Happy Quiz',question,options,answer:options.indexOf(answer),values:[]};
  }
  function award(players){
    const votes=players.filter(p=>p.vote===0||p.vote===1);
    const left=votes.filter(p=>p.vote===0).length;
    const counts=[left,votes.length-left];
    if(players.length===2 && votes.length===2){
      for(const player of players){
        player.played=(player.played||0)+1;
        player.agree=(player.agree||0)+Number(left!==1);
      }
    }else if(votes.length>=3 && counts[0]!==counts[1]){
      const majority=Number(counts[1]>counts[0]);
      for(const player of votes){
        const field=player.vote===majority?'sheep':'odd';
        player[field]=(player[field]||0)+1;
      }
    }
    return counts;
  }
  return {shuffle,roll,quiz,validate,award};
})();
if(typeof module!=='undefined') module.exports=PartyEngine;
