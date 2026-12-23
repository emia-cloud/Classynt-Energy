import * as THREE from 'three';

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(size / 2, size / 2, size * 0.06, size / 2, size / 2, size * 0.5);
    g.addColorStop(0, 'rgba(8, 10, 14, 0.72)');
    g.addColorStop(0.55, 'rgba(8, 10, 14, 0.30)');
    g.addColorStop(1, 'rgba(8, 10, 14, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createSolarCellTextures(maxAniso: number): {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 512;
  const albedo = document.createElement('canvas');
  albedo.width = size;
  albedo.height = size;
  const ctx = albedo.getContext('2d');

  const rough = document.createElement('canvas');
  rough.width = size;
  rough.height = size;
  const rCtx = rough.getContext('2d');

  if (ctx && rCtx) {
    // Deep monocrystalline silicon indigo base
    ctx.fillStyle = '#0d1a33';
    ctx.fillRect(0, 0, size, size);

    rCtx.fillStyle = '#222222';
    rCtx.fillRect(0, 0, size, size);

    const cols = 4;
    const rows = 6;
    const pad = 10;
    const cellW = (size - pad * (cols + 1)) / cols;
    const cellH = (size - pad * (rows + 1)) / rows;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = pad + c * (cellW + pad);
        const y = pad + r * (cellH + pad);

        // Silicon wafer gradient
        const grad = ctx.createLinearGradient(x, y, x + cellW, y + cellH);
        grad.addColorStop(0, '#10244a');
        grad.addColorStop(0.5, '#163263');
        grad.addColorStop(1, '#0c1c3b');
        ctx.fillStyle = grad;

        ctx.beginPath();
        const ch = 7;
        ctx.moveTo(x + ch, y);
        ctx.lineTo(x + cellW - ch, y);
        ctx.lineTo(x + cellW, y + ch);
        ctx.lineTo(x + cellW, y + cellH - ch);
        ctx.lineTo(x + cellW - ch, y + cellH);
        ctx.lineTo(x + ch, y + cellH);
        ctx.lineTo(x, y + cellH - ch);
        ctx.lineTo(x, y + ch);
        ctx.closePath();
        ctx.fill();

        // Fine silver micro fingers
        ctx.strokeStyle = 'rgba(205, 224, 248, 0.24)';
        ctx.lineWidth = 1;
        for (let f = 1; f < 5; f++) {
          const fy = y + (cellH / 5) * f;
          ctx.beginPath();
          ctx.moveTo(x + 2, fy);
          ctx.lineTo(x + cellW - 2, fy);
          ctx.stroke();
        }

        // Twin vertical busbars
        ctx.fillStyle = 'rgba(225, 232, 242, 0.72)';
        ctx.fillRect(x + cellW * 0.3, y + 1, 2, cellH - 2);
        ctx.fillRect(x + cellW * 0.7, y + 1, 2, cellH - 2);

        // Slightly glossier silicon wafers
        rCtx.fillStyle = '#141414';
        rCtx.fillRect(x, y, cellW, cellH);
      }
    }

    // Subtle glass sheen border
    ctx.strokeStyle = 'rgba(220, 228, 238, 0.5)';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, size - 4, size - 4);
  }

  const map = new THREE.CanvasTexture(albedo);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAniso;
  map.needsUpdate = true;

  const roughnessMap = new THREE.CanvasTexture(rough);
  roughnessMap.anisotropy = maxAniso;
  roughnessMap.needsUpdate = true;

  return { map, roughnessMap };
}

export function createAcousticMeshTextures(maxAniso: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 256;
  const albedo = document.createElement('canvas');
  albedo.width = size;
  albedo.height = size;
  const ctx = albedo.getContext('2d');

  const bump = document.createElement('canvas');
  bump.width = size;
  bump.height = size;
  const bCtx = bump.getContext('2d');

  if (ctx && bCtx) {
    ctx.fillStyle = '#20242a';
    ctx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#c8c8c8';
    bCtx.fillRect(0, 0, size, size);

    const step = 12;
    for (let y = 6; y < size; y += step) {
      const offset = Math.floor(y / step) % 2 === 0 ? 0 : step / 2;
      for (let x = 6; x < size; x += step) {
        const px = (x + offset) % size;
        ctx.fillStyle = '#07080a';
        ctx.beginPath();
        ctx.arc(px, y, 3.2, 0, Math.PI * 2);
        ctx.fill();

        bCtx.fillStyle = '#181818';
        bCtx.beginPath();
        bCtx.arc(px, y, 3.4, 0, Math.PI * 2);
        bCtx.fill();
      }
    }
  }

  const map = new THREE.CanvasTexture(albedo);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 2);
  map.anisotropy = maxAniso;

  const bumpMap = new THREE.CanvasTexture(bump);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(2, 2);
  bumpMap.anisotropy = maxAniso;

  return { map, bumpMap };
}

