// Ember Clash — stage.js
// The arena: a wooden rooftop dojo at sunset. Everything is drawn in code
// (gradient sky, low sun, distant torii gate, paper lanterns, plank floor)
// so the stage never fights the fighters for attention: warm dark tones
// behind them, bright floor line under them.

export function drawStage(ctx, t, W, H) {
  // Sky: deep dusk purple at the top, ember orange at the horizon.
  const sky = ctx.createLinearGradient(0, 0, 0, 620);
  sky.addColorStop(0, '#1b1035');
  sky.addColorStop(0.45, '#57244a');
  sky.addColorStop(0.75, '#b34a2e');
  sky.addColorStop(1, '#e07b39');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, 620);

  // Low sun with a soft halo.
  const sunX = 640, sunY = 430;
  const halo = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 190);
  halo.addColorStop(0, 'rgba(255, 214, 130, 0.85)');
  halo.addColorStop(0.35, 'rgba(255, 150, 80, 0.35)');
  halo.addColorStop(1, 'rgba(255, 150, 80, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(sunX - 200, sunY - 200, 400, 400);
  ctx.fillStyle = '#ffd682';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 58, 0, Math.PI * 2);
  ctx.fill();

  // Distant rooftops and a torii gate, dark silhouettes.
  ctx.fillStyle = '#2a1638';
  ctx.fillRect(0, 500, 200, 120);
  ctx.fillRect(180, 520, 160, 100);
  ctx.fillRect(1080, 505, 200, 115);
  ctx.fillRect(940, 525, 150, 95);
  // Torii gate behind the sun.
  ctx.fillStyle = '#1d0f2a';
  ctx.fillRect(596, 330, 88, 14);
  ctx.fillRect(588, 352, 104, 10);
  ctx.fillRect(606, 360, 12, 130);
  ctx.fillRect(662, 360, 12, 130);
  ctx.fillStyle = '#241335';
  ctx.fillRect(600, 344, 80, 8);

  // Paper lanterns swaying gently on either side.
  drawLantern(ctx, 150, 300 + Math.sin(t * 0.02) * 4, '#ff5d3a');
  drawLantern(ctx, 1130, 296 + Math.cos(t * 0.017) * 4, '#ffb03a');
  drawLantern(ctx, 90, 360 + Math.sin(t * 0.013 + 2) * 5, '#ff8a5c');
  drawLantern(ctx, 1190, 356 + Math.cos(t * 0.015 + 1) * 5, '#ff5d3a');

  // Drifting embers in the air.
  ctx.fillStyle = 'rgba(255, 170, 90, 0.7)';
  for (let i = 0; i < 26; i++) {
    const ex = (i * 173 + t * 0.35) % 1300 - 10;
    const ey = 120 + ((i * 97) % 420) - ((t * 0.22 + i * 31) % 60);
    ctx.globalAlpha = 0.25 + 0.45 * Math.abs(Math.sin(i + t * 0.03));
    ctx.fillRect(ex, ey, 3, 3);
  }
  ctx.globalAlpha = 1;

  // Wooden floor: planks with a warm edge where the light hits.
  const floor = ctx.createLinearGradient(0, 600, 0, 720);
  floor.addColorStop(0, '#96683f');
  floor.addColorStop(0.12, '#6e4527');
  floor.addColorStop(1, '#4a2c17');
  ctx.fillStyle = floor;
  ctx.fillRect(0, 600, W, 120);
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 2;
  for (let x = 0; x < W; x += 86) {
    ctx.beginPath();
    ctx.moveTo(x, 600);
    ctx.lineTo(x, 720);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255, 190, 120, 0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 600);
  ctx.lineTo(W, 600);
  ctx.stroke();
  // Soft contact shadows are drawn by the renderer under each fighter.
}

function drawLantern(ctx, x, y, color) {
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.fillRect(x - 1, y - 46, 2, 46);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, 20, 26, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(x, y, 20, 26, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 240, 200, 0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x - 18, y - 8);
  ctx.lineTo(x + 18, y - 8);
  ctx.moveTo(x - 18, y + 8);
  ctx.lineTo(x + 18, y + 8);
  ctx.stroke();
  ctx.fillStyle = '#2a1608';
  ctx.fillRect(x - 8, y - 30, 16, 6);
  ctx.fillRect(x - 8, y + 24, 16, 6);
}
