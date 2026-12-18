const Happy=(()=>{
  const root=document.querySelector('#party section'), E=PartyEngine;
  const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
  const btn=(label,action,style='')=>'<button class="'+style+'" data-do="'+action+'">'+label+'</button>';
  const back=btn('Accueil','home','link');
  const key='happy.games.v1';
  let summary={},shownAt,limit=0,duration=0,ticker=null,reading=false;
  const progress=n=>quiz()?'Question '+n+(limit?' / '+limit:''):'Manche '+n;
  let data,game,players,pack='all',bag=[],current,round,turn,room,poll,busy=false,generation=0;
  let custom=JSON.parse(localStorage.getItem(key)||'[]');
  function page(html,footer=back){
    clearInterval(ticker);ticker=null;
    root.innerHTML=html+'<p class="error" role="alert"></p>'+footer;
    root.parentElement.scrollTop=0;
  }
  function error(e){root.querySelector('.error').textContent=e.message}
  function home(){
    generation++;clearInterval(poll);room=null;showScreen('party');
    page('<h1>Happy <em>Games</em></h1><small>À quoi joue-t-on ?</small>'+
      btn('<b>◴</b><span>Happy Timer<small>Parcours solo et duels au chrono</small></span>','timer','tile')+
      btn('<b>?</b><span>Happy Quiz<small>Culture générale et famille « Trouve le… »</small></span>','quiz','tile gold')+
      btn('<b>A/B</b><span>Happy Dilemmes<small>Roues du hasard et votes secrets</small></span>','dilemma','tile pink')+
      btn('Rejoindre un salon','join')+btn('Mes packs de dilemmes','edit','link'),'');
  }
  const quiz=()=>game==='quiz';
  const heading=()=>'<h2>Happy '+(quiz()?'Quiz':'Dilemmes')+'</h2>';
  const nameField='<label>Ton pseudo<input id="nickname-party" maxlength="22" autocomplete="off"></label>';
  const val=id=>document.getElementById(id).value.trim();
  const themeOption=t=>'<option value="'+t.id+'">'+esc(t.label)+'</option>';
  function setup(){
    page(heading()+(quiz()? '<label>Thème du quiz<select id="pack"><option value="mix">Mix &amp; Match · tous les thèmes</option>'+
      E.themes.filter(t=>!t.family).map(themeOption).join('')+
      '<optgroup label="Famille · Trouve le…"><option value="find">Tous les « Trouve le… »</option>'+
      E.themes.filter(t=>t.family==='find').map(themeOption).join('')+'</optgroup>'+
      '</select></label><label>Durée de la partie<select id="length"><option value="10">10 questions</option><option value="0">Partie libre</option></select></label><label>Barème<select id="duration"><option value="0">Classique · 1 point par bonne réponse</option>'+
      E.durations.map(ms=>'<option value="'+ms+'">Contre-la-montre · '+ms/1000+' s</option>').join('')+
      '</select></label><small>Contre-la-montre · une bonne réponse rapporte les millisecondes restantes. Erreur ou délai dépassé = 0.</small>'  :
      '<small>À deux, mesurez votre complicité. Dès trois votes, la majorité marque un point Mouton, la minorité un point Bizarre. Égalité sans point. Deux classements au bilan.</small><label>Type de dilemme<select id="pack"><option value="all">Tous les modèles</option>'+
      data.decks.concat(custom).map((d,i)=>'<option value="'+i+'">'+esc(d.title)+'</option>').join('')+'</select></label>')+
      '<label>Sur cet appareil, un prénom par ligne<textarea rows="3" id="names" placeholder="Camille&#10;Alex"></textarea></label>'+
      btn('Jouer sur cet appareil','local','main')+'<small>Ou chacun sur son téléphone</small>'+nameField+btn('Créer un salon','create'));
  }
  function nextCard(){
    if(quiz()){
      if(!bag.length)bag=E.series(data,pack,limit);
      return bag.at(-1);
    }
    const list=data.decks.concat(custom);
    if(!bag.length) bag=E.shuffle(pack==='all'?list:[list[Number(pack)]]);
    const d=bag.pop();
    return E.roll(d);
  }
  function wheels(n,spin=false){
    return '<div class="row">'+Array.from({length:n},(_,i)=>'<div class="wheel"><div class="disc '+(spin?'spin':'')+'" style="animation-delay:'+i*.1+'s"></div></div>').join('')+'</div>';
  }
  function ready(){
    const list=data.decks.concat(custom);
    if(!quiz()&&!bag.length) bag=E.shuffle(pack==='all'?list:[list[Number(pack)]]);
    const upcoming=quiz()?nextCard():null;
    const d=quiz()?null:bag.at(-1), video=upcoming?.values.length, n=video?1:d?.wheels.length||0;
    page(heading()+'<small>'+progress(round+1)+'</small>'+(upcoming?'<h2>'+esc(upcoming.topic)+'</h2>'+(video?wheels(1):''):d?'<h2>'+esc(d.title)+'</h2>'+wheels(n):'')+
      btn(video?'Tourner la roue':n?'Lancer les roues':'Afficher la question','play','main'),quit);
  }
  const quit=btn('Quitter la partie','leave','link');
  function vote(){
    page('<small>'+progress(round)+(quiz()?' · '+esc(current.topic):'')+' · '+(room?'Vote secret':esc(players[turn].name))+'</small><h2>'+esc(current.question)+'</h2>'+
      (duration?'<div class="countdown"><output></output><progress max="'+duration+'" value="'+duration+'"></progress></div>':'')+
      current.options.map((o,i)=>btn(esc(o),'v'+i,'choice '+(i%2?'pink':''))).join(''),quit);
    shownAt=performance.now();
    if(duration){
      const label=root.querySelector('output'),bar=root.querySelector('progress');
      function tick(){
        const left=Math.max(0,duration-Math.round(performance.now()-shownAt));
        label.textContent=(left/1000).toFixed(3).replace('.',',')+' s';
        bar.value=left;
        if(!left&&!busy){
          clearInterval(ticker);ticker=null;
          dispatch('timeout');
        }
      }
      ticker=setInterval(tick,32);
      tick();
    }
  }
  function highlights(records){
    const categories=[
      ['agreement','Le plus grand accord','Aucun choix ne se détache.'],
      ['split','La plus divisive','Aucun vote partagé.'],
      ['slow','La plus prise de tête','Pas assez de réponses chronométrées.']
    ];
    return '<h2>Les temps forts</h2>'+categories.map(([key,title,empty])=>{
      if(players.length===1&&key!=='slow')return '';
      const card=records[key];
      if(!card)return '<small>'+title+' · '+empty+'</small>';
      const label=key==='slow'?(card.score/1000).toLocaleString('fr-FR',{minimumFractionDigits:1,maximumFractionDigits:1})+' s en moyenne':
        key==='agreement'?Math.round(card.score*100)+' % d’accord':
        card.counts.map(c=>Math.round(c*100/card.n)).join(' / ')+' %';
      return '<article class="highlight"><small>'+title+' · Manche '+card.round+'</small><strong>'+label+
        '</strong><p>'+esc(card.question)+'</p>'+card.options.map((o,i)=>
          '<div><span>'+esc(o)+'</span><b>'+card.counts[i]+' / '+card.n+'</b></div>').join('')+
        (card.ties>1?'<small>'+card.ties+' manches ex æquo · première affichée</small>':'')+'</article>';
    }).join('');
  }
  function ranking(){
    return players.slice().sort((a,b)=>b.score-a.score).map(p=>esc(p.name)+' · '+p.score+' pt'+
      (duration?' <small>'+(p.vote===-1?'Temps écoulé · ':'')+'+'+(p.gain||0)+' pt sur cette question</small>':'')).join('<br>');
  }
  function finish(){
    let body='';
    if(quiz()) body=ranking();
    else if(players.length===2){
      const {played=0,agree=0}=players[0];
      body=played?'<h1>'+Math.round(100*agree/played)+' %</h1> de complicité · '+agree+' accords sur '+played:'Aucun vote commun';
    }else if(players.length>2){
      for(const [field,title] of [['sheep','Mouton'],['odd','Bizarre']]){
        const ordered=players.slice().sort((a,b)=>(b[field]||0)-(a[field]||0));
        const max=ordered[0][field]||0;
        body+='<div class="choice '+(field==='odd'?'pink':'')+'"><strong>'+title+'</strong><br>'+
          (max?ordered.map(p=>'<small>'+(p[field]===max?'★ ':'')+esc(p.name)+' · '+(p[field]||0)+'</small>').join(''):'Aucun point')+'</div>';
      }
    }else body='Partie solo terminée';
    const last=quiz()&&limit===round?'<article class="highlight"><small>Dernière question</small>'+esc(current.question)+'<strong>Bonne réponse · '+esc(current.options[current.answer])+'</strong></article>':'';
    page('<h2>Bilan · '+round+(quiz()?' questions':' manche(s)')+'</h2>'+body+last+highlights(room?room.summary:summary),btn('Accueil','leave','link'));
  }
  function result(){
    if(!room)E.review(summary,round,current,players);
    if(quiz()&&round===limit)return finish();
    const counts=quiz()?null:(room?room.counts:E.award(players));
    const total=counts?counts[0]+counts[1]:players.filter(p=>p.vote>=0&&p.vote!=null).length;
    page('<small>'+progress(round)+' · '+total+' vote(s)</small><h2>'+esc(current.question)+'</h2>'+
      current.options.map((o,i)=>{
        const group=players.filter(p=>p.vote===i);
        return '<div class="choice '+(i%2?'pink':'')+'"><strong>'+esc(o)+'</strong><small>'+
          (quiz()?(i===current.answer?'Bonne réponse · ':'')+group.map(p=>esc(p.name)).join(', '):
          (total?Math.round(counts[i]*100/total)+' % · ':'')+counts[i]+' vote(s)')+'</small></div>';
      }).join('')+(quiz()?ranking():'')+
      (counts&&players.length>2?(total<3?'Moins de trois votes · aucun point':counts[0]===counts[1]?'Égalité · aucun point':'Majorité +1 Mouton · minorité +1 Bizarre'):'')+
      (!room||room.host?btn('Manche suivante','next','main')+btn('Terminer et voir le bilan','finish'):'En attente de la prochaine manche…'),quit);
  }
  async function api(action,extra={}){
    const res=await fetch('./room',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({action,code:room?.code,token:room?.token,round,...extra})}).catch(()=>null);
    if(!res||!res.headers.get('content-type')?.includes('application/json'))
      throw Error('Sur le PC, lance Happy-Games.cmd avec Node.js, puis ouvre l’adresse Wi-Fi affichée dans le navigateur de chaque joueur.');
    const r=await res.json();if(r.error) throw Error(r.error);return r;
  }
  async function sync(action,extra){
    const g=generation,previous=room,r=await api(action,extra);
    if(g!==generation||(action==='read'&&(busy||room!==previous)))return;
    const same=room?.round===r.round&&room?.phase===r.phase;
    if(same&&JSON.stringify(room)===JSON.stringify(r)){error(Error(''));return}
    const wasVoted=room?.voted;
    room=r;duration=r.duration;limit=r.limit;round=r.round;players=r.players;game=r.game;current=r.card;
    if(!poll)poll=setInterval(async()=>{
      if(busy||reading||!room)return;
      reading=true;try{await sync('read')}catch(e){error(e)}finally{reading=false}
    },1500);
    if(r.phase==='finished'){clearInterval(poll);poll=null;finish();}
    else if(r.phase==='lobby'){
      page(heading()+'<small>Code du salon</small><strong class="code">'+r.code+'</strong><small>Sur le même Wi-Fi, ouvrez ce lien</small><input readonly value="'+esc(location.origin+location.pathname+'#'+r.code)+'" onclick="this.select()">'+
        players.map(p=>esc(p.name)).join(' · ')+(r.host?btn('Commencer','start','main'):'En attente du lancement…'),quit);
    }else if(r.phase==='ready'){
      if(r.host)ready();else page('Le premier tirage arrive…',quit);
    }else if(r.phase==='result') result();
    else if(r.voted){
      page('<h2>Vote enregistré</h2>'+players.filter(p=>p.voted).length+' / '+players.length+' votes'+
        (r.host?btn('Clore le vote maintenant','reveal'):'En attente des autres joueurs…'),quit);
    }else if(!same||wasVoted){
      if(action==='read')busy=true;
      try{await animate()}finally{if(action==='read')busy=false}
    }
  }
  async function animate(){
    if(current.values.length){
      page('<h2>'+esc(current.title)+'</h2>'+wheels(current.values.length,true),'');
      if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
        const slots=document.createElement('div');
        root.append(slots);
        await new Promise(resolve=>setTimeout(resolve,950));
        for(const value of current.values){
          const line=document.createElement('strong');
          line.textContent=value;
          slots.append(line,document.createElement('br'));
          await new Promise(resolve=>setTimeout(resolve,300));
        }
        await new Promise(resolve=>setTimeout(resolve,550));
      }
    }
    vote();
  }
  function editor(){
    page('<h2>Mes packs</h2>'+custom.map((d,i)=>btn(esc(d.title),'edit'+i)).join('')+
      btn('Nouveau modèle','new','main')+
      '<label>Pack à partager en JSON<textarea id="json" rows="4">'+esc(JSON.stringify({version:1,decks:custom}))+'</textarea></label>'+
      btn('Sélectionner pour copier','copy')+btn('Importer le texte et ajouter les modèles','import'));
  }
  function form(i){
    const d=custom[i]||{title:'',question:'Tu préfères…',options:['{0} avec {1}','{2} avec {3}'],wheels:[]};
    page('<h2>Créer un dilemme</h2>'+[d.title,d.question,...d.options].map((x,j)=>'<label>'+['Titre','Question','Choix A','Choix B'][j]+'<input id="f'+j+'" maxlength="200" value="'+esc(x)+'"></label>').join('')+
      '<small>Place {0} à {3} dans tes textes. Remplis les roues dans l’ordre, une idée par ligne. Ajoute |3 pour tripler son poids. Laisse tout vide pour un dilemme fixe.</small>'+
      [0,1,2,3].map(j=>'<label>Roue {'+j+'}<textarea id="w'+j+'" placeholder="Un dragon&#10;Un lama|3">'+esc((d.wheels[j]||[]).map(x=>x.text+'|'+x.weight).join('\n'))+'</textarea></label>').join('')+
      btn('Enregistrer','save'+i,'main')+(custom[i]?btn('Supprimer','del'+i):''),btn('Annuler','edit'));
  }
  function save(list){
    list.forEach(E.validate);localStorage.setItem(key,JSON.stringify(list));custom=list;editor();
  }
  async function handle(a){
    if(a==='timer')return showScreen('screen-home');
    if(a==='home')return home();
    if(a==='edit')return editor();
    if(a==='new')return form(custom.length);
    if(a.startsWith('edit'))return form(+a.slice(4));
    if(a.startsWith('del'))return confirm('Supprimer ce modèle ?')&&save(custom.filter((_,i)=>i!==+a.slice(3)));
    if(a==='copy')return document.getElementById('json').select();
    if(a==='import'){
      const obj=JSON.parse(val('json'));
      if(obj.version!==1||!Array.isArray(obj.decks)||obj.decks.length>100)throw Error('Pack invalide');
      return save(custom.concat(obj.decks));
    }
    if(a.startsWith('save')){
      const list=custom.slice();
      const sets=[0,1,2,3].map(i=>val('w'+i));
      while(sets.at(-1)==='')sets.pop();
      list[+a.slice(4)]={title:val('f0'),question:val('f1'),options:[val('f2'),val('f3')],
        wheels:sets.map(s=>s.split('\n').map(line=>{
          const [text,weight='1']=line.split('|');return {text:text.trim(),weight:Number(weight)};
        }))};
      return save(list);
    }
    if(a==='leave'){
      if(room?.phase!=='finished'&&!confirm(room?.host?'Fermer le salon pour tous ?':'Quitter la partie ?'))return;
      if(room&&room.phase!=='finished')api('leave').catch(()=>{});
      clearInterval(poll);poll=null;return home();
    }
    if(a==='join')return page('<h2>Rejoindre un salon</h2>'+nameField+'<label>Code du salon<input id="code" maxlength="6" value="'+esc(location.hash.slice(1,7))+'"></label>'+btn('Rejoindre','enter','main'));
    if(a==='enter')return sync('join',{name:val('nickname-party'),code:val('code').toUpperCase()});
    if(!data&&!room){
      const json=await (await fetch('packs/party.json')).json();
      json.decks.forEach(d=>{d.wheels=d.wheels.map(k=>json.pools[k].map(text=>({text,weight:1})));E.validate(d)});
      data=json;
    }
    if(a==='quiz'||a==='dilemma'){game=a;return setup()}
    if(a==='local'||a==='create'){
      bag=[];round=0;summary={};pack=val('pack');
      duration=quiz()&&E.durations.includes(+val('duration'))?+val('duration'):0;
      limit=quiz()&&val('length')==='10'?10:0;
      if(quiz())bag=E.series(data,pack,limit);
      if(a==='create')return sync('create',{game,limit,duration,name:val('nickname-party')});
      const names=val('names').split('\n').map(s=>s.trim().slice(0,22)).filter(Boolean);
      if(!names.length)names.push('Solo');
      if(new Set(names).size!==names.length)throw Error('Choisis des prénoms différents.');
      players=names.map(name=>({name,score:0}));return ready();
    }
    if(a==='start'||a==='reveal')return sync(a);
    if(a==='finish')return room?sync('finish'):finish();
    if(a==='next')return ready();
    if(a==='play'){
      const card=nextCard();
      if(room){
        await sync('play',{card});
        if(quiz())bag.pop();
        return;
      }
      if(quiz())bag.pop();
      current=card;turn=0;round++;return animate();
    }
    if(a==='pass')return quiz()&&current.values.length?animate():vote();
    if(a==='timeout'||/^v\d$/.test(a)){
      const ms=Math.round(performance.now()-shownAt);
      const index=a==='timeout'||(duration&&ms>=duration)?-1:+a[1];
      if(room)return sync('vote',{index,ms});
      players[turn].ms=ms;
      players[turn].vote=index;
      if(quiz()){
        const gain=E.points(current.answer,index,ms,duration);
        players[turn].gain=gain;
        players[turn].score+=gain;
      }
      if(++turn===players.length)return result();
      page('<h2>Passe l’appareil à '+esc(players[turn].name)+'</h2>'+btn('À moi de jouer','pass','main'),quit);
    }
  }
  async function dispatch(a){
    if(!a||busy)return;
    busy=true;try{await handle(a)}catch(err){error(err)}finally{busy=false}
  }
  root.addEventListener('click',e=>dispatch(e.target.closest('button')?.dataset.do));
  home();
  if(/^#[A-Z2-9]{6}$/.test(location.hash))handle('join');
  return {home};
})();
