import * as THREE from 'three';

export interface ProceduralTextureSet {
  concreteMap: THREE.CanvasTexture;
  concreteBump: THREE.CanvasTexture;
  asphaltMap: THREE.CanvasTexture;
  asphaltBump: THREE.CanvasTexture;
  sandDirtMap: THREE.CanvasTexture;
  containerRedMap: THREE.CanvasTexture;
  containerBlueMap: THREE.CanvasTexture;
  containerOliveMap: THREE.CanvasTexture;
  containerBump: THREE.CanvasTexture;
  hazardStripeMap: THREE.CanvasTexture;
  crateWoodMap: THREE.CanvasTexture;
  metalPlateMap: THREE.CanvasTexture;
  camoClothMap: THREE.CanvasTexture;
  helipadMap: THREE.CanvasTexture;
  contactShadowMap: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  repeatX = 1,
  repeatY = 1,
  anisotropy = 4
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

function addNoise(ctx: CanvasRenderingContext2D, w: number, h: number, alpha: number, seed = 1337) {
  let s = seed;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
  for (let i = 0; i < w * h * 0.18; i++) {
    const x = Math.floor(rand() * w);
    const y = Math.floor(rand() * h);
    const v = rand() > 0.5 ? 255 : 0;
    ctx.fillStyle = `rgba(${v},${v},${v},${alpha * rand()})`;
    ctx.fillRect(x, y, 2, 2);
  }
}

function createContainerTexture(baseHex: string, darkHex: string, anisotropy: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  // Corrugated ribs
  for (let x = 0; x < 256; x += 16) {
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(x, 0, 5, 256);
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(x + 5, 0, 3, 256);
  }
  // Rust / weathering streaks
  ctx.fillStyle = darkHex;
  ctx.globalAlpha = 0.25;
  ctx.fillRect(0, 0, 256, 18);
  ctx.fillRect(0, 232, 256, 24);
  ctx.globalAlpha = 1;
  addNoise(ctx, 256, 256, 0.09, 412);

  // Stencil ID
  ctx.fillStyle = 'rgba(240,240,240,0.65)';
  ctx.font = 'bold 16px monospace';
  ctx.fillText('DZ-408', 24, 52);

  return finalizeTexture(c, true, 1, 1, anisotropy);
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  const aniso = Math.min(maxAnisotropy || 4, 8);

  // 1. Concrete wall / floor
  const [concC, concCtx] = makeCanvas(256, 256);
  concCtx.fillStyle = '#737673';
  concCtx.fillRect(0, 0, 256, 256);
  addNoise(concCtx, 256, 256, 0.14, 101);
  // Panel seams
  concCtx.strokeStyle = 'rgba(30,32,30,0.45)';
  concCtx.lineWidth = 2;
  concCtx.strokeRect(2, 2, 252, 252);
  concCtx.beginPath();
  concCtx.moveTo(0, 128);
  concCtx.lineTo(256, 128);
  concCtx.stroke();
  // Cracks
  concCtx.strokeStyle = 'rgba(20,20,20,0.35)';
  concCtx.lineWidth = 1.2;
  concCtx.beginPath();
  concCtx.moveTo(35, 20);
  concCtx.lineTo(68, 54);
  concCtx.lineTo(62, 92);
  concCtx.stroke();
  const concreteMap = finalizeTexture(concC, true, 2, 2, aniso);

  const [concBC, concBCtx] = makeCanvas(256, 256);
  concBCtx.fillStyle = '#808080';
  concBCtx.fillRect(0, 0, 256, 256);
  addNoise(concBCtx, 256, 256, 0.25, 101);
  concBCtx.strokeStyle = '#303030';
  concBCtx.lineWidth = 3;
  concBCtx.strokeRect(2, 2, 252, 252);
  const concreteBump = finalizeTexture(concBC, false, 2, 2, aniso);

  // 2. Asphalt / Courtyard
  const [aspC, aspCtx] = makeCanvas(256, 256);
  aspCtx.fillStyle = '#36393d';
  aspCtx.fillRect(0, 0, 256, 256);
  addNoise(aspCtx, 256, 256, 0.18, 202);
  aspCtx.strokeStyle = 'rgba(18,20,22,0.5)';
  aspCtx.lineWidth = 1.5;
  aspCtx.beginPath();
  aspCtx.moveTo(10, 40);
  aspCtx.lineTo(95, 110);
  aspCtx.lineTo(155, 145);
  aspCtx.stroke();
  const asphaltMap = finalizeTexture(aspC, true, 16, 16, aniso);

  const [aspBC, aspBCtx] = makeCanvas(256, 256);
  aspBCtx.fillStyle = '#808080';
  aspBCtx.fillRect(0, 0, 256, 256);
  addNoise(aspBCtx, 256, 256, 0.35, 202);
  const asphaltBump = finalizeTexture(aspBC, false, 16, 16, aniso);

  // 3. Outer desert/gravel ground
  const [sandC, sandCtx] = makeCanvas(256, 256);
  sandCtx.fillStyle = '#6a5e4b';
  sandCtx.fillRect(0, 0, 256, 256);
  addNoise(sandCtx, 256, 256, 0.22, 303);
  sandCtx.fillStyle = 'rgba(55,48,36,0.22)';
  sandCtx.beginPath();
  sandCtx.arc(70, 90, 32, 0, Math.PI * 2);
  sandCtx.arc(190, 175, 44, 0, Math.PI * 2);
  sandCtx.fill();
  const sandDirtMap = finalizeTexture(sandC, true, 24, 24, aniso);

  // 4. Shipping Containers
  const containerRedMap = createContainerTexture('#7c2d23', '#3b1510', aniso);
  const containerBlueMap = createContainerTexture('#26415c', '#13202e', aniso);
  const containerOliveMap = createContainerTexture('#475436', '#252c1b', aniso);

  const [contBC, contBCtx] = makeCanvas(256, 64);
  contBCtx.fillStyle = '#808080';
  contBCtx.fillRect(0, 0, 256, 64);
  for (let x = 0; x < 256; x += 16) {
    contBCtx.fillStyle = '#383838';
    contBCtx.fillRect(x, 0, 6, 64);
    contBCtx.fillStyle = '#d4d4d4';
    contBCtx.fillRect(x + 6, 0, 6, 64);
  }
  const containerBump = finalizeTexture(contBC, false, 1, 1, aniso);

  // 5. Hazard Stripes
  const [hazC, hazCtx] = makeCanvas(128, 128);
  hazCtx.fillStyle = '#d97706';
  hazCtx.fillRect(0, 0, 128, 128);
  hazCtx.fillStyle = '#18181b';
  for (let i = -128; i < 256; i += 32) {
    hazCtx.beginPath();
    hazCtx.moveTo(i, 0);
    hazCtx.lineTo(i + 16, 0);
    hazCtx.lineTo(i - 48, 128);
    hazCtx.lineTo(i - 64, 128);
    hazCtx.closePath();
    hazCtx.fill();
  }
  addNoise(hazCtx, 128, 128, 0.1, 505);
  const hazardStripeMap = finalizeTexture(hazC, true, 2, 1, aniso);

  // 6. Military Crate Wood
  const [woodC, woodCtx] = makeCanvas(128, 128);
  woodCtx.fillStyle = '#6f5638';
  woodCtx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 21) {
    woodCtx.fillStyle = 'rgba(0,0,0,0.16)';
    woodCtx.fillRect(0, y, 128, 2);
  }
  woodCtx.strokeStyle = '#3f2e1c';
  woodCtx.lineWidth = 8;
  woodCtx.strokeRect(4, 4, 120, 120);
  addNoise(woodCtx, 128, 128, 0.12, 606);
  const crateWoodMap = finalizeTexture(woodC, true, 1, 1, aniso);

