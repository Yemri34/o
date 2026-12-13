(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const dialog = byId('menu-dialog');
  const content = byId('dialog-content');
  const launcher = byId('launcher');
  const screen = byId('game-screen');
  const canvas = byId('city');
  const audio = window.ViceAudio;
  const icons = (name, extra = '') => '<svg aria-hidden="true" class="ico '+extra+'"><use href="#'+name+'"/></svg>';
  const money = value => '$' + Math.floor(value).toLocaleString('en-US');
  const chapterNames = ['Night Shift','Signal Run','Last Exit'];
  const descriptions = [
    'A delivery gone wrong. One night to make it out.',
    'Three signal beacons. One reel to get across town.',
    'Race the checkpoints. Make the last ferry out of Viceport.'
  ];
  const colors = [
    ['#ee613b','Afterburn Orange',0], ['#1eac9a','Lagoon Teal',150],
    ['#d9b447','Marina Gold',29], ['#9c75be','Orchid Violet',274],
    ['#5f8ebb','Pacific Blue',197], ['#c0c6c4','Silver Mist',0]
  ];
  let inGame = false, activeDialog = '', returnDialog = '', lastHud, game, toastTimer;
  let disposeMap = () => {};
  const mapLayers = {showTransit:true,showPlaces:true};
  let soundOn = true, radioWanted = false, hasStorage = true;
  let touchControls = 'auto';
  try {
    soundOn = localStorage.getItem('mv.sound') !== 'off';
    const savedControls = localStorage.getItem('mv.touch-controls');
    if (['on','off'].includes(savedControls)) touchControls = savedControls;
    localStorage.setItem('mv.storage', '1');
  } catch { hasStorage = false; }
  const hud = window.MetroHUD.create(byId('game-hud'), {
    key:(key,down) => game.touchKey(key,down), stick:(x,forward) => game.setStick(x,forward),
    action:name => game.action(name),
    pause:() => game.action('pause'), inventory:() => game.action('inventory'), map:() => showDialog('map')
  });
  game = window.MetroGame.create(canvas, {
    onHud: data => {lastHud=data; hud.update(data);audio.setDriving(inGame && !dialog.open && data.driving);},
    onEvent: message => hud.notice(message),
    onPause: () => showDialog('pause'), onShop: () => showDialog('armory'),
    onAudio: (name,value) => audio.event(name,value)
  });
  hud.setTouchControls(touchControls);
  function readMenu() {
    const save = game.getSave();
    const replay = save.completed === 3;
    const chapter = replay ? 0 : save.chapter-1;
    byId('story-name').textContent = chapterNames[chapter];
    byId('chapter-tag').textContent = 'MISSION '+String(chapter+1).padStart(2,'0');
    byId('story-description').textContent = descriptions[chapter];
    byId('play-story').querySelector('span').textContent = replay ? 'REPLAY STORY' : save.checkpoint ? 'CONTINUE STORY' : 'PLAY STORY';
    byId('save-status').textContent = !hasStorage ? 'SESSION SAVE' : save.checkpoint || save.completed ? 'PROGRESS SAVED LOCALLY' : 'LOCAL SAVE READY';
  }
  function message(value) {
    const toast = byId('toast'); toast.hidden=false;toast.textContent=value;
    clearTimeout(toastTimer);toastTimer=setTimeout(()=>{toast.hidden=true;},2600);
  }
  function updateAudio() {
    const button=byId('toggle-sound'), state=audio.getState(), track=audio.getTrack();
    button.setAttribute('aria-pressed',String(soundOn));
    button.querySelector('use').setAttribute('href',soundOn?'#sound-on':'#sound-off');
    button.querySelector('span').textContent=soundOn?'SOUND ON':'SOUND OFF';
    byId('radio-track').textContent=track.name;
    byId('radio-frequency').textContent=track.frequency;
    const toggle=byId('radio-toggle');
    toggle.closest('.radio').classList.toggle('active',state.playing);
    toggle.title=state.playing?'Pause radio':'Play radio';
    toggle.setAttribute('aria-label',toggle.title);
    toggle.setAttribute('aria-pressed',String(state.playing));
    toggle.querySelector('use').setAttribute('href',state.playing?'#pause':'#play-icon');
  }
  function rememberSound() {
    try{localStorage.setItem('mv.sound',soundOn?'on':'off');}catch{}
  }
  function toggleSound() {
    soundOn = !soundOn;audio.enable(soundOn);rememberSound();
    if(soundOn && radioWanted) audio.playRadio(true);
    if(soundOn && inGame && !dialog.open) audio.setDriving(Boolean(lastHud?.driving));
    updateAudio();
  }
  function toggleRadio() {
    radioWanted=!audio.getState().playing;
    if(radioWanted && !soundOn){soundOn=true;rememberSound();}
    audio.playRadio(radioWanted);updateAudio();
  }
  function nextTrack(){audio.nextTrack();updateAudio();}
  function start(mode) {
    disposeMap();
    if(dialog.open)dialog.close();
    activeDialog='';returnDialog='';
    inGame=true;launcher.hidden=true;screen.hidden=false;
    window.scrollTo(0,0);hud.show(true);audio.enable(soundOn);
    if(radioWanted && soundOn)audio.playRadio(true);
    game.start(mode);canvas.focus({preventScroll:true});
  }
  function mainMenu(){
    game.stop();audio.setDriving(false);inGame=false;lastHud=null;hud.show(false);
    activeDialog='';returnDialog='';if(dialog.open)dialog.close();
    screen.hidden=true;launcher.hidden=false;readMenu();updateAudio();byId('play-story').focus({preventScroll:true});
  }
  function closeDialog(){
    disposeMap();
    if(returnDialog){const parent=returnDialog;returnDialog='';showDialog(parent);return;}
    activeDialog='';dialog.close();
    if(inGame){hud.show(true);game.resume();canvas.focus({preventScroll:true});}
    else readMenu();
  }
  function dialogButton(label, fn, cls='modal-btn') {
    const button=document.createElement('button');button.className=cls;button.textContent=label;button.onclick=fn;
    return button;
  }
  function title(text) {
    const h=document.createElement('h2');h.id='dialog-title';h.textContent=text;content.append(h);
  }
  function intro(text){
    const p=document.createElement('p');p.className='modal-intro';p.textContent=text;content.append(p);
  }
  function footer(){
    const f=document.createElement('div');f.className='modal-footer';content.append(f);return f;
  }
  function controls() {
    title('Controls');
    const touch = document.createElement('div');
    touch.className='touch-settings';
    touch.innerHTML='<label for="touch-controls-mode">On-screen controls</label><select id="touch-controls-mode"><option value="auto">Automatic</option><option value="on">Always show</option><option value="off">Hide</option></select><p>Steer with the left stick and hold Gas or Brake on the right. On foot, push the stick in the direction you want to walk. Drag the street view to aim, then tap the view or hold Fire.</p>';
    content.append(touch);
    const mode=touch.querySelector('select');
    mode.value=touchControls;
    mode.onchange=()=>{
      touchControls=mode.value;
      hud.setTouchControls(touchControls);
      try {localStorage.setItem('mv.touch-controls',touchControls);} catch {}
    };
    const bindings = [
      ['Drive / move','W A S D'],['Alternate movement','Arrows'],['Boost / sprint','Shift'],['Handbrake','Space'],
      ['Enter / exit car','E'],['Interact','G'],['Horn','F'],['Fire pulse','Q / Click'],
      ['Open armory','I'],['Recover car','R'],['Aim / look','Drag'],['Pause','Esc'],['City map','M']
    ];
    const list=document.createElement('div');list.className='key-list';
    for(const [label,key] of bindings){
      const line=document.createElement('div');line.className='binding';line.textContent=label;
      const keycap=document.createElement('kbd');keycap.textContent=key;line.append(keycap);list.append(line);
    }
    const keyboard=document.createElement('details');
    keyboard.className='keyboard-controls';
    keyboard.open=!byId('game-hud').querySelector('.mv-touch-enabled');
    const summary=document.createElement('summary');
    summary.textContent='Keyboard & mouse';
    keyboard.append(summary,list);content.append(keyboard);
    footer().append(dialogButton('GOT IT',closeDialog));
  }
  function garage() {
    title('Garage');
    const image = document.createElement('img');image.className='garage-pic';image.src='assets/garage.webp';image.alt='Front view of the Veloce GT in the garage';content.append(image);
    const label=document.createElement('h3');label.className='garage-model';label.textContent='VELOCE GT';content.append(label);
    const header=document.createElement('div');header.className='garage-details';header.innerHTML='<span class="modal-eyebrow">Body paint</span><span class="swatch-name"></span>';content.append(header);
    const swatches=document.createElement('div');swatches.className='swatches';swatches.setAttribute('aria-label','Body paint');content.append(swatches);
    const select=()=>{
      const color=game.getSave().color;
      const current=colors.find(p=>p[0]===color)||colors[0];
      header.querySelector('.swatch-name').textContent=current[1];
      image.style.filter=current[1]==='Silver Mist'?'grayscale(1) brightness(1.15)':'hue-rotate('+current[2]+'deg)';
      for(const button of swatches.children){
        const selected=button.dataset.paint===color;button.setAttribute('aria-pressed',String(selected));button.innerHTML=selected?icons('check'):'';
      }
    };
    for(const [hex,name] of colors){
      const b=document.createElement('button');b.style.setProperty('--paint',hex);b.dataset.paint=hex;b.title=name;b.setAttribute('aria-label',name);b.onclick=()=>{game.setColor(hex);audio.event('select');select();};swatches.append(b);
    }
    select();footer().append(dialogButton('DONE',closeDialog));
  }
  function armory(){
    title('Armory');
    const save=game.getSave();
    intro(save.cash<1500 && !save.owned.length?'City Cruise includes a loaner emitter. Finish Night Shift to earn $1,500 for one you can use in story missions.':'Equip a pulse emitter to tag signal beacons, stall vehicles, or stun pedestrians.');
    const wallet=document.createElement('div');wallet.className='cash-row';wallet.innerHTML='<span class="modal-eyebrow">Available cash</span><strong>'+money(save.cash)+'</strong>';content.append(wallet);
    for(const item of game.getInventory()){
      const row=document.createElement('div');row.className='item-row';
      const info=document.createElement('div'),name=document.createElement('strong'),desc=document.createElement('small');
      name.textContent=item.name;desc.textContent=item.description;info.append(name,desc);
      const label=item.equipped?'Equipped':item.owned?'Equip':money(item.cost);
      const button=dialogButton(label,()=>{if(item.owned)game.equip(item.index);else game.buy(item.index);showDialog('armory',returnDialog);},'item-buy');
      button.disabled=item.equipped||(!item.owned&&!item.canBuy);
      button.setAttribute('aria-label',item.equipped?item.name+' equipped':item.owned?'Equip '+item.name:'Buy '+item.name+' for '+money(item.cost));
      row.append(info,button);content.append(row);
    }
    footer().append(dialogButton(inGame?'BACK TO GAME':'DONE',closeDialog));
  }
  function roamMenu(){
    title('Free Roam');
    const save=game.getSave(), completed=save.banksCompleted || 0;
    const banks=['Central Bank','Union Bank','Diamond Bank'];
    const choices=document.createElement('div');choices.className='activities';content.append(choices);
    function activity(imageId,name,details,caption,mode,disabled=false){
      const button=document.createElement('button');button.className='activity';
      const art=byId(imageId).querySelector('img').cloneNode();art.alt='';
      const info=document.createElement('span'), heading=document.createElement('strong');
      const help=document.createElement('span'), state=document.createElement('small');
      heading.textContent=name;help.textContent=details;state.textContent=caption;
      info.append(heading,help,state);button.append(art,info);button.disabled=disabled;
      button.onclick=()=>start(mode);choices.append(button);
    }
    activity('free-roam','City Cruise','Explore the city, take courier jobs, and try the loaner pulse emitter.','DRIVE NOW','roam');
    const locked=!save.owned.length && save.cash<1500;
    const caption=completed>=3?'CIRCUIT COMPLETE':locked?'EARN $1,500 TO UNLOCK':banks[completed].toUpperCase()+'  /  '+completed+' OF 3 CLEARED';
    activity('armory','Bank Circuit','Tag vault beacons and outrun the patrol. Each bank raises the payout.',caption,'banks',locked||completed>=3);
  }
  function cityMap() {
    const world = window.MetroWorld;
    const atlas = window.MetroAtlas;
    const canNavigate = !inGame || Boolean(lastHud?.canSetWaypoint);
    let center = world.toWorld(640,472), zoom = 1;
    let selected = inGame ? lastHud?.waypoint : null;
    let pointer = null, paintFrame = 0;
    title('City map');
    const layout=document.createElement('div');
    layout.className='atlas-layout';
    layout.innerHTML=`<div class="atlas-view">
      <canvas class="atlas-canvas" tabindex="0" aria-label="Interactive city map. Use plus and minus to zoom, arrow keys to pan, or select a district from the list."></canvas>
      <div class="atlas-zoom"><button type="button" data-zoom="out" aria-label="Zoom out">−</button><button type="button" data-zoom="fit" title="Fit entire city">Fit</button><button type="button" data-zoom="in" aria-label="Zoom in">+</button></div>
    </div>
    <div class="atlas-panel">
      <label class="atlas-field"><span>Find a district</span><select aria-label="Find a district"><option value="">All districts</option></select></label>
      <fieldset class="atlas-layers"><legend>Map layers</legend><label><input type="checkbox" name="transit"> Metro network</label><label><input type="checkbox" name="places"> Landmarks</label></fieldset>
      <div class="atlas-network"><span><b class="m1">M1</b> Coastal Line</span><span><b class="m2">M2</b> Central Line</span><span><b class="m3">M3</b> Hills Line</span></div>
      <div class="atlas-nav"><span class="atlas-label">Navigation</span><p class="atlas-status" role="status"></p><button type="button" class="modal-btn atlas-drive">Drive here</button><button type="button" class="modal-secondary atlas-clear">Clear waypoint</button></div>
    </div>`;
    content.append(layout);
    const find = selector=>layout.querySelector(selector);
    const board=find('canvas'), selector=find('select'), status=find('.atlas-status');
    const drive=find('.atlas-drive'), clear=find('.atlas-clear');
    const transit=find('[name="transit"]'), places=find('[name="places"]');
    for(const district of world.districts){
      const option=document.createElement('option');option.value=district.id;option.textContent=district.name;selector.append(option);
    }
    function update() {
      if(activeDialog!=='map')return;
      const state=inGame?lastHud||{}:{};
      atlas.draw(board,{...state,full:true,zoom,center,...mapLayers,waypoint:selected});
      const current=selected ? world.district(selected) : null;
      if(selected)status.textContent='Waypoint · '+current.name;
      else if(canNavigate)status.textContent='Choose a street or district to mark a destination.';
      else status.textContent=state.objective || 'Follow the highlighted route.';
      clear.hidden=!selected || !canNavigate;
      drive.hidden=inGame || !selected;
      layout.querySelector('[data-zoom="in"]').disabled=zoom>=4;
      layout.querySelector('[data-zoom="out"]').disabled=zoom<=1;
      find('.atlas-network').hidden=!mapLayers.showTransit;
    }
    function redraw() {
      if(paintFrame)return;
      paintFrame=requestAnimationFrame(()=>{paintFrame=0;update();});
    }
    function selectRoad(point) {
      if(!canNavigate || !point)return;
      const nearest=world.nearestRoad(point.x,point.z);
      if(!nearest)return;
      const next={x:nearest.x,z:nearest.z};
      if(inGame && !game.setWaypoint(next))return;
      selected=next;update();
    }
    selector.onchange=()=>{
      const district=world.districts.find(d=>d.id===selector.value);
      if(!district){zoom=1;center=world.toWorld(640,472);}
      else {center={x:district.x,z:district.z};zoom=2.4;selectRoad(center);}
      update();
    };
    transit.checked=mapLayers.showTransit;places.checked=mapLayers.showPlaces;
    transit.onchange=()=>{mapLayers.showTransit=transit.checked;update();};
    places.onchange=()=>{mapLayers.showPlaces=places.checked;update();};
    clear.onclick=()=>{if(inGame)game.setWaypoint(null);selected=null;update();};
    drive.onclick=()=>{const point=selected;start('roam');game.setWaypoint(point);};
    function zoomBy(factor) {
      zoom=Math.max(1,Math.min(4,zoom*factor));
      if(zoom===1){center=world.toWorld(640,472);selector.value='';}
      update();
    }
    layout.querySelector('[data-zoom="out"]').onclick=()=>zoomBy(1/1.55);
    layout.querySelector('[data-zoom="in"]').onclick=()=>zoomBy(1.55);
    layout.querySelector('[data-zoom="fit"]').onclick=()=>zoomBy(.01);
    const boundCenter = (position, size, fraction)=>Math.max(-size*fraction, Math.min(size*fraction,position));
    function pan(dx,dz) {
      const limits=world.toWorld(1280,0), fraction=1-1/zoom;
      center={x:boundCenter(center.x+dx,limits.x,fraction),z:boundCenter(center.z+dz,limits.z,fraction)};
    }
    board.addEventListener('pointerdown',e=>{
      if(e.button!==0 || !e.isPrimary)return;
      pointer={id:e.pointerId,x:e.clientX,y:e.clientY,lastX:e.clientX,lastY:e.clientY,dragged:false};
      board.setPointerCapture?.(e.pointerId);
    });
    board.addEventListener('pointermove',e=>{
      if(!pointer || pointer.id!==e.pointerId)return;
      if(Math.hypot(e.clientX-pointer.x,e.clientY-pointer.y)>5)pointer.dragged=true;
      if(pointer.dragged && zoom>1){
        const r=board.getBoundingClientRect();
        const units=.8/(Math.min(r.width/1280,r.height/945)*zoom);
        pan((pointer.lastX-e.clientX)*units,(e.clientY-pointer.lastY)*units);redraw();
      }
      pointer.lastX=e.clientX;pointer.lastY=e.clientY;
    });
    board.addEventListener('pointerup',e=>{
      if(!pointer || e.pointerId!==pointer.id)return;
      if(!pointer.dragged)selectRoad(atlas.pointAt(board,e.clientX,e.clientY));
      pointer=null;
    });
    board.addEventListener('pointercancel',()=>{pointer=null;});
    board.addEventListener('lostpointercapture',()=>{pointer=null;});
    board.addEventListener('keydown',e=>{
      if(e.key==='+'||e.key==='=')zoomBy(1.55);
      else if(e.key==='-')zoomBy(1/1.55);
      else if(e.key==='Home')zoomBy(.01);
      else if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)){
        if(zoom===1)zoom=1.55;
        const step=70/zoom;
        pan(e.key==='ArrowLeft'?-step:e.key==='ArrowRight'?step:0,e.key==='ArrowUp'?step:e.key==='ArrowDown'?-step:0);update();
      } else return;
      e.preventDefault();
    });
    const image=byId('atlas-terrain');
    image.addEventListener('load',redraw);
    const observer=window.ResizeObserver ? new ResizeObserver(redraw) : null;
    observer?.observe(board);
    window.addEventListener('resize',redraw);
    disposeMap=()=>{
      cancelAnimationFrame(paintFrame);observer?.disconnect();window.removeEventListener('resize',redraw);
      image.removeEventListener('load',redraw);disposeMap=()=>{};
    };
    redraw();
  }
  function pauseMenu(){
    title('Paused');
    intro((lastHud?.title||'Empire City')+' · '+(lastHud?.objective||'Cruise the city.'));
    const list=document.createElement('div');list.className='pause-actions';content.append(list);
    list.append(dialogButton('RESUME',closeDialog));
    const sub=document.createElement('div');sub.className='pause-secondary';
    sub.append(dialogButton('CONTROLS',()=>showDialog('controls','pause'),'modal-secondary'),dialogButton('GARAGE',()=>showDialog('garage','pause'),'modal-secondary'));
    const sound=dialogButton(soundOn?'SOUND ON':'SOUND OFF',()=>{toggleSound();pauseMenuRefresh();},'modal-secondary');
    const radio=dialogButton(audio.getState().playing?'PAUSE RADIO':'PLAY RADIO',()=>{toggleRadio();pauseMenuRefresh();},'modal-secondary');
    sub.append(sound,radio);list.append(sub);
    list.append(dialogButton('CITY MAP',()=>showDialog('map','pause'),'modal-secondary'));
    list.append(dialogButton('RESTART MISSION',()=>showDialog('restart','pause'),'modal-secondary'));
    list.append(dialogButton('SAVE & RETURN TO MENU',mainMenu,'modal-secondary'));
  }
  function pauseMenuRefresh(){content.replaceChildren();pauseMenu();}
  function confirmRestart() {
    title('Restart mission?');intro('Return to the start of the current mission. Your cash, equipment, and completed chapters carry over.');
    const row=footer();row.append(dialogButton('KEEP PLAYING',()=>{returnDialog='';closeDialog();},'modal-secondary'),dialogButton('RESTART',()=>{returnDialog='';activeDialog='';dialog.close();hud.show(true);game.restart();canvas.focus();}));
  }
  function showDialog(which,parent=''){
    if(inGame){game.pause();hud.show(false);audio.setDriving(false);}
    disposeMap();
    activeDialog=which;returnDialog=parent;content.replaceChildren();
    dialog.classList.toggle('atlas-dialog',which==='map');
    ({controls,garage,armory,roam:roamMenu,map:cityMap,pause:pauseMenu,restart:confirmRestart})[which]();
    dialog.scrollTop=0;
    if(!dialog.open)dialog.showModal();
    byId('close-dialog').focus({preventScroll:true});
  }
  byId('open-map').onclick=()=>showDialog('map');
  window.addEventListener('keydown', e=>{
    if(e.key.toLowerCase()!=='m' || e.repeat || e.ctrlKey || e.altKey || e.metaKey || e.target.tagName==='SELECT')return;
    if(activeDialog==='map'){e.preventDefault();closeDialog();}
    else if(!dialog.open || activeDialog==='pause'){e.preventDefault();showDialog('map',activeDialog==='pause'?'pause':'');}
  });
  byId('play-story').onclick=()=>start('story');
  byId('garage').onclick=()=>showDialog('garage');
  byId('armory').onclick=()=>showDialog('armory');
  byId('free-roam').onclick=()=>showDialog('roam');
  byId('open-controls').onclick=()=>showDialog('controls');
  byId('close-dialog').onclick=closeDialog;
  dialog.addEventListener('cancel',e=>{e.preventDefault();closeDialog();});
  dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeDialog();}});
  dialog.addEventListener('keydown',e=>{if(e.key.toLowerCase()==='i'&&activeDialog==='armory'&&!e.repeat){e.preventDefault();e.stopPropagation();closeDialog();}});
  byId('toggle-sound').onclick=toggleSound;
  byId('radio-toggle').onclick=toggleRadio;
  byId('next-track').onclick=nextTrack;
  byId('fullscreen').onclick=async()=>{
    try{
      if(document.fullscreenElement)await document.exitFullscreen();
      else if(document.documentElement.requestFullscreen) await document.documentElement.requestFullscreen();
      else message('Use the fullscreen option in your browser.');
    }catch{message('Use the fullscreen option in your browser.');}
  };
  document.addEventListener('fullscreenchange',()=>{
    const b=byId('fullscreen');b.title=document.fullscreenElement?'Exit fullscreen':'Enter fullscreen';b.setAttribute('aria-label',b.title);
    b.querySelector('use').setAttribute('href',document.fullscreenElement?'#shrink':'#expand');
  });
  readMenu();updateAudio();
})();
