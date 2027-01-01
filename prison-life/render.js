'use strict';
// A small software raycaster: solid walls, see-through bars, crates you can look
// over, an open sky, and a light map in which every guard's torch is a real cone.
(() => {
  const { walls, bars, low, wrap, away, toward } = window.Prison;
  const art = window.PrisonArt;
  const HIGH = 1.2, // ceiling height in cells
    LOW = 0.48, // crates, tables and bunks
    FINE = 8; // light map samples per cell
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => v / 16);
  const hash = (x, y) => ((x * 73856093) ^ (y * 19349663)) >>> 3;
  const near = [[1, 0], [-1, 0], [0, 1], [0, -1]];

  class View {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.resize(16 / 9);
    }
    resize(aspect) {
      const h = 216,
        w = Math.round(Math.min(480, Math.max(170, h * aspect)) / 2) * 2;
      if (this.w === w) return;
      this.w = this.canvas.width = w;
      this.h = this.canvas.height = h;
      this.image = this.ctx.createImageData(w, h);
      this.out = new Uint32Array(this.image.data.buffer);
      this.deep = new Float32Array(w * h);
      this.top = new Int16Array(w);
      this.bottom = new Int16Array(w);
      this.focal = Math.min(h * 1.15, w * 0.72);
      this.ctx.imageSmoothingEnabled = false;
    }

    // Decorate and light a block once, when it is entered.
    load(game) {
      this.game = game;
      const { w, h } = game;
      this.lw = w * FINE;
      const size = this.lw * h * FINE * 3;
      this.base = new Float32Array(size);
      this.light = new Float32Array(size);
      this.exit = new Float32Array(size);
      this.lampAt = new Map(game.lamps.map((l) => [Math.floor(l.y) * w + Math.floor(l.x), l]));
      if (game.exit) {
        const out = game.beside(game.exit);
        this.bake(this.exit, (out.x + game.exit.x) / 2, (out.y + game.exit.y) / 2, 5, [1, 1, 1]);
      }
      this.faces = new Map();
      this.planes = new Map();
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          const c = game.cells[y][x];
          if (bars.includes(c)) this.planes.set(y * w + x, this.join(x, y, c));
          if (c !== '#') continue;
          near.forEach(([a, b], side) => {
            const next = game.cells[y + b]?.[x + a];
            if (next && !walls.includes(next)) this.faces.set((y * w + x) * 4 + side, this.decorate(x, y, next));
          });
        }
      this.wire();
    }
    // Which way bars run through their cell, and how far.
    join(x, y, c) {
      const cells = this.game.cells,
        on = (a, b) => (walls + c).includes(cells[y + b]?.[x + a] ?? '#');
      const span = (from, to) => (!from && !to ? null : [from ? 0 : 0.5, to ? 1 : 0.5]);
      let flat = span(on(-1, 0), on(1, 0)),
        tall = span(on(0, -1), on(0, 1));
      // The end of a run fills its whole cell, as it does for whoever walks into it.
      if (flat && !tall) flat = [0, 1];
      if (tall && !flat) tall = [0, 1];
      return { flat, tall, tex: c === '=' ? art.bars : art.mesh };
    }
    decorate(x, y, next) {
      const { w, h, block } = this.game,
        edge = !x || !y || x === w - 1 || y === h - 1,
        n = hash(x, y);
      if (block.outdoor && next !== ',') return n % 5 ? 'outer' : 'outerPipes';
      if (edge && n % 3 === 0 && !block.outdoor) return 'window';
      return ['plain', 'pipes', 'plain', 'poster', 'crack', 'plain', 'tally', 'plain'][n % 8];
    }
    bake(map, x, y, radius, color) {
      const game = this.game;
      for (let j = Math.max(0, Math.floor((y - radius) * FINE)); j < Math.min(game.h * FINE, (y + radius) * FINE); j++)
        for (let i = Math.max(0, Math.floor((x - radius) * FINE)); i < Math.min(this.lw, (x + radius) * FINE); i++) {
          const p = { x: (i + 0.5) / FINE, y: (j + 0.5) / FINE },
            d = away(p, { x, y }) / radius;
          if (d >= 1 || !game.clear({ x, y }, p)) continue;
          const v = (1 - d) * (1 - d) * 1.4,
            k = (j * this.lw + i) * 3;
          for (let c = 0; c < 3; c++) map[k + c] += color[c] * v;
        }
    }
    // Rebuilt when a circuit goes down.
    wire() {
      const { game, base } = this;
      const sky = game.block.outdoor;
      for (let j = 0, k = 0; j < game.h * FINE; j++)
        for (let i = 0; i < this.lw; i++, k += 3) {
          const open = sky && game.cells[(j / FINE) | 0][(i / FINE) | 0] !== ',';
          base[k] = game.daytime ? 0.69 : open ? 0.13 : 0.075;
          base[k + 1] = game.daytime ? 0.66 : open ? 0.19 : 0.095;
          base[k + 2] = game.daytime ? 0.59 : open ? 0.36 : 0.17;
        }
      if (game.block.hospital) base.fill(1.05);
      else if (game.block.home && sky) {
        base.fill(1.12);
      } else if (game.block.shop) {
        this.bake(base,5.5,3.5,6,[0.74,0.63,0.54]);
        this.bake(base,5.5,7.5,4,[0.43,0.39,0.36]);
      } else if (game.block.home) {
        for (const x of [4.5, 12.5, 20.5, 28.5])
          for (const y of [3.5, 9.5, 15.5])
            this.bake(base, x, y, 5, game.block.floor === 2 ? [0.42, 0.52, 0.72] : [0.65, 0.54, 0.41]);
        this.bake(base, 4.5, 6, 4, [0.48, 0.37, 0.24]);
      }
      this.daytime = game.daytime;
      this.live = game.lamps.filter((l) => l.on).length;
      for (const l of game.lamps) if (l.on) this.bake(base, l.x, l.y, 4.6, [1.05, 0.68, 0.3]);
    }
    // Moving lights: a pool around a point, or a cone when it has an angle.
    glow(at, radius, color, power, half = 0) {
      const { game, light, lw } = this;
      const x0 = Math.max(0, Math.floor((at.x - radius) * FINE)),
        x1 = Math.min(lw, (at.x + radius) * FINE),
        y1 = Math.min(game.h * FINE, (at.y + radius) * FINE);
      const rays = [],
        N = 40;
      if (half) for (let i = 0; i <= N; i++) rays.push(game.reach(at, at.a - half + (i / N) * half * 2, radius));
      for (let j = Math.max(0, Math.floor((at.y - radius) * FINE)); j < y1; j++)
        for (let i = x0; i < x1; i++) {
          const x = (i + 0.5) / FINE - at.x,
            y = (j + 0.5) / FINE - at.y,
            far = Math.hypot(x, y),
            d = far / radius;
          if (d >= 1) continue;
          let v = power;
          if (half) {
            const off = wrap(Math.atan2(y, x) - at.a) / half;
            if (Math.abs(off) >= 1 || far > rays[Math.round(((off + 1) / 2) * N)]) continue;
            v *= Math.min(1, (1 - Math.abs(off)) * 4) * (1 - d * 0.75) * Math.min(1, far * 1.6);
          } else v *= (1 - d) * (1 - d);
          const k = (j * lw + i) * 3;
          light[k] += color[0] * v;
          light[k + 1] += color[1] * v;
          light[k + 2] += color[2] * v;
        }
    }
    relight(t) {
      const { base, exit, light, game } = this;
      if (this.daytime !== game.daytime || this.live !== game.lamps.filter((l) => l.on).length) this.wire();
      const beat = 0.75 + 0.25 * Math.sin(t * 3);
      const e = game.open ? [0.15 * beat, 0.8 * beat, 0.45 * beat] : [0.7 * beat, 0.05, 0.08];
      // During a chase the whole block pulses red.
      const red = game.chased ? 0.16 + 0.14 * Math.sin(t * 7) : 0;
      for (let i = 0; i < light.length; i += 3) {
        light[i] = base[i] + exit[i] * e[0] + red;
        light[i + 1] = base[i + 1] + exit[i + 1] * e[1];
        light[i + 2] = base[i + 2] + exit[i + 2] * e[2];
      }
      for (const g of game.guards) {
        if (g.mode === 'down' || game.sleepingDog(g)) continue;
        const hot = g.mode === 'chase';
        if (g.kind === 'guard') {
          if (game.daytime && !hot) continue;
          this.glow(g, 5.4, hot ? [1.2, 0.5, 0.35] : [1.15, 1.02, 0.66], 1.05, 0.58);
          this.glow(g, 1.3, [0.5, 0.45, 0.35], 0.7);
        } else this.glow(g, 1.8, [0.7, 0.4, 0.12], hot ? 1 : 0.5);
      }
      for (const c of game.cameras) if (c.on) this.glow(c, 5.5, [1, 0.1, 0.12], 0.8 + c.alert * 0.5, 0.36);
      for (const l of game.lights) this.glow(l, 2, l.alert > 0.05 ? [2.2, 1.2, 0.8] : [2, 1.9, 1.5], 1.5);
      if (game.coin) this.glow(game.coin, 2, [0.9, 0.65, 0.2], Math.min(0.8, game.coin.life));
    }

    // Parked coupe in local coordinates (forward, right, height).
    drawCar(car, project, eye, horizon, put, textures=art.car, focal=this.focal) {
      const {w,h,deep} = this;
      const cos = Math.cos(car.a), sin = Math.sin(car.a);
      const vertex = ([f,s,z=0],u,v) => {
        if(car.crush && z>0){
          const dent=car.crush;
          z*=1-dent*(.24+.28*Math.max(0,f));
          f*=1-dent*(f>0?.32:.1);
          s+=dent*z*.26;
        }
        const {front,side} = project({x:car.x+f*cos-s*sin,y:car.y+f*sin+s*cos});
        return [front,side,eye-z,u,v];
      };
      // Interpolate reciprocal depth so the stripes stay aligned at oblique angles.
      const triangle = (a,b,c,tex,light) => {
        const det = (b.y-c.y)*(a.x-c.x)+(c.x-b.x)*(a.y-c.y);
        if (Math.abs(det)<0.001) return;
        const left = Math.max(0,Math.ceil(Math.min(a.x,b.x,c.x)));
        const right = Math.min(w-1,Math.floor(Math.max(a.x,b.x,c.x)));
        const top = Math.max(0,Math.ceil(Math.min(a.y,b.y,c.y)));
        const bottom = Math.min(h-1,Math.floor(Math.max(a.y,b.y,c.y)));
        for(let y=top;y<=bottom;y++) for(let x=left;x<=right;x++){
          const i=((b.y-c.y)*(x-c.x)+(c.x-b.x)*(y-c.y))/det;
          const j=((c.y-a.y)*(x-c.x)+(a.x-c.x)*(y-c.y))/det;
          const k=1-i-j;
          if(Math.min(i,j,k)<-1e-6) continue;
          const d=1/(i*a.q+j*b.q+k*c.q), at=y*w+x;
          if(d>deep[at]) continue;
          const u=Math.floor((a.u*i+b.u*j+c.u*k)*d);
          const v=Math.floor((a.v*i+b.v*j+c.v*k)*d);
          const color=tex.pixels[v*tex.w+u];
          if(!(color>>>24)) continue;
          deep[at]=d;
          const shade=car.crush?light*(1-car.crush*.43):light;
          put(at,x,y,color,shade,shade,shade);
        }
      };
      const panel = (tex,light,points,u,v,U,V) => {
        const p=[vertex(points[0],u,v),vertex(points[1],U,v),vertex(points[2],U,V),vertex(points[3],u,V)];
        const clipped=[];
        for(let i=0;i<4;i++){
          const a=p[i],b=p[(i+1)%4];
          if(a[0]>=0.06) clipped.push(a);
          if((a[0]>=0.06)!==(b[0]>=0.06)){
            const t=(0.06-a[0])/(b[0]-a[0]);
            clipped.push(a.map((n,j)=>n+t*(b[j]-n)));
          }
        }
        const verts=clipped.map(([d,s,z,u,v])=>({x:w/2+s*focal/d,y:horizon+z*focal/d,q:1/d,u:u/d,v:v/d}));
        for(let i=2;i<verts.length;i++) triangle(verts[0],verts[i-1],verts[i],tex,light);
      };
      if(textures.ambulance){
        const {front,side,shadow,roof,beacon}=textures;
        const across=(x,z,w=.58)=>[[x,w,z],[x,-w,z]];
        const join=(a,b)=>[...a,b[1],b[0]];
        panel(shadow,1,join(across(-1.5,.01,.71),across(1.5,.01,.71)),0,0,95,63);
        panel(roof,1,join(across(-1.36,1.22),across(.87,1.22)),0,0,63,63);
        panel(front,1,join(across(.87,1.22),across(1.27,.64)),6,8,94,54);
        panel(front,.98,join(across(1.27,.64),across(1.27,.13)),6,54,94,87);
        panel(beacon,1,join(across(.74,1.34,.47),across(.74,1.22,.47)),0,0,47,7);
        for(const sign of [-1,1]){
          const edge=sign*.58;
          panel(side,.91,[[-1.36,edge,1.22],[.87,edge,1.22],[1.27,edge,.64],[-1.36,edge,.64]],0,0,179,49);
          panel(side,.86,[[-1.36,edge,.64],[1.27,edge,.64],[1.27,edge,.13],[-1.36,edge,.13]],0,49,179,91);
          for(const x of [-.87,.83]){
            const y=edge*1.015;
            panel(art.car.traffic[3].side,1,[[x-.24,y,.48],[x+.24,y,.48],[x+.24,y,0],[x-.24,y,0]],15,41,55,81);
            const f=x+.18;
            panel(art.car.side,.7,[[f,y,.31],[f,y*.65,.31],[f,y*.65,.02],[f,y,.02]],19,59,21,63);
          }
          panel(front,1,[[1.15,edge,.87],[1.15,edge*1.21,.87],[1.15,edge*1.21,.68],[1.15,edge,.68]],9,31,1,44);
        }
        return;
      }
      if(textures.bus){
        const {back,side,roof,shadow}=textures;
        panel(shadow,1,[[-2.5,-.7],[-2.5,.7],[2.5,.7],[2.5,-.7]],0,0,95,63);
        panel(roof,1,[[-2.3,-.57,1.46],[-2.3,.57,1.46],[2.3,.57,1.46],[2.3,-.57,1.46]],0,0,63,63);
        panel(back,1,[[-2.3,-.57,1.46],[-2.3,.57,1.46],[-2.3,.57,.14],[-2.3,-.57,.14]],0,0,143,111);
        for(const edge of [-.57,.57]){
          panel(side,edge>0?.86:.95,[[-2.3,edge,1.46],[2.3,edge,1.46],[2.3,edge,.14],[-2.3,edge,.14]],0,0,255,95);
          for(const x of [-1.5,1.55]){
            const y=edge*1.01;
            panel(art.car.side,.92,[[x-.23,y,.46],[x+.23,y,.46],[x+.23,y,0],[x-.23,y,0]],15,41,55,81);
          }
        }
        return;
      }
      if(textures.beacon){
        for(const sign of [-1,1]){
          const x=sign*.11;
          panel(textures.beacon,1,[[x,-.28,.71],[x,.28,.71],[x,.28,.62],[x,-.28,.62]],0,0,55,8);
          panel(textures.beacon,1,[[-.11,sign*.28,.71],[.11,sign*.28,.71],[.11,sign*.28,.62],[-.11,sign*.28,.62]],0,0,55,8);
        }
      }
      const {front,back,side,shadow,paintwork}=textures;
      panel(shadow,1,[[-.91,-.59],[-.91,.59],[.91,.59],[.91,-.59]],0,0,95,63);
      panel(paintwork,1,[[-.31,-.35,.62],[-.31,.35,.62],[.16,.35,.62],[.16,-.35,.62]],0,0,95,31);
      for(const sign of [-1,1]){
        const end=.78*sign, edge=.45*sign, tex=sign>0?front:back;
        const base=sign>0?.43:-.55, roof=sign>0?.16:-.31;
        const light=sign>0?1:.85;
        const across=(x,y,z)=>[[x,sign*y,z],[x,-sign*y,z]];
        const strip=(a,b)=>[...a,b[1],b[0]];
        const lip=across(end,.45,.345), sill=across(base,.45,.405);
        panel(tex,light,strip(lip,across(end,.45,.06)),7,42,137,73);
        panel(tex,1,strip(sill,lip),12,30,132,42);
        panel(tex,.96,strip(across(roof,.35,.62),sill),30,4,114,29);
        panel(side,sign>0?.82:.94,[[-.78,edge,.345],[.78,edge,.345],[.78,edge,.06],[-.78,edge,.06]],5,40,183,72);
        panel(side,.95,[[-.55,edge,.405],[.43,edge,.405],[.78,edge,.345],[-.78,edge,.345]],32,30,162,40);
        panel(side,.86,[[-.31,.35*sign,.62],[.16,.35*sign,.62],[.43,edge,.405],[-.55,edge,.405]],55,4,114,29);
        for(const u of [35,151]){
          const x=(u-5)*1.56/178-.78;
          const radius=20*1.56/178;
          panel(side,.93,[[x-radius,edge,.06],[x+radius,edge,.06],[x+radius,edge,0],[x-radius,edge,0]],u-20,72,u+20,81);
          // Join the tread to the outer rim on both ends of each tyre.
          for(const dir of [-1,1]){
            for(let j=0;j<5;j++){
              const row=i=>{
                const a=i*Math.PI/10;
                const f=x+dir*radius*Math.cos(a), z=.16*(1-Math.sin(a));
                return [[f,sign*.31,z],[f,edge,z]];
              };
              panel(side,.75-j*.07,strip(row(j),row(j+1)),19,59,21,63);
            }
          }
        }
        panel(front,light,[[.37,sign*.43,.46],[.37,sign*.56,.46],[.37,sign*.56,.395],[.37,sign*.43,.395]],16,21,3,28);
      }
    }

    rasterizer(width,height,pixels,depth) {
      return (a,b,c,color)=>{
        const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2];
        const vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2];
        const nx=uy*vz-uz*vy, ny=uz*vx-ux*vz, det=ux*vy-uy*vx;
        if(Math.abs(det)<.001)return;
        let pixel=color;
        if(typeof color==='string'){
        const intensity=color.startsWith('#ff')?1:Math.max(.46,.84-(nx*.29+ny*.49)*Math.sign(det)/Math.hypot(nx,ny,det));
        const rgb=parseInt(color.slice(1),16);
        const channel=n=>Math.min(255,(n&255)*intensity)|0;
        pixel=0xff000000 | channel(rgb>>16) | channel(rgb>>8)<<8 | channel(rgb)<<16;
        }
        const x0=Math.max(0,Math.ceil(Math.min(a[0],b[0],c[0]))),x1=Math.min(width-1,Math.floor(Math.max(a[0],b[0],c[0])));
        const y0=Math.max(0,Math.ceil(Math.min(a[1],b[1],c[1]))),y1=Math.min(height-1,Math.floor(Math.max(a[1],b[1],c[1])));
        for(let row=y0;row<=y1;row++)for(let col=x0;col<=x1;col++){
          const i=((col-a[0])*vy-(row-a[1])*vx)/det;
          const j=((row-a[1])*ux-(col-a[0])*uy)/det;
          if(i<-.0001 || j<-.0001 || i+j>1.0001) continue;
          const at=row*width+col,d=a[2]+i*uz+j*vz;
          if(d>=depth[at]){depth[at]=d;pixels[at]=pixel;}
        }
      };
    }

      // Clip faces crossing the eye plane before dividing by depth.
    perspectiveFace(triangle,cx,cy,lens) {
      return (vertices,color)=>{
        const clipped=[];
        const push=([x,y,z])=>clipped.push([cx+lens*x/z,cy+lens*y/z,1/z]);
        let prev=vertices[vertices.length-1];
        for(const cur of vertices){
          if((prev[2]>.04)!==(cur[2]>.04)){
            const t=(.04-prev[2])/(cur[2]-prev[2]);
            push([prev[0]+t*(cur[0]-prev[0]),prev[1]+t*(cur[1]-prev[1]),.04]);
          }
          if(cur[2]>.04)push(cur);
          prev=cur;
        }
        for(let i=2;i<clipped.length;i++)triangle(clipped[0],clipped[i-1],clipped[i],color);
      };
    }

    parkedHelicopter(f,project,drawFace) {
      this.helicopterFaces((points,color)=>{
        const vertices=points.map(([x,y,z])=>project(f.x+x*.023,f.y+y*.023,f.altitude+.52+z*.023));
        drawFace(vertices,color);
      },0,true);
    }

    helicopterFaces(face,t,rotors,angle=0) {
      const phase=t*27;
      const cos=Math.cos(angle),sin=Math.sin(angle);
      for(const part of art.helicopter){
        const axis=part.axis;
        if(!axis || !angle)face(part.points,part.color);
        else face(part.points.map(([x,y,z])=>[x,axis+(y-axis)*cos-(z+4)*sin,-4+(y-axis)*sin+(z+4)*cos]),part.color);
      }
      for(let i=0;rotors && i<4;i++){
        const a=phase+i*Math.PI/2;
        const blade=(r,b)=>[Math.cos(a)*r-Math.sin(a)*b,Math.sin(a)*r+Math.cos(a)*b,26+r*.04];
        for(const [lo,hi,color] of [[2,65,'#152538'],[65,70,'#ffbd4a']])
          face([blade(lo,-3),blade(hi,-3),blade(hi,3),blade(lo,3)],color);
        const tail=(r,b)=>[-70+Math.cos(a*3)*r-Math.sin(a*3)*b,5,15+Math.sin(a*3)*r+Math.cos(a*3)*b];
        face([tail(0,-1.4),tail(11,-1.4),tail(11,1.4),tail(0,1.4)],'#172337');
      }
      for(const s of [-1,1]){
        const blink=(Math.floor(t*5)%2===0)===(s===1);
        face([[12,s*7,15],[18,s*7,15],[18,s*7,18],[12,s*7,18]],blink?'#ff3746':'#56cfff');
      }
    }

    airSupport(x,y,scale,wreck=null,pilot=null) {
      const {ctx,game,w}=this;
      const heli=wreck ? {age:0,yaw:wreck.a,bank:1.15} : pilot || game.wanted.helicopter;
      const t=heli.age;
      const yaw=heli.yaw, roll=heli.bank, pitch=.045*Math.cos(t*2.6)-.045;
      const cy=Math.cos(yaw),sy=Math.sin(yaw),cr=Math.cos(roll),sr=Math.sin(roll);
      const cp=Math.cos(pitch),sp=Math.sin(pitch);
      // Separate depth buffer for the aircraft, including the two spinning rotors.
      const width=192,height=128;
      if(!this.airLayer){
        const canvas=document.createElement('canvas');
        canvas.width=width;canvas.height=height;
        const surface=canvas.getContext('2d');
        const image=surface.createImageData(width,height);
        this.airLayer={canvas,surface,image,pixels:new Uint32Array(image.data.buffer),depth:new Float32Array(width*height)};
      }
      const {canvas,surface,image,pixels,depth}=this.airLayer;
      pixels.fill(0);depth.fill(-Infinity);
      const project=([f,s,z])=>{
        const right=s*cr-z*sr, up=s*sr+z*cr;
        const nose=f*cp-up*sp, altitude=up*cp+f*sp;
        const d=nose*cy-right*sy, k=290/(290-d);
        const tilt=pilot?.tilt ?? .235;
        return [96+(nose*sy+right*cy)*k,64+(tilt*d-altitude)*k,d+tilt*altitude];
      };
      const triangle=this.rasterizer(width,height,pixels,depth);
      const face=(points,color)=>{
        const v=points.map(project);
        for(let i=2;i<v.length;i++)triangle(v[0],v[i-1],v[i],color);
      };
      this.helicopterFaces(face,t,!wreck,pilot?.angle);
      surface.putImageData(image,0,0);
      if(wreck) return canvas;
      if(pilot) return ctx.drawImage(canvas,x-96*scale,y-64*scale,width*scale,height*scale);
      y+=Math.sin(t*4)*2;
      const light=project([25,0,-15]);
      const lx=x+(light[0]-96)*scale,ly=y+(light[1]-64)*scale;
      const ground=w/2+Math.cos(t*2)*18;
      ctx.save();
      const beam=ctx.createLinearGradient(lx,ly,ground,157);
      beam.addColorStop(0,'#fffbd9ab');beam.addColorStop(1,'#fff4ab08');
      ctx.fillStyle=beam;ctx.beginPath();ctx.moveTo(lx,ly);
      ctx.lineTo(ground-32,157);ctx.lineTo(ground+32,157);ctx.fill();
      ctx.drawImage(canvas,x-96*scale,y-64*scale,width*scale,height*scale);
      ctx.restore();
    }

    collisionFX(x,y,size,age,force) {
      const {ctx}=this;
      ctx.save();
      ctx.translate(x,y);
      ctx.scale(size,size);
      const power=.55+force*.6;
      for(let i=0;i<16;i++){
        const t=age-i*.09;
        if(t<0 || t>2.2) continue;
        const radius=.06+t*.18;
        ctx.globalAlpha=.74*(1-t/2.2);
        ctx.fillStyle=t<.19?'#ff852a':i%2?'#393344':'#5d5660';
        ctx.beginPath();
        ctx.arc(Math.sin(i*12)*.27+t*.21,-.32-t*.64,radius,0,Math.PI*2);
        ctx.fill();
      }
      for(let i=0;i<46 && age<1.1;i++){
        const vx=Math.cos(i*2.4)*power*(1+i%5*.58), vy=-(1+i%7*.44)*power;
        const t=age, px=vx*t, py=-.23+vy*t+5*t*t;
        if(py>.1) continue;
        ctx.save();ctx.translate(px,py);
        ctx.globalAlpha=Math.max(0,1-t);
        ctx.rotate(Math.atan2(vy+10*t,vx));
        if(i%4===0){
          ctx.rotate(i*t);
          ctx.fillStyle=i%8?'#9eddec':'#222938';
          ctx.fillRect(-.06,-.035,.12,.07);
        } else {
          ctx.fillStyle=i%2?'#fff8be':'#ff9e27';
          ctx.fillRect(-.13,-.009,.15,.019);
        }
        ctx.restore();
      }
      ctx.restore();
    }

    drawHighway() {
      const {ctx,w,h,game}=this;
      const {meters,offset}=game.highway;
      const tunnel=game.tunnel;
      const horizon=87, focal=Math.min(190,w*.56);
      const rect=(x,y,width,height,color)=>{
        ctx.fillStyle=color;
        ctx.fillRect(Math.round(x),Math.round(y),Math.ceil(width),Math.ceil(height));
      };
      const sky=game.daytime?art.morningSky:art.sky;
      ctx.drawImage(sky.canvas,0,0,sky.w,sky.h,0,0,w,horizon);
      const day=game.daytime;
      for(let layer=0;layer<3;layer++){
        for(let x=0;x<w;x++){
          const u=x+meters*(layer+1)*.018;
          const height= Math.floor((3-layer)*(7+4*Math.sin(u*.042+layer)+2*Math.cos(u*.089)+Math.sin(u*.33)));
          rect(x,horizon-height,1,height,day?['#8ca5b7','#597f92','#355e68'][layer]:['#3e476d','#303958','#1e2844'][layer]);
        }
      }
      // Project road strips in metres. Only the visible stretch is generated.
      const curve=Math.max(0,Math.min(1,(tunnel.start-250)/100,(600-tunnel.start)/100));
      const bend=d=>curve*Math.sin(meters/145+d/160)*Math.min(d*.15,w*.14);
      const center=d=>w/2-focal*offset/d+bend(d);
      for(let y=horizon;y<h;y++){
        const d=1.45*focal/(y-horizon+.5), k=focal/d, x=center(d);
        const at=meters+d, band=Math.floor(at/4)%2;
        rect(0,y,w,1,day?(band?'#699254':'#60904d'):(band?'#203941':'#253d41'));
        rect(x-6.5*k,y,13*k,1,'#828891');
        rect(x-6.15*k,y,12.3*k,1,d>=tunnel.start && d<tunnel.end ? (band?'#252b39':'#2b3040') : band?'#414758':'#444a59');
        for(const side of [-1,1]){
          rect(x+side*5.58*k,y,.14*k,1,side<0?'#ffbf4b':'#fffbe5');
          if(at%9<4) rect(x+side*1.85*k,y,.15*k,1,'#f6f3df');
          rect(x+side*6.45*k,y,.3*k,1,band?'#fff9d5':'#df5941');
        }
      }
      const start=Math.floor(meters/9);
      for(let i=start+32;i>start;i--){
        const d=i*9-meters;
        if(d<1 || (d>=tunnel.start && d<tunnel.end)) continue;
        const k=focal/d, x=center(d), y=horizon+1.45*k;
        for(const side of [-1,1]){
          const roadEdge=x+side*6.8*k;
          const treeX=x+side*(9+Math.abs(Math.sin(i*37))*5)*k;
          const size=k*(3+Math.sin(i*15)*1.3);
          ctx.drawImage(art.room.tree.canvas,treeX-size/2,y-size,size,size);
          rect(roadEdge,y-k,.13*k,k,'#c4ced3');
          rect(roadEdge,y-k,.18*k,.25*k,'#ffb443');
          if(i%4===0){
            rect(roadEdge,y-5*k,.12*k,5*k,'#526078');
            rect(roadEdge-(side>0?1.7*k:0),y-5*k,1.8*k,.13*k,'#38465a');
            rect(roadEdge-side*1.35*k-.42*k,y-4.88*k,.84*k,.17*k,'#fff5af');
          }
        }
        if(i%28===0){
          rect(x-6.8*k,y-6*k,.22*k,6*k,'#647787');
          rect(x+6.6*k,y-6*k,.22*k,6*k,'#647787');
          rect(x-6.8*k,y-6*k,13.6*k,.3*k,'#47566a');
          ctx.drawImage(art.highwaySign.canvas,x-4*k,y-7*k,8*k,2.24*k);
        }
      }
      // Draw the inner shell in perspective, leaving the far opening clear.
      if(tunnel.start<250){
        const begin=Math.max(.4,tunnel.start), end=tunnel.end;
        const point=(d,lateral,z)=>[center(d)+lateral*focal/d,horizon+(1.45-z)*focal/d];
        const strip=(a,b,x,z,X,Z,color)=>{
          ctx.fillStyle=color;
          ctx.beginPath();
          ctx.moveTo(...point(a,x,z));ctx.lineTo(...point(b,x,z));
          ctx.lineTo(...point(b,X,Z));ctx.lineTo(...point(a,X,Z));
          ctx.closePath();ctx.fill();
        };
        if(end>begin){
          strip(begin,end,-5.4,6,5.4,6,'#182134');
          for(const side of [-1,1]){
            const wall=side*6.5;
            strip(begin,end,wall,0,wall,5,'#536073');
            strip(begin,end,wall,5,side*5.4,6,'#273147');
            strip(begin,end,wall,0,wall,1,'#303848');
            strip(begin,end,wall,1,wall,1.28,'#ffc655');
            strip(begin,end,wall,3.7,wall,3.85,'#78b6bf');
            for(let d=end-1;d>begin;d-=10){
              const a=Math.max(begin,d-4);
              strip(a,d,side*3.6,6,side*3.05,6,'#fff3ba');
              strip(Math.max(begin,d-.27),d,wall,1.28,wall,5,'#32394a');
              strip(Math.max(begin,d-.65),d,wall,.5,wall,.85,'#ff9e32');
            }
          }
        }
        if(tunnel.start>.4){
          const k=focal/begin, x=center(begin), y=horizon+1.45*k;
          rect(x-10*k,y-9*k,k*20,3*k,'#394457');
          for(const side of [-1,1]){
            rect(x+(side<0?-10:6.5)*k,y-6*k,3.5*k,6*k,'#505e70');
            rect(x+(side<0?-7:6.5)*k,y-6*k,.5*k,6*k,'#ffbd4c');
          }
          rect(x-7*k,y-6.3*k,14*k,.3*k,'#d1dadd');
          ctx.drawImage(art.tunnelSign.canvas,x-3.8*k,y-8.7*k,7.6*k,2.1*k);
        }
      }
      const road=game.highway;
      const heli=game.wanted?.helicopter;
      if (heli && !tunnel.inside) {
        const k=focal/heli.lead;
        this.airSupport(w/2+(heli.offset-offset)*k,horizon-(5.4-5.75*heli.drop)*k,Math.min(1.4,k*.085));
      }
      // Composite the same depth-tested mesh used in town over the highway.
      if (!this.trafficLayer || this.trafficLayer.width!==w) {
        this.trafficLayer=document.createElement('canvas');
        this.trafficLayer.width=w;
        this.trafficLayer.height=h;
      }
      this.deep.fill(Infinity);
      this.out.fill(0);
      const shade=(at,x,y,color,light)=>{
        const r=(color&255)*light, g=((color>>8)&255)*light, b=((color>>16)&255)*light;
        this.out[at]=0xff000000 | (b<<16) | (g<<8) | (r|0);
      };
      for (const other of road.traffic){
        if(other.hidden || other.broken || other.gap < (other.bus?-5:-2.1) || other.gap>215) continue;
        // Convert local body dimensions to metres and follow the road centreline.
        const project=({x,y})=>({
          front:(other.gap+x*(other.bus?2.18:2.68))/2.18,
          side:(other.offset-offset+bend(other.gap)*other.gap/focal)/2.18+y
        });
        this.drawCar({x:0,y:0,a:0},project,1.45/2.18,horizon,shade,other.bus?art.bus:art.car.traffic[other.color],focal);
      }
      const downed=[];
      for(const hit of game.nearbyWrecks()){
        const spin=hit.side<0?-1:1, slide=Math.min(1,hit.age);
        const d=hit.meters-meters+(hit.bus?7:4.3)+slide*3;
        if(d<.5 || d>175) continue;
        const lateral=hit.offset-offset+spin*slide*(1+hit.force*1.6);
        if (hit.helicopter) {
          downed.push({x:center(d)+(lateral+offset)*focal/d,y:horizon+.6*focal/d,k:focal/d});
          continue;
        }
        this.drawCar({x:d,y:lateral,a:spin*slide*1.6,crush:Math.min(1,hit.age*6)},
          at=>({front:at.x/2.18,side:at.y/2.18}),1.45/2.18,horizon,shade,
          hit.bus?art.bus:art.car.traffic[hit.color],focal);
      }
      this.trafficLayer.getContext('2d').putImageData(this.image,0,0);
      ctx.drawImage(this.trafficLayer,0,0);
      for (const {x,y,k} of downed) {
        ctx.drawImage(this.airSupport(0,0,1,{a:1}),x-4*k,y-2.2*k,8*k,4.4*k);
      }
      if(road.impact){
        const hit=road.impact,d=(hit.bus?7:4.3)+hit.age*2.5;
        this.collisionFX(w/2+hit.side*focal/d,horizon+1.45*focal/d,focal*2.3/d,hit.age,hit.force);
      }
      this.driverView(road);
      if (road.patrols.length) this.rearMirror(road);
    }

    rearMirror(road) {
      const {ctx,w,game}=this;
      const width=game.wanted?.helicopter ? Math.min(88,Math.floor(w*.26)) :
        Math.min(126,Math.floor(w*(game.highway ? .43 : .32)));
      const left=Math.floor(w*(game.highway ? .59 : .51)-width*.5);
      const flash=Math.floor(game.clock*4)%2;
      const tunnel=game.tunnel?.inside;
      ctx.save();
      ctx.translate(left,7);
      ctx.scale(width/126,width/126);
      const box=(x,y,b,h,c)=>{
        ctx.fillStyle=c;
        ctx.fillRect(Math.round(x),Math.round(y),Math.ceil(b),Math.ceil(h));
      };
      box(56,-12,14,15,'#151c2b');
      box(-3,-3,132,49,'#111726');
      box(-1,-1,128,45,'#889cb2');
      ctx.beginPath();
      ctx.rect(0,0,126,43);
      ctx.clip();
      box(0,0,126,43,tunnel?'#192231':'#a5cde0');
      box(0,10,126,33,tunnel?'#505f75':'#67806a');
      for(let y=11;y<43;y++){
        const k=(y-10)/1.45, x=63+road.offset*k;
        box(x-6.2*k,y,12.4*k,1,tunnel?'#303648':'#414858');
        for (const sign of [-1,1]){
          box(x+sign*5.7*k,y,.12*k,1,'#ffd77e');
          if((road.meters+900-90/k)%9<4) box(x+sign*1.85*k,y,.11*k,1,'#f0f5ea');
        }
      }
      for (const cop of [...road.patrols].sort((a,b)=>b.gap-a.gap)) {
        const scale=90/cop.gap;
        const x=63+(road.offset-cop.offset)*scale;
        const size=scale*2.45;
        const top=10+1.45*scale-size*.65;
        ctx.drawImage(art.car.patrol[flash].canvas,Math.round(x-size/2),Math.round(top),Math.ceil(size),Math.ceil(size*.65));
        const light=ctx.createRadialGradient(x,top,0,x,top,Math.max(6,size*.65));
        light.addColorStop(0,flash?'#ff29429c':'#288cffaa');
        light.addColorStop(1,'#ffffff00');
        ctx.fillStyle=light;
        ctx.fillRect(0,0,126,43);
      }
      ctx.restore();
    }

    driverView(road) {
      const {ctx,w,h}=this;
      if(road.damage){
        ctx.save();
        ctx.strokeStyle='#d1f3ffbb';
        for(let i=0;i<road.damage;i++){
          const x=[.84,.12,.55][i]*w, y=[102,74,54][i];
          ctx.beginPath();
          for(let j=0;j<8;j++){
            ctx.moveTo(x,y);
            const a=j*.79+i;
            for(let k=1;k<=4;k++){
              const length=k*(5+j%4);
              ctx.lineTo(x+Math.cos(a)*length+Math.sin(j*k)*3,y+Math.sin(a)*length);
            }
          }
          ctx.stroke();
        }
        ctx.restore();
      }
      this.dashboard();
      for(let i=0;i<3;i++) {
        ctx.fillStyle=i<3-road.damage?'#74e9bb':'#ff503b';
        ctx.fillRect(w/2-15+i*11,h-6,9,2);
      }

    }

    dashboard() {
    const {ctx,w,h,game}=this;
      const speed = Math.abs(game.car.speed);
      const gauge = speed/4;
      ctx.drawImage(art.cockpit.canvas,0,h-63,w,63);
      ctx.save();
      ctx.translate(w/2,h);
      const arc = (x,y,r,start,end,color,width) => {
        ctx.beginPath();
        ctx.arc(x,y,r,start,end);
        ctx.lineWidth = width;
        ctx.strokeStyle = color;
        ctx.stroke();
      };
      ctx.fillStyle = '#080e1c';
      ctx.fillRect(-64,-43,128,43);
      for(const x of [-36,36]){
        arc(x,-22,17,2.4,7,'#536477',3);
        arc(x,-22,17,2.4,2.4+gauge*0.61,'#65e6dc',2);
        for(let j=0;j<=10;j++){
          const a=2.4+j*0.46;
          ctx.fillStyle=j>=8?'#ff633a':'#edf5ee';
          ctx.fillRect(Math.round(x+13*Math.cos(a)),Math.round(-22+13*Math.sin(a)),2,2);
        }
        ctx.save();
        ctx.translate(x,-22);
        ctx.rotate(2.4+gauge*0.61);
        ctx.fillStyle='#ff543c';
        ctx.fillRect(-2,-1,14,2);
        ctx.restore();
      }
      ctx.textAlign='center';
      ctx.fillStyle='#96ffe9';
      ctx.font='bold 16px monospace';
      ctx.fillText(Math.round(speed*6),0,-19);
      ctx.font='7px monospace';
      ctx.fillText((game.car.speed < 0 ? 'R' : 'D')+' km/h',0,-10);
      ctx.translate(0,16);
      ctx.rotate((game.car.wheel || 0)*0.85);
      arc(0,0,72,0,7,'#0a0f18',13);
      arc(0,0,72,0,7,'#323b4c',9);
      arc(0,0,75,0,7,'#69798a',2);
      arc(0,0,72,4.66,4.76,'#ff573a',10);
      ctx.restore();
    }

    drawCockpit(f,p,fleet,missiles) {
      const {ctx:c,w,h}=this;
      const mint='#87ffcd',amber='#ffc66b',cyan='#91e9ff',dark='#071119';
      const rect=(x,y,a,b,color)=>{c.fillStyle=color;c.fillRect(x,y,a,b);};
      const line=(x,y,u,v,col,width=1)=>{
        c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.strokeStyle=col;c.lineWidth=width;c.stroke();
      };
      const disk=(x,y,r,col)=>{
        c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();
      };
      const label=(text,x,y,size=7,col=mint)=>{
        c.font='bold '+size+'px monospace';c.fillStyle=col;c.fillText(text,x,y);
      };
      const panel=(x,y,a,b)=>{
        rect(x-1,y-1,a+2,b+2,'#667785');rect(x-1,y,a+2,b+2,'#080e16');
        rect(x,y,a,b,'#354451');rect(x+2,y+2,a-4,b-4,dark);
        for(const i of [x,x+a-1])for(const j of [y,y+b-1])rect(i,j,1,1,'#b3c3c8');
      };
      const alert=missiles.some(m=>m.enemy)||fleet.some(q=>q.volley);
      const reload=Math.max(0,(f.reload||0)-f.age);
      const heading=(Math.round(p.a*180/Math.PI)+450)%360;
      c.save();c.textAlign='center';
      // Overhead alarm panel and windshield bolts.
      rect(0,0,w,6,'#192633');
      rect(0,5,w,1,'#617686');
      for(const side of [-1,1]){
        for(let j=1;j<6;j++){
          const x=w/2+side*(w*.34+(.16*w-4)*j/6),y=-5+(h*.64+5)*j/6;
          disk(x,y,1.65,dark);disk(x-.4,y-.5,.95,'#bdcbd0');
        }
        for(let i=0;i<4;i++){
          const x=w/2+side*(73+i*8);
          rect(x-3,8,6,6,dark);
          rect(x-2,9,4,3,alert && Math.sin(f.age*16)>0?'#ff4926':i===3?amber:mint);
        }
      }
      panel(w/2-69,6,138,33);
      // Raised glare shield with chamfered metal edges.
      c.translate(w/2,h);
      const shade=c.createLinearGradient(0,-54,0,0);
      shade.addColorStop(0,'#536574');shade.addColorStop(.22,'#263541');shade.addColorStop(1,'#0e1721');
      c.beginPath();c.moveTo(-w,-15);c.lineTo(-120,-49);c.lineTo(-68,-57);c.lineTo(68,-57);
      c.lineTo(120,-49);c.lineTo(w,-15);c.lineTo(w,20);c.lineTo(-w,20);c.closePath();
      c.fillStyle=shade;c.fill();
      for(const [size,color] of [[7,dark],[4,'#40505f'],[1,'#9eaeb9']]){
        c.strokeStyle=color;c.lineWidth=size;c.stroke();
      }
      c.scale(Math.min(1,w/294),1);
      const dial=(x,y,r,value,text)=>{
        for(const [dr,col] of [[2,dark],[1,'#72828e'],[0,'#17242f'],[-2,'#060f17']])disk(x,y,r+dr,col);
        for(let i=0;i<=20;i++){
          const a=2.4+i*.23,u=Math.cos(a),v=Math.sin(a),l=r-(i%2?4:6);
          line(x+l*u,y+l*v,x+(r-2)*u,y+(r-2)*v,i>17?'#ff7352':'#abc8ce');
        }
        const a=2.4+4.6*value;
        line(x,y,x+(r-4)*Math.cos(a),y+(r-4)*Math.sin(a),amber,1.6);
        disk(x,y,2,'#bac6cd');label(text,x,y+9,6,cyan);
      };
      dial(-99,-28,16,Math.abs(f.speed)*3.6/400,'SPD');
      dial(99,-28,16,f.altitude/38,'ALT');
      // Artificial horizon, bank marks and heading readout.
      disk(0,-34,20,dark);disk(0,-34,18,'#718796');disk(0,-34,17,dark);
      c.save();c.translate(0,-34);disk(0,0,15,'#357bb1');c.clip();c.rotate(-f.bank);
      c.translate(0,-f.speed*.033);
      rect(-25,0,50,28,'#96613e');rect(-23,-.5,46,1,'#f1f6ec');
      for(const y of [-10,-5,5,10])rect(-4,y,8,1,'#e4edf3');
      c.restore();
      for(const s of [-1,1]){
        line(s*12,-34,s*4,-34,amber,2);line(s*4,-34,0,-31,amber,2);
        const x=s*50;
        panel(x-26,-49,52,33);
        label(s<0?'KM/H':'ALT M',x,-40,7,cyan);
        label(s<0?Math.round(f.speed*3.6):f.altitude.toFixed(1),x,-28,11);
        const ratio=s<0?Math.abs(f.speed)*3.6/400:f.altitude/38;
        for(let j=0;j<11;j++)rect(x-21+j*4,-24,3,4,j<ratio*11?j>8?amber:mint:'#243b40');
        for(let j=0;j<5;j++)rect(x-21+j*9,-13,6,3,j===0 && alert?'#ff543d':'#6d7e87');
      }
      label(String(heading).padStart(3,'0')+'°',0,-22,7,'#ffffff');
      // Switch banks and a moving flight stick.
      for(const s of [-1,1]){
        const x=s*135;
        panel(x-14,-40,28,36);
        for(let i=0;i<3;i++)for(let j=0;j<2;j++){
          const u=x-8+8*i,v=-32+j*14;
          rect(u-2,v-3,5,2,i===0?(reload?amber:mint):i===1&&f.spin?'#ff7038':'#78a6ac');
          disk(u,v+5,3,'#465867');line(u,v+5,u+1,v+(j?8:1),'#dce4e0',2);
        }
      }
      const sx=79+f.bank*26,sy=-11-f.speed*.05;
      line(84,13,sx,sy-7,dark,10);line(82,13,sx-2,sy-7,'#50616b',2);
      rect(sx-7,sy-9,15,11,'#0a1119');rect(sx-6,sy-8,13,7,'#344454');
      disk(sx+3,sy-5,2.5,f.spin?'#ffac48':'#ca4138');rect(sx-4,sy-7,4,3,amber);
      c.restore();
    }

    drawFlight(fx) {
      const {ctx:c,w,h,game:g}=this,p=g.player,b=g.block,f=g.flight;
      const {out,deep}=this,cx=w/2,cy=h*(p.rooftop?.5:.56);
      const rect=(x,y,a,d,color)=>{c.fillStyle=color;c.fillRect(x,y,a,d);};
      const look=p.rooftop?0:(f.look||0),viewAngle=p.a+look;
      const dx=Math.cos(viewAngle),dy=Math.sin(viewAngle),lens=Math.min(204,w*.66);
      const falling=p.roofJump ? p.roofJump.time/p.roofJump.duration : 0;
      const pitch=p.rooftop ? .22+.63*Math.sin(Math.PI*falling)-fx.pitch*.015 : g.flightPitch,cp=Math.cos(pitch),sp=Math.sin(pitch);
      const back=0,eye=p.rooftop ? (p.roofJump?p.z:f.altitude)+1.02-.42*falling : f.altitude+.6;
      const ex=p.x-dx*back,ey=p.y-dy*back;
      // Invert the camera projection once per scanline to sample the actual street tiles.
      const mix=(a,b,t)=>{
        const u=1-t;
        return 0xff000000 | ((a&255)*u+(b&255)*t) |
          (((a>>8&255)*u+(b>>8&255)*t)<<8) | (((a>>16&255)*u+(b>>16&255)*t)<<16);
      };
      deep.fill(0);
      for(let y=0;y<h;y++){
        const v=(y-cy)/lens,z=eye/(sp+v*cp),forward=z*(cp-v*sp);
        const fog=Math.min(1,Math.max(0,(z-26)/85));
        const sky=mix(0xffdb9246,0xffeaf8ff,Math.max(0,1+(sp+v*cp)*2.8));
        for(let x=0;x<w;x++){
          const at=y*w+x,side=z*(x-cx)/lens;
          if(z<0 || z>110){
            const a=viewAngle+Math.atan2(x-cx,lens);
            const ridge=.045+.023*Math.sin(a*11)+.015*Math.cos(a*26);
            out[at]=sp+v*cp < -ridge ? sky : sp+v*cp < -.5*ridge ? 0xffc9b697 : 0xffb2ae79;
            continue;
          }
          const X=ex+dx*forward-dy*side,Y=ey+dy*forward+dx*side;
          const i=Math.floor(X),j=Math.floor(Y);
          let color=((i>>2)+(j>>2))&1 ? 0xff709e78 : 0xff689972;
          if(Y<1){
            const m=(1-Y)/.4,spread=1.48+10.52*Math.max(0,1-m/60);
            const side=Math.abs(X-24.5),lane=Math.min(side,Math.abs(side-spread));
            if(lane<1.22){
              color=lane>1.08 ? 0xff92877e : lane>1 ? 0xff52cafa : 0xff443a34;
              if(m>60 && Math.abs(side-.74)<.055 && m%9<4)color=0xfff4fafb;
            }
          }else if(i>=0 && i<49 && j<45){
            const road=b.roads[j][i],tex=b.rubble[j][i]?art.rubble:art.roads[road] ||
              (i%12===10 || i%12===2 || j%10===8 || j%10===2 ? art.room.paving : art.room.grass);
            color=tex.pixels[Math.floor((Y-j)*tex.h)*tex.w+Math.floor((X-i)*tex.w)];
            if((X-p.x)**2+(Y-p.y)**2<1.45) color=mix(color,0xff302319,.48);
          }
          out[at]=mix(color,0xffeaf8ff,fog);
          deep[at]=1/z;
        }
      }
      const triangle=this.rasterizer(w,h,out,deep);
      const camera=(x,y,height)=>{
        const ahead=(x-ex)*dx+(y-ey)*dy,side=(y-ey)*dx-(x-ex)*dy;
        return [side,(eye-height)*cp-ahead*sp,ahead*cp+(eye-height)*sp];
      };
      const project=(...point)=>{
        const [x,y,depth]=camera(...point),z=Math.max(.1,depth);
        return [cx+lens*x/z,cy+lens*y/z,1/z];
      };
      const roofFace=this.perspectiveFace(triangle,cx,cy,lens);
      // A rotated prism with shaded walls and a separately lit roof.
      const box=(x,y,base,width,length,height,rgb,a=0)=>{
        const u=Math.cos(a),v=Math.sin(a);
        const forward=(x-ex)*dx+(y-ey)*dy;
        if(forward+width+length<0)return;
        const tint=(light)=>{
          const color=0xff000000 | ((rgb>>16)*light) | (((rgb>>8&255)*light)<<8) | (((rgb&255)*light)<<16);
          return mix(color,0xffeaf8ff,Math.min(.75,Math.max(0,(forward*cp+eye*sp-26)/85)));
        };
        const verts=[];
        for(const z of [base,base+height]){
          for(const i of [-.5,.5])for(const j of [-.5,.5])
            verts.push(camera(x+u*i*width-v*j*length,y+v*i*width+u*j*length,z));
        }
        const face=(i,j,k,l,light)=>{
          const color=tint(light);
          roofFace([verts[i],verts[j],verts[k],verts[l]],color);
        };
        face(4,5,7,6,1);
        face(0,1,5,4,.67);face(2,3,7,6,.9);
        face(0,2,6,4,.78);face(1,3,7,5,.96);
      };
      // Generate scenery in a local window, even thousands of kilometres from town.
      const roadMeters=(1-p.y)/.4;
      if(p.y<100 && Math.abs(p.x-24.5)<120){
        for(let m=Math.max(0,Math.floor((roadMeters-240)/5)*5);m<roadMeters+240;m+=5){
          const y=1-(m+2.5)*.4;
          if(m%900>=200 && m%900<500){
            box(24.5,y,0,6.6,2,2.65,0x526573);
            box(24.5,y,2.65,6.9,2,.28,0x98a4a7);
            if(m%900===200 || m%900===495){
              box(24.5,y,0,5.2,2.04,2.25,0x151e29);
              box(24.5,y,2.25,5.2,2.05,.12,0xffcf52);
            }
          }else if(m>=60){
            for(const side of [-1,1]){
              box(24.5+2.73*side,y,0,.13,2,.36,0xb5b9ba);
              if(m%40===0)box(24.5+2.73*side,y,0,.1,.1,1.8,0x4d5565);
            }
          }
        }
        for(const {x,y,n,bus} of g.flightTraffic()){
            const length=bus?4:1.75;
            box(x,y,.08,.8,length,.42,bus?0xffb638:[0x33aadd,0xd44535,0xeae8d7][Math.abs(n)%3]);
            box(x,y,.5,.72,length*.8,bus?.58:.25,0x253549);
            box(x,y,bus?1.08:.75,.77,length*.74,.06,0xf1f1e7);
        }
      }
      for(const wreck of [...g.wrecks,...g.airWrecks.values()]){
        if(Math.hypot(wreck.x-p.x,wreck.y-p.y)>85)continue;
        box(wreck.x,wreck.y,0,1.65,.88,.39,0x443735,wreck.a??Math.PI/2);
      }
      for(const burst of g.bursts){
        const t=g.clock-burst.start;
        for(let j=0;j<6;j++){
          const size=.68*(1-t/.85);
          box(burst.x+Math.cos(j)*t,burst.y+Math.sin(j)*t,(burst.z||0)+t*(1+j*.5),size,size,size,t>.42?0x544b46:j%2?0xff7620:0xffdd54,j+t);
        }
      }
      for(let i=Math.floor(p.x/8)-8;i<=Math.floor(p.x/8)+8;i++)
        for(let j=Math.floor(p.y/8)-8;j<=Math.floor(p.y/8)+8;j++){
          const x=i*8+4+3*Math.sin(j*17+i),y=j*8+4+3*Math.cos(i*13+j);
          if((x>-1 && x<50 && y>-1 && y<46) || (y<1 && Math.abs(x-24.5)<(y<-24?4:15)))continue;
          box(x,y,0,.35,.35,1,0x754630);
          box(x,y,.8,1.8,1.8,1.45,0x327352,i);
          box(x,y,2.25,1,1,.85,0x559342,i);
        }
      for(const shop of b.shops){
        if(b.ruins.has(shop))continue;
        const x=shop.x,y=shop.y-1.5,i=shop.id;
        const roof=[0xd57556,0x53869e,0xe2aa53,0x579887][i%4],height=g.roofHeight(shop)-.32;
        box(x,y,0,7.5,4.6,.09,0xd4c5a7);
        box(x,y,.09,7,4,height,0xfbe2bd);
        for(let j=0;j<2;j++){
          box(x,y,.45+j*.94,7.03,4.03,.64,0x355470);
          for(let k=-3;k<=3;k++)box(x+k,y,.45+j*.94,.11,4.07,.65,0xeed7b0);
          box(x,y,.93+j*.94,7.06,4.04,.09,0x96d7e5);
        }
        box(x,y+2.05,0,1,.18,1.36,0x26394a);
        box(x,y+2.22,1.33,2,.65,.16,roof);
        box(x,y,height+.09,7.25,4.25,.23,roof);
        const z=height+.32;
        box(x,y,z,2.5,2.5,.015,0x364c57);
        for(const side of [-1,1]){
          box(x+side*.48,y,z+.015,.22,1.6,.015,0xffefb4);
          box(x+side*1.2,y,z+.015,.08,2.45,.015,0xfacd53);
          box(x,y+side*1.2,z+.015,2.45,.08,.015,0xfacd53);
        }
        box(x,y,z+.015,1,.22,.015,0xffefb4);
      }
      for(const t of b.props)if(!t.broken && t.kind==='tree'){
        box(t.x,t.y,0,.24,.24,1.4,0x855939);
        box(t.x,t.y,1,1.14,1.12,.94,0x37764b,.5);
        box(t.x,t.y,1.86,.78,.78,.59,0x70ae50,.3);
      }
      for(const v of [g.car,...b.traffic,...(g.wanted?.patrols||[])]){
        if(v.respawn)continue;
        const paint=v===g.car?0x35bcdf:[0xc54838,0xf2bd52,0x5076bd,0xe6e6e3,0x559681][v.color]||0x253852;
        box(v.x,v.y,.07,1.72,.84,.37,paint,v.a);
        box(v.x,v.y,.44,1.04,.73,.27,0x213851,v.a);
        box(v.x,v.y,.71,.9,.75,.07,paint,v.a);
      }
      for(const q of g.locals){
        box(q.x,q.y,0,.22,.22,.65,0x446a9b);
        box(q.x,q.y,.65,.24,.24,.22,0xe5b88a);
      }
      if(p.rooftop){
        this.parkedHelicopter(f,camera,roofFace);
        c.putImageData(this.image,0,0);
        return;
      }
      c.putImageData(this.image,0,0);
      const fleet=g.pursuers;
      for(const chase of [...fleet,...g.fallingHelis]){
      if(chase?.z && (chase.x-ex)*dx+(chase.y-ey)*dy>2){
        const [x,y,k]=project(chase.x,chase.y,chase.z);
        const scale=Math.min(.78,k*lens*.027);
        if(x>-90 && x<w+90 && y>-60 && y<h+60){
          const shot=chase.shot;
          const firing=shot && f.age-shot.time<.11;
          this.airSupport(x,y,scale,null,{...chase,yaw:chase.yaw-look,angle:firing?f.age*22:0,tilt:Math.min(.54,sp)});
          if(chase.fall!=null){
            for(let j=0;j<7;j++){
              const t=(chase.fall*2+j/7)%1;
              const size=3+7*t;
              rect(x+Math.sin(8*t)*5-size/2,y-t*38,size,size,t<.26?'#ff8c25':'#363b42bb');
            }
            continue;
          }
          const target=firing?shot:chase.volley;
          if(target && f.crash==null){
            const tx=cx+((target.y-p.y)*dx-(target.x-p.x)*dy)*18,ty=cy+(f.altitude-target.z)*18;
            const mx=x+(target.side||1)*26*scale,my=y+9*scale;
            c.save();
            c.lineWidth=firing?2:1;
            c.strokeStyle=firing?'#ff532a':'#ff4949aa';
            if(!firing)c.setLineDash([3,4]);
            c.beginPath();c.moveTo(mx,my);
            c.lineTo(firing && shot.hit?cx:tx,firing && shot.hit?cy:ty);
            c.stroke();
            if(firing)rect(mx-3,my-3,6,6,'#fff293');
            c.restore();
          }
          rect(x-17,y-32*scale-6,34,5,'#261c29');
          rect(x-16,y-32*scale-5,32*chase.hp/8,3,f.age-chase.hit<.09?'#fffccc':'#ff4353');
        }
      }
      }
      const missiles=f.missiles||[];
      for(const m of missiles){
        const t=m.time/m.duration;
        const point=u=>{
          const x=m.start.x+(m.aim.x-m.start.x)*u;
          const y=m.start.y+(m.aim.y-m.start.y)*u;
          const z=m.start.z+(m.aim.z-m.start.z)*u+.5*Math.sin(Math.PI*u);
          return camera(x,y,z)[2]>.25 ? project(x,y,z) : null;
        };
        for(let j=10;j>=0;j--){
          const u=t-j*.023;
          if(u<0)continue;
          const q=point(u);
          if(!q)continue;
          const [x,y,k]=q,r=Math.max(1,Math.min(6,k*lens*.07));
          if(j){
            const size=r+j*.56;
            rect(x-size/2,y-size/2,size,size,j<=2?'#ffad38':'#eee9db88');
          }else{
            rect(x-r-1,y-r-1,2*r+2,2*r+2,'#192637');
            rect(x-r,y-r,2*r,2*r,m.enemy?'#ff352f':'#e3f5ff');
            rect(x-r/2,y-r/2,r,r,'#fff799');
          }
        }
      }
      // The cabin stays aligned to the airframe as the pilot turns.
      const sideView=Math.abs(look)>.68;
      if(sideView){
        c.save();
        const rear=Math.abs(look)>2.35;
        rect(0,0,w,9,'#15222c');rect(0,h-31,w,31,'#182836');
        rect(0,h-31,w,3,'#667783');
        for(const s of [-1,1]){
          const x=cx+s*(w*.5-8);
          rect(x-8,0,16,h,'#1c2d3d');rect(x-2,0,3,h,'#60717b');
          for(let i=12;i<h;i+=22)rect(x-1,i,2,2,'#c2d2d7');
          if(rear){
            const seat=cx+s*w*.31;
            rect(seat-24,h-61,48,61,'#101920');rect(seat-21,h-58,42,58,'#34454b');
            rect(seat-15,h-75,30,17,'#222e35');
            for(let j=0;j<5;j++)rect(seat-18,h-54+j*8,36,2,'#202e38');
          }
        }
        if(!rear){
          const handle=cx+Math.sign(look)*w*.24;
          rect(handle-20,h-22,40,9,'#090f18');rect(handle-15,h-21,30,4,'#d5a650');
        }
        c.textAlign='center';c.font='bold 10px monospace';c.fillStyle='#a4ffcf';
        c.fillText((rear?'후방':look>0?'오른쪽':'왼쪽')+' · '+Math.round(Math.abs(f.speed)*3.6)+' km/h',cx,h-18);
        c.restore();
      }else{
      // Cockpit frame, rotating gun clusters and instrument console.
      c.save();
      c.translate(cx-Math.tan(look)*lens,h);c.rotate(f.bank*.09);c.translate(-cx,-h);
      for(const sign of [-1,1]){
        const edge=cx+sign*w/2;
        for(const [width,color] of [[13,'#101923'],[8,'#38495a'],[2,'#687989']]){
          c.beginPath();c.moveTo(edge-sign*w*.16,-5);c.lineTo(edge-sign*4,h*.64);c.lineTo(edge+sign*6,h);
          c.lineWidth=width;c.strokeStyle=color;c.stroke();
        }
        const mx=cx+sign*w*.32;
        for(let j=0;j<6;j++){
          const a=(f.angle||0)+j*Math.PI/3;
          const x=mx+Math.cos(a)*5,y=h-62+Math.sin(a)*3;
          c.beginPath();c.moveTo(x,y);c.lineTo(x+sign*29,h-18);
          c.strokeStyle=Math.sin(a)>0?'#536375':'#1b2734';c.lineWidth=3;c.stroke();
          rect(x-1,y-1,3,3,j===0?'#e1ae54':'#101620');
        }
        for(const d of [10,25])rect(mx+sign*d*.65-8,h-63+d,16,4,'#111c29');
      }
      this.drawCockpit(f,p,fleet,missiles);
      c.restore();
      }
      c.save();
      if(f.crash!=null){
        for(let i=0;i<24;i++){
          const d=12+f.crash*36*(1+i%4*.4);
          const size=8+8*Math.sin(i+f.crash*8);
          rect(cx+Math.cos(i*7)*d,cy+Math.sin(i*7)*d,size,size,i%3?'#ff7625':'#ffdf67');
        }
      }
      if(f.age-f.hit<.13 || f.crash!=null){
        rect(0,0,w,h,'#ff210e36');
        c.strokeStyle='#ff4028';c.lineWidth=5;c.strokeRect(0,0,w,h);
      }
      if(!sideView && !f.landing && f.crash==null && f.altitude>=4){
        const aim=g.gunAim;
        const [tx,ty]=project(aim.x,aim.y,aim.z);
        const color=aim.heli||aim.vehicle||aim.shop?'#ff6547':'#aeffdc';
        const shot=f.shot;
        if(shot && f.age-shot.time<.074){
          const [x,y]=project(shot.x,shot.y,shot.z);
          const mx=cx-Math.tan(look)*lens+shot.side*w*.32,my=h-62;
          c.strokeStyle='#ffcb58';c.lineWidth=1.4;c.beginPath();c.moveTo(mx,my);c.lineTo(x,y);c.stroke();
          rect(mx-3,my-3,6,6,'#ff9535');rect(mx-1,my-4,3,6,'#fff6ac');
          rect(x-2,y-2,4,4,'#fff690');
        }
        for(const [line,width] of [['#102630',3],[color,1]]){
          c.strokeStyle=line;c.lineWidth=width;c.beginPath();c.arc(tx,ty,6,0,Math.PI*2);
          for(const side of [-1,1]){
            c.moveTo(tx+side*4,ty);c.lineTo(tx+side*10,ty);
            c.moveTo(tx,ty+side*4);c.lineTo(tx,ty+side*10);
          }
          c.stroke();
        }
        rect(tx-1,ty-1,2,2,color);
      }

      c.textAlign='center';c.font='bold 10px monospace';c.fillStyle='#a4ffcf';
      rect(cx-66,9,132,14,'#102638eb');
      c.fillStyle=fleet.some(q=>q.volley) || f.age-f.hit<.2?'#ff937c':'#a4ffcf';
      c.fillText('HP '+String(f.hp),cx,19);
      const threat=missiles.find(m=>m.enemy);
      const reload=Math.max(0,(f.reload||0)-f.age);
      rect(cx-54,24,108,13,threat?'#9d1c24':'#102638df');
      c.fillStyle=threat?'#fff':reload?'#ffbd65':'#9effda';
      c.fillText(threat?'미사일 접근 '+(threat.duration-threat.time).toFixed(1)+'초':reload?'재장전 '+reload.toFixed(1)+'초':'X  미사일 준비',cx,34);
      if(f.crash!=null || f.landing)c.fillText(f.landing?'착륙 중':'추락 중',cx,h-65);
      c.restore();
    }

    draw(t, fx) {
      if(this.game.player.flying || this.game.player.rooftop) return this.drawFlight(fx);
      if (this.game.highway) return this.drawHighway();
      const { w, h, out, deep, top, bottom, focal, light, lw, game } = this;
      const player = game.player;
      const anchor = player.bed || player.seat?.fixture;
      const p = anchor ? { ...player, x: anchor.x, y: anchor.y } : player,
        EYE = p.bed ? LOW + 0.13 : p.seat ? 0.46 : Math.min(1.105, fx.eye + p.z),
        dx = Math.cos(p.a),
        dy = Math.sin(p.a);
      const garden = game.block.home && game.block.outdoor && !game.block.village;
      const tilt = p.down ? .17 : garden ? Math.max(0, dy) * 0.16 : 0;
      const horizon = Math.round(h * (p.bed ? 0.72 : 0.5 + tilt) + fx.pitch + fx.bob);
      this.relight(t);
      const outdoor = game.block.outdoor;
      // Eyes used to the dark: a little blue light that falls off with distance.
      const cx = w / 2,
        cy = h / 2 + 10,
        spread = 1 / (w * w * 0.36);
      const own = (x, y, d) => {
        const v = 1 - ((x - cx) ** 2 + (y - cy) ** 2) * spread;
        return v > 0 ? (0.34 * v) / (1 + 0.12 * d * d) : 0;
      };
      const put = (at, x, y, color, r, g, b) => {
        // Quantise the light, not the colour: bands with a dithered edge.
        const d = BAYER[(y & 3) * 4 + (x & 3)];
        r = ((r * 14 + d) | 0) / 14;
        g = ((g * 14 + d) | 0) / 14;
        b = ((b * 14 + d) | 0) / 14;
        r *= color & 255;
        g *= (color >> 8) & 255;
        b *= (color >> 16) & 255;
        out[at] = 0xff000000 | ((b > 255 ? 255 : b) << 16) | ((g > 255 ? 255 : g) << 8) | (r > 255 ? 255 : r);
      };
      const shine = (at, x, y, tex, i, l, d, shade = 1) => {
        if (tex.glow[i]) {
          out[at] = tex.pixels[i];
          return;
        }
        const f = own(x, y, d);
        put(at, x, y, tex.pixels[i], (light[l] + f * 0.72) * shade, (light[l + 1] + f * 0.86) * shade, (light[l + 2] + f * 1.15) * shade);
      };
      const sample = (x, y) =>
        (((Math.min(game.h - 0.01, Math.max(0, y)) * FINE) | 0) * lw + ((Math.min(game.w - 0.01, Math.max(0, x)) * FINE) | 0)) * 3;

      // 1. Cast one ray per column.
      const columns = [],
        blocks = [],
        grilles = [];
      deep.fill(1e9);
      for (let x = 0; x < w; x++) {
        const k = (x + 0.5 - w / 2) / focal;
        const hit = this.cast(p, dx - dy * k, dy + dx * k, x, blocks, grilles);
        top[x] = Math.max(0, Math.ceil(horizon - ((HIGH - EYE) * focal) / hit.d));
        bottom[x] = Math.min(h, Math.ceil(horizon + (EYE * focal) / hit.d));
        columns.push(hit);
      }

      // 2. Floor, ceiling and sky around the walls.
      const sky = game.daytime ? art.morningSky : art.sky;
      const across = new Int16Array(w);
      if (outdoor)
        for (let x = 0; x < w; x++) {
          const a = p.a + Math.atan((x + 0.5 - w / 2) / focal);
          across[x] = ((((a / (Math.PI * 2)) % 1) + 1) % 1) * sky.w;
        }
      for (let y = 0; y < h; y++) {
        const below = y >= horizon;
        const d = ((below ? EYE : HIGH - EYE) * focal) / (below ? y - horizon + 0.5 : horizon - y - 0.5 || 0.5);
        const sx = (d * -dy) / focal,
          sy = (d * dx) / focal;
        let fx0 = p.x + d * dx + sx * (0.5 - w / 2),
          fy0 = p.y + d * dy + sy * (0.5 - w / 2);
        for (let x = 0; x < w; x++, fx0 += sx, fy0 += sy) {
          if (below ? y < bottom[x] : y >= top[x]) continue;
          const mx = fx0 | 0,
            my = fy0 | 0,
            at = y * w + x,
            inside = fx0 >= 0 && fy0 >= 0 && mx < game.w && my < game.h;
          if (outdoor && !below && !(inside && ',K'.includes(game.cells[my][mx]) && d < 40)) {
            const v = Math.max(0, Math.min(sky.h - 1, sky.h - 1 - ((horizon - y) * 0.85) | 0));
            out[at] = sky.pixels[v * sky.w + across[x]];
            continue;
          }
          if (!inside) {
            out[at] = 0xff000000;
            continue;
          }
          const u = ((fx0 - mx) * 64) | 0,
            v = ((fy0 - my) * 64) | 0;
          let tex;
          if (game.block.village) {
            const street = Math.abs(mx - 24) <= 3 || mx % 12 <= 1 || mx % 12 >= 10 || my % 10 >= 7 || my % 10 < 2;
            tex = game.block.rubble[my][mx] ? art.rubble : art.roads[game.block.roads[my][mx]] || (street ? art.room.paving : art.room.grass);
          } else if (game.block.home && outdoor) {
            const avenue = Math.abs(mx - 12) <= 1;
            const walk = my === 4 || my === 14 || mx === 3 || mx === 21;
            const plaza = Math.abs(my - 9) <= 2 && mx >= 6 && mx <= 18;
            tex = avenue || plaza || my >= 16 ? art.room.paving : walk ? art.room.path : art.room.grass;
          } else if (game.block.home) {
            const rug = mx % 8 >= 3 && mx % 8 <= 5 && my % 11 >= 2 && my % 11 <= 4;
            if (game.block.hospital) tex=art.room.tiles;
            else if (!below) tex = art.room.ceiling;
            else if (my === 9) tex = art.room.runner;
            else if (game.block.floor === 1 && mx > 8 && mx < 16 && my < 7) tex = art.room.tiles;
            else tex = rug ? art.room.rug : game.block.floor === 2 ? art.room.carpet : art.room.floor;
          } else if (below) tex = outdoor && !',KD'.includes(game.cells[my][mx]) ? art.ground : art.floor;
          else {
            const lamp = this.lampAt.get(my * game.w + mx);
            tex = !lamp ? art.ceiling : lamp.on ? art.lampOn : art.lampOff;
          }
          shine(at, x, y, tex, v * 64 + u, (((fy0 * FINE) | 0) * lw + ((fx0 * FINE) | 0)) * 3, d);
        }
      }

      // 3. Walls.
      const upright = (x, y0, y1, zTop, zLow, d, tex, u, l, shade) => {
        // A vertical strip of texture between two heights, hidden by whatever is nearer.
        const a = horizon - ((zTop - EYE) * focal) / d,
          b = horizon - ((zLow - EYE) * focal) / d,
          step = tex.h / (b - a),
          col = Math.min(tex.w - 1, (u * tex.w) | 0);
        for (let y = Math.max(y0, Math.ceil(a)); y < Math.min(y1, Math.ceil(b)); y++) {
          const at = y * w + x;
          if (deep[at] < d) continue;
          const i = Math.min(tex.h - 1, Math.max(0, ((y - a) * step) | 0)) * tex.w + col;
          // Far away the wire mesh is finer than a pixel: draw it as a plain weave.
          if (tex === art.mesh && d > 4 && (i / 64) % 61 > 3 ? (x + y) & 3 : tex.pixels[i] >>> 24 < 128) continue;
          deep[at] = d;
          shine(at, x, y, tex, tex === art.mesh && d > 4 ? 0 : i, l, d, shade);
        }
      };
      for (let x = 0; x < w; x++) {
        const hit = columns[x];
        if (hit.tex === art.room.mansion) {
          upright(x, 0, h, 3.6, 0, hit.d, hit.tex, hit.u, sample(hit.lx, hit.ly), 1);
        } else upright(x, 0, h, hit.tex.h === 112 && game.block.village ? 2.1 : HIGH, 0, hit.d, hit.tex, hit.u, sample(hit.lx, hit.ly), hit.side ? 0.82 : 1);
      }
      // 4. Crates: a front, and a top if you are tall enough to see it.
      for (const b of blocks) {
        const l = sample(b.lx, b.ly);
        upright(b.x, 0, h, LOW, 0, b.d0, b.open ? art.room.openDrawer : outdoor && b.c === "c" && game.block.home ? art.room.basin : (game.block.home ? art.room : art).side[b.c], b.u, l, b.side ? 0.82 : 1);
        if (EYE <= LOW) continue;
        const tex = b.bed ? art.room.blanket : outdoor && b.c === "c" && game.block.home ? art.room.pool : (game.block.home ? art.room : art).top[b.c],
          rise = (EYE - LOW) * focal;
        for (let y = Math.max(0, Math.ceil(horizon + rise / b.d1)); y < Math.min(h, Math.ceil(horizon + rise / b.d0)); y++) {
          const d = rise / Math.max(0.5, y - horizon),
            at = y * w + b.x;
          if (deep[at] < d) continue;
          deep[at] = d;
          const x = p.x + b.rx * d,
            z = p.y + b.ry * d;
          shine(at, b.x, y, tex, (((z % 1) * 64) | 0) * 64 + (((x % 1) * 64) | 0), sample(x, z), d, 1.1);
        }
      }
      for (const g of grilles) upright(g.x, 0, h, HIGH, 0, g.d, g.tex, g.u, sample(g.lx, g.ly), 1);

      // 5. Sprites. The depth buffer sorts them.
      const project = (at) => {
        const rx = at.x - p.x,
          ry = at.y - p.y;
        return { front: rx * dx + ry * dy, side: ry * dx - rx * dy };
      };
      const add = (at, tex, height, z = 0, flip = false, lit = 0) => {
        const { front, side } = project(at);
        if (front < 0.15) return;
        const scale = focal / front,
          high = height * scale,
          wide = (high * tex.w) / tex.h;
        const left = w / 2 + side * scale - wide / 2,
          up = horizon + (EYE - z) * scale - high,
          l = sample(at.x, at.y);
        const x1 = Math.min(w, Math.ceil(left + wide)),
          y1 = Math.min(h, Math.ceil(up + high));
        for (let x = Math.max(0, Math.ceil(left)); x < x1; x++) {
          let u = Math.min(tex.w - 1, (((x - left) / wide) * tex.w) | 0);
          if (flip) u = tex.w - 1 - u;
          for (let y = Math.max(0, Math.ceil(up)); y < y1; y++) {
            const a = y * w + x;
            if (deep[a] < front) continue;
            const i = Math.min(tex.h - 1, (((y - up) / high) * tex.h) | 0) * tex.w + u;
            if (tex.pixels[i] >>> 24 < 128) continue;
            deep[a] = front;
            if (lit) put(a, x, y, tex.pixels[i], lit, lit, lit);
            else shine(a, x, y, tex, i, l, front);
          }
        }
      };
      if (game.block.village) {
        if (game.ambulance) {
          const van=game.ambulance;
          this.drawCar(van,project,EYE,horizon,put,art.medical.ambulance[Math.floor(t*5)%2]);
          if (van.arrived) {
            const a=toward(van,p);
            add({x:van.x+Math.cos(a)*.78-Math.sin(a)*.83,y:van.y+Math.sin(a)*.78+Math.cos(a)*.83},art.medical.medic,1.02,0,false,1);
          }
        }
        for (const plaza of game.block.plazas) if (!game.block.ruins.has(plaza)) add(plaza,art.room.fountain[Math.floor(t*6)%3],1.12,LOW);
        for (const prop of game.block.props) {
          if (!prop.broken && away(p,prop)<22) add(prop,art.room[prop.kind],prop.height);
        }
        for(const wreck of game.wrecks){
          if(away(wreck,p)>24) continue;
          const age=game.townTime-wreck.start;
          if(wreck.helicopter) continue;
          wreck.crush=Math.min(1,age*7)*(.55+wreck.force*.45);
          this.drawCar(wreck,project,EYE,horizon,put,wreck.patrol?art.car.police[0]:art.car.traffic[wreck.color]);
        }
        for (const burst of game.bursts) {
          const age=game.clock-burst.start;
          for(let i=0;i<24;i++){
            const z=0.22+age*(2.6+i%5)-age*age*8;
            if(z<0) continue;
            const radius=age*(1+i%4);
            add({x:burst.x+radius*Math.cos(i*2.4),y:burst.y+radius*Math.sin(i*2.4)},art.fragments[i%4],0.09+i%3*0.06,z,false,1);
          }
        }
      } else if (game.block.hospital) {
        add({x:4.5,y:1.05},art.medical.panel,.52,.59,false,1);

        add({x:6.9,y:1.3},art.room.bouquet,.6);
        for (const [x,y,i] of [[4.5,8.02,0],[13.5,8.02,1],[7.5,11.1,2],[13.5,9.98,3],[4.5,15.95,4]]) {
          add({x,y},art.medical.signs[i],.32,.85,false,1);
        }
        add({x:8.45,y:13.45},art.medical.medic,1,0,false,1);
        add({x:7.5,y:12.45},art.room.bouquet,.38,LOW);
        for (const x of [1.65,17.25]) for(const y of [8.5,15.2]) add({x,y},art.room.flowers,.56);
        for (const x of [12.5,16.5]) add({x,y:12.5},art.citizen(x|0).front[0],.72,LOW,false,1);
      } else if (game.block.shop) {
        const shop = game.block.shop, goods = art.storefront(shop);
        add({x:5.5,y:2.68}, art.citizen(shop.id).front[0], 1.04,0,false,1);
        add({x:3.6,y:1.1}, goods.sign,0.44,0.67,false,1);
        for (const x of [3.5,4.5,6.5,7.5]) add({x,y:3.5},goods.goods,0.34,LOW);
        for (const x of [1.5,9.5]) add({x,y:1.5},art.room.bouquet,0.42,LOW);
      } else if (game.block.home && outdoor) {
        for (const x of [8.5, 16.5]) add({x,y:9.5}, art.room.fountain[Math.floor(t * 6) % 3], 1.12, LOW);
        for (const x of [2, 22.8, 5.5, 19.5])
          for (const y of [2, 9, 16]) add({x, y}, art.room.tree, 2.8);
        for (const x of [10.4, 14.6]) {
          for (const y of [3, 7, 12, 16.8]) add({x,y}, art.room.lantern, 1.24);
          for (let y=1.5; y<17; y++) {
            if (y>7 && y<12 || y===4.5 || y===14.5) continue;
            add({x, y}, art.room.flowers, 0.34);
          }
        }
        for (const x of [4.8, 7.5, 17.5, 20.2])
          for (const y of [3.5, 5.4, 13.5, 15.3]) add({x,y}, art.room.flowers, 0.44);
      } else if (game.block.floor === 2) {
        for (const x of [1.5, 7.5, 9.5, 23.5])
          add({x, y: 1.5}, art.room.bouquet, 0.36, LOW);
        for (const x of [17.5, 18.5, 19.5, 21.5, 22.5, 23.5])
          add({x, y: 17.5}, art.room.bouquet, 0.27, LOW);
      } else if (game.block.home) {
        add({x: 20.5, y: 15.5}, art.room.piano, 0.58, LOW);
        for (const x of [26.5, 30.5])
          for (const y of [1.5, 17.5]) add({x, y}, art.room.bouquet, 0.54, LOW);
        for (const x of [11.5, 13.5, 19.5, 21.5])
          add({x, y: x < 16 ? 4.5 : 3.5}, art.room.bread, 0.23, LOW);
        for (const gift of game.gifts)
          add({ x: gift === 'bread' ? 4.19 : 4.81, y: 3.65 }, art.room[gift], 0.21, LOW, false, 1);
        add(game.cake, art.room.cake[Number(game.cake.lit)], 0.36, LOW, false, 1);
        add({ x: 5.28, y: 3.36 }, art.room.jiwoo, 0.85 + Math.sin(t * 3) * 0.006, 0, false, 1);
      }
      if (game.splash?.block === game.block && game.clock < game.splash.until) {
        const f = game.splash;
        for (let i = 0; i < 8; i++) {
          const part = (game.clock * 1.5 + i / 8) % 1;
          const at = {x: f.x + (p.x-f.x)*0.38 + Math.sin(i*11)*0.18, y: f.y + (p.y-f.y)*0.38};
          add(at, f.action === 'fish' ? art.room.bread : art.props.coin, 0.052, 0.98 - part * 0.48, false, 1);
        }
      }
      for (const f of game.furniture) {
        if (p.seat?.fixture === f || away(p, f) > 12) continue;
        if (f.medical) {
          add(f,art.medical.gear[f.kind][Number(!!f.active)],f.height,0,false,1);
          continue;
        }
        const flow = f.runningUntil > game.clock ? 1 + (Math.floor(t * 9) % 2) : 0;
        const frame = f.kind === 'cabinet' ? Number(f.open) : flow;
        add(f, art.furniture[f.kind][frame], f.height, f.z || 0, false, game.daytime ? 0.97 : 0.57);
      }
      if (game.serving) {
        for (const table of game.tables) add(table, art.meal[0], 0.31, LOW, false, 1);
      }
      const direction = (a, at) => {
        const angle = wrap(a - toward(at, p));
        const view = Math.abs(angle) < 0.75 ? 'front' : Math.abs(angle) > 2.3 ? 'back' : 'side';
        return { view, flip: view === 'side' && angle > 0 };
      };
      if (game.block.hospital) for (const person of game.block.people) {
        if (away(p,person)<.35) continue;
        const {view,flip}=direction(person.a,person);
        const pose=person.wait>0?0:1+Math.floor(person.steps*4)%4;
        add(person,art.medical.people[person.role][view][pose],person.role==='doctor'?1.06:.99,0,flip,1);
      }
      if (game.block.village) {
        for (const x of [12.5,24.5,36.5]) add({x,y:1.08},art.highwaySign,.82,1.04,false,1);
        for (const vehicle of game.block.traffic) {
          if (vehicle.respawn || away(p,vehicle)>25) continue;
          if (vehicle.incident) {
            const {driver,officer,arrested}=vehicle.incident;
            const suspect=direction(toward(driver,officer),driver);
            const cop=direction(officer.a,officer);
            add(driver,art.citizen(vehicle.color)[suspect.view][0],arrested?.68:1,0,suspect.flip,1);
            add(officer,art.people.guard[cop.view][arrested?0:1+Math.floor(officer.moved*4)%4],1.08,0,cop.flip,1);
            add(officer,art.props.alarm,.18,1.1+Math.sin(t*6)*.02,false,1);
          }
          const {front,side}=project(vehicle);
          if (front< -1 || Math.abs(side)>front*w/(2*focal)+2) continue;
          this.drawCar(vehicle,project,EYE,horizon,put,art.car.traffic[vehicle.color]);
        }
        for (const cop of game.wanted?.patrols || []) {
          this.drawCar(cop,project,EYE,horizon,put,art.car.police[Math.floor(game.clock*4)%2]);
        }
        const car = game.car;
        if (!p.driving && away(p,car) > 0.25) {
          this.drawCar(car,project,EYE,horizon,put);
        }
        if (!game.block.ruins.has(game.block.garage)) add({x:12.5,y:43.92},art.garageSign,0.56,1.2,false,1);
      }
      if (game.block.village) for (const i of game.locals) {
        const d = away(p,i);
        if (d < 0.35 || d > 16) continue;
        if (i.down > 0) { add(i,art.fallenCitizen(i.id),0.32,0,false,1); continue; }
        const {view,flip} = direction(i.wait > 0 && d < 2 ? toward(i,p) : i.facing,i);
        const pose = i.wait > 0 ? 0 : 1 + Math.floor(i.steps*4)%4;
        add(i,art.citizen(i.id)[view][pose],0.94+(i.id%4)*0.035,pose%2*0.013,flip,1);
      }
      if (game.wanted) for (const o of game.wanted.officers) {
        if (o.down > 0) { add(o,art.downGuard,0.31,0,false,1); continue; }
        const {view,flip} = direction(o.a,o);
        const pose = 1 + Math.floor(o.moved * 4) % 4;
        add(o,art.people.guard[view][pose],1.08,0,flip,1);
        add(o,art.props.alarm,0.16,1.1 + Math.sin(t*6)*0.02,false,1);
      }
      const drawInmate = (i, friend) => {
        if (away(p, i) <= 0.45) return;
        if (!i.eating) {
          const { view, flip } = direction(i.moving ? i.facing : toward(i, p), i);
          const pose = i.moving ? 1 + (Math.floor((i.steps || 0) * 4) % 4) : 0;
          const bob = pose ? (pose % 2) * 0.018 : 0.005 * Math.sin(t * 2.6);
          add(i, (friend ? art.people.companion : art.resident(i.style).body)[view][pose], i.crouch ? 0.7 : 1, (i.z || 0) + bob, flip, game.daytime ? 1 : 0.81);
          return;
        }
        const meal = friend ? art.eating[1] : art.resident(i.style).meal;
        add(i, meal[(t + i.x * 0.3) & 1], 0.98, 0, false, 1);
      };
      for (const i of game.inmates) {
        const bed = game.sleepingAt(i);
        if (!bed) {
          if (i !== game.neighbor) drawInmate(i, false);
          continue;
        }
        // Layer the pillow and blanket along the bunk so they keep their depth from either side.
        const head = { x: bed.x, y: bed.y - 0.29 };
        const breath = Math.sin(t * 2 + bed.x + bed.y) * 0.008;
        add(head, i === game.neighbor ? art.sleepingHead : art.resident(i.style).head, 0.28, LOW, false, 0.84);
        for (let j = 0; j < 7; j++) {
          const trim = j === 0 ? (i === game.neighbor ? 1 : 0) : j < 4 ? 2 : 3;
          add({ x: bed.x, y: bed.y - 0.1 + j * 0.078 }, art.covers[trim],
            0.21 - j * 0.012 + (j < 4 ? breath : 0), LOW, false, 0.84);
        }
        add(head, art.sleepMark, 0.105, LOW + 0.35 + breath * 3, false, 1);
      }
      const buddy = game.buddy;
      if (!game.block.home && (buddy.detained || !buddy.waiting || game.daytime)) drawInmate(buddy, true);
      if (buddy.detained) add(buddy, art.props.alarm, 0.14, 1, false, 1);
      const towers = (game.block.towers || []).map(([x, y]) => ({ x, y }));
      for (const o of towers) add(o, art.tower, 4.2, 0, false, 0.9);
      const float = 0.3 + Math.sin(t * 2.4) * 0.04;
      for (const i of game.items) if (!i.taken) add(i, art.props[game.block.item.id], 0.26, float);
      if (game.evidence && !game.evidence.taken) add(game.evidence, art.props.evidence, 0.26, float);
      for (const coin of game.droppedCoins) {
        add({ x: coin.x - dx * 0.06, y: coin.y - dy * 0.06 }, art.props.coin, 0.15, 0.06 + Math.sin(t * 4 + coin.x) * 0.025, false, 1.3);
      }
      if (game.coin) add(game.coin, art.props.coin, 0.09, game.coin.z - 0.02);
      for (const c of game.cameras) add(c, c.on ? art.props.camera : art.props.cameraOff, 0.2, 0.96);
      for (const g of game.guards) {
        if (game.sleepingDog(g)) {
          add(g, art.sleepingDog, 0.24 + Math.sin(t * 3) * 0.006, 0, false, 1);
          add(g, art.sleepMark, 0.11, 0.27 + Math.sin(t * 3) * 0.02, false, 1);
          continue;
        }
        if (g.mode === 'down') {
          add(g, art.downGuard, 0.31, 0, false, 0.84);
          add(g, art.sleepMark, 0.12, 0.37 + Math.sin(t * 3) * 0.03, false, 1);
          if (g.key) add(g, art.props.key, 0.15, 0.23, false, 1);
          continue;
        }
        const set = art.people[g.kind === 'dog' ? 'dog' : g.key ? 'keyed' : 'guard'];
        const { view, flip } = direction(g.a, g);
        const dog = g.kind === 'dog';
        const cycle = t * (g.mode === 'chase' ? 2.8 : 1.55);
        const frame = !g.moved ? 0 : dog ? Math.floor(cycle * 2) % 2 : 1 + Math.floor(cycle * 4) % 4;
        const tall = dog ? 0.56 : 1.06;
        const bob = g.moved ? Math.abs(Math.sin(cycle * Math.PI * 2)) * 0.018 : 0;
        add(g, set[view][frame], tall, bob, flip);
        const mark = g.mode === 'chase' ? 'alarm' : g.mode === 'check' || g.alert > 0.25 ? 'doubt' : '';
        if (mark) add({ x: g.x - dx * 0.05, y: g.y - dy * 0.05 }, art.props[mark], 0.15, tall + 0.02 - (tall > 1 ? 0.04 : 0));
      }
      const parked=game.flight;
      if(game.block.village && parked?.landed && !parked.roof && away(p,parked)<32){
        // Convert street depth to inverse depth for the same mesh used on rooftops.
        for(let i=0;i<deep.length;i++)deep[i]=1/deep[i];
        const face=this.perspectiveFace(this.rasterizer(w,h,out,deep),w/2,horizon,focal);
        this.parkedHelicopter(parked,(x,y,z)=>{
          const {front,side}=project({x,y});
          return [side,EYE-z,front];
        },face);
      }
      this.ctx.putImageData(this.image, 0, 0);

      // 6. Light in the air: tower beams, and a torch shining in your face.
      const { ctx } = this;
      ctx.globalCompositeOperation = 'lighter';
      const spot = (at, z) => {
        const { front, side } = project(at);
        return front > 0.4 && { x: w / 2 + (side * focal) / front, y: horizon + ((EYE - z) * focal) / front, k: focal / front };
      };
      game.lights.forEach((l, i) => {
        const a = spot(towers[i], 2.95),
          b = spot(l, 0);
        if (!a || !b) return;
        const beam = ctx.createLinearGradient(a.x, a.y, b.x, b.y);
        beam.addColorStop(0, l.alert > 0.05 ? '#ff7a5266' : '#fff2c058');
        beam.addColorStop(1, '#fff2c00c');
        ctx.fillStyle = beam;
        ctx.beginPath();
        ctx.moveTo(a.x - 2, a.y);
        ctx.lineTo(b.x - b.k * 1.5, b.y);
        ctx.lineTo(b.x + b.k * 1.5, b.y);
        ctx.lineTo(a.x + 2, a.y);
        ctx.fill();
      });
      for (const g of game.guards) {
        if (g.mode === 'down' || (game.daytime && g.mode !== 'chase') || g.kind !== 'guard' || Math.abs(wrap(g.a - toward(g, p))) > 0.6 || !game.clear(p, g, p.crouch)) continue;
        const s = spot(g, 0.54);
        if (!s) continue;
        const r = Math.min(150, 26 + s.k * 0.32),
          x = s.x + s.k * 0.06;
        const flare = ctx.createRadialGradient(x, s.y, 1, x, s.y, r);
        const near = Math.max(0.25, 1 - away(g, p) / 9);
        flare.addColorStop(0, `rgba(255,244,205,${0.75 * near})`);
        flare.addColorStop(0.25, `rgba(255,214,130,${0.26 * near})`);
        flare.addColorStop(1, 'rgba(255,190,90,0)');
        ctx.fillStyle = flare;
        ctx.fillRect(0, 0, w, h);
      }
      ctx.globalCompositeOperation = 'source-over';
      if(game.block.village){

        const heli=game.wanted?.helicopter;
        if(heli){
          const s=spot(heli,2.86-heli.drop*2.4);
          if(s && s.k<175) this.airSupport(s.x,s.y,Math.min(1.45,s.k*.028));
        }
        for(const wreck of game.wrecks){
          if(away(wreck,p)>24) continue;
          const s=spot(wreck,0);
          if (wreck.helicopter && s && game.clear(p,wreck)) {
            const size=s.k*3.2;
            ctx.drawImage(this.airSupport(0,0,1,wreck),s.x-size/2,s.y-size*.53,size,size*.82);
          }
          if(s && game.townTime-wreck.start<3.6 && game.clear(p,wreck))
            this.collisionFX(s.x,s.y,Math.min(180,s.k),game.townTime-wreck.start,wreck.force);
        }
      }
      if (p.driving) {
        this.driverView(game.car);
        const patrols=[];
        for(const cop of game.wanted?.patrols || []){
          const {front,side}=project(cop);
          if(front<-.5 && Math.abs(side)<-front*.75 && game.clear(p,cop))
            patrols.push({gap:Math.max(5,-front/.6),offset:side/.6});
        }
        if(patrols.length) this.rearMirror({meters:game.wanted.patrols[0].moved/.6,offset:0,patrols});
      } else if (game.block.hospital && p.inTreatment) {
        ctx.drawImage(art.room.blanket.canvas,w*.21,h-45,w*.58,85);
        ctx.fillStyle='#b8dbdc';
        for(const x of [w*.2,w*.78]) ctx.fillRect(x,h-47,w*.025,47);
      } else if (p.meal) {
        const progress = 1 - p.meal / 1.6;
        const width = Math.round(Math.min(w * 0.66, h * 0.88));
        const height = Math.round(width * 42 / 76);
        const lift = Math.min(1, progress * 8, (1 - progress) * 8);
        const y = Math.round(h - (height + 6) * lift + Math.sin(progress * 19) * 2);
        ctx.drawImage(art.meal[Math.min(3, Math.floor(progress * 4))].canvas, Math.round((w - width) / 2), y, width, height);
      } else if (!game.block.home && !p.hidden && !p.bed && !p.seat)
        ctx.drawImage(
          (game.coins ? art.hand : art.empty).canvas,
          Math.round(Math.min(w * 0.6 + 40, w - 76) + fx.sway),
          Math.round(h - 60 + Math.abs(fx.bob) * 1.6 + (0.6 - fx.eye) * 40 + fx.reach * 30),
        );
    }

    cast(p, rx, ry, column, blocks, grilles) {
      const game = this.game;
      let x = Math.floor(p.x),
        y = Math.floor(p.y),
        side = 0;
      const ax = Math.abs(1 / rx),
        ay = Math.abs(1 / ry),
        sx = rx < 0 ? -1 : 1,
        sy = ry < 0 ? -1 : 1;
      let tx = (rx < 0 ? p.x - x : x + 1 - p.x) * ax,
        ty = (ry < 0 ? p.y - y : y + 1 - p.y) * ay,
        d = 0;
      for (let n = 0; n < 90; n++) {
        const c = game.cells[y]?.[x] ?? '#';
        const edge = () => {
          let u = side ? p.x + rx * d - x : p.y + ry * d - y;
          if (side ? ry < 0 : rx > 0) u = 1 - u;
          return 1 - Math.min(0.999, Math.max(0.001, u));
        };
        if (c === 'D') {
          // Doors sit in the middle of their cell and slide sideways.
          const door = game.doors.get(y * game.w + x);
          const t = door.flat ? (y + 0.5 - p.y) / ry : (x + 0.5 - p.x) / rx;
          const u = door.flat ? p.x + rx * t - x : p.y + ry * t - y;
          if (t > 0.02 && u >= 0 && u < 1 && u >= door.open * 0.92) {
            const hit = {
              d: t,
              u: u - door.open * 0.92,
              tex: door.manual ? art.cellGate : art.walls.door,
              side: door.flat ? 1 : 0,
              lx: door.flat ? x + u : x + 0.5 - sx * 0.6,
              ly: door.flat ? y + 0.5 - sy * 0.6 : y + u,
            };
            if (!door.manual) return hit;
            grilles.push({ x: column, ...hit });
          }
        } else if (n && bars.includes(c)) {
          const { flat, tall, tex } = this.planes.get(y * game.w + x);
          for (const [on, span] of [[1, flat], [0, tall]]) {
            if (!span) continue;
            const t = on ? (y + 0.5 - p.y) / ry : (x + 0.5 - p.x) / rx;
            const u = on ? p.x + rx * t - x : p.y + ry * t - y;
            if (t > 0.05 && u >= span[0] && u < span[1])
              grilles.push({ x: column, d: t, u, tex, lx: on ? x + u : x + 0.5 - sx * 0.1, ly: on ? y + 0.5 - sy * 0.1 : y + u });
          }
        } else if (low.includes(c) && (n || p.z >= LOW)) {
          const d0 = Math.max(0.05, d);
          blocks.push({
            x: column,
            open: c === 'c' && game.block.floor && game.drawers.has([game.block.floor,x,y].join('-')),
            bed: c === 'b' && (game.block.hospital && y<7 || game.block.floor === 2 && x > 8 && y < 4),
            c,
            d0,
            d1: Math.min(tx, ty),
            u: edge(),
            side,
            rx,
            ry,
            lx: p.x + rx * (d0 - 0.05),
            ly: p.y + ry * (d0 - 0.05),
          });
        } else if (n && walls.includes(c)) {
          const hx = p.x + rx * d,
            hy = p.y + ry * d;
          const from = side ? (sy > 0 ? 3 : 2) : sx > 0 ? 1 : 0;
          return {
            d: Math.max(d, 0.05),
            u: game.block.village && side && ry < 0 ? Math.min(0.999,Math.max(0,hx-x)) : game.block.home && !game.block.village && game.block.outdoor && y === 18 && x >= 6 && x <= 18 ? (hx - 6) / 13 : edge(),
            tex: game.block.home ? this.homeWall(x, y, p) : art.walls[this.skin(c, x, y, from)],
            side,
            lx: hx - (side ? 0 : sx * 0.07),
            ly: hy - (side ? sy * 0.07 : 0),
          };
        }
        if (tx < ty) {
          d = tx;
          tx += ax;
          x += sx;
          side = 0;
        } else {
          d = ty;
          ty += ay;
          y += sy;
          side = 1;
        }
      }
      return { d: 60, u: 0, tex: art.walls.plain, side: 0, lx: p.x, ly: p.y };
    }
    homeWall(x, y, p) {
      const { block, h } = this.game;
      if (block.hospital) {
        if (x===4 && y===16) return art.medical.exit;
        return ((y===0 || y===16) && x%4===2) || ((x===0 || x===18) && y%3===0) ? art.room.window : art.medical.wall;
      }
      if (block.gate && x + 0.5 === block.gate.x && y + 0.5 === block.gate.y) return art.room.gate;
      if (block.village) {
        if (!block.ruins.has(block.garage) && x>=10 && x<=14 && y>=42) return art.garageWall;
        const shop = block.buildings.get(y*this.game.w+x);
        if (!shop) return art.room.hedge;
        const offset = x + 0.5 - shop.x;
        if (shop.y === y+0.5 && Math.abs(offset) <= 1) return art.storefront(shop).entrance[offset+1];
        return art.storefront(shop).front[0];
      }
      if (block.outdoor) return y === h-1 && x >= 6 && x <= 18 ? art.room.mansion : art.room.hedge;
      if (block.entry && x + 0.5 === block.entry.x && y + 0.5 === block.entry.y) return art.room.door;
      if (block.shop) return y === 0 || (x % 2 && y === h-1) ? art.room.wall :
        y % 3 ? art.storefront(block.shop).display : art.room.window;
      const kind = this.game.houseWall(x,y);
      if (kind === 'stairs') return art.room.stairs[block.floor-1];
      const screen = ['sky','fish','game','film'].indexOf(kind);
      return screen < 0 ? art.room[kind] : art.room.screens[screen];
    }

    skin(c, x, y, from) {
      const { game } = this,
        out = game.block.outdoor;
      if (c === 'K') return 'shelf';
      if (c === 'P') return 'pillar';
      if (c === 'H') return 'locker';
      if (c === 'X') return out ? (game.cut === 1 ? 'fenceCut' : game.open ? 'fenceDead' : 'fence') : game.open ? 'open' : 'locked';
      if (c === 'T') {
        const s = game.switches.find((s) => Math.floor(s.x) === x && Math.floor(s.y) === y);
        return (out ? 'engine' : 'switch') + (s.done ? 'Off' : 'On');
      }
      return this.faces.get((y * game.w + x) * 4 + from) || 'plain';
    }

    // Caught: a torch in the eyes, and the face behind it.
    caught(kind, k, calm) {
      const { ctx, w, h } = this;
      const size = h * (0.8 + Math.min(1, k * 5) * 0.45),
        jolt = calm ? 0 : (1 - k) * 7;
      ctx.fillStyle = '#0a1024';
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(
        art.faces[kind].canvas,
        Math.round((w - size) / 2 + (Math.random() - 0.5) * jolt),
        Math.round((h - size) / 2 + (Math.random() - 0.5) * jolt),
        Math.round(size),
        Math.round(size),
      );
      const x = w * 0.72,
        y = h * 0.78,
        flare = ctx.createRadialGradient(x, y, 4, x, y, w * 0.6);
      flare.addColorStop(0, '#fffbe6');
      flare.addColorStop(0.14, '#ffe9a8cc');
      flare.addColorStop(1, '#ff9a3c00');
      ctx.fillStyle = flare;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = `rgba(3,5,14,${Math.max(0, k - 0.65) / 0.35})`;
      ctx.fillRect(0, 0, w, h);
    }
  }
  window.PrisonView = View;
})();
