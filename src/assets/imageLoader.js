import { ASSET_PATHS } from '../config.js';

/**
 * 가장자리 플러드필로 미세한 흰색 배경 픽셀을 투명하게 정제합니다.
 * 이미 알파가 0인 배경에는 영향을 주지 않고, 외곽에 연결된 불투명 근사 백색 픽셀만 제거합니다.
 */
function cleanWhiteEdgeBackground(img, threshold = 242) {
  const width = img.naturalWidth || img.width;
  const height = img.naturalHeight || img.height;
  if (!width || !height) return img;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return img;

  ctx.drawImage(img, 0, 0);

  let imageData;
  try {
    imageData = ctx.getImageData(0, 0, width, height);
  } catch {
    return img;
  }

  const data = imageData.data;
  const total = width * height;

  const isNearWhiteOpaque = (idx) => {
    const o = idx * 4;
    const a = data[o + 3];
    if (a < 16) return false;
    return data[o] >= threshold && data[o + 1] >= threshold && data[o + 2] >= threshold;
  };

  // 네 모서리와 외곽 변에 불투명 흰색 픽셀이 있는지 먼저 검사
  const queue = new Int32Array(total);
  const visited = new Uint8Array(total);
  let head = 0;
  let tail = 0;

  const trySeed = (x, y) => {
    const idx = y * width + x;
    if (visited[idx]) return;
    if (isNearWhiteOpaque(idx)) {
      visited[idx] = 1;
      queue[tail++] = idx;
    }
  };

  for (let x = 0; x < width; x += 1) {
    trySeed(x, 0);
    trySeed(x, height - 1);
  }
  for (let y = 1; y < height - 1; y += 1) {
    trySeed(0, y);
    trySeed(width - 1, y);
  }

  // 외곽에 흰색 배경 픽셀이 없다면 원본 그대로 반환해 불필요한 변환 방지
  if (tail === 0) {
    return img;
  }

  while (head < tail) {
    const idx = queue[head++];
    const o = idx * 4;
    data[o + 3] = 0;

    const x = idx % width;
    const y = (idx - x) / width;

    if (x > 0) trySeed(x - 1, y);
    if (x < width - 1) trySeed(x + 1, y);
    if (y > 0) trySeed(x, y - 1);
    if (y < height - 1) trySeed(x, y + 1);
  }

  // 제거된 영역 바로 인접한 반투명 흰색 헤일로 완화
  for (let i = 0; i < total; i += 1) {
    if (visited[i]) continue;
    const o = i * 4;
    const a = data[o + 3];
    if (a === 0) continue;
    if (data[o] >= 232 && data[o + 1] >= 232 && data[o + 2] >= 232) {
      const x = i % width;
      const y = (i - x) / width;
      const touchesCleared =
        (x > 0 && visited[i - 1]) ||
        (x < width - 1 && visited[i + 1]) ||
        (y > 0 && visited[i - width]) ||
        (y < height - 1 && visited[i + width]);
      if (touchesCleared) {
        data[o + 3] = Math.min(a, 96);
      }
    }
  }

  ctx.putImageData(imageData, 0, 0);
  return canvas;
}

function loadSingleImage(src, { skipBackgroundClean = false } = {}) {
  return new Promise((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      resolve({
        ok: true,
        source: skipBackgroundClean ? img : cleanWhiteEdgeBackground(img),
        width: img.naturalWidth,
        height: img.naturalHeight,
      });
    };
    img.onerror = () => {
      resolve({ ok: false, source: null, width: 0, height: 0 });
    };
    img.src = src;
  });
}

export async function preloadAssets(paths = ASSET_PATHS) {
  const entries = Object.entries(paths);
  const results = await Promise.all(
    entries.map(async ([key, src]) => [
      key,
      await loadSingleImage(src, {
        skipBackgroundClean:
          key.startsWith('bg') || key === 'titleKeyart' || key === 'endingScene',
      }),
    ])
  );
  const assets = {};
  for (const [key, res] of results) {
    assets[key] = res;
  }
  return assets;
}

/**
 * 배경 이미지를 캔버스에 cover 비율로 풀블리드 렌더링하며 패럴랙스/숨쉬기 줌을 지원합니다.
 */