  // 7. Brushed Tactical Metal Plate
  const [metC, metCtx] = makeCanvas(128, 128);
  metCtx.fillStyle = '#474c52';
  metCtx.fillRect(0, 0, 128, 128);
  addNoise(metCtx, 128, 128, 0.12, 707);
  metCtx.strokeStyle = 'rgba(20,22,25,0.5)';
  metCtx.strokeRect(2, 2, 124, 124);
  // Rivets
  metCtx.fillStyle = '#25282c';
  for (const [rx, ry] of [
    [10, 10],
    [118, 10],
    [10, 118],
    [118, 118],
  ]) {
    metCtx.beginPath();
    metCtx.arc(rx, ry, 2.5, 0, Math.PI * 2);
    metCtx.fill();
  }
  const metalPlateMap = finalizeTexture(metC, true, 2, 2, aniso);

  // 8. Tactical Camo Cloth (grayscale-ish so material.color tints it cleanly)
  const [camoC, camoCtx] = makeCanvas(128, 128);
  camoCtx.fillStyle = '#dcdcdc';
  camoCtx.fillRect(0, 0, 128, 128);
  camoCtx.fillStyle = '#b8b8b8';
  for (let i = 0; i < 18; i++) {
    camoCtx.fillRect((i * 29) % 110, (i * 43) % 110, 26, 14);
  }
  camoCtx.fillStyle = '#9e9e9e';
  for (let i = 0; i < 14; i++) {
    camoCtx.fillRect((i * 37 + 12) % 110, (i * 19 + 8) % 110, 18, 12);
  }
  addNoise(camoCtx, 128, 128, 0.08, 808);
  const camoClothMap = finalizeTexture(camoC, true, 1, 1, aniso);

