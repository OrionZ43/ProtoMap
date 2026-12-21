// scripts/build-pixel-cosmetics.mjs
// Генерирует анимированные 16-bit пиксель-арт SVG для:
//  - 3 новых новогодних фонов профиля (240x150, shape-rendering="crispEdges")
//  - 2 новых новогодних рамок аватара (96x96, вырез под круг r=24, + lite-версии)
//  - пиксельного тайла снегопада (snow-tile.svg)

import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { deflateSync } from 'node:zlib';

const OUT_DIR = join(process.cwd(), 'static', 'newyear', 'cosmetics');

// Минимальный чистый PNG-кодировщик (RGBA lossless, 0 внешних зависимостей)
const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
	let c = n;
	for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
	CRC_TABLE[n] = c >>> 0;
}
function crc32(buf) {
	let c = 0xffffffff;
	for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
	return (c ^ 0xffffffff) >>> 0;
}
function pngChunk(type, data) {
	const len = Buffer.alloc(4);
	len.writeUInt32BE(data.length, 0);
	const t = Buffer.from(type, 'ascii');
	const crc = Buffer.alloc(4);
	crc.writeUInt32BE(crc32(Buffer.concat([t, data])), 0);
	return Buffer.concat([len, t, data, crc]);
}
function encodeRgbaPngDataUri(w, h, grid) {
	const raw = Buffer.alloc((w * 4 + 1) * h);
	for (let y = 0; y < h; y++) {
		const rowStart = y * (w * 4 + 1);
		raw[rowStart] = 0;
		for (let x = 0; x < w; x++) {
			const hex = grid[y * w + x];
			if (!hex) continue;
			const off = rowStart + 1 + x * 4;
			raw[off] = parseInt(hex.slice(1, 3), 16);
			raw[off + 1] = parseInt(hex.slice(3, 5), 16);
			raw[off + 2] = parseInt(hex.slice(5, 7), 16);
			raw[off + 3] = 255;
		}
	}
	const ihdr = Buffer.alloc(13);
	ihdr.writeUInt32BE(w, 0);
	ihdr.writeUInt32BE(h, 4);
	ihdr[8] = 8;
	ihdr[9] = 6;
	const png = Buffer.concat([
		Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
		pngChunk('IHDR', ihdr),
		pngChunk('IDAT', deflateSync(raw, { level: 9 })),
		pngChunk('IEND', Buffer.alloc(0))
	]);
	return `data:image/png;base64,${png.toString('base64')}`;
}

const BAYER4 = [
	[0, 8, 2, 10],
	[12, 4, 14, 6],
	[3, 11, 1, 9],
	[15, 7, 13, 5]
];
const bayer = (x, y) => (BAYER4[((y % 4) + 4) % 4][((x % 4) + 4) % 4] + 0.5) / 16;

function makeRng(seed) {
	let s = seed >>> 0;
	return () => {
		s = (s * 1664525 + 1013904223) >>> 0;
		return s / 4294967296;
	};
}

class PixelCanvas {
	constructor(w, h) {
		this.w = w;
		this.h = h;
		this.grid = new Array(w * h).fill(null);
	}
	set(x, y, col) {
		const ix = Math.round(x);
		const iy = Math.round(y);
		if (ix < 0 || ix >= this.w || iy < 0 || iy >= this.h) return;
		this.grid[iy * this.w + ix] = col;
	}
	get(x, y) {
		const ix = Math.round(x);
		const iy = Math.round(y);
		if (ix < 0 || ix >= this.w || iy < 0 || iy >= this.h) return null;
		return this.grid[iy * this.w + ix];
	}
	rect(x, y, w, h, col) {
		for (let dy = 0; dy < h; dy++) {
			for (let dx = 0; dx < w; dx++) this.set(x + dx, y + dy, col);
		}
	}
	circleDither(cx, cy, r, col, strength = 0.6) {
		const r2 = r * r;
		for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) {
			for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
				const d2 = (x - cx) ** 2 + (y - cy) ** 2;
				if (d2 > r2) continue;
				const f = (1 - Math.sqrt(d2) / r) * strength;
				if (f > bayer(x, y)) this.set(x, y, col);
			}
		}
	}
	toImageTag(indent = '  ') {
		const uri = encodeRgbaPngDataUri(this.w, this.h, this.grid);
		return `${indent}<image x="0" y="0" width="${this.w}" height="${this.h}" href="${uri}" style="image-rendering:pixelated"/>`;
	}
}

function drawSmokeMarkup(cx, topY, colorLight, colorMid) {
	return `
  <g class="smoke-group">
    <g class="sm sm1" style="transform-origin:${cx}px ${topY}px">
      <rect x="${cx - 1}" y="${topY - 3}" width="3" height="2" fill="${colorLight}"/>
      <rect x="${cx}" y="${topY - 4}" width="2" height="1" fill="${colorMid}"/>
    </g>
    <g class="sm sm2" style="transform-origin:${cx}px ${topY}px">
      <rect x="${cx}" y="${topY - 4}" width="4" height="2" fill="${colorLight}"/>
      <rect x="${cx + 1}" y="${topY - 5}" width="2" height="1" fill="${colorMid}"/>
    </g>
    <g class="sm sm3" style="transform-origin:${cx}px ${topY}px">
      <rect x="${cx - 1}" y="${topY - 3}" width="3" height="2" fill="${colorLight}"/>
      <rect x="${cx + 1}" y="${topY - 4}" width="3" height="1" fill="${colorMid}"/>
    </g>
    <g class="sm sm4" style="transform-origin:${cx}px ${topY}px">
      <rect x="${cx}" y="${topY - 4}" width="4" height="2" fill="${colorMid}"/>
      <rect x="${cx + 1}" y="${topY - 5}" width="2" height="1" fill="${colorLight}"/>
    </g>
  </g>`;
}

/**
 * Универсальная пиксельная ель со стволом и тенью на снегу — крепко сидит на земле!
 */
function drawGroundedPine(c, px, groundY, h, opts) {
	const {
		outline = '#06101c',
		dark = '#0b2030',
		mid = '#153847',
		snowHi = '#cce6fa',
		snowMid = '#89b4db',
		trunkDark = '#2b160d',
		trunkMid = '#522c1a',
		shadowCol = '#4a6e96',
		lightLeft = false
	} = opts || {};

	// Тень на снегу под стволом
	const shW = Math.max(4, Math.round(h * 0.28));
	c.rect(px - Math.floor(shW / 2), groundY, shW, 2, shadowCol);

	// Ствол ели (уходит и в снег, и на 4px вверх внутрь кроны — никаких щелей!)
	const trunkH = Math.max(3, Math.min(6, Math.round(h * 0.15)));
	const trunkW = h >= 22 ? 3 : 2;
	const tx0 = px - Math.floor(trunkW / 2);
	const trunkTop = groundY - trunkH - 4;
	const trunkDrawH = trunkH + 5;
	c.rect(tx0 - 1, trunkTop, trunkW + 2, trunkDrawH, outline);
	c.rect(tx0, trunkTop, trunkW, trunkDrawH, trunkDark);
	c.rect(tx0, trunkTop, 1, trunkDrawH - 1, trunkMid);

	// Ярусная крона со снежной шапкой сверху (нижний ярус всегда точно доходит до crownBase!)
	const crownBase = groundY - trunkH;
	const crownH = Math.max(10, h - trunkH);
	const tiers = Math.max(3, Math.floor(crownH / 6));
	for (let i = 0; i < tiers; i++) {
		const y0 = Math.round(crownBase - crownH + (i / tiers) * (crownH * 0.72));
		const y1 = i === tiers - 1 ? crownBase : Math.round(y0 + (crownH / tiers) * 1.48);
		const maxHalf = Math.max(2, Math.round(2 + ((i + 1) / tiers) * (crownH * 0.38)));
		for (let y = y0; y <= y1; y++) {
			const f = (y - y0) / Math.max(1, y1 - y0);
			const half = Math.max(1, Math.round(f * maxHalf));
			for (let x = px - half; x <= px + half; x++) {
				const distEdge = half - Math.abs(x - px);
				const onLightSide = lightLeft ? x <= px : x >= px;
				if (x === px - half || x === px + half) {
					c.set(x, y, outline);
				} else if (i === 0 && f < 0.72) {
					c.set(x, y, onLightSide ? snowHi : snowMid);
				} else if (i === 1 && f < 0.26 && distEdge <= 2) {
					c.set(x, y, onLightSide ? snowHi : snowMid);
				} else if (i > 0 && distEdge === 1 && onLightSide && f > 0.22 && f < 0.74) {
					c.set(x, y, snowMid);
				} else {
					c.set(x, y, onLightSide ? mid : dark);
				}
			}
		}
	}
}

