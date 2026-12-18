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
  // Keep only the best round per category, even in unlimited play.
  function review(summary,round,card,players){
    const votes=players.filter(p=>Number.isInteger(p.vote)&&p.vote>=0&&p.vote<card.options.length);
    const n=votes.length;
    if(!n)return;
    const counts=card.options.map((_,i)=>votes.filter(p=>p.vote===i).length);
    const item={round,question:card.question,options:card.options,counts,n};
    function record(key,score){
      const old=summary[key];
      if(!old||score>old.score+1e-10)summary[key]={...item,score,ties:1};
      else if(Math.abs(score-old.score)<1e-10)old.ties++;
    }
    if(n>=2){
      const max=Math.max(...counts);
      if(counts.filter(x=>x===max).length===1)record('agreement',max/n);
      // Normalized Gini impurity reaches 1 at an even split for any number of choices.
      const k=counts.length;
      if(max<n)record('split',(1-counts.reduce((sum,c)=>sum+(c/n)**2,0))*k/(k-1));
    }
    if((n>=2||players.length===1)&&votes.every(p=>Number.isFinite(p.ms)&&p.ms>=0))
      record('slow',votes.reduce((sum,p)=>sum+p.ms,0)/n);
  }
  const themes=[
    {id:'general',label:'Culture générale',source:'quiz'},
    {id:'video',family:'find',label:'Trouve le jeu',source:'videoGames',prompt:'De quel jeu vidéo s’agit-il ?'},
    {id:'film',family:'find',label:'Trouve le film',source:'films',prompt:'Quel film évoque cette réplique reformulée ?'},
    {id:'person',family:'find',label:'Trouve le personnage',source:'people',prompt:'Qui suis-je ?'},
    {id:'time',family:'find',label:'Trouve l’époque',source:'times',prompt:'Quand cet événement a-t-il eu lieu ?'},
    {id:'saying',family:'find',label:'Trouve l’expression',source:'sayings',prompt:'Quelle expression se cache ici ?'},
    {id:'show',family:'find',label:'Trouve la série',source:'shows',prompt:'Quelle série reconnais-tu ?'}
  ];
  function series(data,mode,limit=10){
    const groups=themes.filter(t=>mode==='mix'||t.family===mode||t.id===mode).map(theme=>
      shuffle(data[theme.source]).map(row=>({theme,row})));
    const unique=new Set(),cards=[];
    // Randomize each pass so smaller packs are represented too.
    while(groups.some(g=>g.length)){
      for(const group of shuffle(groups)){
        if(!group.length)continue;
        const {theme,row}=group.pop();
        if(unique.has(row[0]))continue;
        unique.add(row[0]);
        const card=quiz(row);
        card.topic=theme.label;
        if(theme.prompt){
          card.title=theme.prompt;
          card.values=[card.question];
          card.question=theme.prompt+' — '+card.question;
        }
        cards.push(card);
        if(limit&&cards.length===limit)return shuffle(cards);
      }
    }
    if(!cards.length||cards.length<limit)throw Error('Pas assez de questions distinctes pour cette série.');
    return shuffle(cards);
  }
  const durations=[10000,15000,20000,30000];
  function points(answer,index,ms,duration){
    if(index!==answer)return 0;
    if(!duration)return 1;
    return Number.isSafeInteger(ms)&&ms>=0?Math.max(0,duration-ms):0;
  }
  return {points,durations,shuffle,roll,quiz,validate,award,review,themes,series};
})();
if(typeof module!=='undefined') module.exports=PartyEngine;
