import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { SectorArenaTheme } from '../chemistry/lastWarData';
import { ContraInput, ContraRunState } from '../chemistry/contraEngine';
import {
  createScientistAvatarKit,
  updateScientistAvatarPose,
} from '../chemistry/scientistAvatar3D';

interface Contra3DCanvasProps {
  simRef: React.MutableRefObject<ContraRunState>;
  inputRef: React.MutableRefObject<ContraInput>;
  onStepFrame: (dt: number) => void;
  accentHex: string;
  arenaTheme: SectorArenaTheme;
  sectorId: number;
}

const SCALE = 1 / 46; // 46 sim units = 1 Three.js world unit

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

function createContraSkyTexture(theme: SectorArenaTheme): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 16;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, theme.skyTopHex);
  grad.addColorStop(0.55, theme.skyMidHex);
  grad.addColorStop(0.84, theme.skyHorizonHex);
  grad.addColorStop(1, theme.skyHorizonHex);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 16, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createContraDeckPBRTextures(trimHex: string) {
  const size = 256;
  const albedoC = document.createElement('canvas');
  const roughC = document.createElement('canvas');
  const bumpC = document.createElement('canvas');
  albedoC.width = roughC.width = bumpC.width = size;
  albedoC.height = roughC.height = bumpC.height = 128;

  const aCtx = albedoC.getContext('2d')!;
  const rCtx = roughC.getContext('2d')!;
  const bCtx = bumpC.getContext('2d')!;

  // Brushed industrial steel deck base
  aCtx.fillStyle = '#1e293b';
  aCtx.fillRect(0, 0, size, 128);
  rCtx.fillStyle = '#525252';
  rCtx.fillRect(0, 0, size, 128);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, 128);

  // Diamond plate tread & panel seams
  for (let y = 14; y < 100; y += 16) {
    for (let x = 8; x < size; x += 24) {
      aCtx.fillStyle = 'rgba(148, 163, 184, 0.12)';
      aCtx.fillRect(x, y, 10, 4);
      bCtx.fillStyle = '#c8c8c8';
      bCtx.fillRect(x, y, 10, 4);
    }
  }
  for (let x = 0; x < size; x += 64) {
    aCtx.fillStyle = '#0f172a';
    aCtx.fillRect(x, 0, 3, 128);
    bCtx.fillStyle = '#303030';
    bCtx.fillRect(x, 0, 3, 128);
  }

  // Sector-themed LED edge & industrial yellow/black hazard trim
  aCtx.fillStyle = trimHex || '#22d3ee';
  aCtx.fillRect(0, 0, size, 10);
  rCtx.fillStyle = '#242424';
  rCtx.fillRect(0, 0, size, 10);

  aCtx.fillStyle = '#0f172a';
  aCtx.fillRect(0, 92, size, 36);
  for (let x = -32; x < size + 32; x += 32) {
    aCtx.fillStyle = '#facc15';
    aCtx.beginPath();
    aCtx.moveTo(x, 128);
    aCtx.lineTo(x + 16, 128);
    aCtx.lineTo(x + 28, 96);
    aCtx.lineTo(x + 12, 96);
    aCtx.closePath();
    aCtx.fill();
  }

  const albedoTex = new THREE.CanvasTexture(albedoC);
  albedoTex.colorSpace = THREE.SRGBColorSpace;
  const roughTex = new THREE.CanvasTexture(roughC);
  const bumpTex = new THREE.CanvasTexture(bumpC);

  for (const t of [albedoTex, roughTex, bumpTex]) {
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.ClampToEdgeWrapping;
  }
  return { albedoTex, roughTex, bumpTex };
}

