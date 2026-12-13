/* North is up in both atlas views. All route, shore and station coordinates come from the playable world. */
(() => {
  'use strict';
  const WIDTH = 1280, HEIGHT = 945, METRES_PER_PIXEL = .8;
  const TAU = 2 * Math.PI;
  const transforms = new WeakMap();
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  let cached = null;

  function generator(seed) {
    return () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  }
  function path(ctx, points, closed = false) {
    points.forEach((p, i) => i ? ctx.lineTo(p.u,p.v) : ctx.moveTo(p.u,p.v));
    if (closed) ctx.closePath();
  }
  function polygonPath(ctx, polygons) {
    ctx.beginPath();
    for (const polygon of polygons) path(ctx,polygon.points,true);
  }
  function ink(ctx, points, color, width) {
    if (!points?.length) return;
    ctx.beginPath();path(ctx,points);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();
  }
  function circle(ctx, x, y, r, fill) {
    ctx.fillStyle=fill;ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.fill();
  }
  function polygon(ctx, xy, fill) {
    ctx.beginPath();xy.forEach(([x,y],i) => i ? ctx.lineTo(x,y) : ctx.moveTo(x,y));ctx.closePath();
    ctx.fillStyle=fill;ctx.fill();
  }
  function mapModel(world) {
    const p = point => world.toMap(point.x,point.z);
    const polys = list => list.map(region => ({id:region.id,points:region.points.map(p)}));
    return {
      land:polys(world.land), water:polys(world.water || []),
      roads:world.roads.map(s=>({a:p(s.a),b:p(s.b),halfWidth:s.halfWidth/METRES_PER_PIXEL,bridge:s.bridge})),
      districts:world.districts.map(d=>({...d,...p(d)})),
      landmarks:world.landmarks.map(d=>({...d,...p(d)})),
      stations:world.stations.map(d=>({...d,...p(d)})),
      lines:world.lines.map(line=>({...line,points:line.points.map(p)}))
    };
  }
  function sea(ctx, m, rand) {
    const gradient=ctx.createLinearGradient(60,35,1120,945);
    gradient.addColorStop(0,'#075466');gradient.addColorStop(.45,'#135f71');gradient.addColorStop(1,'#0d485e');
    ctx.fillStyle=gradient;ctx.fillRect(0,0,WIDTH,HEIGHT);
    ctx.lineCap='round';ctx.lineJoin='round';
    for (let i=0;i<4600;i++) {
      const u=rand()*WIDTH,v=rand()*HEIGHT,r=2+rand()*10;
      ctx.strokeStyle=rand()<.7?'rgba(164,218,199,.13)':'rgba(4,42,60,.18)';
      ctx.lineWidth=.45+rand()*.6;ctx.beginPath();ctx.moveTo(u,v);
      ctx.bezierCurveTo(u+r*.33,v-1.6,u+r*.75,v+1.5,u+r,v);ctx.stroke();
    }
    for (const [wide,color] of [[35,'#267680'],[22,'#398c8c'],[12,'#66a8a0'],[6,'#a4c7b1'],[2.4,'#d0d9b6']]) {
      polygonPath(ctx,m.land);ctx.strokeStyle=color;ctx.lineWidth=wide;ctx.stroke();
    }
  }
  const landscapes = {
    'north-hills':['#51764b',.86,.22], 'westwood':['#88a066',.55,.68],
    'downtown':['#91958a',.12,.94], 'old-town':['#b29a78',.2,.91],
    'little-italy':['#ad876d',.21,.94], 'industrial-district':['#98927f',.12,.81],
    'south-docks':['#a49a7d',.12,.75], 'central-park-island':['#78974c',.84,.08],
    'vice-beach':['#d0b88b',.4,.69], 'ocean-drive':['#cfb18a',.31,.8],
    'palm-heights':['#8aa373',.64,.64], 'metro-international-airport':['#9a9c83',.15,.15],
    'blackrock-prison':['#929584',.19,.2]
  };
  function nearestDistrict(districts,x,y) {
    let closest = districts[0], best = Infinity;
    for (const d of districts) {
      const ds=(x-d.u)**2+(y-d.v)**2;
      if (ds<best){closest=d;best=ds;}
    }
    return closest;
  }
  function roof(ctx,x,y,angle,w,h,id,rand){
    const urban=['old-town','little-italy','palm-heights','westwood','north-hills'].includes(id);
    const industrial=id==='industrial-district'||id==='south-docks';
    const palette=urban?['#deaf86','#bd775e','#d6c99d','#c89774','#a6b3a5']:industrial?
      ['#bec1b0','#a3b2a5','#c7b7a0','#a6afa5']:['#c3ccc5','#ddd1b1','#b5bdbb','#d3b8a5'];
    ctx.save();ctx.translate(x,y);ctx.rotate(angle);
    ctx.fillStyle='#4a514b80';ctx.fillRect(-w/2+1.5,-h/2+2,w,h);
    ctx.fillStyle='#606d61';ctx.fillRect(-w/2-.5,-h/2-.5,w+1,h+1);
    ctx.fillStyle=palette[Math.floor(rand()*palette.length)];ctx.fillRect(-w/2,-h/2,w,h);
    ctx.fillStyle='#e9d9b577';ctx.fillRect(-w/2,-h/2,w,1);
    if (urban) {
      ctx.fillStyle='#704e3d40';ctx.fillRect(-w/2,0,w,h/2);
      ctx.fillStyle='#eee2a7a0';ctx.fillRect(-w/2+1,0,w-2,.7);
    } else {
      ctx.fillStyle='#798e87';ctx.fillRect(-w*.23,-h*.19,Math.max(1.8,w*.28),Math.max(1.8,h*.25));
      if(industrial) {ctx.fillStyle='#747d6b';for(let col=-w/2+3;col<w/2;col+=3.3) ctx.fillRect(col,-h/2+1,.55,h-2);}
    }
    ctx.restore();
  }
  function foliage(ctx,x,y,r,rand) {
    const shade=['#4c744c','#58804e','#628653','#547b48'][Math.floor(rand()*4)];
    circle(ctx,x+1.1,y+1.6,r,'#425b3b8c');circle(ctx,x,y,r,shade);
    circle(ctx,x-r*.29,y-r*.34,r*.65,rand()<.56?'#86a45e':'#98a96b');
    if(r>3)circle(ctx,x+r*.3,y-r*.44,r*.33,'#acb579');
  }
  function streetscape(ctx,m,world,rand) {
    const {land,water,districts}=m;
    ctx.save();polygonPath(ctx,[...land,...water]);ctx.clip('evenodd');
    ctx.fillStyle='#8d9c6d';ctx.fillRect(0,0,WIDTH,HEIGHT);
    for(const d of districts) {
      const color=landscapes[d.id]?.[0]||'#a0a887';
      const grad=ctx.createRadialGradient(d.u,d.v,40,d.u,d.v,230);
      grad.addColorStop(0,color);grad.addColorStop(1,color+'00');
      ctx.fillStyle=grad;ctx.fillRect(d.u-235,d.v-235,470,470);
    }
    // A broken sand ribbon and darker tree fringe follow the actual eastern shoreline.
    ctx.save();ctx.beginPath();ctx.rect(1080,140,205,590);ctx.clip();
    polygonPath(ctx,land);ctx.lineWidth=29;ctx.strokeStyle='#d2c493';ctx.stroke();
    polygonPath(ctx,land);ctx.lineWidth=15;ctx.strokeStyle='#e3d5a6';ctx.stroke();ctx.restore();
    for(let i=0;i<11000;i++) {
      const x=rand()*WIDTH,y=rand()*HEIGHT,r=rand()*4.5+.45;
      ctx.fillStyle=rand()<.44?'#e5dbab2b':'#536f5126';
      ctx.fillRect(x,y,r,r*.46);
    }
    // Only populate parcels clear of the roadbed. Their long edges follow nearby streets.
    for(let y=7;y<HEIGHT;y+=9.9)for(let x=5;x<WIDTH;x+=10.6){
      const u=x+rand()*6,v=y+rand()*6, w=world.toWorld(u,v);
      if(!world.isLand(w.x,w.z))continue;
      const road=world.nearestRoad(w.x,w.z);
      if(!road)continue;
      const clear=(road.distance-road.segment.halfWidth)/METRES_PER_PIXEL;
      if(clear<2.3)continue;
      const d=nearestDistrict(districts,u,v),spec=landscapes[d.id]||['#a2a487',.45,.55];
      const nearRoad=clear<36?1:.45;
      const house=rand()<spec[2]*nearRoad && clear>4 && clear<70;
      if(house) {
        const wide=Math.min(4.9+rand()*6.2,clear*1.23),high=3.2+rand()*5.3;
        const dx=road.segment.b.x-road.segment.a.x,dz=road.segment.b.z-road.segment.a.z;
        roof(ctx,u,v,Math.atan2(-dz,dx),wide,high,d.id,rand);
      } else if(rand()<spec[1]+(clear>24?.09:0)) foliage(ctx,u,v,1.8+rand()*3.1,rand);
    }
    ctx.restore();
    for(const lake of water){
      polygonPath(ctx,[lake]);ctx.lineWidth=4.5;ctx.strokeStyle='#bcc496';ctx.stroke();ctx.fillStyle='#338a8a';ctx.fill();
      ctx.save();ctx.clip();for(let i=0;i<1000;i++){
        const x=rand()*WIDTH,y=rand()*HEIGHT;ctx.fillStyle='#add4c190';ctx.fillRect(x,y,4,.7);
      }ctx.restore();
    }
  }
  function line(ctx,x1,y1,x2,y2,color,width){
    ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();
  }
  function vessel(ctx,x,y,angle,scale,container=false) {
    ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.scale(scale,scale);
    ctx.lineWidth=1;ctx.strokeStyle='#a9d8cdb5';ctx.beginPath();ctx.moveTo(-3,3);ctx.lineTo(-14,5);ctx.moveTo(-3,-3);ctx.lineTo(-14,-5);ctx.stroke();
    polygon(ctx,[[-7,-3],[5,-3],[10,0],[5,3],[-7,3]],container?'#d0c2a0':'#f1e5c8');
    ctx.fillStyle='#46757b';ctx.fillRect(-3,-1.9,5,3.8);
    if(container){ctx.fillStyle='#b77d5e';ctx.fillRect(-.7,-2.1,5.4,4.2);ctx.fillStyle='#ece7c8';ctx.fillRect(-6,-2.3,2.2,4.6);}
    ctx.restore();
  }
  function airliner(ctx,x,y,heading,scale=1) {
    ctx.save();ctx.translate(x,y);ctx.rotate(heading);ctx.scale(scale,scale);
    const shape=[[-9,-1],[-6,-1.6],[-7,-4.6],[-5.2,-4],[-3.8,-1.6],[1,-1.9],[-1.1,-9],[1.1,-8],[5.3,-1.8],[9,-1.3],[11,0],[9,1.3],[5.3,1.8],[1.1,8],[-1.1,9],[1,1.9],[-3.8,1.6],[-5.2,4],[-7,4.6],[-6,1.6],[-9,1]];
    ctx.translate(1,1);polygon(ctx,shape,'#5969549e');ctx.translate(-1,-1);polygon(ctx,shape,'#efead9');ctx.fillStyle='#8dada7';ctx.fillRect(7,-.8,1.5,1.6);ctx.restore();
  }
  function landmarkArt(ctx,m) {
    const points = new Map(m.landmarks.map(p=>[p.id,p]));
    function local(id,fn){
      const p=points.get(id);
      if(!p)return;
      ctx.save();ctx.translate(p.u,p.v);fn();ctx.restore();
    }
    local('airport-runway',()=>{
      ctx.rotate(-.35);
      ctx.fillStyle='#929b8a';ctx.fillRect(-72,-11,276,22);
      ctx.fillStyle='#586362';ctx.fillRect(-73,-7,275,14);
      ctx.setLineDash([6,5]);line(ctx,-65,0,196,0,'#e2ddc7',1);ctx.setLineDash([]);
      for(const end of [-66,191])for(let i=-4.6;i<5;i+=2.1){ctx.fillStyle='#dcd9c2';ctx.fillRect(end,i,6,1);}
      airliner(ctx,101,-.4,0,.77);
    });
    local('airport-terminal',()=>{
      const arc=-.19;ctx.rotate(arc);ctx.fillStyle='#b2b7a4';ctx.fillRect(-39,-10,89,32);
      ctx.fillStyle='#687c7c';ctx.fillRect(-22,-3,55,10);ctx.fillStyle='#e2dbbd';ctx.fillRect(-23,-6,55,11);
      for(let i=-17;i<32;i+=12){ctx.fillStyle='#90a19a';ctx.fillRect(i,3,3.8,8.6);airliner(ctx,i+2,15,-Math.PI/2,.54);}
    });
    local('stadium',()=>{
      ctx.fillStyle='#af7051';ctx.beginPath();ctx.roundRect(-25,-13,50,26,12);ctx.fill();
      ctx.lineWidth=1;ctx.strokeStyle='#e0c49f';ctx.stroke();
      ctx.fillStyle='#769957';ctx.fillRect(-17,-8.5,34,17);ctx.strokeStyle='#d7dbb4';ctx.strokeRect(-16,-8,32,16);
      ctx.beginPath();ctx.arc(0,0,3.2,0,TAU);ctx.stroke();line(ctx,0,-8,0,8,'#d7dbb4',.75);
    });
    local('dock-cranes',()=>{
      ctx.fillStyle='#9c9b88';ctx.fillRect(-55,-10,107,19);
      const cols=['#b36d57','#628888','#c19c61','#7d8e87'];
      for(let k=0;k<3;k++)for(let j=0;j<10;j++){ctx.fillStyle=cols[(j+k*3)%4];ctx.fillRect(-51+j*10,-8+k*4.4,7.8,3.2);}
      for(const x of [-47,-15,38]){line(ctx,x,-15,x,14,'#605f49',3.6);line(ctx,x-2,-13,x+9,12,'#e5b653',2);line(ctx,x+8,9,x+9,18,'#815f43',.9);}
    });
    local('park-lake',()=>{ctx.strokeStyle='#c7e8cf';ctx.lineWidth=1.45;ctx.beginPath();ctx.ellipse(0,0,8,4,0,0,TAU);ctx.stroke();line(ctx,0,0,0,-8,'#e2f2da',1.3);});
    local('prison-gate',()=>{
      const district=m.districts.find(d=>d.id==='blackrock-prison');if(!district)return;
      const p=points.get('prison-gate');ctx.translate(district.u-p.u,district.v-p.v);
      const walls=[[-44,-12],[-22,-35],[18,-39],[43,-14],[38,26],[5,38],[-33,25]];
      polygon(ctx,walls,'#7f8880');ctx.lineJoin='bevel';ctx.strokeStyle='#505963';ctx.lineWidth=5;ctx.stroke();ctx.strokeStyle='#d3c5a8';ctx.lineWidth=2.5;ctx.stroke();
      for(const [x,y] of walls){ctx.fillStyle='#adac9b';ctx.fillRect(x-3,y-3,7,7);ctx.strokeStyle='#6d756e';ctx.lineWidth=.8;ctx.strokeRect(x-3,y-3,7,7);}
      for(const y of [-15,0,14]){ctx.fillStyle='#4f5d5c';ctx.fillRect(-23,y+1.5,45,7);ctx.fillStyle='#c6c4ae';ctx.fillRect(-24,y,44,6);}
    });
    local('marina',()=>{
      for(let i=0;i<4;i++){const x=-24+i*13;line(ctx,x,-5,x+1,12,'#d5c6a4',2.4);vessel(ctx,x+3.7,7,-1.47,.46);}
    });
  }
  function roads(ctx,m) {
    ctx.lineCap='round';ctx.lineJoin='round';
    const batches = new Map();
    for(const road of m.roads){
      const size=Math.round(road.halfWidth*2);
      const key=size+'-'+Boolean(road.bridge);
      if(!batches.has(key)) batches.set(key,{size,bridge:road.bridge,segments:[]});
      batches.get(key).segments.push(road);
    }
    function draw(batch,delta,color,dash) {
      ctx.beginPath();
      for(const s of batch.segments){ctx.moveTo(s.a.u,s.a.v);ctx.lineTo(s.b.u,s.b.v);}
      ctx.strokeStyle=color;ctx.lineWidth=Math.max(1,batch.size+delta);ctx.setLineDash(dash||[]);ctx.stroke();
    }
    for(const batch of batches.values()) draw(batch,2.7,batch.bridge?'#344f51':'#626f61');
    for(const batch of batches.values()) draw(batch,.8,batch.bridge?'#d9c8a1':'#d5ccb1');
    for(const batch of batches.values()) draw(batch,-1.5,batch.bridge?'#8c9590':'#9ca198');
    for(const batch of batches.values()) if(batch.size>=12){draw(batch,.7-batch.size,'#e5d2a3',[3.5,4.5]);}
    ctx.setLineDash([]);
  }
  function createTerrain(world,m,illustration) {
    const terrain=document.createElement('canvas');
    const density=1.35;
    terrain.width=Math.round(WIDTH*density);terrain.height=Math.round(HEIGHT*density);
    const c=terrain.getContext('2d');
    c.scale(density,density);
    if (illustration) {
      c.drawImage(illustration,0,0,WIDTH,HEIGHT);
      // The artwork follows the city shoreline. Ink the simulated streets lightly
      // to keep rooflines and courtyards readable at overview scale.
      c.lineCap='round'; c.lineJoin='round';
      for (const bridge of [false,true]) {
        c.beginPath();
        for (const road of m.roads) {
          if (Boolean(road.bridge)!==bridge) continue;
          c.moveTo(road.a.u,road.a.v);c.lineTo(road.b.u,road.b.v);
        }
        c.lineWidth=bridge?4:2.1;c.strokeStyle=bridge?'#283b4d9c':'#3842466e';c.stroke();
        c.lineWidth=bridge?2.2:.95;c.strokeStyle=bridge?'#fee4aaaf':'#ede8d195';c.stroke();
      }
    } else {
      const rand=generator(431742);
      sea(c,m,rand);streetscape(c,m,world,rand);landmarkArt(c,m);roads(c,m);
    }
    return terrain;
  }

  const districtType = {
    'westwood':'SUBURBS · STADIUM', 'north-hills':'VILLAS · SCENIC ROADS',
    'old-town':'OLD QUARTER · NARROW STREETS', 'downtown':'FINANCIAL CENTER',
    'little-italy':'PLAZAS · RESTAURANTS', 'industrial-district':'FACTORIES · RAIL YARD',
    'south-docks':'CONTAINER PORT', 'central-park-island':'LAKE · PARKLAND',
    'vice-beach':'HOTELS · BEACHFRONT', 'ocean-drive':'COAST HIGHWAY',
    'palm-heights':'ESTATES · MARINAS', 'metro-international-airport':'TERMINAL · RUNWAYS',
    'blackrock-prison':'PRISON ISLAND'
  };
  const wrapName = {
    'industrial-district':['Industrial','District'], 'central-park-island':['Central','Park Island'],
    'metro-international-airport':['Metro','International','Airport'], 'blackrock-prison':['Blackrock','Prison']
  };
  const specialKinds = {
    hospital:['H','#d13e46'],bank:['▥','#344459'],police:['★','#245da2'],
    safehouse:['⌂','#628538'],armory:['A','#ab3959'],marina:['M','#237e87']
  };
  function mapFont(weight,size,condensed=false) {
    return weight+' '+size+'px "'+(condensed?'Barlow Condensed':'Barlow')+'", "DejaVu Sans", sans-serif';
  }
  function rounded(ctx,x,y,w,h,r,fill,stroke,width=1) {
    ctx.beginPath();ctx.roundRect(x,y,w,h,r);
    if(fill){ctx.fillStyle=fill;ctx.fill();}
    if(stroke){ctx.lineWidth=width;ctx.strokeStyle=stroke;ctx.stroke();}
  }
  function linesAndStations(ctx, model, full, zoom) {
    const thickness=full ? 4.4/Math.sqrt(zoom):3.6;
    ctx.lineCap='round';ctx.lineJoin='round';
    for(const line of model.lines) ink(ctx,line.points,'#172e44d9',thickness+4.2);
    for(const line of model.lines) {ink(ctx,line.points,'#f7efd8e8',thickness+2);ink(ctx,line.points,line.color,thickness);}
    if (full) {
      for(const [lineId,u,v] of [['M1',625,391],['M2',450,361],['M3',856,314],['M3',848,128]]) {
        const row=model.lines.find(l=>l.id===lineId); if(!row) continue;
        ctx.save();ctx.translate(u,v);ctx.scale(1/Math.sqrt(zoom),1/Math.sqrt(zoom));
        rounded(ctx,-16,-10.5,32,21,4,row.color,'#fff7df',1.6);
        ctx.font=mapFont(700,18,true);ctx.textAlign='center';ctx.textBaseline='middle';
        ctx.strokeStyle='#1d325178';ctx.lineWidth=2;ctx.strokeText(lineId,0,-.5);ctx.fillStyle='white';ctx.fillText(lineId,0,-.5);ctx.restore();
      }
    }
    for(const station of model.stations) {
      const line=model.lines.find(l=>l.stations?.some(s=>s.id===station.id)), col=line?.color||'#f7edc3';
      ctx.save();ctx.translate(station.u,station.v);
      const factor=full?1/Math.sqrt(zoom):.7;ctx.scale(factor,factor);
      if(full) {
        ctx.font=mapFont(700,13);const label=station.name;
        const textWidth=ctx.measureText(label)?.width || label.length*7;
        rounded(ctx,-6,-8.8,textWidth+24,17.6,8.5,'#f6f4e8ed','#142627',2);
        rounded(ctx,-6,-8.8,textWidth+24,17.6,8.5,null,col,1);
        ctx.textBaseline='middle';ctx.textAlign='left';ctx.fillStyle='#17303a';ctx.fillText(label,11,.2);
      }
      circle(ctx,0,0,7,'#182e38');circle(ctx,0,0,5.5,col);circle(ctx,0,0,3.35,'#fff7e7');ctx.restore();
    }
  }
  function places(ctx, m, zoom, full) {
    for(const poi of m.landmarks) {
      const style=specialKinds[poi.kind]; if(!style || (!full&&poi.kind==='marina'))continue;
      const s=(full?1:0.65)/Math.sqrt(zoom);ctx.save();ctx.translate(poi.u,poi.v);ctx.scale(s,s);
      rounded(ctx,-8,-8.5,16,17,3,style[1],'#f7efdb',1.6);
      ctx.font=mapFont(700,14);ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#fffbdf';ctx.fillText(style[0],0,.4);ctx.restore();
    }
  }
  function districtLabels(ctx, m, zoom) {
    for(const d of m.districts) {
      ctx.save();ctx.translate(d.u,d.v);ctx.scale(1/Math.sqrt(zoom),1/Math.sqrt(zoom));
      const lines=(wrapName[d.id]||[d.name]).map(s=>s.toUpperCase());
      const size=d.id==='downtown'?31:24;
      ctx.font=mapFont(700,size,true);
      const widths=lines.map(s=>ctx.measureText(s)?.width||s.length*size*.52);
      const sub=districtType[d.id]||'';
      ctx.font=mapFont(700,9.6);
      const w=Math.max(...widths,(ctx.measureText(sub)?.width||sub.length*5.9))+19;
      const h=(lines.length-1)*(size*.82)+size+15,top=-h/2;
      rounded(ctx,-w/2,top,w,h,3,'rgba(11,25,29,.85)','#cbd4bc5c',.65);
      ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.font=mapFont(700,size,true);ctx.fillStyle='#fffbee';
      lines.forEach((s,i)=>ctx.fillText(s,0,top+size*.52+2+i*size*.82));
      ctx.font=mapFont(700,9.6);ctx.fillStyle='#dfe7cd';ctx.fillText(sub,0,top+h-7.5);ctx.restore();
    }
  }
  function overviewMark(ctx) {
    ctx.save();ctx.translate(17,7);
    const sunset=ctx.createLinearGradient(0,0,0,67);
    sunset.addColorStop(0,'#ff1992');sunset.addColorStop(.62,'#ff759f');sunset.addColorStop(1,'#ffd286');
    ctx.save();ctx.beginPath();ctx.arc(44,39,35,0,TAU);ctx.clip();
    ctx.fillStyle=sunset;ctx.fillRect(8,2,72,73);
    const night='#13273a';
    for(const [x,y,w] of [[35,53,5],[43,40,6],[50,49,5],[57,35,5],[64,48,7],[72,43,5]]){
      ctx.fillStyle=night;ctx.fillRect(x,y,w,75-y);
    }
    ctx.fillRect(0,64,88,12);
    ctx.beginPath();ctx.moveTo(20,70);ctx.quadraticCurveTo(29,52,27,36);
    ctx.quadraticCurveTo(32,52,25,70);ctx.closePath();ctx.fill();
    for(const [dx,dy] of [[-17,-1],[-16,8],[-9,-12],[1,-15],[13,-12],[18,-3],[12,10],[3,13]]){
      ctx.beginPath();ctx.moveTo(27,37);ctx.quadraticCurveTo(27+dx*.65,30+dy*.55,27+dx,37+dy);
      ctx.quadraticCurveTo(27+dx*.58,33+dy*.45,27,37);ctx.fill();
    }
    ctx.restore();ctx.translate(88,3);ctx.transform(1,0,-.17,1,0,0);
    ctx.textBaseline='alphabetic';ctx.textAlign='left';ctx.lineJoin='round';ctx.font=mapFont(700,65,true);
    ctx.lineWidth=6;ctx.strokeStyle='#10283bea';ctx.strokeText('METRO',0,54);
    ctx.fillStyle='#fff8ee';ctx.fillText('METRO',0,54);
    const next=ctx.measureText('METRO').width+5;
    ctx.font=mapFont(700,62,true);ctx.strokeText('VICE',next,54);ctx.fillStyle='#ff3b9b';ctx.fillText('VICE',next,54);
    const end=next+ctx.measureText('VICE').width;
    polygon(ctx,[[0,59],[end+4,55],[end-5,60],[0,63]],'#ff429e');
    ctx.restore();
  }
  function overviewKeys(ctx,model,state) {
    ctx.save();ctx.textAlign='left';ctx.textBaseline='middle';
    function panel(x,y,w,h,title) {
      rounded(ctx,x,y,w,h,5,'#112138f2','#df68b4',1.5);
      ctx.fillStyle='#2a2645';ctx.fillRect(x+2,y+2,w-4,17);
      ctx.font=mapFont(700,14,true);ctx.fillStyle='#ffe8f3';ctx.fillText(title,x+8,y+10);
    }
    if(state.showPlaces!==false){
      const x=10,y=791;panel(x,y,104,116,'LANDMARKS');
      const labels={hospital:'Hospital',bank:'Bank',police:'Police HQ',safehouse:'Safehouse',armory:'Armory',marina:'Marina'};
      let row=y+29;
      for(const [kind,label] of Object.entries(labels)) {
        const [symbol,color]=specialKinds[kind];rounded(ctx,x+8,row-5.8,14,12,2,color,'#dce8de',.7);
        ctx.textAlign='center';ctx.font=mapFont(700,10);ctx.fillStyle='white';ctx.fillText(symbol,x+15,row);
        ctx.textAlign='left';ctx.font=mapFont(700,11);ctx.fillStyle='#f4f0e5';ctx.fillText(label,x+28,row);row+=15;
      }
    }
    if(state.showTransit!==false){
      const x=1079,y=826;panel(x,y,186,85,'METRO NETWORK');
      const lines=[['M1','Coastal Line'],['M2','Central Line'],['M3','Hills Line']];
      lines.forEach(([id,name],i)=>{
        const row=y+31+19*i,network=model.lines.find(line=>line.id===id);
        if(!network)return;
        rounded(ctx,x+8,row-7.5,26,15,3,network.color,'#f1ecd9',.9);
        ctx.textAlign='center';ctx.font=mapFont(700,13,true);ctx.fillStyle='#0f2731';ctx.fillText(id,x+21,row);
        ctx.textAlign='left';ctx.font=mapFont(700,13);ctx.fillStyle='#f4f0e5';ctx.fillText(name,x+42,row);
      });
    }
    ctx.restore();
  }
  function terrain(world) {
    const img=typeof document.getElementById==='function'?document.getElementById('atlas-terrain'):null;
    const illustration=img?.complete && img.naturalWidth>0 ? img:null;
    if(!cached||cached.world!==world||cached.image!==illustration) {
      const model=cached?.world===world?cached.model:mapModel(world);
      cached={world,image:illustration,model,terrain:createTerrain(world,model,illustration)};
    }
    return cached;
  }
  function viewport(canvas, world, state) {
    const rect=canvas.getBoundingClientRect?.();
    const w=Math.max(1,rect?.width||canvas.clientWidth||canvas.width||WIDTH);
    const h=Math.max(1,rect?.height||canvas.clientHeight||canvas.height||HEIGHT);
    const full=Boolean(state.full),zoom=full?clamp(Number(state.zoom)||1,1,4):1;
    const scale=full?Math.min(w/WIDTH,h/HEIGHT)*zoom:Math.max(w/194,h/152);
    const point=full?(state.center||null):state.actor;
    const c=point?world.toMap(point.x,point.z):{u:WIDTH/2,v:HEIGHT/2};
    const center=(p,extent,visible)=>visible>=extent?extent/2:clamp(p,visible/2,extent-visible/2);
    const u=center(c.u,WIDTH,w/scale),v=center(c.v,HEIGHT,h/scale);
    return {w,h,full,zoom,scale,x:w/2-u*scale,y:h/2-v*scale};
  }
  function marker(ctx, pos, scale, color, type, angle=0) {
    ctx.save();ctx.translate(pos.u,pos.v);ctx.scale(1/scale,1/scale);ctx.rotate(angle);
    ctx.lineJoin='round';ctx.strokeStyle='#132a32';ctx.lineWidth=3;
    ctx.beginPath();
    if(type==='actor') {ctx.moveTo(0,-9);ctx.lineTo(6.2,6.9);ctx.lineTo(0,4);ctx.lineTo(-6.2,6.9);}
    else if(type==='diamond') {ctx.moveTo(0,-7);ctx.lineTo(7,0);ctx.lineTo(0,7);ctx.lineTo(-7,0);}
    else ctx.arc(0,0,4.6,0,TAU);
    ctx.closePath();ctx.fillStyle=color;ctx.stroke();ctx.fill();
    if(type==='actor'){ctx.lineWidth=1;ctx.strokeStyle='#eafff3';ctx.stroke();}
    ctx.restore();
  }
  function dynamic(ctx,world,state,view) {
    const s=view.scale,convert=p=>world.toMap(p.x,p.z);
    if(state.route?.length>1) {
      const route=state.route.map(convert);
      ink(ctx,route,'#25313be8',5.6/s);ink(ctx,route,state.waypoint?'#ff6eb4':'#ffc367',3.05/s);
    }
    for(const cop of state.police||[]) marker(ctx,convert(cop),s,'#ff705d','dot');
    for(const target of state.targets||[]) if(target.active!==false)marker(ctx,convert(target),s,'#86f4d6','dot');
    if(state.goal&&!state.waypoint) marker(ctx,convert(state.goal),s,'#ffd166','diamond');
    if(state.waypoint) marker(ctx,convert(state.waypoint),s,'#ff70b6','diamond');
    if(state.actor) marker(ctx,convert(state.actor),s,'#66e6d1','actor',state.actor.a||0);
  }
  function draw(canvas,state={}) {
    const world=window.MetroWorld;
    if(!canvas||!world)return;
    const ctx=canvas.getContext('2d');if(!ctx)return;
    const view=viewport(canvas,world,state);
    const dpr=clamp(window.devicePixelRatio||1,1,2);
    const w=Math.max(1,Math.round(view.w*dpr)),h=Math.max(1,Math.round(view.h*dpr));
    if(canvas.width!==w)canvas.width=w;if(canvas.height!==h)canvas.height=h;
    transforms.set(canvas,view);
    const {model,terrain:art}=terrain(world),s=view.scale;
    ctx.setTransform(dpr,0,0,dpr,0,0);ctx.fillStyle='#0a3542';ctx.fillRect(0,0,view.w,view.h);
    ctx.save();ctx.translate(view.x,view.y);ctx.scale(s,s);
    ctx.beginPath();ctx.rect(0,0,WIDTH,HEIGHT);ctx.clip();
    ctx.drawImage(art,0,0,WIDTH,HEIGHT);
    if(view.full){
      if(state.showPlaces!==false)places(ctx,model,view.zoom,true);
      if(state.showTransit!==false)linesAndStations(ctx,model,true,view.zoom);
      districtLabels(ctx,model,view.zoom);
      if(view.zoom===1){overviewMark(ctx);overviewKeys(ctx,model,state);}
    } else {
      ctx.fillStyle='rgba(9,30,39,.37)';ctx.fillRect(0,0,WIDTH,HEIGHT);
      const minX=-view.x/s-10,minY=-view.y/s-10,maxX=minX+view.w/s+20,maxY=minY+view.h/s+20;
      ctx.beginPath();
      for(const r of model.roads) {
        if(Math.max(r.a.u,r.b.u)<minX||Math.min(r.a.u,r.b.u)>maxX||
           Math.max(r.a.v,r.b.v)<minY||Math.min(r.a.v,r.b.v)>maxY)continue;
        ctx.moveTo(r.a.u,r.a.v);ctx.lineTo(r.b.u,r.b.v);
      }
      ctx.lineWidth=3.4/s;ctx.strokeStyle='#1f454d';ctx.stroke();
      ctx.lineWidth=1.6/s;ctx.strokeStyle='#d0d3b6';ctx.stroke();
    }
    dynamic(ctx,world,state,view);ctx.restore();
  }
  function pointAt(canvas,clientX,clientY) {
    const v=transforms.get(canvas);if(!v)return null;
    const r=canvas.getBoundingClientRect();
    if(!r.width||!r.height)return null;
    const x=(clientX-r.left)*v.w/r.width,y=(clientY-r.top)*v.h/r.height;
    const u=(x-v.x)/v.scale,mapY=(y-v.y)/v.scale;
    if(x<0||y<0||x>v.w||y>v.h||u<0||mapY<0||u>WIDTH||mapY>HEIGHT)return null;
    return window.MetroWorld.toWorld(u,mapY);
  }
  window.MetroAtlas={draw,pointAt};
})();