export function drawBackgroundCover(
  ctx,
  assets,
  key,
  targetW,
  targetH,
  { offsetX = 0, offsetY = 0, zoom = 1.04 } = {}
) {
  const entry = assets?.[key];
  if (entry && entry.ok && entry.source && entry.width > 0 && entry.height > 0) {
    const baseScale = Math.max(targetW / entry.width, targetH / entry.height) * zoom;
    const drawW = entry.width * baseScale;
    const drawH = entry.height * baseScale;
    const drawX = (targetW - drawW) * 0.5 + offsetX;
    const drawY = (targetH - drawH) * 0.5 + offsetY;
    ctx.drawImage(entry.source, drawX, drawY, drawW, drawH);
    return true;
  }

  // 배경 이미지 미로드 시 계절별 수채화 폴백
  const sky = ctx.createLinearGradient(0, 0, 0, targetH);
  if (key === 'bgSummer') {
    sky.addColorStop(0, '#c8f0e9');
    sky.addColorStop(0.5, '#f6e7c4');
    sky.addColorStop(1, '#3caea3');
  } else if (key === 'bgAutumn') {
    sky.addColorStop(0, '#f7d5b8');
    sky.addColorStop(0.5, '#e89d6b');
    sky.addColorStop(1, '#6e342d');
  } else if (key === 'bgWinter') {
    sky.addColorStop(0, '#dcebf5');
    sky.addColorStop(0.52, '#b9d6eb');
    sky.addColorStop(1, '#587fa6');
  } else {
    sky.addColorStop(0, '#fde6ea');
    sky.addColorStop(0.48, '#fbf1dc');
    sky.addColorStop(1, '#bfe3da');
  }
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, targetW, targetH);
  return false;
}

/**
 * 이미지가 로드되지 않았을 때도 게임이 멈추지 않도록 고품질 Canvas 폴백 그래픽을 렌더링합니다.
 */
