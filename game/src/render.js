/* Canvas rendering: crystal walls with glowing edges, torchlight,
   dust motes, fog of war, the exit portal, minimap and HUD text. */
import { PALETTE } from './config.js';
import { formatTime } from './world.js';

export class Renderer {
  constructor(board, minimap) {
    this.board = board;
    this.ctx = board.getContext('2d');
    this.map = minimap;
    this.mapCtx = minimap.getContext('2d');
    this.motes = [];
    for (let i = 0; i < 70; i++) {
      this.motes.push({
        x: Math.random(), y: Math.random(),
        r: 0.8 + Math.random() * 1.9,
        drift: 0.004 + Math.random() * 0.012,
        phase: Math.random() * Math.PI * 2,
      });
    }
    this.hud = {};
    for (const id of ['h-level', 'h-time', 'h-steps', 'h-keys', 'h-crystals', 'h-score', 'h-exit', 'h-best', 'map-pct', 'objective-text']) {
      this.hud[id] = document.getElementById(id);
    }
  }

  layout(world) {
    const pad = 26;
    const cell = Math.min(
      (this.board.width - pad * 2) / world.maze.cols,
      (this.board.height - pad * 2) / world.maze.rows
    );
    return {
      cell,
      ox: (this.board.width - cell * world.maze.cols) / 2,
      oy: (this.board.height - cell * world.maze.rows) / 2,
    };
  }

  cellAt(world, px, py) {
    const view = this.layout(world);
    return {
      x: Math.floor((px - view.ox) / view.cell),
      y: Math.floor((py - view.oy) / view.cell),
    };
  }

  draw(world, now) {
    const ctx = this.ctx;
    const view = this.layout(world);
    ctx.save();
    ctx.clearRect(0, 0, this.board.width, this.board.height);
    const backdrop = ctx.createRadialGradient(
      this.board.width / 2, this.board.height / 2, 80,
      this.board.width / 2, this.board.height / 2, 620
    );
    backdrop.addColorStop(0, '#24104d');
    backdrop.addColorStop(1, '#0d0522');
    ctx.fillStyle = backdrop;
    ctx.fillRect(0, 0, this.board.width, this.board.height);

    if (now < world.shakeUntil) {
      const power = (world.shakeUntil - now) / 420;
      ctx.translate((Math.random() - 0.5) * 12 * power, (Math.random() - 0.5) * 12 * power);
    }

    this.drawFloors(world, view);
    this.drawItems(world, view, now);
    this.drawWalls(world, view);
    this.drawTorches(world, view, now);
    this.drawPlayer(world, view, now);
    this.drawFog(world, view);
    /* The portal ring and its EXIT label stay readable through fog. */
    this.drawExit(world, view, now);
    this.drawMotes(now);
    ctx.restore();
    this.drawMinimap(world, now);
    this.updateHud(world);
  }

