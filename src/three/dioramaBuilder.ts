import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { SCENE_CHAPTERS } from './sceneConfig';

export interface DioramaController {
  setProgress: (progress: number) => void;
  jumpToScene: (sceneIndex: number) => void;
  setReducedMotion: (reduced: boolean) => void;
  dispose: () => void;
}

const PALETTE = {
  sky: 0xedf3fa,
  navy: 0x0b1d3a,
  navyMid: 0x16325c,
  navyLight: 0x264b80,
  teal: 0x00bfa6,
  tealBright: 0x2de2c9,
  white: 0xffffff,
  offWhite: 0xf6f8fc,
  asphalt: 0x2c3b52,
  roadLine: 0xdbe6f3,
  grass: 0x8bc9a8,
  grassDark: 0x6fb390,
  concrete: 0xdce4ef,
  amber: 0xf59e0b,
  red: 0xef4444,
  trunk: 0x7c5a43,
  glass: 0x9bd7f0,
};

function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function createPhoneScreenTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 960;
  const ctx = canvas.getContext('2d')!;

  // Background
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, 512, 960);

  // Header bar
  ctx.fillStyle = '#0B1D3A';
  ctx.fillRect(0, 0, 512, 170);

  ctx.fillStyle = '#00BFA6';
  ctx.fillRect(36, 48, 28, 28);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 34px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Parksmart', 78, 74);

  ctx.fillStyle = '#94A3B8';
  ctx.font = '500 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Reserve for Tomorrow · 20 Bays', 36, 128);

  // Legend row
  ctx.fillStyle = '#0B1D3A';
  ctx.font = '600 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Select Parking Bay', 36, 224);

  // 4x5 Slot Grid
  const cols = 4;
  const rows = 5;
  const startX = 36;
  const startY = 256;
  const cellW = 102;
  const cellH = 88;
  const gap = 12;
  const occupiedSet = new Set([1, 2, 4, 5, 9, 12, 14, 17]);

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const num = r * cols + c + 1;
      const x = startX + c * (cellW + gap);
      const y = startY + r * (cellH + gap);

      const isSelected = num === 7;
      const isOccupied = occupiedSet.has(num);

      ctx.fillStyle = isSelected ? '#00BFA6' : isOccupied ? '#E2E8F0' : '#F4F7FB';
      ctx.strokeStyle = isSelected ? '#007D6D' : isOccupied ? '#CBD5E1' : '#94A3B8';
      ctx.lineWidth = isSelected ? 4 : 2;

      ctx.beginPath();
      ctx.roundRect(x, y, cellW, cellH, 12);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = isSelected ? '#FFFFFF' : isOccupied ? '#64748B' : '#0B1D3A';
      ctx.font = 'bold 26px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`B-${String(num).padStart(2, '0')}`, x + cellW / 2, y + 48);

      ctx.font = '600 15px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(
        isSelected ? 'SELECTED' : isOccupied ? 'BOOKED' : 'OPEN',
        x + cellW / 2,
        y + 72,
      );
    }
  }

  ctx.textAlign = 'left';

  // Bottom CTA Button
  ctx.fillStyle = '#0B1D3A';
  ctx.beginPath();
  ctx.roundRect(36, 780, 440, 84, 16);
  ctx.fill();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 26px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Confirm Bay B-07 for Tomorrow', 256, 832);

  ctx.fillStyle = '#64748B';
  ctx.font = '500 18px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('One booking per day · No cancellations', 256, 908);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createAdminScreenTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 360;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0B1D3A';
  ctx.fillRect(0, 0, 640, 360);

  // Header
  ctx.fillStyle = '#00BFA6';
  ctx.fillRect(28, 28, 16, 16);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 24px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Parksmart Operations Console', 56, 44);

  // 3 KPI blocks
  const kpis = [
    { label: 'ACTIVE BAYS', val: '20', accent: '#00BFA6' },
    { label: 'RELEASE TIME', val: '09:30', accent: '#38BDF8' },
    { label: 'OPEN REPORTS', val: '01', accent: '#F59E0B' },
  ];

  kpis.forEach((k, idx) => {
    const x = 28 + idx * 198;
    ctx.fillStyle = '#132B52';
    ctx.beginPath();
    ctx.roundRect(x, 76, 184, 112, 10);
    ctx.fill();

    ctx.fillStyle = '#94A3B8';
    ctx.font = '600 14px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(k.label, x + 16, 108);

    ctx.fillStyle = k.accent;
    ctx.font = 'bold 42px "JetBrains Mono", monospace';
    ctx.fillText(k.val, x + 16, 162);
  });

  // Bar chart representing occupancy
  ctx.fillStyle = '#132B52';
  ctx.beginPath();
  ctx.roundRect(28, 210, 584, 122, 10);
  ctx.fill();

  ctx.fillStyle = '#CBD5E1';
  ctx.font = '600 15px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Daily Gate Check-ins & Auto-Release Queue', 46, 240);

  const heights = [48, 66, 58, 72, 64, 76, 54, 68, 70, 62];
  heights.forEach((h, i) => {
    ctx.fillStyle = i === 5 ? '#00BFA6' : '#2563EB';
    ctx.fillRect(48 + i * 54, 316 - h, 36, h);
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createParkingBayFloorTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Concrete lot surface
  ctx.fillStyle = '#CFD9E6';
  ctx.fillRect(0, 0, 1024, 512);

  // Center drive aisle
  ctx.fillStyle = '#475569';
  ctx.fillRect(0, 196, 1024, 120);

  // Dashed lane divider
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 5;
  ctx.setLineDash([24, 18]);
  ctx.beginPath();
  ctx.moveTo(20, 256);
  ctx.lineTo(1004, 256);
  ctx.stroke();
  ctx.setLineDash([]);

  // Draw 10 bays top (01..10) + 10 bays bottom (11..20)
  const bayW = 94;
  const startX = 42;

  for (let row = 0; row < 2; row++) {
    const y = row === 0 ? 22 : 334;
    const h = 156;
    for (let col = 0; col < 10; col++) {
      const bayNum = row * 10 + col + 1;
      const x = startX + col * bayW;

      const isReservedHero = bayNum === 7;
      ctx.fillStyle = isReservedHero ? '#00BFA6' : '#E2E8F0';
      ctx.fillRect(x + 4, y, bayW - 8, h);

      ctx.strokeStyle = isReservedHero ? '#0B1D3A' : '#FFFFFF';
      ctx.lineWidth = 4;
      ctx.strokeRect(x + 4, y, bayW - 8, h);

      ctx.fillStyle = isReservedHero ? '#FFFFFF' : '#0B1D3A';
      ctx.font = 'bold 26px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(String(bayNum).padStart(2, '0'), x + bayW / 2, y + h / 2 + 10);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Builds a composite low-poly motorbike group (6 distinct parts, pivoted at bottom-center).
 */
function createCompositeBike(bodyColor: number, accentColor = PALETTE.teal): THREE.Group {
  const bike = new THREE.Group();

  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.85,
    metalness: 0.1,
    flatShading: true,
  });
  const bodyMat = new THREE.MeshStandardMaterial({
    color: bodyColor,
    roughness: 0.42,
    metalness: 0.25,
    flatShading: true,
  });
  const metalMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.25,
    metalness: 0.75,
    flatShading: true,
  });
  const seatMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.9,
    metalness: 0.05,
    flatShading: true,
  });
  const lampMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    emissive: accentColor,
    emissiveIntensity: 0.4,
    roughness: 0.2,
  });

  // Wheels
  const wheelGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.14, 10);
  wheelGeo.rotateZ(Math.PI / 2);
  const frontWheel = new THREE.Mesh(wheelGeo, tireMat);
  frontWheel.position.set(0, 0.28, 0.56);
  const rearWheel = new THREE.Mesh(wheelGeo, tireMat);
  rearWheel.position.set(0, 0.28, -0.52);

  // Chassis & tank
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.34, 0.98), bodyMat);
  chassis.position.set(0, 0.55, 0.02);

  // Seat
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.12, 0.56), seatMat);
  seat.position.set(0, 0.76, -0.18);

  // Front fork + handlebars
  const fork = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.62, 0.12), metalMat);
  fork.position.set(0, 0.62, 0.44);
  fork.rotation.x = -0.22;

  const handlebar = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.07, 0.07), metalMat);
  handlebar.position.set(0, 0.92, 0.38);

  // Headlight
  const headlight = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.12), lampMat);
  headlight.position.set(0, 0.82, 0.56);

  bike.add(frontWheel, rearWheel, chassis, seat, fork, handlebar, headlight);
  bike.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });
  return bike;
}

