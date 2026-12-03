import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { SectorArenaTheme } from '../chemistry/lastWarData';
import { LastWarRunState, StepInput } from '../chemistry/lastWarEngine';
import {
  createScientistAvatarKit,
  ScientistAvatarInstance,
  updateScientistAvatarPose,
} from '../chemistry/scientistAvatar3D';

interface LastWar3DCanvasProps {
  simRef: React.MutableRefObject<LastWarRunState>;
  inputRef: React.MutableRefObject<StepInput>;
  onStepFrame: (dt: number) => void;
  accentHex: string;
  roadHex: string;
  arenaTheme: SectorArenaTheme;
  sectorId: number;
}

const WORLD_ROAD_SPAN = 14; // simX 0..arenaWidth maps to -7..+7
const WORLD_Z_TOP = -25;
const WORLD_Z_SPAN = 31; // simY 0..arenaHeight maps to -25..+6

const _raycaster = new THREE.Raycaster();
const _ndc = new THREE.Vector2();
const _roadPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.5);
const _intersectPt = new THREE.Vector3();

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

function simToWorldX(simX: number, arenaWidth: number): number {
  return (simX / Math.max(1, arenaWidth) - 0.5) * WORLD_ROAD_SPAN;
}

function simToWorldZ(simY: number, arenaHeight: number): number {
  return WORLD_Z_TOP + (simY / Math.max(1, arenaHeight)) * WORLD_Z_SPAN;
}

/**
 * Generates paired Albedo, Roughness, and Bump maps for a realistic
 * wet-asphalt + brushed steel industrial bridge highway.
 */
function createHighwayPBRTextures(accentHex: string, roadHex: string, trimHex: string) {
  const size = 512;
  const albedoC = document.createElement('canvas');
  const roughC = document.createElement('canvas');
  const bumpC = document.createElement('canvas');
  albedoC.width = roughC.width = bumpC.width = size;
  albedoC.height = roughC.height = bumpC.height = size;

  const aCtx = albedoC.getContext('2d')!;
  const rCtx = roughC.getContext('2d')!;
  const bCtx = bumpC.getContext('2d')!;

  // Base dark mineral asphalt + subtle steel deck center
  aCtx.fillStyle = roadHex || '#0f1c30';
  aCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#888888'; // medium matte asphalt
  rCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  // Micro asphalt grain & wet puddle sheen patches
  for (let i = 0; i < 1800; i++) {
    const x = ((i * 73) % 509) + 1;
    const y = ((i * 137) % 509) + 1;
    const bright = (i % 3) * 14;
    aCtx.fillStyle = i % 2 === 0 ? `rgba(255,255,255,0.04)` : `rgba(0,0,0,0.08)`;
    aCtx.fillRect(x, y, 2, 2);
    bCtx.fillStyle = `rgb(${115 + bright},${115 + bright},${115 + bright})`;
    bCtx.fillRect(x, y, 2, 2);
  }

  // Smooth glossy wet steel track lanes (lower roughness = crisp specular reflection)
  for (const lx of [72, 276]) {
    const grad = aCtx.createLinearGradient(lx, 0, lx + 164, 0);
    grad.addColorStop(0, 'rgba(30, 58, 95, 0.25)');
    grad.addColorStop(0.5, 'rgba(255, 255, 255, 0.12)');
    grad.addColorStop(1, 'rgba(30, 58, 95, 0.25)');
    aCtx.fillStyle = grad;
    aCtx.fillRect(lx, 0, 164, size);

    rCtx.fillStyle = '#2d2d2d'; // wet reflective steel strips!
    rCtx.fillRect(lx + 14, 0, 136, size);
  }

  // Expansion joint seams every 128px
  for (let y = 0; y < size; y += 128) {
    aCtx.fillStyle = 'rgba(2, 6, 23, 0.72)';
    aCtx.fillRect(0, y, size, 4);
    bCtx.fillStyle = '#222222';
    bCtx.fillRect(0, y, size, 4);
    bCtx.fillStyle = '#d8d8d8';
    bCtx.fillRect(0, y + 4, size, 2);
  }

  // Industrial Curb Strips along outer bridge edges
  for (const edgeX of [0, size - 22]) {
    aCtx.fillStyle = '#0f172a';
    aCtx.fillRect(edgeX, 0, 22, size);
    for (let y = -24; y < size + 24; y += 32) {
      aCtx.fillStyle = '#eab308';
      aCtx.beginPath();
      aCtx.moveTo(edgeX, y);
      aCtx.lineTo(edgeX + 22, y + 12);
      aCtx.lineTo(edgeX + 22, y + 26);
      aCtx.lineTo(edgeX, y + 14);
      aCtx.closePath();
      aCtx.fill();
    }
    rCtx.fillStyle = '#555555';
    rCtx.fillRect(edgeX, 0, 22, size);
  }

  // Glowing Side Guide Rails & Subtle Chevrons matching sector trim
  aCtx.fillStyle = trimHex || '#22d3ee';
  aCtx.fillRect(24, 0, 6, size);
  aCtx.fillRect(size - 30, 0, 6, size);
  rCtx.fillStyle = '#181818';
  rCtx.fillRect(24, 0, 6, size);
  rCtx.fillRect(size - 30, 0, 6, size);

  aCtx.strokeStyle = trimHex || 'rgba(103, 232, 249, 0.35)';
  aCtx.globalAlpha = 0.32;
  aCtx.lineWidth = 4;
  for (const laneX of [154, 358]) {
    for (let y = 64; y < size; y += 128) {
      aCtx.beginPath();
      aCtx.moveTo(laneX - 36, y + 16);
      aCtx.lineTo(laneX, y - 10);
      aCtx.lineTo(laneX + 36, y + 16);
      aCtx.stroke();
    }
  }
  aCtx.globalAlpha = 1;

  // Center brushed-steel median divider
  aCtx.fillStyle = accentHex || '#38bdf8';
  for (let y = 16; y < size; y += 64) {
    aCtx.fillRect(252, y, 8, 34);
  }

  const albedoTex = new THREE.CanvasTexture(albedoC);
  albedoTex.colorSpace = THREE.SRGBColorSpace;
  const roughTex = new THREE.CanvasTexture(roughC);
  const bumpTex = new THREE.CanvasTexture(bumpC);

  [albedoTex, roughTex, bumpTex].forEach((t) => {
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(1, 3.6);
  });

  return { albedoTex, roughTex, bumpTex };
}