  drawFloors(world, view) {
    const ctx = this.ctx;
    const { cell, ox, oy } = view;
    for (let y = 0; y < world.maze.rows; y++) {
      for (let x = 0; x < world.maze.cols; x++) {
        const explored = world.isExplored(x, y);
        const visible = world.isVisible(x, y);
        if (!explored) {
          ctx.fillStyle = '#0a0419';
        } else if (visible) {
          ctx.fillStyle = (x + y) % 2 === 0 ? PALETTE.floor : PALETTE.floorAlt;
        } else {
          ctx.fillStyle = PALETTE.exploredFloor;
        }
        ctx.fillRect(ox + x * cell, oy + y * cell, cell + 0.5, cell + 0.5);
        if (explored && visible) {
          ctx.fillStyle = 'rgba(179,136,255,0.07)';
          ctx.beginPath();
          ctx.arc(ox + (x + 0.5) * cell, oy + (y + 0.5) * cell, cell * 0.14, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    /* Start marker */
    const sx = ox + (world.start.x + 0.5) * cell;
    const sy = oy + (world.start.y + 0.5) * cell;
    ctx.strokeStyle = 'rgba(139,233,217,0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(sx, sy, cell * 0.3, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(139,233,217,0.8)';
    ctx.font = '700 ' + Math.max(9, cell * 0.24) + 'px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('START', sx, sy + cell * 0.52);
  }

  drawWalls(world, view) {
    const ctx = this.ctx;
    const { cell, ox, oy } = view;
    const segments = [];
    for (const c of world.maze.cells) {
      if (!world.isExplored(c.x, c.y)) continue;
      const x0 = ox + c.x * cell;
      const y0 = oy + c.y * cell;
      const dim = !world.isVisible(c.x, c.y);
      if (c.walls[0]) segments.push([x0, y0, x0 + cell, y0, dim]);
      if (c.walls[3]) segments.push([x0, y0, x0, y0 + cell, dim]);
      if (c.x === world.maze.cols - 1 && c.walls[1]) segments.push([x0 + cell, y0, x0 + cell, y0 + cell, dim]);
      if (c.y === world.maze.rows - 1 && c.walls[2]) segments.push([x0, y0 + cell, x0 + cell, y0 + cell, dim]);
    }
    ctx.lineCap = 'round';
    for (const pass of [0, 1, 2]) {
      for (const seg of segments) {
        const dim = seg[4];
        if (pass === 0) {
          ctx.strokeStyle = dim ? 'rgba(74,47,143,0.35)' : 'rgba(124,77,255,0.30)';
          ctx.lineWidth = Math.max(7, cell * 0.24);
          ctx.shadowBlur = 0;
        } else if (pass === 1) {
          ctx.strokeStyle = dim ? PALETTE.wallDim : PALETTE.wall;
          ctx.lineWidth = Math.max(3.5, cell * 0.13);
          ctx.shadowColor = '#9d6bff';
          ctx.shadowBlur = dim ? 0 : 9;
        } else {
          ctx.strokeStyle = dim ? 'rgba(167,143,224,0.5)' : PALETTE.wallCore;
          ctx.lineWidth = Math.max(1.4, cell * 0.045);
          ctx.shadowBlur = 0;
        }
        ctx.beginPath();
        ctx.moveTo(seg[0], seg[1]);
        ctx.lineTo(seg[2], seg[3]);
        ctx.stroke();
      }
    }
    ctx.shadowBlur = 0;
    /* Crystal shards sprouting at some wall corners. */
    for (const c of world.maze.cells) {
      if (!world.isVisible(c.x, c.y)) continue;
      const seed = (c.x * 73 + c.y * 149) % 11;
      if (seed !== 0 && seed !== 5) continue;
      const cx = ox + c.x * cell;
      const cy = oy + c.y * cell;
      const h = cell * (0.3 + (seed % 3) * 0.08);
      ctx.fillStyle = 'rgba(179,136,255,0.85)';
      ctx.beginPath();
      ctx.moveTo(cx - cell * 0.09, cy);
      ctx.lineTo(cx, cy - h);
      ctx.lineTo(cx + cell * 0.09, cy);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(128,222,234,0.75)';
      ctx.beginPath();
      ctx.moveTo(cx + cell * 0.05, cy);
      ctx.lineTo(cx + cell * 0.14, cy - h * 0.62);
      ctx.lineTo(cx + cell * 0.2, cy);
      ctx.closePath();
      ctx.fill();
    }
  }

  drawTorches(world, view, now) {
    const ctx = this.ctx;
    const { cell, ox, oy } = view;
    for (const torch of world.torches) {
      if (!world.isVisible(torch.x, torch.y)) continue;
      const cx = ox + (torch.x + 0.5) * cell;
      const cy = oy + (torch.y + 0.5) * cell;
      const flicker = 0.85 + Math.sin(now / 90 + torch.x * 3 + torch.y) * 0.15;
      const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, cell * 1.15 * flicker);
      glow.addColorStop(0, 'rgba(255,183,77,0.34)');
      glow.addColorStop(1, 'rgba(255,183,77,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, cy, cell * 1.15 * flicker, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffcc80';
      ctx.beginPath();
      ctx.ellipse(cx, cy - cell * 0.1, cell * 0.09, cell * 0.17 * flicker, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#8d6e63';
      ctx.lineWidth = Math.max(2, cell * 0.07);
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx, cy + cell * 0.26);
      ctx.stroke();
    }
  }

  drawItems(world, view, now) {
    const ctx = this.ctx;
    const { cell, ox, oy } = view;
    const centre = (item) => [ox + (item.x + 0.5) * cell, oy + (item.y + 0.5) * cell];

    for (const spike of world.spikes) {
      if (!world.isExplored(spike.x, spike.y)) continue;
      const [cx, cy] = centre(spike);
      const base = cy + cell * 0.3;
      ctx.fillStyle = spike.sprung ? '#7f5a5a' : '#cfd8dc';
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.moveTo(cx + i * cell * 0.24 - cell * 0.1, base);
        ctx.lineTo(cx + i * cell * 0.24, base - cell * 0.42);
        ctx.lineTo(cx + i * cell * 0.24 + cell * 0.1, base);
        ctx.closePath();
        ctx.fill();
      }
      if (!spike.sprung) {
        ctx.fillStyle = 'rgba(229,57,53,0.9)';
        ctx.beginPath();
        ctx.arc(cx, base - cell * 0.42, cell * 0.045, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    for (const crystal of world.crystals) {
      if (crystal.taken || !world.isExplored(crystal.x, crystal.y)) continue;
      const [cx, cy] = centre(crystal);
      const bob = Math.sin(now / 420 + crystal.x * 2 + crystal.y) * cell * 0.05;
      const s = cell * 0.24;
      ctx.save();
      ctx.shadowColor = '#26c6da';
      ctx.shadowBlur = 13;
      ctx.fillStyle = PALETTE.crystal;
      ctx.beginPath();
      ctx.moveTo(cx, cy - s + bob);
      ctx.lineTo(cx + s * 0.62, cy + bob);
      ctx.lineTo(cx, cy + s + bob);
      ctx.lineTo(cx - s * 0.62, cy + bob);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath();
      ctx.moveTo(cx, cy - s + bob);
      ctx.lineTo(cx + s * 0.3, cy + bob);
      ctx.lineTo(cx, cy + bob);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    for (const key of world.keys) {
      if (key.taken || !world.isExplored(key.x, key.y)) continue;
      const [cx, cy] = centre(key);
      const bob = Math.sin(now / 360 + key.x) * cell * 0.05;
      ctx.save();
      ctx.shadowColor = '#ffca28';
      ctx.shadowBlur = 15;
      ctx.strokeStyle = PALETTE.gold;
      ctx.fillStyle = PALETTE.gold;
      ctx.lineWidth = Math.max(3, cell * 0.1);
      ctx.beginPath();
      ctx.arc(cx - cell * 0.14, cy + bob, cell * 0.17, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx, cy + bob);
      ctx.lineTo(cx + cell * 0.32, cy + bob);
      ctx.stroke();
      ctx.fillRect(cx + cell * 0.18, cy + bob, cell * 0.08, cell * 0.18);
      ctx.fillRect(cx + cell * 0.3, cy + bob, cell * 0.08, cell * 0.24);
      ctx.restore();
    }

    this.drawExit(world, view, now);
  }

  drawExit(world, view, now) {
    const ctx = this.ctx;
    const { cell, ox, oy } = view;
    if (!world.isExplored(world.exit.x, world.exit.y)) return;
    const cx = ox + (world.exit.x + 0.5) * cell;
    const cy = oy + (world.exit.y + 0.5) * cell;
    const open = world.exitOpen;
    const colour = open ? PALETTE.portal : PALETTE.portalLocked;
    const pulse = 1 + Math.sin(now / 300) * 0.07;
    ctx.save();
    ctx.shadowColor = colour;
    ctx.shadowBlur = 22;
    ctx.strokeStyle = colour;
    ctx.lineWidth = Math.max(3.5, cell * 0.11);
    ctx.beginPath();
    ctx.ellipse(cx, cy - cell * 0.04, cell * 0.3 * pulse, cell * 0.4 * pulse, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = open ? 'rgba(105,240,174,0.30)' : 'rgba(255,183,77,0.20)';
    ctx.beginPath();
    ctx.ellipse(cx, cy - cell * 0.04, cell * 0.24 * pulse, cell * 0.34 * pulse, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    if (!open) {
      ctx.fillStyle = '#ffe0b2';
      const w = cell * 0.3;
      const h = cell * 0.24;
      ctx.fillRect(cx - w / 2, cy - h / 2, w, h);
      ctx.strokeStyle = '#ffe0b2';
      ctx.lineWidth = Math.max(2.5, cell * 0.07);
      ctx.beginPath();
      ctx.arc(cx, cy - h / 2, w * 0.34, Math.PI, 0);
      ctx.stroke();
      ctx.fillStyle = '#4e342e';
      ctx.beginPath();
      ctx.arc(cx, cy, cell * 0.05, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = colour;
    ctx.font = '800 ' + Math.max(10, cell * 0.27) + 'px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(open ? 'EXIT OPEN' : 'EXIT LOCKED', cx, cy + cell * 0.66);
    ctx.restore();
  }

  drawPlayer(world, view, now) {
    const ctx = this.ctx;
    const { cell, ox, oy } = view;
    const cx = ox + (world.player.px + 0.5) * cell;
    const cy = oy + (world.player.py + 0.5) * cell;
    const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, cell * 1.5);
    glow.addColorStop(0, 'rgba(255,241,118,0.42)');
    glow.addColorStop(1, 'rgba(255,241,118,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, cell * 1.5, 0, Math.PI * 2);
    ctx.fill();
    const bob = Math.sin(now / 240) * cell * 0.03;
    ctx.save();
    ctx.shadowColor = '#ffee58';
    ctx.shadowBlur = 16;
    ctx.fillStyle = '#fff9c4';
    ctx.beginPath();
    ctx.arc(cx, cy - cell * 0.16 + bob, cell * 0.17, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7c4dff';
    ctx.beginPath();
    ctx.moveTo(cx - cell * 0.22, cy + cell * 0.34);
    ctx.quadraticCurveTo(cx, cy - cell * 0.08 + bob, cx + cell * 0.22, cy + cell * 0.34);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffd54f';
    ctx.beginPath();
    ctx.arc(cx + cell * 0.24, cy + cell * 0.08 + bob, cell * 0.09, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawFog(world, view) {
    const ctx = this.ctx;
    const { cell, ox, oy } = view;
    for (let y = 0; y < world.maze.rows; y++) {
      for (let x = 0; x < world.maze.cols; x++) {
        const dx = x - world.player.x;
        const dy = y - world.player.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        let alpha = 0;
        if (!world.isExplored(x, y)) alpha = 0.9;
        else if (dist > 2.35) alpha = Math.min(0.34, 0.14 + (dist - 2.35) * 0.07);
        else if (dist > 1.8) alpha = (dist - 1.8) * 0.22;
        if (alpha <= 0.01) continue;
        ctx.fillStyle = 'rgba(6,2,18,' + alpha.toFixed(3) + ')';
        ctx.fillRect(ox + x * cell - 0.5, oy + y * cell - 0.5, cell + 1, cell + 1);
      }
    }
    const cx = ox + (world.player.px + 0.5) * cell;
    const cy = oy + (world.player.py + 0.5) * cell;
    const vignette = ctx.createRadialGradient(cx, cy, cell * 1.4, cx, cy, cell * 4.4);
    vignette.addColorStop(0, 'rgba(4,1,14,0)');
    vignette.addColorStop(1, 'rgba(4,1,14,0.30)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, this.board.width, this.board.height);
  }

  drawMotes(now) {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(225,210,255,0.55)';
    for (const mote of this.motes) {
      const x = ((mote.x + now * 0.000004 * mote.drift * 100) % 1) * this.board.width;
      const y = ((mote.y + Math.sin(now / 1600 + mote.phase) * 0.012) % 1) * this.board.height;
      ctx.beginPath();
      ctx.arc(x, y, mote.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawMinimap(world, now) {
    const ctx = this.mapCtx;
    const size = this.map.width;
    ctx.clearRect(0, 0, size, size);
    ctx.fillStyle = '#0d0620';
    ctx.fillRect(0, 0, size, size);
    const pad = 12;
    const cell = Math.min((size - pad * 2) / world.maze.cols, (size - pad * 2) / world.maze.rows);
    const ox = (size - cell * world.maze.cols) / 2;
    const oy = (size - cell * world.maze.rows) / 2;
    for (const c of world.maze.cells) {
      if (!world.isExplored(c.x, c.y)) continue;
      ctx.fillStyle = world.isVisible(c.x, c.y) ? '#3a2070' : '#241248';
      ctx.fillRect(ox + c.x * cell, oy + c.y * cell, cell, cell);
    }
    ctx.strokeStyle = '#9d6bff';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (const c of world.maze.cells) {
      if (!world.isExplored(c.x, c.y)) continue;
      const x0 = ox + c.x * cell;
      const y0 = oy + c.y * cell;
      if (c.walls[0]) { ctx.moveTo(x0, y0); ctx.lineTo(x0 + cell, y0); }
      if (c.walls[3]) { ctx.moveTo(x0, y0); ctx.lineTo(x0, y0 + cell); }
      if (c.x === world.maze.cols - 1 && c.walls[1]) { ctx.moveTo(x0 + cell, y0); ctx.lineTo(x0 + cell, y0 + cell); }
      if (c.y === world.maze.rows - 1 && c.walls[2]) { ctx.moveTo(x0, y0 + cell); ctx.lineTo(x0 + cell, y0 + cell); }
    }
    ctx.stroke();

    const dot = (x, y, colour, radius) => {
      ctx.fillStyle = colour;
      ctx.beginPath();
      ctx.arc(ox + (x + 0.5) * cell, oy + (y + 0.5) * cell, radius, 0, Math.PI * 2);
      ctx.fill();
    };
    for (const crystal of world.crystals) {
      if (!crystal.taken && world.isExplored(crystal.x, crystal.y)) dot(crystal.x, crystal.y, '#80deea', Math.max(2, cell * 0.16));
    }
    for (const key of world.keys) {
      if (!key.taken && world.isExplored(key.x, key.y)) dot(key.x, key.y, '#ffd54f', Math.max(3, cell * 0.26));
    }
    if (world.isExplored(world.exit.x, world.exit.y)) {
      const pulse = Math.max(3.5, cell * 0.3) * (1 + Math.sin(now / 300) * 0.15);
      dot(world.exit.x, world.exit.y, world.exitOpen ? '#69f0ae' : '#ffb74d', pulse);
    }
    dot(world.player.x, world.player.y, '#ffffff', Math.max(3.5, cell * 0.3));
    dot(world.player.x, world.player.y, '#ffee58', Math.max(2.4, cell * 0.2));
  }

  updateHud(world) {
    const h = this.hud;
    h['h-level'].textContent = (world.levelIndex + 1) + ' / 3';
    h['h-time'].textContent = formatTime(world.totalSeconds);
    h['h-steps'].textContent = String(world.steps);
    h['h-keys'].textContent = world.keysHeld + ' / ' + world.keys.length;
    h['h-crystals'].textContent = String(world.crystalsTaken);
    h['h-score'].textContent = String(world.score);
    const exitEl = h['h-exit'];
    exitEl.textContent = world.exitOpen ? 'OPEN' : 'LOCKED';
    exitEl.className = world.exitOpen ? 'open' : 'locked';
    h['h-best'].textContent = world.best ? formatTime(world.best) : '—';
    h['map-pct'].textContent = world.exploredPct + '% explored';
    const remaining = world.keys.length - world.keysHeld;
    h['objective-text'].textContent = world.exitOpen
      ? 'The portal is open. Reach the glowing EXIT ring to descend.'
      : 'Find ' + remaining + (remaining === 1 ? ' golden key' : ' golden keys') +
        ' to unlock the exit portal. Crystals are worth 100 points; spikes cost 5 seconds.';
  }
}
