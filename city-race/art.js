'use strict';
// Everything that is seen, painted once by code: cars, facades, signs, ground and faces.
(() => {
  const city = window.CityMap;
  const TURNS = 72; // headings a car is drawn in
  const hash = (a, b = 0) => {
    let h = (a * 374761393 + b * 668265263) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  function sheet(w, h, draw) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.ceil(w));
    c.height = Math.max(1, Math.ceil(h));
    const x = c.getContext('2d');
    x.imageSmoothingEnabled = false;
    draw?.(x, c.width, c.height);
    return c;
  }
  const box = (c, color, x, y, w, h) => ((c.fillStyle = color), c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)));
  const once = (make) => {
    const kept = new Map();
    return (...a) => {
      const key = a.join();
      if (!kept.has(key)) kept.set(key, make(...a));
      return kept.get(key);
    };
  };
  function shade(hex, k) {
    const n = parseInt(hex.slice(1), 16);
    const f = (v) => Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k)));
    return '#' + [n >> 16, (n >> 8) & 255, n & 255].map((v) => f(v).toString(16).padStart(2, '0')).join('');
  }

  // ---------- light ----------
  const glow = once((color, r) =>
    sheet(r * 2, r * 2, (c) => {
      const g = c.createRadialGradient(r, r, 0, r, r, r);
      g.addColorStop(0, color + 'c0');
      g.addColorStop(0.25, color + '60');
      g.addColorStop(0.6, color + '1c');
      g.addColorStop(1, color + '00');
      c.fillStyle = g;
      c.fillRect(0, 0, r * 2, r * 2);
    }),
  );
  // Two beams on wet asphalt, pointing right
  const beam = sheet(170, 90, (c) => {
    for (const y of [39, 51]) {
      const g = c.createLinearGradient(0, 0, 165, 0);
      g.addColorStop(0, '#fff2c890');
      g.addColorStop(0.35, '#ffe9b04a');
      g.addColorStop(1, '#ffe0a000');
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(0, y - 2);
      c.lineTo(165, y - 34);
      c.lineTo(165, y + 34);
      c.lineTo(0, y + 2);
      c.fill();
    }
  });

  // ---------- cars: thin slices stacked upwards ----------
  const paints = { red: '#e2202f', blue: '#2f6bff', white: '#e8ecf6', black: '#2a2c3c', gold: '#ffb52e', mint: '#2fd6a0', pink: '#ff5aa8', silver: '#a9b4cc', wine: '#7c2c44', teal: '#22707e', slate: '#4a5478', cream: '#d8c8a0' };
  const street = ['silver', 'wine', 'teal', 'slate', 'cream', 'white'];
  const shapes = {
    coupe: { cabin: [0.3, 0.72], tall: 9, wing: true },
    pebble: { cabin: [0.16, 0.74], tall: 10 },
    tofu: { cabin: [0.08, 0.82], tall: 14, full: true },
    sweet: { cabin: [0.3, 0.62], tall: 8, open: true },
    cloud: { cabin: [0.22, 0.66], tall: 9 },
    sedan: { cabin: [0.22, 0.72], tall: 10 },
    taxi: { cabin: [0.22, 0.72], tall: 10, lamp: '#ffe9a0' },
    van: { cabin: [0.05, 0.86], tall: 15, full: true },
    truck: { cabin: [0.74, 0.96], tall: 13, cargo: [0, 0.7, 20] },
    police: { cabin: [0.22, 0.72], tall: 10, police: true },
    yuri: { cabin: [0.28, 0.7], tall: 9, wing: true, stripe: '#3ae4ff' },
    hammer: { cabin: [0.5, 0.78], tall: 15, bed: true, stripe: '#ff9a2e' },
    zero: { cabin: [0.26, 0.68], tall: 8, wing: true, stripe: '#ff2f9e' },
    shady: { cabin: [0.05, 0.86], tall: 15, full: true },
  };
  const usual = { coupe: 'red', pebble: 'mint', tofu: 'white', sweet: 'silver', cloud: 'black', taxi: 'gold', police: 'white', yuri: 'white', hammer: 'wine', zero: 'black', shady: 'black', van: 'cream', truck: 'slate' };
  function slices(kind, l, w, paint) {
    const s = shapes[kind], color = paints[paint];
    const light = shade(color, 0.28), dark = shade(color, -0.35), deep = shade(color, -0.6);
    const list = [];
    const slice = (draw) => list.push(sheet(l, w, draw));
    const a = Math.round(l * s.cabin[0]), b = Math.round(l * s.cabin[1]);
    for (let z = 0; z < 2; z++)
      slice((c) => {
        box(c, '#0a0b14', 2, 1, l - 4, w - 2);
        for (const x of [4, l - 10]) box(c, '#1c1e2c', x, 0, 6, w);
      });
    for (let z = 0; z < 4; z++)
      slice((c) => {
        const tone = z === 0 ? deep : z === 1 ? dark : color;
        box(c, tone, 1, 0, l - 2, w);
        box(c, tone, 0, 2, l, w - 4);
        if (kind === 'police') box(c, '#161a2c', l * 0.3, 0, l * 0.36, w);
        if (z === 1 || z === 2) {
          for (const y of [1, w - 4]) {
            box(c, '#fff6cc', l - 1, y, 1, 3);
            box(c, '#ff2438', 0, y, 2, 3);
          }
          box(c, '#ff8a3a', 0, w / 2 - 1, 1, 2);
        }
        if (z === 3) {
          box(c, light, 2, 1, l - 4, 1);
          box(c, light, b + 1, 2, l - b - 3, w - 4);
          box(c, color, b + 2, 3, l - b - 5, w - 6);
          if (s.stripe) box(c, s.stripe, 1, w / 2 - 1, l - 2, 2);
          if (s.bed) box(c, '#0e0f1a', 2, 2, a - 3, w - 4);
        }
      });
    const roof = s.tall - 6;
    for (let z = 0; z < roof; z++)
      slice((c) => {
        const k = s.full ? 0 : Math.round(z * 0.7), side = s.full ? 0 : 2;
        const x1 = a + k, x2 = b - k * 1.4;
        if (s.open && z > 1) return;
        const top = z === roof - 1;
        if (top) {
          box(c, color, x1, side, x2 - x1, w - side * 2);
          box(c, light, x1 + 1, side + 1, x2 - x1 - 3, 1);
          if (s.stripe) box(c, s.stripe, x1, w / 2 - 1, x2 - x1, 2);
          if (kind === 'police') box(c, '#dfe5f4', x1 + 1, side, x2 - x1 - 2, w - side * 2);
        } else {
          box(c, s.full && z < 2 ? dark : '#0d1a33', x1, side, x2 - x1, w - side * 2);
          box(c, '#4f86c8', x2 - 2, side + 1, 2, w - side * 2 - 2);
          if (s.full) box(c, color, x1, side, (x2 - x1) * 0.62, w - side * 2);
        }
      });
    if (s.wing) slice((c) => box(c, light, 1, 0, 3, w)), slice((c) => box(c, color, 0, 0, 3, w));
    if (s.cargo) for (let z = 0; z < s.cargo[2] - 5; z++) list[z + 6] = sheet(l, w, (c) => (list[z + 6] && c.drawImage(list[z + 6], 0, 0), box(c, z === s.cargo[2] - 6 ? '#b8c2dc' : z % 5 ? '#7683a8' : '#5c688c', 0, 0, l * s.cargo[1], w)));
    if (s.lamp) for (let z = 0; z < 2; z++) slice((c) => box(c, s.lamp, l * 0.42, w / 2 - 3, 3, 6));
    if (s.police)
      for (let z = 0; z < 2; z++)
        slice((c) => {
          box(c, '#ff2b46', l * 0.44, 2, 3, w / 2 - 2);
          box(c, '#2f7bff', l * 0.44, w / 2, 3, w / 2 - 2);
        });
    return list;
  }
  const stack = once((kind, l, w, paint) => slices(kind, l, w, paint));
  const car = once((kind, l, w, paint, turn) => {
    const list = stack(kind, l, w, paint), size = Math.ceil(Math.hypot(l, w)) + 4;
    const c = sheet(size, size + list.length, (c) => {
      list.forEach((s, z) => {
        c.setTransform(1, 0, 0, 1, size / 2, size / 2 + list.length - z);
        c.rotate((turn / TURNS) * Math.PI * 2);
        c.drawImage(s, -l / 2, -w / 2);
      });
    });
    return { c, x: size / 2, y: size / 2 + list.length };
  });
  const carAt = (kind, model, paint, a) => car(kind, model.l, model.w, paint || usual[kind], ((Math.round((a / (Math.PI * 2)) * TURNS) % TURNS) + TURNS) % TURNS);

  // ---------- lettering for signs ----------
  function words(text, color, size) {
    const probe = sheet(1, 1).getContext('2d');
    probe.font = size + 'px ArcadePixel, monospace';
    const m = probe.measureText(text), w = Math.ceil(m.width),
      up = Math.ceil(m.actualBoundingBoxAscent), h = up + Math.ceil(m.actualBoundingBoxDescent);
    return sheet(w, h, (c) => {
      c.font = probe.font;
      c.textBaseline = 'alphabetic';
      c.fillStyle = '#fff';
      c.fillText(text, 0, up);
      const d = c.getImageData(0, 0, w, h), n = parseInt(color.slice(1), 16);
      for (let i = 0; i < d.data.length; i += 4) {
        d.data[i + 3] = d.data[i + 3] > 110 ? 255 : 0;
        d.data[i] = n >> 16;
        d.data[i + 1] = (n >> 8) & 255;
        d.data[i + 2] = n & 255;
      }
      c.putImageData(d, 0, 0);
    });
  }
  const NEON = ['#ff3d9a', '#3ae4ff', '#ffc65a', '#b45cff', '#ff5a4e', '#4dffb0'];
  const names = {
    neon: ['노래방', '오닉스', 'CLUB', '24시', '칵테일', '비디오', '당구장', '극장', 'HOTEL', '라디오', '전자랜드'],
    old: ['국수', '만두', '약국', '떡집', '이발관', '전당포', '철물점', '꽃집', '분식', '목욕탕'],
    port: ['냉동', '부두상회', '해운', '7번 창고', '밧줄', '정비'],
    hill: ['빵집', '책방', '의원'],
  };
  const lit = { tower: ['#ffd890', '#7fd8ff', '#ff9ac8'], block: ['#ffd890', '#ffb870'], shop: ['#ffc070', '#ffe2a0'], ware: ['#ffa850'], house: ['#ffd27a', '#ffe8b0'], garage: ['#ffd890'] };
  const wallOf = { tower: '#1c2148', block: '#2a2550', shop: '#3a2742', ware: '#22384a', house: '#3b3450', garage: '#4a2030', mast: '#30345c', box: '#8a4a34', ship: '#20304c', fountain: '#4a5078' };
  const boxes = ['#a84a34', '#2f6f8a', '#b8862e', '#3f7a58', '#74406e'];
  const tint = (s) => (s.style === 'box' ? boxes[s.seed % 5] : shade(wallOf[s.style] || '#2a2550', (hash(s.seed, 3) - 0.5) * 0.3));
  // What the building advertises, if anything
  const sign = once((id) => {
    const s = city.solids[id],
      d = city.district(s.x + s.w / 2, s.y + s.h / 2).id;
    if (s.style === 'garage') return { text: '차고', color: '#ff7063', wide: true };
    if (!['tower', 'shop', 'block', 'ware'].includes(s.style) || s.w < 40) return null;
    if (hash(s.seed, 9) < (s.style === 'shop' || s.style === 'tower' ? 0.12 : 0.45)) return null;
    const list = names[d];
    return { text: list[Math.floor(hash(s.seed, 5) * list.length)], color: NEON[Math.floor(hash(s.seed, 6) * NEON.length)], wide: s.style !== 'tower' || hash(s.seed, 7) < 0.4, crown: s.style === 'tower' && s.z > 74 };
  });
  // A wall seen from the front: w wide, z high. face: s south, e side
  const wall = once((id, face) => {
    const s = city.solids[id], w = face === 's' ? s.w : s.h, base = tint(s), color = shade(base, face === 's' ? 0.05 : -0.3);
    return sheet(w, s.z, (c, W, H) => {
      const g = c.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, color);
      g.addColorStop(1, shade(color, -0.45));
      c.fillStyle = g;
      c.fillRect(0, 0, W, H);
      const rnd = (x, y) => hash(s.seed + x * 31 + (face === 's' ? 0 : 977), y);
      if (s.style === 'box') {
        for (let x = 0; x < W; x += 4) box(c, shade(color, -0.25), x, 0, 1, H);
        for (let y = 0; y < H; y += 14) box(c, shade(color, 0.25), 0, y, W, 1), box(c, shade(color, -0.55), 0, y + 13, W, 1);
        return;
      }
      if (s.style === 'ware') {
        for (let x = 0; x < W; x += 5) box(c, shade(color, -0.2), x, 0, 1, H);
        for (let x = 18; x < W - 30; x += 58) box(c, '#101626', x, H - 20, 32, 20), box(c, rnd(x, 1) < 0.4 ? '#ffa850' : '#2c3c50', x + 2, H - 18, 28, rnd(x, 1) < 0.4 ? 18 : 3);
        box(c, shade(color, 0.3), 0, 0, W, 2);
      } else if (s.style === 'ship') {
        box(c, '#8c2438', 0, H * 0.7, W, H);
        for (let x = 10; x < W; x += 14) box(c, '#ffd890', x, H * 0.3, 4, 4);
      } else if (s.style === 'mast') {
        for (let y = 0; y < H; y += 12) box(c, y % 24 ? '#565c94' : '#ff4a5e', 0, y, W, 2);
        for (let x = 0; x < W; x += 14) box(c, '#6a70a8', x, 0, 2, H);
      } else {
        // Floors of windows, some of them awake
        const colors = lit[s.style] || lit.block, step = s.style === 'tower' ? 9 : 11, gap = s.style === 'tower' ? 7 : 12;
        const awake = s.style === 'tower' ? 0.42 : 0.5;
        for (let y = 5; y < H - 10; y += step)
          for (let x = 4; x < W - 5; x += gap) {
            const on = rnd(x, y) < awake;
            box(c, on ? colors[Math.floor(rnd(y, x) * colors.length)] : shade(color, -0.4), x, y, gap - 4, step - 5);
          }
        if (s.style !== 'house') {
          // The ground floor glows on to the pavement.
          box(c, '#0c0e1e', 0, H - 10, W, 10);
          for (let x = 3; x < W - 8; x += 15) if (rnd(x, 7) < 0.75) box(c, NEON[Math.floor(rnd(x, 8) * NEON.length)], x, H - 8, 11, 6), box(c, '#fff0d0', x + 1, H - 7, 9, 4);
        }
        box(c, shade(color, 0.35), 0, 0, W, 1);
      }
      const mark = face === 's' && sign(id);
      if (!mark) return;
      if (mark.wide) {
        const t = words(mark.text, '#fff8ec', 16), tw = Math.min(W - 6, t.width + 10), y = Math.max(1, H - 29);
        box(c, '#0a0a18', (W - tw) / 2 - 1, y - 1, tw + 2, 20);
        box(c, mark.color, (W - tw) / 2, y, tw, 18);
        box(c, shade(mark.color, -0.55), (W - tw) / 2 + 2, y + 2, tw - 4, 14);
        c.drawImage(t, (W - Math.min(tw - 6, t.width)) / 2, y + 2, Math.min(tw - 6, t.width), 14);
      } else {
        // One letter under the other
        const x = hash(s.seed, 8) < 0.5 ? 6 : W - 26;
        const list = [...mark.text], h = Math.min(H - 14, list.length * 19 + 4);
        box(c, '#0a0a18', x - 2, 4, 24, h);
        box(c, mark.color, x - 1, 5, 22, h - 2);
        box(c, '#140c24', x + 1, 7, 18, h - 6);
        list.forEach((ch, i) => c.drawImage(words(ch, mark.color, 16), x + 3, 9 + (i * (h - 8)) / list.length));
      }
    });
  });
  const roof = once((id) => {
    const s = city.solids[id], base = shade(tint(s), s.style === 'house' ? 0.1 : -0.15);
    return sheet(s.w, s.h, (c, W, H) => {
      const rnd = (k) => hash(s.seed, k + 40);
      if (s.style === 'house') {
        const tile = ['#7a3444', '#34507c', '#5c4a78', '#3e6460'][s.seed % 4];
        box(c, tile, 0, 0, W, H);
        for (let y = 0; y < H; y += 4) box(c, shade(tile, y < H / 2 ? -0.35 : -0.15), 0, y, W, 1);
        box(c, shade(tile, 0.3), 0, H / 2 - 1, W, 2);
        box(c, '#2a2438', W * 0.7, H * 0.2, 7, 8);
        return;
      }
      if (s.style === 'box') {
        const t = tint(s);
        box(c, shade(t, 0.08), 0, 0, W, H);
        for (let x = 0; x < W; x += 4) box(c, shade(t, -0.18), x, 1, 1, H - 2);
        return;
      }
      if (s.style === 'ware' || s.style === 'garage') {
        box(c, shade(base, 0.1), 0, 0, W, H);
        for (let x = 0; x < W; x += 6) box(c, shade(base, -0.2), x, 0, 1, H);
        box(c, shade(base, 0.3), 0, H / 2, W, 2);
        for (let x = 20; x < W - 20; x += 46) box(c, '#ffc06050', x, H * 0.25, 12, 8);
        if (s.style === 'garage') {
          const t = words('차고', '#ff7063', 32);
          c.drawImage(t, (W - t.width) / 2, H / 2 - 18);
        }
        return;
      }
      if (s.style === 'fountain') {
        box(c, '#4a5078', 0, 0, W, H);
        box(c, '#2f8ac8', 5, 5, W - 10, H - 10);
        box(c, '#a8ecff', W / 2 - 3, H / 2 - 3, 6, 6);
        return;
      }
      if (s.style === 'ship') {
        box(c, '#38486c', 0, 0, W, H);
        for (let x = 16; x < W * 0.72; x += 26) for (let y = 8; y < H - 14; y += 16) box(c, boxes[Math.floor(hash(x, y) * 5)], x, y, 23, 13);
        box(c, '#dfe5f4', W * 0.8, 10, W * 0.13, H - 20);
        box(c, '#ffd890', W * 0.8, 14, 3, H - 28);
        return;
      }
      box(c, base, 0, 0, W, H);
      c.strokeStyle = shade(base, 0.35);
      c.strokeRect(1.5, 1.5, W - 3, H - 3);
      c.strokeStyle = shade(base, -0.5);
      c.strokeRect(3.5, 3.5, W - 7, H - 7);
      const m = sign(id);
      if (m && s.style !== 'mast') {
        // A neon tube along the edge
        c.strokeStyle = shade(m.color, -0.15);
        c.lineWidth = 2;
        c.strokeRect(6, 6, W - 12, H - 12);
        c.lineWidth = 1;
        c.strokeStyle = m.color + '30';
        c.strokeRect(9.5, 9.5, W - 19, H - 19);
      }
      for (let i = 0; i < (W * H) / 900; i++) box(c, shade(base, rnd(i) < 0.5 ? -0.25 : 0.1), 5 + rnd(i + 100) * (W - 14), 5 + rnd(i + 200) * (H - 14), 3 + rnd(i) * 6, 2);
      if (s.style === 'mast') {
        for (let k = 8; k < W / 2; k += 9) (c.strokeStyle = k % 2 ? '#ff4a5e' : '#8a90c8'), c.strokeRect(k + 0.5, k + 0.5, W - k * 2, H - k * 2);
        box(c, '#ff5a70', W / 2 - 4, H / 2 - 4, 8, 8);
        return;
      }
      // Fans, a tank, a hatch
      const fans = Math.min(6, Math.floor((W * H) / 2600));
      for (let i = 0; i < fans; i++) {
        const x = 9 + rnd(i + 300) * (W - 32), y = 9 + rnd(i + 330) * (H - 28);
        box(c, '#0a0c1a', x + 2, y + 2, 15, 12);
        box(c, '#565e88', x, y, 15, 12);
        box(c, '#262b48', x + 2, y + 2, 11, 8);
        box(c, '#7a84b4', x + 6, y + 3, 3, 6);
      }
      if (s.style === 'tower' && W > 90 && H > 90 && rnd(1) < 0.4) {
        c.strokeStyle = '#ffc65a';
        c.lineWidth = 2;
        c.strokeRect(W / 2 - 22, H / 2 - 22, 44, 44);
        box(c, '#ffc65a', W / 2 - 9, H / 2 - 11, 4, 22);
        box(c, '#ffc65a', W / 2 + 5, H / 2 - 11, 4, 22);
        box(c, '#ffc65a', W / 2 - 9, H / 2 - 2, 18, 4);
      }
    });
  });
  // Large letters standing on the front edge of a tall roof
  const crown = once((id) => {
    const s = city.solids[id], m = sign(id);
    if (!m?.crown) return null;
    const t = words(m.text, m.color, 32);
    const w = Math.min(s.w, t.width + 12);
    return sheet(w, 38, (c, W) => {
      box(c, '#12142c', 0, 3, W, 32);
      box(c, m.color, 0, 3, W, 2);
      box(c, m.color, 0, 33, W, 2);
      const tw = Math.min(W - 8, t.width);
      c.globalAlpha = 0.35;
      c.drawImage(t, (W - tw) / 2 + 1, 7, tw, 26);
      c.globalAlpha = 1;
      c.drawImage(t, (W - tw) / 2, 6, tw, 26);
    });
  });
  const tree = once((r, k) =>
    sheet(r * 2 + 4, r * 2 + 8, (c) => {
      const greens = [['#10302e', '#1c4c40', '#2f6c50'], ['#3a1c3c', '#6a2c58', '#a04474']][k];
      greens.forEach((g, i) => {
        const q = r - i * 2.4;
        c.fillStyle = g;
        for (let y = -q; y <= q; y++) {
          const w = Math.sqrt(q * q - y * y) * (0.86 + 0.14 * hash(Math.round(y), r * 7 + i));
          c.fillRect(Math.round(r + 2 - w - i * 0.4), Math.round(r + 3 + y - i * 1.6), Math.round(w * 2), 1);
        }
      });
    }),
  );

  // ---------- the ground, in squares ----------
  const SIDE = 256;
  const pattern = (w, h, draw) => {
    const c = sheet(w, h, draw);
    return c.getContext('2d').createPattern(c, 'repeat');
  };
  const speck = (c, w, h, n, colors) => {
    for (let i = 0; i < n; i++) box(c, colors[i % colors.length], hash(i, 1) * w, hash(i, 2) * h, 1 + (i % 2), 1);
  };
  let mats = null;
  const materials = () =>
    (mats ||= {
      road: pattern(128, 128, (c) => {
        box(c, '#171a34', 0, 0, 128, 128);
        speck(c, 128, 128, 420, ['#1d2140', '#131529', '#20254a', '#161930']);
        for (let i = 0; i < 9; i++) box(c, '#252b5640', hash(i, 5) * 100, hash(i, 6) * 124, 26, 2);
      }),
      walk: pattern(16, 16, (c) => {
        box(c, '#2c2e54', 0, 0, 16, 16);
        box(c, '#24264a', 0, 0, 16, 1);
        box(c, '#24264a', 0, 8, 16, 1);
        box(c, '#24264a', 4, 0, 1, 8);
        box(c, '#24264a', 12, 8, 1, 8);
        box(c, '#34376262', 5, 2, 6, 5);
      }),
      tiles: pattern(24, 24, (c) => {
        box(c, '#33305c', 0, 0, 24, 24);
        box(c, '#3d396c', 0, 0, 12, 12);
        box(c, '#3d396c', 12, 12, 12, 12);
      }),
      grass: pattern(64, 64, (c) => {
        box(c, '#163238', 0, 0, 64, 64);
        speck(c, 64, 64, 260, ['#1d4042', '#122a32', '#24504a']);
      }),
      lot: pattern(64, 64, (c) => {
        box(c, '#262a42', 0, 0, 64, 64);
        speck(c, 64, 64, 130, ['#2d3250', '#20243a']);
        box(c, '#1e2238', 0, 63, 64, 1);
        box(c, '#1e2238', 63, 0, 1, 64);
      }),
      water: pattern(96, 96, (c) => {
        box(c, '#0c1a3e', 0, 0, 96, 96);
        for (let i = 0; i < 46; i++) box(c, ['#12275a', '#0a1532', '#1b3a78'][i % 3], hash(i, 11) * 90, hash(i, 12) * 96, 6 + hash(i, 13) * 14, 1);
      }),
    });
  const lampColor = { neon: '#ff7ab8', hill: '#ffd08a', port: '#ff9c4a', old: '#ffb060' };
  const lamps = [];
  for (const e of city.edges) {
    if (e.kind === 't') continue;
    const n = Math.max(1, Math.round(e.len / 170));
    for (let i = 0; i < n; i++) {
      const s = ((i + 0.5) / n) * e.len, side = (i + e.id) % 2 ? 1 : -1, off = (e.half + 6) * side;
      const x = e.dir === 'h' ? e.x1 + s : e.x1 + off, y = e.dir === 'h' ? e.y1 + off : e.y1 + s;
      lamps.push({ x, y, dx: e.dir === 'h' ? 0 : -side, dy: e.dir === 'h' ? -side : 0, color: lampColor[city.district(x, y).id] });
    }
  }
  function ground(cx, cy) {
    const m = materials();
    return sheet(SIDE, SIDE, (c) => {
      const X = cx * SIDE, Y = cy * SIDE;
      const seen = (x, y, w, h, pad = 0) => x < X + SIDE + pad && x + w > X - pad && y < Y + SIDE + pad && y + h > Y - pad;
      c.translate(-X, -Y);
      const fill = (p, x, y, w, h) => ((c.fillStyle = p), c.fillRect(x, y, w, h));
      fill(m.walk, X, Y, SIDE, SIDE);
      for (const p of city.parks) if (seen(p.x, p.y, p.w, p.h)) fill(m[p.kind], p.x, p.y, p.w, p.h);
      for (const s of city.solids) {
        if (s.style === 'edge' && seen(s.x, s.y, s.w, s.h)) fill(m.water, s.x, s.y, s.w, s.h);
        if ((s.style === 'water' || s.style === 'pond') && seen(s.x, s.y, s.w, s.h, 6)) box(c, '#4a5088', s.x - 4, s.y - 4, s.w + 8, s.h + 8), fill(m.water, s.x, s.y, s.w, s.h);
      }
      const rect = (e, pad = 0) => (e.dir === 'h' ? [e.x1, e.y1 - e.half - pad, e.len, e.half * 2 + pad * 2] : [e.x1 - e.half - pad, e.y1, e.half * 2 + pad * 2, e.len]);
      const roads = city.edges.filter((e) => seen(...rect(e, 8)));
      const knots = city.nodes.filter((n) => seen(n.x - n.hx, n.y - n.hy, n.hx * 2, n.hy * 2, 60));
      for (const e of roads) box(c, '#565c94', ...rect(e, 3));
      for (const n of knots) box(c, '#565c94', n.x - n.hx - 3, n.y - n.hy - 3, n.hx * 2 + 6, n.hy * 2 + 6);
      for (const e of roads) fill(m.road, ...rect(e));
      for (const n of knots) fill(m.road, n.x - n.hx, n.y - n.hy, n.hx * 2, n.hy * 2);
      // Paint on the road. u runs along it, v across.
      for (const e of roads) {
        const h = e.dir === 'h', a = h ? e.a.hx : e.a.hy, b = h ? e.b.hx : e.b.hy;
        const line = (color, u, v, l, w) => (h ? box(c, color, e.x1 + u, e.y1 + v, l, w) : box(c, color, e.x1 + v, e.y1 + u, w, l));
        const from = a + (e.a.light ? 22 : 6), to = e.len - b - (e.b.light ? 22 : 6);
        if (e.kind === '-') {
          for (let u = from; u < to; u += 34) line('#40467a', u, -1, 12, 2);
          continue;
        }
        line('#c8963c', from, -3, to - from, 2);
        line('#c8963c', from, 1, to - from, 2);
        for (let q = 1; q < e.lanes; q++) for (let u = from; u < to - 14; u += 36) for (const s of [-1, 1]) line('#8a92c4', u, s * 22 * q - 1, 14, 2);
        if (e.kind === '#') for (const s of [-1, 1]) line('#8a92c4', from, s * (e.half - 4) - 1, to - from, 1);
        for (const [n, u] of [[e.a, a], [e.b, e.len - b - 18]])
          if (n.light) for (let v = -e.half + 5; v < e.half - 6; v += 11) line('#a8b0dc', u + 3, v, 13, 6);
        if (e.a.light) line('#dfe5ff', a + 20, -e.half + 3, 3, e.half - 6);
        if (e.b.light) line('#dfe5ff', e.len - b - 23, 3, 3, e.half - 6);
        if (e.kind === 'b')
          for (const s of [-1, 1]) {
            const y = e.y1 + s * (e.half + 3) - 3;
            box(c, '#8a90c8', city.RIVER[0], y, city.RIVER[1] - city.RIVER[0], 6);
            box(c, '#c8cef4', city.RIVER[0], y, city.RIVER[1] - city.RIVER[0], 1);
            for (let x = city.RIVER[0]; x < city.RIVER[1]; x += 24) box(c, '#3c4274', x, y + 1, 3, 5);
          }
      }
      // Puddles and the colours that lie in them
      c.globalCompositeOperation = 'lighter';
      for (const s of city.solids) {
        if (s.z < 20 || !seen(s.x, s.y, s.w, s.h + 100, 10)) continue;
        const mark = sign(s.id), colors = lit[s.style] || [];
        for (let x = 4; x < s.w - 4; x += 7) {
          const r = hash(s.seed + x, 21);
          const color = mark && Math.abs(x - s.w / 2) < s.w * 0.3 ? mark.color : r < 0.5 ? colors[0] : null;
          if (!color) continue;
          const l = 26 + r * (mark ? 74 : 34), g = c.createLinearGradient(0, s.y + s.h, 0, s.y + s.h + l);
          g.addColorStop(0, color + (mark ? '66' : '3a'));
          g.addColorStop(1, color + '00');
          c.fillStyle = g;
          c.fillRect(s.x + x, s.y + s.h, 2 + Math.round(r * 4), l);
        }
      }
      for (const l of lamps) if (seen(l.x - 80, l.y - 80, 160, 160)) (c.globalAlpha = 0.5), c.drawImage(glow(l.color, 74), Math.round(l.x + l.dx * 20 - 74), Math.round(l.y + l.dy * 20 - 74)), (c.globalAlpha = 1);
      c.globalCompositeOperation = 'source-over';
    });
  }

  // ---------- faces ----------
  const people = {
    moran: { skin: '#e8b890', hair: '#c8ccd8', coat: '#2f7a5c', back: '#ffb060' },
    yuri: { skin: '#f4cfb4', hair: '#f4f6ff', coat: '#2a86c8', back: '#3ae4ff' },
    hammer: { skin: '#b87850', hair: '#3a2220', coat: '#d8702a', back: '#ff9a2e' },
    zero: { skin: '#1c1c2c', hair: '#101018', coat: '#22223a', back: '#ff2f9e' },
    haru: { skin: '#f0c09c', hair: '#3c2430', coat: '#d8283a', back: '#ff7063' },
  };
  function face(c, who, w = 48, h = 48) {
    const p = people[who];
    c.save();
    c.scale(w / 48, h / 48);
    const b = (color, x, y, bw, bh) => box(c, color, x, y, bw, bh);
    b('#12142e', 0, 0, 48, 48);
    for (let i = 0; i < 9; i++) b(p.back + (i % 2 ? '50' : '80'), 2 + i * 5, 6 + hash(i, who.length) * 18, 3, 40);
    for (let i = 0; i < 12; i++) b('#7fa8e060', hash(i, 71) * 48, hash(i, 72) * 40, 1, 6);
    // Shoulders, neck, head
    b('#0a0b18', 7, 36, 34, 12);
    b(p.coat, 8, 37, 32, 11);
    b(shade(p.coat, 0.25), 8, 37, 32, 1);
    b(shade(p.skin, -0.3), 20, 32, 8, 6);
    b(p.skin, 15, 14, 18, 19);
    b(p.skin, 17, 33, 14, 2);
    b(shade(p.skin, -0.18), 30, 16, 3, 16);
    if (who !== 'zero') {
      for (const x of [18, 27]) b('#1a1428', x, 22, 3, 4), b('#fff', x, 22, 1, 1);
      b(shade(p.skin, -0.4), 22, 26, 3, 2);
      b('#a03c44', 21, 30, 6, 1);
    }
    if (who === 'moran') {
      b(p.hair, 13, 9, 22, 7);
      b(p.hair, 13, 14, 3, 12);
      b(p.hair, 32, 14, 3, 12);
      b(p.hair, 19, 3, 10, 7);
      b('#ff5a78', 18, 8, 12, 1);
      for (const x of [16, 25]) (c.strokeStyle = '#4a3a50'), c.strokeRect(x + 0.5, 20.5, 6, 6);
      b('#4a3a50', 23, 22, 2, 1);
      b('#f4e8d0', 17, 38, 14, 10);
    } else if (who === 'yuri') {
      b(p.hair, 12, 8, 24, 8);
      b(p.hair, 11, 12, 5, 18);
      b(p.hair, 31, 12, 5, 12);
      b('#c4d0f0', 14, 15, 14, 2);
      b('#0e2a48', 13, 17, 22, 4);
      b('#3ae4ff', 14, 18, 20, 2);
      b('#fff', 12, 38, 24, 2);
    } else if (who === 'hammer') {
      b('#ffb52e', 12, 6, 24, 7);
      b('#d8862a', 10, 12, 28, 3);
      b(p.hair, 14, 26, 20, 11);
      b('#c87068', 21, 30, 6, 1);
      b(p.hair, 17, 19, 5, 2);
      b(p.hair, 26, 19, 5, 2);
      b('#ffe9a0', 12, 38, 4, 10);
      b('#ffe9a0', 32, 38, 4, 10);
    } else if (who === 'zero') {
      b('#0a0a14', 12, 7, 24, 27);
      b('#2c2c44', 13, 7, 22, 3);
      b('#14142a', 14, 17, 20, 9);
      b('#ff2f9e', 14, 19, 20, 4);
      b('#ffd0ec', 16, 20, 7, 1);
      b('#3a3a58', 18, 29, 12, 1);
      b('#ff2f9e', 22, 40, 4, 4);
    } else {
      b('#d8283a', 12, 6, 24, 8);
      b('#a01c30', 12, 12, 26, 3);
      b('#fff', 20, 7, 8, 4);
      b(p.hair, 12, 15, 4, 12);
      b(p.hair, 32, 15, 4, 8);
      b('#1c1e30', 10, 20, 4, 8);
      b('#ffc65a', 12, 28, 8, 1);
    }
    c.strokeStyle = p.back;
    c.strokeRect(0.5, 0.5, 47, 47);
    c.restore();
  }

  // The last bridge at sunrise
  function sunrise(c, full) {
    ['#2a2a5c', '#4c3a74', '#83487e', '#c25c78', '#f08468', '#ffb468', '#ffdf90'].forEach((s, i) => box(c, s, 0, i * 11, 150, 12));
    c.fillStyle = '#fff4c8';
    c.beginPath();
    c.arc(104, 50, 14, 0, 7);
    c.fill();
    for (let i = 0; i < 24; i++) {
      const h = (8 + hash(i, 90) * 28) * (Math.abs(i * 7 - 104) < 26 ? 0.4 : 1);
      box(c, i % 2 ? '#3a2c58' : '#4c3868', i * 7 - 4, 72 - h, 7, h);
      if (i % 3 === 0) box(c, '#ffd890', i * 7 - 2, 74 - h + 3, 2, 2);
    }
    box(c, '#7a4a78', 0, 72, 150, 28);
    for (let i = 0; i < 30; i++) box(c, i % 2 ? '#ffc890' : '#b46a80', 60 + hash(i, 4) * 76, 73 + i * 0.7, 4 + hash(i, 5) * 14, 1);
    c.fillStyle = '#2c2648';
    c.beginPath();
    c.moveTo(0, 86);
    c.lineTo(150, 78);
    c.lineTo(150, 100);
    c.lineTo(0, 100);
    c.fill();
    for (let i = 0; i < 9; i++) box(c, '#ffd890', 4 + i * 18, 92 - i * 0.9, 9, 1);
    for (let i = 0; i < 12; i++) box(c, '#5c5080', i * 14, 78 - i * 0.6, 2, 8);
    const s = car('coupe', 30, 14, full || 'red', 71);
    c.imageSmoothingEnabled = false;
    c.drawImage(s.c, 62 - s.x * 1.4, 87 - s.y * 1.4, s.c.width * 1.4, s.c.height * 1.4);
  }

  // A small map of the roads, drawn once
  const MINI = 0.1;
  const mini = () =>
    sheet(city.W * MINI, city.H * MINI, (c) => {
      box(c, '#0b0e24', 0, 0, city.W * MINI, city.H * MINI);
      for (const s of city.solids) if (s.style === 'water') box(c, '#12275a', s.x * MINI, s.y * MINI, s.w * MINI + 1, s.h * MINI + 1);
      for (const e of city.edges) {
        const w = { '#': 9, '-': 4 }[e.kind] || 6;
        const color = e.kind === '#' ? '#6a74b4' : e.kind === 't' ? '#3a5488' : '#4a5290';
        if (e.dir === 'h') box(c, color, e.x1 * MINI - w / 2, e.y1 * MINI - w / 2, e.len * MINI + w, w);
        else box(c, color, e.x1 * MINI - w / 2, e.y1 * MINI - w / 2, w, e.len * MINI + w);
      }
    });

  window.CityArt = { sheet, box, hash, shade, glow, beam, paints, street, usual, carAt, words, wall, roof, crown, sign, tree, ground, SIDE, lamps, lampColor, face, people, sunrise, mini: once(mini), MINI, once, NEON };
})();
