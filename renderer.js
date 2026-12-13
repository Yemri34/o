/* Metro Vice IV • the boulevard, the people, and the evening light */
(() => {
  'use strict';
  const TAU = Math.PI * 2;
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const mix = (a,b,t) => a+(b-a)*t;
  const palette = new Map();
  function rgb(color) {
    if (!palette.has(color)) {
      const hex = parseInt(color.replace('#', ''), 16);
      palette.set(color, [(hex >> 16 & 255)/255,(hex >> 8 & 255)/255,(hex & 255)/255]);
    }
    return palette.get(color);
  }
  function tone(color, amount) {
    const [r,g,b] = rgb(color);
    return '#' + [r,g,b].map(c => clamp(Math.round(c*255*amount),0,255).toString(16).padStart(2,'0')).join('');
  }
  function random(seed) {
    return () => { seed = (Math.imul(1664525,seed)+1013904223) >>> 0; return seed/4294967296; };
  }
  class Mesh {
    constructor(size = 65536) { this.data = new Float32Array(size); this.used = 0; }
    vertex(p,c) {
      if (this.used + 6 > this.data.length) {
        const next = new Float32Array(this.data.length*2); next.set(this.data); this.data = next;
      }
      const n = this.used, d = this.data;
      d[n]=p[0];d[n+1]=p[1];d[n+2]=p[2];d[n+3]=c[0];d[n+4]=c[1];d[n+5]=c[2];this.used+=6;
    }
    tri(a,b,c,color) { const k=rgb(color); this.vertex(a,k); this.vertex(b,k); this.vertex(c,k); }
    quad(a,b,c,d,color) { this.tri(a,b,c,color); this.tri(a,c,d,color); }
    flat(x,z,w,d,y,col) { this.quad([x-w/2,y,z-d/2],[x+w/2,y,z-d/2],[x+w/2,y,z+d/2],[x-w/2,y,z+d/2],col); }
    box(x,y,z,w,h,d,col) {
      const x0=x-w/2,x1=x+w/2,z0=z-d/2,z1=z+d/2,top=y+h;
      this.quad([x0,y,z0],[x1,y,z0],[x1,top,z0],[x0,top,z0],tone(col,.84));
      this.quad([x0,y,z1],[x1,y,z1],[x1,top,z1],[x0,top,z1],tone(col,.93));
      this.quad([x0,y,z0],[x0,y,z1],[x0,top,z1],[x0,top,z0],tone(col,.74));
      this.quad([x1,y,z0],[x1,y,z1],[x1,top,z1],[x1,top,z0],tone(col,1.04));
      this.flat(x,z,w,d,top,tone(col,1.12));
    }
    beam(a,b,r1,r2,col,sides=6) {
      const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2], len=Math.hypot(dx,dy,dz)||1;
      const flat=Math.hypot(dx,dz); const ex=flat?dz/flat:1,ez=flat?-dx/flat:0;
      const fx=dy*ez/len,fy=(dz*ex-dx*ez)/len,fz=-dy*ex/len;
      const points=(p,r,k)=>{const u=Math.cos(k)*r, v=Math.sin(k)*r;return [p[0]+ex*u+fx*v,p[1]+fy*v,p[2]+ez*u+fz*v];};
      for(let i=0;i<sides;i++){
        const u=i*TAU/sides,v=(i+1)*TAU/sides;
        this.quad(points(a,r1,u),points(a,r1,v),points(b,r2,v),points(b,r2,u),tone(col,.87+Math.sin(u+.8)*.17));
      }
    }
  }
  // Small municipal signs are geometry, so their lettering holds up at any pixel density.
  const letters = {
    A:'010101111101101',B:'110101110101110',C:'111100100100111',D:'110101101101110',E:'111100110100111',F:'111100110100100',G:'111100101101111',H:'101101111101101',I:'111010010010111',J:'001001001101111',K:'101101110101101',L:'100100100100111',M:'101111111101101',N:'101111111111101',O:'111101101101111',P:'110101110100100',Q:'111101101111001',R:'110101110101101',S:'111100111001111',T:'111010010010010',U:'101101101101111',V:'101101101101010',W:'101101111111101',X:'101101010101101',Y:'101101010010010',Z:'111001010100111',' ':'000000000000000'
  };
  function wallQuad(g,x,y,z,u,v,width,height,col) {
    g.quad([x,y,z],[x+u*width,y,z+v*width],[x+u*width,y+height,z+v*width],[x,y+height,z],col);
  }
  function lettering(g, str, x, y, z, u, v, scale, color) {
    let advance = -(str.length*4-1)*scale/2;
    for (const c of str) {
      const glyph=letters[c]||letters[' '];
      for (let r=0;r<5;r++) for (let k=0;k<3;k++) if(glyph[r*3+k]==='1') {
        const s=advance+k*scale;
        wallQuad(g,x+u*s,y+(4-r)*scale,z+v*s,u,v,scale*1.02,scale*1.02,color);
      }
      advance+=4*scale;
    }
  }
  function palm(g,x,z,h,seed) {
    const rnd=random(seed),lean=(rnd()-.5)*2.5, leanZ=(rnd()-.5)*2;
    const a=[x,0,z],b=[x+lean*.55,h*.52,z+leanZ*.55],c=[x+lean,h,z+leanZ];
    g.beam(a,b,.33,.24,'#765461',6);g.beam(b,c,.24,.19,'#8d6969',6);
    for(let i=1;i<8;i++) {
      const v=i/8; const px=x+lean*v,pz=z+leanZ*v;
      g.beam([px,h*v,pz],[px,h*v+.07,pz],.33-v*.12,.33-v*.12,'#9a7875',5);
    }
    const offset = rnd()*TAU, shades=['#32494d','#345053','#405a52','#496255','#2b414a'];
    for (let i=0;i<11;i++) {
      const angle=offset+i*2.4, dx=Math.cos(angle),dz=Math.sin(angle), len=3.3+rnd()*2.1;
      const arch=1.3+rnd()*.9, drop=.7+rnd()*1.4, spread=.55+rnd()*.18;
      const p=(t,side=0,low=0)=>[c[0]+dx*t*len-dz*side,c[1]+Math.sin(t*Math.PI)*arch-drop*t-low,c[2]+dz*t*len+dx*side];
      for(let j=0;j<6;j++){
        const t=j/6,t2=(j+1)/6;const width=Math.sin(Math.PI*(t+.085))*spread;
        g.tri(p(t),p(t2),p(t2,width,.22),shades[i%5]);
        g.tri(p(t),p(t2,-width,.22),p(t2),shades[(i+2)%5]);
      }
    }
  }
  function lamp(g,x,z,dx,dz){
    const foot=[x,.12,z],joint=[x,7.3,z],end=[x+dx*1.75,7.7,z+dz*1.75];
    g.beam(foot,joint,.13,.09,'#4f535e',5);g.beam(joint,end,.09,.07,'#5f5962',4);
    g.box(end[0],7.52,end[2],dx?1.45:.58,.23,dz?1.45:.58,'#4f5361');
    g.flat(end[0],end[2],dx?1.18:.43,dz?1.18:.43,7.51,'#ffe9a4');
  }
  const styles = [
    ['#c79188','#4a5068','#f2ac81'], ['#93a9ad','#43546a','#66d7cd'],
    ['#c6abab','#536078','#ef99a4'], ['#d3ab92','#665369','#ffcf98'],
    ['#ac88a9','#504860','#fa96a7'], ['#8ca19c','#3a525e','#7be0cb']
  ];
  const names=['PALMS','OCEAN','MOTEL','MARINA','HOTEL','NEON','PARADISE','ARCADE','ORBIT','CAFE'];
  function building(g,x,z,w,d,h,ix,iz,kind,seed) {
    const rnd=random(seed),[stone,glass,accent]=styles[kind%styles.length];
    const nx=ix,nz=iz;
    g.box(x,.19,z,w,h,d,stone);
    g.box(x,h+.2,z,w+.55,.35,d+.55,stone);
    if (kind%3===0) {
      g.box(x,h+.55,z,w*.86,1.25,d*.84,tone(stone,.95));
      g.box(x,h+1.8,z,w*.89,.2,d*.86,accent);
    }
    g.box(x+.9,h+.55,z+.3,w*.25,.8+rnd()*1.6,d*.25,'#817780');
    function facade(nX,nZ,side) {
      const u=-nZ,v=nX,span=nX?d:w,faceX=x+nX*((nX?w:d)/2+.035),faceZ=z+nZ*((nX?w:d)/2+.035);
      const wall=(off,y,width,height,c,layer=.006)=>wallQuad(g,faceX+u*off+nX*layer,y,faceZ+v*off+nZ*layer,u,v,width,height,c);
      const door=kind%2?2:-2;
      wall(-span/2+.42,.44,span-.84,2.6,glass);
      for(let j=-span/2+.5;j<span/2;j+=2.7)wall(j,.45,.17,2.56,tone(stone,.84),.015);
      wall(door,.45,1.5,2.55,'#343f50',.02);
      wall(door+.12,.54,1.24,1.92,'#698493',.025);
      wall(-span/2+.1,3.09,span-.2,.27,accent,.017);
      // Shallow stepped eyebrows and ribbon windows repeat up the Art Deco facades.
      for(let y=4.15;y<h-1.15;y+=3.05) {
        if(kind%3!==1) {
          wall(-span/2+.8,y,span-1.6,1.32,glass);
          for(let j=-span/2+1.2;j<span/2-1.7;j+=2.4){
            const lit=rnd(); if(lit>.72)wall(j,y+.09,1.46,1.07,lit>.88?'#e5bb98':'#ad9ca4',.016);
            wall(j-.22,y,.14,1.34,tone(stone,.86),.02);
          }
          if(kind%3===0)wall(-span/2+.2,y-.24,span-.4,.15,accent,.017);
        } else {
          for(let j=-span/2+1;j<span/2-1.4;j+=2.65){
            wall(j-.1,y-.13,1.67,1.7,tone(stone,.81));
            const val=rnd();wall(j,y,1.48,1.46,val>.78?'#edc99b':val>.6?'#9da5b0':glass,.012);
          }
        }
      }
      if (side && h<29 && (seed%3!==0)) {
        const name=names[seed%names.length], s=Math.min(.27,(span-1.6)/(4*name.length+3));
        const sy=h-2;
        wall(-span*.46,sy-.28,span*.92,5*s+.52,'#404356',.045);
        lettering(g,name,faceX+nX*.07,sy,faceZ+nZ*.07,u,v,s,accent);
      }
      if(kind%4===0){
        for(let j=0;j<3;j++)wall(-span/2+.35+j*.28,.43,.11,h-.55,accent,.028);
      }
    }
    facade(nx,0,true);facade(0,nz,kind%2===0);
    // Other windows face side streets and alleys at curved junctions.
    for(let y=1.3; y<h-.9; y+=3.1){
      for(let zOff=-d/2+.9;zOff<d/2-1.3;zOff+=2.9)
        wallQuad(g,x-nx*(w/2+.04),y,z+zOff,0,1,1.45,1.12,glass);
      for(let xOff=-w/2+1.1;xOff<w/2-1.5;xOff+=2.9)
        wallQuad(g,x+xOff,y,z-nz*(d/2+.04),1,0,1.45,1.12,glass);
    }
    if(kind%3===2){const cy=3.38;g.box(x,cy,z+nz*d*.5,w+.15,.25,1.45,accent);}
  }
  const landColors = {mainland:'#82936d', westwood:'#8b9b73', docklands:'#a19887', 'central-park-island':'#849b67', airport:'#a8a18d', 'blackrock-prison':'#89907b'};
  const SEA = '#247d88';
  const buildings = [];
  let scenery;

  // Clip ears so coastlines with coves also render correctly when viewed from a bridge.
  function fillPolygon(g, points, y, color) {
    const cross=(a,b,c)=>(b.x-a.x)*(c.z-a.z)-(b.z-a.z)*(c.x-a.x);
    const p=points.filter((a,i)=> {
      const b=points[(i+1)%points.length];
      return Math.abs(a.x-b.x)+Math.abs(a.z-b.z)>.0001;
    });
    let area=0;
    for(let i=0;i<p.length;i++){const a=p[i], b=p[(i+1)%p.length];area+=a.x*b.z-a.z*b.x;}
    const indices=p.map((_,i)=>i);
    if(area<0) indices.reverse();
    const tri=(a,b,c)=>g.tri([a.x,y,a.z],[b.x,y,b.z],[c.x,y,c.z],color);
    while(indices.length>2) {
      let cut=false;
      for(let k=0;k<indices.length;k++){
        const ia=indices[(k+indices.length-1)%indices.length],ib=indices[k],ic=indices[(k+1)%indices.length];
        const a=p[ia],b=p[ib],c=p[ic],turn=cross(a,b,c);
        if(Math.abs(turn)<.00001){indices.splice(k,1);cut=true;break;}
        if(turn<0)continue;
        if(indices.some(i=>i!==ia&&i!==ib&&i!==ic&&cross(a,b,p[i])>=-.00001&&cross(b,c,p[i])>=-.00001&&cross(c,a,p[i])>=-.00001))continue;
        tri(a,b,c);indices.splice(k,1);cut=true;break;
      }
      if(!cut)break;
    }
  }
  function strip(g,a,b,width,y,color,offset=0) {
    const dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz);
    if(len<.001)return;
    const nx=dz/len,nz=-dx/len,lo=offset-width/2,hi=offset+width/2;
    g.quad([a.x+nx*lo,y,a.z+nz*lo],[b.x+nx*lo,y,b.z+nz*lo],
      [b.x+nx*hi,y,b.z+nz*hi],[a.x+nx*hi,y,a.z+nz*hi],color);
  }
  function disc(g,x,z,r,y,color,sides=12){
    const center=[x,y,z];
    let last=[x+r,y,z];
    for(let i=1;i<=sides;i++){
      const a=i*TAU/sides, next=[x+r*Math.cos(a),y,z+r*Math.sin(a)];
      g.tri(center,last,next,color);last=next;
    }
  }
  function drawRoad(g,r){
    const {a,b,halfWidth:w,bridge}=r,dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz);
    const nx=dz/len,nz=-dx/len;
    const at=(s,offset=0)=>({x:a.x+dx*s/len+nx*offset,z:a.z+dz*s/len+nz*offset});
    // Round ends join roads and polylines cleanly at all angles.
    strip(g,a,b,2*w+(bridge?.95:3.15),-.008,bridge?'#9a9692':'#a59a8c');
    const shoulder=w+(bridge?.47:1.57);
    disc(g,a.x,a.z,shoulder,-.008,'#a59a8c');disc(g,b.x,b.z,shoulder,-.008,'#a59a8c');
    const basin=bridge?'#535461':'#464854';
    strip(g,a,b,2*w,.001,basin);disc(g,a.x,a.z,w,.001,basin);disc(g,b.x,b.z,w,.001,basin);
    if(len>5)for(const s of [-1,1]){
      strip(g,at(1.3),at(len-1.3),.11,.018,'#c4b9a9',s*(w-.40));
      if(w>=5.8)strip(g,at(1.5),at(len-1.5),.10,.020,'#e4b46f',s*.13);
    }
    for(let t=2;t+2.6<len-1;t+=7.6) {
      if(w<5.8)strip(g,at(t),at(t+2.6),.13,.019,'#dbc294');
      else if(w>6.7)for(const side of [-1,1])strip(g,at(t),at(t+2.8),.13,.022,'#d5ccc0',side*w*.51);
    }
    if(bridge){
      for(const side of [-1,1]){
        const off=(w+.38)*side,aa=at(0,off),bb=at(len,off);
        for(const h of [.48,.95])g.beam([aa.x,h,aa.z],[bb.x,h,bb.z],.075,.075,'#d9bda4',4);
        for(let s=0;s<len;s+=8){const n=at(s,off);g.box(n.x,-.7,n.z,.30,1.72,.30,'#6b7780');}
      }
    }
  }
  function roof(g,b,color){
    const {x,z,hw,hd,h}=b,top=h+2.15;
    const l=[x-hw,h,z-hd],r=[x+hw,h,z-hd],farL=[x-hw,h,z+hd],farR=[x+hw,h,z+hd];
    const e=[x-hw*.60,top,z],f=[x+hw*.60,top,z];
    g.quad(l,r,f,e,color);g.quad(farL,e,f,farR,tone(color,1.13));
    g.tri(l,e,farL,tone(color,.85));g.tri(r,farR,f,tone(color,1.07));
  }
  function house(g,b){
    const {x,z,hw,hd,h,kind}=b;
    const body=['#e4c8a5','#c1c6b3','#deb297','#acc4c4','#c7b6ad'][kind%5];
    g.box(x,.045,z,hw*2,h-.045,hd*2,body);
    roof(g,b,['#b2705c','#9d6256','#657982'][kind%3]);
    const n=b.iz;
    for(const dx of [-.6,.52]){
      g.box(x+hw*dx,h*.37,z+n*(hd+.04),hw*.58,1.06,.09,'#657e85');
      g.box(x+hw*dx,h*.35,z+n*(hd+.14),hw*.64,.12,.15,'#dfc7a8');
    }
    g.box(x,h*.07,z+n*(hd+.03),1.05,2.12,.12,'#715950');
    for(const s of [-1,1])g.box(x+b.ix*(hw+.04),h*.37,z+s*hd*.5,.1,.95,1.36,'#74878c');
  }
  function tower(g,b){
    const {x,z,hw,hd,h,kind}=b,w=hw*2,d=hd*2;
    const glass=['#526d81','#637d89','#697483','#5f797a'][kind%4], rim='#c0b1a3';
    g.box(x,0,z,w,h,d,glass);g.box(x,h,z,w+.22,.54,d+.22,rim);
    for(let y=2.45;y<h-1;y+=3.65){
      const c=(Math.round(y)%2)?'#9dabb0':'#b1a5a1';
      g.flat(x,z,w+.18,d+.18,y,c);
      wallQuad(g,x-hw,y,z-hd-.035,1,0,w,.19,c);wallQuad(g,x-hw,y,z+hd+.035,1,0,w,.19,c);
      wallQuad(g,x-hw-.035,y,z-hd,0,1,d,.20,c);wallQuad(g,x+hw+.035,y,z-hd,0,1,d,.20,c);
      if(y<14||kind%3!==0)for(let j=-hw+.8;j<hw-1;j+=2.35) {
        if(Math.abs(Math.floor(y+j+x))%4===0)wallQuad(g,x+j,y+.55,z+b.iz*(hd+.055),1,0,1.22,1.17,'#d7b995');
      }
    }
    for(let j=-hw+.5;j<hw;j+=3.1)for(const sign of [-1,1])wallQuad(g,x+j,.25,z+sign*(hd+.06),1,0,.13,h-.25,rim);
    if(h>27){g.box(x,h+.5,z,w*.56,2.1,d*.62,'#a4a6a4');g.beam([x,h+2.6,z],[x,h+6,z],.13,.05,'#c7aba3',4);}
  }
  function shed(g,b){
    const {x,z,hw,hd,h,kind}=b;
    const c=['#9b9990','#b08f76','#7c9999'][kind%3];
    g.box(x,0,z,hw*2,h,hd*2,c);g.flat(x,z,hw*2+.4,hd*2+.48,h+.04,'#b2ada0');
    for(let n=-hw+1.5;n<hw-1;n+=3.8)g.box(x+n,.17,z+b.iz*(hd+.04),2.85,Math.min(h-1,3.8),.12,'#5a666a');
    for(let n=-hd+.6;n<hd;n+=1.1)wallQuad(g,x+b.ix*(hw+.03),.35,z+n,0,1,.08,h-.6,tone(c,.84));
    if(b.zone.includes('industrial')&&kind%3===1){
      const base=[x-hw*.48,h,z],high=[base[0],h+7,z];
      g.beam(base,high,.8,.55,'#92756f',7);
      for(let y=2.4;y<6;y+=2.5)g.beam([base[0],h+y,z],[base[0],h+y+.66,z],.73-(y*.031),.73-(y*.034),'#d7b59d',7);
    }
  }
  function crane(g,x,z){
    const metal='#dd9b49',brace='#b88147';
    for(const side of [-1,1])g.beam([x+side*2,0,z],[x+side*1.1,13.3,z],.35,.32,metal,4);
    for(let h=1.2;h<12;h+=2.4)g.beam([x-1.5,h,z],[x+1.5,h+2,z],.12,.12,brace,4);
    g.beam([x-3,13.3,z],[x+11,16,z],.38,.24,metal,4);
    g.beam([x,18.2,z],[x+10.5,15.9,z],.08,.08,'#6e6260',4);
    g.beam([x,13,z],[x,18.2,z],.17,.15,metal,4);
    g.beam([x+10.3,15.8,z],[x+10.3,8,z],.05,.05,'#5b5956',4);
    g.box(x-2,12.7,z,2,1.8,2.1,'#be975f');g.box(x-2,13.6,z-1.08,1.5,.65,.12,'#627a87');
  }
  function plane(g,x,z){
    g.beam([x,.9,z-5.3],[x,.95,z+4.7],.69,.39,'#e2dcd0',8);
    for(const s of [-1,1]){
      g.tri([x,.99,z+1.4],[x+s*6.2,.75,z-1.8],[x,.84,z-1.2],'#c6c7c2');
      g.tri([x,.92,z-3.6],[x+s*2.4,1.1,z-5.2],[x,1,z-4.7],'#dcac83');
    }
    g.tri([x,.94,z-4.8],[x,2.8,z-5.3],[x,1.03,z-2.3],'#589297');
  }
  function fortress(g,b){
    const {x,z,hw,hd,h}=b;g.box(x,0,z,hw*2,h,hd*2,'#84888a');
    for(const sx of [-1,1])for(const sz of [-1,1]){
      const xx=x+sx*(hw-.75),zz=z+sz*(hd-.75);
      g.box(xx,h,zz,1.8,2.6,1.8,'#979691');g.box(xx,h+1.1,zz,1.92,.55,1.92,'#465b65');g.box(xx,h+2.6,zz,2.3,.25,2.3,'#787b7d');
    }
    for(let xx=-hw+2;xx<hw-1;xx+=2.1)for(let y=1.45;y<h-1;y+=2.45)wallQuad(g,x+xx,y,z+b.iz*(hd+.04),1,0,.65,.91,'#4e5c61');
  }
  function tree(g,x,z,size,seed) {
    g.beam([x,0,z],[x,size*.57,z],size*.045,size*.031,'#806c5c',5);
    const rnd=random(seed),r=size*.34,top=size*.96,low=size*.48;
    const point=(i,y,k)=>[x+Math.cos(i*TAU/7)*k,y,z+Math.sin(i*TAU/7)*k];
    for(let i=0;i<7;i++){
      const color=['#698270','#6f8c71','#597a65','#789671'][Math.floor(rnd()*4)];
      g.tri(point(i,low,r*.64),point(i+1,low,r*.64),point(i,size*.67,r),color);
      g.quad(point(i,low,r*.64),point(i,size*.67,r),point(i+1,size*.67,r),point(i+1,low,r*.64),color);
      g.tri(point(i,size*.67,r),point(i+1,size*.67,r),[x,top,z],tone(color,1.06));
    }
  }
  function station(g,p){
    const {x,z}=p, tint=p.color||'#81c1bd';
    for(const s of [-1,1])g.box(x+s*1.6,.05,z,.15,3.15,.15,'#58686c');
    g.box(x,3.13,z,3.8,.27,1.45,tint);g.box(x,.7,z,2.8,.23,.65,'#a88c72');
    g.box(x+2.15,.04,z,.17,3.65,.17,'#77807d');g.box(x+2.15,3.55,z,1.7,1.42,.2,'#38586b');
    lettering(g,'M',x+2.15,3.76,z-.114,1,0,.18,'#e9e1be');
  }
  function markerSign(g,p) {
    g.box(p.x,0,p.z,.17,4.5,.17,'#626e74');
    const w=clamp(p.text.length*1.16+1.2,4.5,14);
    g.box(p.x,3,p.z,w,1.63,.23,'#385a64');
    for(const side of [-1,1])lettering(g,p.text,p.x,3.26,p.z+side*.13,-side,0,.215,'#f5d9ad');
  }
  function layout(){
    if(scenery)return scenery;
    const world=window.MetroWorld,rnd=random(2794);
    const props=[], features=[],lots=[];
    const districtName=(p)=>world.district(p).name.toLowerCase();
    function space(x,z,hw,hd){
      for(const sx of [-1,0,1])for(const sz of [-1,0,1]){
        const px=x+sx*hw,pz=z+sz*hd;
        if(!world.isLand(px,pz)||world.onRoad(px,pz,1.1))return false;
      }
      return true;
    }
    for(let gx=-505;gx<=505;gx+=14.8)for(let gz=-369;gz<=369;gz+=14.8){
      const x=gx+(rnd()-.5)*3.9,z=gz+(rnd()-.5)*3.9,seed=Math.floor(rnd()*997937);
      if(!world.isLand(x,z))continue;
      const road=world.nearestRoad(x,z),point={x,z},zone=districtName(point);
      if(!road.segment||road.distance<road.segment.halfWidth+2)continue;
      const hw=3.45+rnd()*2.6,hd=3.45+rnd()*2.4,kind=Math.floor(rnd()*12),ratio=rnd();
      const gardening=zone.includes('park')||zone.includes('hills');
      if(zone.includes('park') || (zone.includes('airport') && ratio<.67) ||
        (zone.includes('prison') && ratio<.2) || road.distance>44 || !space(x,z,hw,hd) ||
        (gardening ? ratio<.35 : ratio<.08)){
        if(road.distance>road.segment.halfWidth+2.8 && rnd()<.65 && !zone.includes('airport') && !zone.includes('prison')){
          props.push({type:gardening||ratio<.25?'tree':'palm',x,z,h:5+rnd()*5,seed});
        }
        continue;
      }
      let type='deco',h=7+rnd()*11;
      if(zone.includes('downtown')){type='tower';h=19+rnd()*39;}
      else if(zone.includes('dock')||zone.includes('industrial')||zone.includes('airport')){
        type=zone.includes('dock')&&kind%3===0?'cargo':'shed';h=3.8+rnd()*3.5;
        if(zone.includes('dock')&&kind%4===0)props.push({type:'crane',x,z,h,seed});
      }else if(zone.includes('prison')){type='prison';h=5+rnd()*4;}
      else if(zone.includes('westwood')||zone.includes('hills')||zone.includes('heights')){
        type='house';h=3.2+rnd()*2.8;
      } else if(zone.includes('beach')||zone.includes('drive')){h=8+rnd()*15;}
      else h=5+rnd()*6;
      const lot={type,x,z,hw,hd,h,zone,kind,seed,ix:road.x>x?1:-1,iz:road.z>z?1:-1};
      lots.push(lot);buildings.push({x,z,hw,hd});
    }
    // Street furniture follows the road tangent and stays outside the travel lanes.
    const occupied=[];
    for(let i=0;i<world.roads.length;i++){
      const r=world.roads[i],dx=r.b.x-r.a.x,dz=r.b.z-r.a.z,len=Math.hypot(dx,dz);
      if(r.bridge||len<8)continue;
      const nx=dz/len,nz=-dx/len,count=Math.max(1,Math.floor(len/26)),sgn=i%2?1:-1;
      for(let j=0;j<count;j++){
        const f=(j+.5)/count,offset=sgn*(r.halfWidth+1.2),x=r.a.x+dx*f+nx*offset,z=r.a.z+dz*f+nz*offset;
        if(!world.isLand(x,z)||world.onRoad(x,z,.4)||occupied.some(p=>(p.x-x)**2+(p.z-z)**2<90))continue;
        occupied.push({x,z});const seed=i*4639+j*103;
        props.push({type:seed%4===0?'lamp':'palm',x,z,h:8+rnd()*3,seed,nx:-sgn*nx,nz:-sgn*nz});
      }
    }
    for(const p of world.stations){
      const road=world.nearestRoad(p.x,p.z);
      if(!road.segment)continue;
      const r=road.segment,dx=r.b.x-r.a.x,dz=r.b.z-r.a.z,len=Math.hypot(dx,dz);
      for(const side of [-1,1]){
        const d=side*(r.halfWidth+2.7),x=road.x+dz*d/len,z=road.z-dx*d/len;
        if(world.isLand(x,z)&&!world.onRoad(x,z,.75)){
          props.push({type:'station',x,z});break;
        }
      }
    }
    for(const l of world.landmarks){
      if(l.kind==='runway'){
        const a={x:l.x-23,z:l.z-9},b={x:l.x+23,z:l.z+9};
        if(world.isLand(a.x,a.z)&&world.isLand(b.x,b.z)) features.push({type:'runway',a,b});
      }
      if(l.kind==='airport'||l.kind==='runway'){
        const spot=lots.find(b=>b.zone.includes('airport')&&Math.hypot(b.x-l.x,b.z-l.z)<42);
        if(spot)props.push({type:'plane',x:spot.x,z:spot.z+spot.hd+3.2});
      }
    }
    // Label actual neighborhoods at a roadside verge near their centers.
    for(const p of world.districts){
      const near=world.nearestRoad(p.x,p.z).segment;if(!near)continue;
      const dx=near.b.x-near.a.x,dz=near.b.z-near.a.z,len=Math.hypot(dx,dz);
      const mid={x:(near.a.x+near.b.x)/2,z:(near.a.z+near.b.z)/2};
      for(const s of [-1,1]){
        const offset=s*(near.halfWidth+2.2),x=mid.x+dz*offset/len,z=mid.z-dx*offset/len;
        if(world.isLand(x,z)&&!world.onRoad(x,z,.5)){
          const text=p.name.replace(/^(Metro )?International Airport$/i,'AIRPORT').replace(/ District$| Island$/i,'').toUpperCase();
          props.push({type:'sign',x,z,text});break;
        }
      }
    }
    scenery={world,props,features,lots};return scenery;
  }
  function drawBuilding(g,b){
    if(b.type==='tower')tower(g,b);
    else if(b.type==='house')house(g,b);
    else if(b.type==='shed')shed(g,b);
    else if(b.type==='prison')fortress(g,b);
    else if(b.type==='cargo'){
      for(let i=0;i<3;i++)g.box(b.x-b.hw*.63+i*b.hw*.63,0,b.z,b.hw*.57,2.1+(i%2)*1.95,b.hd*1.75,['#82756a','#ad725d','#6f8f91'][i]);
    }else {
      g.flat(b.x,b.z,2*b.hw+1.9,2*b.hd+1.9,-.016,'#af9f95');
      building(g,b.x,b.z,b.hw*2,b.hd*2,b.h,b.ix,b.iz,b.kind,b.seed);
    }
  }
  function drawProp(g,p){
    if(p.type==='palm')palm(g,p.x,p.z,p.h,p.seed);
    else if(p.type==='tree')tree(g,p.x,p.z,p.h,p.seed);
    else if(p.type==='lamp')lamp(g,p.x,p.z,p.nx,p.nz);
    else if(p.type==='crane')crane(g,p.x,p.z);
    else if(p.type==='plane')plane(g,p.x,p.z);
    else if(p.type==='station')station(g,p);
    else if(p.type==='sign')markerSign(g,p);
  }
  function buildWorld() {
    const {world,props,features,lots}=layout();
    const g=new Mesh(1024*1024),chunks=[],buckets=new Map();
    g.flat(0,0,2800,2400,-1,SEA);
    for(const island of world.land){
      fillPolygon(g,island.points,-.037,landColors[island.id]||'#869574');
      for(let i=0;i<island.points.length;i++){
        const a=island.points[i],b=island.points[(i+1)%island.points.length],coast=a.x>320&&b.x>320;
        strip(g,a,b,coast?6:1.2,-.032,coast?'#dbbc8e':'#b5ab8b');
        strip(g,a,b,coast?7:1.9,-.039,'#62a09b');
      }
    }
    for(const lake of world.water)fillPolygon(g,lake.points,-.021,'#449695');
    for(const f of features){
      strip(g,f.a,f.b,6.8,-.019,'#797a7d');
      for(let i=0;i<9;i++){
        const point=(t)=>({x:mix(f.a.x,f.b.x,t),z:mix(f.a.z,f.b.z,t)});
        strip(g,point(i/9+.011),point(i/9+.06),.21,-.015,'#d4cfc2');
      }
    }
    const base=g.used/6;
    for(const r of world.roads){
      const x=(r.a.x+r.b.x)/2,z=(r.a.z+r.b.z)/2,ix=Math.floor(x/64),iz=Math.floor(z/64),id=ix+','+iz;
      if(!buckets.has(id))buckets.set(id,{x:(ix+.5)*64,z:(iz+.5)*64,items:[],radius:58});
      const cell=buckets.get(id);cell.items.push(r);
      cell.radius=Math.max(cell.radius,Math.hypot(x-cell.x,z-cell.z)+r.length/2+r.halfWidth+1);
    }
    for(const p of [...lots,...props]){
      const ix=Math.floor(p.x/64),iz=Math.floor(p.z/64),id=ix+','+iz;
      if(!buckets.has(id))buckets.set(id,{x:(ix+.5)*64,z:(iz+.5)*64,items:[],radius:58});
      buckets.get(id).items.push(p);
    }
    for(const cell of buckets.values()){
      const start=g.used/6;
      for(const item of cell.items){
        if(item.a&&item.b)drawRoad(g,item);
        else if(item.hw)drawBuilding(g,item);
        else drawProp(g,item);
      }
      chunks.push({x:cell.x,z:cell.z,radius:cell.radius,start,count:g.used/6-start});
    }
    return {g,chunks,base};
  }

  function vehicle(g, x, z, a, color, police = false, time = 0, boost = false, braking = false, actor = {}) {
  const paint = /^#[0-9a-f]{6}$/i.test(color) ? color : '#f15a30';
  const cache = vehicle.meshes || (vehicle.meshes = new Map());
  const key = paint + (police ? ':patrol' : '');
  let mesh = cache.get(key);

  if (!mesh) {
    const points = [], faces = [], lookup = new Map();
    const point = (p) => {
      const key = p.join(',');
      if (!lookup.has(key)) {
        lookup.set(key, points.length);
        points.push(p);
      }
      return lookup.get(key);
    };
    const face = (color, ...vertices) => faces.push([color, ...vertices.map(point)]);
    const mix = (a, b, amount) => {
      const parts = [1, 3, 5].map(i => Math.round(
        parseInt(a.slice(i, i + 2), 16) * (1 - amount) + parseInt(b.slice(i, i + 2), 16) * amount
      ).toString(16).padStart(2, '0'));
      return '#' + parts.join('');
    };
    const main = police ? '#2c3747' : paint;
    const sun = mix(main, '#ffd091', .29), highlight = mix(main, '#fff0bc', .52);
    const flank = mix(main, '#291d32', .32), shade = mix(main, '#24182c', .54);
    const ink = '#1b202a', black = '#11151e', chrome = '#a0a5a2';

    const block = (x0,y0,z0,x1,y1,z1,top,side,back) => {
      const A=[x0,y0,z0], B=[x1,y0,z0], C=[x1,y0,z1], D=[x0,y0,z1];
      const E=[x0,y1,z0], F=[x1,y1,z0], G=[x1,y1,z1], H=[x0,y1,z1];
      face(back, A,E,F,B);
      face(side, B,F,G,C);
      face(side, D,H,E,A);
      face(side, C,G,H,D);
      face(top, E,H,G,F);
    };
    const rearPanel = (x0,x1,y0,y1,z,color) =>
      face(color, [x0,y0,z], [x0,y1,z], [x1,y1,z], [x1,y0,z]);

    const shadowOutline=[[-1.49,-3.11],[1.36,-3.11],[1.79,-2.62],[1.79,2.52],
      [1.36,3.09],[-1.38,3.09],[-1.79,2.47],[-1.79,-2.69]];
    for (let i=1;i<shadowOutline.length-1;i++) {
      const shadowPoint=([u,t])=>[u,.075,t];
      face('#25232d',shadowPoint(shadowOutline[0]),shadowPoint(shadowOutline[i+1]),shadowPoint(shadowOutline[i]));
    }

    // The belly, flared shoulders and long wedge hood share a continuous silhouette.
    const station = ([z, base, belt, shoulder, deck, width, roofWidth]) => [
      [-width+.14,base,z], [width-.14,base,z], [width,belt,z],
      [width-.035,shoulder,z], [roofWidth,deck,z], [-roofWidth,deck,z],
      [-width+.035,shoulder,z], [-width,belt,z]
    ];
    const rings = [
      [-3.0,.33,.47,.99,1.08,1.48,1.34],
      [-2.69,.30,.49,1.04,1.19,1.69,1.46],
      [-1.49,.32,.52,1.04,1.24,1.65,1.43],
      [ .80,.28,.47,.99,1.13,1.61,1.39],
      [2.20,.28,.43,.86,.91,1.62,1.43],
      [3.06,.32,.40,.62,.67,1.43,1.24]
    ].map(station);
    const bands = [black,shade,flank,main,sun,highlight,main,shade];
    for (let j=0;j<rings.length-1;j++) {
      for (let i=0;i<8;i++) {
        const n=(i+1)%8;
        face(bands[i], rings[j][i],rings[j][n],rings[j+1][n],rings[j+1][i]);
      }
    }
    const rear = rings[0], nose = rings[rings.length-1];
    for (let i=1;i<7;i++) {
      face(shade,rear[0],rear[i+1],rear[i]);
      face(main,nose[0],nose[i],nose[i+1]);
    }

    // Dark rear grille and narrow inset light bars.
    rearPanel(-1.44,1.44,.51,1.00,-3.012, black);
    rearPanel(-1.40,1.40,.963,.987,-3.017, flank);
    for (const s of [-1,1]) {
      const l=s<0?-1.38:.37, r=s<0?-.37:1.38;
      rearPanel(l,r,.648,.910,-3.021,'#651f32');
      for(let j=0;j<3;j++) rearPanel(l+.025,r-.025,.675+j*.081,.718+j*.081,-3.026,'lamp');
      rearPanel(l,r,.525,.555,-3.024,'#44434b');
      block(s*.86-.18,.27,-3.09,s*.86+.18,.44,-2.99,chrome,'#595d63',chrome);
      rearPanel(s*.86-.142,s*.86+.142,.294,.406,-3.095,black);
    }
    rearPanel(-.29,.29,.59,.825,-3.027,'#626266');
    rearPanel(-.25,.25,.62,.797,-3.031,'#efd4a3');
    rearPanel(-.16,.16,.676,.722,-3.033,ink);
    rearPanel(-1.35,1.35,.396,.446,-3.018,ink);
    for (const side of [-1,1]) {
      block(side*1.06-.048,1.105,-2.77,side*1.06+.048,1.34,-2.50, shade,shade,ink);
    }
    block(-1.77,1.33,-2.90,1.77,1.405,-2.45,sun,flank,shade);

    // Cabin with individual glazing panels and a painted roof rim.
    const c0=[-1.37,1.205,-1.89], c1=[1.37,1.205,-1.89];
    const c2=[1.36,1.117,1.08], c3=[-1.36,1.117,1.08];
    const r0=[-1.04,1.75,-.89], r1=[1.04,1.75,-.89];
    const r2=[1.00,1.71,.06], r3=[-1.00,1.71,.06];
    face(ink,c0,r0,r1,c1);
    face('#233443',c1,r1,r2,c2);
    face('#425260',c3,r3,r0,c0);
    face('#253a48',c2,r2,r3,c3);
    face('#446073',[-1.185,1.157,.985],[-.919,1.669,.105],[.92,1.669,.105],[1.185,1.157,.985]);
    face('#536574',[-1.185,1.160,.981],[-.918,1.672,.103],[-.67,1.672,.103],[.12,1.160,.981]);
    for (let i=0;i<7;i++) {
      const step=.075+i*.126;
      const z0=-1.89+step, z1=z0+.039;
      const y0=1.21+step*.545, y1=y0+.022;
      const w=1.35-step*.33;
      face(i%2 ? '#3c414b' : '#48464a',[-w,y0,z0],[-w+.01,y1,z1],[w-.01,y1,z1],[w,y0,z0]);
    }
    face(police?'#dfd7bf':sun,r0,r3,r2,r1);
    for (const s of [-1,1]) {
      face(s<0?highlight:flank, [1.37*s,1.207,-1.89],[1.045*s,1.751,-.89],
        [.977*s,1.753,-.89],[1.267*s,1.207,-1.89]);
      face(s<0?sun:main, [1.359*s,1.119,1.08],[1.001*s,1.714,.06],[.94*s,1.715,.06],
        [1.29*s,1.119,1.08]);
      face('#aba191',[1.351*s,1.149,.82],[1.31*s,1.232,.62],[1.348*s,1.149,-1.31]);
      if (police) {
        face('#ddd8c8',[1.642*s,.565,-1.23],[1.612*s,.99,-1.23],[1.588*s,.957,.64],[1.614*s,.52,.64]);
      }
      for(let i=0;i<4;i++) {
        const y=.62+i*.074;
        face(i===3?shade:ink, [1.661*s,y,-1.25],[1.66*s,y+.036,-1.25],
          [1.629*s,y+.014,.65],[1.629*s,y,.65]);
      }
      block(s*1.53-.12,1.08,.54,s*1.53+.12,1.205,.79,sun,flank,ink);
      // Pop-up light covers and slim bumper running lights.
      const l = s<0 ? -1.33 : .77, r = s<0 ? -.77 : 1.33;
      face(shade,[l,.784,2.67],[l,.852,2.48],[r,.852,2.48],[r,.784,2.67]);
      face('#fff0bd',[s*1.29,.533,3.065],[s*1.29,.58,3.065],[s*.75,.58,3.065],[s*.75,.533,3.065]);
    }

    // Tire sidewalls, metal lips and dark multi-facet hubs read from oblique angles.
    for (const s of [-1,1]) for (const wheelZ of [-1.86,1.92]) {
      const wheelR=wheelZ<0?.53:.495, outer=wheelZ<0?1.713:1.671;
      const centerY=wheelR+.025, slices=10;
      const wp=(w,r,i) => [s*w,centerY+Math.sin(i*Math.PI*2/slices)*r,wheelZ+Math.cos(i*Math.PI*2/slices)*r];
      const hub=[s*(outer+.012),centerY,wheelZ];
      for (let i=0;i<slices;i++) {
        const j=i+1;
        face(i<5?'#262a32':'#1a1c26',wp(outer-.29,wheelR,i),wp(outer,wheelR,i),wp(outer,wheelR,j),wp(outer-.29,wheelR,j));
        face('#20242c',wp(outer,wheelR,i),wp(outer,.33,i),wp(outer,.33,j),wp(outer,wheelR,j));
        face(i<5?'#c0b6a5':'#74797e',wp(outer,.33,i),wp(outer+.009,.244,i),wp(outer+.009,.244,j),wp(outer,.33,j));
        face(i%2?'#3f4853':'#96938c',hub,wp(outer+.009,.244,i),wp(outer+.009,.244,j));
      }
    }

    if (police) {
      block(-.84,1.738,-.55,.84,1.83,-.21,'#333947',ink,black);
      block(-.79,1.831,-.527,-.10,1.977,-.23,'redLight','redLight','redLight');
      block(.10,1.831,-.527,.79,1.977,-.23,'blueLight','blueLight','blueLight');
    }
    mesh={points,faces};
    cache.set(key,mesh);
  }

  const co=Math.cos(a), si=Math.sin(a);
  const world=([u,y,t])=>[x+u*co+t*si,y,z-u*si+t*co];
  const points=mesh.points.map(world);
  const flash=Math.floor(time*7)%2===0, stalled=actor.stun>0;
  for (const face of mesh.faces) {
    let c=face[0];
    if (c==='lamp') c=stalled?'#ffbf52':braking?'#fff1aa':'#ff503b';
    else if (c==='redLight') c=!stalled&&flash?'#ff4257':'#8c263f';
    else if (c==='blueLight') c=!stalled&&!flash?'#74d9ff':'#28496f';
    if(actor.hitFlash>0) c=hitPaint(c,actor.hitFlash);
    if (face.length===4) g.tri(points[face[1]],points[face[2]],points[face[3]],c);
    else g.quad(points[face[1]],points[face[2]],points[face[3]],points[face[4]],c);
  }
  if (stalled) {
    const step=(time*2.7)%1, phase=Math.sin(time*7+x), spark='#ffce74';
    for (const side of [-1,1]) {
      const bend=world([side*.66,1.45+step*.24,1.54+phase*.12]);
      g.beam(world([side*.88,.98,1.74]),bend,.054,.038,spark,4);
      g.beam(bend,world([side*.49,1.56+step*.26,1.39]),.038,.013,'#fff5bd',4);
    }
  }
  if (boost) {
    const flicker=.58+.18*Math.sin(time*43);
    for(const u of [-.86,.86]) {
      const tip=world([u,.34,-3.13-flicker]);
      const left=world([u-.14,.34,-3.1]), top=world([u,.47,-3.1]), right=world([u+.14,.34,-3.1]);
      g.tri(left,top,tip,'#68cfff');
      g.tri(top,right,tip,'#ffb071');
      g.tri(left,right,world([u,.35,-3.13-flicker*.60]),'#fff2b8');
    }
  }
}
  const hitTints=new Map();
  function hitPaint(col,remaining){
    const strength=remaining>.15?.65:.32;
    const key=col+strength;
    if(!hitTints.has(key)){
      const base=rgb(col),target=[.73,1,.91];
      hitTints.set(key,'#'+base.map((v,i)=>Math.round(mix(v,target[i],strength)*255).toString(16).padStart(2,'0')).join(''));
    }
    return hitTints.get(key);
  }
  function pedestrian(g,p,index,time,hero=false) {
    const outfits=['#478b9a','#b86a7d','#e3Ad78','#738f80','#7889ab'];
    const x=p.x,z=p.z,a=p.a||0,si=Math.sin(a),co=Math.cos(a);
    const fall=clamp((p.stun||0)/.34,0,1)*clamp((.31-(p.hitFlash||0))/.13,.17,1);
    const tilt=fall*1.44,st=Math.sin(tilt),ct=Math.cos(tilt);
    const stride=p.stun>0||p.moving===false?0:Math.sin(time*(hero?7:4)+index)*.19;
    const point=(u,y,t=0)=>{
      const forward=t*ct+(y-.82)*st;
      return [x+u*co+forward*si,Math.max(.1,y*ct-t*st+fall*.18),z-u*si+forward*co];
    };
    g.flat(x,z,.82,.65,.078,'#39363f');
    const outfit=hero?'#cd784c':p.color||outfits[index%outfits.length];
    const jacket=p.hitFlash>0?hitPaint(outfit,p.hitFlash):outfit;
    for(const side of [-1,1]){
      g.beam(point(side*.14,.9),point(side*.14,.18,side*stride),.135,.105,'#34404c',5);
      const foot=point(side*.14,.08,side*stride+.05);g.box(foot[0],foot[1]-.04,foot[2],.24,.18,.38,'#282b35');
      g.beam(point(side*.34,1.49),point(side*.4,1.13,-side*stride*.38),.135,.095,jacket,5);
      g.beam(point(side*.4,1.15,-side*stride*.38),point(side*.38,.89,-side*stride*.65),.085,.07,'#be9078',5);
    }
    g.beam(point(0,.87),point(0,1.52),.27,.34,jacket,6);
    g.beam(point(0,1.49),point(0,1.64),.12,.13,'#b88873');
    g.beam(point(0,1.6),point(0,1.93),.19,.205,'#ca9a7f',7);
    g.beam(point(0,1.89),point(0,2.01),.216,.174,'#3b343b',7);
  }
  function sightPoint(state) {
    if(!state.canFire)return null;
    const p=state.driving?state.car:state.player;
    const a=state.aimAngle??(p.a+(state.driving?(state.look||0):0));
    const distance=state.aimRange||16,dx=Math.sin(a),dz=Math.cos(a);
    const target=state.aimPoint||{x:p.x+dx*distance,z:p.z+dz*distance};
    return {x:target.x-dx*.09,y:target.y??1.2,z:target.z-dz*.09};
  }
  function drawPulseEffects(mesh,state,viewHeading){
    for(const shot of state.shots||[]){
      const dx=Math.sin(shot.a),dz=Math.cos(shot.a),y=shot.y??1.2;
      const head=[shot.x,y,shot.z],tail=[shot.previousX??(shot.x-dx*1.55),y,shot.previousZ??(shot.z-dz*1.55)];
      mesh.beam(tail,head,.045,.105,'#39c6c6',5);
      mesh.beam([shot.x-dx*.62,y,shot.z-dz*.62],[shot.x+dx*.16,y,shot.z+dz*.16],.106,.035,'#e0fff0',5);
    }
    for(const impact of state.impacts||[]){
      const t=1-clamp(impact.life/.24,0,1), spread=.32+t*1.06, length=(1-t)*.47+.1;
      const col=impact.kind==='wall'||impact.kind==='vehicle'?'#ffc07c':'#9affeb';
      for(let i=0;i<7;i++){
        const a=i*2.4,dx=Math.sin(a),dz=Math.cos(a),dy=Math.sin(i*3.7+.8);
        const v=r=>[impact.x+dx*r,(impact.y??1.2)+dy*r*.83,impact.z+dz*r];
        mesh.beam(v(spread),v(spread+length),.065*(1-t)+.025,.011,i%2?col:'#fff4c7',4);
      }
    }
    const aim=sightPoint(state);
    if(!aim)return;
    const u=Math.cos(viewHeading),v=-Math.sin(viewHeading),p=(off,h)=>[aim.x+u*off,aim.y+h,aim.z+v*off];
    for (const side of [-1,1]) {
      mesh.beam(p(side*.22,0),p(side*.49,0),.038,.034,'#c0ffdb',4);
      mesh.beam(p(0,side*.22),p(0,side*.49),.038,.034,'#c0ffdb',4);
    }
  }
  function beacon(g,goal,time) {
    const {x,z}=goal,lum=goal.color||'#ffb65d',r=3.05+Math.sin(time*3)*.11;
    for(let i=0;i<28;i++){
      const a=TAU*i/28, b=TAU*(i+.82)/28;
      const p=(v,k,y)=>[x+Math.cos(v)*k,y,z+Math.sin(v)*k];
      g.quad(p(a,r,.085),p(b,r,.085),p(b,r+.23,.085),p(a,r+.23,.085),lum);
    }
    const h=4.3+Math.sin(time*2.8)*.25;
    const a=time*1.1;
    for(let i=0;i<4;i++){
      const p=v=>[x+Math.cos(v)*.68,h,z+Math.sin(v)*.68];
      g.tri(p(a+i*Math.PI/2),p(a+(i+1)*Math.PI/2),[x,h-.95,z],i%2?lum:'#f4974b');
      g.tri(p(a+i*Math.PI/2),p(a+(i+1)*Math.PI/2),[x,h+.62,z],i%2?'#ffdd95':lum);
    }
  }
  function signal(g,s,time){
    const c=s.active===false?'#617880':'#7ae6d7';
    g.box(s.x,.05,s.z,.6,1.25,.6,'#3e4d60');g.box(s.x,.31,s.z,.67,.22,.68,c);
    g.beam([s.x,1.28,s.z],[s.x,2.12,s.z],.12,.09,'#536171');
    const h=2.56+Math.sin(time*3)*.08;
    for(let i=0;i<4;i++){
      const a=time+i*Math.PI/2,p=v=>[s.x+Math.cos(v)*.48,h,s.z+Math.sin(v)*.48];
      g.tri(p(a),p(a+Math.PI/2),[s.x,h-.44,s.z],c);
      g.tri(p(a),p(a+Math.PI/2),[s.x,h+.44,s.z],'#bfefe3');
    }
  }
  const SKY_VERTEX=`attribute vec2 corner;varying vec2 screen;void main(){screen=corner;gl_Position=vec4(corner,0.,1.);}`;
  const SKY_FRAGMENT=`precision highp float;
    varying vec2 screen;uniform vec2 lens;uniform float heading;uniform float pitch;
    float hash21(vec2 p){return fract(sin(dot(mod(p,493.),vec2(127.1,311.7)))*43758.5453);}
    float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash21(i),hash21(i+vec2(1.,0.)),f.x),mix(hash21(i+vec2(0.,1.)),hash21(i+1.),f.x),f.y);}
    void main(){
      vec2 d=screen/lens; float tilt=d.y*cos(pitch)-sin(pitch);float fwd=cos(pitch)+d.y*sin(pitch);
      float az=heading+atan(d.x,fwd);float el=atan(tilt,length(vec2(d.x,fwd)));
      vec2 dir=vec2(sin(az),cos(az));
      vec3 horizon=vec3(.991,.724,.526);vec3 middle=vec3(.888,.49,.5);vec3 top=vec3(.365,.329,.475);
      vec3 color=mix(horizon,middle,smoothstep(-.02,.29,el));color=mix(color,top,smoothstep(.19,.88,el));
      float cloud=noise(dir*7.+vec2(el*4.,el*28.))*.52+noise(dir*15.+vec2(el*9.,el*58.))*.30+noise(dir*37.+vec2(el*12.,el*93.))*.18;
      float cover=smoothstep(.50,.73,cloud)*smoothstep(.002,.15,el);
      color=mix(color,vec3(.612,.405,.51)+smoothstep(.0,.65,el)*.095,cover*.61);
      float sunDist=length(vec2(atan(sin(az-.04),cos(az-.04))*cos(el),el-.143));
      color+=vec3(.16,.09,.018)*exp(-sunDist*5.5);
      float disk=1.-smoothstep(.114,.116,sunDist);float bands=step(.006,mod(el+.72,.034));
      disk*=mix(bands,1.,smoothstep(.11,.16,el));
      color=mix(color,mix(vec3(1.,.711,.418),vec3(1.,.921,.633),smoothstep(.03,.23,el)),disk*(1.-cover*.65));
      float mountain=.015+noise(dir*8.)*.055+noise(dir*27.)*.027;
      color=mix(color,vec3(.687,.504,.56),1.-smoothstep(mountain-.001,mountain+.001,el));
      // The distant towers are fixed to the horizon as the player turns.
      float ring=fract(az/6.283185+.5)*180.;float cell=floor(ring);float height=.014+hash21(vec2(cell,9.))*.07;
      float tower=step(abs(fract(ring)-.5),.40)*step(el,height);
      color=mix(color,vec3(.54,.438,.529),tower*.83);
      color=mix(color,vec3(.52,.438,.51),1.-smoothstep(-.015,.009,el));
      color+= (hash21(gl_FragCoord.xy)-.5)*.009;
      gl_FragColor=vec4(color,1.);
    }`;
  const WORLD_VERTEX=`attribute vec3 position;attribute vec3 color;uniform vec3 eye;uniform vec4 angle;uniform vec2 lens;varying vec3 tint;varying float depth;varying vec3 wp;
    void main(){vec3 p=position-eye;float f=p.x*angle.x+p.z*angle.y;float side=p.x*angle.y-p.z*angle.x;
      float up=p.y*angle.w+f*angle.z;float z=f*angle.w-p.y*angle.z;
      gl_Position=vec4(side*lens.x,up*lens.y,z*1.001-.25,z);tint=color;depth=z;wp=position;}`;
  const WORLD_FRAGMENT=`precision mediump float;varying vec3 tint;varying float depth;varying vec3 wp;
    void main(){float fog=smoothstep(28.,235.,depth)*.83;vec3 c=tint;
      if(wp.y<.06){float glow=max(0.,1.-abs(sin(wp.x*.049))*3.5)*.016;c+=vec3(glow,glow*.50,0.);}
      gl_FragColor=vec4(mix(c,vec3(.73,.55,.60),fog),1.);}`;
  function program(gl,vert,frag){
    function shader(type,src){const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);
      if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){const info=gl.getShaderInfoLog(s);gl.deleteShader(s);throw new Error(info);}return s;}
    const v=shader(gl.VERTEX_SHADER,vert),f=shader(gl.FRAGMENT_SHADER,frag),p=gl.createProgram();
    gl.attachShader(p,v);gl.attachShader(p,f);gl.linkProgram(p);gl.deleteShader(v);gl.deleteShader(f);
    if(!gl.getProgramParameter(p,gl.LINK_STATUS)){const info=gl.getProgramInfoLog(p);gl.deleteProgram(p);throw new Error(info);}return p;
  }
  function uniforms(gl,prog,names){return Object.fromEntries(names.map(k=>[k,gl.getUniformLocation(prog,k)]));}
  function resize(canvas,maxDpr){
    const d=Math.min(window.devicePixelRatio||1,maxDpr),width=Math.max(2,Math.round((canvas.clientWidth||innerWidth)*d)),height=Math.max(2,Math.round((canvas.clientHeight||innerHeight)*d));
    if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;}
  }
  function graphics(canvas,gl){
    const world=buildWorld(),worldProg=program(gl,WORLD_VERTEX,WORLD_FRAGMENT),skyProg=program(gl,SKY_VERTEX,SKY_FRAGMENT);
    const w=uniforms(gl,worldProg,['eye','angle','lens']),s=uniforms(gl,skyProg,['lens','heading','pitch']);
    const pos=gl.getAttribLocation(worldProg,'position'),tint=gl.getAttribLocation(worldProg,'color'),corner=gl.getAttribLocation(skyProg,'corner');
    const staticBuffer=gl.createBuffer(),dynamicBuffer=gl.createBuffer(),quad=gl.createBuffer(),dynamic=new Mesh(131072);
    gl.bindBuffer(gl.ARRAY_BUFFER,staticBuffer);gl.bufferData(gl.ARRAY_BUFFER,world.g.data.subarray(0,world.g.used),gl.STATIC_DRAW);world.g=null;
    gl.bindBuffer(gl.ARRAY_BUFFER,quad);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
    gl.depthFunc(gl.LEQUAL);gl.clearDepth(1);let camera=null;
    function bind(buffer){gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.enableVertexAttribArray(pos);gl.enableVertexAttribArray(tint);gl.vertexAttribPointer(pos,3,gl.FLOAT,false,24,0);gl.vertexAttribPointer(tint,3,gl.FLOAT,false,24,12);}
    return {
      render(state){
        const {car,player,driving}=state, actor=driving?car:player,time=state.time||0;
        if(!actor)return;
        resize(canvas,1.5);gl.viewport(0,0,canvas.width,canvas.height);
        const heading=(actor.a||0)+(state.look||0),speed=Math.abs(car.v||0);
        const isNew=!camera||camera.driving!==driving||Math.hypot(actor.x-camera.ax,actor.z-camera.az)>20||time<camera.time;
        if(isNew)camera={ax:actor.x,az:actor.z,heading,driving,time,dist:driving?10.2:5.8,zoom:1.65};
        const dt=clamp(time-camera.time,0,.1),smooth=1-Math.exp(-dt*(driving?8.8:12));
        camera.heading+=Math.atan2(Math.sin(heading-camera.heading),Math.cos(heading-camera.heading))*smooth;
        camera.ax=mix(camera.ax,actor.x,smooth);camera.az=mix(camera.az,actor.z,smooth);camera.time=time;
        const ca=Math.cos(camera.heading),sa=Math.sin(camera.heading),pitch=driving?.125:.16;
        const desired=driving?10.4+Math.min(speed/36,1.2):5.7;
        let dist=desired;
        // Pull in before the camera enters the nearest facade.
        for (const b of buildings) {
          if(Math.abs(actor.x-b.x)>22||Math.abs(actor.z-b.z)>22)continue;
          let t0=0,t1=dist;
          for (const [p,delta,half] of [[camera.ax-b.x,-sa,b.hw+.35],[camera.az-b.z,-ca,b.hd+.35]]) {
            if(Math.abs(delta)<.00001){if(Math.abs(p)>half){t1=-1;break;}}
            else {const lo=(-half-p)/delta,hi=(half-p)/delta;t0=Math.max(t0,Math.min(lo,hi));t1=Math.min(t1,Math.max(lo,hi));}
          }
          if(t1>=t0) dist=Math.min(dist,Math.max(1.6,t0-.3));
        }
        camera.dist=dist<camera.dist?dist:mix(camera.dist,dist,smooth);
        const eyeX=camera.ax-sa*camera.dist,eyeZ=camera.az-ca*camera.dist,height=driving?3.5:3.05;
        const lx=(camera.zoom=mix(camera.zoom,state.boosting?1.44:1.67,smooth))*canvas.height/canvas.width, ly=camera.zoom;
        gl.disable(gl.DEPTH_TEST);gl.clear(gl.DEPTH_BUFFER_BIT);gl.useProgram(skyProg);gl.disableVertexAttribArray(tint);gl.disableVertexAttribArray(pos);
        gl.bindBuffer(gl.ARRAY_BUFFER,quad);gl.enableVertexAttribArray(corner);gl.vertexAttribPointer(corner,2,gl.FLOAT,false,8,0);
        gl.uniform2f(s.lens,lx,ly);gl.uniform1f(s.heading,camera.heading);gl.uniform1f(s.pitch,pitch);gl.drawArrays(gl.TRIANGLES,0,3);
        gl.disableVertexAttribArray(corner);gl.enable(gl.DEPTH_TEST);gl.useProgram(worldProg);
        gl.uniform3f(w.eye,eyeX,height,eyeZ);gl.uniform4f(w.angle,sa,ca,Math.sin(pitch),Math.cos(pitch));gl.uniform2f(w.lens,lx,ly);
        bind(staticBuffer);gl.drawArrays(gl.TRIANGLES,0,world.base);
        function visible(x,z,r,far){const dx=x-eyeX,dz=z-eyeZ,front=dx*sa+dz*ca;
          return front>-r && front<far && Math.abs(dx*ca-dz*sa)<r+(Math.max(front,0)+r)/lx;
        }
        for(const c of world.chunks)if(visible(c.x,c.z,c.radius,225))gl.drawArrays(gl.TRIANGLES,c.start,c.count);
        dynamic.used=0;
        for(const t of state.traffic||[])if(visible(t.x,t.z,5,162))vehicle(dynamic,t.x,t.z,t.a,t.color||t.c,false,time,false,false,t);
        for(const p of state.police||[])if(visible(p.x,p.z,5,166))vehicle(dynamic,p.x,p.z,p.a,'#434957',true,time,false,false,p);
        for(const [i,p] of (state.people||[]).entries())if(visible(p.x,p.z,2,74))pedestrian(dynamic,p,i,time);
        if(state.goal)beacon(dynamic,state.goal,time);
        for(const t of state.targets||[])if(t.active!==false)signal(dynamic,t,time);
        drawPulseEffects(dynamic,state,camera.heading);
        vehicle(dynamic,car.x,car.z,car.a,car.color||car.c,false,time,state.boosting,state.braking,car);
        if(!driving)pedestrian(dynamic,player,1,time,true);
        bind(dynamicBuffer);gl.bufferData(gl.ARRAY_BUFFER,dynamic.data.subarray(0,dynamic.used),gl.DYNAMIC_DRAW);gl.drawArrays(gl.TRIANGLES,0,dynamic.used/6);
      },
      destroy(){for(const b of [staticBuffer,dynamicBuffer,quad])gl.deleteBuffer(b);gl.deleteProgram(worldProg);gl.deleteProgram(skyProg);}
    };
  }
  // A street atlas keeps the entire simulation playable on Canvas-only devices.
  function atlasView(canvas,ctx){
    const {world,lots,props,features}=layout();
    const tile=document.createElement('canvas'), scale=2, mapW=1024, mapH=756;
    const left=-512,top=-377.6;
    tile.width=mapW*scale;tile.height=mapH*scale;
    const g=tile.getContext('2d');
    g.scale(scale,scale);g.translate(-left,-top);
    const rect=(x,z,w,d,c)=>{g.fillStyle=c;g.fillRect(x-w/2,-z-d/2,w,d);};
    function shape(points,color,rim) {
      g.beginPath();g.moveTo(points[0].x,-points[0].z);
      for(let i=1;i<points.length;i++)g.lineTo(points[i].x,-points[i].z);
      g.closePath();g.fillStyle=color;g.fill();g.strokeStyle=rim;g.lineWidth=.8;g.stroke();
    }
    function line(a,b,width,color) {
      g.strokeStyle=color;g.lineWidth=width;g.beginPath();
      g.moveTo(a.x,-a.z);g.lineTo(b.x,-b.z);g.stroke();
    }
    rect(left+mapW/2,-top-mapH/2,mapW,mapH,SEA);
    for(const island of world.land)shape(island.points,landColors[island.id]||'#869574','#c8b091');
    for(const lake of world.water)shape(lake.points,'#449695','#aeb38b');
    for(const f of features)line(f.a,f.b,6.8,'#797a7d');
    g.lineCap='round';
    for(const s of world.roads)line(s.a,s.b,s.halfWidth*2+.85,s.bridge?'#d3aa8c':'#b4a798');
    for(const s of world.roads)line(s.a,s.b,s.halfWidth*2,s.bridge?'#535461':'#464854');
    g.lineCap='butt';g.setLineDash([2.7,4.3]);
    for(const s of world.roads)line(s.a,s.b,.18,'#d8b077');
    g.setLineDash([]);
    const colors={tower:'#87979b',shed:'#b9a08b',house:'#b37460',prison:'#909593',cargo:'#b78565'};
    for(const b of lots){
      const c=colors[b.type]||styles[b.kind%styles.length][0];
      const w=b.hw*2,d=b.hd*2;
      rect(b.x-1.2,b.z-.8,w+.85,d+.9,'#657469');
      rect(b.x,b.z,w,d,c);rect(b.x,b.z,w-.8,d-.8,tone(c,1.06));
      if(b.type==='house')rect(b.x,b.z,w*.7,.35,tone(c,.75));
      else rect(b.x+.6,b.z+.3,w*.4,d*.3,tone(c,.87));
    }
    for(const p of props){
      if(p.type==='tree'||p.type==='palm'){
        g.fillStyle=p.type==='tree'?'#647d5c':'#536f60';g.beginPath();g.arc(p.x,-p.z,p.h*.24,0,TAU);g.fill();
      }else if(p.type==='station')rect(p.x,p.z,3.9,1.5,'#80bcb6');
      else if(p.type==='plane'){line({x:p.x,z:p.z-5},{x:p.x,z:p.z+5},1.2,'#e9dace');rect(p.x,p.z,10,1.1,'#d0c6bd');}
    }
    function auto(o,col,police){ctx.save();ctx.translate(o.x,-o.z);ctx.rotate(o.a||0);ctx.fillStyle='#23212d';ctx.fillRect(-1.74,-2.95,3.45,6.25);
      const paint=col||'#dc7762';
      ctx.fillStyle=o.hitFlash>0?hitPaint(paint,o.hitFlash):paint;ctx.beginPath();ctx.moveTo(-1.5,-2.83);ctx.lineTo(1.5,-2.83);ctx.lineTo(1.67,-1.82);ctx.lineTo(1.59,2.93);ctx.lineTo(-1.59,2.93);ctx.lineTo(-1.67,-1.82);ctx.closePath();ctx.fill();
      ctx.fillStyle='#343f50';ctx.fillRect(-1.27,-1.15,2.54,.87);ctx.fillRect(-1.23,.85,2.46,.76);
      ctx.fillStyle='#e64742';ctx.fillRect(-1.52,2.62,.88,.21);ctx.fillRect(.64,2.62,.88,.21);ctx.fillStyle='#fce7ba';ctx.fillRect(-1.38,-2.74,.65,.22);ctx.fillRect(.73,-2.74,.65,.22);
      if(police){ctx.fillStyle='#f85552';ctx.fillRect(-.94,0,.92,.49);ctx.fillStyle='#83caff';ctx.fillRect(0,0,.92,.49);}
      if(o.stun>0){
        ctx.strokeStyle='#ffcf76';ctx.lineWidth=.18;ctx.beginPath();ctx.moveTo(.61,-2.61);
        ctx.lineTo(-.31,-1.94);ctx.lineTo(.25,-1.94);ctx.lineTo(-.46,-1.35);ctx.stroke();
      }
      ctx.restore();
    }
    function figure(p,col){
      ctx.fillStyle=p.hitFlash>0?'#b4ffe2':col;
      ctx.save();ctx.translate(p.x,-p.z);ctx.rotate(p.a||0);
      if(p.stun>0){
        ctx.fillRect(-.28,-.48,.56,.88);
        ctx.fillStyle='#404552';ctx.fillRect(-.23,.36,.45,.63);
        ctx.fillStyle='#c59c87';ctx.beginPath();ctx.arc(0,-.62,.22,0,TAU);ctx.fill();
      }else{
        ctx.beginPath();ctx.arc(0,0,.41,0,TAU);ctx.fill();
      }
      ctx.restore();
    }
    return {render(state){
      const actor=state.driving?state.car:state.player;resize(canvas,1.5);ctx.setTransform(1,0,0,1,0,0);ctx.fillStyle='#3a3b49';ctx.fillRect(0,0,canvas.width,canvas.height);
      const px=Math.min(canvas.width/48,canvas.height/61);
      ctx.translate(canvas.width/2,canvas.height*.60);ctx.rotate(-(actor.a||0)-(state.look||0));ctx.scale(px,px);ctx.translate(-actor.x,actor.z);
      ctx.drawImage(tile,left,top,mapW,mapH);
      const mark=(o,r,c)=>{ctx.strokeStyle=c;ctx.lineWidth=.29;ctx.beginPath();ctx.arc(o.x,-o.z,r,0,TAU);ctx.stroke();};
      if(state.goal)mark(state.goal,2.7+Math.sin(state.time*3)*.18,'#ffc272');
      for(const t of state.targets||[])if(t.active!==false)mark(t,.75,'#7ceaca');
      for(const t of state.traffic||[])auto(t,t.color||t.c);for(const t of state.police||[])auto(t,'#afb3bc',true);
      for(const p of state.people||[])figure(p,p.color||'#bea68c');
      auto(state.car,state.car.color||state.car.c);
      if(!state.driving){figure(actor,'#f6a66f');mark(actor,.63,'#ffdfb0');}
      for(const p of state.shots||[]){
        ctx.strokeStyle='#baffde';ctx.lineWidth=.2;ctx.beginPath();
        ctx.moveTo(p.previousX??(p.x-Math.sin(p.a)*1.5),-(p.previousZ??(p.z-Math.cos(p.a)*1.5)));
        ctx.lineTo(p.x,-p.z);ctx.stroke();
      }
      for(const impact of state.impacts||[]){
        const t=1-clamp(impact.life/.24,0,1);
        mark(impact,.3+.95*t,impact.kind==='vehicle'||impact.kind==='wall'?'#ffc580':'#aaffeb');
      }
      const aim=sightPoint(state);
      if(aim){
        ctx.strokeStyle='#c0ffdb';ctx.lineWidth=.14;ctx.beginPath();
        for(const sign of [-1,1]){
          ctx.moveTo(aim.x+sign*.34,-aim.z);ctx.lineTo(aim.x+sign*.72,-aim.z);
          ctx.moveTo(aim.x,-aim.z+sign*.34);ctx.lineTo(aim.x,-aim.z+sign*.72);
        }
        ctx.stroke();
      }
    },destroy(){tile.width=tile.height=1;}};
  }
  function create(canvas) {
    let gl=null;
    try{gl=canvas.getContext('webgl',{antialias:true,alpha:false,powerPreference:'high-performance'});}catch{}
    let display=canvas,renderer=null,replacement=null;
    function fallback(){
      let ctx=null;try{ctx=canvas.getContext('2d');}catch{}
      if(!ctx){
        replacement=document.createElement('canvas');replacement.setAttribute('aria-hidden','true');
        replacement.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none;';
        canvas.after(replacement);display=replacement;ctx=display.getContext('2d');
      }
      return atlasView(display,ctx);
    }
    try{renderer=gl?graphics(canvas,gl):fallback();}catch(error){console.warn('Switching to the city atlas view.',error);renderer=fallback();}
    function lost(event){event.preventDefault();if(!replacement)renderer=fallback();}
    function restored(){
      if(!gl)return;
      try{const restoredRenderer=graphics(canvas,gl);renderer.destroy();renderer=restoredRenderer;replacement?.remove();replacement=null;display=canvas;}
      catch(error){console.warn('Continuing in city atlas view.',error);}
    }
    canvas.addEventListener('webglcontextlost',lost);canvas.addEventListener('webglcontextrestored',restored);
    return {buildings,render(state){renderer.render(state);},destroy(){canvas.removeEventListener('webglcontextlost',lost);canvas.removeEventListener('webglcontextrestored',restored);renderer.destroy();replacement?.remove();}};
  }
  window.CityRenderer={create};
})();
