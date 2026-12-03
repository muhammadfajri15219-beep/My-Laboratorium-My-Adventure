import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { LabBattleState } from '../chemistry/labBattleEngine';

interface LabBattle3DCanvasProps {
  simRef: React.MutableRefObject<LabBattleState>;
  onStepFrame: (dt: number) => void;
  accentHex: string;
}

const WORLD_W = 19.0; // simX 0..1000 -> -9.5..+9.5
const WORLD_D = 10.4; // simY 0..560 -> -5.2..+5.2

function simToWorldX(simX: number, arenaW: number): number {
  return (simX / Math.max(1, arenaW) - 0.5) * WORLD_W;
}

function simToWorldZ(simY: number, arenaH: number): number {
  return (simY / Math.max(1, arenaH) - 0.5) * WORLD_D;
}

function detectSoftwareWebGL(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2');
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

function createCourtyardFloorTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  // Bright blue-slate metallic lab floor matching reference images
  const grad = ctx.createLinearGradient(0, 0, 1024, 0);
  grad.addColorStop(0, '#3c537d');
  grad.addColorStop(0.45, '#506a96');
  grad.addColorStop(1, '#445880');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 512);

  // Subtle tile grid
  ctx.strokeStyle = 'rgba(186, 230, 253, 0.17)';
  ctx.lineWidth = 2;
  for (let x = 0; x <= 1024; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 512);
    ctx.stroke();
  }
  for (let y = 0; y <= 512; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(1024, y);
    ctx.stroke();
  }

  // Yellow & dark-slate hazard border strips along top and bottom edges
  for (const stripY of [6, 488]) {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, stripY, 1024, 18);
    ctx.fillStyle = '#facc15';
    for (let x = -24; x < 1048; x += 34) {
      ctx.beginPath();
      ctx.moveTo(x, stripY + 18);
      ctx.lineTo(x + 16, stripY + 18);
      ctx.lineTo(x + 26, stripY);
      ctx.lineTo(x + 10, stripY);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Glowing cyan floor lane chevrons pointing toward enemy portal
  ctx.strokeStyle = 'rgba(103, 232, 249, 0.34)';
  ctx.lineWidth = 5;
  for (const cy of [156, 256, 356]) {
    for (let cx = 290; cx <= 720; cx += 110) {
      ctx.beginPath();
      ctx.moveTo(cx - 12, cy - 14);
      ctx.lineTo(cx + 8, cy);
      ctx.lineTo(cx - 12, cy + 14);
      ctx.stroke();
    }
  }

  // Left Lab Base glow circle pad
  const padGrad = ctx.createRadialGradient(110, 256, 10, 110, 256, 120);
  padGrad.addColorStop(0, 'rgba(56, 189, 248, 0.6)');
  padGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
  ctx.fillStyle = padGrad;
  ctx.fillRect(0, 110, 240, 292);

  // Right Biohazard Portal glow pad
  const enemyPad = ctx.createRadialGradient(935, 256, 10, 935, 256, 120);
  enemyPad.addColorStop(0, 'rgba(217, 70, 239, 0.48)');
  enemyPad.addColorStop(1, 'rgba(217, 70, 239, 0)');
  ctx.fillStyle = enemyPad;
  ctx.fillRect(790, 110, 234, 292);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPhBillboardTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#0c1f3f';
  ctx.fillRect(0, 0, 512, 256);
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 496, 240);

  ctx.fillStyle = '#bae6fd';
  ctx.font = '800 72px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('pH', 36, 98);

  // Spectrum bar 0..14
  const barColors = [
    '#ef4444',
    '#f97316',
    '#fb923c',
    '#facc15',
    '#a3e635',
    '#4ade80',
    '#2dd4bf',
    '#38bdf8',
    '#6366f1',
    '#a855f7',
  ];
  const barW = 420 / barColors.length;
  barColors.forEach((col, i) => {
    ctx.fillStyle = col;
    ctx.fillRect(46 + i * barW, 130, barW - 3, 46);
  });

  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 32px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('0', 64, 214);
  ctx.fillText('7', 256, 214);
  ctx.fillText('14', 446, 214);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createMissionBillboardTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#0f274c';
  ctx.fillRect(0, 0, 512, 256);
  ctx.strokeStyle = '#60a5fa';
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 496, 240);

  ctx.fillStyle = '#facc15';
  ctx.font = '800 38px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('LAWAN VIRUS!', 256, 86);

  ctx.fillStyle = '#fef08a';
  ctx.font = '800 34px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('SELAMATKAN', 256, 146);
  ctx.fillText('LABORATORIUM!', 256, 198);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSignPlaqueTexture(
  title: string,
  bg: string,
  border: string,
  textColor = '#ffffff',
  w = 320,
  h = 110,
  fontSize = 36
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = bg;
  ctx.strokeStyle = border;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.roundRect(4, 4, w - 8, h - 8, 16);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = textColor;
  ctx.font = `800 ${fontSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, w / 2, h / 2 + 1, w - 24);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBiohazardPortalTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#1e1035';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#f43f5e';
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, 236, 236);

  // Stylized biohazard rings
  ctx.strokeStyle = '#fb7185';
  ctx.lineWidth = 12;
  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI * 2) / 3 - Math.PI / 2;
    ctx.beginPath();
    ctx.arc(128 + Math.cos(a) * 38, 128 + Math.sin(a) * 38, 42, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = '#1e1035';
  ctx.beginPath();
  ctx.arc(128, 128, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#fda4af';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(128, 128, 28, 0, Math.PI * 2);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function drawCalloutTexture(
  canvas: HTMLCanvasElement,
  text: string,
  color: string
) {
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.font = '900 48px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 9;
  ctx.strokeStyle = '#0f172a';
  ctx.strokeText(text, canvas.width / 2, canvas.height / 2);
  ctx.fillStyle = color;
  ctx.fillText(text, canvas.width / 2, canvas.height / 2);
}

export const LabBattle3DCanvas: React.FC<LabBattle3DCanvasProps> = ({
  simRef,
  onStepFrame,
  accentHex,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const onStepRef = useRef(onStepFrame);
  onStepRef.current = onStepFrame;

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x162447);
    scene.fog = new THREE.FogExp2(0x162447, 0.011);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const w = Math.max(320, mount.clientWidth || 960);
    const h = Math.max(320, mount.clientHeight || 500);
    renderer.setSize(w, heightFallback(h), false);

    function heightFallback(val: number) {
      return Math.max(320, val);
    }

    // 3/4 High-Angle Isometric Courtyard Camera filling the viewport tightly
    const camera = new THREE.PerspectiveCamera(37, w / h, 0.1, 140);
    camera.position.set(-0.2, 10.4, 12.6);
    camera.lookAt(0.15, 1.35, -0.4);

    // Bright Laboratory Lighting (Cool sky + warm sun key + cyan/violet accents)
    const hemiLight = new THREE.HemisphereLight(0xbae6fd, 0x1e293b, 1.15);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff7ed, 2.0);
    keyLight.position.set(10, 18, 12);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.left = -15;
      keyLight.shadow.camera.right = 15;
      keyLight.shadow.camera.top = 12;
      keyLight.shadow.camera.bottom = -12;
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 45;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const fillLeft = new THREE.PointLight(0x38bdf8, 2.8, 16);
    fillLeft.position.set(-7.5, 4.2, 0.5);
    scene.add(fillLeft);

    const fillRight = new THREE.PointLight(0xd946ef, 2.4, 15);
    fillRight.position.set(8.5, 4.0, 0);
    scene.add(fillRight);

    // =====================================================
    // 1. LAB COURTYARD FLOOR & TRENCH WALLS
    // =====================================================
    const floorTex = createCourtyardFloorTexture();
    floorTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    const floorMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(21.4, 11.4),
      new THREE.MeshStandardMaterial({
        map: floorTex,
        roughness: 0.45,
        metalness: 0.25,
      })
    );
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.receiveShadow = !isSoftwareGl;
    scene.add(floorMesh);

    const baseSlab = new THREE.Mesh(
      new THREE.BoxGeometry(22.6, 1.2, 12.6),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7, metalness: 0.4 })
    );
    baseSlab.position.set(0, -0.62, 0);
    scene.add(baseSlab);

    // Foreground low steel trench wall + glowing reagent glass tubes in corners
    const lowWallMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4, metalness: 0.65 });
    const frontRailLeft = new THREE.Mesh(new THREE.BoxGeometry(7.5, 0.45, 0.45), lowWallMat);
    frontRailLeft.position.set(-5.8, 0.22, 5.75);
    scene.add(frontRailLeft);
    const frontRailRight = new THREE.Mesh(new THREE.BoxGeometry(7.5, 0.45, 0.45), lowWallMat);
    frontRailRight.position.set(5.8, 0.22, 5.75);
    scene.add(frontRailRight);

    const fgFlaskGeo = new THREE.CylinderGeometry(0.32, 0.38, 0.95, 14);
    const fgFlaskColors = [0x38bdf8, 0x84cc16, 0xa855f7, 0x22d3ee];
    [
      [-8.5, 5.65],
      [-7.5, 5.85],
      [7.6, 5.85],
      [8.6, 5.65],
    ].forEach(([fx, fz], idx) => {
      const m = new THREE.Mesh(
        fgFlaskGeo,
        new THREE.MeshStandardMaterial({
          color: fgFlaskColors[idx],
          emissive: fgFlaskColors[idx],
          emissiveIntensity: 0.75,
          roughness: 0.15,
          transparent: true,
          opacity: 0.85,
        })
      );
      m.position.set(fx, 0.6, fz);
      scene.add(m);
    });

    // =====================================================
    // 2. BACK COURTYARD WALL: BIOREACTORS, pH 0-7-14, ARCHWAY & SIGN
    // =====================================================
    const backWall = new THREE.Group();
    backWall.position.set(0, 0, -6.1);
    scene.add(backWall);

    const wallSteelMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.6 });
    const wallTrimMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.35, metalness: 0.7 });
    const wallSlab = new THREE.Mesh(new THREE.BoxGeometry(21.6, 2.8, 0.9), wallSteelMat);
    wallSlab.position.set(0, 1.4, -0.3);
    backWall.add(wallSlab);

    // Bioreactor Vats along back wall (rich saturated Cyan, Lime Green, Magenta)
    const vatData = [
      { x: -6.8, color: 0x06b6d4, emissive: 0x0891b2 },
      { x: 6.4, color: 0x65a30d, emissive: 0x4d7c0f },
      { x: 7.9, color: 0xc026d3, emissive: 0xa21caf },
    ];
    const vatGlassMat = new THREE.MeshStandardMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0.24,
      roughness: 0.15,
      metalness: 0.25,
    });
    const vatCapGeo = new THREE.CylinderGeometry(0.88, 0.94, 0.38, 18);
    const vatGlassGeo = new THREE.CylinderGeometry(0.8, 0.8, 2.3, 18);
    const vatCoreGeo = new THREE.CylinderGeometry(0.6, 0.6, 1.95, 16);

    const bioreactorCores: THREE.Mesh[] = [];
    vatData.forEach((v) => {
      const vg = new THREE.Group();
      vg.position.set(v.x, 0, 0.35);
      const base = new THREE.Mesh(vatCapGeo, wallTrimMat);
      base.position.y = 0.2;
      vg.add(base);
      const top = new THREE.Mesh(vatCapGeo, wallTrimMat);
      top.position.y = 2.65;
      vg.add(top);
      const core = new THREE.Mesh(
        vatCoreGeo,
        new THREE.MeshStandardMaterial({
          color: v.color,
          emissive: v.emissive,
          emissiveIntensity: 0.65,
          roughness: 0.25,
        })
      );
      core.position.y = 1.42;
      vg.add(core);
      bioreactorCores.push(core);
      const glass = new THREE.Mesh(vatGlassGeo, vatGlassMat);
      glass.position.y = 1.42;
      vg.add(glass);
      backWall.add(vg);
    });

    // Distant twilight Sci-Fi Laboratory Skyline behind back wall
    const skylineMat = new THREE.MeshStandardMaterial({
      color: 0x1e2e58,
      emissive: 0x1e3a8a,
      emissiveIntensity: 0.35,
      roughness: 0.75,
    });
    const skylineBox = new THREE.BoxGeometry(1, 1, 1);
    const skylineMesh = new THREE.InstancedMesh(skylineBox, skylineMat, 18);
    const skyDummy = new THREE.Object3D();
    for (let i = 0; i < 18; i++) {
      const sx = -13 + i * 1.55;
      const sh = 4 + ((i * 5) % 7);
      skyDummy.position.set(sx, sh * 0.5 + 0.5, -10.5 - (i % 3) * 1.8);
      skyDummy.scale.set(1.25, sh, 1.25);
      skyDummy.updateMatrix();
      skylineMesh.setMatrixAt(i, skyDummy.matrix);
    }
    skylineMesh.computeBoundingSphere();
    scene.add(skylineMesh);

    // Giant "pH 0 — 7 — 14" Spectrum Billboard
    const phTex = createPhBillboardTexture();
    phTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    const phFrame = new THREE.Mesh(new THREE.BoxGeometry(3.8, 2.1, 0.28), wallTrimMat);
    phFrame.position.set(-3.4, 2.55, 0.25);
    backWall.add(phFrame);
    const phBoard = new THREE.Mesh(
      new THREE.PlaneGeometry(3.55, 1.85),
      new THREE.MeshBasicMaterial({ map: phTex })
    );
    phBoard.position.set(-3.4, 2.55, 0.42);
    backWall.add(phBoard);

    // Central "CHEMISTRY LAB" Archway Gate
    const chemGateTex = createSignPlaqueTexture('CHEMISTRY LAB', '#0c4a6e', '#38bdf8', '#e0f2fe', 380, 96, 36);
    chemGateTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    const archGroup = new THREE.Group();
    archGroup.position.set(0.25, 0, 0.25);
    const archBody = new THREE.Mesh(new THREE.BoxGeometry(3.2, 3.2, 0.55), wallTrimMat);
    archBody.position.y = 1.6;
    archGroup.add(archBody);
    const archDoor = new THREE.Mesh(
      new THREE.PlaneGeometry(2.3, 1.9),
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 0.9,
        roughness: 0.2,
      })
    );
    archDoor.position.set(0, 1.05, 0.3);
    archGroup.add(archDoor);
    const archSign = new THREE.Mesh(
      new THREE.PlaneGeometry(2.9, 0.72),
      new THREE.MeshBasicMaterial({ map: chemGateTex })
    );
    archSign.position.set(0, 2.65, 0.3);
    archGroup.add(archSign);
    backWall.add(archGroup);

    // Right-Back "LAWAN VIRUS! SELAMATKAN LABORATORIUM!" Billboard
    const missionTex = createMissionBillboardTexture();
    missionTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    const missionFrame = new THREE.Mesh(new THREE.BoxGeometry(3.7, 2.1, 0.28), wallTrimMat);
    missionFrame.position.set(3.9, 2.55, 0.25);
    backWall.add(missionFrame);
    const missionBoard = new THREE.Mesh(
      new THREE.PlaneGeometry(3.45, 1.85),
      new THREE.MeshBasicMaterial({ map: missionTex })
    );
    missionBoard.position.set(3.9, 2.55, 0.42);
    backWall.add(missionBoard);

    // =====================================================
    // 3. LEFT SIDE: CHEMISTRY LAB COMMAND BASE & CURVED ENERGY SHIELD
    // =====================================================
    const labBase = new THREE.Group();
    labBase.position.set(-8.1, 0, 0);
    scene.add(labBase);

    const bunkerWhiteMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.35, metalness: 0.28 });
    const bunkerBlueMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.35, metalness: 0.55 });
    const cyanGlowMat = new THREE.MeshStandardMaterial({
      color: 0x06b6d4,
      emissive: 0x0284c7,
      emissiveIntensity: 0.72,
      roughness: 0.18,
      metalness: 0.15,
    });

    const baseFloor = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.5, 4.6), bunkerBlueMat);
    baseFloor.position.y = 0.25;
    baseFloor.castShadow = !isSoftwareGl;
    labBase.add(baseFloor);

    const bunkerMain = new THREE.Mesh(new THREE.BoxGeometry(2.5, 1.85, 3.8), bunkerWhiteMat);
    bunkerMain.position.set(-0.15, 1.35, 0);
    bunkerMain.castShadow = !isSoftwareGl;
    labBase.add(bunkerMain);

    const bunkerCap = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.45, 3.2), bunkerBlueMat);
    bunkerCap.position.set(-0.15, 2.45, 0);
    labBase.add(bunkerCap);

    // Glowing holographic Erlenmeyer Flask Dome on roof
    const flaskDome = new THREE.Mesh(new THREE.ConeGeometry(0.95, 1.35, 18), cyanGlowMat);
    flaskDome.position.set(-0.1, 3.3, 0);
    labBase.add(flaskDome);
    const flaskNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.65, 16), cyanGlowMat);
    flaskNeck.position.set(-0.1, 4.15, 0);
    labBase.add(flaskNeck);
    const flaskRim = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.08, 10, 20), cyanGlowMat);
    flaskRim.rotation.x = Math.PI / 2;
    flaskRim.position.set(-0.1, 4.48, 0);
    labBase.add(flaskRim);

    // "CHEMISTRY" Plaque on side facing arena
    const basePlaqueTex = createSignPlaqueTexture('CHEMISTRY', '#0284c7', '#bae6fd', '#ffffff', 256, 76, 36);
    basePlaqueTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    const basePlaque = new THREE.Mesh(
      new THREE.PlaneGeometry(2.1, 0.64),
      new THREE.MeshBasicMaterial({ map: basePlaqueTex })
    );
    basePlaque.rotation.y = Math.PI / 2;
    basePlaque.position.set(1.14, 1.55, 0);
    labBase.add(basePlaque);

    // Curved Translucent Cyan Energy Shield Barrier (aligns with shieldBarrierX = 335 -> X ≈ -3.13)
    const shieldBarrierGeo = new THREE.CylinderGeometry(
      4.3,
      4.4,
      3.1,
      28,
      1,
      true,
      Math.PI * 0.14,
      Math.PI * 0.72
    );
    const shieldBarrierMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.9,
      transparent: true,
      opacity: 0.34,
      side: THREE.DoubleSide,
      depthWrite: false,
      roughness: 0.1,
    });
    const shieldBarrierMesh = new THREE.Mesh(shieldBarrierGeo, shieldBarrierMat);
    shieldBarrierMesh.position.set(-7.4, 1.55, 0);
    scene.add(shieldBarrierMesh);

    const shieldBaseArc = new THREE.Mesh(
      new THREE.TorusGeometry(4.35, 0.09, 8, 32, Math.PI * 0.72),
      new THREE.MeshBasicMaterial({ color: 0x67e8f9, transparent: true, opacity: 0.85 })
    );
    shieldBaseArc.rotation.x = Math.PI / 2;
    shieldBaseArc.rotation.z = -Math.PI * 0.36;
    shieldBaseArc.position.set(-7.4, 0.08, 0);
    scene.add(shieldBaseArc);

    // =====================================================
    // 4. RIGHT SIDE: BIOHAZARD ENEMY PORTAL
    // =====================================================
    const enemyPortal = new THREE.Group();
    enemyPortal.position.set(8.9, 0, -0.3);
    scene.add(enemyPortal);

    const portalMetalMat = new THREE.MeshStandardMaterial({ color: 0x3b0764, roughness: 0.4, metalness: 0.65 });
    const portalFrame = new THREE.Mesh(new THREE.BoxGeometry(1.4, 3.6, 4.4), portalMetalMat);
    portalFrame.position.y = 1.8;
    portalFrame.castShadow = !isSoftwareGl;
    enemyPortal.add(portalFrame);

    const bioTex = createBiohazardPortalTexture();
    bioTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    const bioScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(2.6, 2.6),
      new THREE.MeshBasicMaterial({ map: bioTex })
    );
    bioScreen.rotation.y = -Math.PI / 2;
    bioScreen.position.set(-0.74, 1.85, 0);
    enemyPortal.add(bioScreen);

    // =====================================================
    // 5. SHARED SHADOWS & HP BARS
    // =====================================================
    const shadowGeo = new THREE.CircleGeometry(0.55, 16);
    const shadowMat = new THREE.MeshBasicMaterial({
      color: 0x0f172a,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    const hpBgGeo = new THREE.PlaneGeometry(1.05, 0.14);
    const hpBgMat = new THREE.MeshBasicMaterial({ color: 0x0f172a, side: THREE.DoubleSide });
    const hpFillGeo = new THREE.PlaneGeometry(0.98, 0.09);
    const allyHpMat = new THREE.MeshBasicMaterial({ color: 0x4ade80, side: THREE.DoubleSide });
    const enemyHpMat = new THREE.MeshBasicMaterial({ color: 0xf43f5e, side: THREE.DoubleSide });

    // =====================================================
    // 6. POOLED COMPOSITE 3D SCIENTISTS (up to 10)
    // =====================================================
    const MAX_SCIENTISTS = 10;
    const coatMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5, metalness: 0.08 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7, metalness: 0.15 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xfdba74, roughness: 0.65 });
    const hairMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.8 });
    const goggleMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.75,
      roughness: 0.15,
      metalness: 0.45,
    });
    const rifleMat = new THREE.MeshStandardMaterial({
      color: 0x0ea5e9,
      emissive: 0x0369a1,
      emissiveIntensity: 0.45,
      roughness: 0.25,
      metalness: 0.8,
    });

    interface ScientistSlot {
      group: THREE.Group;
      gunPivot: THREE.Group;
      hpFill: THREE.Mesh;
    }
    const scientistPool: ScientistSlot[] = [];

    for (let i = 0; i < MAX_SCIENTISTS; i++) {
      const g = new THREE.Group();

      const sh = new THREE.Mesh(shadowGeo, shadowMat);
      sh.rotation.x = -Math.PI / 2;
      sh.position.y = 0.03;
      g.add(sh);

      const legs = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.38, 0.42), pantsMat);
      legs.position.y = 0.19;
      g.add(legs);

      const coat = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.4, 0.85, 10), coatMat);
      coat.position.y = 0.72;
      coat.castShadow = !isSoftwareGl;
      g.add(coat);

      const pack = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.46, 0.34), goggleMat);
      pack.position.set(-0.28, 0.78, 0);
      g.add(pack);

      const head = new THREE.Mesh(new THREE.SphereGeometry(0.29, 14, 12), skinMat);
      head.position.y = 1.38;
      g.add(head);

      const hair = new THREE.Mesh(new THREE.SphereGeometry(0.31, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.58), hairMat);
      hair.position.set(-0.02, 1.44, 0);
      g.add(hair);

      const goggles = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.44), goggleMat);
      goggles.position.set(0.22, 1.4, 0);
      g.add(goggles);

      const gunPivot = new THREE.Group();
      gunPivot.position.set(0.26, 0.78, 0.18);
      const rifle = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.18, 0.16), rifleMat);
      rifle.position.x = 0.25;
      gunPivot.add(rifle);
      const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), cyanGlowMat);
      muzzle.position.x = 0.62;
      gunPivot.add(muzzle);
      g.add(gunPivot);

      const hpBg = new THREE.Mesh(hpBgGeo, hpBgMat);
      hpBg.position.set(0, 1.98, 0);
      g.add(hpBg);
      const hpFill = new THREE.Mesh(hpFillGeo, allyHpMat);
      hpFill.position.set(0, 1.98, 0.02);
      g.add(hpFill);

      g.visible = false;
      scene.add(g);
      scientistPool.push({ group: g, gunPivot, hpFill });
    }

    // =====================================================
    // 7. POOLED COMPOSITE 3D WHEELED PLASMA TURRETS (up to 10)
    // =====================================================
    const MAX_TURRETS = 10;
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.75, metalness: 0.35 });
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xca8a04,
      emissiveIntensity: 0.35,
      roughness: 0.25,
      metalness: 0.85,
    });
    const hullBlueMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.35, metalness: 0.65 });

    interface TurretSlot {
      group: THREE.Group;
      barrelPivot: THREE.Group;
      hpFill: THREE.Mesh;
    }
    const turretPool: TurretSlot[] = [];

    for (let i = 0; i < MAX_TURRETS; i++) {
      const tg = new THREE.Group();

      const sh = new THREE.Mesh(shadowGeo, shadowMat);
      sh.rotation.x = -Math.PI / 2;
      sh.scale.setScalar(1.45);
      sh.position.y = 0.03;
      tg.add(sh);

      // 4 rugged wheels
      const wheelGeo = new THREE.CylinderGeometry(0.26, 0.26, 0.2, 12);
      const hubGeo = new THREE.CylinderGeometry(0.12, 0.12, 0.23, 10);
      [
        [-0.45, 0.45],
        [0.45, 0.45],
        [-0.45, -0.45],
        [0.45, -0.45],
      ].forEach(([wx, wz]) => {
        const wMesh = new THREE.Mesh(wheelGeo, wheelMat);
        wMesh.rotation.x = Math.PI / 2;
        wMesh.position.set(wx, 0.26, wz);
        tg.add(wMesh);
        const hMesh = new THREE.Mesh(hubGeo, goldMat);
        hMesh.rotation.x = Math.PI / 2;
        hMesh.position.set(wx, 0.26, wz);
        tg.add(hMesh);
      });

      const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.42, 0.92), hullBlueMat);
      chassis.position.y = 0.46;
      chassis.castShadow = !isSoftwareGl;
      tg.add(chassis);

      const trimRing = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.5, 0.22, 16), goldMat);
      trimRing.position.y = 0.74;
      tg.add(trimRing);

      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.42, 14, 12), cyanGlowMat);
      dome.position.y = 1.05;
      tg.add(dome);

      const barrelPivot = new THREE.Group();
      barrelPivot.position.set(0.15, 0.95, 0);
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.92, 12), hullBlueMat);
      barrel.rotation.z = -Math.PI / 2;
      barrel.position.x = 0.45;
      barrelPivot.add(barrel);
      const barrelTip = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.045, 8, 16), goldMat);
      barrelTip.rotation.y = Math.PI / 2;
      barrelTip.position.x = 0.85;
      barrelPivot.add(barrelTip);
      tg.add(barrelPivot);

      const hpBg = new THREE.Mesh(hpBgGeo, hpBgMat);
      hpBg.position.set(0, 1.78, 0);
      tg.add(hpBg);
      const hpFill = new THREE.Mesh(hpFillGeo, allyHpMat);
      hpFill.position.set(0, 1.78, 0.02);
      tg.add(hpFill);

      tg.visible = false;
      scene.add(tg);
      turretPool.push({ group: tg, barrelPivot, hpFill });
    }

    // =====================================================
    // 8. POOLED 3D SPIKY VIRUS MUTANTS & CROWNED BOSS (up to 24)
    // =====================================================
    const MAX_MUTANTS = 24;
    const virusSphereGeo = new THREE.SphereGeometry(0.62, 18, 16);
    const spikeStemGeo = new THREE.CylinderGeometry(0.06, 0.08, 0.34, 8);
    const spikeTipGeo = new THREE.SphereGeometry(0.11, 8, 8);
    const eyeBgGeo = new THREE.SphereGeometry(0.13, 10, 10);
    const eyeBgMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
    const pupilMat = new THREE.MeshBasicMaterial({ color: 0xdc2626 });
    const mouthMat = new THREE.MeshBasicMaterial({ color: 0x3b0764 });
    const toothMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

    // Golden Crown for Boss Mutant
    const crownBaseGeo = new THREE.CylinderGeometry(0.38, 0.3, 0.24, 10);
    const crownTipGeo = new THREE.ConeGeometry(0.1, 0.24, 6);

    const formulaLabels = [
      'H⁺',
      'HCl',
      'H₂SO₄',
      'CH₃COOH',
      'OH⁻',
      'NaOH',
      'NH₃',
      'Ca(OH)₂',
      'NH₄⁺',
      'H₃O⁺',
    ];
    const formulaTexMap: Record<string, THREE.CanvasTexture> = {};
    for (const lbl of formulaLabels) {
      formulaTexMap[lbl] = createSignPlaqueTexture(
        lbl,
        'rgba(30, 27, 75, 0.92)',
        '#f472b6',
        '#ffffff',
        160,
        60,
        28
      );
    }

    // Spike directions around sphere
    const spikeDirs = [
      [0, 1, 0],
      [0, -1, 0],
      [0.85, 0.45, 0],
      [-0.85, 0.45, 0],
      [0, 0.5, 0.85],
      [0, 0.5, -0.85],
      [0.65, 0.2, 0.65],
      [0.65, 0.2, -0.65],
      [-0.65, 0.2, 0.65],
      [-0.65, 0.2, -0.65],
    ];

    interface MutantSlot {
      group: THREE.Group;
      bodyGroup: THREE.Group;
      mat: THREE.MeshStandardMaterial;
      crown: THREE.Group;
      hpFill: THREE.Mesh;
      sprite: THREE.Sprite;
      lastFormula: string;
    }
    const mutantPool: MutantSlot[] = [];

    for (let i = 0; i < MAX_MUTANTS; i++) {
      const mg = new THREE.Group();

      const sh = new THREE.Mesh(shadowGeo, shadowMat);
      sh.rotation.x = -Math.PI / 2;
      sh.scale.setScalar(1.35);
      sh.position.y = 0.03;
      mg.add(sh);

      const bodyGroup = new THREE.Group();
      bodyGroup.position.y = 0.85;
      mg.add(bodyGroup);

      const mat = new THREE.MeshStandardMaterial({
        color: 0x84cc16,
        emissive: 0x365314,
        emissiveIntensity: 0.45,
        roughness: 0.25,
        metalness: 0.15,
      });

      const core = new THREE.Mesh(virusSphereGeo, mat);
      core.castShadow = !isSoftwareGl;
      bodyGroup.add(core);

      // Radial suction spikes matching the spiky cartoon viruses in reference images
      for (const [dx, dy, dz] of spikeDirs) {
        const dir = new THREE.Vector3(dx, dy, dz).normalize();
        const spike = new THREE.Group();
        const stem = new THREE.Mesh(spikeStemGeo, mat);
        stem.position.y = 0.16;
        spike.add(stem);
        const tip = new THREE.Mesh(spikeTipGeo, mat);
        tip.position.y = 0.34;
        spike.add(tip);
        spike.position.copy(dir).multiplyScalar(0.54);
        spike.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
        bodyGroup.add(spike);
      }

      // Angry Eyes & Jagged Mouth facing Left (-X) toward Scientists
      for (const ez of [-0.21, 0.21]) {
        const ew = new THREE.Mesh(eyeBgGeo, eyeBgMat);
        ew.position.set(-0.52, 0.16, ez);
        bodyGroup.add(ew);
        const ep = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), pupilMat);
        ep.position.set(-0.6, 0.16, ez);
        bodyGroup.add(ep);
      }

      const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 0.48), mouthMat);
      mouth.position.set(-0.54, -0.18, 0);
      bodyGroup.add(mouth);

      for (const tz of [-0.14, 0, 0.14]) {
        const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.1, 4), toothMat);
        tooth.rotation.x = Math.PI;
        tooth.position.set(-0.6, -0.09, tz);
        bodyGroup.add(tooth);
      }

      // Boss Golden Crown (visible only when kind === 'boss')
      const crown = new THREE.Group();
      crown.position.set(0, 0.85, 0);
      const cBase = new THREE.Mesh(crownBaseGeo, goldMat);
      crown.add(cBase);
      for (let t = 0; t < 4; t++) {
        const a = (t / 4) * Math.PI * 2;
        const cTip = new THREE.Mesh(crownTipGeo, goldMat);
        cTip.position.set(Math.cos(a) * 0.26, 0.22, Math.sin(a) * 0.26);
        crown.add(cTip);
      }
      crown.visible = false;
      bodyGroup.add(crown);

      const hpBg = new THREE.Mesh(hpBgGeo, hpBgMat);
      hpBg.position.set(0, 1.92, 0);
      mg.add(hpBg);
      const hpFill = new THREE.Mesh(hpFillGeo, enemyHpMat);
      hpFill.position.set(0, 1.92, 0.02);
      mg.add(hpFill);

      const sprite = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: formulaTexMap['H⁺'], depthTest: true })
      );
      sprite.scale.set(1.15, 0.44, 1);
      sprite.position.set(0, 2.34, 0);
      mg.add(sprite);

      mg.visible = false;
      scene.add(mg);
      mutantPool.push({
        group: mg,
        bodyGroup,
        mat,
        crown,
        hpFill,
        sprite,
        lastFormula: 'H⁺',
      });
    }

    // =====================================================
    // 9. POOLED PROJECTILES, NOVA WAVE, PARTICLES & FLOATING DAMAGE NUMBERS
    // =====================================================
    const MAX_PROJ = 48;
    const projGeo = new THREE.CapsuleGeometry(0.11, 0.48, 4, 8);
    const projPool: { mesh: THREE.Mesh; mat: THREE.MeshStandardMaterial }[] = [];
    for (let i = 0; i < MAX_PROJ; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x38bdf8,
        emissiveIntensity: 1.6,
        roughness: 0.1,
      });
      const mesh = new THREE.Mesh(projGeo, mat);
      mesh.rotation.z = Math.PI / 2;
      mesh.visible = false;
      scene.add(mesh);
      projPool.push({ mesh, mat });
    }

    const novaRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.0, 0.14, 10, 36),
      new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.85 })
    );
    novaRing.rotation.x = Math.PI / 2;
    novaRing.position.set(0, 0.4, 0);
    novaRing.visible = false;
    scene.add(novaRing);

    const MAX_PARTICLES = 64;
    const partGeo = new THREE.SphereGeometry(0.14, 6, 6);
    const partPool: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial }[] = [];
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 1 });
      const mesh = new THREE.Mesh(partGeo, mat);
      mesh.visible = false;
      scene.add(mesh);
      partPool.push({ mesh, mat });
    }

    const MAX_CALLOUTS = 14;
    const calloutPool: {
      sprite: THREE.Sprite;
      canvas: HTMLCanvasElement;
      tex: THREE.CanvasTexture;
      lastKey: string;
    }[] = [];
    for (let i = 0; i < MAX_CALLOUTS; i++) {
      const canvas = document.createElement('canvas');
      canvas.width = 192;
      canvas.height = 80;
      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      const sprite = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false })
      );
      sprite.scale.set(1.45, 0.62, 1);
      sprite.visible = false;
      scene.add(sprite);
      calloutPool.push({ sprite, canvas, tex, lastKey: '' });
    }

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const handleResize = () => {
      if (!mount) return;
      const nw = Math.max(320, mount.clientWidth);
      const nh = Math.max(320, mount.clientHeight);
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh, false);
    };
    const ro = new ResizeObserver(handleResize);
    ro.observe(mount);

    let frameId = 0;
    let lastTs = performance.now();
    let elapsed = 0;
    let disposed = false;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (disposed) return;
      const now = performance.now();
      const rawDt = Math.min(0.15, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      elapsed += rawDt;

      // Sub-step simulation in <=0.05s chunks so projectiles never tunnel while staying real-time
      let rem = rawDt;
      while (rem > 0.0001) {
        const subDt = Math.min(0.05, rem);
        onStepRef.current(subDt);
        rem -= subDt;
      }

      const s = simRef.current;
      const W = s.arenaWidth;
      const H = s.arenaHeight;

      // Animate lab environment details
      flaskDome.rotation.y = elapsed * 0.8;
      bioreactorCores.forEach((c, idx) => {
        (c.material as THREE.MeshStandardMaterial).emissiveIntensity =
          0.95 + Math.sin(elapsed * 2.5 + idx * 1.4) * 0.25;
      });

      // Curved cyan shield visibility & pulse
      const shieldActive = s.shieldHp > 0;
      shieldBarrierMesh.visible = shieldActive;
      shieldBaseArc.visible = shieldActive;
      if (shieldActive) {
        const frac = Math.max(0.25, s.shieldHp / Math.max(1, s.shieldMaxHp));
        shieldBarrierMat.opacity = 0.22 + frac * 0.22 + Math.sin(elapsed * 4) * 0.05;
      }

      // Sync Scientists & Wheeled Turrets
      let sciIdx = 0;
      let turIdx = 0;
      for (const u of s.units) {
        const wx = simToWorldX(u.x, W);
        const wz = simToWorldZ(u.y, H);
        const hpFrac = Math.max(0.05, u.hp / Math.max(1, u.maxHp));

        if (u.kind === 'scientist' && sciIdx < MAX_SCIENTISTS) {
          const slot = scientistPool[sciIdx++];
          slot.group.visible = true;
          const bob = Math.sin(elapsed * 5 + u.id) * 0.04;
          slot.group.position.set(wx, bob, wz);
          slot.gunPivot.position.x = 0.26 - u.recoil * 0.12;
          slot.hpFill.scale.x = hpFrac;
          slot.hpFill.position.x = -(1 - hpFrac) * 0.48;
        } else if (u.kind === 'turret' && turIdx < MAX_TURRETS) {
          const slot = turretPool[turIdx++];
          slot.group.visible = true;
          slot.group.position.set(wx, 0, wz);
          slot.barrelPivot.position.x = 0.15 - u.recoil * 0.14;
          slot.hpFill.scale.x = hpFrac;
          slot.hpFill.position.x = -(1 - hpFrac) * 0.48;
        }
      }
      for (let i = sciIdx; i < MAX_SCIENTISTS; i++) scientistPool[i].group.visible = false;
      for (let i = turIdx; i < MAX_TURRETS; i++) turretPool[i].group.visible = false;

      // Sync Spiky Virus Mutants & Boss
      for (let i = 0; i < MAX_MUTANTS; i++) {
        const slot = mutantPool[i];
        if (i < s.mutants.length) {
          const m = s.mutants[i];
          slot.group.visible = true;
          const mx = simToWorldX(m.x, W);
          const mz = simToWorldZ(m.y, H);
          const isBoss = m.kind === 'boss';
          const scale = isBoss ? 2.05 : m.kind === 'purple' ? 1.06 : 0.96;
          slot.group.scale.setScalar(scale);
          slot.group.position.set(mx, Math.abs(Math.sin(m.wobble)) * 0.12, mz);
          slot.bodyGroup.rotation.z = Math.sin(m.wobble * 0.8) * 0.08;
          slot.crown.visible = isBoss;

          const baseColor =
            m.kind === 'green' ? 0x84cc16 : m.kind === 'boss' ? 0xc026d3 : 0xa855f7;
          const emissiveColor =
            m.kind === 'green' ? 0x3f6212 : m.kind === 'boss' ? 0x701a75 : 0x581c87;
          if (m.hitFlash > 0.15) {
            slot.mat.color.setHex(0xffffff);
            slot.mat.emissive.setHex(0xfef08a);
            slot.mat.emissiveIntensity = 1.1;
          } else {
            slot.mat.color.setHex(baseColor);
            slot.mat.emissive.setHex(emissiveColor);
            slot.mat.emissiveIntensity = 0.45;
          }

          if (slot.lastFormula !== m.formula && formulaTexMap[m.formula]) {
            slot.sprite.material.map = formulaTexMap[m.formula];
            slot.sprite.material.needsUpdate = true;
            slot.lastFormula = m.formula;
          }

          const hpFrac = Math.max(0.04, m.hp / Math.max(1, m.maxHp));
          slot.hpFill.scale.x = hpFrac;
          slot.hpFill.position.x = -(1 - hpFrac) * 0.48;
        } else {
          slot.group.visible = false;
        }
      }

      // Sync Projectiles
      for (let i = 0; i < MAX_PROJ; i++) {
        const slot = projPool[i];
        if (i < s.projectiles.length) {
          const p = s.projectiles[i];
          slot.mesh.visible = true;
          slot.mesh.position.set(simToWorldX(p.x, W), 0.82, simToWorldZ(p.y, H));
          slot.mat.color.set(p.color);
          slot.mat.emissive.set(p.color);
        } else {
          slot.mesh.visible = false;
        }
      }

      // Nova Shockwave Ring (Bom pH 7)
      if (s.novaFlash > 0.02) {
        novaRing.visible = true;
        const t = 1 - s.novaFlash;
        novaRing.scale.setScalar(1 + t * 8.5);
        (novaRing.material as THREE.MeshBasicMaterial).opacity = s.novaFlash * 0.9;
      } else {
        novaRing.visible = false;
      }

      // Sync Particles
      for (let i = 0; i < MAX_PARTICLES; i++) {
        const slot = partPool[i];
        if (i < s.particles.length) {
          const pt = s.particles[i];
          slot.mesh.visible = true;
          slot.mesh.position.set(
            simToWorldX(pt.x, W),
            0.75 + (1 - pt.life / pt.maxLife) * 0.8,
            simToWorldZ(pt.y, H)
          );
          slot.mesh.scale.setScalar(pt.size);
          slot.mat.color.set(pt.color);
          slot.mat.opacity = Math.max(0, pt.life / pt.maxLife);
        } else {
          slot.mesh.visible = false;
        }
      }

      // Sync Floating Damage Callouts (-35, -95, etc.)
      for (let i = 0; i < MAX_CALLOUTS; i++) {
        const slot = calloutPool[i];
        if (i < s.callouts.length) {
          const c = s.callouts[i];
          slot.sprite.visible = true;
          slot.sprite.position.set(simToWorldX(c.x, W), 2.1 + (1 - c.life / c.maxLife) * 0.9, simToWorldZ(c.y, H));
          (slot.sprite.material as THREE.SpriteMaterial).opacity = Math.min(1, (c.life / c.maxLife) * 1.4);
          const key = `${c.id}-${c.text}`;
          if (slot.lastKey !== key) {
            slot.lastKey = key;
            drawCalloutTexture(slot.canvas, c.text, c.color);
            slot.tex.needsUpdate = true;
          }
        } else {
          slot.sprite.visible = false;
        }
      }

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = window.requestAnimationFrame(tick);
      }
    }

    if (isSoftwareGl) {
      frameId = window.setTimeout(tick, 16);
    } else {
      frameId = window.requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      ro.disconnect();

      floorTex.dispose();
      phTex.dispose();
      missionTex.dispose();
      chemGateTex.dispose();
      basePlaqueTex.dispose();
      bioTex.dispose();
      Object.values(formulaTexMap).forEach((t) => t.dispose());
      calloutPool.forEach((c) => {
        c.tex.dispose();
        (c.sprite.material as THREE.Material).dispose();
      });

      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          mesh.geometry?.dispose();
          if (Array.isArray(mesh.material)) mesh.material.forEach((m) => m.dispose());
          else mesh.material?.dispose();
        }
      });
      renderer.dispose();
      if (renderer.domElement.parentNode === mount) {
        mount.removeChild(renderer.domElement);
      }
    };
  }, [accentHex, simRef]);

  return (
    <div
      ref={mountRef}
      data-testid="lab-battle-3d-canvas"
      aria-label="Arena 3D Pertahanan Laboratorium Kimia melawan Virus Asam Basa"
      className="relative w-full h-[380px] sm:h-[470px] select-none overflow-hidden rounded-xl border border-cyan-500/35 bg-[#162447]"
    />
  );
};