// ============================================================================
// 1. ФОН «ПОЛЯРНОЕ СИЯНИЕ» (bg_polar_aurora.svg — 240x150)
//    Одна чистая волна сияния + вращающийся симметричный маяк + крепко стоящие
//    домик с дымом и ели со стволами на заснеженных берегах фьорда
// ============================================================================
function buildBgPolarAurora() {
	const W = 240, H = 150;
	const c = new PixelCanvas(W, H);
	const rng = makeRng(10101);
	const OUT = '#080e1a';

	// 1. Ночное небо с Bayer-дизерингом
	const sky = ['#040816', '#081228', '#0d1e3e', '#142c54', '#1d3c68'];
	for (let y = 0; y < 100; y++) {
		const t = (y / 98) * (sky.length - 1);
		const i = Math.min(sky.length - 2, Math.floor(t));
		const f = t - i;
		for (let x = 0; x < W; x++) {
			c.set(x, y, f > bayer(x, y) ? sky[i + 1] : sky[i]);
		}
	}

	// 2. Угловатые 16-bit горы фьорда
	const drawMountainPeak = (px, peakY, baseW, baseY) => {
		const h = baseY - peakY;
		for (let y = peakY; y < baseY; y++) {
			const f = (y - peakY) / Math.max(1, h);
			const half = Math.round(f * baseW);
			const ridgeX = px + Math.round(Math.sin(f * 3.1) * 4 + f * 6);
			for (let x = px - half; x <= px + half; x++) {
				const isRight = x > ridgeX;
				const snowLine = 0.28 + Math.sin(x * 0.25) * 0.06;
				if (!isRight) {
					if (f < snowLine) c.set(x, y, f < snowLine * 0.55 ? '#a8cff0' : '#5e88b5');
					else c.set(x, y, bayer(x, y) < 0.45 ? '#1c355c' : '#122442');
				} else {
					if (f < snowLine * 0.72) c.set(x, y, '#476d99');
					else c.set(x, y, bayer(x, y) < 0.5 ? '#122442' : '#0b172c');
				}
			}
		}
	};
	const fjordPeaks = [
		[28, 66, 54, 104],
		[84, 72, 48, 104],
		[144, 62, 58, 104],
		[214, 70, 56, 104]
	];
	for (const [px, py, bw, by] of fjordPeaks) drawMountainPeak(px, py, bw, by);
	const mtnY = (x) => {
		let best = 104;
		for (const [px, py, bw, by] of fjordPeaks) {
			const dist = Math.abs(x - px);
			if (dist < bw) best = Math.min(best, py + Math.round((dist / bw) * (by - py)));
		}
		return best;
	};

	// 3. Арктический фьорд с тихим отражением сияния
	const sea = ['#0a1933', '#0d2244', '#08162c', '#050e1e'];
	for (let y = 102; y < H; y++) {
		const t = ((y - 102) / (H - 102)) * (sea.length - 1);
		const i = Math.min(sea.length - 2, Math.floor(t));
		const f = t - i;
		for (let x = 0; x < W; x++) {
			let col = f > bayer(x, y) ? sea[i + 1] : sea[i];
			const aurRefl = Math.sin(x * 0.05 + y * 0.25) * 0.5 + 0.5;
			if (x > 30 && x < 155 && y > 107 && y < 138 && aurRefl > 0.74 && (x + y) % 3 === 0) {
				col = y < 120 ? '#1b6c6e' : '#144c59';
			}
			c.set(x, y, col);
		}
	}

	// 4. Левый заснеженный берег с крепко стоящими елями со стволами
	const leftBankY = (x) => 111 + Math.round(Math.sin(x * 0.06) * 2 + (x / 78) * 9);
	for (let x = 0; x < 78; x++) {
		const by = leftBankY(x);
		const botY = Math.min(130, by + Math.round(13 * (1 - (x / 78) * 0.65)));
		for (let y = by; y < botY; y++) {
			const d = y - by;
			if (d < 4) c.set(x, y, d < 2 ? '#dff0ff' : '#a6cbe8');
			else if (d < 7) c.set(x, y, '#6a94bf');
			else c.set(x, y, '#243752');
		}
	}
	for (const [px, ph] of [[12, 22], [25, 17], [40, 24], [55, 16]]) {
		drawGroundedPine(c, px, leftBankY(px) + 2, ph, {
			shadowCol: '#5b82ab',
			lightLeft: false
		});
	}

	// 5. Правый скалистый мыс с РОВНЫМ заснеженным плато под маяк и домик (y = 110..112)
	const headlandY = (x) => {
		if (x >= 174) return 110 + Math.round(Math.sin((x - 174) * 0.09));
		const u = Math.max(0, (x - 124) / (174 - 124)); // 0..1 подъём от воды к плато
		return Math.round(146 - Math.pow(u, 0.78) * 36);
	};
	for (let x = 124; x < W; x++) {
		const topY = headlandY(x);
		for (let y = topY; y < H; y++) {
			const d = y - topY;
			if (d < 6) c.set(x, y, d < 3 ? '#e4f3ff' : '#a8cce8');
			else if (d < 12) c.set(x, y, bayer(x, y) < 0.5 ? '#749dc7' : '#4a6e96');
			else {
				const rock = ((x * 7 + y * 13) & 7);
				c.set(x, y, rock < 2 ? '#162133' : rock < 5 ? '#24344d' : '#334866');
			}
		}
	}
	// Ели на склоне мыса — строго на поверхности headlandY(x) со стволами и тенями!
	for (const [px, ph] of [[158, 19], [169, 23], [233, 20]]) {
		drawGroundedPine(c, px, headlandY(px) + 2, ph, {
			shadowCol: '#5b82ab',
			lightLeft: false
		});
	}

	// 6. МАЯК НА КАМЕННОМ ФУНДАМЕНТЕ В СНЕГУ (центр x = 192, сидит прямо в плато y = 112!)
	const lx = 192;
	const lBase = 112;
	const lTop = 65;

	// Каменный цоколь-фундамент и сугроб у основания маяка
	c.rect(lx - 11, lBase - 1, 23, 4, '#4a6e96');
	c.rect(lx - 10, lBase - 3, 21, 4, OUT);
	c.rect(lx - 9, lBase - 2, 19, 2, '#475569');
	c.rect(lx - 8, lBase - 2, 7, 2, '#64748b');

	// Полосатая красно-белая башня
	for (let y = lTop; y <= lBase - 3; y++) {
		const frac = (y - lTop) / (lBase - 3 - lTop);
		const half = Math.round(4 + frac * 4.5);
		const stripe = Math.floor((y - lTop) / 7) % 2 === 0;
		for (let x = lx - half; x <= lx + half; x++) {
			if (x === lx - half || x === lx + half) c.set(x, y, OUT);
			else {
				const shade = x - lx;
				if (stripe) c.set(x, y, shade < -1 ? '#f87171' : shade < 2 ? '#dc2626' : '#881326');
				else c.set(x, y, shade < -1 ? '#f1f5f9' : shade < 2 ? '#cbd5e1' : '#7b93b0');
			}
		}
	}
	// Окошки башни
	c.rect(lx - 1, lTop + 13, 3, 4, OUT);
	c.rect(lx, lTop + 14, 1, 2, '#fde047');
	c.rect(lx - 1, lTop + 28, 3, 4, OUT);
	c.rect(lx, lTop + 29, 1, 2, '#fde047');
	// Балкончик и фонарный купол
	c.rect(lx - 7, lTop - 2, 15, 3, OUT);
	c.rect(lx - 6, lTop - 1, 13, 1, '#94a3b8');
	const lampY = lTop - 10;
	c.rect(lx - 5, lampY, 11, 8, OUT);
	c.rect(lx - 4, lampY + 1, 9, 6, '#d97706');
	c.rect(lx - 3, lampY + 2, 7, 4, '#fbbf24');
	c.rect(lx - 1, lampY + 2, 3, 4, '#fef08a');
	for (let r = 0; r < 6; r++) {
		const half = Math.max(0, 5 - r);
		for (let dx = -half; dx <= half; dx++) {
			c.set(lx + dx, lampY - 1 - r, Math.abs(dx) === half ? OUT : dx < 0 ? '#ef4444' : '#991b1b');
		}
	}
	c.rect(lx, lampY - 9, 1, 3, '#cbd5e1');

	// Сугробики у основания маяка
	for (let dx = -12; dx <= 12; dx++) {
		const hS = Math.round(1.5 + Math.cos(dx * 0.25) * 1.2);
		for (let dy = 0; dy < hS; dy++) c.set(lx + dx, lBase + 1 - dy, dy === 0 ? '#a8cce8' : '#e4f3ff');
	}

	// 7. ДОМИК СМОТРИТЕЛЯ ПЛОТНО В СНЕГУ РЯДОМ С МАЯКОМ (x = 203..227, base = 113)
	const cx0 = 204;
	const cBase = 113;
	const cW = 24;
	const cH = 13;
	const cWallTop = cBase - cH;

	// Каменный цоколь и тень на снегу
	c.rect(cx0 - 2, cBase, cW + 4, 3, '#4a6e96');
	// Труба
	const chimX = cx0 + 16;
	const chimTop = cWallTop - 11;
	c.rect(chimX - 1, chimTop - 1, 6, 10, OUT);
	c.rect(chimX, chimTop, 4, 9, '#7f2d2d');
	c.rect(chimX + 2, chimTop, 2, 9, '#521a1a');
	c.rect(chimX - 1, chimTop, 6, 1, '#eaf6ff');
	// Стены
	c.rect(cx0 - 1, cWallTop, cW + 2, cH + 1, OUT);
	for (let y = 0; y < cH; y++) {
		c.rect(cx0, cWallTop + y, cW, 1, y % 3 === 0 ? '#8c3730' : y % 3 === 1 ? '#6e2823' : '#4a1815');
	}
	c.rect(cx0 - 1, cBase - 1, cW + 2, 2, '#334155');
	// Тёплые окна
	for (const wx of [cx0 + 4, cx0 + 14]) {
		c.rect(wx - 1, cWallTop + 4, 7, 6, OUT);
		c.rect(wx, cWallTop + 5, 5, 4, '#fbbf24');
		c.rect(wx + 1, cWallTop + 6, 3, 2, '#fef9c3');
		c.rect(wx + 2, cWallTop + 5, 1, 4, '#4a1815');
		c.rect(wx - 1, cWallTop + 9, 7, 1, '#e2f2ff');
		c.circleDither(wx + 2, cBase + 3, 6, '#d99b26', 0.34);
	}
	// Снежная крыша
	const peakX = cx0 + 12;
	for (let row = 0; row <= 8; row++) {
		const half = Math.round((row / 8) * 14);
		const ry = cWallTop - 8 + row;
		for (let x = peakX - half; x <= peakX + half; x++) {
			if (x === peakX - half || x === peakX + half || row === 0) c.set(x, ry, OUT);
			else c.set(x, ry, row < 4 || x < peakX ? '#eaf6ff' : '#a7cce8');
		}
	}
	// Снежный нанос у фундамента домика
	for (let dx = -2; dx <= cW + 2; dx++) {
		const dH = Math.round(1.5 + Math.sin(dx * 0.35) * 1);
		for (let dy = 0; dy < dH; dy++) c.set(cx0 + dx, cBase + 1 - dy, dy === 0 ? '#e4f3ff' : '#a8cce8');
	}

	// 8. ОДНА чистая величественная волна северного сияния (без слияния двух разных полос!)
	const aurSingle = new PixelCanvas(W, H);
	for (let x = 8; x < W - 10; x++) {
		const arch = Math.sin(((x - 8) / (W - 18)) * Math.PI);
		if (arch < 0.08) continue;
		const waveY = Math.round(34 - arch * 18 + Math.sin(x * 0.045) * 5);
		const ribbonH = Math.round(8 + arch * 16);
		for (let dy = 0; dy < ribbonH; dy++) {
			const u = dy / ribbonH;
			// Чёткий 4x4 Bayer-дизеринг: мягкий фиолетовый верх -> сочный бирюзово-изумрудный низ
			const edgeFade = Math.sin(u * Math.PI);
			if (edgeFade * arch * 0.92 < bayer(x, waveY + dy)) continue;
			const col = u < 0.28 ? '#8b5cf6' : u < 0.62 ? '#14b8a6' : u < 0.88 ? '#34d399' : '#a7f3d0';
			aurSingle.set(x, waveY + dy, col);
		}
	}

	// 9. РАВНОМЕРНО ВРАЩАЮЩИЙСЯ МАЯК (8 равных фаз по 12.5% = 0.45s каждая, без зависания в горизонте!)
	const beamCY = lampY + 4;
	const makeSymmetricBeams = (maxDist, spreadEnd, coreBoost) => {
		const b = new PixelCanvas(W, H);
		for (let dist = 5; dist <= maxDist; dist++) {
			const spread = 2.0 + (dist / maxDist) * spreadEnd;
			const falloff = 1 - dist / maxDist;
			for (let dy = -Math.ceil(spread); dy <= Math.ceil(spread); dy++) {
				const edgeFade = 1 - Math.abs(dy) / spread;
				if (edgeFade <= 0) continue;
				const intensity = falloff * edgeFade;
				const col = intensity > 0.56 ? '#ffffff' : intensity > 0.32 ? '#fef08a' : '#f59e0b';
				const thresh = bayer(dist, Math.abs(dy));
				if (intensity > 0.5 || intensity * coreBoost > thresh) {
					b.set(lx - dist, beamCY + dy, col);
					b.set(lx + dist, beamCY + dy, col);
				}
			}
		}
		return b;
	};

	const beamsFull = makeSymmetricBeams(74, 11.5, 1.15);
	const beams60 = makeSymmetricBeams(52, 9.2, 1.2);
	const beams30 = makeSymmetricBeams(28, 6.4, 1.28);
	const beams12 = makeSymmetricBeams(12, 4.2, 1.4);

	// Звёзды на небе
	const starRects = [];
	for (let i = 0; i < 54; i++) {
		const sx = Math.floor(rng() * W);
		const sy = Math.floor(2 + rng() * 68);
		if (sy >= mtnY(sx) - 4) continue;
		if (Math.abs(sx - lx) < 12 && sy > 42) continue;
		const cls = i % 3 === 0 ? 'tw1' : i % 3 === 1 ? 'tw2' : 'tw3';
		const col = i % 4 === 0 ? '#fef9c3' : i % 3 === 0 ? '#bae6fd' : '#ffffff';
		starRects.push(`    <rect class="${cls}" x="${sx}" y="${sy}" width="1" height="1" fill="${col}"/>`);
	}

	const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" preserveAspectRatio="xMidYMid slice" shape-rendering="crispEdges">
<style>
  .tw1 { animation: tw 3.2s steps(2) infinite; }
  .tw2 { animation: tw 4.1s steps(2) infinite 1.1s; }
  .tw3 { animation: tw 2.7s steps(2) infinite 0.6s; }
  .aur-wave { animation: aurShimmer 6.4s steps(4) infinite alternate; }
  /* Равномерное вращение фонаря маяка: 8 равных шагов по 12.5% (0.45s каждый) */
  .lh-full  { animation: lhFull  3.6s steps(1, end) infinite; }
  .lh-60    { animation: lh60    3.6s steps(1, end) infinite; }
  .lh-30    { animation: lh30    3.6s steps(1, end) infinite; }
  .lh-12    { animation: lh12    3.6s steps(1, end) infinite; }
  .lh-flash { animation: lhFlash 3.6s steps(1, end) infinite; }
  .sm { opacity: 0; }
  .sm1 { animation: smokeRise 4.8s steps(8) infinite 0s; }
  .sm2 { animation: smokeRise 4.8s steps(8) infinite 1.2s; }
  .sm3 { animation: smokeRise 4.8s steps(8) infinite 2.4s; }
  .sm4 { animation: smokeRise 4.8s steps(8) infinite 3.6s; }
  @keyframes tw { 0%, 100% { opacity: 1; } 50% { opacity: 0.25; } }
  @keyframes aurShimmer {
    0% { opacity: 0.58; transform: translateY(0px); }
    50% { opacity: 0.88; transform: translateY(-2px); }
    100% { opacity: 0.68; transform: translateY(-1px); }
  }
  @keyframes lhFull {
    0% { opacity: 0.92; }
    12.5%, 100% { opacity: 0; }
  }
  @keyframes lh60 {
    0% { opacity: 0; }
    12.5% { opacity: 0.94; }
    25% { opacity: 0; }
    87.5% { opacity: 0.94; }
    100% { opacity: 0; }
  }
  @keyframes lh30 {
    0% { opacity: 0; }
    25% { opacity: 0.96; }
    37.5% { opacity: 0; }
    75% { opacity: 0.96; }
    87.5%, 100% { opacity: 0; }
  }
  @keyframes lh12 {
    0% { opacity: 0; }
    37.5% { opacity: 0.98; }
    50% { opacity: 0; }
    62.5% { opacity: 0.98; }
    75%, 100% { opacity: 0; }
  }
  @keyframes lhFlash {
    0% { opacity: 0; }
    50% { opacity: 1; }
    62.5%, 100% { opacity: 0; }
  }
  @keyframes smokeRise {
    0% { transform: translate(0px, 0px); opacity: 0.85; }
    50% { transform: translate(4px, -9px); opacity: 0.55; }
    100% { transform: translate(9px, -18px); opacity: 0; }
  }
  @media (prefers-reduced-motion: reduce) {
    * { animation: none !important; }
    .lh-full { opacity: 0.88 !important; }
    .lh-60, .lh-30, .lh-12, .lh-flash { opacity: 0 !important; }
  }
</style>
<g>
${c.toImageTag('  ')}
</g>
<g>
${starRects.join('\n')}
</g>
<g class="aur-wave">
${aurSingle.toImageTag('  ')}
</g>
<g class="lh-full">
${beamsFull.toImageTag('  ')}
</g>
<g class="lh-60">
${beams60.toImageTag('  ')}
</g>
<g class="lh-30">
${beams30.toImageTag('  ')}
</g>
<g class="lh-12">
${beams12.toImageTag('  ')}
  <rect x="${lx - 3}" y="${beamCY - 2}" width="7" height="5" fill="#fef08a" opacity="0.6"/>
</g>
<g class="lh-flash">
  <rect x="${lx - 3}" y="${beamCY - 3}" width="7" height="7" fill="#fde047" opacity="0.72"/>
  <rect x="${lx - 7}" y="${beamCY}" width="15" height="1" fill="#fef9c3"/>
  <rect x="${lx}" y="${beamCY - 6}" width="1" height="13" fill="#fef9c3"/>
  <rect x="${lx - 2}" y="${beamCY - 2}" width="5" height="5" fill="#ffffff"/>
</g>${drawSmokeMarkup(chimX + 1, chimTop, '#dbeafe', '#94a3b8')}
</svg>
`;
	writeFileSync(join(OUT_DIR, 'bg_polar_aurora.svg'), svg, 'utf8');
	return svg.length;
}

// ============================================================================
// 2. ФОН «МОРОЗНОЕ УТРО» (bg_frosty_morning.svg — 240x150, ДНЕВНОЙ СВЕТЛЫЙ!)
//    Альпийские пики + ели со стволами + крепко стоящее шале с каменным цоколем
//    и сугробами + заборчик от угла дома по склону + анимированный дым
// ============================================================================
function buildBgFrostyMorning() {
	const W = 240, H = 150;
	const c = new PixelCanvas(W, H);
	const rng = makeRng(20202);
	const OUT = '#1a1518';

	// 1. Светлое ясное утреннее небо
	const sky = ['#4d9de0', '#7cc0f2', '#b3dffb', '#ddf2ff', '#fef0d6'];
	for (let y = 0; y < 96; y++) {
		const t = (y / 94) * (sky.length - 1);
		const i = Math.min(sky.length - 2, Math.floor(t));
		const f = t - i;
		for (let x = 0; x < W; x++) {
			c.set(x, y, f > bayer(x, y) ? sky[i + 1] : sky[i]);
		}
	}

	// 2. Тёплое утреннее солнце
	const sunX = 52, sunY = 32;
	c.circleDither(sunX, sunY, 24, '#fef3c7', 0.48);
	c.circleDither(sunX, sunY, 14, '#fef9c3', 0.72);
	for (let dy = -8; dy <= 8; dy++) {
		for (let dx = -8; dx <= 8; dx++) {
			if (dx * dx + dy * dy <= 58) c.set(sunX + dx, sunY + dy, dx * dx + dy * dy <= 25 ? '#ffffff' : '#fef08a');
		}
	}

	// 3. Пушистые облачка
	const drawCloud = (cx, cy, w) => {
		for (let dx = -w; dx <= w; dx++) {
			const h = Math.round(Math.cos((dx / (w + 1)) * Math.PI * 0.5) * 5 + Math.sin(dx * 0.45) * 1.4);
			for (let dy = 0; dy < h; dy++) c.set(cx + dx, cy - dy, dy > h - 3 ? '#ffffff' : '#e2f2ff');
			c.set(cx + dx, cy + 1, '#c2dff5');
		}
	};
	drawCloud(114, 28, 18);
	drawCloud(184, 22, 22);
	drawCloud(22, 46, 12);

	// 4. Чёткие угловатые альпийские пики
	const drawAlpinePeak = (px, topY, baseW, baseY) => {
		const h = baseY - topY;
		for (let y = topY; y < baseY; y++) {
			const f = (y - topY) / Math.max(1, h);
			const half = Math.round(f * baseW);
			const ridgeX = px + Math.round(Math.sin(f * 3.8) * 3 - f * 5);
			for (let x = px - half; x <= px + half; x++) {
				if (x <= ridgeX) {
					const sub = (ridgeX - x) / Math.max(1, half);
					c.set(x, y, f < 0.45 || sub < 0.35 ? '#ffffff' : bayer(x, y) < 0.6 ? '#eaf6ff' : '#d2eafa');
				} else {
					const sub = (x - ridgeX) / Math.max(1, half);
					c.set(x, y, sub < 0.22 ? '#b4d8f2' : bayer(x, y) < 0.5 ? '#87b5de' : '#6594c7');
				}
			}
		}
	};
	for (const [px, py, bw, by] of [
		[18, 60, 56, 110],
		[84, 68, 52, 110],
		[146, 54, 64, 110],
		[216, 62, 60, 110]
	]) drawAlpinePeak(px, py, bw, by);

	// 5. Заснеженные солнечные склоны (ровная площадка под шале y = 123 на x >= 158)
	const hill1Y = (x) => 99 + Math.round(Math.sin(x * 0.025 + 0.4) * 6);
	const hill2Y = (x) => 116 + Math.round(Math.cos(x * 0.03 - 0.5) * 4);
	for (let y = 92; y < H; y++) {
		for (let x = 0; x < W; x++) {
			const h1 = hill1Y(x);
			const h2 = hill2Y(x);
			if (y < h1) continue;
			if (y < h2) {
				const d = (y - h1) / Math.max(1, h2 - h1);
				c.set(x, y, d < 0.45 ? '#eef8ff' : bayer(x, y) < 0.5 ? '#d0e8fa' : '#a8cee8');
			} else {
				const d = (y - h2) / (H - h2);
				const ridge = Math.sin(x * 0.05 + y * 0.14) * 0.12;
				const l = 0.88 - d * 0.44 + ridge;
				c.set(x, y, l > 0.72 ? '#ffffff' : l > 0.5 ? (bayer(x, y) < 0.5 ? '#e4f3ff' : '#c2dff5') : '#96bfe0');
			}
		}
	}

	// 6. Дневные ели СО СТВОЛАМИ и тенями на снегу!
	const dayPineOpts = {
		outline: '#102924',
		dark: '#184f3a',
		mid: '#2a7a52',
		snowHi: '#ffffff',
		snowMid: '#cbe6fa',
		trunkDark: '#472512',
		trunkMid: '#733f22',
		shadowCol: '#8eb8dc',
		lightLeft: true
	};
	for (const [px, gy, ph] of [
		[14, 121, 30], [30, 118, 24], [46, 125, 34], [64, 119, 22],
		[138, 117, 21], [151, 120, 26], [164, 121, 22], [231, 125, 30]
	]) {
		drawGroundedPine(c, px, gy, ph, dayPineOpts);
	}

	// 7. КРЕПКО СТОЯЩЕЕ АЛЬПИЙСКОЕ ШАЛЕ НА КАМЕННОМ ЦОКОЛЕ С СУГРОБАМИ (x = 178..218, base = 126)
	const cx0 = 178, cBase = 126, cW = 40, cH = 19, cWallTop = cBase - cH;

	// Длинная голубая утренняя тень от солнца (падает вправо-вниз по снегу)
	for (let y = cBase; y <= cBase + 6; y++) {
		const shift = (y - cBase) * 2;
		c.rect(cx0 + 2 + shift, y, cW + 2, 1, y < cBase + 3 ? '#87b3d9' : '#a8cee8');
	}

	// Труба
	const chimX = cx0 + 27;
	const chimTop = cWallTop - 16;
	c.rect(chimX - 1, chimTop - 1, 7, 13, OUT);
	c.rect(chimX, chimTop, 5, 12, '#9e4738');
	c.rect(chimX + 3, chimTop, 2, 12, '#6b2a20');
	c.rect(chimX - 1, chimTop, 7, 2, '#ffffff');

	// Бревенчатая стена + каменный фундамент внизу
	c.rect(cx0 - 1, cWallTop, cW + 2, cH + 3, OUT);
	for (let y = 0; y < cH; y++) {
		c.rect(cx0, cWallTop + y, cW, 1, y % 3 === 0 ? '#a8693c' : y % 3 === 1 ? '#874f29' : '#5e3418');
	}
	c.rect(cx0, cWallTop, cW, 2, '#472611');
	// Каменный цоколь (сидит в земле)
	c.rect(cx0, cBase - 1, cW, 3, '#64748b');
	for (let bx = cx0; bx < cx0 + cW; bx += 5) {
		c.rect(bx, cBase - 1, 1, 3, '#334155');
		c.rect(bx + 1, cBase - 1, 3, 1, '#94a3b8');
	}

	// Дверь + крыльцо со ступенькой + венок
	c.rect(cx0 + 25, cBase - 12, 9, 12, OUT);
	c.rect(cx0 + 26, cBase - 11, 7, 11, '#5c3118');
	c.set(cx0 + 31, cBase - 6, '#facc15');
	c.rect(cx0 + 28, cBase - 9, 3, 3, '#1e7a46');
	c.set(cx0 + 29, cBase - 8, '#ef4444');
	c.rect(cx0 + 24, cBase + 1, 11, 2, '#475569');

	// Тёплые окна
	for (const wx of [cx0 + 5, cx0 + 15]) {
		const wy = cWallTop + 5;
		c.rect(wx - 1, wy - 1, 8, 8, OUT);
		c.rect(wx, wy, 6, 6, '#fbbf24');
		c.rect(wx + 1, wy + 1, 4, 4, '#fef08a');
		c.rect(wx + 2, wy, 1, 6, '#5e3418');
		c.rect(wx, wy + 3, 6, 1, '#5e3418');
		c.rect(wx - 1, wy + 6, 8, 1, '#ffffff');
	}

	// Толстая снежная крыша
	const peakX = cx0 + 20;
	for (let row = 0; row <= 13; row++) {
		const half = Math.round((row / 13) * 24);
		const ry = cWallTop - 13 + row;
		for (let x = peakX - half; x <= peakX + half; x++) {
			if (x === peakX - half || x === peakX + half || row === 0) c.set(x, ry, OUT);
			else c.set(x, ry, row < 5 || x < peakX ? '#ffffff' : '#cbe6fa');
		}
	}
	c.rect(peakX - 2, cWallTop - 7, 5, 5, OUT);
	c.rect(peakX - 1, cWallTop - 6, 3, 3, '#fbbf24');
	c.set(peakX, cWallTop - 5, '#fef9c3');

	// Пушистые сугробы, наметенные прямо у стен шале (полностью убирают эффект полёта!)
	for (let dx = -4; dx <= cW + 4; dx++) {
		if (dx >= 24 && dx <= 35) continue; // проход к двери расчищен
		const hS = Math.round(2 + Math.sin(dx * 0.3) * 1.2);
		for (let dy = 0; dy < hS; dy++) c.set(cx0 + dx, cBase + 2 - dy, dy === hS - 1 ? '#ffffff' : '#d6ebfc');
	}

	// Уютный деревянный заборчик, стыкующийся прямо к левому углу дома (x = 148..178), с тенями и снегом у столбиков!
	const fBase = cBase + 1;
	c.rect(147, fBase - 5, 31, 1, '#5e3418');
	c.rect(147, fBase - 4, 31, 1, '#8c5634');
	c.rect(147, fBase - 2, 31, 1, '#5e3418');
	for (let fx = 147; fx <= 174; fx += 7) {
		// Тень столбика на снегу
		c.rect(fx + 1, fBase + 1, 4, 1, '#8eb8dc');
		// Столбик в снежном сугробике
		c.rect(fx - 1, fBase - 7, 4, 8, OUT);
		c.rect(fx, fBase - 6, 2, 7, '#754325');
		c.set(fx, fBase - 6, '#a8693c');
		c.rect(fx, fBase - 7, 2, 1, '#ffffff');
		c.rect(fx - 1, fBase, 4, 1, '#ffffff');
	}

	// 8. Искрящиеся блики на снегу
	const glints = [];
	for (let i = 0; i < 24; i++) {
		const gx = Math.floor(8 + rng() * (W - 16));
		const gy = Math.floor(124 + rng() * 22);
		const cls = i % 3 === 0 ? 'gl1' : i % 3 === 1 ? 'gl2' : 'gl3';
		glints.push(`    <rect class="${cls}" x="${gx}" y="${gy}" width="1" height="1" fill="#ffffff"/>`);
	}

	const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" preserveAspectRatio="xMidYMid slice" shape-rendering="crispEdges">
<style>
  .gl1 { animation: gl 2.4s steps(2) infinite; }
  .gl2 { animation: gl 3.1s steps(2) infinite 0.8s; }
  .gl3 { animation: gl 2.8s steps(2) infinite 1.5s; }
  .sm { opacity: 0; }
  .sm1 { animation: smokeRise 5.2s steps(8) infinite 0s; }
  .sm2 { animation: smokeRise 5.2s steps(8) infinite 1.3s; }
  .sm3 { animation: smokeRise 5.2s steps(8) infinite 2.6s; }
  .sm4 { animation: smokeRise 5.2s steps(8) infinite 3.9s; }
  @keyframes gl { 0%, 100% { opacity: 1; } 50% { opacity: 0.15; } }
  @keyframes smokeRise {
    0% { transform: translate(0px, 0px); opacity: 0.88; }
    50% { transform: translate(4px, -10px); opacity: 0.55; }
    100% { transform: translate(10px, -20px); opacity: 0; }
  }
  @media (prefers-reduced-motion: reduce) { * { animation: none !important; } }
</style>
<g>
${c.toImageTag('  ')}
</g>
<g>
${glints.join('\n')}
</g>${drawSmokeMarkup(chimX + 2, chimTop, '#ffffff', '#dbeafe')}
</svg>
`;
	writeFileSync(join(OUT_DIR, 'bg_frosty_morning.svg'), svg, 'utf8');
	return svg.length;
}

