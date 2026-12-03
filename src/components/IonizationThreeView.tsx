import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  CHAMBER_MAX_Y,
  CHAMBER_MIN_Y,
  CHAMBER_RADIUS,
  createIonParticles3D,
  IonParticle3D,
  stepIonParticles3D,
} from '../chemistry/ionization3d';
import { IonSpeciesMode } from '../chemistry/ionizationSim';
import { getPhSpectrumColor } from '../chemistry/phEngine';
import { soundEngine } from '../utils/audio';

interface IonizationThreeViewProps {
  ph: number;
  mode: IonSpeciesMode;
  isPlaying: boolean;
  warmTemp: boolean;
  compact?: boolean;
}

type CameraPreset = 'front' | 'top' | 'closeup';

const CAMERA_PRESETS: Record<CameraPreset, { pos: [number, number, number]; target: [number, number, number] }> = {
  front: { pos: [0, 1.35, 6.4], target: [0, 0, 0] },
  top: { pos: [0, 6.2, 1.8], target: [0, 0, 0] },
  closeup: { pos: [1.85, 0.45, 3.65], target: [0, 0, 0] },
};

const _targetLiquidColor = new THREE.Color();
const _targetCamPos = new THREE.Vector3();
const _targetLookAt = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function createBeakerScaleTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, c.width, c.height);

  ctx.strokeStyle = 'rgba(226, 232, 240, 0.72)';
  ctx.fillStyle = 'rgba(226, 232, 240, 0.85)';
  ctx.font = '700 20px "IBM Plex Mono", monospace';
  ctx.textBaseline = 'middle';

  const marks = [
    { y: 110, label: '300 mL' },
    { y: 205, label: '200 mL' },
    { y: 300, label: '100 mL' },
    { y: 395, label: '50 mL' },
  ];

  for (let y = 90; y <= 415; y += 24) {
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(42, y);
    ctx.lineTo(66, y);
    ctx.stroke();
  }

  for (const m of marks) {
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(42, m.y);
    ctx.lineTo(94, m.y);
    ctx.stroke();
    ctx.fillText(m.label, 104, m.y);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export const IonizationThreeView: React.FC<IonizationThreeViewProps> = ({
  ph,
  mode,
  isPlaying,
  warmTemp,
  compact = false,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('front');

  const effectivePh = useMemo(() => {
    if (mode === 'strong_acid') return 1.0;
    if (mode === 'weak_acid') return 3.2;
    if (mode === 'neutral') return 7.0;
    if (mode === 'weak_base') return 10.8;
    if (mode === 'strong_base') return 13.0;
    return ph;
  }, [mode, ph]);

  const liquidHex = useMemo(() => getPhSpectrumColor(effectivePh), [effectivePh]);

  // Mutable live simulation state shared with Three.js render loop
  const simRef = useRef({
    ph: effectivePh,
    mode,
    isPlaying,
    tempFactor: warmTemp ? 1.65 : 1.0,
    liquidHex,
    particles: createIonParticles3D(mode, effectivePh),
    cameraAnimating: false,
    preset: 'front' as CameraPreset,
  });

  useEffect(() => {
    simRef.current.ph = effectivePh;
    simRef.current.mode = mode;
    simRef.current.isPlaying = isPlaying;
    simRef.current.tempFactor = warmTemp ? 1.65 : 1.0;
    simRef.current.liquidHex = liquidHex;
  }, [effectivePh, mode, isPlaying, warmTemp, liquidHex]);

  const rebuildMeshesRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    simRef.current.particles = createIonParticles3D(mode, effectivePh);
    rebuildMeshesRef.current?.();
  }, [mode, effectivePh]);

  const handleSelectCamera = (next: CameraPreset) => {
    soundEngine.playClick();
    setCameraPreset(next);
    simRef.current.preset = next;
    simRef.current.cameraAnimating = true;
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const width = Math.max(280, container.clientWidth || 540);
    const height = compact ? 200 : 280;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#060E1B');
    scene.fog = new THREE.FogExp2(0x060e1b, 0.042);

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 45);
    camera.position.set(...CAMERA_PRESETS.front.pos);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = `${height}px`;
    renderer.domElement.setAttribute('data-testid', 'ionization-three-canvas');
    renderer.domElement.setAttribute('aria-label', 'Simulasi molekuler 3D ionisasi dalam air');

    container.appendChild(renderer.domElement);

    // Studio RoomEnvironment reflection map
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envRT = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    pmremGenerator.dispose();

    // Warm key + Cool hemisphere + Rim light rig
    const hemiLight = new THREE.HemisphereLight(0x7dd3fc, 0x0f172a, 0.85);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff7ed, 1.85);
    keyLight.position.set(4.5, 6.5, 5.2);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 20;
      const d = 4.5;
      keyLight.shadow.camera.left = -d;
      keyLight.shadow.camera.right = d;
      keyLight.shadow.camera.top = d;
      keyLight.shadow.camera.bottom = -d;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.95);
    rimLight.position.set(-5.0, 2.5, -4.5);
    scene.add(rimLight);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enablePan = false;
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.minDistance = 3.2;
    controls.maxDistance = 10.5;
    controls.minPolarAngle = 0.2;
    controls.maxPolarAngle = Math.PI * 0.62;
    controls.target.set(0, 0, 0);
    controls.addEventListener('start', () => {
      simRef.current.cameraAnimating = false;
    });

    // Track disposable resources
    const disposableGeometries: THREE.BufferGeometry[] = [];
    const disposableMaterials: THREE.Material[] = [];
    const disposableTextures: THREE.Texture[] = [];

    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      disposableGeometries.push(g);
      return g;
    };
    const trackMat = <T extends THREE.Material>(m: T): T => {
      disposableMaterials.push(m);
      return m;
    };

    // Grounded Lab Bench & Pedestal
    const benchGeo = trackGeo(new THREE.CylinderGeometry(5.6, 5.8, 0.24, 48));
    const benchMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x0a1628, roughness: 0.78, metalness: 0.22 })
    );
    const benchMesh = new THREE.Mesh(benchGeo, benchMat);
    benchMesh.position.y = CHAMBER_MIN_Y - 0.36;
    benchMesh.receiveShadow = true;
    scene.add(benchMesh);

    const collarGeo = trackGeo(new THREE.CylinderGeometry(CHAMBER_RADIUS + 0.14, CHAMBER_RADIUS + 0.22, 0.22, 48));
    const collarMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.24, metalness: 0.85 })
    );
    const collarMesh = new THREE.Mesh(collarGeo, collarMat);
    collarMesh.position.y = CHAMBER_MIN_Y - 0.14;
    collarMesh.castShadow = !isSoftwareGl;
    collarMesh.receiveShadow = true;
    scene.add(collarMesh);

    // Beaker Group (Base disk, Aqueous volume, Meniscus surface, Scale markings, Glass cylinder, Rim)
    const beakerGroup = new THREE.Group();
    scene.add(beakerGroup);

    const liquidHeight = CHAMBER_MAX_Y - CHAMBER_MIN_Y;
    const liquidGeo = trackGeo(
      new THREE.CylinderGeometry(CHAMBER_RADIUS - 0.04, CHAMBER_RADIUS - 0.04, liquidHeight, 40, 1, false)
    );
    const liquidMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: new THREE.Color(simRef.current.liquidHex),
        roughness: 0.15,
        metalness: 0.02,
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
      })
    );
    const liquidMesh = new THREE.Mesh(liquidGeo, liquidMat);
    liquidMesh.renderOrder = 2;
    beakerGroup.add(liquidMesh);

    const meniscusGeo = trackGeo(new THREE.CircleGeometry(CHAMBER_RADIUS - 0.04, 40));
    const meniscusMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(simRef.current.liquidHex),
        roughness: 0.12,
        metalness: 0.15,
        transparent: true,
        opacity: 0.42,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    const meniscusMesh = new THREE.Mesh(meniscusGeo, meniscusMat);
    meniscusMesh.rotation.x = -Math.PI / 2;
    meniscusMesh.position.y = CHAMBER_MAX_Y;
    meniscusMesh.renderOrder = 3;
    beakerGroup.add(meniscusMesh);

    // Volumetric scale decal arc on front-left of beaker
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const scaleTex = createBeakerScaleTexture(maxAniso);
    disposableTextures.push(scaleTex);
    const scaleGeo = trackGeo(
      new THREE.CylinderGeometry(
        CHAMBER_RADIUS + 0.025,
        CHAMBER_RADIUS + 0.025,
        liquidHeight * 0.92,
        24,
        1,
        true,
        -0.55,
        0.95
      )
    );
    const scaleMat = trackMat(
      new THREE.MeshBasicMaterial({
        map: scaleTex,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    const scaleMesh = new THREE.Mesh(scaleGeo, scaleMat);
    scaleMesh.renderOrder = 4;
    beakerGroup.add(scaleMesh);

    // Outer glass beaker shell
    const glassGeo = trackGeo(
      new THREE.CylinderGeometry(CHAMBER_RADIUS + 0.04, CHAMBER_RADIUS + 0.04, liquidHeight + 0.35, 44, 1, true)
    );
    const glassMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xdbeafe,
        roughness: 0.08,
        metalness: 0.05,
        clearcoat: 1.0,
        clearcoatRoughness: 0.06,
        transmission: isSoftwareGl ? 0 : 0.88,
        transparent: true,
        opacity: isSoftwareGl ? 0.22 : 0.92,
        ior: 1.5,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    const glassMesh = new THREE.Mesh(glassGeo, glassMat);
    glassMesh.position.y = 0.14;
    glassMesh.renderOrder = 5;
    beakerGroup.add(glassMesh);

    const rimGeo = trackGeo(new THREE.TorusGeometry(CHAMBER_RADIUS + 0.05, 0.045, 14, 48));
    const rimMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xe0f2fe,
        roughness: 0.12,
        metalness: 0.1,
        clearcoat: 1.0,
        transparent: true,
        opacity: 0.72,
      })
    );
    const rimMesh = new THREE.Mesh(rimGeo, rimMat);
    rimMesh.rotation.x = Math.PI / 2;
    rimMesh.position.y = CHAMBER_MAX_Y + 0.31;
    rimMesh.renderOrder = 6;
    beakerGroup.add(rimMesh);

    // Shared geometries & materials for composite molecular species
    const sphereCoreGeo = trackGeo(new THREE.SphereGeometry(0.16, 18, 14));
    const sphereAtomGeo = trackGeo(new THREE.SphereGeometry(0.11, 14, 12));
    const polyCoreGeo = trackGeo(new THREE.IcosahedronGeometry(0.19, 1));
    const bondCylGeo = trackGeo(new THREE.CylinderGeometry(0.032, 0.032, 0.26, 8));
    const haloTorusGeo = trackGeo(new THREE.TorusGeometry(0.24, 0.018, 8, 24));

    const hMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf43f5e,
        emissive: 0x9f1239,
        emissiveIntensity: 0.45,
        roughness: 0.2,
        metalness: 0.12,
      })
    );
    const hWhiteMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.32, metalness: 0.08 })
    );
    const oBlueMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x0284c7,
        emissive: 0x075985,
        emissiveIntensity: 0.3,
        roughness: 0.22,
        metalness: 0.15,
      })
    );
    const oWaterMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        roughness: 0.35,
        metalness: 0.05,
        transparent: true,
        opacity: 0.52,
      })
    );
    const hWaterMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xe2e8f0,
        roughness: 0.45,
        metalness: 0.05,
        transparent: true,
        opacity: 0.5,
      })
    );
    const anionMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        emissive: 0x92400e,
        emissiveIntensity: 0.28,
        roughness: 0.28,
        metalness: 0.35,
      })
    );
    const cationMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x8b5cf6,
        emissive: 0x4c1d95,
        emissiveIntensity: 0.28,
        roughness: 0.28,
        metalness: 0.35,
      })
    );
    const bondMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.45, metalness: 0.55 })
    );
    const ringPlusMat = trackMat(
      new THREE.MeshBasicMaterial({ color: 0xfda4af, transparent: true, opacity: 0.65 })
    );
    const ringMinusMat = trackMat(
      new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.65 })
    );

    const moleculeContainer = new THREE.Group();
    scene.add(moleculeContainer);

    const particleMeshes = new Map<number, THREE.Group>();

    const buildMoleculeMesh = (p: IonParticle3D): THREE.Group => {
      const g = new THREE.Group();

      if (p.kind === 'H+') {
        // Hydronium / Proton complex: central core + 2 orbital nodes + charge ring (4 parts)
        const core = new THREE.Mesh(sphereCoreGeo, hMat);
        g.add(core);
        const sat1 = new THREE.Mesh(sphereAtomGeo, hWhiteMat);
        sat1.position.set(0.14, 0.08, 0);
        sat1.scale.setScalar(0.65);
        g.add(sat1);
        const sat2 = new THREE.Mesh(sphereAtomGeo, hWhiteMat);
        sat2.position.set(-0.14, -0.06, 0.05);
        sat2.scale.setScalar(0.65);
        g.add(sat2);
        const ring = new THREE.Mesh(haloTorusGeo, ringPlusMat);
        ring.rotation.x = Math.PI / 3;
        g.add(ring);
      } else if (p.kind === 'OH-') {
        // Hydroxide ion: Oxygen + covalent bond + Hydrogen + charge ring (4 parts)
        const ox = new THREE.Mesh(sphereCoreGeo, oBlueMat);
        ox.position.x = -0.08;
        g.add(ox);
        const bond = new THREE.Mesh(bondCylGeo, bondMat);
        bond.rotation.z = Math.PI / 2;
        bond.position.x = 0.06;
        g.add(bond);
        const hy = new THREE.Mesh(sphereAtomGeo, hWhiteMat);
        hy.position.x = 0.2;
        g.add(hy);
        const ring = new THREE.Mesh(haloTorusGeo, ringMinusMat);
        ring.rotation.y = Math.PI / 3;
        g.add(ring);
      } else if (p.kind === 'Anion-' || p.kind === 'Cation+') {
        // Counter ion: faceted polyhedral core + orbital ring + 2 polar caps (4 parts)
        const mat = p.kind === 'Cation+' ? cationMat : anionMat;
        const core = new THREE.Mesh(polyCoreGeo, mat);
        g.add(core);
        const ring = new THREE.Mesh(haloTorusGeo, p.kind === 'Cation+' ? ringPlusMat : ringMinusMat);
        ring.scale.setScalar(1.15);
        g.add(ring);
        const cap1 = new THREE.Mesh(sphereAtomGeo, hWhiteMat);
        cap1.position.y = 0.19;
        cap1.scale.setScalar(0.5);
        g.add(cap1);
        const cap2 = new THREE.Mesh(sphereAtomGeo, hWhiteMat);
        cap2.position.y = -0.19;
        cap2.scale.setScalar(0.5);
        g.add(cap2);
      } else if (p.kind === 'HA' || p.kind === 'BOH') {
        // Intact acid or base pair: 2 partner spheres + covalent bridge (3 parts)
        const partnerMat = p.kind === 'HA' ? anionMat : cationMat;
        const tipMat = p.kind === 'HA' ? hMat : oBlueMat;
        const big = new THREE.Mesh(sphereCoreGeo, partnerMat);
        big.position.x = -0.13;
        g.add(big);
        const bond = new THREE.Mesh(bondCylGeo, bondMat);
        bond.rotation.z = Math.PI / 2;
        g.add(bond);
        const small = new THREE.Mesh(sphereAtomGeo, tipMat);
        small.position.x = 0.16;
        g.add(small);
      } else {
        // Bent H2O molecule (~104.5 deg): Oxygen + 2 Bonds + 2 Hydrogens (5 parts)
        const isSolvent = p.kind === 'SolventH2O';
        const oM = isSolvent ? oWaterMat : oBlueMat;
        const hM = isSolvent ? hWaterMat : hWhiteMat;
        const scale = isSolvent ? 0.72 : 0.95;

        const ox = new THREE.Mesh(sphereCoreGeo, oM);
        ox.scale.setScalar(0.85 * scale);
        g.add(ox);

        const angle = 0.91; // ~52 deg half-angle => 104 deg bent geometry
        for (const sign of [-1, 1]) {
          const bond = new THREE.Mesh(bondCylGeo, bondMat);
          bond.scale.setScalar(scale * 0.85);
          bond.position.set(Math.sin(angle * sign) * 0.11 * scale, Math.cos(angle * sign) * 0.11 * scale, 0);
          bond.rotation.z = -angle * sign;
          g.add(bond);

          const hy = new THREE.Mesh(sphereAtomGeo, hM);
          hy.scale.setScalar(0.85 * scale);
          hy.position.set(Math.sin(angle * sign) * 0.23 * scale, Math.cos(angle * sign) * 0.23 * scale, 0);
          g.add(hy);
        }
      }

      return g;
    };

    const rebuildMeshes = () => {
      while (moleculeContainer.children.length > 0) {
        moleculeContainer.remove(moleculeContainer.children[0]);
      }
      particleMeshes.clear();

      for (const p of simRef.current.particles) {
        const g = buildMoleculeMesh(p);
        g.position.set(p.x, p.y, p.z);
        g.rotation.set(p.rx, p.ry, p.rz);
        moleculeContainer.add(g);
        particleMeshes.set(p.id, g);
      }
    };

    rebuildMeshesRef.current = rebuildMeshes;
    rebuildMeshes();

    // Warm shaders once on hardware GPU
    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let frameId = 0;
    let isTimeoutId = false;
    let disposed = false;
    let lastTs = performance.now();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      if (!sync) {
        isTimeoutId = true;
        frameId = window.setTimeout(cb, 80);
        return;
      }
      gl.flush();
      const poll = () => {
        if (disposed) {
          gl.deleteSync(sync);
          return;
        }
        const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          isTimeoutId = true;
          frameId = window.setTimeout(poll, 5);
        } else {
          gl.deleteSync(sync);
          isTimeoutId = true;
          frameId = window.setTimeout(cb, 80);
        }
      };
      isTimeoutId = true;
      frameId = window.setTimeout(poll, 5);
    }

    const tick = () => {
      if (disposed) return;

      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;

      const s = simRef.current;

      if (s.isPlaying && !reducedMotion) {
        stepIonParticles3D(s.particles, dt, s.mode, s.ph, s.tempFactor);
      }

      // Sync 3D particle transforms with zero GC allocations
      for (let i = 0; i < s.particles.length; i++) {
        const p = s.particles[i];
        const mesh = particleMeshes.get(p.id);
        if (mesh) {
          mesh.position.set(p.x, p.y, p.z);
          mesh.rotation.set(p.rx, p.ry, p.rz);
        }
      }

      // Smoothly damp liquid solution color toward pH tint
      _targetLiquidColor.set(s.liquidHex);
      liquidMat.color.lerp(_targetLiquidColor, 1 - Math.exp(-6 * dt));
      meniscusMat.color.lerp(_targetLiquidColor, 1 - Math.exp(-6 * dt));

      // Gentle meniscus float
      meniscusMesh.position.y = CHAMBER_MAX_Y + Math.sin(now * 0.0025) * 0.015;

      // Smooth damped camera preset transition
      if (s.cameraAnimating) {
        const target = CAMERA_PRESETS[s.preset];
        _targetCamPos.set(...target.pos);
        _targetLookAt.set(...target.target);
        const alpha = 1 - Math.exp(-7 * dt);
        camera.position.lerp(_targetCamPos, alpha);
        controls.target.lerp(_targetLookAt, alpha);
        if (camera.position.distanceTo(_targetCamPos) < 0.03) {
          camera.position.copy(_targetCamPos);
          controls.target.copy(_targetLookAt);
          s.cameraAnimating = false;
        }
      }

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        isTimeoutId = false;
        frameId = window.requestAnimationFrame(tick);
      }
    };

    if (isSoftwareGl) {
      isTimeoutId = false;
      frameId = window.requestAnimationFrame(tick);
    } else {
      isTimeoutId = false;
      frameId = window.requestAnimationFrame(tick);
    }

    const ro = new ResizeObserver(() => {
      if (disposed) return;
      const nextW = Math.max(280, container.clientWidth || 540);
      const nextH = compact ? 200 : 280;
      camera.aspect = nextW / nextH;
      camera.updateProjectionMatrix();
      renderer.setSize(nextW, nextH);
    });
    ro.observe(container);

    return () => {
      disposed = true;
      rebuildMeshesRef.current = null;
      if (isTimeoutId) {
        window.clearTimeout(frameId);
      } else {
        window.cancelAnimationFrame(frameId);
      }
      ro.disconnect();
      controls.dispose();
      for (const g of disposableGeometries) g.dispose();
      for (const m of disposableMaterials) m.dispose();
      for (const t of disposableTextures) t.dispose();
      envRT.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [compact]);

  return (
    <div className="relative w-full overflow-hidden rounded-lg border border-slate-800 bg-[#060E1B]">
      {/* Isolated WebGL Mount */}
      <div ref={mountRef} className="w-full" />

      {/* Compact Bottom Camera Control Pill (No backdrop-blur over WebGL) */}
      <div
        className="absolute bottom-2.5 left-1/2 -translate-x-1/2 flex items-center gap-1 rounded-lg border border-slate-700/90 px-2 py-1 text-[10px] font-semibold"
        style={{ backgroundColor: 'rgba(8, 18, 34, 0.92)' }}
      >
        <span className="text-slate-400 pr-1 hidden sm:inline">Seret putar 360° · Kamera:</span>
        {(
          [
            { id: 'front', label: 'Depan' },
            { id: 'top', label: 'Atas' },
            { id: 'closeup', label: 'Dekat' },
          ] as Array<{ id: CameraPreset; label: string }>
        ).map((cam) => (
          <button
            key={cam.id}
            type="button"
            onClick={() => handleSelectCamera(cam.id)}
            className={`rounded px-2 py-0.5 transition-colors cursor-pointer ${
              cameraPreset === cam.id
                ? 'bg-cyan-400 text-slate-950'
                : 'text-slate-300 hover:bg-slate-800 hover:text-white'
            }`}
          >
            {cam.label}
          </button>
        ))}
      </div>
    </div>
  );
};

export default IonizationThreeView;