export function drawFallbackSprite(ctx, key, x, y, size, time = 0) {
  const r = size * 0.44;
  ctx.save();
  ctx.translate(x, y);

  if (key === 'lionIdle' || key === 'lionAbsorb') {
    const isAbsorb = key === 'lionAbsorb';
    const pulse = 1 + Math.sin(time * (isAbsorb ? 14 : 6)) * 0.05;
    ctx.scale(pulse, pulse);

    // 화염 갈기
    const spikes = 12;
    ctx.beginPath();
    for (let i = 0; i < spikes * 2; i += 1) {
      const angle = (i * Math.PI) / spikes + time * (isAbsorb ? 2.2 : 0.4);
      const rad = i % 2 === 0 ? r * 1.08 : r * 0.72;
      const px = Math.cos(angle) * rad;
      const py = Math.sin(angle) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    const maneGrad = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r * 1.1);
    maneGrad.addColorStop(0, isAbsorb ? '#fff3b0' : '#ffd166');
    maneGrad.addColorStop(0.6, '#ff8c2b');
    maneGrad.addColorStop(1, '#c93a14');
    ctx.fillStyle = maneGrad;
    ctx.fill();

    // 사자 얼굴/갑주 코어
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.56, 0, Math.PI * 2);
    ctx.fillStyle = '#f4b942';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#6e3410';
    ctx.stroke();

    // 눈빛
    ctx.fillStyle = isAbsorb ? '#ffffff' : '#fff59d';
    ctx.beginPath();
    ctx.arc(-r * 0.2, -r * 0.08, r * 0.1, 0, Math.PI * 2);
    ctx.arc(r * 0.2, -r * 0.08, r * 0.1, 0, Math.PI * 2);
    ctx.fill();
  } else if (key === 'crowPartner' || key === 'crowPartnerFlap') {
    const isDown = key === 'crowPartnerFlap';
    const flap = isDown ? -0.45 : 0.25 + Math.sin(time * 12) * 0.12;
    ctx.fillStyle = '#1b1429';
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 2;

    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-r * 0.9, -r * (0.45 + flap), -r * 1.1, isDown ? r * 0.55 : r * 0.1);
    ctx.quadraticCurveTo(-r * 0.45, r * 0.25, 0, r * 0.12);
    ctx.quadraticCurveTo(r * 0.45, r * 0.25, r * 1.1, isDown ? r * 0.55 : r * 0.1);
    ctx.quadraticCurveTo(r * 0.9, -r * (0.45 + flap), 0, 0);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, -r * 0.06, r * 0.34, 0, Math.PI * 2);
    ctx.fillStyle = '#261b3a';
    ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.arc(0, -r * 0.12, r * 0.09, 0, Math.PI * 2);
    ctx.fill();
  } else if (key === 'bossSpring') {
    // 봄 벚꽃 후광
    ctx.strokeStyle = 'rgba(152, 235, 208, 0.85)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, -r * 0.12, r * 0.88, 0, Math.PI * 2);
    ctx.stroke();

    // 5장 꽃잎 실루엣
    for (let i = 0; i < 5; i += 1) {
      const a = (i * Math.PI * 2) / 5 - Math.PI / 2 + Math.sin(time * 1.5) * 0.08;
      ctx.save();
      ctx.rotate(a);
      ctx.beginPath();
      ctx.ellipse(0, -r * 0.55, r * 0.3, r * 0.48, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 184, 212, 0.92)';
      ctx.fill();
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }

    // 중심 수호령 코어
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.42, 0, Math.PI * 2);
    const coreGrad = ctx.createRadialGradient(0, 0, 4, 0, 0, r * 0.42);
    coreGrad.addColorStop(0, '#fff5f9');
    coreGrad.addColorStop(0.7, '#ff9ec2');
    coreGrad.addColorStop(1, '#8be0c4');
    ctx.fillStyle = coreGrad;
    ctx.fill();
  } else if (key === 'bossSummer') {
    // 여름 태양 광륜
    ctx.save();
    ctx.rotate(time * 0.8);
    ctx.strokeStyle = '#ffca3a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.86, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 8; i += 1) {
      ctx.rotate(Math.PI / 4);
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.72);
      ctx.lineTo(-r * 0.14, -r * 1.05);
      ctx.lineTo(r * 0.14, -r * 1.05);
      ctx.closePath();
      ctx.fillStyle = i % 2 === 0 ? '#f06c1f' : '#2bb3a8';
      ctx.fill();
    }
    ctx.restore();

    const sunGrad = ctx.createRadialGradient(0, 0, 6, 0, 0, r * 0.56);
    sunGrad.addColorStop(0, '#fffbe0');
    sunGrad.addColorStop(0.6, '#ff9f2e');
    sunGrad.addColorStop(1, '#c93814');
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.56, 0, Math.PI * 2);
    ctx.fillStyle = sunGrad;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#3b120b';
    ctx.stroke();
  } else if (key === 'bossAutumn') {
    // 가을 검풍 초승달 & 단풍 무사 실루엣
    ctx.save();
    ctx.rotate(Math.sin(time * 2) * 0.12);
    ctx.strokeStyle = '#ebb038';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.84, -Math.PI * 0.75, Math.PI * 0.75);
    ctx.stroke();
    ctx.restore();

    const autGrad = ctx.createRadialGradient(0, 0, 6, 0, 0, r * 0.52);
    autGrad.addColorStop(0, '#ffe3b3');
    autGrad.addColorStop(0.55, '#c9312b');
    autGrad.addColorStop(1, '#3b1218');
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.52, 0, Math.PI * 2);
    ctx.fillStyle = autGrad;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#240b0e';
    ctx.stroke();
  } else if (key === 'bossWinter') {
    // 겨울 빙결 왕관 & 6각 눈꽃 결정
    ctx.save();
    ctx.rotate(time * 0.45);
    ctx.strokeStyle = '#7ad7f0';
    ctx.lineWidth = 3.5;
    for (let i = 0; i < 6; i += 1) {
      ctx.rotate(Math.PI / 3);
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.45);
      ctx.lineTo(0, -r * 1.02);
      ctx.stroke();
    }
    ctx.restore();

    const winGrad = ctx.createRadialGradient(0, 0, 6, 0, 0, r * 0.56);
    winGrad.addColorStop(0, '#ffffff');
    winGrad.addColorStop(0.55, '#8ad8f5');
    winGrad.addColorStop(1, '#1b4d89');
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.56, 0, Math.PI * 2);
    ctx.fillStyle = winGrad;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#132a4a';
    ctx.stroke();
  }

  ctx.restore();
}

export function drawSprite(ctx, assets, key, x, y, size, time = 0) {
  const entry = assets?.[key];
  if (entry && entry.ok && entry.source) {
    const half = size * 0.5;
    ctx.drawImage(entry.source, x - half, y - half, size, size);
    return;
  }
  drawFallbackSprite(ctx, key, x, y, size, time);
}