// ============================================================================
// 3. ФОН «ЛЕСНАЯ ПОЛНОЧЬ» (bg_newyear_midnight.svg — 240x150)
//    Ночная тайга (ели со стволами!) + полумесяц + украшенная пиксельными
//    игрушками и мигающими гирляндами ёлка + 3 подарка с красивыми бантиками!
// ============================================================================
function buildBgNewyearMidnight() {
	const W = 240, H = 150;
	const c = new PixelCanvas(W, H);
	const rng = makeRng(30303);
	const OUT = '#070f1a';

	// 1. Ночное небо
	const sky = ['#030612', '#070f24', '#0c1b3a', '#13284f', '#1c3863'];
	for (let y = 0; y < 104; y++) {
		const t = (y / 102) * (sky.length - 1);
		const i = Math.min(sky.length - 2, Math.floor(t));
		const f = t - i;
		for (let x = 0; x < W; x++) c.set(x, y, f > bayer(x, y) ? sky[i + 1] : sky[i]);
	}

	// 2. Полумесяц слева-сверху
	const mx = 50, my = 28;
	c.circleDither(mx, my, 18, '#203f6b', 0.42);
	c.circleDither(mx, my, 11, '#3b6496', 0.5);
	for (let dy = -8; dy <= 8; dy++) {
		for (let dx = -8; dx <= 8; dx++) {
			if (dx * dx + dy * dy <= 58) {
				const cut = (dx - 4) ** 2 + (dy + 2) ** 2 <= 44;
				if (!cut) c.set(mx + dx, my + dy, dx < -1 ? '#fef9d4' : '#e6d48e');
			}
		}
	}

	// 3. Дальний серебристый лес
	for (let x = 0; x < W; x++) {
		const ridge = 92 + Math.round(Math.sin(x * 0.035) * 6 + Math.cos(x * 0.09) * 3);
		for (let y = ridge; y < 118; y++) c.set(x, y, y - ridge < 3 ? '#3b5d85' : '#162a47');
	}

	// 4. Заснеженная поляна (рисуем до передних елей, чтобы стволы и тени ложились поверх снега!)
	const snowTopY = (x) => 115 + Math.round(Math.sin(x * 0.04) * 3);
	for (let y = 112; y < H; y++) {
		for (let x = 0; x < W; x++) {
			const top = snowTopY(x);
			if (y < top) continue;
			const d = (y - top) / (H - top);
			const wave = Math.sin(x * 0.06 + y * 0.12) * 0.14;
			const l = 0.82 - d * 0.45 + wave;
			c.set(x, y, l > 0.7 ? '#d8ecfc' : l > 0.46 ? (bayer(x, y) < 0.5 ? '#a5cbe8' : '#709ac4') : '#446894');
		}
	}

	// 5. Ели ночного леса СО СТВОЛАМИ и тенями на снегу!
	const nightPineOpts = {
		outline: '#06101c',
		dark: '#0b2030',
		mid: '#153445',
		snowHi: '#bcdbf5',
		snowMid: '#7ba6cf',
		trunkDark: '#24120c',
		trunkMid: '#472518',
		shadowCol: '#4b709c',
		lightLeft: true
	};
	for (const [px, gy, ph] of [
		[11, 121, 38], [28, 120, 30], [46, 123, 42], [65, 120, 32], [84, 118, 26],
		[104, 117, 22], [134, 118, 24], [149, 121, 30], [231, 123, 38]
	]) {
		drawGroundedPine(c, px, gy, ph, nightPineOpts);
	}

	// 6. ГЛАВНАЯ ЛЕСНАЯ ЕЛЬ СПРАВА (cx = 190, y = 44..134) С ИГРУШКАМИ, ГИРЛЯНДАМИ И ПОДАРКАМИ С БАНТИКАМИ!
	const tx = 190;
	c.circleDither(tx, 136, 30, '#446894', 0.68);
	c.rect(tx - 4, 122, 9, 14, OUT);
	c.rect(tx - 3, 122, 7, 13, '#4a2518');
	c.rect(tx - 1, 122, 3, 13, '#6e3b25');

	const pineMask = new Uint8Array(W * H);
	const tiers = 8;
	for (let tier = tiers - 1; tier >= 0; tier--) {
		const p0 = tier / tiers;
		const p1 = (tier + 1) / tiers;
		const yTop = Math.round(45 + Math.pow(p0, 0.94) * 74);
		const yBot = Math.round(52 + Math.pow(p1, 0.94) * 76);
		const halfBot = Math.round(6 + Math.pow(p1, 0.91) * 32);
		const halfTop = Math.round(tier === 0 ? 1 : Math.max(2, halfBot * 0.34));
		const boughs = 3 + Math.round(p1 * 4);

		for (let y = yTop; y <= yBot + 3; y++) {
			const fy = Math.max(0, Math.min(1, (y - yTop) / Math.max(1, yBot - yTop)));
			const baseHalf = halfTop + (halfBot - halfTop) * Math.pow(fy, 0.85);
			for (let x = Math.floor(tx - baseHalf - 2); x <= Math.ceil(tx + baseHalf + 2); x++) {
				const dx = x - tx;
				const adx = Math.abs(dx);
				const nx = adx / Math.max(1, baseHalf);
				if (nx > 1.05) continue;
				const wave = Math.cos(nx * Math.PI * boughs);
				const localBot = yBot + Math.round(wave * 1.5 + nx * nx * 2);
				if (y > localBot || adx > baseHalf + 0.8) continue;

				const isSnow = adx > baseHalf - 1.5 && fy > 0.35 && fy < 0.82 && dx < 0;
				let col;
				if (isSnow) col = '#d8ecfc';
				else {
					const v = Math.max(0, Math.min(1, 0.48 - (dx / Math.max(8, baseHalf)) * 0.28 + wave * 0.18 - (fy < 0.22 && tier > 0 ? 0.3 : 0)));
					col = v < 0.25 ? '#0e222e' : v < 0.48 ? '#153d3d' : v < 0.72 ? '#1f614a' : '#38945c';
				}
				c.set(x, y, col);
				pineMask[y * W + x] = 1;
			}
		}
	}
	for (let y = 42; y < 134; y++) {
		for (let x = tx - 42; x <= tx + 42; x++) {
			if (pineMask[y * W + x]) continue;
			if (pineMask[y * W + x - 1] || pineMask[y * W + x + 1] || pineMask[(y - 1) * W + x] || pineMask[(y + 1) * W + x]) {
				c.set(x, y, OUT);
			}
		}
	}

	// Звезда на макушке
	const starPts = [[0, -4, '#fffdf0'], [0, -3, '#fde047'], [-1, -2, '#fde047'], [0, -2, '#ffffff'], [1, -2, '#fde047'], [-3, -1, '#f59e0b'], [-2, -1, '#fde047'], [-1, -1, '#ffffff'], [0, -1, '#ffffff'], [1, -1, '#ffffff'], [2, -1, '#fde047'], [3, -1, '#f59e0b'], [-1, 0, '#f59e0b'], [0, 0, '#fde047'], [1, 0, '#f59e0b'], [0, 1, '#d97706']];
	for (const [dx, dy, col] of starPts) c.set(tx + dx, 41 + dy, col);

	// ЁЛОЧНЫЕ ПИКСЕЛЬНЫЕ ИГРУШКИ НА ВЕТКАХ (шарики + звёздочка + золотой колокольчик!)
	const drawBauble = (bx, by, dark, main, hi) => {
		c.set(bx, by - 3, '#facc15'); // петелька
		c.rect(bx - 2, by - 2, 5, 5, OUT);
		c.rect(bx - 1, by - 1, 3, 3, main);
		c.set(bx + 1, by + 1, dark);
		c.set(bx - 1, by - 1, hi);
		c.set(bx, by - 1, '#ffffff');
	};
	const baubles = [
		[tx - 4, 58, '#881326', '#ef4444', '#fda4af'],
		[tx + 6, 66, '#92400e', '#facc15', '#fef9c3'],
		[tx - 10, 74, '#0c4a6e', '#38bdf8', '#e0f2fe'],
		[tx + 2, 81, '#581c87', '#a855f7', '#e9d5ff'],
		[tx + 14, 86, '#881326', '#ef4444', '#fda4af'],
		[tx - 16, 94, '#92400e', '#facc15', '#fef9c3'],
		[tx - 3, 99, '#065f46', '#34d399', '#d1fae5'],
		[tx + 11, 104, '#0c4a6e', '#38bdf8', '#e0f2fe'],
		[tx - 21, 114, '#581c87', '#a855f7', '#e9d5ff'],
		[tx - 7, 118, '#881326', '#ef4444', '#fda4af'],
		[tx + 18, 117, '#92400e', '#facc15', '#fef9c3']
	];
	for (const [bx, by, d, m, h] of baubles) drawBauble(bx, by, d, m, h);

	// 3 ПОДАРКА ПОД ЁЛКОЙ С ПЫШНЫМИ ПИКСЕЛЬНЫМИ БАНТИКАМИ!
	const drawGiftWithBow = (gx, gy, w, h, dark, main, hi, rib, ribHi) => {
		const midX = Math.floor(w / 2);
		c.rect(gx - 1, gy + h, w + 2, 2, '#446894'); // тень
		c.rect(gx - 1, gy - 1, w + 2, h + 2, OUT);
		c.rect(gx, gy, w, h, main);
		c.rect(gx, gy, w, 2, hi);
		c.rect(gx + w - 2, gy + 2, 2, h - 2, dark);
		c.rect(gx, gy + 2, w, 1, OUT); // стык крышки
		// Лента крестом
		c.rect(gx + midX, gy, 2, h, rib);
		c.rect(gx + midX, gy, 1, 2, ribHi);
		// Пиксельный бантик сверху!
		c.rect(gx + midX - 3, gy - 3, 8, 2, OUT);
		c.set(gx + midX - 2, gy - 2, rib);
		c.set(gx + midX - 1, gy - 3, ribHi);
		c.set(gx + midX, gy - 2, ribHi);
		c.set(gx + midX + 1, gy - 2, ribHi);
		c.set(gx + midX + 2, gy - 3, ribHi);
		c.set(gx + midX + 3, gy - 2, rib);
	};
	drawGiftWithBow(tx - 20, 128, 13, 10, '#881326', '#dc2626', '#f87171', '#eab308', '#fef08a');
	drawGiftWithBow(tx - 4, 130, 12, 9, '#1e3a8a', '#2563eb', '#60a5fa', '#cbd5e1', '#ffffff');
	drawGiftWithBow(tx + 10, 127, 13, 11, '#065f46', '#16a34a', '#4ade80', '#eab308', '#fef08a');

	// Мигающие пиксельные гирлянды (4 фазы)
	const bulbGroups = [[], [], [], []];
	const bCols = [['#fef08a', '#f59e0b'], ['#fda4af', '#ef4444'], ['#bae6fd', '#38bdf8'], ['#bbf7d0', '#22c55e']];
	const strandYs = [62, 78, 96, 114];
	strandYs.forEach((sy, sIdx) => {
		const frac = (sy - 45) / 80;
		const half = Math.round((5 + Math.pow(frac, 0.91) * 30) * 0.88);
		const x0 = tx - half, x1 = tx + half;
		const sag = 3 + sIdx * 1.4;
		for (let i = 0; i <= half * 2; i++) {
			const u = i / Math.max(1, half * 2);
			const wx = Math.round(x0 + (x1 - x0) * u);
			const wy = Math.round(sy + Math.sin(u * Math.PI) * sag);
			if (pineMask[wy * W + wx]) c.set(wx, wy, '#0a1822');
		}
		const count = 4 + sIdx * 2;
		for (let b = 0; b < count; b++) {
			const u = (b + 0.5) / count;
			const bx = Math.round(x0 + (x1 - x0) * u);
			const by = Math.round(sy + Math.sin(u * Math.PI) * sag);
			const g = (sIdx + b) % 4;
			const [core, glow] = bCols[g];
			bulbGroups[g].push(
				`    <rect x="${bx - 1}" y="${by}" width="3" height="1" fill="${glow}" opacity="0.7"/>`,
				`    <rect x="${bx}" y="${by - 1}" width="1" height="3" fill="${glow}" opacity="0.7"/>`,
				`    <rect x="${bx}" y="${by}" width="1" height="1" fill="${core}"/>`
			);
		}
	});

	const starRects = [];
	for (let i = 0; i < 60; i++) {
		const sx = Math.floor(rng() * W);
		const sy = Math.floor(2 + rng() * 82);
		if ((sx - mx) ** 2 + (sy - my) ** 2 < 160) continue;
		if (Math.abs(sx - tx) < 38 && sy > 36) continue;
		const cls = i % 3 === 0 ? 'tw1' : i % 3 === 1 ? 'tw2' : 'tw3';
		starRects.push(`    <rect class="${cls}" x="${sx}" y="${sy}" width="1" height="1" fill="${i % 4 === 0 ? '#fef9c3' : '#ffffff'}"/>`);
	}

	const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" preserveAspectRatio="xMidYMid slice" shape-rendering="crispEdges">
<style>
  .tw1 { animation: tw 3.0s steps(2) infinite; }
  .tw2 { animation: tw 3.9s steps(2) infinite 1.0s; }
  .tw3 { animation: tw 2.5s steps(2) infinite 0.5s; }
  .bg0 { animation: blink 1.6s steps(2) infinite 0.0s; }
  .bg1 { animation: blink 1.6s steps(2) infinite 0.4s; }
  .bg2 { animation: blink 1.6s steps(2) infinite 0.8s; }
  .bg3 { animation: blink 1.6s steps(2) infinite 1.2s; }
  @keyframes tw { 0%, 100% { opacity: 1; } 50% { opacity: 0.25; } }
  @keyframes blink { 0% { opacity: 1; } 50% { opacity: 0.25; } }
  @media (prefers-reduced-motion: reduce) { * { animation: none !important; } }
</style>
<g>
${c.toImageTag('  ')}
</g>
<g>
${starRects.join('\n')}
</g>
<g class="bg0">
${bulbGroups[0].join('\n')}
</g>
<g class="bg1">
${bulbGroups[1].join('\n')}
</g>
<g class="bg2">
${bulbGroups[2].join('\n')}
</g>
<g class="bg3">
${bulbGroups[3].join('\n')}
</g>
</svg>
`;
	writeFileSync(join(OUT_DIR, 'bg_newyear_midnight.svg'), svg, 'utf8');
	return svg.length;
}

// ============================================================================
// 4. РАМКА «ХВОЙНЫЙ ВЕНОК» (frame_pine_wreath.svg + -lite.svg — 96x96)
// ============================================================================
function buildFramePineWreath() {
	const S = 96;
	const cx = 48, cy = 48;
	const c = new PixelCanvas(S, S);
	const mask = new Uint8Array(S * S);

	for (let y = 0; y < S; y++) {
		for (let x = 0; x < S; x++) {
			const dx = x + 0.5 - cx;
			const dy = y + 0.5 - cy;
			const r = Math.hypot(dx, dy);
			const ang = Math.atan2(dy, dx);
			const outerBump = Math.sin(ang * 14) * 1.6 + Math.cos(ang * 28 + 0.6) * 0.9;
			const innerBump = Math.sin(ang * 12 + 0.4) * 0.7;
			const rIn = 22.8 + innerBump;
			const rOut = 31.2 + outerBump;
			if (r < rIn || r > rOut) continue;

			mask[y * S + x] = 1;
			const radial = (r - rIn) / (rOut - rIn);
			const lightDir = (-dx - dy) / 48;
			const tuft = Math.sin(ang * 14 + radial * 3.2) * 0.25;
			const v = Math.max(0, Math.min(1, 0.48 + lightDir * 0.22 + tuft + (radial > 0.55 ? 0.14 : -0.1)));
			const d = bayer(x, y);
			let col;
			if (v < 0.24) col = '#0d262b';
			else if (v < 0.48) col = (v - 0.24) / 0.24 > d ? '#1a5241' : '#123a35';
			else if (v < 0.74) col = (v - 0.48) / 0.26 > d ? '#2f8252' : '#1a5241';
			else col = '#53b367';
			c.set(x, y, col);
		}
	}

	for (let y = 1; y < S - 1; y++) {
		for (let x = 1; x < S - 1; x++) {
			if (mask[y * S + x]) continue;
			if (mask[y * S + x - 1] || mask[y * S + x + 1] || mask[(y - 1) * S + x] || mask[(y + 1) * S + x]) {
				c.set(x, y, '#08121b');
			}
		}
	}

	for (const deg of [-90, -45, 0, 40, 140, 180, -135]) {
		const rad = (deg * Math.PI) / 180;
		const bx = Math.round(cx + Math.cos(rad) * 27.5);
		const by = Math.round(cy + Math.sin(rad) * 27.5);
		for (const [ox, oy] of [[0, 0], [2, 1], [-1, 2]]) c.rect(bx + ox - 1, by + oy - 1, 3, 3, '#08121b');
		for (const [ox, oy] of [[0, 0], [2, 1], [-1, 2]]) {
			c.set(bx + ox, by + oy, '#ef4444');
			c.set(bx + ox - 1, by + oy, '#b91c1c');
			c.set(bx + ox, by + oy - 1, '#fda4af');
		}
	}

	const bowSprite = [
		'....oo.....oo....',
		'...orpo...opro...',
		'..orhhpo.ophhro..',
		'..orrrrooorrrro..',
		'..ormrrooyorrro..',
		'...oooomyymooo...',
		'.....ooyyyoo.....',
		'....orrmomrro....',
		'...orrmo.omrro...',
		'...ormo...omro...',
		'..ormo.....omro..',
		'..ooo.......ooo..'
	];
	const bowPal = { o: '#1a070d', m: '#991b1b', r: '#dc2626', p: '#f87171', h: '#fecaca', y: '#facc15' };
	for (let ry = 0; ry < bowSprite.length; ry++) {
		for (let rx = 0; rx < bowSprite[ry].length; rx++) {
			const ch = bowSprite[ry][rx];
			if (ch !== '.' && bowPal[ch]) c.set(cx - 8 + rx, 71 + ry, bowPal[ch]);
		}
	}

	const lightGroups = [[], [], []];
	const lightAngles = [-112, -68, -22, 20, 62, 118, 160, -158];
	const lightCols = [['#fffbeb', '#facc15'], ['#ffe4e6', '#fb7185'], ['#e0f2fe', '#38bdf8']];
	lightAngles.forEach((deg, idx) => {
		const rad = (deg * Math.PI) / 180;
		const lx = Math.round(cx + Math.cos(rad) * 28.5);
		const ly = Math.round(cy + Math.sin(rad) * 28.5);
		const g = idx % 3;
		const [core, glow] = lightCols[g];
		lightGroups[g].push(
			`    <rect x="${lx - 1}" y="${ly}" width="3" height="1" fill="${glow}" opacity="0.8"/>`,
			`    <rect x="${lx}" y="${ly - 1}" width="1" height="3" fill="${glow}" opacity="0.8"/>`,
			`    <rect x="${lx}" y="${ly}" width="1" height="1" fill="${core}"/>`
		);
	});

	const animSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${S} ${S}" width="${S}" height="${S}" shape-rendering="crispEdges">
<style>
  .lg0 { animation: lg 1.8s steps(2) infinite 0.0s; }
  .lg1 { animation: lg 1.8s steps(2) infinite 0.6s; }
  .lg2 { animation: lg 1.8s steps(2) infinite 1.2s; }
  @keyframes lg { 0% { opacity: 1; } 50% { opacity: 0.3; } }
  @media (prefers-reduced-motion: reduce) { * { animation: none !important; } }
</style>
<g>
${c.toImageTag('  ')}
</g>
<g class="lg0">
${lightGroups[0].join('\n')}
</g>
<g class="lg1">
${lightGroups[1].join('\n')}
</g>
<g class="lg2">
${lightGroups[2].join('\n')}
</g>
</svg>
`;
	const liteSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${S} ${S}" width="${S}" height="${S}" shape-rendering="crispEdges">
<g>
${c.toImageTag('  ')}
${lightGroups.flat().join('\n')}
</g>
</svg>
`;
	writeFileSync(join(OUT_DIR, 'frame_pine_wreath.svg'), animSvg, 'utf8');
	writeFileSync(join(OUT_DIR, 'frame_pine_wreath-lite.svg'), liteSvg, 'utf8');
	return animSvg.length;
}

// ============================================================================
// 5. РАМКА «ЗИМНЕЕ СОЗВЕЗДИЕ» (frame_starlight.svg + -lite.svg — 96x96)
//    Утончённое серебристо-золотое небесное кольцо + Полярная звезда + созвездия
// ============================================================================
function buildFrameStarlight() {
	const S = 96;
	const cx = 48, cy = 48;
	const c = new PixelCanvas(S, S);

	// 1. Тонкое изящное небесное двойное кольцо (без грубой ряби!)
	for (let y = 0; y < S; y++) {
		for (let x = 0; x < S; x++) {
			const dx = x + 0.5 - cx;
			const dy = y + 0.5 - cy;
			const r = Math.hypot(dx, dy);
			if (r < 23.2 || r > 28.4) continue;

			if (r < 24.1 || r > 27.5) {
				c.set(x, y, '#070e1c');
			} else if (r < 25.3) {
				// Внутренний светло-голубой звёздный ободок
				c.set(x, y, (-dx - dy) > 0 ? '#bae6fd' : '#38bdf8');
			} else {
				// Внешний золотой обод
				c.set(x, y, (-dx - dy) > 0 ? '#fef08a' : '#eab308');
			}
		}
	}

	// Внешняя тонкая пунктирная небесная орбита (r = 32.5)
	for (let deg = 0; deg < 360; deg += 15) {
		if (deg > 245 && deg < 295) continue; // место под Полярную звезду сверху
		const rad = (deg * Math.PI) / 180;
		const ox = Math.round(cx + Math.cos(rad) * 32.5);
		const oy = Math.round(cy + Math.sin(rad) * 32.5);
		c.set(ox, oy, deg % 30 === 0 ? '#7dd3fc' : '#335c91');
	}

	// 3 изящных мини-кристалла созвездия (лево, право, низ)
	for (const [px, py] of [[cx - 28, cy], [cx + 28, cy], [cx, cy + 28]]) {
		c.rect(px - 1, py - 1, 3, 3, '#070e1c');
		c.set(px, py, '#ffffff');
		c.set(px - 1, py, '#7dd3fc');
		c.set(px + 1, py, '#7dd3fc');
		c.set(px, py - 1, '#fef08a');
		c.set(px, py + 1, '#fef08a');
	}

	// Яркая изящная 13x13 Полярная звезда на вершине (cx=48, cy=19)
	const polarSprite = [
		'......w......',
		'......c......',
		'.....cwc.....',
		'....oywyo....',
		'..c.ywWwy.c..',
		'.cwyWWWWwyc..',
		'wcWWWWWWWWcw.',
		'.cwyWWWWwyc..',
		'..c.ywWwy.c..',
		'....oywyo....',
		'.....cwc.....',
		'......c......',
		'......w......'
	];
	const pPal = { o: '#070e1c', c: '#38bdf8', y: '#facc15', w: '#fef08a', W: '#ffffff' };
	for (let ry = 0; ry < polarSprite.length; ry++) {
		for (let rx = 0; rx < polarSprite[ry].length; rx++) {
			const ch = polarSprite[ry][rx];
			if (ch !== '.' && pPal[ch]) c.set(cx - 6 + rx, 13 + ry, pPal[ch]);
		}
	}

	// Мерцающие звёздочки-созвездия по внешнему ореолу (3 фазы)
	const spGroups = [[], [], []];
	const starSpots = [
		[22, 22, true], [74, 23, true], [14, 42, false], [82, 40, false],
		[16, 63, true], [80, 62, true], [29, 78, false], [67, 77, false],
		[35, 16, false], [61, 16, false], [40, 82, true], [56, 82, true]
	];
	starSpots.forEach(([sx, sy, cross], idx) => {
		const g = idx % 3;
		const col = idx % 2 === 0 ? '#fef08a' : '#7dd3fc';
		if (cross) {
			spGroups[g].push(
				`    <rect x="${sx - 1}" y="${sy}" width="3" height="1" fill="${col}"/>`,
				`    <rect x="${sx}" y="${sy - 1}" width="1" height="3" fill="${col}"/>`,
				`    <rect x="${sx}" y="${sy}" width="1" height="1" fill="#ffffff"/>`
			);
		} else {
			spGroups[g].push(`    <rect x="${sx}" y="${sy}" width="1" height="1" fill="${col}"/>`);
		}
	});

	const animSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${S} ${S}" width="${S}" height="${S}" shape-rendering="crispEdges">
<style>
  .sp0 { animation: sp 2.4s steps(2) infinite 0.0s; }
  .sp1 { animation: sp 2.4s steps(2) infinite 0.8s; }
  .sp2 { animation: sp 2.4s steps(2) infinite 1.6s; }
  @keyframes sp { 0% { opacity: 1; } 50% { opacity: 0.2; } }
  @media (prefers-reduced-motion: reduce) { * { animation: none !important; } }
</style>
<g>
${c.toImageTag('  ')}
</g>
<g class="sp0">
${spGroups[0].join('\n')}
</g>
<g class="sp1">
${spGroups[1].join('\n')}
</g>
<g class="sp2">
${spGroups[2].join('\n')}
</g>
</svg>
`;
	const liteSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${S} ${S}" width="${S}" height="${S}" shape-rendering="crispEdges">
<g>
${c.toImageTag('  ')}
${spGroups.flat().join('\n')}
</g>
</svg>
`;
	writeFileSync(join(OUT_DIR, 'frame_starlight.svg'), animSvg, 'utf8');
	writeFileSync(join(OUT_DIR, 'frame_starlight-lite.svg'), liteSvg, 'utf8');
	return animSvg.length;
}

function buildPixelSnowTile() {
	const rng = makeRng(99927);
	const rects = [];
	for (let i = 0; i < 42; i++) {
		const x = Math.floor(rng() * 512);
		const y = Math.floor(rng() * 512);
		const s = i % 5 === 0 ? 4 : i % 2 === 0 ? 3 : 2;
		const op = i % 3 === 0 ? '0.85' : '0.52';
		rects.push(`  <rect x="${x}" y="${y}" width="${s}" height="${s}" fill="#ffffff" opacity="${op}"/>`);
	}
	const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 520 520" width="520" height="520" shape-rendering="crispEdges">\n${rects.join('\n')}\n</svg>\n`;
	writeFileSync(join(OUT_DIR, 'snow-tile.svg'), svg, 'utf8');
	return svg.length;
}

const sizes = {
	bg_polar_aurora: Math.round(buildBgPolarAurora() / 1024) + ' KB',
	bg_frosty_morning: Math.round(buildBgFrostyMorning() / 1024) + ' KB',
	bg_newyear_midnight: Math.round(buildBgNewyearMidnight() / 1024) + ' KB',
	frame_pine_wreath: Math.round(buildFramePineWreath() / 1024) + ' KB',
	frame_starlight: Math.round(buildFrameStarlight() / 1024) + ' KB',
	snow_tile: Math.round(buildPixelSnowTile() / 1024) + ' KB'
};
console.log('Generated polished 16-bit pixel-art cosmetics:', sizes);