/**
 * Builds a multi-part modern college academic building.
 */
function createCampusBuilding(
  width: number,
  height: number,
  depth: number,
  x: number,
  z: number,
): THREE.Group {
  const group = new THREE.Group();
  group.position.set(x, 0, z);

  const wallMat = new THREE.MeshStandardMaterial({
    color: PALETTE.offWhite,
    roughness: 0.82,
    metalness: 0.05,
    flatShading: true,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: PALETTE.navy,
    roughness: 0.6,
    metalness: 0.2,
    flatShading: true,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: PALETTE.glass,
    roughness: 0.15,
    metalness: 0.5,
  });

  // Main structure
  const body = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), wallMat);
  body.position.y = height / 2;
  body.castShadow = true;
  body.receiveShadow = true;

  // Base plinth
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(width + 0.5, 0.5, depth + 0.5), trimMat);
  plinth.position.y = 0.25;
  plinth.receiveShadow = true;

  // Roof cornice
  const roof = new THREE.Mesh(new THREE.BoxGeometry(width + 0.4, 0.45, depth + 0.4), trimMat);
  roof.position.y = height + 0.22;
  roof.castShadow = true;

  // Rooftop mechanical penthouse
  const penthouse = new THREE.Mesh(
    new THREE.BoxGeometry(width * 0.45, 0.85, depth * 0.42),
    wallMat,
  );
  penthouse.position.y = height + 0.85;

  // Horizontal glass ribbon windows
  const floors = Math.max(2, Math.floor(height / 2.2));
  for (let f = 0; f < floors; f++) {
    const winRibbon = new THREE.Mesh(
      new THREE.BoxGeometry(width + 0.08, 0.72, depth * 0.82),
      glassMat,
    );
    winRibbon.position.y = 1.4 + f * 2.1;
    group.add(winRibbon);
  }

  group.add(plinth, body, roof, penthouse);
  return group;
}

