import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RotateCw } from 'lucide-react';
import { CharacterStance } from '../chemistry/progress';
import {
  createScientistAvatarKit,
  updateScientistAvatarPose,
} from '../chemistry/scientistAvatar3D';

interface CharacterLabPreview3DProps {
  powerLevel: number;
  staminaLevel: number;
  characterStance?: CharacterStance;
}

function detectSoftwareWebGL(): boolean {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererStr = ext
      ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL))
      : String(gl.getParameter(gl.RENDERER));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(rendererStr);
  } catch {
    return true;
  }
}

export const CharacterLabPreview3D: React.FC<CharacterLabPreview3DProps> = ({
  powerLevel,
  staminaLevel,
  characterStance = 'balanced',
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const statsRef = useRef({
    powerLevel,
    staminaLevel,
    characterStance,
    autoRotate: true,
    yawOffset: 0.38,
  });
  const dragRef = useRef<{ active: boolean; lastX: number }>({ active: false, lastX: 0 });
  const [autoRotate, setAutoRotate] = useState(true);

  useEffect(() => {
    statsRef.current.powerLevel = powerLevel;
    statsRef.current.staminaLevel = staminaLevel;
    statsRef.current.characterStance = characterStance;
  }, [powerLevel, staminaLevel, characterStance]);

  useEffect(() => {
    statsRef.current.autoRotate = autoRotate;
  }, [autoRotate]);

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
    scene.background = new THREE.Color(0x09162b);
    scene.fog = new THREE.FogExp2(0x09162b, 0.045);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const w = Math.max(240, mount.clientWidth || 320);
    const h = Math.max(220, mount.clientHeight || 290);
    renderer.setSize(w, h, false);

    const camera = new THREE.PerspectiveCamera(35, w / h, 0.1, 40);
    camera.position.set(0.28, 1.38, 3.25);
    camera.lookAt(0, 0.92, 0);

    // 3-Point Warm/Cool Studio Portrait Rig
    scene.add(new THREE.HemisphereLight(0xbfe0ff, 0x0f172a, 1.05));
    const keyLight = new THREE.DirectionalLight(0xfff4e6, 2.2);
    keyLight.position.set(3.2, 5.2, 4.0);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.bias = -0.0005;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x22d3ee, 1.25);
    rimLight.position.set(-3.4, 3.2, -3.5);
    scene.add(rimLight);

    const fillLight = new THREE.PointLight(0xfbbf24, 0.7, 9);
    fillLight.position.set(-2.2, 1.4, 2.4);
    scene.add(fillLight);

    // Hexagonal Chemistry Lab Pedestal
    const pedestalGroup = new THREE.Group();
    scene.add(pedestalGroup);

    const basePlinth = new THREE.Mesh(
      new THREE.CylinderGeometry(1.12, 1.28, 0.24, 6),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.82, roughness: 0.28 })
    );
    basePlinth.position.y = -0.12;
    basePlinth.receiveShadow = !isSoftwareGl;
    pedestalGroup.add(basePlinth);

    const deckPlate = new THREE.Mesh(
      new THREE.CylinderGeometry(1.02, 1.02, 0.04, 6),
      new THREE.MeshPhysicalMaterial({
        color: 0x0f172a,
        metalness: 0.65,
        roughness: 0.22,
        clearcoat: 0.8,
      })
    );
    deckPlate.position.y = 0.0;
    pedestalGroup.add(deckPlate);

    const powerRingMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.1,
      roughness: 0.2,
    });
    const powerRing = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.024, 8, 36), powerRingMat);
    powerRing.rotation.x = Math.PI / 2;
    powerRing.position.y = 0.03;
    pedestalGroup.add(powerRing);

    const staminaRingMat = new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: 0x10b981,
      emissiveIntensity: 1.0,
      roughness: 0.2,
    });
    const staminaRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.76, 0.02, 8, 32),
      staminaRingMat
    );
    staminaRing.rotation.x = Math.PI / 2;
    staminaRing.position.y = 0.04;
    pedestalGroup.add(staminaRing);

    // Real-Life 3D Scientist Character
    const avatarKit = createScientistAvatarKit({
      variant: 'contra',
      isSoftwareGl,
      maxAnisotropy: renderer.capabilities.getMaxAnisotropy(),
    });
    const hero = avatarKit.createInstance({ scale: 1.08, castShadow: !isSoftwareGl });
    hero.root.position.set(0, 0.02, 0);
    // Canonical avatar faces -Z; rotate Math.PI so it faces +Z camera naturally
    hero.bodyPivot.rotation.y = Math.PI + statsRef.current.yawOffset;
    scene.add(hero.root);

    const ro = new ResizeObserver(() => {
      const nw = Math.max(240, mount.clientWidth || 320);
      const nh = Math.max(220, mount.clientHeight || 290);
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh, false);
    });
    ro.observe(mount);

    let frameId = 0;
    let disposed = false;
    let elapsed = 0;
    let lastTs = performance.now();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (sync && status === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      elapsed += dt;

      if (statsRef.current.autoRotate && !dragRef.current.active) {
        statsRef.current.yawOffset += dt * 0.42;
      }
      hero.bodyPivot.rotation.y = Math.PI + statsRef.current.yawOffset;

      const stancePowerBias = statsRef.current.characterStance === 'offense' ? 0.55 : 0;
      const stanceStaminaBias = statsRef.current.characterStance === 'defense' ? 0.55 : 0;
      const pBoost = Math.min(2.4, 0.7 + statsRef.current.powerLevel * 0.25 + stancePowerBias);
      const sBoost = Math.min(2.4, 0.7 + statsRef.current.staminaLevel * 0.25 + stanceStaminaBias);
      powerRingMat.emissiveIntensity = pBoost + Math.sin(elapsed * 3.5) * 0.25;
      staminaRingMat.emissiveIntensity = sBoost + Math.cos(elapsed * 3.0) * 0.22;
      powerRing.rotation.z = elapsed * (statsRef.current.characterStance === 'offense' ? 0.85 : 0.45);
      staminaRing.rotation.z = -elapsed * (statsRef.current.characterStance === 'defense' ? 0.85 : 0.55);

      updateScientistAvatarPose(hero, {
        walkPhase: elapsed * 1.6,
        speedFactor: 0.08,
        aimPitch: Math.sin(elapsed * 1.4) * 0.14,
        recoil: Math.max(0, Math.sin(elapsed * 2.2) - 0.85) * 3.0,
        crouch: false,
        elapsed,
      });

      renderer.render(scene, camera);
      if (isSoftwareGl) afterDraw(tick);
      else frameId = window.requestAnimationFrame(tick);
    };

    if (isSoftwareGl) {
      renderer.render(scene, camera);
      afterDraw(tick);
    } else {
      frameId = window.requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      ro.disconnect();
      avatarKit.dispose();
      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry?.dispose();
          if (Array.isArray(m.material)) m.material.forEach((mt) => mt.dispose());
          else m.material?.dispose();
        }
      });
      renderer.dispose();
      if (renderer.domElement.parentNode === mount) mount.removeChild(renderer.domElement);
    };
  }, []);

  return (
    <div className="relative rounded-xl border border-cyan-500/35 bg-[#09162b] overflow-hidden">
      <div
        ref={mountRef}
        data-testid="lab-character-3d-canvas"
        aria-label="Pratinjau Karakter 3D Real Life"
        className="w-full h-[270px] cursor-grab active:cursor-grabbing select-none touch-none"
        onPointerDown={(e) => {
          dragRef.current = { active: true, lastX: e.clientX };
        }}
        onPointerMove={(e) => {
          if (!dragRef.current.active) return;
          const dx = e.clientX - dragRef.current.lastX;
          dragRef.current.lastX = e.clientX;
          statsRef.current.yawOffset += dx * 0.012;
        }}
        onPointerUp={() => {
          dragRef.current.active = false;
        }}
        onPointerLeave={() => {
          dragRef.current.active = false;
        }}
      />

      <div className="pointer-events-none absolute top-2.5 left-2.5 rounded-lg bg-slate-950/85 border border-slate-700/80 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-cyan-200">
        Model 3D Real-Life · Geser untuk Putar
      </div>

      <button
        type="button"
        onClick={() => setAutoRotate((v) => !v)}
        className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 rounded-lg bg-slate-950/85 hover:bg-slate-900 border border-slate-700 px-2.5 py-1 text-[11px] font-semibold text-slate-200 cursor-pointer"
      >
        <RotateCw className="w-3 h-3 text-cyan-300" />
        <span>{autoRotate ? 'Putar: ON' : 'Putar: OFF'}</span>
      </button>
    </div>
  );
};

export default CharacterLabPreview3D;