export function createLcdScreenController(maxAniso: number, modelLabel: string) {
  const width = 512;
  const height = 288;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAniso;

  let lastDraw = -1;

  const draw = (demoActive: boolean, elapsed: number) => {
    // Only redraw periodically if animating telemetry
    const quantized = demoActive ? Math.floor(elapsed * 4) : 0;
    if (quantized === lastDraw) return;
    lastDraw = quantized;
    if (!ctx) return;

    ctx.fillStyle = '#070c12';
    ctx.fillRect(0, 0, width, height);

    // Inner bezel line
    ctx.strokeStyle = demoActive ? '#d98c24' : '#2c3849';
    ctx.lineWidth = 4;
    ctx.strokeRect(10, 10, width - 20, height - 20);

    // Brand header bar
    ctx.fillStyle = '#9aa8ba';
    ctx.font = '600 18px "IBM Plex Mono", monospace';
    ctx.fillText(modelLabel.slice(0, 22).toUpperCase(), 26, 44);

    // Charge ring / pct
    const soc = demoActive ? 92 + Math.round(Math.sin(elapsed * 1.4) * 5) : 96;
    ctx.fillStyle = demoActive ? '#f5b041' : '#cbd5e1';
    ctx.font = '700 72px "IBM Plex Mono", monospace';
    ctx.fillText(`${soc}%`, 26, 132);

    // Input & output telemetry
    const solarIn = demoActive ? Math.round(42 + Math.sin(elapsed * 2.1) * 6) : 0;
    const acOut = demoActive ? Math.round(118 + Math.cos(elapsed * 1.7) * 12) : 0;

    ctx.fillStyle = '#22c55e';
    ctx.font = '600 22px "IBM Plex Mono", monospace';
    ctx.fillText(`SOLAR IN  +${solarIn}W`, 26, 194);

    ctx.fillStyle = demoActive ? '#fbbf24' : '#64748b';
    ctx.fillText(`AC / PD    ${acOut}W`, 26, 232);

    // Battery bar blocks on right side
    const bx = 344;
    const by = 68;
    const bw = 132;
    const bh = 166;
    ctx.strokeStyle = '#384659';
    ctx.lineWidth = 4;
    ctx.strokeRect(bx, by, bw, bh);
    ctx.fillStyle = '#384659';
    ctx.fillRect(bx + 36, by - 14, 60, 14);

    const bars = 5;
    const activeBars = demoActive ? Math.max(3, Math.ceil((soc / 100) * bars)) : 5;
    for (let i = 0; i < bars; i++) {
      const idxFromBottom = bars - 1 - i;
      ctx.fillStyle =
        idxFromBottom < activeBars
          ? demoActive
            ? '#f59e0b'
            : '#4ade80'
          : '#161e29';
      ctx.fillRect(bx + 12, by + 12 + i * 30, bw - 24, 22);
    }

    texture.needsUpdate = true;
  };

  draw(false, 0);

  return { texture, draw };
}

export function createArchitecturalFloorTexture(maxAniso: number, isDark: boolean): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = isDark ? '#181c23' : '#e8e5de';
    ctx.fillRect(0, 0, size, size);

    // Subtle stone grain specks
    for (let i = 0; i < 1800; i++) {
      const x = ((i * 73) % size);
      const y = ((i * 139) % size);
      ctx.fillStyle = isDark
        ? i % 2 === 0
          ? 'rgba(255,255,255,0.018)'
          : 'rgba(0,0,0,0.06)'
        : i % 2 === 0
          ? 'rgba(130,115,92,0.04)'
          : 'rgba(255,255,255,0.08)';
      ctx.fillRect(x, y, 2, 2);
    }

    // Subtle architectural slab grout seams
    ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.04)' : 'rgba(120,110,96,0.12)';
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, size - 2, size - 2);
    ctx.beginPath();
    ctx.moveTo(size / 2, 0);
    ctx.lineTo(size / 2, size);
    ctx.moveTo(0, size / 2);
    ctx.lineTo(size, size / 2);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 14);
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

export function createZonePlacardTexture(
  maxAniso: number,
  title: string,
  subtitle: string,
  isDark: boolean,
): THREE.CanvasTexture {
  const width = 512;
  const height = 160;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = isDark ? '#141820' : '#f5f4f0';
    ctx.fillRect(0, 0, width, height);

    ctx.strokeStyle = isDark ? '#2e3542' : '#d8d4cb';
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, width - 8, height - 8);

    ctx.fillStyle = '#b87314';
    ctx.fillRect(24, 32, 6, 96);

    ctx.fillStyle = isDark ? '#f3f5f7' : '#121417';
    ctx.font = '700 36px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(title, 48, 76);

    ctx.fillStyle = isDark ? '#98a2b2' : '#5c6268';
    ctx.font = '500 20px "DM Sans", sans-serif';
    ctx.fillText(subtitle, 48, 114);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}
