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
    if(d.secret&&(!Array.isArray(d.secret)||d.secret.length<2||d.secret.length>100||
      d.secret.some(x=>!ok(x?.text)||!Number.isInteger(x.weight)||x.weight<1||x.weight>100)))throw Error('Ajoute au moins deux conséquences valides.');
    return d;
  }
  function suggestions(generate,used=[]){
    const blocked=new Set(used.map(s=>s.trim().toLowerCase()));
    const result=[];
    for(let i=0;i<200 && result.length<3;i++){
      const name=generate();
      if(!blocked.has(name.toLowerCase())){
        blocked.add(name.toLowerCase());
        result.push(name);
      }
    }
    return result;
  }
  function geometry(weights,selected){
    const total=weights.reduce((a,b)=>a+b,0);
    let angle=0;
    const slices=weights.map(w=>{
      const start=angle;
      angle+=360*w/total;
      return {start,end:angle,mid:(angle+start)/2};
    });
    return {slices,rotation:1440-slices[selected].mid};
  }
  function validateAdventure(pack){
    const text=s=>typeof s==='string'&&s.trim()&&s.length<=350;
    const list=(a,min,max)=>Array.isArray(a)&&a.length>=min&&a.length<=max;
    if(!text(pack?.title)||!list(pack.pools,1,4)||pack.pools.some(p=>!text(p.label)||!list(p.items,2,12)||
      !p.items.every(text)||new Set(p.items).size!==p.items.length))throw Error('Chaque roue doit avoir un titre et 2 à 12 valeurs distinctes.');
    if(pack.kind==='fortune')return pack;
    if(pack.kind!=='story'||!list(pack.nodes,2,40))throw Error('Histoire invalide.');
    const seen=new Set([0]);
    pack.nodes.forEach((node,i)=>{
      if(!seen.has(i)||!text(node?.text)||!list(node.choices,i?0:1,4))throw Error('Scène '+(i+1)+' vide ou inaccessible.');
      if([...node.text.matchAll(/\{(\d+)\}/g)].some(m=>!pack.pools[+m[1]]))throw Error('Roue inconnue.');
      for(const c of node.choices){
        if(!text(c?.label)||!Number.isInteger(c.to)||c.to<=i||!pack.nodes[c.to]||
          !Number.isInteger(c.points)||Math.abs(c.points)>100||
          (c.when!==undefined&&(!Number.isInteger(c.when)||!pack.pools[0].items[c.when])))throw Error('Vérifie les choix et destinations de la scène '+(i+1));
        seen.add(c.to);
      }
      if(node.choices.length&&!node.choices.some(c=>c.when===undefined))throw Error('Garde un choix sans condition par scène.');
    });
    return pack;
  }
  function scene(pack,state){
    const node=pack.nodes[state.at];
    return {text:node.text.replace(/\{(\d+)\}/g,(_,i)=>state.values[+i]),
      choices:node.choices.filter(c=>c.when===undefined||pack.pools[0].items[c.when]===state.values[0])};
  }
  function roll(d) {
    const values=[];
    d.wheels.forEach((pool,i)=>values.push(draw(pool,values[d.wheels.findIndex(p=>JSON.stringify(p)===JSON.stringify(pool))])));
    const fill=s=>s.replace(/\{(\d+)\}/g,(_,i)=>values[i]);
    const secret=d.secret&&draw(d.secret);
    return {title:d.title,question:fill(d.question),options:d.options.map(fill),values,
      spins:d.wheels.map((pool,i)=>({weights:pool.map(x=>x.weight),index:pool.findIndex(x=>x.text===values[i])})),
      ...(secret?{secret,reveal:{weights:d.secret.map(x=>x.weight),index:d.secret.findIndex(x=>x.text===secret)}}:{})};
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
          card.spins=[{weights:data[theme.source].map(()=>1),index:data[theme.source].indexOf(row)}];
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
  return {geometry,suggestions,validateAdventure,scene,draw,points,durations,shuffle,roll,quiz,validate,award,review,themes,series};
})();
if(typeof module!=='undefined') module.exports=PartyEngine;