function createSkylineWindowTexture(trimHex: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#091326';
  ctx.fillRect(0, 0, 256, 512);

  for (let row = 16; row < 496; row += 24) {
    for (let col = 14; col < 240; col += 26) {
      const lit = ((row * 13 + col * 7) % 11) < 5;
      if (lit) {
        ctx.fillStyle = (row + col) % 3 === 0 ? trimHex : '#fde68a';
        ctx.fillRect(col, row, 14, 10);
      } else {
        ctx.fillStyle = '#13223e';
        ctx.fillRect(col, row, 14, 10);
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSkyBackdropTexture(theme: SectorArenaTheme): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, theme.skyTopHex);
  grad.addColorStop(0.55, theme.skyMidHex);
  grad.addColorStop(1, theme.skyHorizonHex);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createLabelTexture(
  text: string,
  bgHex: string,
  borderHex: string,
  width = 256,
  height = 80,
  fontSize = 34
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d')!;

  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = bgHex;
  ctx.strokeStyle = borderHex;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.roundRect(4, 4, width - 8, height - 8, 16);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = `800 ${fontSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (ctx.measureText(text).width > width - 28) {
    ctx.font = `800 ${Math.max(20, fontSize - 8)}px "Plus Jakarta Sans", system-ui, sans-serif`;
  }
  ctx.fillText(text, width / 2, height / 2 + 1, width - 24);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export const LastWar3DCanvas: React.FC<LastWar3DCanvasProps> = ({
  simRef,
  inputRef,
  onStepFrame,
  accentHex,
  roadHex,
  arenaTheme,
  sectorId,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const onStepRef = useRef(onStepFrame);
  onStepRef.current = onStepFrame;

  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);

  const mapClientPointerToSimX = (clientX: number, clientY: number) => {
    const mount = mountRef.current;
    const cam = cameraRef.current;
    if (!mount || !cam) return;
    const rect = mount.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    _ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    _ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    _raycaster.setFromCamera(_ndc, cam);

    const hit = _raycaster.ray.intersectPlane(_roadPlane, _intersectPt);
    const w = simRef.current.arenaWidth;
    if (hit) {
      const clampedWorldX = THREE.MathUtils.clamp(hit.x, -WORLD_ROAD_SPAN * 0.4, WORLD_ROAD_SPAN * 0.4);
      inputRef.current.pointerTargetX = (clampedWorldX / WORLD_ROAD_SPAN + 0.5) * w;
    } else {
      const normX = Math.min(Math.max((clientX - rect.left) / rect.width, 0.14), 0.86);
      inputRef.current.pointerTargetX = normX * w;
    }
  };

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
    renderer.toneMappingExposure = 1.18;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const skyTex = createSkyBackdropTexture(arenaTheme);
    scene.background = skyTex;
    scene.fog = new THREE.FogExp2(arenaTheme.fogHex, 0.018);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.035).texture;
    pmrem.dispose();

    const width = Math.max(320, mount.clientWidth || 760);
    const height = Math.max(320, mount.clientHeight || 460);
    renderer.setSize(width, height, false);

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 130);
    camera.position.set(0, 6.4, 10.6);
    camera.lookAt(0, 1.15, -5.0);
    cameraRef.current = camera;

    // Cinematic 3-Point Studio + Dynamic Muzzle Lighting
    const hemiLight = new THREE.HemisphereLight(new THREE.Color(arenaTheme.trimHex), 0x0f172a, 1.05);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(new THREE.Color(arenaTheme.keyLightHex), 2.25);
    keyLight.position.set(9, 17, 11);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(2048, 2048);
      keyLight.shadow.camera.left = -15;
      keyLight.shadow.camera.right = 15;
      keyLight.shadow.camera.top = 20;
      keyLight.shadow.camera.bottom = -20;
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 48;
      keyLight.shadow.bias = -0.0004;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(new THREE.Color(arenaTheme.rimLightHex), 0.98);
    rimLight.position.set(-11, 9, -18);
    scene.add(rimLight);

    const muzzleFlashLight = new THREE.PointLight(0x38bdf8, 0, 9.5, 1.8);
    muzzleFlashLight.position.set(0, 1.3, 1.5);
    scene.add(muzzleFlashLight);

    // =====================================================
    // 1. SECTOR-DISTINCT PBR HIGHWAY & ROADSIDE ARCHITECTURE
    // =====================================================
    const { albedoTex, roughTex, bumpTex } = createHighwayPBRTextures(
      accentHex,
      roadHex,
      arenaTheme.trimHex
    );
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    albedoTex.anisotropy = maxAniso;
    roughTex.anisotropy = maxAniso;
    bumpTex.anisotropy = maxAniso;

    const roadMat = new THREE.MeshStandardMaterial({
      map: albedoTex,
      roughnessMap: roughTex,
      bumpMap: bumpTex,
      bumpScale: 0.045,
      roughness: 0.95,
      metalness: 0.38,
      envMapIntensity: 1.35,
    });
    const roadMesh = new THREE.Mesh(new THREE.PlaneGeometry(11.6, 46), roadMat);
    roadMesh.rotation.x = -Math.PI / 2;
    roadMesh.position.set(0, 0, -10);
    roadMesh.receiveShadow = !isSoftwareGl;
    scene.add(roadMesh);

    const steelGirderMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.35,
      metalness: 0.85,
    });
    const deckMesh = new THREE.Mesh(new THREE.BoxGeometry(12.8, 0.65, 46), steelGirderMat);
    deckMesh.position.set(0, -0.34, -10);
    scene.add(deckMesh);

    const railMat = new THREE.MeshPhysicalMaterial({
      color: 0x334155,
      roughness: 0.22,
      metalness: 0.88,
      clearcoat: 0.6,
      clearcoatRoughness: 0.15,
    });
    const railNeonMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(arenaTheme.trimHex),
      emissive: new THREE.Color(arenaTheme.trimHex),
      emissiveIntensity: 1.25,
      roughness: 0.15,
    });
    for (const sx of [-5.95, 5.95]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.62, 46), railMat);
      rail.position.set(sx, 0.31, -10);
      scene.add(rail);
      const neonStrip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, 46), railNeonMat);
      neonStrip.position.set(sx > 0 ? sx - 0.17 : sx + 0.17, 0.45, -10);
      scene.add(neonStrip);
    }

    // Distinct Roadside Landmarks & Scrolled Props per Sector Theme
    const bollards: THREE.Group[] = [];
    const bollardPostGeo = new THREE.CylinderGeometry(0.08, 0.11, 0.9, 10);
    const beaconGeo = new THREE.SphereGeometry(0.14, 10, 10);
    const crystalGeo = new THREE.OctahedronGeometry(0.45, 0);
    const tankGeo = new THREE.CylinderGeometry(0.44, 0.44, 2.2, 14);
    const ringTrimGeo = new THREE.TorusGeometry(0.5, 0.05, 8, 16);

    const propAccentMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(arenaTheme.hazardHex),
      emissive: new THREE.Color(arenaTheme.hazardEmissiveHex),
      emissiveIntensity: 0.85,
      roughness: 0.14,
      clearcoat: 1.0,
      transparent: arenaTheme.id === 'titration_refinery' || arenaTheme.id === 'indicator_prism',
      opacity: 0.88,
    });

    for (let i = 0; i < 8; i++) {
      const g = new THREE.Group();
      for (const sx of [-6.02, 6.02]) {
        const p = new THREE.Mesh(bollardPostGeo, steelGirderMat);
        p.position.set(sx, 0.65, 0);
        p.castShadow = !isSoftwareGl;
        g.add(p);
        const b = new THREE.Mesh(beaconGeo, railNeonMat);
        b.position.set(sx, 1.15, 0);
        g.add(b);

        // Sector-specific secondary roadside 3D structures anchored via steel outrigger to bridge deck
        const outerX = sx > 0 ? 7.8 : -7.8;
        const arm = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.24, 0.32), steelGirderMat);
        arm.position.set(sx > 0 ? 6.95 : -6.95, -0.22, 0);
        g.add(arm);
        const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.45, 0.95), steelGirderMat);
        plinth.position.set(outerX, -0.1, 0);
        g.add(plinth);

        if (arenaTheme.id === 'indicator_prism') {
          const base = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.54, 0.7, 6), steelGirderMat);
          base.position.set(outerX, 0.45, 0);
          g.add(base);
          const crystal = new THREE.Mesh(crystalGeo, propAccentMat);
          crystal.scale.set(1, 1.8, 1);
          crystal.position.set(outerX, 1.7, 0);
          g.add(crystal);
        } else if (arenaTheme.id === 'cryo_logarithm') {
          const cryoTank = new THREE.Mesh(tankGeo, propAccentMat);
          cryoTank.position.set(outerX, 1.2, 0);
          g.add(cryoTank);
          for (const ry of [0.25, 1.2, 2.15]) {
            const ring = new THREE.Mesh(ringTrimGeo, steelGirderMat);
            ring.rotation.x = Math.PI / 2;
            ring.position.set(outerX, ry, 0);
            g.add(ring);
          }
        } else if (arenaTheme.id === 'titration_refinery') {
          const lowerCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.46, 0.35, 10), railMat);
          lowerCollar.position.set(outerX, 0.28, 0);
          g.add(lowerCollar);
          const burette = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 2.9, 12), propAccentMat);
          burette.position.set(outerX, 1.85, 0);
          g.add(burette);
          const cap = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.25, 0.75), railMat);
          cap.position.set(outerX, 3.35, 0);
          g.add(cap);
        } else if (arenaTheme.id === 'neutralization_reactor') {
          const pylon = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.45, 2.7, 8), steelGirderMat);
          pylon.position.set(outerX, 1.45, 0);
          g.add(pylon);
          const halo = new THREE.Mesh(ringTrimGeo, propAccentMat);
          halo.rotation.x = Math.PI / 2;
          halo.position.set(outerX, 2.35, 0);
          g.add(halo);
          const coreOrb = new THREE.Mesh(crystalGeo, railNeonMat);
          coreOrb.position.set(outerX, 3.05, 0);
          g.add(coreOrb);
        }
      }
      g.position.z = -34 + i * 5.6;
      scene.add(g);
      bollards.push(g);
    }

    // Illuminated Sector Skyline (varying height/geometry rhythm per sector)
    const winTex = createSkylineWindowTexture(arenaTheme.trimHex);
    winTex.anisotropy = maxAniso;
    const towerMat = new THREE.MeshStandardMaterial({
      map: winTex,
      emissiveMap: winTex,
      emissive: 0xffffff,
      emissiveIntensity: 0.48,
      roughness: 0.4,
      metalness: 0.65,
    });
    const skylineGeo =
      arenaTheme.id === 'cryo_logarithm' || arenaTheme.id === 'neutralization_reactor'
        ? new THREE.CylinderGeometry(0.55, 0.72, 1, 8)
        : new THREE.BoxGeometry(1, 1, 1);
    const skyline = new THREE.InstancedMesh(skylineGeo, towerMat, 28);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < 28; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const distX = 12.2 + ((i + sectorId) % 4) * 3.8;
      const h = 7.5 + (((i + sectorId * 3) * 7) % 15);
      dummy.position.set(side * distX, h * 0.5 - 6.5, -34 + Math.floor(i / 2) * 3.1);
      dummy.scale.set(2.4 + (i % 3) * 0.85, h, 2.4);
      dummy.updateMatrix();
      skyline.setMatrixAt(i, dummy.matrix);
    }
    skyline.computeBoundingSphere();
    scene.add(skyline);

    // Shared Contact Shadow Geometry & Material
    const shadowGeo = new THREE.CircleGeometry(0.5, 18);
    const shadowMat = new THREE.MeshBasicMaterial({
      color: 0x020617,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
    });

    // =====================================================
    // 2. ULTRA-REALISTIC ARTICULATED 3D SCIENTIST SQUAD
    // =====================================================
    const MAX_TROOPS = 15;
    const avatarKit = createScientistAvatarKit({
      variant: 'squad',
      isSoftwareGl,
      maxAnisotropy: maxAniso,
    });
    const troopPool: ScientistAvatarInstance[] = [];

    for (let i = 0; i < MAX_TROOPS; i++) {
      const inst = avatarKit.createInstance({
        scale: 1.06,
        castShadow: !isSoftwareGl,
      });
      inst.root.visible = false;
      scene.add(inst.root);
      troopPool.push(inst);
    }

    // Translucent Clearcoat Buffer Shield Dome Ring
    const shieldRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.5, 0.065, 12, 36),
      new THREE.MeshPhysicalMaterial({
        color: 0x34d399,
        emissive: 0x10b981,
        emissiveIntensity: 0.95,
        transparent: true,
        opacity: 0.75,
        roughness: 0.1,
        clearcoat: 1.0,
      })
    );
    shieldRing.rotation.x = Math.PI / 2;
    shieldRing.position.y = 0.22;
    scene.add(shieldRing);

    // =====================================================
    // 3. ULTRA-REALISTIC WET-CLEARCOAT 3D MONSTER HORDES
    // =====================================================
    const MAX_MONSTERS = 28;
    const monsterCoreGeo = new THREE.SphereGeometry(0.54, 18, 16);
    const monsterSpikeGeo = new THREE.ConeGeometry(0.13, 0.34, 8);
    const eyeWhiteGeo = new THREE.SphereGeometry(0.11, 10, 10);
    const eyeWhiteMat = new THREE.MeshPhysicalMaterial({
      color: 0xfef9c3,
      roughness: 0.08,
      clearcoat: 1.0,
    });
    const pupilGeo = new THREE.SphereGeometry(0.055, 8, 8);
    const pupilMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });

    const formulaTextures: Record<string, THREE.CanvasTexture> = {
      'H⁺': createLabelTexture('H⁺', 'rgba(136,19,55,0.9)', '#FDA4AF', 128, 56, 30),
      HCl: createLabelTexture('HCl', 'rgba(124,45,18,0.9)', '#FDBA74', 128, 56, 30),
      'OH⁻': createLabelTexture('OH⁻', 'rgba(12,74,110,0.9)', '#7DD3FC', 128, 56, 30),
      NaOH: createLabelTexture('NaOH', 'rgba(76,29,149,0.9)', '#DDD6FE', 128, 56, 26),
    };

    interface MonsterSlot {
      group: THREE.Group;
      bodyGroup: THREE.Group;
      acidSpikes: THREE.Group;
      baseHalo: THREE.Mesh;
      coreMat: THREE.MeshPhysicalMaterial;
      sprite: THREE.Sprite;
      hpFill: THREE.Mesh;
      lastFormula: string;
    }
    const monsterSlots: MonsterSlot[] = [];
    const hpBgGeo = new THREE.PlaneGeometry(0.92, 0.12);
    const hpBgMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
    const hpFillGeo = new THREE.PlaneGeometry(0.86, 0.08);
    const hpFillMat = new THREE.MeshBasicMaterial({ color: 0x34d399 });
    const baseHaloGeo = new THREE.TorusGeometry(0.68, 0.055, 8, 18);
    const baseHaloMat = new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      emissive: 0x0284c7,
      emissiveIntensity: 0.9,
      metalness: 0.7,
      roughness: 0.2,
    });

    for (let i = 0; i < MAX_MONSTERS; i++) {
      const mg = new THREE.Group();

      const sh = new THREE.Mesh(shadowGeo, shadowMat);
      sh.rotation.x = -Math.PI / 2;
      sh.scale.setScalar(1.3);
      sh.position.y = 0.03;
      mg.add(sh);

      const bodyGroup = new THREE.Group();
      bodyGroup.position.y = 0.62;
      mg.add(bodyGroup);

      const coreMat = new THREE.MeshPhysicalMaterial({
        color: 0xf43f5e,
        emissive: 0x4c0519,
        emissiveIntensity: 0.35,
        roughness: 0.22,
        metalness: 0.08,
        clearcoat: 0.92,
        clearcoatRoughness: 0.1,
        bumpMap: bumpTex,
        bumpScale: 0.025,
      });
      const core = new THREE.Mesh(monsterCoreGeo, coreMat);
      core.castShadow = !isSoftwareGl;
      bodyGroup.add(core);

      const acidSpikes = new THREE.Group();
      for (let s = 0; s < 5; s++) {
        const sp = new THREE.Mesh(monsterSpikeGeo, coreMat);
        const ang = (s / 5) * Math.PI * 2;
        sp.position.set(Math.cos(ang) * 0.4, 0.44, Math.sin(ang) * 0.4);
        sp.rotation.z = -Math.cos(ang) * 0.55;
        sp.rotation.x = Math.sin(ang) * 0.55;
        acidSpikes.add(sp);
      }
      bodyGroup.add(acidSpikes);

      const baseHalo = new THREE.Mesh(baseHaloGeo, baseHaloMat);
      baseHalo.rotation.x = Math.PI / 2;
      baseHalo.position.y = 0.26;
      baseHalo.visible = false;
      bodyGroup.add(baseHalo);

      for (const ex of [-0.19, 0.19]) {
        const ew = new THREE.Mesh(eyeWhiteGeo, eyeWhiteMat);
        ew.position.set(ex, 0.12, 0.46);
        bodyGroup.add(ew);
        const ep = new THREE.Mesh(pupilGeo, pupilMat);
        ep.position.set(ex, 0.12, 0.54);
        bodyGroup.add(ep);
      }

      const spMat = new THREE.SpriteMaterial({ map: formulaTextures['H⁺'], depthTest: true });
      const sprite = new THREE.Sprite(spMat);
      sprite.scale.set(1.15, 0.52, 1);
      sprite.position.y = 1.72;
      mg.add(sprite);

      const hpBg = new THREE.Mesh(hpBgGeo, hpBgMat);
      hpBg.position.set(0, 1.34, 0.2);
      mg.add(hpBg);
      const hpFill = new THREE.Mesh(hpFillGeo, hpFillMat);
      hpFill.position.set(0, 1.34, 0.21);
      mg.add(hpFill);

      mg.visible = false;
      scene.add(mg);
      monsterSlots.push({
        group: mg,
        bodyGroup,
        acidSpikes,
        baseHalo,
        coreMat,
        sprite,
        hpFill,
        lastFormula: 'H⁺',
      });
    }

    // =====================================================
    // 4. REALISTIC METALLIC CHEMICAL REAGENT DRUMS
    // =====================================================
    const MAX_BARRELS = 8;
    const barrelBodyGeo = new THREE.CylinderGeometry(0.48, 0.48, 0.98, 18);
    const barrelBodyMat = new THREE.MeshStandardMaterial({
      color: 0xd97706,
      emissive: 0x78350f,
      emissiveIntensity: 0.3,
      roughness: 0.28,
      metalness: 0.78,
    });
    const barrelRibGeo = new THREE.TorusGeometry(0.5, 0.048, 10, 22);
    const barrelRibMat = new THREE.MeshStandardMaterial({
      color: 0xfde68a,
      roughness: 0.18,
      metalness: 0.92,
    });
    const barrelCapGlowMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 1.0,
      roughness: 0.15,
    });

    const barrelLabelTextures: Record<string, THREE.CanvasTexture> = {
      '+2 Ilmuwan': createLabelTexture('+2 Ilmuwan', 'rgba(120,53,15,0.92)', '#FDE68A', 220, 64, 28),
      'Plasma Lv+': createLabelTexture('Plasma Lv+', 'rgba(120,53,15,0.92)', '#FDE68A', 220, 64, 28),
      'Buffer pH 7': createLabelTexture('Buffer pH 7', 'rgba(6,78,59,0.92)', '#6EE7B7', 220, 64, 26),
    };

    interface BarrelSlot {
      group: THREE.Group;
      sprite: THREE.Sprite;
      lastLabel: string;
    }
    const barrelSlots: BarrelSlot[] = [];
    for (let i = 0; i < MAX_BARRELS; i++) {
      const bg = new THREE.Group();
      const sh = new THREE.Mesh(shadowGeo, shadowMat);
      sh.rotation.x = -Math.PI / 2;
      sh.position.y = 0.03;
      bg.add(sh);

      const drum = new THREE.Mesh(barrelBodyGeo, barrelBodyMat);
      drum.position.y = 0.5;
      drum.castShadow = !isSoftwareGl;
      bg.add(drum);

      const capGlow = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.06, 16), barrelCapGlowMat);
      capGlow.position.y = 1.0;
      bg.add(capGlow);

      for (const ry of [0.22, 0.5, 0.78]) {
        const rib = new THREE.Mesh(barrelRibGeo, barrelRibMat);
        rib.rotation.x = Math.PI / 2;
        rib.position.y = ry;
        bg.add(rib);
      }

      const spMat = new THREE.SpriteMaterial({ map: barrelLabelTextures['+2 Ilmuwan'] });
      const sprite = new THREE.Sprite(spMat);
      sprite.scale.set(1.75, 0.52, 1);
      sprite.position.y = 1.45;
      bg.add(sprite);

      bg.visible = false;
      scene.add(bg);
      barrelSlots.push({ group: bg, sprite, lastLabel: '+2 Ilmuwan' });
    }

    // =====================================================
    // 5. TITANIUM & HOLOGRAPHIC DUAL CHEMISTRY GATE
    // =====================================================
    const gateGroup = new THREE.Group();
    const gatePostGeo = new THREE.BoxGeometry(0.36, 3.1, 0.38);
    const gatePostMat = new THREE.MeshStandardMaterial({
      color: 0x475569,
      roughness: 0.25,
      metalness: 0.88,
    });
    for (const px of [-5.5, 0, 5.5]) {
      const post = new THREE.Mesh(gatePostGeo, gatePostMat);
      post.position.set(px, 1.55, 0);
      post.castShadow = !isSoftwareGl;
      gateGroup.add(post);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 0.42), railNeonMat);
      cap.position.set(px, 3.15, 0);
      gateGroup.add(cap);
    }

    const portalCurtainGeo = new THREE.PlaneGeometry(5.15, 2.2);
    const leftCurtain = new THREE.Mesh(
      portalCurtainGeo,
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.3,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    leftCurtain.position.set(-2.75, 1.15, 0);
    gateGroup.add(leftCurtain);

    const rightCurtain = new THREE.Mesh(
      portalCurtainGeo,
      new THREE.MeshBasicMaterial({
        color: 0x818cf8,
        transparent: true,
        opacity: 0.3,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    rightCurtain.position.set(2.75, 1.15, 0);
    gateGroup.add(rightCurtain);

    const signGeo = new THREE.PlaneGeometry(5.1, 1.35);
    const leftSignMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, side: THREE.DoubleSide });
    const rightSignMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, side: THREE.DoubleSide });
    const leftSign = new THREE.Mesh(signGeo, leftSignMat);
    leftSign.position.set(-2.75, 2.85, 0.08);
    gateGroup.add(leftSign);
    const rightSign = new THREE.Mesh(signGeo, rightSignMat);
    rightSign.position.set(2.75, 2.85, 0.08);
    gateGroup.add(rightSign);

    gateGroup.visible = false;
    scene.add(gateGroup);
    let activeGateTextureId = -1;

    // =====================================================
    // 6. ULTRA-REALISTIC STAGE BOSS (BIO-MEMBRANE + GYRO RINGS)
    // =====================================================
    const bossGroup = new THREE.Group();
    const bossShadow = new THREE.Mesh(shadowGeo, shadowMat);
    bossShadow.rotation.x = -Math.PI / 2;
    bossShadow.scale.setScalar(3.6);
    bossShadow.position.y = 0.04;
    bossGroup.add(bossShadow);

    const bossCoreMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(accentHex),
      emissive: new THREE.Color(accentHex),
      emissiveIntensity: 0.35,
      roughness: 0.16,
      metalness: 0.15,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      bumpMap: bumpTex,
      bumpScale: 0.04,
    });
    const bossCore = new THREE.Mesh(new THREE.SphereGeometry(1.38, 28, 24), bossCoreMat);
    bossCore.position.y = 1.65;
    bossCore.castShadow = !isSoftwareGl;
    bossGroup.add(bossCore);

    const bossOrbitMat = new THREE.MeshPhysicalMaterial({
      color: 0xfde047,
      emissive: 0xd97706,
      emissiveIntensity: 0.4,
      roughness: 0.16,
      metalness: 0.92,
      clearcoat: 0.7,
    });
    const bossOrbit1 = new THREE.Mesh(new THREE.TorusGeometry(1.92, 0.09, 12, 36), bossOrbitMat);
    bossOrbit1.position.y = 1.65;
    bossOrbit1.rotation.x = 0.9;
    bossGroup.add(bossOrbit1);

    const bossOrbit2 = new THREE.Mesh(new THREE.TorusGeometry(2.18, 0.07, 12, 36), bossOrbitMat);
    bossOrbit2.position.y = 1.65;
    bossOrbit2.rotation.y = 1.1;
    bossOrbit2.rotation.x = -0.6;
    bossGroup.add(bossOrbit2);

    for (const ex of [-0.46, 0.46]) {
      const ew = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 12), eyeWhiteMat);
      ew.position.set(ex, 1.85, 1.18);
      bossGroup.add(ew);
      const ep = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 10), pupilMat);
      ep.position.set(ex, 1.85, 1.38);
      bossGroup.add(ep);
    }

    const bossTex = createLabelTexture(
      simRef.current.boss.name,
      'rgba(15, 23, 42, 0.92)',
      accentHex,
      360,
      72,
      26
    );
    const bossSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: bossTex }));
    bossSprite.scale.set(3.8, 0.78, 1);
    bossSprite.position.y = 3.75;
    bossGroup.add(bossSprite);

    bossGroup.visible = false;
    scene.add(bossGroup);

    // =====================================================
    // 7. POOLED PLASMA BOLTS & PARTICLES
    // =====================================================
    const MAX_BULLETS = 56;
    const bulletGeo = new THREE.CapsuleGeometry(0.11, 0.46, 4, 8);
    const bulletMat = new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      emissive: 0x22d3ee,
      emissiveIntensity: 1.8,
      roughness: 0.08,
    });
    const bulletPool: THREE.Mesh[] = [];
    for (let i = 0; i < MAX_BULLETS; i++) {
      const bm = new THREE.Mesh(bulletGeo, bulletMat);
      bm.rotation.x = Math.PI / 2;
      bm.visible = false;
      scene.add(bm);
      bulletPool.push(bm);
    }

    const MAX_BOSS_BULLETS = 42;
    const bossBulletGeo = new THREE.SphereGeometry(0.28, 12, 10);
    const bossBulletHaloGeo = new THREE.TorusGeometry(0.36, 0.045, 6, 16);
    const bossBulletPool: { group: THREE.Group; mat: THREE.MeshStandardMaterial; halo: THREE.Mesh }[] = [];
    for (let i = 0; i < MAX_BOSS_BULLETS; i++) {
      const g = new THREE.Group();
      const mat = new THREE.MeshStandardMaterial({
        color: 0xf43f5e,
        emissive: 0xe879f9,
        emissiveIntensity: 1.7,
        roughness: 0.15,
      });
      const orb = new THREE.Mesh(bossBulletGeo, mat);
      g.add(orb);
      const halo = new THREE.Mesh(bossBulletHaloGeo, mat);
      halo.rotation.x = Math.PI / 2;
      g.add(halo);
      g.visible = false;
      scene.add(g);
      bossBulletPool.push({ group: g, mat, halo });
    }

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

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const handleResize = () => {
      if (!mount) return;
      const w = Math.max(320, mount.clientWidth);
      const h = Math.max(220, mount.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    const ro = new ResizeObserver(handleResize);
    ro.observe(mount);

    let frameId = 0;
    let lastTs = performance.now();
    let elapsed = 0;
    let camShake = 0;
    let prevSquadCount = simRef.current.squadCount;
    let prevBulletCount = 0;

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

    let disposed = false;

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

      if (s.squadCount < prevSquadCount) {
        camShake = Math.min(1, camShake + 0.65);
      }
      prevSquadCount = s.squadCount;
      camShake = Math.max(0, camShake - rawDt * 2.5);

      const W = s.arenaWidth;
      const H = s.arenaHeight;

      // Scroll Highway Albedo, Roughness, Bump & Overhead Gantries
      const roadOffset = -(s.roadScroll / 64);
      albedoTex.offset.y = roadOffset;
      roughTex.offset.y = roadOffset;
      bumpTex.offset.y = roadOffset;

      const bollardSpan = bollards.length * 5.6;
      const bollardScroll = (s.roadScroll / 64) * 5.6;
      for (let i = 0; i < bollards.length; i++) {
        bollards[i].position.z = -34 + ((i * 5.6 + bollardScroll) % bollardSpan);
      }

      // Sync Ultra-Realistic Articulated Scientist Squad
      const squadWorldX = simToWorldX(s.squadX, W);
      const squadWorldZ = simToWorldZ(H - 66, H);
      const visibleTroops = Math.min(s.squadCount, MAX_TROOPS);
      const cols = Math.min(5, Math.max(1, visibleTroops));
      const firingNow = s.bullets.length > prevBulletCount;
      for (let i = 0; i < MAX_TROOPS; i++) {
        const slot = troopPool[i];
        if (i < visibleTroops) {
          slot.root.visible = true;
          const row = Math.floor(i / 5);
          const itemsInRow =
            row === Math.floor((visibleTroops - 1) / 5) ? ((visibleTroops - 1) % 5) + 1 : cols;
          const colIdx = i % 5;
          const ox = (colIdx - (itemsInRow - 1) / 2) * 0.76;
          const oz = row * 0.82;
          slot.root.position.set(squadWorldX + ox, 0, squadWorldZ + oz);
          slot.root.rotation.y = Math.sin(elapsed * 4 + i) * 0.04;
          updateScientistAvatarPose(slot, {
            walkPhase: elapsed * 10 + i * 0.85,
            speedFactor: 1,
            aimPitch: 0,
            recoil: firingNow ? 0.85 : 0,
            crouch: false,
            elapsed,
          });
        } else {
          slot.root.visible = false;
        }
      }

      // Dynamic Muzzle Flash PointLight illuminating wet PBR asphalt
      if (firingNow) {
        muzzleFlashLight.intensity = 3.8;
      } else {
        muzzleFlashLight.intensity = Math.max(0, muzzleFlashLight.intensity - rawDt * 18);
      }
      prevBulletCount = s.bullets.length;
      muzzleFlashLight.position.set(squadWorldX, 1.35, squadWorldZ - 0.6);

      shieldRing.visible = s.shieldHp > 0 && s.squadCount > 0;
      shieldRing.position.set(squadWorldX, 0.24, squadWorldZ + 0.45);
      shieldRing.rotation.z = elapsed * 1.4;

      const targetCamX = squadWorldX * 0.28;
      camera.position.x = THREE.MathUtils.damp(camera.position.x, targetCamX, 6, rawDt);
      const shakeAmt = camShake * camShake * 0.28;
      camera.position.x += Math.sin(elapsed * 55) * shakeAmt;
      camera.position.y = 6.4 + Math.cos(elapsed * 43) * shakeAmt * 0.6;
      camera.lookAt(camera.position.x * 0.45, 1.15, -5.0);

      // Sync Wet-Clearcoat Acid vs Base Horde Monsters with distinct shapes & animations
      for (let i = 0; i < MAX_MONSTERS; i++) {
        const slot = monsterSlots[i];
        if (i < s.monsters.length) {
          const m = s.monsters[i];
          slot.group.visible = true;
          const mx = simToWorldX(m.x, W);
          const mz = simToWorldZ(m.y, H);
          const bob = Math.abs(Math.sin(m.wobble)) * 0.16;
          slot.group.position.set(mx, bob, mz);
          const roleScale = m.role === 'base_bomber' ? 1.2 : 1.0;
          const squash = 1 + Math.sin(m.wobble * 2) * 0.08;
          slot.bodyGroup.scale.set(
            (roleScale / Math.sqrt(squash)),
            roleScale * squash,
            (roleScale / Math.sqrt(squash))
          );

          const isBase = m.polarity === 'base';
          slot.acidSpikes.visible = !isBase;
          slot.baseHalo.visible = isBase;
          if (isBase) {
            slot.baseHalo.rotation.z = elapsed * 2.4 + i;
          }

          slot.coreMat.color.set(m.hitFlash > 0.1 ? '#FFFFFF' : m.color);
          slot.coreMat.emissive.set(m.hitFlash > 0.1 ? '#FFFFFF' : m.color);
          slot.coreMat.emissiveIntensity = m.hitFlash > 0.1 ? 0.9 : 0.3;
          if (slot.lastFormula !== m.formula && formulaTextures[m.formula]) {
            slot.sprite.material.map = formulaTextures[m.formula];
            slot.sprite.material.needsUpdate = true;
            slot.lastFormula = m.formula;
          }
          const hpFrac = Math.max(0.05, m.hp / Math.max(1, m.maxHp));
          slot.hpFill.scale.x = hpFrac;
          slot.hpFill.position.x = -(1 - hpFrac) * 0.43;
        } else {
          slot.group.visible = false;
        }
      }

      // Sync Metallic Chemical Drums
      for (let i = 0; i < MAX_BARRELS; i++) {
        const slot = barrelSlots[i];
        if (i < s.barrels.length) {
          const br = s.barrels[i];
          slot.group.visible = true;
          slot.group.position.set(simToWorldX(br.x, W), 0, simToWorldZ(br.y, H));
          slot.group.rotation.y = elapsed * 1.1 + i;
          if (slot.lastLabel !== br.label && barrelLabelTextures[br.label]) {
            slot.sprite.material.map = barrelLabelTextures[br.label];
            slot.sprite.material.needsUpdate = true;
            slot.lastLabel = br.label;
          }
        } else {
          slot.group.visible = false;
        }
      }

      // Sync Holographic Dual Chemistry Gate
      if (s.gates.length > 0) {
        const g = s.gates[0];
        gateGroup.visible = true;
        gateGroup.position.set(0, 0, simToWorldZ(g.y, H));

        if (activeGateTextureId !== g.id) {
          activeGateTextureId = g.id;
          const leftIsCorrect = g.correctSide === 'left';
          const leftLabel = leftIsCorrect ? g.promptData.correctOption : g.promptData.wrongOption;
          const rightLabel = leftIsCorrect ? g.promptData.wrongOption : g.promptData.correctOption;

          leftSignMat.map?.dispose();
          rightSignMat.map?.dispose();
          const leftTex = createLabelTexture(leftLabel, 'rgba(8, 47, 73, 0.96)', '#38BDF8', 512, 132, 40);
          leftTex.anisotropy = maxAniso;
          leftSignMat.map = leftTex;
          leftSignMat.needsUpdate = true;

          const rightTex = createLabelTexture(rightLabel, 'rgba(49, 46, 129, 0.96)', '#818CF8', 512, 132, 40);
          rightTex.anisotropy = maxAniso;
          rightSignMat.map = rightTex;
          rightSignMat.needsUpdate = true;
        }
      } else {
        gateGroup.visible = false;
      }

      // Sync Stage Boss
      if (s.boss.active) {
        bossGroup.visible = true;
        bossGroup.position.set(
          simToWorldX(s.boss.x, W),
          Math.sin(elapsed * 3) * 0.22,
          simToWorldZ(s.boss.y, H)
        );
        bossOrbit1.rotation.z = elapsed * 1.5;
        bossOrbit2.rotation.z = -elapsed * 1.9;
        bossCoreMat.emissiveIntensity = s.boss.hitFlash > 0.1 ? 1.4 : 0.4;
      } else {
        bossGroup.visible = false;
      }

      // Sync Plasma Bolts, Boss Acid Projectiles & Particles
      for (let i = 0; i < MAX_BULLETS; i++) {
        const bm = bulletPool[i];
        if (i < s.bullets.length) {
          const b = s.bullets[i];
          bm.visible = true;
          bm.position.set(simToWorldX(b.x, W), 0.72, simToWorldZ(b.y, H));
        } else {
          bm.visible = false;
        }
      }

      const combinedEnemyBullets = [...s.bossBullets, ...s.enemyBullets];
      for (let i = 0; i < MAX_BOSS_BULLETS; i++) {
        const slot = bossBulletPool[i];
        if (i < combinedEnemyBullets.length) {
          const bb = combinedEnemyBullets[i];
          slot.group.visible = true;
          slot.group.position.set(simToWorldX(bb.x, W), 0.85, simToWorldZ(bb.y, H));
          slot.group.rotation.y = elapsed * 6 + i;
          const isBossShot = i < s.bossBullets.length;
          const bScale = isBossShot ? 1.05 : bb.radius >= 10 ? 1.1 : 0.72;
          slot.group.scale.setScalar(bScale);
          slot.halo.visible = isBossShot || bb.chemicalKind === 'base';
          slot.mat.color.set(bb.color);
          slot.mat.emissive.set(bb.color);
        } else {
          slot.group.visible = false;
        }
      }

      for (let i = 0; i < MAX_PARTICLES; i++) {
        const ptSlot = partPool[i];
        if (i < s.particles.length) {
          const p = s.particles[i];
          ptSlot.mesh.visible = true;
          ptSlot.mesh.position.set(
            simToWorldX(p.x, W),
            0.75 + (1 - p.life / p.maxLife) * 0.6,
            simToWorldZ(p.y, H)
          );
          ptSlot.mat.color.set(p.color);
          ptSlot.mat.opacity = Math.max(0, p.life / p.maxLife);
        } else {
          ptSlot.mesh.visible = false;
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
      bossTex.dispose();
      leftSignMat.map?.dispose();
      rightSignMat.map?.dispose();
      Object.values(formulaTextures).forEach((t) => t.dispose());
      Object.values(barrelLabelTextures).forEach((t) => t.dispose());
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
  }, [accentHex, arenaTheme, roadHex, sectorId, simRef]);

  return (
    <div
      ref={mountRef}
      data-testid="last-war-canvas"
      aria-label="Arena 3D realistis petualangan kimia Last War"
      className="relative w-full h-full min-h-[220px] cursor-crosshair select-none touch-none overflow-hidden rounded-xl"
      onPointerDown={(e) => {
        mapClientPointerToSimX(e.clientX, e.clientY);
        inputRef.current.burstFire = true;
      }}
      onPointerMove={(e) => {
        if (e.pointerType === 'mouse' || e.buttons > 0) {
          mapClientPointerToSimX(e.clientX, e.clientY);
        }
      }}
      onPointerUp={() => {
        inputRef.current.burstFire = false;
      }}
      onPointerLeave={() => {
        inputRef.current.burstFire = false;
        inputRef.current.pointerTargetX = null;
      }}
    />
  );
};