  // 9. Central Courtyard Helipad Marking
  const [heliC, heliCtx] = makeCanvas(512, 512);
  heliCtx.clearRect(0, 0, 512, 512);
  heliCtx.strokeStyle = 'rgba(217, 155, 38, 0.72)';
  heliCtx.lineWidth = 18;
  heliCtx.beginPath();
  heliCtx.arc(256, 256, 210, 0, Math.PI * 2);
  heliCtx.stroke();
  heliCtx.setLineDash([28, 18]);
  heliCtx.lineWidth = 8;
  heliCtx.beginPath();
  heliCtx.arc(256, 256, 175, 0, Math.PI * 2);
  heliCtx.stroke();
  heliCtx.setLineDash([]);
  heliCtx.fillStyle = 'rgba(229, 229, 229, 0.65)';
  heliCtx.fillRect(175, 145, 34, 222);
  heliCtx.fillRect(303, 145, 34, 222);
  heliCtx.fillRect(175, 238, 162, 34);
  const helipadMap = finalizeTexture(heliC, true, 1, 1, aniso);
  helipadMap.wrapS = THREE.ClampToEdgeWrapping;
  helipadMap.wrapT = THREE.ClampToEdgeWrapping;

  // 10. Soft Radial Contact Shadow
  const [shadC, shadCtx] = makeCanvas(128, 128);
  const grad = shadCtx.createRadialGradient(64, 64, 8, 64, 64, 62);
  grad.addColorStop(0, 'rgba(0,0,0,0.72)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.32)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  shadCtx.fillStyle = grad;
  shadCtx.fillRect(0, 0, 128, 128);
  const contactShadowMap = new THREE.CanvasTexture(shadC);
  contactShadowMap.needsUpdate = true;

  const all = [
    concreteMap,
    concreteBump,
    asphaltMap,
    asphaltBump,
    sandDirtMap,
    containerRedMap,
    containerBlueMap,
    containerOliveMap,
    containerBump,
    hazardStripeMap,
    crateWoodMap,
    metalPlateMap,
    camoClothMap,
    helipadMap,
    contactShadowMap,
  ];

  return {
    concreteMap,
    concreteBump,
    asphaltMap,
    asphaltBump,
    sandDirtMap,
    containerRedMap,
    containerBlueMap,
    containerOliveMap,
    containerBump,
    hazardStripeMap,
    crateWoodMap,
    metalPlateMap,
    camoClothMap,
    helipadMap,
    contactShadowMap,
    dispose: () => {
      all.forEach((t) => t.dispose());
    },
  };
}
