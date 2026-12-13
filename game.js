/* Metro Vice IV — city simulation, controls and checkpoint saves. */
(() => {
  'use strict';

  const world = window.MetroWorld;
  const MAP_VERSION = 1;
  const SAVE_KEY = 'metro-vice-iv.night-shift.2';
  const ORANGE = '#ee613b';
  const TITLES = ['Night Shift', 'Signal Run', 'Last Exit'];
  function roadPoint(u,v) {
    const p=world.toWorld(u,v);
    const hit=world.nearestRoad(p.x,p.z);
    return {x:hit.x,z:hit.z};
  }
  function landmarkRoad(id) {
    const p=world.landmarks.find(landmark=>landmark.id===id);
    const hit=world.nearestRoad(p.x,p.z);
    return {x:hit.x,z:hit.z};
  }
  function headingFrom(p,toward) {
    const next=world.route(p,toward).find(point=>Math.hypot(point.x-p.x,point.z-p.z)>3);
    return {...p,a:next?Math.atan2(next.x-p.x,next.z-p.z):0};
  }
  // Place close-range challenges along the curb of their actual approach road.
  function sidewalkBeacons(center,count) {
    const {segment,t}=world.nearestRoad(center.x,center.z);
    const a=segment.a,b=segment.b;
    const length=Math.hypot(b.x-a.x,b.z-a.z), dx=(b.x-a.x)/length, dz=(b.z-a.z)/length;
    return Array.from({length:count},(_,i)=>{
      const offset=(i/(count-1)-.5)*Math.min(30,length*.82);
      const along=Math.max(1,Math.min(length-1,Math.max(length*.42,Math.min(length*.58,t*length))+offset));
      const side=(i%2?1:-1)*(segment.halfWidth+.35);
      return {x:a.x+dx*along+dz*side,z:a.z+dz*along-dx*side};
    });
  }
  const ARMORY=landmarkRoad('armory'), SAFEHOUSE=landmarkRoad('safehouse');
  const PANELS=sidewalkBeacons(ARMORY,3);
  const CHECKPOINTS=[
    [roadPoint(150,520),roadPoint(248,362),SAFEHOUSE],
    [ARMORY,ARMORY,PANELS[0],roadPoint(944,626)],
    [roadPoint(973,608),roadPoint(1029,460),roadPoint(650,345),landmarkRoad('airport-terminal')]
  ];
  const STARTS=[headingFrom(landmarkRoad('ocean-drive'),CHECKPOINTS[0][0]),
    headingFrom(SAFEHOUSE,ARMORY),headingFrom(CHECKPOINTS[1][3],CHECKPOINTS[2][0])];
  const COURIER=[
    roadPoint(1041,464),roadPoint(986,245),roadPoint(505,485),roadPoint(842,125),
    landmarkRoad('prison-gate'),landmarkRoad('airport-terminal'),roadPoint(275,239)
  ];
  const BANKS=[
    ['Central Bank','central-bank',25000,roadPoint(777,360)],
    ['Union Bank','union-bank',85000,roadPoint(636,345)],
    ['Diamond Bank','diamond-bank',250000,roadPoint(1029,460)]
  ].map(([name,id,reward,gate],index)=>{
    const entrance=landmarkRoad(id);
    const route=world.route(entrance,gate);
    const approach=route.find(p=>Math.hypot(p.x-entrance.x,p.z-entrance.z)>28)||gate;
    return {name,reward,gate,entrance,heat:3+index,spawn:headingFrom(approach,entrance),targets:sidewalkBeacons(entrance,3+index)};
  });
  const BANK_SAFEHOUSE=SAFEHOUSE;
  const roads=world.roads;
  const roadIndex=new Map(roads.map((road,index)=>[road,index]));
  const GEAR = [
    {name: 'Sidearm', description: 'A short-range pulse emitter for signal targets.', cost: 1500, range: 23, cooldown: .38},
    {name: 'Repeater', description: 'Twin coils recharge faster between pulses.', cost: 2800, range: 28, cooldown: .26},
    {name: 'Pulse Carbine', description: 'Extended reach for distant signal targets.', cost: 5000, range: 35, cooldown: .19},
    {name: 'Elite Blaster', description: 'The longest-range, fastest pulse emitter.', cost: 8200, range: 42, cooldown: .13}
  ];

  const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
  const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const angleTo = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
  const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
  // Margins apply to each street's own width, from narrow lanes to bridge decks.
  const CAR_MARGIN=-1.15, WALK_MARGIN=2.6;
  const onStreet=(x,z,margin=CAR_MARGIN)=>world.onRoad(x,z,margin);
  const moved = (x, target, by) => x + clamp(target - x, -by, by);
  const finite = (n, low, high, fallback) => Number.isFinite(n) ? clamp(n, low, high) : fallback;
  const CAR_HALF_WIDTH = 1.65, CAR_HALF_LENGTH = 3.05, PERSON_RADIUS = .43;
  const CAR_RADIUS = Math.hypot(CAR_HALF_WIDTH,CAR_HALF_LENGTH);

  function contactBody(entity, kind) {
    const vehicle = kind==='car' || kind==='traffic' || kind==='police';
    return {entity,kind,vehicle,radius:vehicle?CAR_RADIUS:PERSON_RADIUS,
      cos:Math.cos(entity.a),sin:Math.sin(entity.a)};
  }

  // Return the shortest displacement from the car's footprint to the circle.
  function carPersonContact(car, dx, dz) {
    const side=dx*car.cos-dz*car.sin, ahead=dx*car.sin+dz*car.cos;
    let u=side-clamp(side,-CAR_HALF_WIDTH,CAR_HALF_WIDTH);
    let v=ahead-clamp(ahead,-CAR_HALF_LENGTH,CAR_HALF_LENGTH);
    const gap=Math.hypot(u,v);
    if (gap>=PERSON_RADIUS) return null;
    let depth=PERSON_RADIUS-gap;
    if (gap>1e-7) {u/=gap;v/=gap;}
    else {
      const sideGap=CAR_HALF_WIDTH-Math.abs(side), endGap=CAR_HALF_LENGTH-Math.abs(ahead);
      u=sideGap<=endGap?Math.sign(side)||1:0;
      v=sideGap>endGap?Math.sign(ahead)||1:0;
      depth=PERSON_RADIUS+Math.min(sideGap,endGap);
    }
    return {x:u*car.cos+v*car.sin,z:-u*car.sin+v*car.cos,depth};
  }
  function footprintRadius(body,nx,nz) {
    return CAR_HALF_WIDTH*Math.abs(nx*body.cos-nz*body.sin)+CAR_HALF_LENGTH*Math.abs(nx*body.sin+nz*body.cos);
  }
  function contact(a,b) {
    const dx=b.entity.x-a.entity.x, dz=b.entity.z-a.entity.z, reach=a.radius+b.radius;
    if (dx*dx+dz*dz>=reach*reach) return null;
    if (a.vehicle && b.vehicle) {
      let nearest=null;
      for (const [x,z] of [[a.cos,-a.sin],[a.sin,a.cos],[b.cos,-b.sin],[b.sin,b.cos]]) {
        const along=dx*x+dz*z, depth=footprintRadius(a,x,z)+footprintRadius(b,x,z)-Math.abs(along);
        if (depth<=0) return null;
        if (!nearest || depth<nearest.depth) {
          const side=along<0?-1:1;
          nearest={x:x*side,z:z*side,depth};
        }
      }
      return nearest;
    }
    if (a.vehicle) return carPersonContact(a,dx,dz);
    if (b.vehicle) {
      const hit=carPersonContact(b,-dx,-dz);
      if (hit) {hit.x*=-1;hit.z*=-1;}
      return hit;
    }
    const gap=Math.hypot(dx,dz);
    return {x:gap>1e-7?dx/gap:1,z:gap>1e-7?dz/gap:0,depth:reach-gap};
  }

  const LOANER = {name:'Loaner pulse',range:25,cooldown:.42};
  const PULSE_SPEED = 78;

  // Return the distance along a unit ray to the first edge of a box or disc.
  function boxEntry(ox,oz,dx,dz,halfWidth,halfDepth,maxDistance) {
    let near=0, far=maxDistance;
    for (const [origin,direction,extent] of [[ox,dx,halfWidth],[oz,dz,halfDepth]]) {
      if (Math.abs(direction)<1e-8) {
        if (Math.abs(origin)>extent) return Infinity;
        continue;
      }
      const a=(-extent-origin)/direction, b=(extent-origin)/direction;
      near=Math.max(near,Math.min(a,b));far=Math.min(far,Math.max(a,b));
      if (near>far) return Infinity;
    }
    return near;
  }
  function discEntry(x,z,dx,dz,radius) {
    const fromEdge=x*x+z*z-radius*radius;
    if (fromEdge<=0) return 0;
    const along=x*dx+z*dz, discriminant=along*along-fromEdge;
    return along<0 || discriminant<0 ? Infinity : along-Math.sqrt(discriminant);
  }

  function defaults() {
    return {mapVersion:MAP_VERSION, completed: 0, stage: 0, tags: 0, cash: 0, color: ORANGE, owned: [], equipped: -1,
      bestTime: 0, raceTime: 0, distance: 0, courierRuns: 0, checkpoint: null, banksCompleted:0, bankRun:null};
  }
  function readCheckpoint(p) {
    return p && Number.isFinite(p.a) && Number.isFinite(p.x) && Number.isFinite(p.z) && onStreet(p.x,p.z,.1)
      ? {x:p.x,z:p.z,a:p.a} : null;
  }
  function readSave() {
    const saved = defaults();
    try {
      const raw = JSON.parse(localStorage.getItem(SAVE_KEY)) || {};
      saved.completed = Math.floor(finite(raw.completed, 0, 3, 0));
      const chapter = Math.min(saved.completed, 2);
      saved.stage = Math.floor(finite(raw.stage, 0, CHECKPOINTS[chapter].length - 1, 0));
      saved.tags = Math.floor(finite(raw.tags, 0, PANELS.length - 1, 0));
      for (const key of ['cash','bestTime','raceTime','distance','courierRuns']) saved[key] = finite(raw[key], 0, 1e10, 0);
      if (/^#[\da-f]{6}$/i.test(raw.color)) saved.color = raw.color;
      if (Array.isArray(raw.owned)) saved.owned = GEAR.map((_, i) => i).filter(i => raw.owned.includes(i));
      if (saved.owned.includes(raw.equipped)) saved.equipped = raw.equipped;
      saved.checkpoint = raw.mapVersion===MAP_VERSION ? readCheckpoint(raw.checkpoint) : null;
      saved.banksCompleted = Math.floor(finite(raw.banksCompleted,0,BANKS.length,0));
      const bank = BANKS[saved.banksCompleted], run = raw.bankRun;
      if (bank && run && typeof run === 'object') {
        saved.bankRun = {
          stage:Math.floor(finite(run.stage,0,3,0)),
          tags:Math.floor(finite(run.tags,0,bank.targets.length-1,0)),
          checkpoint:raw.mapVersion===MAP_VERSION ? readCheckpoint(run.checkpoint) : null
        };
      }
    } catch { /* Saving can be unavailable in private browsing. */ }
    return saved;
  }

  const planRoute=(from,to)=>to?world.route(from,to):[];
  function create(canvas, handlers = {}) {
    const fireEvent = (name, ...args) => handlers[name]?.(...args);
    const tell = message => fireEvent('onEvent', message);
    const audio = (name, value) => fireEvent('onAudio', name, value);
    let save = readSave(), renderer = null, state = null, running = false, active = false;
    let frame = 0, previous = 0, mode = 'story', replay = false, chapter = 0, stage = 0, tags = 0;
    let heat = 0, health = 100, boost = 100, boostWait = 0, cooldown = 0, shotTime = 0;
    let grip = 0, turn = 0, raceTime = 0, courierJob = false, runIndex = 0, freeTags = 0;
    let hudTime = 0, saveTime = 0, copTime = 0, boostWasOn = false, boostExhausted = false;
    let waypoint=null;
    let heatFloor=0, incidentHeat=0, quietTime=0, confirmTime=0, orbitHold=0;
    let gesture=null;
    const keys = new Set();
    const touchKeys = new Set();
    let stickX=0, stickForward=0;
    const held = k => keys.has(k) || touchKeys.has(k);
    function setStick(x, forward) {
      if (!running || !Number.isFinite(x) || !Number.isFinite(forward)) {
        stickX=0;stickForward=0;
        return;
      }
      const scale=Math.max(1,Math.hypot(x,forward));
      stickX=x/scale;stickForward=forward/scale;
    }
    function clearTouch() {
      touchKeys.clear();
      stickX=0;stickForward=0;
      gesture=null;
    }
    const actor = () => state.driving ? state.car : state.player;
    const currentBank = () => BANKS[save.banksCompleted];
    function modeTitle() {
      if (mode==='banks') return currentBank().name;
      return mode==='story'?TITLES[chapter]:'Free Roam';
    }
    function persist() {
      if (state && active && mode === 'story' && !replay) {
        Object.assign(save, {stage,tags,raceTime, checkpoint: {x:state.car.x,z:state.car.z,a:state.car.a}});
      }
      if (state && active && mode==='banks') {
        save.bankRun = {stage,tags,checkpoint:{x:state.car.x,z:state.car.z,a:state.car.a}};
      }
      try {localStorage.setItem(SAVE_KEY, JSON.stringify(save));} catch { /* The session remains playable. */ }
    }
    function getSave() {
      return {...save, chapter:Math.min(save.completed+1,3), owned:[...save.owned],
        checkpoint:save.checkpoint && {...save.checkpoint},
        bankRun:save.bankRun && {...save.bankRun,checkpoint:save.bankRun.checkpoint && {...save.bankRun.checkpoint}}};
    }
    function getInventory() {
      return GEAR.map(({name, description, cost}, index) => ({
        index, name, description, cost, owned:save.owned.includes(index),
        equipped:save.equipped === index, canBuy:!save.owned.includes(index) && save.cash >= cost
      }));
    }
    function seedActors(spawn,count,walking) {
      const colors=walking?['#e8af7e','#53a094','#bd6b5f','#9394ba']:['#81b6b5','#c85851','#d49b62','#467786','#b6a3b3','#d4c4aa'];
      const nearby=roads.filter(r=>{
        const x=(r.a.x+r.b.x)/2-spawn.x,z=(r.a.z+r.b.z)/2-spawn.z;
        return x*x+z*z<135*135 && Math.hypot(r.b.x-r.a.x,r.b.z-r.a.z)>7;
      });
      const result=[];
      for (let i=0;i<count;i++) {
        const pool=i<count*.35 && nearby.length?nearby:roads;
        // Try alternate segments to avoid spawning on the player or another NPC.
        for (let j=0;j<12;j++) {
          const edge=pool[(i*47+j*19+(walking?11:3))%pool.length], dir=(i%3===0?-1:1);
          const t=.16+((i*31+j*7)%69)/100;
          const dx=edge.b.x-edge.a.x,dz=edge.b.z-edge.a.z,l=Math.hypot(dx,dz);
          const offset=dir*(walking?edge.halfWidth+1.1:edge.halfWidth*.46);
          const x=edge.a.x+t*dx+offset*dz/l, z=edge.a.z+t*dz-offset*dx/l;
          if(Math.hypot(x-spawn.x,z-spawn.z)<10 || result.some(o=>Math.hypot(x-o.x,z-o.z)<(walking?2:8)))continue;
          const speed=walking?.85+(i%5)*.12:5.8+(i*3%9)*.62;
          result.push({x,z,a:Math.atan2(dx*dir,dz*dir),road:roadIndex.get(edge),dir,turns:i*3,
            speed,v:walking?0:speed,color:colors[i%colors.length]});
          break;
        }
      }
      return result;
    }
    function followRoad(o,walking,dt) {
      if(o.stun>0){o.v=0;return;}
      let edge=roads[o.road];
      if(!edge){edge=world.nearestRoad(o.x,o.z).segment;o.road=roadIndex.get(edge);o.dir=1;o.turns=0;}
      const dest=o.dir>0?edge.b:edge.a;
      const dx=dest.x-(o.dir>0?edge.a.x:edge.b.x),dz=dest.z-(o.dir>0?edge.a.z:edge.b.z);
      const len=Math.hypot(dx,dz),nx=dx/len,nz=dz/len;
      const ahead=(dest.x-o.x)*nx+(dest.z-o.z)*nz;
      if(ahead<.65) {
        const forks=dest.edges.filter(next=>next!==edge);
        const next=forks.length?forks[(++o.turns*13+dest.id)%forks.length]:edge;
        o.road=roadIndex.get(next);o.dir=next.a.id===dest.id?1:-1;
        return;
      }
      const seek=Math.min(ahead,walking?2.5:5+o.v*.3);
      const offset=walking?edge.halfWidth+1.1:edge.halfWidth*.46;
      const target={x:dest.x+(seek-ahead)*nx+nz*offset,z:dest.z+(seek-ahead)*nz-nx*offset};
      const facing=angleTo(o,target);
      o.a=wrap(o.a+clamp(wrap(facing-o.a),-dt*(walking?7:4),dt*(walking?7:4)));
      if(!walking)o.v=moved(o.v??o.speed,o.speed,dt*3.5);
      const step=Math.min(distance(o,target),(walking?o.speed:o.v)*dt);
      const margin=walking?WALK_MARGIN:CAR_MARGIN;
      // At street corners pedestrians can cut across the paved junction.
      shiftOnStreet(o,Math.sin(facing)*step,Math.cos(facing)*step,margin);
    }
    function buildState(spawn) {
      const car = {...spawn, v:0, color:save.color};
      return {car,player:{...spawn},driving:true,traffic:seedActors(spawn,37,false),police:[],people:seedActors(spawn,55,true),
        goal:null,targets:[],shots:[],impacts:[],time:0,boosting:false,braking:false,drifting:false,look:0};
    }
    function updatePatrol() {
      const level=Math.max(heatFloor,incidentHeat), previousHeat=heat;
      heat=level;
      const patrol=state.police, p=actor();
      while (patrol.length>level) patrol.pop();
      while (patrol.length<level) {
        const index=patrol.length, radius=40+index*12;
        let spawn=null, bestGap=-1;
        for (let attempt=0;attempt<6;attempt++) {
          const angle=p.a+Math.PI+index*.68+attempt*Math.PI/3;
          const road=window.MetroWorld.nearestRoad(p.x+Math.sin(angle)*radius,p.z+Math.cos(angle)*radius);
          const gap=Math.min(distance(road,p),...patrol.map(cop=>distance(road,cop)));
          if (gap>bestGap) {spawn=road;bestGap=gap;}
          if (gap>14) break;
        }
        patrol.push({x:spawn.x,z:spawn.z,a:angleTo(spawn,p),v:9,color:'#e1dcd3',route:[]});
      }
      copTime=0;hudTime=0;
      if (level>previousHeat) audio('siren');
    }
    function chase(level) {
      // Reaching a scripted getaway checkpoint also ends the street pursuit.
      if (heatFloor && !level) incidentHeat=0;
      heatFloor=level;
      updatePatrol();
    }
    function raiseCityHeat(level) {
      incidentHeat=Math.max(level,incidentHeat);
      quietTime=16;
      if (incidentHeat>heat) updatePatrol();
    }
    function coolPatrol(dt) {
      if (!incidentHeat) return;
      quietTime-=dt;
      if (quietTime<=0) {
        incidentHeat--;quietTime=8;
        if (heat!==Math.max(heatFloor,incidentHeat)) updatePatrol();
      }
    }
    function syncGoal() {
      state.targets = [];
      if (mode === 'roam') {
        state.goal = (!courierJob && waypoint) || COURIER[(runIndex+(courierJob?1:0))%COURIER.length];
        state.targets = PANELS.slice(freeTags).map(p => ({...p,active:true}));
      } else if (mode==='banks') {
        const bank=currentBank();
        if (stage===1) {
          state.targets=bank.targets.slice(tags).map(p=>({...p,active:true}));
          state.goal=bank.targets[tags];
        } else if (stage===0) state.goal=bank.entrance;
        else if (!state.driving) state.goal=state.car;
        else state.goal=stage===2?bank.gate:BANK_SAFEHOUSE;
      } else if (chapter === 1 && stage === 2) {
        state.targets = PANELS.slice(tags).map(p => ({...p,active:true}));
        state.goal = PANELS[tags];
      } else state.goal = CHECKPOINTS[chapter][stage];
      hudTime = 0;
    }
    function setStage(next) {
      stage = next; syncGoal(); persist();
    }
    function finishChapter() {
      const reward = [1500,3200,5000][chapter] + (chapter===2 && raceTime<65 ? 1200 : 0);
      save.cash += reward;
      const timeText = chapter===2 ? ' · '+raceTime.toFixed(1)+' s' : '';
      if (chapter===2 && (!save.bestTime || raceTime<save.bestTime)) save.bestTime = raceTime;
      if (!replay) save.completed = chapter+1;
      audio('reward'); tell(TITLES[chapter]+' cleared · +$'+reward.toLocaleString()+timeText);
      stage=0; tags=0; raceTime=0; health=100; boost=100; chase(0);
      if (chapter===2) {
        mode='roam'; courierJob=false; runIndex=save.courierRuns%COURIER.length;
        if (!replay) Object.assign(save,{stage:0,tags:0,raceTime:0,checkpoint:null});
      } else chapter++;
      syncGoal(); persist();
    }
    function nextObjective() {
      if (mode==='banks') {
        const bank=currentBank();
        if (stage===0) return 'Drive to the '+bank.name+' arcade marker.';
        if (stage===1) {
          if (save.equipped<0) return 'Open the armory and equip a pulse emitter.';
          if (state.driving) return 'Park and exit the coupe to tag the signal beacons.';
          return 'Pulse the marked signal beacons · '+tags+'/'+bank.targets.length;
        }
        if (!state.driving) return 'Return to your coupe for the getaway.';
        return stage===2?'Lose the patrol at the marked checkpoint.':'Deliver the vault token to the safehouse.';
      }
      if (mode==='roam' && waypoint) return 'Follow the route to your waypoint in '+district(waypoint)+'.';
      if (mode==='roam') return courierJob ? 'Deliver the package to the marked address.' : 'Cruise the city or take a courier job at the marker.';
      if (chapter===0) return ['Collect the package at South Docks.','Lose the patrol in the Industrial District.','Deliver the package to the Westwood safehouse.'][stage];
      if (chapter===1) return ['Meet your contact at Metro Armory.','Equip a pulse emitter at Metro Armory.','Tag the signal beacons on foot · '+tags+'/3','Drive the signal reel to Palm Heights.'][stage];
      return ['Reach the starting gate on Palm Boulevard.','Pass the Vice Beach checkpoint.','Hit the Downtown checkpoint.','Finish at Metro International Airport.'][stage];
    }
    const district=p=>world.district(p).name;
    function setWaypoint(point) {
      if (!active || mode!=='roam' || courierJob) return false;
      if (point===null) waypoint=null;
      else {
        if (!point || !Number.isFinite(point.x) || !Number.isFinite(point.z)) return false;
        const nearest=world.nearestRoad(point.x,point.z);
        waypoint={x:nearest.x,z:nearest.z};
      }
      syncGoal();hud();
      return true;
    }
    function hint() {
      const p = actor(), car = state.car;
      if (mode==='banks') {
        if (stage===1 && save.equipped<0) return 'G · Open armory';
        if (stage===1 && state.driving) return 'E · Exit coupe';
        if (stage>=2 && !state.driving && distance(p,car)<7) return 'E · Enter coupe';
      }
      if (mode==='roam' && !courierJob && !waypoint && distance(p,state.goal)<13) return 'G · Accept delivery';
      if (chapter===1 && mode==='story' && (stage===1 || stage===0) && distance(p,ARMORY)<14)
        return state.driving ? 'E · Exit coupe' : 'G · Open armory';
      if (!state.driving && state.targets.length && distance(p,state.targets[0])<45) return 'Q · Tag beacon';
      if (!state.driving && distance(p,car)<7) return 'E · Enter coupe';
      return state.driving ? 'Shift · Boost' : 'Shift · Sprint';
    }
    function hud() {
      const p = actor(), route = planRoute(p,state.goal);
      const routeLength = route.slice(1).reduce((sum,point,i)=>sum+distance(point,route[i]),0);
      const speed = Math.round(Math.abs(state.car.v)*3.6);
      const item=emitter();
      state.canFire=Boolean(item) && !(p.stun>0);
      if (state.canFire) aim(item); else state.aimPoint=null;
      fireEvent('onHud',{title:modeTitle(),objective:nextObjective(),stage,
        chapter:mode==='story'?chapter+1:0,distance:Math.round(routeLength),speed:state.driving?speed:0,
        heat,health:Math.round(health),boost:Math.round(boost),cash:save.cash,driving:state.driving,
        goal:state.goal,waypoint,canSetWaypoint:mode==='roam'&&!courierJob,actor:{x:p.x,z:p.z,a:p.a},police:state.police,targets:state.targets,route,
        district:district(p),equipment:item?.name||'Unarmed',canFire:state.canFire,hitConfirm:confirmTime>0,hint:hint(),
        raceTime:chapter===2&&mode==='story'&&stage>0?raceTime:0,mode});
      audio('speed',state.driving?speed:0);
    }
    function finishBank() {
      const bank=currentBank();
      save.cash+=bank.reward;
      save.banksCompleted++;
      save.bankRun=null; stage=0; tags=0; health=100; boost=100;
      audio('reward');
      const next=currentBank();
      if (!next) {
        mode='roam'; courierJob=false; runIndex=save.courierRuns%COURIER.length;
      }
      syncGoal();persist();
      tell(bank.name+' cleared · +$'+bank.reward.toLocaleString()+' · '+(next?'Next stop: '+next.name:'Bank Circuit complete'));
    }
    function checkMission() {
      if (mode==='roam' && waypoint && distance(actor(),waypoint)<7) {
        waypoint=null;syncGoal();tell('Waypoint reached.');audio('pickup');return;
      }
      if (!state.driving || distance(state.car,state.goal)>9.3) return;
      if (mode==='roam') {
        if (courierJob) {
          const payout = 650;
          save.cash+=payout; save.courierRuns++; runIndex++; courierJob=false; health=100;
          audio('reward'); tell('Delivery complete · +$650'); syncGoal(); persist();
        }
        return;
      }
      if (mode==='banks') {
        if (stage===0) {
          setStage(1);audio('pickup');tell(nextObjective());
        } else if (stage===2) {
          chase(0);setStage(3);tell('Patrol lost. Deliver the vault token.');
        } else if (stage===3) finishBank();
        return;
      }
      if (chapter===0) {
        if (stage===0) {setStage(1); chase(2); tell('Package aboard. Head for the Industrial District.'); audio('pickup');}
        else if (stage===1) {setStage(2); chase(0); tell('Patrol lost. Your contact is waiting at the safehouse.');}
        else finishChapter();
      } else if (chapter===1) {
        if (stage===0) {
          if (save.equipped>=0) {setStage(2);tell('Signal online. Exit your coupe and tag the three beacons.');}
          else {setStage(1);tell('Park here. Exit the coupe and open the armory.');}
        } else if (stage===3) finishChapter();
      } else if (stage===3) finishChapter();
      else {
        setStage(stage+1); audio('pickup');
        if (stage===1) {raceTime=0;tell('Clock running. Beat 65 seconds for a $1,200 bonus.');}
        if (stage===2) {chase(2);tell('Checkpoint cleared. The downtown gate is live.');}
        if (stage===3) tell('Last checkpoint. Take the reel to the airport.');
      }
    }
    function checkEquipment() {
      if (active && mode==='story' && chapter===1 && stage===1 && save.equipped>=0) {
        setStage(2); tell('Emitter ready. Tag the three signal beacons on foot.');
      }
    }
    function buy(index) {
      const item = GEAR[index];
      if (!Number.isInteger(index) || !item || save.owned.includes(index) || save.cash<item.cost) return false;
      save.cash-=item.cost; save.owned.push(index); save.equipped=index;
      audio('select'); checkEquipment(); persist(); if (active) hud(); return true;
    }
    function equip(index) {
      if (!Number.isInteger(index) || !save.owned.includes(index)) return false;
      save.equipped=index; checkEquipment(); persist(); if (active) hud(); return true;
    }
    function emitter() {
      return GEAR[save.equipped] || (mode==='roam'?LOANER:null);
    }
    function tracePulse(origin,a,range,ignoreCar,beacon) {
      const dx=Math.sin(a), dz=Math.cos(a);
      let best=range, hit=null;
      function check(t,kind,target) {
        if (t<0 || t>best || (t===best && hit)) return;
        best=t;hit={distance:t,kind,target};
      }
      for (const block of renderer.buildings||[]) {
        const x=origin.x-block.x,z=origin.z-block.z;
        if (Math.abs(x)>best+block.hw || Math.abs(z)>best+block.hd) continue;
        check(boxEntry(x,z,dx,dz,block.hw,block.hd,best),'wall',null);
      }
      function vehicle(car,kind) {
        const x=origin.x-car.x,z=origin.z-car.z;
        if (Math.abs(x)>best+CAR_RADIUS || Math.abs(z)>best+CAR_RADIUS) return;
        const c=Math.cos(car.a),s=Math.sin(car.a);
        check(boxEntry(x*c-z*s,x*s+z*c,dx*c-dz*s,dx*s+dz*c,CAR_HALF_WIDTH,CAR_HALF_LENGTH,best),kind,car);
      }
      if (!ignoreCar) vehicle(state.car,'coupe');
      for (const car of state.traffic) vehicle(car,'traffic');
      for (const cop of state.police) vehicle(cop,'police');
      for (const person of state.people) {
        check(discEntry(person.x-origin.x,person.z-origin.z,dx,dz,PERSON_RADIUS+.07),'person',person);
      }
      if (beacon && beacon===state.targets[0]) {
        check(discEntry(beacon.x-origin.x,beacon.z-origin.z,dx,dz,.75),'beacon',beacon);
      }
      return hit;
    }
    function aim(item) {
      const p=actor(), beacon=state.driving?null:state.targets[0];
      let a=p.a+(state.driving?state.look:0);
      let hit=tracePulse(p,a,item.range,state.driving,beacon);
      // Snap to a nearby mission signal only if the straight shot has no actor in its path.
      if ((!hit || hit.kind==='wall') && beacon && distance(p,beacon)<=item.range) {
        const beaconAngle=angleTo(p,beacon);
        if (distance(p,beacon)<2.2 || Math.abs(wrap(beaconAngle-a))<.4) {
          const assisted=tracePulse(p,beaconAngle,item.range,false,beacon);
          if (assisted?.kind==='beacon') {a=beaconAngle;hit=assisted;}
        }
      }
      const range=hit?.distance??item.range;
      state.aimAngle=a;state.aimRange=item.range;
      state.aimPoint={x:p.x+Math.sin(a)*range,z:p.z+Math.cos(a)*range};
      return a;
    }
    function pulse() {
      if (shotTime>0 || actor().stun>0) return;
      const item=emitter();
      if (!item) {shotTime=.9;tell('Equip a pulse emitter in your loadout.');return;}
      const p=actor(), a=aim(item);
      state.shots.push({x:p.x,z:p.z,previousX:p.x,previousZ:p.z,a,remaining:item.range,
        life:item.range/PULSE_SPEED,fromCoupe:state.driving,beacon:state.driving?null:state.targets[0]});
      shotTime=item.cooldown;orbitHold=1.2;audio('shot');
    }
    function tagBeacon() {
      if (mode==='banks') {
        const bank=currentBank();
        tags++;
        if (tags===bank.targets.length) {
          tags=0;chase(bank.heat);setStage(2);
          audio('pickup');tell('Vault token ready. Return to your coupe!');
        } else {
          syncGoal();persist();tell('Beacon tagged · '+tags+'/'+bank.targets.length);
        }
        return;
      }
      if (mode==='story') {
        tags++;
        if (tags===PANELS.length) {
          tags=0; setStage(3); tell('Signal reel decoded. Return to the coupe.'); audio('pickup');
        } else {syncGoal(); persist(); tell('Beacon tagged · '+tags+'/3');}
      } else {
        freeTags++;
        if (freeTags===PANELS.length) {freeTags=0;save.cash+=400;tell('Signal sweep complete · +$400');audio('reward');}
        else tell('Beacon tagged · '+freeTags+'/3');
        syncGoal();persist();
      }
    }
    function advancePulses(dt) {
      for (const effect of state.impacts) effect.life-=dt;
      state.impacts=state.impacts.filter(effect=>effect.life>0);
      for (const shot of state.shots) {
        const step=Math.min(shot.remaining,dt*PULSE_SPEED);
        const hit=tracePulse(shot,shot.a,step,shot.fromCoupe,shot.beacon);
        const traveled=hit?hit.distance:step;
        shot.previousX=shot.x;shot.previousZ=shot.z;
        shot.x+=Math.sin(shot.a)*traveled;shot.z+=Math.cos(shot.a)*traveled;
        shot.remaining-=traveled;
        if (hit) {
          shot.remaining=0;
          const vehicle=['police','traffic','coupe'].includes(hit.kind);
          state.impacts.push({x:shot.x,z:shot.z,life:.24,kind:vehicle?'vehicle':hit.kind});
          if (hit.target && hit.kind!=='beacon') {
            hit.target.hitFlash=.28;
            if (hit.kind!=='coupe') {
              hit.target.stun=hit.kind==='person'?2.3:2.8;
              if (vehicle) hit.target.v=0;
              raiseCityHeat(hit.kind==='police'?3:hit.kind==='person'?2:1);
            }
          }
          if (hit.kind!=='wall') {confirmTime=.32;hudTime=0;}
          if (hit.kind==='beacon') tagBeacon();
        }
        shot.life=shot.remaining/PULSE_SPEED;
      }
      state.shots=state.shots.filter(shot=>shot.remaining>1e-6);
    }
    function enter() {
      const car=state.car, p=state.player;
      if (state.driving) {
        if (Math.abs(car.v)>8) {tell('Slow down to exit the coupe.');return;}
        const cos=Math.cos(car.a), sin=Math.sin(car.a), others=allBodies(false);
        const doors=[[-3,0],[3,0],[-2.6,-2],[2.6,-2],[0,-4.2],[0,4.2]];
        const side=doors.map(([u,v])=>({x:car.x+u*cos+v*sin,z:car.z-u*sin+v*cos,a:car.a}))
          .find(pos=>walkable(pos.x,pos.z) && !others.some(body=>contact(body,contactBody(pos,'player'))));
        if (!side) {tell('Both doors are blocked. Move to an open stretch of road.');return;}
        Object.assign(p,{...side,stun:0,hitFlash:0,knockX:0,knockZ:0,moveX:0,moveZ:0}); state.driving=false; car.v=0;
        state.boosting=false;state.look=0;audio('speed',0);
      } else if (distance(p,car)<7) {state.driving=true;state.look=0;grip=car.a;}
      else {tell('Walk back to the coupe to enter.');return;}
      clearTouch();
      if (mode==='banks') syncGoal();
      hud();
    }
    function recover(message='Coupe recovered to the nearest street.') {
      const car=state.car, p=actor();
      clearTouch();
      const nearest=world.nearestRoad(p.x,p.z), edge=nearest.segment;
      const forward=angleTo(edge.a,edge.b);
      const a=Math.abs(wrap(car.a-forward))>Math.PI/2?wrap(forward+Math.PI):forward;
      Object.assign(car,{x:nearest.x,z:nearest.z,a,v:0});state.driving=true;state.look=0;
      grip=car.a;turn=0;health=100;boost=Math.max(boost,45);cooldown=2;
      copTime=0;
      if (mode==='banks') syncGoal();
      tell(message);hud();
    }
    function action(name) {
      if (!running) return false;
      if (name==='enter') enter();
      else if (name==='fire') pulse();
      else if (name==='recover') recover();
      else if (name==='horn') {audio('horn');}
      else if (name==='pause') {pause();fireEvent('onPause');}
      else if (name==='inventory') {pause();fireEvent('onShop');}
      else if (name==='interact') {
        const p=actor();
        if (mode==='banks' && stage===1 && save.equipped<0) {
          pause();fireEvent('onShop');
        } else if (mode==='roam' && !courierJob && !waypoint && distance(p,state.goal)<14) {
          courierJob=true;syncGoal();audio('pickup');tell('Courier job accepted. Follow the route for $650.');hud();
        } else if (distance(p,ARMORY)<16) {
          if (state.driving) tell('Exit the coupe to meet the armory contact.');
          else {pause();fireEvent('onShop');}
        } else if (!state.driving && distance(p,state.car)<7) enter();
        else tell(nextObjective());
      } else return false;
      return true;
    }
    const actionKeys = {e:'enter',f:'horn',g:'interact',i:'inventory',r:'recover',escape:'pause',p:'pause'};
    function key(raw, pressed, source=keys) {
      const k=String(raw).toLowerCase();
      if (!pressed) {source.delete(k);return;}
      if (!running) return;
      const alreadyHeld=held(k);
      source.add(k);
      if (alreadyHeld) return;
      if (actionKeys[k]) action(actionKeys[k]);
      else if (k==='q') pulse();
      else if (k==='c') state.look=0;
    }
    const touchKey = (raw, pressed) => key(raw,pressed,touchKeys);
    function keyboard(event) {
      if (!running || event.ctrlKey || event.altKey || event.metaKey) return;
      const k=event.key.toLowerCase();
      if (!(k in actionKeys) && !['w','a','s','d','q','c','shift',' ','arrowup','arrowdown','arrowleft','arrowright'].includes(k)) return;
      event.preventDefault(); if (!event.repeat) key(k,event.type==='keydown');
    }
    function stepDriving(dt, up, down, steer) {
      const car=state.car, prev={x:car.x,z:car.z}, brake=held(' ');
      if (boost>=30) boostExhausted=false;
      const boostOn=held('shift') && up && boost>.3 && !boostExhausted && !brake;
      if (boostOn && !boostWasOn) audio('boost');
      boostWasOn=boostOn; state.boosting=boostOn; state.braking=brake || down && car.v>1;
      boost=clamp(boost+(boostOn?-32:boostWait<=0?10:0)*dt,0,100);
      if (boostOn && boost<.5) {boostExhausted=true;boostWait=1.2;}
      boostWait=Math.max(0,boostWait-dt);
      if (brake) car.v=moved(car.v,0,19*dt);
      const limit=boostOn?42:29;
      if (up && !brake && car.v<limit) car.v=Math.min(limit,car.v+dt*(car.v<0?24:boostOn?30:17.5));
      if (down) car.v-=dt*(car.v>0?28:10);
      if (!up && !down) car.v=moved(car.v,0,dt*(2.9+Math.abs(car.v)*.045));
      if (car.v>limit) car.v=moved(car.v,limit,dt*14);
      car.v=clamp(car.v,-10,42);
      turn=moved(turn,steer,dt*(steer?6.5:9));
      const rate=(brake?2.95:1.97)/(1+Math.abs(car.v)*.018);
      car.a=wrap(car.a+turn*rate*clamp(Math.abs(car.v)/4,0,1)*Math.sign(car.v)*dt);
      grip=wrap(grip+wrap(car.a-grip)*(1-Math.exp(-dt*(brake?2.05:9.5))));
      state.drifting=brake && Math.abs(turn)>.2 && Math.abs(car.v)>7;
      const nx=car.x+Math.sin(grip)*car.v*dt, nz=car.z+Math.cos(grip)*car.v*dt;
      const canAdvance=onStreet(nx,nz,CAR_MARGIN);
      const hitX=!canAdvance&&!onStreet(nx,car.z,CAR_MARGIN), hitZ=!canAdvance&&!onStreet(hitX?car.x:nx,nz,CAR_MARGIN);
      if (!hitX) car.x=nx;
      if (!hitZ) car.z=nz;
      if ((hitX || hitZ) && Math.abs(car.v)>5 && cooldown<=0) {
        collision(Math.abs(car.v)*.52);car.v*=.37;
      }
      save.distance+=distance(car,prev);
    }
    function collision(damage) {
      health=Math.max(0,health-damage); cooldown=1.1; audio('impact');
      if (health<=0) recover('Coupe repaired. The current checkpoint is still active.');
    }
    function walkable(x,z) {
      if(onStreet(x,z,WALK_MARGIN))return true;
      if(!world.isLand(x,z))return false;
      return !(renderer?.buildings || []).some(b=>Math.abs(x-b.x)<b.hw+PERSON_RADIUS && Math.abs(z-b.z)<b.hd+PERSON_RADIUS);
    }
    function shiftOnStreet(o,dx,dz,margin,freeWalk=false) {
      const startX=o.x,startZ=o.z, x=o.x+dx,z=o.z+dz;
      const permitted=(x,z)=>freeWalk?walkable(x,z):onStreet(x,z,margin);
      if(permitted(x,z)){o.x=x;o.z=z;}
      else {
        if(permitted(x,o.z)) o.x=x;
        if(permitted(o.x,z)) o.z=z;
      }
      return Math.hypot(o.x-startX,o.z-startZ);
    }
    function pushBody(body,nx,nz,amount) {
      if (amount<=0 || (body.kind==='car' && !state.driving)) return 0;
      const o=body.entity, oldX=o.x, oldZ=o.z;
      shiftOnStreet(o,nx*amount,nz*amount,body.vehicle?CAR_MARGIN:WALK_MARGIN,body.kind==='player');
      return (o.x-oldX)*nx+(o.z-oldZ)*nz;
    }
    function axisSpeed(body,nx,nz) {
      const o=body.entity;
      if (!body.vehicle) {
        if (body.kind==='player') return (o.moveX||0)*nx+(o.moveZ||0)*nz;
        return o.stun>0?0:o.speed*(body.sin*nx+body.cos*nz);
      }
      const heading=body.kind==='car'?grip:o.a;
      return (o.v||0)*(Math.sin(heading)*nx+Math.cos(heading)*nz);
    }
    function slowVehicle(body,nx,nz,impulse) {
      if (body.kind==='car' && !state.driving) return;
      const o=body.entity, heading=body.kind==='car'?grip:o.a;
      o.v-=impulse*(Math.sin(heading)*nx+Math.cos(heading)*nz);
      o.v=body.kind==='car'?clamp(o.v,-10,42):clamp(o.v,0,o.speed||17);
    }
    function resolveContact(a,b,hit) {
      const {x,z,depth}=hit;
      let share=.5;
      if (a.vehicle!==b.vehicle) share=a.vehicle?0:1;
      if (!state.driving && a.kind==='car') share=0;
      if (!state.driving && b.kind==='car') share=1;
      const length=depth+.001;
      const aMoved=pushBody(a,-x,-z,length*share);
      const bMoved=pushBody(b,x,z,length-aMoved);
      pushBody(a,-x,-z,length-aMoved-bMoved);

      const aSpeed=axisSpeed(a,x,z), bSpeed=axisSpeed(b,x,z), closing=aSpeed-bSpeed;
      if (closing<=.05) return;
      if (a.vehicle && b.vehicle) {
        slowVehicle(a,x,z,closing*share);
        slowVehicle(b,-x,-z,closing*(1-share));
      } else if (a.vehicle || b.vehicle) {
        const car=a.vehicle?a:b, person=a.vehicle?b:a, sign=a.vehicle?1:-1;
        const impact=a.vehicle?aSpeed:-bSpeed;
        if (impact>3.5 && !person.entity.stun) {
          person.entity.stun=person.kind==='player'?.6:2.2;
          person.entity.hitFlash=.25;
          // Push the walker clear of the bumper, including on a straight-on hit.
          const sideways=((person.entity.x-car.entity.x)*car.cos-(person.entity.z-car.entity.z)*car.sin)<0?-1:1;
          const shove=Math.min(9,2+impact*.3);
          person.entity.knockX=shove*(sign*x+.8*sideways*car.cos);
          person.entity.knockZ=shove*(sign*z-.8*sideways*car.sin);
          slowVehicle(car,sign*x,sign*z,impact*.14);
          if (car.kind==='car' && state.driving) raiseCityHeat(2);
          if (person.kind==='player' && cooldown<=0) collision(3+impact*.56);
        }
      }
      if (state.driving && a.kind==='car' && b.vehicle && closing>3) {
        if (b.kind==='police' && aSpeed>4 && closing>5 && cooldown<=0) raiseCityHeat(2);
        if (cooldown<=0) collision(2+closing*.47);
      }
      if (closing>4 && (a.vehicle||b.vehicle)) {
        a.entity.hitFlash=Math.max(a.entity.hitFlash||0,.16);
        b.entity.hitFlash=Math.max(b.entity.hitFlash||0,.16);
      }
    }
    function allBodies(includePlayer) {
      const result=[contactBody(state.car,'car')];
      for (const npc of state.traffic) result.push(contactBody(npc,'traffic'));
      for (const cop of state.police) result.push(contactBody(cop,'police'));
      for (const walker of state.people) result.push(contactBody(walker,'person'));
      if (includePlayer) result.push(contactBody(state.player,'player'));
      return result;
    }
    function stepWorld(dt) {
      const p=actor(), bodies=allBodies(!state.driving);
      for (const body of bodies) {
        const o=body.entity;
        if (o.hitFlash>0) o.hitFlash=Math.max(0,o.hitFlash-dt);
        if (o.stun>0) o.stun=Math.max(0,o.stun-dt);
        if (o.knockX || o.knockZ) {
          shiftOnStreet(o,o.knockX*dt,o.knockZ*dt,WALK_MARGIN,body.kind==='player');
          const fade=Math.exp(-dt*4);
          o.knockX*=fade;o.knockZ*=fade;
          if (Math.abs(o.knockX)+Math.abs(o.knockZ)<.04) {o.knockX=0;o.knockZ=0;}
        }
      }
      for(const t of state.traffic)followRoad(t,false,dt);
      for(const walker of state.people)followRoad(walker,true,dt);
      copTime-=dt;
      for (const cop of state.police) {
        if (cop.stun>0) {cop.v=0;continue;}
        if (copTime<=0) {
          cop.route=planRoute(cop,p).slice(1);
          while (cop.route.length>1 && distance(cop,cop.route[0])<4) cop.route.shift();
        }
        const aim=cop.route[0]||p;
        const wanted=angleTo(cop,aim);
        if (distance(cop,aim)<2.8 && cop.route.length>1) cop.route.shift();
        cop.a=wrap(cop.a+clamp(wrap(wanted-cop.a),-dt*3.4,dt*3.4));
        cop.v=moved(cop.v??9,distance(cop,p)>25?17:11,dt*9);
        shiftOnStreet(cop,Math.sin(cop.a)*cop.v*dt,Math.cos(cop.a)*cop.v*dt,CAR_MARGIN);
      }
      if (copTime<=0) copTime=.85;
      for (const b of bodies) {b.cos=Math.cos(b.entity.a);b.sin=Math.sin(b.entity.a);}
      // A second pass settles chain contacts after a car is pushed into its neighbor.
      for (let pass=0;pass<2;pass++) {
        let touched=false;
        for (let i=0;i<bodies.length;i++) for (let j=i+1;j<bodies.length;j++) {
          const a=bodies[i], b=bodies[j], hit=contact(a,b);
          if (hit) {resolveContact(a,b,hit);touched=true;}
        }
        if (!touched) break;
      }
      advancePulses(dt);
    }
    function step(dt) {
      coolPatrol(dt);confirmTime=Math.max(0,confirmTime-dt);orbitHold=Math.max(0,orbitHold-dt);
      state.time+=dt;cooldown=Math.max(0,cooldown-dt);shotTime=Math.max(0,shotTime-dt);
      const up=held('w')||held('arrowup'),down=held('s')||held('arrowdown');
      const steer=clamp(Number(held('d')||held('arrowright'))-Number(held('a')||held('arrowleft'))+stickX,-1,1);
      if (state.driving) {
        stepDriving(dt,up,down,steer);
        if (!gesture && !orbitHold && !held('q')) state.look*=Math.exp(-dt*3.4);
      } else {
        state.boosting=false;state.drifting=false;state.braking=false;
        const p=state.player, forward=clamp(Number(up)-Number(down)+stickForward,-1,1), n=Math.hypot(steer,forward);
        p.moveX=0;p.moveZ=0;
        if (n && !(p.stun>0)) {
          const speed=(held('shift')?10:6)*dt/Math.max(1,n);
          const x=p.x+(Math.sin(p.a)*forward+Math.cos(p.a)*steer)*speed;
          const z=p.z+(Math.cos(p.a)*forward-Math.sin(p.a)*steer)*speed;
          const oldX=p.x,oldZ=p.z;
          shiftOnStreet(p,x-p.x,z-p.z,WALK_MARGIN,true);
          if (dt>0) {p.moveX=(p.x-oldX)/dt;p.moveZ=(p.z-oldZ)/dt;}
        }
      }
      if (held('q')) pulse();
      if (mode==='story' && chapter===2 && stage>0) raceTime+=dt;
      stepWorld(dt);checkMission();
    }
    function loop(now) {
      if (!running) return;
      const delta=clamp((now-previous)/1000,0,.1);previous=now;
      const count=Math.max(1,Math.ceil(delta*60));
      for (let i=0;i<count;i++) step(delta/count);
      hudTime-=delta;saveTime+=delta;
      if (hudTime<=0) {hud();hudTime=.1;}
      if (saveTime>=5) {saveTime=0;persist();}
      renderer.render(state);
      if (running) frame=requestAnimationFrame(loop);
    }
    function start(newMode='story') {
      if (active) stop();
      renderer ||= window.CityRenderer.create(canvas);
      let unavailable='';
      mode=['banks','roam'].includes(newMode)?newMode:'story';
      if (mode==='banks' && (!currentBank() || (!save.owned.length && save.cash<GEAR[0].cost))) {
        unavailable=currentBank()?'Earn $1,500 in Night Shift or on courier jobs to enter the Bank Circuit.':'Bank Circuit cleared. Welcome back to free roam.';
        mode='roam';
      }
      replay=mode==='story' && save.completed===3;
      chapter=mode==='story'&&!replay?Math.min(save.completed,2):0;
      stage=mode==='story'&&!replay?save.stage:0;
      tags=mode==='story'&&!replay?save.tags:0;
      raceTime=mode==='story'&&!replay?save.raceTime:0;
      // A mid-challenge save always retains a usable emitter.
      if (mode==='story' && chapter===1 && stage===2 && save.equipped<0) stage=1;
      let spawn=STARTS[chapter];
      if(mode==='story' && !replay) {
        const previous=CHECKPOINTS[chapter][stage-1];
        spawn=save.checkpoint || (previous?headingFrom(previous,CHECKPOINTS[chapter][stage]):spawn);
      }
      if (mode==='banks') {
        const bank=currentBank(), run=save.bankRun;
        stage=run?.stage||0;tags=run?.tags||0;
        spawn=run?.checkpoint || (stage>0?headingFrom(stage===3?bank.gate:bank.entrance,stage===3?BANK_SAFEHOUSE:bank.gate):bank.spawn);
      }
      waypoint=null;
      state=buildState(spawn);active=true;running=false;health=100;boost=100;boostWait=0;boostExhausted=false;
      heat=0;heatFloor=0;incidentHeat=0;quietTime=0;orbitHold=0;confirmTime=0;gesture=null;
      turn=0;grip=spawn.a;cooldown=1.2;shotTime=0;boostWasOn=false;saveTime=0;
      courierJob=false;runIndex=save.courierRuns%COURIER.length;freeTags=0;
      const storyPursuit=mode==='story'&&((chapter===0&&stage===1)||(chapter===2&&stage>=2));
      chase(mode==='banks'&&stage===2?currentBank().heat:storyPursuit?2:0);
      syncGoal();resume();
      tell(unavailable||(mode==='roam'?'Free roam · Empire City':modeTitle()+' · '+nextObjective()));
    }
    function pause() {
      if (!active) return;
      running=false;cancelAnimationFrame(frame);keys.clear();clearTouch();state.boosting=false;boostWasOn=false;
      audio('speed',0);persist();
    }
    function resume() {
      if (!active || running) return;
      running=true;keys.clear();clearTouch();previous=performance.now();hud();renderer.render(state);frame=requestAnimationFrame(loop);
    }
    function stop() {
      if (!active) return;
      pause();active=false;
    }
    function restart() {
      if (!active) {start('story');return;}
      const current=mode;stop();
      if (current==='story' && !replay) Object.assign(save,{stage:0,tags:0,checkpoint:null,raceTime:0});
      if (current==='banks') save.bankRun=null;
      persist();start(current);
    }
    function resetSave() {
      stop();save=defaults();persist();
    }
    function setColor(color) {
      if (typeof color!=='string' || !/^#[\da-f]{6}$/i.test(color)) return false;
      save.color=color;if (state) state.car.color=color;persist();return true;
    }
    window.addEventListener('keydown',keyboard);
    window.addEventListener('keyup',keyboard);
    window.addEventListener('blur',()=>{if (running) action('pause');});
    window.addEventListener('pagehide',persist);
    document.addEventListener('visibilitychange',()=>{if (document.hidden && running) action('pause');});
    canvas.addEventListener('pointerdown',e=>{
      if (!running || gesture || (e.button!==undefined && e.button!==0)) return;
      gesture={id:e.pointerId,x:e.clientX,y:e.clientY??0,lastX:e.clientX,time:performance.now(),drag:false};
      canvas.setPointerCapture?.(e.pointerId);
    });
    canvas.addEventListener('pointermove',e=>{
      if (!running || !gesture || e.pointerId!==gesture.id) return;
      if (!gesture.drag && Math.hypot(e.clientX-gesture.x,(e.clientY??0)-gesture.y)<5) return;
      gesture.drag=true;
      const dx=(e.clientX-gesture.lastX)*.007;gesture.lastX=e.clientX;
      if (state.driving) {state.look=wrap(state.look-dx);orbitHold=1.2;}
      else state.player.a=wrap(state.player.a-dx);
      hudTime=0;
    });
    canvas.addEventListener('pointerup',e=>{
      if (!gesture || gesture.id!==e.pointerId) return;
      const tap=!gesture.drag && performance.now()-gesture.time<500 &&
        Math.hypot(e.clientX-gesture.x,(e.clientY??0)-gesture.y)<5;
      gesture=null;
      if (running && tap && emitter()) pulse();
    });
    for (const name of ['pointercancel','lostpointercapture']) canvas.addEventListener(name,e=>{
      if (gesture?.id===e.pointerId) gesture=null;
    });
    return {start,resume,pause,stop,restart,key,touchKey,setStick,action,setColor,setWaypoint,buy,equip,getInventory,getSave,resetSave};
  }
  window.MetroGame = {create};
})();
