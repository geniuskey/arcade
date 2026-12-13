'use strict';

function createRenderer(canvas) {
  const background = document.createElement('canvas');
  const w = (background.width = canvas.width),
    h = (background.height = canvas.height);
  const screen = canvas.getContext('2d');
  let ctx = screen,
    cached;
  const px = (v) => Math.round(v * 32);
  const rect = (x, y, width, height, color) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, width, height);
  };
  function glow(x, y, r, color) {
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, r);
    gradient.addColorStop(0, color);
    gradient.addColorStop(1, 'transparent');
    rect(x - r, y - r, 2 * r, 2 * r, gradient);
  }
  function ellipse(x, y, rx, ry, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, 2 * Math.PI);
    ctx.fill();
  }

  const ink = '#060d21',
    steel = '#607ca2',
    ice = '#b8f7ff',
    mint = '#6fffc5',
    amber = '#ffb935',
    red = '#ff4357';

  function wall(x, y, map) {
    const sx = x * 32,
      sy = y * 32,
      below = map[y + 1]?.[x] === '#';
    ctx.save();
    ctx.translate(sx, sy);
    rect(0, 0, 32, 32, ink);
    rect(0, 1, 32, below ? 31 : 16, '#30476b');
    rect(0, 2, 32, below ? 30 : 14, '#1c2d4d');
    if (!below) {
      rect(0, 16, 32, 2, '#527099');
      rect(0, 20, 32, 9, '#233455');
      rect(0, 21, 15, 3, '#30476b');
      rect(16, 21, 16, 3, '#30476b');
      rect(0, 25, 7, 3, '#2c4062');
      rect(8, 25, 15, 3, '#2c4062');
      rect(24, 25, 8, 3, '#2c4062');
    }
    if (map[y][x - 1] !== '#') {
      rect(0, 0, 3, 32, ink);
      rect(3, 1, 2, below ? 31 : 17, '#4a658b');
    }
    if (map[y][x + 1] !== '#') {
      rect(29, 0, 3, 32, ink);
      rect(27, 1, 2, below ? 31 : 17, '#384f78');
    }
    if (y === 0 || y === 10) {
      rect(0, 6, 32, 5, '#0f1c37');
      rect(0, 6, 32, 1, '#39557d');
      rect(5, 4, 4, 9, '#405878');
      rect(6, 4, 1, 9, steel);
      if (x % 4 === 3) {
        rect(3, 13, 26, 9, ink);
        rect(5, 14, 22, 2, steel);
        rect(6, 17, 20, 3, ice);
        glow(16, 20, 22, '#56dcff77');
      }
    } else if (!x || x === 18) {
      rect(11, 0, 9, 32, ink);
      rect(13, 0, 5, 32, '#385278');
      rect(14, 0, 1, 32, steel);
      rect(10, 9, 11, 5, '#48618a');
      rect(10, 9, 11, 1, steel);
    } else {
      rect(6, 5, 20, 7, '#15233e');
      rect(7, 6, 18, 6, '#293d60');
      rect(8, 7, 2, 2, steel);
      rect(22, 7, 2, 2, steel);
    }
    ctx.restore();
  }

  function furniture(t) {
    if (t === '=') {
      rect(0, 4, 32, 26, '#09122988');
      for (let i = 2; i < 32; i += 8) {
        rect(i - 1, 3, 6, 26, ink);
        rect(i, 3, 3, 26, '#435f86');
        rect(i, 3, 1, 25, '#94acc8');
      }
      for (const y of [2, 25]) {
        rect(0, y, 32, 5, ink);
        rect(0, y, 32, 1, '#94acc8');
        rect(0, y + 1, 32, 2, '#40597c');
      }
    } else if (t === 'b') {
      rect(3, -1, 26, 32, ink);
      rect(5, 1, 22, 26, '#487093');
      rect(5, 1, 22, 10, '#93afc2');
      rect(8, 1, 16, 7, '#e0dedd');
      rect(8, 7, 16, 2, '#b5bfcd');
      rect(5, 11, 22, 2, '#7fadc0');
      rect(8, 15, 2, 11, '#557fa0');
      rect(24, 12, 3, 15, '#355175');
      rect(2, 24, 28, 4, ink);
      rect(2, 24, 28, 1, steel);
    } else if (t === 'c') {
      rect(1, 0, 30, 31, ink);
      rect(3, 1, 26, 20, '#95603d');
      rect(3, 1, 26, 2, '#d69656');
      rect(5, 4, 22, 14, '#573731');
      for (let i = 6; i < 26; i += 5) rect(i, 4, 4, 14, '#714334');
      for (let i = 0; i < 7; i++) rect(5 + i * 3, 16 - i * 2, 5, 3, '#ac6b3c');
      rect(3, 22, 26, 6, '#613834');
      for (const x of [4, 25]) {
        rect(x, 2, 2, 2, '#f1b66c');
        rect(x, 17, 2, 2, '#e6a365');
        rect(x, 22, 3, 6, '#955532');
      }
    }
  }

  function build(game) {
    ctx = background.getContext('2d');
    const map = game.level.map;
    let seed = 33;
    const random = (n) => {
      seed = (seed * 16807) % 2147483647;
      return seed % n;
    };
    const floor = ['#354666', '#29475b', '#254950'][game.index];
    rect(0, 0, w, h, floor);
    for (let y = 0; y < 11; y++)
      for (let x = 0; x < 19; x++) {
        const a = x * 32,
          b = y * 32;
        rect(a, b, 32, 32, random(2) ? '#06153914' : '#708dc209');
        rect(a, b, 32, 1, '#14213b66');
        rect(a, b, 1, 32, '#14213b66');
        rect(a + 1, b + 1, 31, 1, '#b5e8ff12');
        for (let j = 0; j < 18; j++)
          rect(a + random(30), b + random(31), random(3) + 1, 1, random(2) ? '#85adc221' : '#040e2429');
        if (game.index === 2) {
          for (let i = 0; i < 10; i++) rect(a + random(30), b + random(30), 2, 3, '#57967a55');
        } else if (random(10) === 2) {
          rect(a + 7, b + 10, 18, 12, '#506282');
          rect(a + 8, b + 10, 17, 11, '#213450');
          for (let i = 10; i < 24; i += 3) rect(a + i, b + 12, 2, 7, '#101f39');
        }
      }
    for (const y of [4, 7])
      for (let x = 33; x < w - 32; x += 16) rect(x, y * 32 + (y === 4 ? 2 : -4), 11, 2, '#efbb6966');
    for (let y = 0; y < 11; y++)
      for (let x = 0; x < 19; x++) {
        if (!game.solid(x, y)) continue;
        rect(x * 32 + 3, y * 32 + 9, 32, 31, '#07122d55');
        rect(x * 32, y * 32 + 5, 32, 30, '#07122d55');
      }
    map.forEach((row, y) =>
      [...row].forEach((t, x) => {
        if (t === '#') wall(x, y, map);
        else if ('=bc'.includes(t)) {
          ctx.save();
          ctx.translate(x * 32, y * 32);
          furniture(t);
          ctx.restore();
        }
      }),
    );
    for (let x = 3; x < 19; x += 4) {
      glow(x * 32 + 16, 31, 88, '#3fbeff36');
      glow(x * 32 + 16, h - 20, 85, '#3fbeff2b');
    }
    const vignette = ctx.createRadialGradient(w / 2, h / 2, 110, w / 2, h / 2, 348);
    vignette.addColorStop(0, 'transparent');
    vignette.addColorStop(1, '#01061980');
    rect(0, 0, w, h, vignette);
    ctx = screen;
  }

  function door(game) {
    const open = !game.targets.length,
      c = open ? mint : red;
    ctx.save();
    ctx.translate(px(game.exit.x), px(game.exit.y));
    rect(-18, -22, 36, 38, ink);
    rect(-16, -19, 32, 35, open ? '#287d6b' : '#1d2a44');
    for (const x of [-16, 12]) rect(x, -18, 4, 34, '#536883');
    if (!open) {
      for (let x = -10; x < 12; x += 6) rect(x, -16, 3, 32, steel);
      rect(-12, -4, 24, 4, ink);
      rect(-6, -6, 12, 11, ink);
      rect(-4, -4, 8, 7, c);
      rect(-1, -3, 2, 4, ink);
    } else {
      for (let i = 0; i < 4; i++) rect(-2 - i * 2, -9 + i * 2, 4 + i * 4, 2, mint);
      rect(-3, -1, 6, 8, mint);
    }
    rect(-13, -24, 26, 6, ink);
    rect(-11, -23, 22, 4, c);
    glow(0, -18, 28, c + '69');
    glow(0, 6, 38, c + (open ? '88' : '22'));
    ctx.restore();
  }

  function item(i, t, occupied) {
    ctx.save();
    ctx.translate(px(i.x), px(i.y));
    if (i.type === 'L') {
      rect(-13, -18, 26, 33, ink);
      rect(-11, -16, 22, 28, '#226780');
      rect(-11, -16, 22, 2, '#69c8cf');
      rect(-9, -12, 18, 22, '#113557');
      rect(-8, -11, 16, 20, occupied ? '#061632' : '#235478');
      for (let y = -9; y <= -3; y += 3) rect(-5, y, 10, 1, '#081e36');
      rect(4, 1, 2, 5, ice);
      if (occupied) {
        rect(-5, -5, 3, 2, ice);
        rect(2, -5, 3, 2, ice);
      }
    } else if (i.type === 'T') {
      const color = i.done ? '#536681' : mint;
      rect(-14, -14, 28, 28, ink);
      rect(-12, -12, 24, 24, steel);
      rect(-10, -10, 20, 14, ink);
      rect(-8, -8, 16, 10, color);
      rect(-11, 6, 22, 4, '#132847');
      for (let x = -8; x < 8; x += 4) rect(x, 7, 2, 2, color);
      if (!i.done) glow(0, -4, 27, '#41ffbd75');
    } else if (!i.done) {
      ellipse(0, 9, 10, 3, '#00081c88');
      ctx.translate(0, Math.round(Math.sin(t * 4 + i.x) * 2) - 2);
      if (i.type === '*') {
        glow(0, 0, 26, '#ffb33085');
        const rows = [1, 2, 2, 6, 5, 4, 3, 4, 4];
        rows.forEach((n, k) => rect(-n * 2, k * 2 - 9, n * 4, 2, k < 4 ? '#ffef73' : amber));
        rect(-4, 6, 8, 3, '#714030');
        rect(-3, -2, 2, 4, ink);
        rect(1, -2, 2, 4, ink);
      } else if (cached === 2) {
        glow(0, 0, 26, '#61fcff91');
        rect(-12, -6, 12, 12, ice);
        rect(-9, -3, 6, 6, '#177db5');
        rect(0, -2, 12, 4, ice);
        rect(8, 1, 4, 6, ice);
        rect(3, 1, 3, 4, ice);
      } else {
        glow(0, 0, 27, '#24dfffab');
        rect(-12, -8, 24, 18, ink);
        rect(-10, -6, 20, 14, '#50e6ff');
        rect(-10, -6, 20, 2, '#e9fffe');
        rect(-10, -3, 20, 3, '#174973');
        rect(-8, 2, 6, 4, '#f6fffa');
        rect(0, 2, 7, 2, '#1382b3');
      }
    }
    ctx.restore();
  }

  function beam(g, game) {
    const length = game.range(g),
      half = game.cone(g),
      color = g.mode === 'chase' ? '#ff3344' : '#ffcf68';
    ctx.beginPath();
    ctx.moveTo(g.x * 32, g.y * 32);
    for (let i = 0; i <= 64; i++) {
      const a = g.angle - half + (2 * half * i) / 64,
        dx = Math.cos(a),
        dy = Math.sin(a);
      const d = game.ray(g.x, g.y, dx, dy, length);
      ctx.lineTo((g.x + dx * d) * 32, (g.y + dy * d) * 32);
    }
    ctx.closePath();
    const grad = ctx.createRadialGradient(g.x * 32, g.y * 32, 0, g.x * 32, g.y * 32, length * 32);
    grad.addColorStop(0, color + '99');
    grad.addColorStop(1, color + '3b');
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.strokeStyle = color + '77';
    ctx.stroke();
  }

  function character(person, guard) {
    const suit = guard ? '#3675ce' : '#ff741c',
      light = guard ? '#76baff' : '#ffbf4b',
      dark = guard ? '#1d3d89' : '#b93216';
    const feet = Math.round(Math.sin(person.stride) * 2);
    ctx.save();
    ctx.translate(px(person.x), px(person.y));
    ellipse(0, 9, 13, 5, '#040a1b99');
    ctx.scale(guard ? (Math.cos(person.angle) < 0 ? -1 : 1) : person.facing, 1);
    for (const side of [-1, 1]) {
      const x = side * 5,
        y = feet * side;
      rect(x - 4, 4 + y, 8, 9, ink);
      rect(x - 2, 3 + y, 5, 6, dark);
      rect(x - 2, 10 + y, 5, 1, '#465281');
    }
    ctx.translate(0, -Math.abs(feet));
    rect(-10, -6, 20, 14, ink);
    rect(-8, -5, 16, 11, suit);
    rect(-8, -5, 14, 3, light);
    rect(-3, -3, 3, 10, dark);
    rect(3, 0, 4, 3, guard ? amber : '#fff0c4');
    if (guard) rect(-8, 4, 16, 3, ink);
    rect(-12, -3 - feet, 9, 11, ink);
    rect(-10, -2 - feet, 5, 5, suit);
    rect(-10, 3 - feet, 5, 3, '#ffb076');
    rect(-10, -18, 20, 13, ink);
    rect(-8, -20, 16, 17, ink);
    rect(-7, -16, 15, 10, '#ffa467');
    rect(0, -14, 8, 7, '#ffd090');
    rect(-5, -8, 10, 3, '#d36b3e');
    rect(4, -13, 2, 5, ink);
    rect(-8, -16, 7, 6, '#331d2c');
    rect(-8, -18, 16, 5, '#342038');
    rect(-8, -18, 9, 2, '#73404c');
    rect(-6, -11, 3, 3, '#ffb57b');
    if (guard) {
      rect(-11, -21, 21, 8, ink);
      rect(-9, -20, 17, 5, suit);
      rect(-6, -20, 14, 1, light);
      rect(-7, -16, 20, 3, ink);
      rect(2, -19, 4, 4, amber);
    } else {
      rect(-4, -22, 8, 5, ink);
      rect(4, -19, 7, 5, ink);
      rect(-11, -17, 5, 5, ink);
      rect(-5, -19, 7, 2, '#68404c');
    }
    ctx.restore();
  }

  function meter(x, y, value, color) {
    rect(x - 14, y, 28, 5, ink);
    rect(x - 13, y + 1, Math.ceil(26 * value), 3, color);
  }

  function draw(game) {
    if (cached !== game.index) {
      cached = game.index;
      build(game);
    }
    ctx.save();
    if (game.shake > 0) ctx.translate(Math.round(Math.random() * 6 - 3), Math.round(Math.random() * 6 - 3));
    ctx.drawImage(background, 0, 0);
    const p = game.player,
      x = px(p.x),
      y = px(p.y),
      t = game.clock;
    door(game);
    for (const i of game.items) item(i, t, i === p.hidden);
    for (const g of game.guards) beam(g, game);
    for (const light of game.lights) {
      const lx = px(light.x),
        ly = px(light.y);
      ellipse(lx, ly, 46, 46, '#fff8ce36');
      ctx.strokeStyle = '#fff8b999';
      ctx.stroke();
      glow(lx, ly, 47, '#fff2a59a');
    }
    for (const g of game.guards) {
      character(g, true);
      if (g.alert > 0) {
        const a = px(g.x),
          b = px(g.y) - 30;
        meter(a, b, g.alert, g.mode === 'chase' ? red : amber);
        if (g.mode === 'chase') {
          rect(a - 2, b - 13, 4, 7, red);
          rect(a - 2, b - 4, 4, 3, red);
        }
      }
    }
    if (!p.hidden && !(game.respawn > 0)) {
      glow(x, y, 32, '#ff903532');
      character(p, false);
    }
    const near = game.nearby;
    if (p.cooldown > 0) meter(x, y + 15, 1 - p.cooldown / 2.6, ice);
    if (game.danger > 0) meter(x, y - 32, game.danger, red);
    else if (near?.type === 'T' && !p.hidden) {
      rect(x - 30, y - 37, 60, 11, ink);
      rect(x - 27, y - 35, 54, 7, '#693747');
      rect(x - 10, y - 35, 21, 7, mint);
      rect(x + Math.round(Math.sin(t * 3.6) * 26) - 1, y - 38, 3, 13, 'white');
    } else if (!game.respawn) {
      const top = y - 35 + Math.round(Math.sin(t * 5) * 1.5);
      for (let i = 0; i < 3; i++) rect(x - 6 + i * 2, top + 2 * i, 12 - i * 4, 2, p.hidden ? ice : amber);
    }
    for (const f of game.particles) {
      ctx.globalAlpha = Math.min(1, f.life * 5);
      rect(px(f.x) - 2, px(f.y) - 2, 4, 4, f.color);
    }
    ctx.globalAlpha = 1;
    if (game.shake) rect(0, 0, w, h, '#ff1e3933');
    ctx.restore();
  }
  return draw;
}