export function createParksmartDiorama(
  container: HTMLElement,
  onReady?: () => void,
): DioramaController {
  const isSoftwareGl = detectSoftwareWebGL();
  let isPortrait = window.innerWidth < 860 || window.innerHeight > window.innerWidth;
  let reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(PALETTE.sky);
  scene.fog = new THREE.FogExp2(PALETTE.sky, 0.0115);

  const camera = new THREE.PerspectiveCamera(
    isPortrait ? 48 : 36,
    container.clientWidth / Math.max(1, container.clientHeight),
    0.5,
    220,
  );

  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl,
    powerPreference: 'high-performance',
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.shadowMap.enabled = !isSoftwareGl;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.appendChild(renderer.domElement);

  // Procedural Studio Environment for crisp metallic/glass highlights
  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const envRT = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = envRT.texture;
  pmremGenerator.dispose();

  // Warm/Cool Daylight Lighting Rig (1 shadow-casting key light + hemisphere fill + rim)
  const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x94a3b8, 1.05);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xfff6e8, 1.65);
  keyLight.position.set(28, 38, 22);
  keyLight.castShadow = !isSoftwareGl;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.near = 5;
  keyLight.shadow.camera.far = 110;
  keyLight.shadow.camera.left = -32;
  keyLight.shadow.camera.right = 32;
  keyLight.shadow.camera.top = 32;
  keyLight.shadow.camera.bottom = -32;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.normalBias = 0.02;
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0x99f6e4, 0.55);
  rimLight.position.set(-24, 18, -22);
  scene.add(rimLight);

  const disposableTextures: THREE.Texture[] = [];

  // =========================================================================
  // 1. CAMPUS GROUND & PERIMETER TERRAIN (Extended horizon + raised island)
  // =========================================================================
  const horizonPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(240, 240),
    new THREE.MeshStandardMaterial({ color: 0xe2ebf5, roughness: 0.95, metalness: 0 }),
  );
  horizonPlane.rotation.x = -Math.PI / 2;
  horizonPlane.position.y = -0.65;
  scene.add(horizonPlane);

  const campusDeck = new THREE.Mesh(
    new THREE.BoxGeometry(48, 0.8, 44),
    new THREE.MeshStandardMaterial({ color: PALETTE.grass, roughness: 0.9, flatShading: true }),
  );
  campusDeck.position.set(0, -0.4, 0);
  campusDeck.receiveShadow = true;
  scene.add(campusDeck);

  // Campus main road & roundabout entrance (offset +0.03 to avoid Z-fighting)
  const roadMat = new THREE.MeshStandardMaterial({
    color: PALETTE.asphalt,
    roughness: 0.88,
    metalness: 0.05,
  });
  const entranceRoad = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.08, 24), roadMat);
  entranceRoad.position.set(6.5, 0.04, 10);
  entranceRoad.receiveShadow = true;
  scene.add(entranceRoad);

  const crossRoad = new THREE.Mesh(new THREE.BoxGeometry(36, 0.08, 5.2), roadMat);
  crossRoad.position.set(0, 0.04, 16.5);
  crossRoad.receiveShadow = true;
  scene.add(crossRoad);

  // =========================================================================
  // 2. CAMPUS ACADEMIC BUILDINGS (North & East skyline landmarks)
  // =========================================================================
  scene.add(createCampusBuilding(13, 8.5, 6.5, 9, -14.5));
  scene.add(createCampusBuilding(7.5, 6.2, 11, 18.5, -4));
  scene.add(createCampusBuilding(9.5, 5.5, 6, -15, 7));

  // =========================================================================
  // 3. PARKING LOT INTERIOR (20 Numbered Bays + Steel Canopy + Glowing B-07)
  // =========================================================================
  const lotGroup = new THREE.Group();
  lotGroup.position.set(-1.2, 0, -1.2);
  scene.add(lotGroup);

  const bayTexture = createParkingBayFloorTexture();
  bayTexture.anisotropy = renderer.capabilities.getMaxAnisotropy();
  disposableTextures.push(bayTexture);

  const lotSlab = new THREE.Mesh(
    new THREE.BoxGeometry(18.6, 0.16, 10.2),
    [
      new THREE.MeshStandardMaterial({ color: 0xb8c7da, roughness: 0.8 }),
      new THREE.MeshStandardMaterial({ color: 0xb8c7da, roughness: 0.8 }),
      new THREE.MeshStandardMaterial({ color: 0xffffff, map: bayTexture, roughness: 0.78 }),
      new THREE.MeshStandardMaterial({ color: 0xb8c7da, roughness: 0.8 }),
      new THREE.MeshStandardMaterial({ color: 0xb8c7da, roughness: 0.8 }),
      new THREE.MeshStandardMaterial({ color: 0xb8c7da, roughness: 0.8 }),
    ],
  );
  lotSlab.position.y = 0.08;
  lotSlab.receiveShadow = true;
  lotGroup.add(lotSlab);

  // Steel canopy columns + modern pitched roof ribs (open enough for camera fly-through)
  const pillarMat = new THREE.MeshStandardMaterial({
    color: PALETTE.navy,
    roughness: 0.35,
    metalness: 0.65,
  });
  const canopyGlassMat = new THREE.MeshStandardMaterial({
    color: 0xe0f2fe,
    roughness: 0.2,
    metalness: 0.1,
    transparent: true,
    opacity: 0.42,
  });

  const pillarXs = [-8.6, -2.9, 2.9, 8.6];
  const pillarZs = [-4.6, 4.6];
  pillarXs.forEach((px) => {
    pillarZs.forEach((pz) => {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 3.6, 8), pillarMat);
      col.position.set(px, 1.85, pz);
      col.castShadow = true;
      lotGroup.add(col);
    });
    // Overhead truss beam
    const truss = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.24, 9.6), pillarMat);
    truss.position.set(px, 3.65, 0);
    lotGroup.add(truss);
  });

  const northRoof = new THREE.Mesh(new THREE.BoxGeometry(17.8, 0.1, 3.4), canopyGlassMat);
  northRoof.position.set(0, 3.8, -3.2);
  const southRoof = new THREE.Mesh(new THREE.BoxGeometry(17.8, 0.1, 3.4), canopyGlassMat);
  southRoof.position.set(0, 3.8, 3.2);
  lotGroup.add(northRoof, southRoof);

  // Instanced parking wheel-stops for all 20 bays
  const stopGeo = new THREE.BoxGeometry(1.1, 0.14, 0.2);
  const stopMat = new THREE.MeshStandardMaterial({ color: PALETTE.navyMid, roughness: 0.7 });
  const stopInstances = new THREE.InstancedMesh(stopGeo, stopMat, 20);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < 20; i++) {
    const row = Math.floor(i / 10);
    const col = i % 10;
    const bx = -7.65 + col * 1.7;
    const bz = row === 0 ? -4.1 : 4.1;
    dummy.position.set(bx, 0.23, bz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    stopInstances.setMatrixAt(i, dummy.matrix);
  }
  stopInstances.computeBoundingSphere();
  lotGroup.add(stopInstances);

  // Glowing Electric Teal Reserved Slot (B-07 -> row 0, col 6)
  const reservedBayPos = new THREE.Vector3(-7.65 + 6 * 1.7, 0.19, -2.85);
  const reservedPadMat = new THREE.MeshStandardMaterial({
    color: PALETTE.teal,
    emissive: PALETTE.teal,
    emissiveIntensity: 0.7,
    roughness: 0.25,
    transparent: true,
    opacity: 0.85,
  });
  const reservedPad = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.04, 2.75), reservedPadMat);
  reservedPad.position.copy(reservedBayPos);
  lotGroup.add(reservedPad);

  const reservedRingMat = new THREE.MeshStandardMaterial({
    color: PALETTE.tealBright,
    emissive: PALETTE.teal,
    emissiveIntensity: 0.9,
    roughness: 0.2,
    transparent: true,
    opacity: 0.85,
  });
  const reservedRing = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.06, 8, 24), reservedRingMat);
  reservedRing.rotation.x = Math.PI / 2;
  reservedRing.position.set(reservedBayPos.x, 0.35, reservedBayPos.z);
  lotGroup.add(reservedRing);

  const reservedDiamond = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.36, 0),
    new THREE.MeshStandardMaterial({
      color: PALETTE.tealBright,
      emissive: PALETTE.teal,
      emissiveIntensity: 0.75,
      flatShading: true,
    }),
  );
  reservedDiamond.position.set(reservedBayPos.x, 2.2, reservedBayPos.z);
  lotGroup.add(reservedDiamond);

  // =========================================================================
  // 4. INSTANCED PARKED BIKES (Fast instanced silhouette fleet in occupied bays)
  // =========================================================================
  const occupiedIndices = isPortrait
    ? [0, 1, 4, 8, 11, 14, 18]
    : [0, 1, 3, 4, 8, 11, 13, 15, 16, 18];
  const bikeBodyGeo = new THREE.BoxGeometry(0.32, 0.34, 0.98);
  const bikeSeatGeo = new THREE.BoxGeometry(0.28, 0.12, 0.54);
  const bikeHandleGeo = new THREE.BoxGeometry(0.64, 0.08, 0.08);
  const bikeWheelGeo = new THREE.CylinderGeometry(0.26, 0.26, 0.14, 10);
  bikeWheelGeo.rotateZ(Math.PI / 2);

  const bikeFleetMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.42,
    metalness: 0.28,
    flatShading: true,
  });
  const fleetWheelMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.85,
  });
  const fleetMetalMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.25,
    metalness: 0.72,
  });

  const parkedBodies = new THREE.InstancedMesh(bikeBodyGeo, bikeFleetMat, occupiedIndices.length);
  const parkedSeats = new THREE.InstancedMesh(bikeSeatGeo, fleetWheelMat, occupiedIndices.length);
  const parkedHandles = new THREE.InstancedMesh(
    bikeHandleGeo,
    fleetMetalMat,
    occupiedIndices.length,
  );
  const parkedFrontWheels = new THREE.InstancedMesh(
    bikeWheelGeo,
    fleetWheelMat,
    occupiedIndices.length,
  );
  const parkedRearWheels = new THREE.InstancedMesh(
    bikeWheelGeo,
    fleetWheelMat,
    occupiedIndices.length,
  );
  const bikeColors = [0x1e3a8a, 0x334155, 0x0f766e, 0x475569, 0x2563eb];
  const tmpColor = new THREE.Color();

  occupiedIndices.forEach((slotIdx, idx) => {
    const row = Math.floor(slotIdx / 10);
    const col = slotIdx % 10;
    const bx = -7.65 + col * 1.7;
    const bz = row === 0 ? -2.85 : 2.85;
    const dir = row === 0 ? 1 : -1;
    const rotY = row === 0 ? 0 : Math.PI;

    dummy.position.set(bx, 0.58, bz);
    dummy.rotation.set(0, rotY, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    parkedBodies.setMatrixAt(idx, dummy.matrix);
    tmpColor.setHex(bikeColors[idx % bikeColors.length]);
    parkedBodies.setColorAt(idx, tmpColor);

    dummy.position.set(bx, 0.8, bz - dir * 0.16);
    dummy.updateMatrix();
    parkedSeats.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(bx, 0.94, bz + dir * 0.36);
    dummy.updateMatrix();
    parkedHandles.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(bx, 0.36, bz + dir * 0.54);
    dummy.updateMatrix();
    parkedFrontWheels.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(bx, 0.36, bz - dir * 0.5);
    dummy.updateMatrix();
    parkedRearWheels.setMatrixAt(idx, dummy.matrix);
  });
  parkedBodies.computeBoundingSphere();
  parkedSeats.computeBoundingSphere();
  parkedHandles.computeBoundingSphere();
  parkedFrontWheels.computeBoundingSphere();
  parkedRearWheels.computeBoundingSphere();
  lotGroup.add(parkedBodies, parkedSeats, parkedHandles, parkedFrontWheels, parkedRearWheels);

  // =========================================================================
  // 5. SCENE 5 — HERO PARKED BIKE & "SLOT OCCUPIED?" REPORT MOMENT (Bay B-03)
  // =========================================================================
  const reportSlotX = -7.65 + 2 * 1.7;
  const heroBike = createCompositeBike(PALETTE.navy, PALETTE.teal);
  heroBike.position.set(reportSlotX, 0.16, -2.75);
  lotGroup.add(heroBike);

  // Amber unauthorized bike marker right next to it (Slot B-04 occupied conflict)
  const conflictMarkerGroup = new THREE.Group();
  conflictMarkerGroup.position.set(reportSlotX + 1.7, 0.16, -2.75);
  const conflictBike = createCompositeBike(PALETTE.amber, PALETTE.red);
  conflictBike.rotation.y = 0.24; // Slightly crooked unauthorized park
  conflictMarkerGroup.add(conflictBike);

  const alertBeaconMat = new THREE.MeshStandardMaterial({
    color: PALETTE.amber,
    emissive: PALETTE.amber,
    emissiveIntensity: 0.75,
    flatShading: true,
  });
  const alertBeacon = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.72, 6), alertBeaconMat);
  alertBeacon.rotation.x = Math.PI;
  alertBeacon.position.set(0, 2.05, 0);
  conflictMarkerGroup.add(alertBeacon);

  const alertRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.55, 0.05, 8, 20),
    new THREE.MeshStandardMaterial({
      color: PALETTE.red,
      emissive: PALETTE.red,
      emissiveIntensity: 0.65,
      transparent: true,
      opacity: 0.8,
    }),
  );
  alertRing.rotation.x = Math.PI / 2;
  alertRing.position.set(0, 0.25, 0);
  conflictMarkerGroup.add(alertRing);
  lotGroup.add(conflictMarkerGroup);

  // =========================================================================
  // 6. SCENE 2 — FLOATING ISOMETRIC SMARTPHONE WITH LIVE SLOT GRID UI
  // =========================================================================
  const phoneGroup = new THREE.Group();
  phoneGroup.position.set(-6, 6.2, 11);
  phoneGroup.rotation.set(-0.22, 0.52, 0.06);

  const phoneBody = new THREE.Mesh(
    new THREE.BoxGeometry(3.2, 6.0, 0.28),
    new THREE.MeshStandardMaterial({
      color: PALETTE.navy,
      roughness: 0.28,
      metalness: 0.65,
      flatShading: true,
    }),
  );
  phoneBody.castShadow = true;

  const phoneTex = createPhoneScreenTexture();
  phoneTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  disposableTextures.push(phoneTex);

  const phoneScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(2.92, 5.52),
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: phoneTex,
      roughness: 0.2,
      emissive: 0xffffff,
      emissiveMap: phoneTex,
      emissiveIntensity: 0.22,
    }),
  );
  phoneScreen.position.z = 0.15;

  const phoneRing = new THREE.Mesh(
    new THREE.TorusGeometry(2.4, 0.04, 8, 32),
    new THREE.MeshStandardMaterial({
      color: PALETTE.teal,
      emissive: PALETTE.teal,
      emissiveIntensity: 0.6,
      transparent: true,
      opacity: 0.55,
    }),
  );
  phoneRing.rotation.x = Math.PI / 2;
  phoneRing.position.y = -3.3;

  phoneGroup.add(phoneBody, phoneScreen, phoneRing);
  scene.add(phoneGroup);

  // =========================================================================
  // 7. SCENE 4 — CAMPUS GATE BOOTH, GUARD, BARRIER & QR SCAN PULSE
  // =========================================================================
  const gateGroup = new THREE.Group();
  gateGroup.position.set(5.5, 0, 11.5);
  scene.add(gateGroup);

  const boothBase = new THREE.Mesh(
    new THREE.BoxGeometry(2.6, 1.2, 2.4),
    new THREE.MeshStandardMaterial({ color: PALETTE.navy, roughness: 0.6, flatShading: true }),
  );
  boothBase.position.set(3.2, 0.6, 0);
  boothBase.castShadow = true;

  const boothGlass = new THREE.Mesh(
    new THREE.BoxGeometry(2.4, 1.4, 2.2),
    new THREE.MeshStandardMaterial({
      color: PALETTE.glass,
      roughness: 0.15,
      metalness: 0.3,
      transparent: true,
      opacity: 0.65,
    }),
  );
  boothGlass.position.set(3.2, 1.9, 0);

  const boothRoof = new THREE.Mesh(
    new THREE.BoxGeometry(3.4, 0.28, 3.2),
    new THREE.MeshStandardMaterial({ color: PALETTE.teal, roughness: 0.4, flatShading: true }),
  );
  boothRoof.position.set(3.2, 2.75, 0);
  boothRoof.castShadow = true;

  // Guard stylized low-poly figure
  const guardFigure = new THREE.Group();
  guardFigure.position.set(1.5, 0, 0.6);
  const guardTorso = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.34, 1.05, 8),
    new THREE.MeshStandardMaterial({ color: PALETTE.navyMid, roughness: 0.7, flatShading: true }),
  );
  guardTorso.position.y = 0.85;
  const guardHead = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 10, 8),
    new THREE.MeshStandardMaterial({ color: 0xf1c29b, roughness: 0.75, flatShading: true }),
  );
  guardHead.position.y = 1.62;
  const guardCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.26, 0.26, 0.12, 8),
    new THREE.MeshStandardMaterial({ color: PALETTE.navy, roughness: 0.5 }),
  );
  guardCap.position.y = 1.82;
  guardFigure.add(guardTorso, guardHead, guardCap);

  // Pivoting Barrier Arm
  const barrierPivot = new THREE.Group();
  barrierPivot.position.set(2.0, 1.15, -0.8);
  const barrierPost = new THREE.Mesh(
    new THREE.BoxGeometry(0.45, 1.25, 0.45),
    new THREE.MeshStandardMaterial({ color: PALETTE.navy, roughness: 0.5 }),
  );
  barrierPost.position.set(2.0, 0.62, -0.8);

  const barrierArm = new THREE.Mesh(
    new THREE.BoxGeometry(4.4, 0.14, 0.14),
    new THREE.MeshStandardMaterial({ color: PALETTE.teal, roughness: 0.35 }),
  );
  barrierArm.position.set(-2.1, 0, 0);
  barrierPivot.add(barrierArm);

  // Bike waiting at the gate + QR Scan Laser Pulse
  const gateBike = createCompositeBike(PALETTE.teal, PALETTE.white);
  gateBike.position.set(0.3, 0.08, 1.8);
  gateBike.rotation.y = Math.PI;

  const qrScanPlaneMat = new THREE.MeshStandardMaterial({
    color: PALETTE.tealBright,
    emissive: PALETTE.teal,
    emissiveIntensity: 1.0,
    transparent: true,
    opacity: 0.55,
    side: THREE.DoubleSide,
  });
  const qrScanPlane = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.56, 4), qrScanPlaneMat);
  qrScanPlane.rotation.z = Math.PI / 4;
  qrScanPlane.position.set(0.95, 1.38, 1.15);

  const qrBeam = new THREE.Mesh(
    new THREE.BoxGeometry(1.1, 0.05, 0.05),
    new THREE.MeshStandardMaterial({
      color: PALETTE.tealBright,
      emissive: PALETTE.teal,
      emissiveIntensity: 1.2,
    }),
  );
  qrBeam.position.set(0.95, 1.38, 1.15);

  gateGroup.add(
    boothBase,
    boothGlass,
    boothRoof,
    guardFigure,
    barrierPost,
    barrierPivot,
    gateBike,
    qrScanPlane,
    qrBeam,
  );

  // =========================================================================
  // 8. SCENE 6 — ELEVATED ADMIN OPERATIONS PAVILION & LIVE SCREENS
  // =========================================================================
  const adminGroup = new THREE.Group();
  adminGroup.position.set(-7, 0, -8);
  scene.add(adminGroup);

  const adminPlatform = new THREE.Mesh(
    new THREE.BoxGeometry(9.6, 3.2, 6.8),
    new THREE.MeshStandardMaterial({ color: PALETTE.navy, roughness: 0.65, flatShading: true }),
  );
  adminPlatform.position.y = 1.6;
  adminPlatform.castShadow = true;
  adminPlatform.receiveShadow = true;

  const adminFloor = new THREE.Mesh(
    new THREE.BoxGeometry(9.8, 0.25, 7.0),
    new THREE.MeshStandardMaterial({ color: PALETTE.offWhite, roughness: 0.7 }),
  );
  adminFloor.position.y = 3.3;

  const adminBackWall = new THREE.Mesh(
    new THREE.BoxGeometry(9.4, 3.4, 0.35),
    new THREE.MeshStandardMaterial({ color: PALETTE.navyMid, roughness: 0.65 }),
  );
  adminBackWall.position.set(0, 5.05, -3.15);

  const adminRoof = new THREE.Mesh(
    new THREE.BoxGeometry(10.2, 0.36, 7.6),
    new THREE.MeshStandardMaterial({ color: PALETTE.navy, roughness: 0.5 }),
  );
  adminRoof.position.y = 6.9;
  adminRoof.castShadow = true;

  const adminScreenTex = createAdminScreenTexture();
  adminScreenTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  disposableTextures.push(adminScreenTex);

  const adminMonitor = new THREE.Mesh(
    new THREE.PlaneGeometry(5.8, 2.9),
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: adminScreenTex,
      roughness: 0.25,
      emissive: 0xffffff,
      emissiveMap: adminScreenTex,
      emissiveIntensity: 0.34,
    }),
  );
  adminMonitor.position.set(0, 5.1, -2.92);

  // Front glass balustrade overlooking the bike parking lot (+Z)
  const adminGlass = new THREE.Mesh(
    new THREE.BoxGeometry(9.2, 1.1, 0.12),
    new THREE.MeshStandardMaterial({
      color: PALETTE.glass,
      roughness: 0.15,
      transparent: true,
      opacity: 0.45,
    }),
  );
  adminGlass.position.set(0, 3.95, 3.2);

  // Control console desk inside room
  const desk = new THREE.Mesh(
    new THREE.BoxGeometry(4.6, 0.9, 1.2),
    new THREE.MeshStandardMaterial({ color: PALETTE.offWhite, roughness: 0.5 }),
  );
  desk.position.set(0, 3.85, -0.4);

  adminGroup.add(
    adminPlatform,
    adminFloor,
    adminBackWall,
    adminRoof,
    adminMonitor,
    adminGlass,
    desk,
  );

  // =========================================================================
  // 9. INSTANCED LOW-POLY CAMPUS TREES (Reduced count on mobile portrait)
  // =========================================================================
  const treeCoords: [number, number][] = [
    [-19, -15],
    [-15, -17],
    [-20, -6],
    [-18, 15],
    [-10, 19],
    [16, 13],
    [20, 9],
    [19, -14],
    [2, -16],
    [-3, -17],
    [14, 19],
    [-19, 1],
    [12, 6],
    [-13, -15],
  ];
  const activeTrees = isPortrait ? treeCoords.slice(0, 8) : treeCoords;

  const trunkGeo = new THREE.CylinderGeometry(0.18, 0.28, 1.3, 6);
  const crownGeo = new THREE.DodecahedronGeometry(1.15, 0);
  const trunkMat = new THREE.MeshStandardMaterial({
    color: PALETTE.trunk,
    roughness: 0.9,
    flatShading: true,
  });
  const crownMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.82,
    flatShading: true,
  });

  const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, activeTrees.length);
  const crownInst = new THREE.InstancedMesh(crownGeo, crownMat, activeTrees.length);
  const foliagePalette = [0x2e8b6e, 0x3ba584, 0x1f6e59, 0x4db896];

  activeTrees.forEach(([tx, tz], idx) => {
    const scale = 0.85 + ((idx * 17) % 30) / 100;
    dummy.position.set(tx, 0.65 * scale, tz);
    dummy.rotation.set(0, idx * 0.7, 0);
    dummy.scale.set(scale, scale, scale);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(tx, 1.95 * scale, tz);
    dummy.scale.set(scale * 1.05, scale * 1.25, scale * 1.05);
    dummy.updateMatrix();
    crownInst.setMatrixAt(idx, dummy.matrix);
    tmpColor.setHex(foliagePalette[idx % foliagePalette.length]);
    crownInst.setColorAt(idx, tmpColor);
  });
  trunkInst.computeBoundingSphere();
  crownInst.computeBoundingSphere();
  scene.add(trunkInst, crownInst);

  // =========================================================================
  // 10. ANIMATED ROLLING BIKES ON ENTRANCE ROAD
  // =========================================================================
  const rollingCount = isPortrait ? 2 : 3;
  const rollingBikes: { mesh: THREE.Group; phase: number; speed: number }[] = [];
  const rollingPath = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(-14, 0.08, 16.5),
      new THREE.Vector3(3.2, 0.08, 16.5),
      new THREE.Vector3(7.2, 0.08, 15.0),
      new THREE.Vector3(16.0, 0.08, 16.5),
    ],
    false,
  );
  for (let i = 0; i < rollingCount; i++) {
    const mesh = createCompositeBike(i === 0 ? PALETTE.teal : PALETTE.navyLight, PALETTE.tealBright);
    scene.add(mesh);
    rollingBikes.push({ mesh, phase: i / rollingCount, speed: 0.075 + i * 0.01 });
  }

  // =========================================================================
  // 11. CONTINUOUS CAMERA & LOOK-AT CURVES (CatmullRomCurve3, NO CUTS)
  // =========================================================================
  const buildCurves = (portrait: boolean) => {
    const posPoints = SCENE_CHAPTERS.map((s) =>
      new THREE.Vector3(...(portrait ? s.mobileCamPos : s.camPos)),
    );
    const lookPoints = SCENE_CHAPTERS.map((s) =>
      new THREE.Vector3(...(portrait ? s.mobileLookAt : s.lookAt)),
    );
    return {
      camCurve: new THREE.CatmullRomCurve3(posPoints, false, 'catmullrom', 0.45),
      lookCurve: new THREE.CatmullRomCurve3(lookPoints, false, 'catmullrom', 0.45),
    };
  };

  let { camCurve, lookCurve } = buildCurves(isPortrait);

  let targetProgress = 0;
  let currentProgress = 0;
  let disposed = false;
  let isTabHidden = document.hidden;
  let frameId = 0;
  let elapsed = 0;
  let lastTime = performance.now();

  // Pre-allocated scratch vectors (zero GC in loop)
  const _camPos = new THREE.Vector3();
  const _lookPos = new THREE.Vector3();
  const _bikePos = new THREE.Vector3();
  const _bikeNext = new THREE.Vector3();

  // Set initial camera pose cleanly
  camCurve.getPointAt(0, _camPos);
  lookCurve.getPointAt(0, _lookPos);
  camera.position.copy(_camPos);
  camera.lookAt(_lookPos);

  if (!isSoftwareGl) {
    renderer.compile(scene, camera);
  }

  function updateSceneAnimations(dt: number) {
    // Exponential damping toward target scroll progress
    if (reducedMotion) {
      currentProgress = targetProgress;
    } else {
      const alpha = 1 - Math.exp(-7.5 * dt);
      currentProgress += (targetProgress - currentProgress) * alpha;
    }

    const clampedP = THREE.MathUtils.clamp(currentProgress, 0, 1);
    camCurve.getPointAt(clampedP, _camPos);
    lookCurve.getPointAt(clampedP, _lookPos);
    camera.position.copy(_camPos);
    camera.lookAt(_lookPos);

    // Subtle micro-animations (disabled under reduced-motion)
    if (!reducedMotion) {
      elapsed += dt;

      // Floating smartphone gentle hover
      phoneGroup.position.y = 6.2 + Math.sin(elapsed * 1.4) * 0.22;

      // Glowing teal reserved bay pulse & diamond spin
      const pulse = 0.5 + 0.5 * Math.sin(elapsed * 2.8);
      reservedPadMat.emissiveIntensity = 0.45 + pulse * 0.55;
      reservedRing.scale.setScalar(0.95 + pulse * 0.16);
      reservedDiamond.rotation.y = elapsed * 1.2;
      reservedDiamond.position.y = 2.15 + Math.sin(elapsed * 2.2) * 0.18;

      // Gate QR scan pulse & barrier arm gentle lift when camera nears Scene 4
      const gateFocus = Math.max(0, 1 - Math.abs(clampedP - 0.5) * 4.5);
      barrierPivot.rotation.z = THREE.MathUtils.lerp(0, -0.78, gateFocus);
      qrScanPlane.scale.setScalar(0.88 + pulse * 0.24);
      qrBeam.position.y = 1.12 + Math.sin(elapsed * 4.2) * 0.28;

      // Scene 5 conflict alert beacon bob
      alertBeacon.position.y = 2.0 + Math.sin(elapsed * 3.2) * 0.15;
      alertBeacon.rotation.y = elapsed * 1.5;

      // Rolling entrance bikes
      for (const b of rollingBikes) {
        const u = (b.phase + elapsed * b.speed) % 1;
        const uNext = Math.min(0.999, u + 0.01);
        rollingPath.getPointAt(u, _bikePos);
        rollingPath.getPointAt(uNext, _bikeNext);
        b.mesh.position.copy(_bikePos);
        b.mesh.lookAt(_bikeNext);
      }
    }
  }

  function afterDraw(cb: () => void) {
    const gl = renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        frameId = window.setTimeout(poll, 8);
      } else {
        if (sync) gl.deleteSync(sync);
        frameId = window.setTimeout(cb, 85);
      }
    };
    frameId = window.setTimeout(poll, 8);
  }

  let firstFrameNotified = false;
  function tick() {
    if (disposed || isTabHidden) return;
    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;

    updateSceneAnimations(dt);
    renderer.render(scene, camera);

    if (!firstFrameNotified) {
      firstFrameNotified = true;
      onReady?.();
    }

    if (reducedMotion) {
      // Static under reduced motion; re-render only on explicit jump/progress updates
      return;
    }

    if (isSoftwareGl) {
      afterDraw(tick);
    } else {
      frameId = requestAnimationFrame(tick);
    }
  }

  function renderSingleFrame() {
    if (disposed) return;
    updateSceneAnimations(0.016);
    renderer.render(scene, camera);
    if (!firstFrameNotified) {
      firstFrameNotified = true;
      onReady?.();
    }
  }

  function onVisibilityChange() {
    isTabHidden = document.hidden;
    if (!isTabHidden && !disposed) {
      lastTime = performance.now();
      if (reducedMotion) {
        renderSingleFrame();
      } else {
        tick();
      }
    }
  }

  function onResize() {
    if (disposed) return;
    const w = container.clientWidth;
    const h = Math.max(1, container.clientHeight);
    const nextPortrait = window.innerWidth < 860 || h > w;
    if (nextPortrait !== isPortrait) {
      isPortrait = nextPortrait;
      const rebuilt = buildCurves(isPortrait);
      camCurve = rebuilt.camCurve;
      lookCurve = rebuilt.lookCurve;
    }
    camera.fov = isPortrait ? 48 : 36;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(w, h);
    if (reducedMotion) renderSingleFrame();
  }

  function onContextLost(e: Event) {
    e.preventDefault();
    cancelAnimationFrame(frameId);
    clearTimeout(frameId);
  }

  function onContextRestored() {
    lastTime = performance.now();
    tick();
  }

  document.addEventListener('visibilitychange', onVisibilityChange);
  window.addEventListener('resize', onResize);
  renderer.domElement.addEventListener('webglcontextlost', onContextLost);
  renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

  // Start rendering
  if (reducedMotion) {
    renderSingleFrame();
  } else {
    tick();
  }

  return {
    setProgress(progress: number) {
      targetProgress = THREE.MathUtils.clamp(progress, 0, 1);
      if (reducedMotion) {
        currentProgress = targetProgress;
        renderSingleFrame();
      }
    },
    jumpToScene(sceneIndex: number) {
      const clamped = Math.max(0, Math.min(SCENE_CHAPTERS.length - 1, sceneIndex));
      targetProgress = SCENE_CHAPTERS[clamped].progress;
      if (reducedMotion) {
        currentProgress = targetProgress;
        renderSingleFrame();
      }
    },
    setReducedMotion(reduced: boolean) {
      reducedMotion = reduced;
      if (reduced) {
        cancelAnimationFrame(frameId);
        clearTimeout(frameId);
        renderSingleFrame();
      } else if (!isTabHidden) {
        lastTime = performance.now();
        tick();
      }
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);

      disposableTextures.forEach((t) => t.dispose());
      envRT.dispose();

      scene.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
        if (mesh.material) {
          if (Array.isArray(mesh.material)) {
            mesh.material.forEach((m) => m.dispose());
          } else {
            mesh.material.dispose();
          }
        }
      });

      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    },
  };
}