function createSkylineWindowTexture(trimHex: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#0a1428';
  ctx.fillRect(0, 0, 128, 256);

  for (let y = 12; y < 246; y += 16) {
    for (let x = 10; x < 118; x += 18) {
      const hash = (x * 19 + y * 31) % 11;
      if (hash > 3) {
        ctx.fillStyle =
          hash === 10
            ? trimHex || 'rgba(56, 189, 248, 0.85)'
            : hash > 7
              ? 'rgba(253, 224, 71, 0.72)'
              : 'rgba(148, 163, 184, 0.25)';
        ctx.fillRect(x, y, 10, 9);
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createBadgeTexture(
  text: string,
  bg: string,
  border: string,
  fg = '#ffffff',
  w = 128,
  h = 64,
  fontSize = 30
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.strokeStyle = border;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.roundRect(4, 4, w - 8, h - 8, 12);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = fg;
  ctx.font = `900 ${fontSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, w / 2, h / 2 + 1, w - 16);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export const Contra3DCanvas: React.FC<Contra3DCanvasProps> = ({
  simRef,
  inputRef,
  onStepFrame,
  accentHex,
  arenaTheme,
  sectorId,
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
    const skyTex = createContraSkyTexture(arenaTheme);
    scene.background = skyTex;
    scene.fog = new THREE.FogExp2(arenaTheme.fogHex, 0.014);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const w = Math.max(320, mount.clientWidth || 960);
    const h = Math.max(320, mount.clientHeight || 460);
    renderer.setSize(w, h, false);

    // Side-scrolling Contra 2.5D/3D camera
    const camera = new THREE.PerspectiveCamera(40, w / h, 0.1, 140);
    camera.position.set(8.5, 3.65, 11.4);
    camera.lookAt(8.5, 2.25, 0);

    // Warm/Cool Sector-Themed 3-Point Lighting + Dynamic Muzzle Flash
    scene.add(new THREE.HemisphereLight(new THREE.Color(arenaTheme.trimHex), 0x0f172a, 1.08));
    const keyLight = new THREE.DirectionalLight(new THREE.Color(arenaTheme.keyLightHex), 2.15);
    keyLight.position.set(14, 20, 14);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.bias = -0.0005;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(new THREE.Color(arenaTheme.rimLightHex), 0.92);
    rimLight.position.set(-10, 9, -12);
    scene.add(rimLight);

    const muzzleLight = new THREE.PointLight(0x38bdf8, 0, 7.5, 1.8);
    muzzleLight.position.set(2, 1.6, 0.5);
    scene.add(muzzleLight);

    // =====================================================
    // 1. SECTOR-DISTINCT PBR STEEL CATWALKS, LANDMARKS & CHEMICAL PITS
    // =====================================================
    const { albedoTex, roughTex, bumpTex } = createContraDeckPBRTextures(arenaTheme.trimHex);
    albedoTex.anisotropy = maxAniso;
    roughTex.anisotropy = maxAniso;
    bumpTex.anisotropy = maxAniso;

    const platMat = new THREE.MeshStandardMaterial({
      map: albedoTex,
      roughnessMap: roughTex,
      bumpMap: bumpTex,
      bumpScale: 0.035,
      roughness: 0.9,
      metalness: 0.58,
      envMapIntensity: 1.25,
    });
    const girderMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.35,
      metalness: 0.85,
    });

    const s0 = simRef.current;
    s0.platforms.forEach((plat) => {
      const pw = plat.width * SCALE;
      const px = (plat.x + plat.width * 0.5) * SCALE;
      const py = plat.y * SCALE;
      const thickness = plat.isGround ? 2.4 : 0.34;
      const depth = plat.isGround ? 3.4 : 1.75;

      const mesh = new THREE.Mesh(new THREE.BoxGeometry(pw, thickness, depth), platMat);
      mesh.position.set(px, py - thickness * 0.5, 0);
      mesh.receiveShadow = !isSoftwareGl;
      scene.add(mesh);

      if (!plat.isGround) {
        for (const sx of [-pw * 0.36, pw * 0.36]) {
          const strut = new THREE.Mesh(new THREE.BoxGeometry(0.18, py + 0.15, 0.18), girderMat);
          strut.position.set(px + sx, py * 0.5 - 0.08, -0.58);
          scene.add(strut);
        }
        const spanX = pw * 0.72;
        const spanY = Math.max(0.4, py - 0.34);
        const braceLen = Math.hypot(spanX, spanY);
        const brace = new THREE.Mesh(new THREE.BoxGeometry(braceLen, 0.085, 0.1), girderMat);
        brace.position.set(px, spanY * 0.5 + 0.04, -0.58);
        brace.rotation.z = Math.atan2(spanY, spanX);
        scene.add(brace);
      }
    });

    // Dynamic Sector-Specific Chemical Hazard Pits + Rising Bubbles
    const acidPoolMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(arenaTheme.hazardHex),
      emissive: new THREE.Color(arenaTheme.hazardEmissiveHex),
      emissiveIntensity: 1.05,
      roughness: 0.08,
      clearcoat: 1.0,
    });
    const hazardPits = s0.hazardPits.length
      ? s0.hazardPits
      : [
          { centerX: 995, width: 175 },
          { centerX: 2055, width: 175 },
        ];
    hazardPits.forEach((pit) => {
      const pool = new THREE.Mesh(new THREE.BoxGeometry(pit.width * SCALE, 0.55, 3.1), acidPoolMat);
      pool.position.set(pit.centerX * SCALE, -1.35, 0);
      scene.add(pool);
    });
    const acidBubbles: THREE.Mesh[] = [];
    const bubbleGeo = new THREE.SphereGeometry(0.11, 8, 8);
    const bubbleCount = Math.max(8, hazardPits.length * 4);
    for (let i = 0; i < bubbleCount; i++) {
      const b = new THREE.Mesh(bubbleGeo, acidPoolMat);
      const pcx = hazardPits[i % hazardPits.length].centerX * SCALE;
      b.position.set(pcx + ((i % 4) - 1.5) * 0.68, -1.0, ((i % 3) - 1) * 0.4);
      scene.add(b);
      acidBubbles.push(b);
    }

    // Illuminated Futuristic Lab Facility Towers (distinct geometry silhouettes per sector)
    const winTex = createSkylineWindowTexture(arenaTheme.trimHex);
    winTex.anisotropy = maxAniso;
    const bgTowerMat = new THREE.MeshStandardMaterial({
      map: winTex,
      emissiveMap: winTex,
      emissive: 0xffffff,
      emissiveIntensity: 0.48,
      roughness: 0.4,
      metalness: 0.65,
    });
    const towerGeo =
      arenaTheme.id === 'indicator_prism'
        ? new THREE.CylinderGeometry(0.45, 0.58, 1, 6)
        : arenaTheme.id === 'cryo_logarithm' || arenaTheme.id === 'neutralization_reactor'
          ? new THREE.CylinderGeometry(0.55, 0.55, 1, 8)
          : new THREE.BoxGeometry(1, 1, 1);
    const bgTowers = new THREE.InstancedMesh(towerGeo, bgTowerMat, 26);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < 26; i++) {
      const tx = i * 3.1 - 4;
      const th = 5.5 + ((i * 7 + sectorId * 3) % 7);
      dummy.position.set(tx, th * 0.5 - 1.5, -6.2 - (i % 3) * 1.6);
      dummy.scale.set(2.3, th, 2.0);
      dummy.updateMatrix();
      bgTowers.setMatrixAt(i, dummy.matrix);
    }
    bgTowers.computeBoundingSphere();
    scene.add(bgTowers);

    // Sector-Unique Background Chemical Landmarks & Glowing Conduits
    const pipeMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(arenaTheme.trimHex),
      emissive: new THREE.Color(arenaTheme.trimHex),
      emissiveIntensity: 0.62,
      roughness: 0.22,
      metalness: 0.72,
    });
    const backPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 78, 12), pipeMat);
    backPipe.rotation.z = Math.PI / 2;
    backPipe.position.set(35, 3.6, -4.65);
    scene.add(backPipe);

    const landmarkMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(arenaTheme.hazardHex),
      emissive: new THREE.Color(arenaTheme.hazardEmissiveHex),
      emissiveIntensity: 0.55,
      transparent: true,
      opacity: 0.62,
      roughness: 0.08,
      clearcoat: 1.0,
    });
    const landmarkProps: THREE.Mesh[] = [];
    const siloGeo = new THREE.CylinderGeometry(0.6, 0.6, 3.1, 16);
    const siloCapGeo = new THREE.CylinderGeometry(0.68, 0.68, 0.24, 16);
    const prismCrystalGeo = new THREE.OctahedronGeometry(0.85, 0);
    const cryoRingGeo = new THREE.TorusGeometry(0.72, 0.08, 8, 18);

    const pillarLegGeo = new THREE.CylinderGeometry(0.34, 0.48, 2.0, 10);
    for (let i = 0; i < 6; i++) {
      const sx = 6 + i * 11.5;
      const baseLeg = new THREE.Mesh(pillarLegGeo, girderMat);
      baseLeg.position.set(sx, -0.45, -4.55);
      scene.add(baseLeg);

      if (arenaTheme.id === 'indicator_prism') {
        const pedestal = new THREE.Mesh(siloCapGeo, girderMat);
        pedestal.position.set(sx, 0.65, -4.55);
        scene.add(pedestal);
        const crystal = new THREE.Mesh(prismCrystalGeo, landmarkMat);
        crystal.position.set(sx, 2.1, -4.55);
        scene.add(crystal);
        landmarkProps.push(crystal);
      } else if (arenaTheme.id === 'cryo_logarithm') {
        const core = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.52, 3.4, 12), landmarkMat);
        core.position.set(sx, 2.1, -4.55);
        scene.add(core);
        for (const ry of [1.2, 2.2, 3.1]) {
          const ring = new THREE.Mesh(cryoRingGeo, pipeMat);
          ring.rotation.x = Math.PI / 2;
          ring.position.set(sx, ry, -4.55);
          scene.add(ring);
        }
      } else if (arenaTheme.id === 'titration_refinery') {
        const buret = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.22, 3.6, 14), landmarkMat);
        buret.position.set(sx, 2.2, -4.55);
        scene.add(buret);
        const cap = new THREE.Mesh(siloCapGeo, pipeMat);
        cap.position.set(sx, 3.95, -4.55);
        scene.add(cap);
        const arch = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.08, 8, 18, Math.PI), girderMat);
        arch.position.set(sx + 5.75, 3.55, -4.55);
        scene.add(arch);
      } else if (arenaTheme.id === 'neutralization_reactor') {
        const pylon = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.44, 3.8, 10), girderMat);
        pylon.position.set(sx, 2.1, -4.55);
        scene.add(pylon);
        const orb = new THREE.Mesh(prismCrystalGeo, landmarkMat);
        orb.scale.setScalar(0.78);
        orb.position.set(sx, 4.1, -4.55);
        scene.add(orb);
        landmarkProps.push(orb);
        const halo = new THREE.Mesh(cryoRingGeo, pipeMat);
        halo.position.set(sx, 4.1, -4.55);
        scene.add(halo);
        landmarkProps.push(halo);
      } else {
        const silo = new THREE.Mesh(siloGeo, landmarkMat);
        silo.position.set(sx, 2.05, -4.55);
        scene.add(silo);
        for (const cy of [0.5, 3.6]) {
          const cap = new THREE.Mesh(siloCapGeo, girderMat);
          cap.position.set(sx, cy, -4.55);
          scene.add(cap);
        }
      }
    }

    // =====================================================
    // 2. 3D REALISTIC CONTRA SCIENTIST COMMANDO (PLAYER)
    // =====================================================
    const avatarKit = createScientistAvatarKit({
      variant: 'contra',
      isSoftwareGl,
      maxAnisotropy: maxAniso,
    });
    const heroAvatar = avatarKit.createInstance({
      scale: 1.15,
      castShadow: !isSoftwareGl,
    });
    scene.add(heroAvatar.root);

    // Buffer Shield Bubble
    const shieldSphere = new THREE.Mesh(
      new THREE.SphereGeometry(0.98, 18, 14),
      new THREE.MeshPhysicalMaterial({
        color: 0x34d399,
        emissive: 0x10b981,
        emissiveIntensity: 0.75,
        transparent: true,
        opacity: 0.3,
        roughness: 0.08,
        clearcoat: 1.0,
      })
    );
    shieldSphere.position.y = 0.85;
    shieldSphere.visible = false;
    heroAvatar.root.add(shieldSphere);

    // =====================================================
    // 3. MULTI-PART PBR 3D ENEMIES (BIO-MUTANT, SNIPER, TURRET, DRONE)
    // =====================================================
    const MAX_ENEMIES = 18;
    const hpBgGeo = new THREE.PlaneGeometry(0.95, 0.13);
    const hpBgMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
    const hpFillGeo = new THREE.PlaneGeometry(0.9, 0.09);
    const hpFillMat = new THREE.MeshBasicMaterial({ color: 0xf43f5e });

    const formulaLabels = ['H⁺', 'HCl', 'H₂SO₄', 'OH⁻', 'NaOH'];
    const formulaTex: Record<string, THREE.CanvasTexture> = {};
    formulaLabels.forEach((lbl) => {
      formulaTex[lbl] = createBadgeTexture(lbl, 'rgba(30,27,75,0.9)', '#f472b6', '#ffffff', 128, 56, 26);
    });

    const enemySteelMat = new THREE.MeshStandardMaterial({
      color: 0x475569,
      metalness: 0.85,
      roughness: 0.28,
    });
    const enemyEyeMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xef4444,
      emissiveIntensity: 1.3,
    });
    const rotorMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.8,
      metalness: 0.7,
      roughness: 0.2,
    });

    interface EnemySlot {
      group: THREE.Group;
      mat: THREE.MeshPhysicalMaterial;
      bioBody: THREE.Group;
      turretBody: THREE.Group;
      acidHorns: THREE.Group;
      baseHalo: THREE.Mesh;
      rotorRing: THREE.Mesh;
      gunBarrel: THREE.Mesh;
      hpFill: THREE.Mesh;
      sprite: THREE.Sprite;
      lastFormula: string;
    }
    const enemyPool: EnemySlot[] = [];

    for (let i = 0; i < MAX_ENEMIES; i++) {
      const eg = new THREE.Group();
      const mat = new THREE.MeshPhysicalMaterial({
        color: 0xf97316,
        emissive: 0x9a3412,
        emissiveIntensity: 0.45,
        roughness: 0.16,
        clearcoat: 1.0,
        clearcoatRoughness: 0.08,
      });

      // Bio-Mutant / Sniper / Drone articulated core
      const bioBody = new THREE.Group();
      const core = new THREE.Mesh(new THREE.SphereGeometry(0.42, 14, 12), mat);
      core.position.y = 0.52;
      core.castShadow = !isSoftwareGl;
      bioBody.add(core);

      // Spiky Acid Bio-Crest (shown on Acid polarity enemies)
      const acidHorns = new THREE.Group();
      for (const ang of [-0.45, 0, 0.45]) {
        const horn = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.28, 8), mat);
        horn.position.set(Math.sin(ang) * 0.24, 0.94, 0);
        horn.rotation.z = -ang;
        acidHorns.add(horn);
      }
      bioBody.add(acidHorns);

      // Crystalline Alkali Halo (shown on Base polarity enemies)
      const baseHalo = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.055, 8, 18), rotorMat);
      baseHalo.rotation.x = Math.PI / 2;
      baseHalo.position.y = 0.56;
      baseHalo.visible = false;
      bioBody.add(baseHalo);

      for (const lz of [-0.14, 0.14]) {
        const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.2, 4, 8), enemySteelMat);
        leg.position.set(0, 0.16, lz);
        bioBody.add(leg);
      }
      const visor = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.32), enemyEyeMat);
      visor.position.set(-0.34, 0.56, 0);
      bioBody.add(visor);

      const gunBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.075, 0.56, 8), enemySteelMat);
      gunBarrel.rotation.z = Math.PI / 2;
      gunBarrel.position.set(-0.46, 0.46, 0.2);
      bioBody.add(gunBarrel);

      const rotorRing = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.05, 8, 18), rotorMat);
      rotorRing.rotation.x = Math.PI / 2;
      rotorRing.position.y = 0.88;
      rotorRing.visible = false;
      bioBody.add(rotorRing);
      eg.add(bioBody);

      // Heavy Armored Bunker Turret
      const turretBody = new THREE.Group();
      const tBase = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.58, 0.46, 14), enemySteelMat);
      tBase.position.y = 0.23;
      turretBody.add(tBase);
      const tHead = new THREE.Mesh(new THREE.SphereGeometry(0.38, 12, 10), mat);
      tHead.position.y = 0.54;
      turretBody.add(tHead);
      for (const tz of [-0.12, 0.12]) {
        const tBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.62, 10), enemySteelMat);
        tBarrel.rotation.z = Math.PI / 2;
        tBarrel.position.set(-0.48, 0.54, tz);
        turretBody.add(tBarrel);
      }
      turretBody.visible = false;
      eg.add(turretBody);

      const hpBg = new THREE.Mesh(hpBgGeo, hpBgMat);
      hpBg.position.set(0, 1.32, 0.1);
      eg.add(hpBg);
      const hpFill = new THREE.Mesh(hpFillGeo, hpFillMat);
      hpFill.position.set(0, 1.32, 0.12);
      eg.add(hpFill);

      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: formulaTex['H⁺'] }));
      sprite.scale.set(0.95, 0.42, 1);
      sprite.position.set(0, 1.68, 0);
      eg.add(sprite);

      eg.visible = false;
      scene.add(eg);
      enemyPool.push({
        group: eg,
        mat,
        bioBody,
        turretBody,
        acidHorns,
        baseHalo,
        rotorRing,
        gunBarrel,
        hpFill,
        sprite,
        lastFormula: 'H⁺',
      });
    }

    // =====================================================
    // 4. MONUMENTAL 3D WALL FORTRESS BOSS (AT STAGE END)
    // =====================================================
    const bossGroup = new THREE.Group();
    scene.add(bossGroup);

    const wallMat = new THREE.MeshPhysicalMaterial({
      color: 0x3b0764,
      roughness: 0.34,
      metalness: 0.72,
      clearcoat: 0.45,
    });
    const bossWall = new THREE.Mesh(new THREE.BoxGeometry(2.9, 5.6, 3.0), wallMat);
    bossWall.position.y = 2.8;
    bossGroup.add(bossWall);

    for (const pz of [-1.4, 1.4]) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.7, 5.8, 0.5), girderMat);
      pillar.position.set(-1.35, 2.9, pz);
      bossGroup.add(pillar);
    }

    const bossCoreMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(accentHex),
      emissive: new THREE.Color(accentHex),
      emissiveIntensity: 1.05,
      roughness: 0.08,
      clearcoat: 1.0,
    });
    const bossCore = new THREE.Mesh(new THREE.SphereGeometry(0.95, 20, 16), bossCoreMat);
    bossCore.position.set(-1.2, 2.35, 0);
    bossGroup.add(bossCore);

    const bossRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.22, 0.08, 10, 28),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.92, roughness: 0.16 })
    );
    bossRing.rotation.y = Math.PI / 2;
    bossRing.position.set(-1.2, 2.35, 0);
    bossGroup.add(bossRing);

    const cannonMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.88, roughness: 0.24 });
    for (const cy of [1.35, 3.35]) {
      const gun = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 1.45, 12), cannonMat);
      gun.rotation.z = Math.PI / 2;
      gun.position.set(-1.65, cy, 0.48);
      bossGroup.add(gun);
    }

    // =====================================================
    // 5. CAPSULE PODS, PICKUPS (S / L / F / H / B), 5 SHOT STYLES & PARTICLES
    // =====================================================
    const pickupTex: Record<string, THREE.CanvasTexture> = {
      S: createBadgeTexture('S', '#dc2626', '#fde047', '#ffffff', 96, 96, 52),
      L: createBadgeTexture('L', '#0284c7', '#bae6fd', '#ffffff', 96, 96, 52),
      F: createBadgeTexture('F', '#ea580c', '#fed7aa', '#ffffff', 96, 96, 52),
      H: createBadgeTexture('H', '#059669', '#6ee7b7', '#ffffff', 96, 96, 52),
      B: createBadgeTexture('B', '#0f766e', '#99f6e4', '#ffffff', 96, 96, 52),
    };

    const podPool: THREE.Group[] = [];
    for (let i = 0; i < 8; i++) {
      const pg = new THREE.Group();
      const shell = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.32, 0.48, 6, 10),
        new THREE.MeshPhysicalMaterial({
          color: 0xef4444,
          emissive: 0xb91c1c,
          emissiveIntensity: 0.6,
          roughness: 0.2,
          clearcoat: 1.0,
        })
      );
      shell.rotation.z = Math.PI / 2;
      pg.add(shell);
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.36, 0.06, 8, 16),
        new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.9, roughness: 0.18 })
      );
      ring.rotation.y = Math.PI / 2;
      pg.add(ring);
      pg.visible = false;
      scene.add(pg);
      podPool.push(pg);
    }

    const pickupPool: THREE.Sprite[] = [];
    for (let i = 0; i < 8; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: pickupTex.S }));
      sp.scale.set(0.95, 0.95, 1);
      sp.visible = false;
      scene.add(sp);
      pickupPool.push(sp);
    }

    const MAX_BULLETS = 72;
    const bulletGeo = new THREE.CapsuleGeometry(0.11, 0.24, 4, 8);
    const bulletPool: { mesh: THREE.Mesh; mat: THREE.MeshStandardMaterial }[] = [];
    for (let i = 0; i < MAX_BULLETS; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        emissive: 0xfacc15,
        emissiveIntensity: 1.5,
        roughness: 0.1,
      });
      const mesh = new THREE.Mesh(bulletGeo, mat);
      mesh.visible = false;
      scene.add(mesh);
      bulletPool.push({ mesh, mat });
    }

    const MAX_PARTICLES = 64;
    const partGeo = new THREE.SphereGeometry(0.12, 6, 6);
    const partPool: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial }[] = [];
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 1 });
      const mesh = new THREE.Mesh(partGeo, mat);
      mesh.visible = false;
      scene.add(mesh);
      partPool.push({ mesh, mat });
    }

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const handleResize = () => {
      if (!mount) return;
      const nw = Math.max(320, mount.clientWidth);
      const nh = Math.max(220, mount.clientHeight);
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

      let rem = rawDt;
      while (rem > 0.0001) {
        const subDt = Math.min(0.05, rem);
        onStepRef.current(subDt);
        rem -= subDt;
      }

      const s = simRef.current;
      const p = s.player;

      // Side-scrolling camera tracking
      const camWorldX = (s.cameraX + 390) * SCALE;
      camera.position.set(camWorldX, 3.65, 11.4);
      camera.lookAt(camWorldX, 2.25, 0);

      // Dynamic Muzzle Flash Light
      muzzleLight.position.set(p.x * SCALE + p.facing * 0.8, p.y * SCALE + 1.05, 0.5);
      muzzleLight.intensity = p.recoil > 0.45 ? 2.6 : 0;

      // Animate bubbling chemical hazard pits & rotating sector landmarks
      for (let i = 0; i < acidBubbles.length; i++) {
        const b = acidBubbles[i];
        const phase = (elapsed * 1.4 + i * 0.43) % 1;
        b.position.y = -1.08 + phase * 0.55;
        b.scale.setScalar(0.7 + Math.sin(phase * Math.PI) * 0.65);
      }
      for (let i = 0; i < landmarkProps.length; i++) {
        landmarkProps[i].rotation.y = elapsed * (i % 2 === 0 ? 1.1 : -1.3);
      }

      // Sync 3D Realistic Articulated Contra Commando
      heroAvatar.root.position.set(p.x * SCALE, p.y * SCALE, 0);
      heroAvatar.bodyPivot.rotation.y = p.facing === 1 ? -Math.PI / 2 : Math.PI / 2;

      const localAimX = p.aimDx * p.facing;
      const aimAngle = Math.atan2(p.aimDy, Math.max(0.001, localAimX));
      updateScientistAvatarPose(heroAvatar, {
        walkPhase: p.walkCycle,
        speedFactor: p.grounded ? Math.min(1, Math.abs(p.vx) / 220) : 0.35,
        aimPitch: aimAngle,
        recoil: p.recoil,
        crouch: p.crouching,
        elapsed,
      });

      heroAvatar.bodyPivot.visible = p.invulnTimer <= 0 || Math.floor(elapsed * 16) % 4 !== 0;
      shieldSphere.visible = p.shieldTimer > 0;
      shieldSphere.rotation.y = elapsed * 2;

      // Sync Multi-Part PBR Chemical Enemies (Acid vs Base Polarity)
      for (let i = 0; i < MAX_ENEMIES; i++) {
        const slot = enemyPool[i];
        if (i < s.enemies.length) {
          const e = s.enemies[i];
          const isBase = e.polarity === 'base' || e.formula.includes('OH');
          slot.group.visible = true;
          slot.group.position.set(e.x * SCALE, e.y * SCALE, 0);
          const isTurret = e.kind === 'turret';
          slot.turretBody.visible = isTurret;
          slot.bioBody.visible = !isTurret;
          slot.acidHorns.visible = !isBase;
          slot.baseHalo.visible = isBase;
          if (isBase) {
            slot.baseHalo.rotation.z = -elapsed * 3.2;
          }
          slot.rotorRing.visible = e.kind === 'drone';
          if (e.kind === 'drone') {
            slot.rotorRing.rotation.z = elapsed * 14;
          }
          slot.gunBarrel.visible = e.kind === 'sniper';

          if (e.hitFlash > 0.15) {
            slot.mat.color.setHex(0xffffff);
            slot.mat.emissive.setHex(0xfef08a);
          } else if (isBase) {
            if (e.kind === 'drone') {
              slot.mat.color.setHex(0xa855f7);
              slot.mat.emissive.setHex(0x581c87);
            } else {
              slot.mat.color.setHex(0x0ea5e9);
              slot.mat.emissive.setHex(0x0369a1);
            }
          } else if (e.kind === 'turret') {
            slot.mat.color.setHex(0xf43f5e);
            slot.mat.emissive.setHex(0x9f1239);
          } else {
            slot.mat.color.setHex(0xf97316);
            slot.mat.emissive.setHex(0x9a3412);
          }

          if (slot.lastFormula !== e.formula && formulaTex[e.formula]) {
            slot.sprite.material.map = formulaTex[e.formula];
            slot.sprite.material.needsUpdate = true;
            slot.lastFormula = e.formula;
          }
          const hpFrac = Math.max(0.05, e.hp / Math.max(1, e.maxHp));
          slot.hpFill.scale.x = hpFrac;
          slot.hpFill.position.x = -(1 - hpFrac) * 0.45;
        } else {
          slot.group.visible = false;
        }
      }

      // Sync Boss Wall
      bossGroup.visible = s.boss.hp > 0;
      bossGroup.position.set(s.boss.x * SCALE, s.boss.y * SCALE, 0);
      bossCoreMat.emissiveIntensity = s.boss.hitFlash > 0.15 ? 2.0 : 0.95 + Math.sin(elapsed * 5) * 0.3;
      bossRing.rotation.x = elapsed * 2.2;

      // Sync Capsule Pods & Pickups
      for (let i = 0; i < podPool.length; i++) {
        if (i < s.pods.length) {
          podPool[i].visible = true;
          podPool[i].position.set(s.pods[i].x * SCALE, s.pods[i].y * SCALE, 0);
          podPool[i].rotation.x = elapsed * 2;
        } else {
          podPool[i].visible = false;
        }
      }
      for (let i = 0; i < pickupPool.length; i++) {
        if (i < s.pickups.length) {
          const pk = s.pickups[i];
          pickupPool[i].visible = true;
          pickupPool[i].position.set(pk.x * SCALE, pk.y * SCALE + 0.45, 0.2);
          (pickupPool[i].material as THREE.SpriteMaterial).map = pickupTex[pk.kind] ?? pickupTex.S;
        } else {
          pickupPool[i].visible = false;
        }
      }

      // Sync Distinct 3D Shot Visuals for All 5 Weapons & Chemical Enemy Projectiles
      for (let i = 0; i < MAX_BULLETS; i++) {
        const slot = bulletPool[i];
        if (i < s.bullets.length) {
          const b = s.bullets[i];
          slot.mesh.visible = true;
          slot.mesh.position.set(b.x * SCALE, b.y * SCALE, 0.12);
          slot.mat.color.set(b.color);
          slot.mat.emissive.set(b.color);
          slot.mesh.rotation.z = Math.atan2(b.vy, b.vx) - Math.PI / 2;

          if (!b.fromPlayer) {
            if (b.chemicalKind === 'acid') {
              // Tumbling arcing acid mortar/flask
              slot.mesh.scale.set(1.25, 1.15, 1.25);
              slot.mesh.rotation.z = elapsed * 8 + i;
            } else if (b.chemicalKind === 'base') {
              // Sleek caustic base spread orb/bomb
              slot.mesh.scale.set(1.1, 1.35, 1.1);
            } else {
              slot.mesh.scale.set(0.95, 0.75, 0.95);
            }
          } else if (b.weaponKind === 'laser') {
            slot.mesh.scale.set(0.85, 2.7, 0.85);
          } else if (b.weaponKind === 'flame') {
            const pulse = 1.15 + Math.sin(elapsed * 24 + i) * 0.25;
            slot.mesh.scale.set(pulse * 1.25, pulse * 1.1, pulse * 1.25);
          } else if (b.weaponKind === 'homing') {
            slot.mesh.scale.set(1.05, 1.85, 1.05);
          } else if (b.weaponKind === 'spread') {
            slot.mesh.scale.set(1.15, 1.0, 1.15);
          } else {
            slot.mesh.scale.set(0.95, 1.35, 0.95);
          }
        } else {
          slot.mesh.visible = false;
        }
      }

      for (let i = 0; i < MAX_PARTICLES; i++) {
        const slot = partPool[i];
        if (i < s.particles.length) {
          const pt = s.particles[i];
          slot.mesh.visible = true;
          slot.mesh.position.set(pt.x * SCALE, pt.y * SCALE, 0.2);
          slot.mesh.scale.setScalar(pt.size);
          slot.mat.color.set(pt.color);
          slot.mat.opacity = Math.max(0, pt.life / pt.maxLife);
        } else {
          slot.mesh.visible = false;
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

      avatarKit.dispose();
      skyTex.dispose();
      albedoTex.dispose();
      roughTex.dispose();
      bumpTex.dispose();
      winTex.dispose();
      Object.values(formulaTex).forEach((t) => t.dispose());
      Object.values(pickupTex).forEach((t) => t.dispose());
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
  }, [accentHex, arenaTheme, sectorId, simRef]);

  return (
    <div
      ref={mountRef}
      data-testid="contra-3d-canvas"
      aria-label="Arena 3D Petualangan Run and Gun ala Contra Nintendo"
      className="relative w-full h-full min-h-[220px] cursor-crosshair select-none touch-none overflow-hidden rounded-xl border border-amber-400/35 bg-[#0c1c3b]"
      onPointerDown={() => {
        inputRef.current.shoot = true;
      }}
      onPointerUp={() => {
        inputRef.current.shoot = false;
      }}
      onPointerLeave={() => {
        inputRef.current.shoot = false;
      }}
    />
  );
};
