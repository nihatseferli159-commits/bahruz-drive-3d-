import * as THREE from 'three';

function createCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

export function createAsphaltTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 512);

  ctx.fillStyle = '#252932';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 6500; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const v = 28 + Math.floor(Math.random() * 28);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 6})`;
    ctx.fillRect(x, y, 2, 2);
  }

  ctx.fillStyle = 'rgba(15, 18, 24, 0.28)';
  ctx.fillRect(105, 0, 48, 512);
  ctx.fillRect(185, 0, 48, 512);
  ctx.fillRect(280, 0, 48, 512);
  ctx.fillRect(360, 0, 48, 512);

  ctx.fillStyle = '#E2E8F0';
  ctx.fillRect(18, 0, 10, 512);
  ctx.fillRect(484, 0, 10, 512);

  ctx.fillStyle = '#F59E0B';
  for (let y = 16; y < 512; y += 96) {
    ctx.fillRect(251, y, 10, 54);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createPlazaStoneTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  ctx.fillStyle = '#8C929D';
  ctx.fillRect(0, 0, 256, 256);

  const step = 32;
  for (let y = 0; y < 256; y += step) {
    for (let x = 0; x < 256; x += step) {
      const shade = 132 + Math.floor((Math.random() - 0.5) * 18);
      ctx.fillStyle = `rgb(${shade},${shade + 2},${shade + 5})`;
      ctx.fillRect(x + 1, y + 1, step - 2, step - 2);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createGrassTerrainTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 512);
  ctx.fillStyle = '#4B7A3E';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 4200; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const w = 3 + Math.random() * 10;
    const h = 3 + Math.random() * 10;
    const pick = Math.random();
    if (pick < 0.35) ctx.fillStyle = 'rgba(62, 107, 51, 0.45)';
    else if (pick < 0.7) ctx.fillStyle = 'rgba(95, 142, 68, 0.38)';
    else ctx.fillStyle = 'rgba(116, 134, 72, 0.28)';
    ctx.fillRect(x, y, w, h);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(110, 110);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createWaterTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  ctx.fillStyle = '#0e5a7c';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 400; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const w = 14 + Math.random() * 26;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(56, 189, 248, 0.16)' : 'rgba(12, 74, 110, 0.28)';
    ctx.fillRect(x, y, w, 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(32, 4);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createParkingLotTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  ctx.fillStyle = '#2d333f';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 5;
  for (let x = 32; x <= 224; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 18);
    ctx.lineTo(x, 96);
    ctx.moveTo(x, 160);
    ctx.lineTo(x, 238);
    ctx.stroke();
  }
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(18, 125, 220, 6);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createFuelStationSignTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 160);
  ctx.fillStyle = '#064e3b';
  ctx.fillRect(0, 0, 512, 160);
  ctx.fillStyle = '#10b981';
  ctx.fillRect(0, 0, 512, 16);
  ctx.fillRect(0, 144, 512, 16);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 54px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('AZPETROL · YANACAQ', 256, 72);
  ctx.fillStyle = '#a7f3d0';
  ctx.font = 'bold 22px Arial, sans-serif';
  ctx.fillText('95 / 98 EURO FUEL · 24/7', 256, 118);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSpeedLimitSignTexture(limitKmh: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(128, 128);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.arc(64, 64, 52, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 46px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(limitKmh), 64, 67);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createDistrictSignTexture(title: string, subtitle: string): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 128);
  ctx.fillStyle = '#0f3d2e';
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 496, 112);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 38px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 256, 48);
  ctx.fillStyle = '#fde68a';
  ctx.font = 'bold 22px Arial, sans-serif';
  ctx.fillText(subtitle, 256, 92);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createBuildingFacadeTexture(
  variant: 0 | 1 | 2,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 512);

  if (variant === 0) {
    ctx.fillStyle = '#243447';
    ctx.fillRect(0, 0, 256, 512);
    const cols = 8;
    const rows = 16;
    const cellW = 256 / cols;
    const cellH = 512 / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const reflection = 0.72 + Math.sin(r * 0.6 + c * 0.4) * 0.14;
        const b = Math.floor(145 * reflection);
        const g = Math.floor(115 * reflection);
        const red = Math.floor(75 * reflection);
        ctx.fillStyle = `rgb(${red},${g},${b})`;
        ctx.fillRect(c * cellW + 3, r * cellH + 4, cellW - 6, cellH - 8);
      }
      ctx.fillStyle = '#334155';
      ctx.fillRect(0, r * cellH, 256, 3);
    }
  } else if (variant === 1) {
    ctx.fillStyle = '#D5CFC4';
    ctx.fillRect(0, 0, 256, 512);
    const cols = 6;
    const rows = 14;
    const cellW = 256 / cols;
    const cellH = 512 / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        ctx.fillStyle = '#1E293B';
        ctx.fillRect(c * cellW + 7, r * cellH + 6, cellW - 14, cellH - 12);
        ctx.fillStyle = 'rgba(135, 195, 235, 0.32)';
        ctx.fillRect(c * cellW + 9, r * cellH + 8, cellW - 18, (cellH - 16) * 0.55);
      }
      ctx.fillStyle = '#B8B0A2';
      ctx.fillRect(0, r * cellH, 256, 2);
    }
  } else {
    ctx.fillStyle = '#3B4252';
    ctx.fillRect(0, 0, 256, 512);
    const cols = 8;
    const rows = 12;
    const cellW = 256 / cols;
    const cellH = 512 / rows;
    for (let r = 0; r < rows; r++) {
      ctx.fillStyle = '#4C566A';
      ctx.fillRect(0, r * cellH + 2, 256, 5);
      for (let c = 0; c < cols; c++) {
        const lit = (r * 7 + c * 13) % 11 === 0;
        ctx.fillStyle = lit ? '#E8C587' : '#6488A8';
        ctx.fillRect(c * cellW + 4, r * cellH + 9, cellW - 8, cellH - 14);
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  const grad = ctx.createRadialGradient(128, 128, 22, 128, 128, 122);
  grad.addColorStop(0, 'rgba(6, 10, 18, 0.85)');
  grad.addColorStop(0.5, 'rgba(6, 10, 18, 0.45)');
  grad.addColorStop(1, 'rgba(6, 10, 18, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createDaySkyTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(1024, 512);
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0.0, '#1254B5');
  grad.addColorStop(0.28, '#2C82E0');
  grad.addColorStop(0.52, '#7CC3F7');
  grad.addColorStop(0.64, '#C8E9FC');
  grad.addColorStop(0.75, '#E4F2FB');
  grad.addColorStop(1.0, '#DCEBF5');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 512);

  const sunGrad = ctx.createRadialGradient(720, 185, 8, 720, 185, 175);
  sunGrad.addColorStop(0.0, 'rgba(255, 253, 240, 1.0)');
  sunGrad.addColorStop(0.12, 'rgba(255, 246, 205, 0.75)');
  sunGrad.addColorStop(0.45, 'rgba(255, 232, 175, 0.22)');
  sunGrad.addColorStop(1.0, 'rgba(255, 232, 175, 0.0)');
  ctx.fillStyle = sunGrad;
  ctx.fillRect(0, 0, 1024, 512);

  const drawCloud = (cx: number, cy: number, rx: number, ry: number, alpha: number) => {
    for (let i = 0; i < 6; i++) {
      const ox = (i - 2.5) * rx * 0.35;
      const oy = Math.sin(i * 1.4) * ry * 0.25;
      const r = rx * (0.45 + (i % 3) * 0.14);
      const cGrad = ctx.createRadialGradient(cx + ox, cy + oy, 2, cx + ox, cy + oy, r);
      cGrad.addColorStop(0, `rgba(255, 255, 255, ${alpha})`);
      cGrad.addColorStop(0.65, `rgba(244, 249, 255, ${alpha * 0.45})`);
      cGrad.addColorStop(1, 'rgba(244, 249, 255, 0)');
      ctx.fillStyle = cGrad;
      ctx.beginPath();
      ctx.ellipse(cx + ox, cy + oy, r, r * 0.48, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  };
  drawCloud(180, 210, 95, 26, 0.42);
  drawCloud(430, 175, 115, 28, 0.38);
  drawCloud(610, 230, 80, 22, 0.32);
  drawCloud(890, 200, 110, 26, 0.4);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

export function createSunsetSkyTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(1024, 512);
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0.0, '#1e2952');
  grad.addColorStop(0.32, '#6b3b6e');
  grad.addColorStop(0.55, '#d96b43');
  grad.addColorStop(0.7, '#f59e0b');
  grad.addColorStop(1.0, '#7c3a2d');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 512);

  const sunGrad = ctx.createRadialGradient(340, 260, 10, 340, 260, 210);
  sunGrad.addColorStop(0.0, 'rgba(255, 248, 210, 0.95)');
  sunGrad.addColorStop(0.2, 'rgba(251, 146, 60, 0.65)');
  sunGrad.addColorStop(1.0, 'rgba(251, 146, 60, 0)');
  ctx.fillStyle = sunGrad;
  ctx.fillRect(0, 0, 1024, 512);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

export function createNightSkyTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(1024, 512);
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0.0, '#020612');
  grad.addColorStop(0.45, '#071229');
  grad.addColorStop(0.7, '#0f2042');
  grad.addColorStop(1.0, '#091326');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 512);

  // Crisp stars
  for (let i = 0; i < 480; i++) {
    const x = Math.random() * 1024;
    const y = Math.random() * 290;
    const r = 0.6 + Math.random() * 1.4;
    ctx.fillStyle = `rgba(226, 232, 240, ${0.35 + Math.random() * 0.65})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Soft moon glow
  const moonGrad = ctx.createRadialGradient(780, 120, 8, 780, 120, 90);
  moonGrad.addColorStop(0.0, 'rgba(248, 250, 252, 0.96)');
  moonGrad.addColorStop(0.18, 'rgba(186, 230, 253, 0.45)');
  moonGrad.addColorStop(1.0, 'rgba(186, 230, 253, 0)');
  ctx.fillStyle = moonGrad;
  ctx.fillRect(0, 0, 1024, 512);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}
