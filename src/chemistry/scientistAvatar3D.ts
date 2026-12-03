import * as THREE from 'three';

export type ScientistAvatarVariant = 'squad' | 'contra';

export interface ScientistAvatarKitOptions {
  variant: ScientistAvatarVariant;
  isSoftwareGl?: boolean;
  maxAnisotropy?: number;
}

export interface ScientistPoseInput {
  walkPhase: number;
  speedFactor: number; // 0 (idle) .. 1 (full sprint)
  aimPitch: number; // radians, +up / -down
  recoil: number; // 0 .. 1
  crouch: boolean;
  elapsed: number;
}

export interface ScientistAvatarInstance {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  torsoPivot: THREE.Group;
  headPivot: THREE.Group;
  leftHipPivot: THREE.Group;
  leftKneePivot: THREE.Group;
  rightHipPivot: THREE.Group;
  rightKneePivot: THREE.Group;
  leftArmPivot: THREE.Group;
  gunPivot: THREE.Group;
  rifleGroup: THREE.Group;
  muzzleGlow: THREE.Mesh;
  headbandTails: THREE.Group | null;
}

export interface ScientistAvatarKit {
  createInstance: (opts?: { scale?: number; castShadow?: boolean }) => ScientistAvatarInstance;
  dispose: () => void;
}

function createProceduralFabricBump(maxAniso: number): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 2) {
    for (let x = 0; x < size; x += 2) {
      const diag = ((x + y) >> 1) & 1;
      const v = diag ? 148 : 108;
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(x, y, 2, 2);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  tex.anisotropy = maxAniso;
  return tex;
}

function createRealisticSkinTextures(maxAniso: number): {
  skinAlbedo: THREE.CanvasTexture;
  skinRough: THREE.CanvasTexture;
} | null {
  if (typeof document === 'undefined') return null;
  const size = 256;
  const albedoC = document.createElement('canvas');
  const roughC = document.createElement('canvas');
  albedoC.width = roughC.width = size;
  albedoC.height = roughC.height = size;
  const aCtx = albedoC.getContext('2d');
  const rCtx = roughC.getContext('2d');
  if (!aCtx || !rCtx) return null;

  // Natural human skin tone gradient + subtle cheek/nose subsurface warmth
  const grad = aCtx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, '#efc09b');
  grad.addColorStop(0.5, '#e7aa80');
  grad.addColorStop(1, '#d9936a');
  aCtx.fillStyle = grad;
  aCtx.fillRect(0, 0, size, size);

  const cheekWarmth = aCtx.createRadialGradient(size * 0.5, size * 0.52, 8, size * 0.5, size * 0.52, size * 0.42);
  cheekWarmth.addColorStop(0, 'rgba(225, 118, 92, 0.16)');
  cheekWarmth.addColorStop(1, 'rgba(225, 118, 92, 0)');
  aCtx.fillStyle = cheekWarmth;
  aCtx.fillRect(0, 0, size, size);

  rCtx.fillStyle = '#8b8b8b';
  rCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 950; i++) {
    const x = (i * 73) % size;
    const y = (i * 131) % size;
    aCtx.fillStyle = i % 2 === 0 ? 'rgba(205, 120, 90, 0.06)' : 'rgba(255, 228, 206, 0.06)';
    aCtx.fillRect(x, y, 2, 2);
    const rv = 124 + ((i * 19) % 42);
    rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
    rCtx.fillRect(x, y, 2, 2);
  }

  const skinAlbedo = new THREE.CanvasTexture(albedoC);
  skinAlbedo.colorSpace = THREE.SRGBColorSpace;
  skinAlbedo.anisotropy = maxAniso;

  const skinRough = new THREE.CanvasTexture(roughC);
  skinRough.anisotropy = maxAniso;
  return { skinAlbedo, skinRough };
}

function createHairStrandTexture(maxAniso: number): {
  hairAlbedo: THREE.CanvasTexture;
  hairBump: THREE.CanvasTexture;
} | null {
  if (typeof document === 'undefined') return null;
  const size = 256;
  const aC = document.createElement('canvas');
  const bC = document.createElement('canvas');
  aC.width = bC.width = size;
  aC.height = bC.height = size;
  const aCtx = aC.getContext('2d');
  const bCtx = bC.getContext('2d');
  if (!aCtx || !bCtx) return null;

  aCtx.fillStyle = '#261309';
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#707070';
  bCtx.fillRect(0, 0, size, size);

  for (let x = 0; x < size; x += 2) {
    const lum = (x * 23) % 4;
    aCtx.fillStyle =
      lum === 0 ? '#472816' : lum === 1 ? '#1a0c05' : lum === 2 ? '#59331d' : '#331b0e';
    aCtx.fillRect(x, 0, 1, size);
    const bv = lum === 0 ? 168 : lum === 1 ? 84 : lum === 2 ? 148 : 118;
    bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bCtx.fillRect(x, 0, 1, size);
  }

  const hairAlbedo = new THREE.CanvasTexture(aC);
  hairAlbedo.colorSpace = THREE.SRGBColorSpace;
  hairAlbedo.wrapS = THREE.RepeatWrapping;
  hairAlbedo.wrapT = THREE.RepeatWrapping;
  hairAlbedo.repeat.set(4, 3);
  hairAlbedo.anisotropy = maxAniso;

  const hairBump = new THREE.CanvasTexture(bC);
  hairBump.wrapS = THREE.RepeatWrapping;
  hairBump.wrapT = THREE.RepeatWrapping;
  hairBump.repeat.set(4, 3);
  hairBump.anisotropy = maxAniso;

  return { hairAlbedo, hairBump };
}

function createBrushedMetalBump(maxAniso: number): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);
  for (let y = 0; y < size; y++) {
    const shade = 112 + ((y * 37) % 36);
    ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
    ctx.fillRect(0, y, size, 1);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.anisotropy = maxAniso;
  return tex;
}

/**
 * Builds a shared PBR kit of geometries, textures, and materials for a
 * Real-Life 3D Human Scientist Avatar with sculpted facial anatomy, layered hair,
 * open tailored lab coat, shirt/tie, pocket pens & ID badge, cryo backpack,
 * and articulated anatomical limbs grounded flush at `y = 0` facing canonical `-Z`.
 */
export function createScientistAvatarKit(options: ScientistAvatarKitOptions): ScientistAvatarKit {
  const maxAniso = options.maxAnisotropy ?? 1;
  const fabricBump = createProceduralFabricBump(maxAniso);
  const metalBump = createBrushedMetalBump(maxAniso);
  const skinTex = createRealisticSkinTextures(maxAniso);
  const hairTex = createHairStrandTexture(maxAniso);

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];
  if (fabricBump) textures.push(fabricBump);
  if (metalBump) textures.push(metalBump);
  if (skinTex) textures.push(skinTex.skinAlbedo, skinTex.skinRough);
  if (hairTex) textures.push(hairTex.hairAlbedo, hairTex.hairBump);

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  // --- Real-Life Calibrated PBR Materials ---
  const coatMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xf8fafc,
      roughness: 0.68,
      metalness: 0.02,
      sheen: 0.72,
      sheenColor: new THREE.Color(0xe0f2fe),
      sheenRoughness: 0.52,
      bumpMap: fabricBump,
      bumpScale: 0.014,
    })
  );
  const shirtMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x1e3a8a,
      roughness: 0.56,
      metalness: 0.06,
      sheen: 0.5,
      sheenColor: new THREE.Color(0x93c5fd),
      bumpMap: fabricBump,
      bumpScale: 0.011,
    })
  );
  const tieMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x0ea5e9,
      roughness: 0.32,
      metalness: 0.12,
      sheen: 0.65,
      sheenColor: new THREE.Color(0xbae6fd),
    })
  );
  const pantsMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x1e293b,
      roughness: 0.76,
      metalness: 0.05,
      sheen: 0.35,
      sheenColor: new THREE.Color(0x64748b),
      bumpMap: fabricBump,
      bumpScale: 0.016,
    })
  );
  const bootMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.34,
      metalness: 0.35,
      bumpMap: metalBump,
      bumpScale: 0.008,
    })
  );
  const soleMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.85,
      metalness: 0.1,
    })
  );
  const gloveMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x0284c7,
      roughness: 0.32,
      metalness: 0.08,
      clearcoat: 0.4,
    })
  );
  const skinMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: skinTex ? 0xffffff : 0xebb18b,
      map: skinTex?.skinAlbedo ?? null,
      roughnessMap: skinTex?.skinRough ?? null,
      roughness: 0.55,
      metalness: 0.0,
      sheen: 0.38,
      sheenColor: new THREE.Color(0xff9f8e),
      sheenRoughness: 0.58,
      clearcoat: 0.12,
      clearcoatRoughness: 0.62,
    })
  );
  const lipMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xc26e5c,
      roughness: 0.42,
      clearcoat: 0.25,
    })
  );
  const hairMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: hairTex ? 0xffffff : 0x2c160a,
      map: hairTex?.hairAlbedo ?? null,
      bumpMap: hairTex?.hairBump ?? fabricBump,
      bumpScale: 0.018,
      roughness: 0.62,
      metalness: 0.05,
      sheen: 0.48,
      sheenColor: new THREE.Color(0x9a653d),
      sheenRoughness: 0.45,
    })
  );
  const eyeWhiteMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xf8fafc,
      roughness: 0.08,
      clearcoat: 1.0,
    })
  );
  const irisMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x3b2314,
      roughness: 0.15,
      metalness: 0.08,
    })
  );
  const pupilMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x09090b,
      roughness: 0.05,
    })
  );
  const metalFrameMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.2,
      metalness: 0.92,
      bumpMap: metalBump,
      bumpScale: 0.006,
    })
  );
  const goggleLensMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x7dd3fc,
      emissive: 0x0284c7,
      emissiveIntensity: 0.18,
      transparent: true,
      opacity: 0.26,
      roughness: 0.04,
      metalness: 0.08,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  const gunMetalMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.24,
      metalness: 0.9,
      bumpMap: metalBump,
      bumpScale: 0.008,
    })
  );
  const plasmaCoilMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x67e8f9,
      emissive: 0x06b6d4,
      emissiveIntensity: 1.35,
      roughness: 0.12,
      metalness: 0.2,
    })
  );
  const accentCopperMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      roughness: 0.24,
      metalness: 0.88,
    })
  );
  const idBadgeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x0284c7,
      emissiveIntensity: 0.35,
      roughness: 0.25,
    })
  );
  const headbandMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xdc2626,
      emissive: 0x7f1d1d,
      emissiveIntensity: 0.28,
      roughness: 0.72,
      sheen: 0.65,
      sheenColor: new THREE.Color(0xfca5a5),
      bumpMap: fabricBump,
      bumpScale: 0.012,
    })
  );
  const muzzleMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xfef08a }));
  const contactShadowMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x020617,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    })
  );

  // --- Anatomically Realistic Shared Geometries ---
  const shadowGeo = trackGeo(new THREE.CircleGeometry(0.46, 18));

  // Anatomical Thigh (quadriceps + hamstrings taper)
  const thighGeo = trackGeo(
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.0, 0.04),
        new THREE.Vector2(0.092, 0.01),
        new THREE.Vector2(0.102, -0.09),
        new THREE.Vector2(0.086, -0.24),
        new THREE.Vector2(0.068, -0.34),
        new THREE.Vector2(0.0, -0.35),
      ],
      16
    )
  );
  const kneePadGeo = trackGeo(new THREE.SphereGeometry(0.072, 10, 8));

  // Anatomical Calf & Shin
  const shinGeo = trackGeo(
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.0, 0.02),
        new THREE.Vector2(0.07, 0.0),
        new THREE.Vector2(0.079, -0.11),
        new THREE.Vector2(0.06, -0.24),
        new THREE.Vector2(0.056, -0.3),
        new THREE.Vector2(0.0, -0.31),
      ],
      16
    )
  );
  const bootUpperGeo = trackGeo(new THREE.CapsuleGeometry(0.063, 0.1, 4, 10));
  const bootAnkleCuffGeo = trackGeo(new THREE.CylinderGeometry(0.068, 0.066, 0.045, 12));
  const bootLacePanelGeo = trackGeo(new THREE.BoxGeometry(0.046, 0.095, 0.025));
  const bootSoleGeo = trackGeo(new THREE.BoxGeometry(0.145, 0.052, 0.275));
  const bootHeelGeo = trackGeo(new THREE.BoxGeometry(0.14, 0.036, 0.09));
  const bootToeGeo = trackGeo(new THREE.SphereGeometry(0.068, 10, 8));

  // Tailored Open-Coat Outer Shell + Natural Human Torso Underlay
  const coatBackGeo = trackGeo(
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.0, -0.15),
        new THREE.Vector2(0.275, -0.15),
        new THREE.Vector2(0.242, -0.02),
        new THREE.Vector2(0.205, 0.12),
        new THREE.Vector2(0.248, 0.36),
        new THREE.Vector2(0.236, 0.49),
        new THREE.Vector2(0.105, 0.54),
        new THREE.Vector2(0.0, 0.54),
      ],
      18
    )
  );
  const shirtChestGeo = trackGeo(new THREE.CylinderGeometry(0.125, 0.1, 0.36, 12));
  const shirtCollarGeo = trackGeo(new THREE.TorusGeometry(0.09, 0.018, 6, 16));
  const tieGeo = trackGeo(new THREE.BoxGeometry(0.042, 0.24, 0.02));
  const pocketGeo = trackGeo(new THREE.BoxGeometry(0.072, 0.082, 0.015));
  const idBadgeGeo = trackGeo(new THREE.BoxGeometry(0.052, 0.036, 0.015));
  const penGeo = trackGeo(new THREE.CylinderGeometry(0.007, 0.007, 0.055, 6));
  const harnessStrapGeo = trackGeo(new THREE.BoxGeometry(0.044, 0.38, 0.155));
  const buttonGeo = trackGeo(new THREE.CylinderGeometry(0.012, 0.012, 0.01, 8));

  // Tailored Coat Lapels (Beveled Extrude)
  const lapelShape = new THREE.Shape();
  lapelShape.moveTo(0, 0);
  lapelShape.lineTo(0.068, 0.24);
  lapelShape.lineTo(0.018, 0.26);
  lapelShape.lineTo(-0.022, 0.02);
  lapelShape.closePath();
  const lapelGeo = trackGeo(
    new THREE.ExtrudeGeometry(lapelShape, {
      depth: 0.028,
      bevelEnabled: true,
      bevelThickness: 0.007,
      bevelSize: 0.007,
      bevelSegments: 2,
    })
  );

  // Leather Utility Belt, Metallic Buckle & Hip Reagent Vial
  const beltGeo = trackGeo(new THREE.CylinderGeometry(0.214, 0.218, 0.07, 16));
  const buckleGeo = trackGeo(new THREE.BoxGeometry(0.11, 0.08, 0.055));
  const hipVialGeo = trackGeo(new THREE.CapsuleGeometry(0.035, 0.085, 4, 8));

  // Pressurized Lab Cryo-Backpack
  const packPlateGeo = trackGeo(new THREE.BoxGeometry(0.3, 0.33, 0.095));
  const tankCoreGeo = trackGeo(new THREE.CylinderGeometry(0.052, 0.052, 0.25, 12));
  const tankCageGeo = trackGeo(new THREE.TorusGeometry(0.059, 0.009, 6, 16));
  const tankCapGeo = trackGeo(new THREE.CylinderGeometry(0.058, 0.058, 0.04, 12));
  const hoseCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.085, 0.24, 0.26),
    new THREE.Vector3(0.23, 0.2, 0.21),
    new THREE.Vector3(0.27, 0.28, 0.04),
    new THREE.Vector3(0.23, 0.38, -0.14),
  ]);
  const hoseGeo = trackGeo(new THREE.TubeGeometry(hoseCurve, 14, 0.02, 8, false));

  // Anatomical Shoulders, Sleeves, Elbows, Cuffs & Gloves/Hands
  const shoulderCapGeo = trackGeo(new THREE.SphereGeometry(0.088, 12, 10));
  const elbowJointGeo = trackGeo(new THREE.SphereGeometry(0.058, 10, 8));
  const upperArmGeo = trackGeo(new THREE.CapsuleGeometry(0.06, 0.17, 4, 10));
  const forearmGeo = trackGeo(new THREE.CapsuleGeometry(0.052, 0.15, 4, 10));
  const cuffGeo = trackGeo(new THREE.CylinderGeometry(0.056, 0.056, 0.03, 10));
  const palmGeo = trackGeo(new THREE.BoxGeometry(0.072, 0.072, 0.095));
  const thumbGeo = trackGeo(new THREE.CapsuleGeometry(0.017, 0.034, 4, 6));
  const fingerCurlGeo = trackGeo(new THREE.CapsuleGeometry(0.024, 0.042, 4, 6));

  // Real-Life Sculpted Human Head & Jawline (Lathe profile: neck base -> chin -> cheeks -> cranium)
  const neckGeo = trackGeo(
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.0, 0.0),
        new THREE.Vector2(0.086, 0.0),
        new THREE.Vector2(0.068, 0.07),
        new THREE.Vector2(0.072, 0.13),
        new THREE.Vector2(0.0, 0.13),
      ],
      14
    )
  );
  const sculptedHeadGeo = trackGeo(
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.0, 0.0), // chin bottom
        new THREE.Vector2(0.085, 0.015), // jawline
        new THREE.Vector2(0.132, 0.065), // lower cheek
        new THREE.Vector2(0.162, 0.13), // cheekbones
        new THREE.Vector2(0.168, 0.21), // temples
        new THREE.Vector2(0.154, 0.285), // upper forehead
        new THREE.Vector2(0.105, 0.34), // crown
        new THREE.Vector2(0.0, 0.355), // apex
      ],
      20
    )
  );
  const chinSculptGeo = trackGeo(new THREE.SphereGeometry(0.055, 10, 8));
  const cheekContourGeo = trackGeo(new THREE.SphereGeometry(0.046, 10, 8));
  const earGeo = trackGeo(new THREE.SphereGeometry(0.04, 8, 8));
  const noseBridgeGeo = trackGeo(new THREE.BoxGeometry(0.032, 0.072, 0.046));
  const noseTipGeo = trackGeo(new THREE.SphereGeometry(0.024, 8, 8));
  const lipGeo = trackGeo(new THREE.CapsuleGeometry(0.012, 0.042, 4, 8));
  const eyeScleraGeo = trackGeo(new THREE.SphereGeometry(0.031, 10, 8));
  const eyelidGeo = trackGeo(
    new THREE.SphereGeometry(0.034, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.48)
  );
  const irisGeo = trackGeo(new THREE.SphereGeometry(0.019, 8, 8));
  const pupilGeo = trackGeo(new THREE.SphereGeometry(0.01, 6, 6));
  const glintGeo = trackGeo(new THREE.SphereGeometry(0.0045, 6, 6));
  const browGeo = trackGeo(new THREE.BoxGeometry(0.06, 0.016, 0.022));

  // Fitted Natural Human Hair (Crown + Tapered Nape + Temple Sideburns + Soft Parted Fringe)
  const hairCrownGeo = trackGeo(
    new THREE.SphereGeometry(0.17, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.52)
  );
  const hairBackGeo = trackGeo(new THREE.SphereGeometry(0.156, 16, 12));
  const sideburnGeo = trackGeo(new THREE.BoxGeometry(0.022, 0.082, 0.048));
  const hairLockGeo = trackGeo(new THREE.CapsuleGeometry(0.024, 0.075, 4, 8));

  // Sleek Anatomical Polycarbonate Safety Glasses (Twin Rim Frames + Bridge + Side Temples)
  const goggleRimGeo = trackGeo(new THREE.TorusGeometry(0.044, 0.007, 8, 18));
  const goggleLensGeo = trackGeo(new THREE.CircleGeometry(0.041, 16));
  const goggleBridgeGeo = trackGeo(new THREE.BoxGeometry(0.036, 0.009, 0.014));
  const goggleTempleGeo = trackGeo(new THREE.BoxGeometry(0.008, 0.011, 0.17));

  // Contra Tactical Headband + Tapered Cloth Tails
  const headbandGeo = trackGeo(new THREE.TorusGeometry(0.162, 0.017, 8, 22));
  const headbandTailGeo = trackGeo(new THREE.BoxGeometry(0.026, 0.032, 0.14));

  // Multi-Part Plasma Reagent Carbine
  const stockGeo = trackGeo(new THREE.BoxGeometry(0.07, 0.12, 0.21));
  const receiverGeo = trackGeo(new THREE.BoxGeometry(0.095, 0.135, 0.35));
  const coreTubeGeo = trackGeo(new THREE.CapsuleGeometry(0.045, 0.21, 4, 10));
  const coolingRingGeo = trackGeo(new THREE.TorusGeometry(0.064, 0.013, 8, 16));
  const barrelGeo = trackGeo(new THREE.CylinderGeometry(0.028, 0.034, 0.31, 12));
  const sightRailGeo = trackGeo(new THREE.BoxGeometry(0.042, 0.046, 0.11));
  const muzzleGeo = trackGeo(new THREE.SphereGeometry(0.052, 8, 8));

  const createInstance = (instOpts?: { scale?: number; castShadow?: boolean }): ScientistAvatarInstance => {
    const scale = instOpts?.scale ?? 1.0;
    const castShadow = instOpts?.castShadow ?? false;

    const root = new THREE.Group();
    root.scale.setScalar(scale);

    // Grounded Contact Shadow
    const contactShadow = new THREE.Mesh(shadowGeo, contactShadowMat);
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = 0.015;
    root.add(contactShadow);

    const bodyPivot = new THREE.Group();
    root.add(bodyPivot);

    // --- Left & Right Articulated Legs ---
    const buildLeg = (side: -1 | 1) => {
      const hipPivot = new THREE.Group();
      hipPivot.position.set(side * 0.105, 0.71, 0);
      bodyPivot.add(hipPivot);

      const thigh = new THREE.Mesh(thighGeo, pantsMat);
      thigh.castShadow = castShadow;
      hipPivot.add(thigh);

      const kneePivot = new THREE.Group();
      kneePivot.position.set(0, -0.34, 0);
      hipPivot.add(kneePivot);

      const kneePad = new THREE.Mesh(kneePadGeo, bootMat);
      kneePad.position.set(0, 0, -0.035);
      kneePivot.add(kneePad);

      const shin = new THREE.Mesh(shinGeo, pantsMat);
      shin.castShadow = castShadow;
      kneePivot.add(shin);

      const bootAnkle = new THREE.Mesh(bootAnkleCuffGeo, bootMat);
      bootAnkle.position.set(0, -0.225, -0.005);
      kneePivot.add(bootAnkle);

      const bootUpper = new THREE.Mesh(bootUpperGeo, bootMat);
      bootUpper.position.set(0, -0.29, -0.02);
      bootUpper.rotation.x = Math.PI / 2;
      kneePivot.add(bootUpper);

      const bootLace = new THREE.Mesh(bootLacePanelGeo, soleMat);
      bootLace.position.set(0, -0.275, -0.072);
      bootLace.rotation.x = -0.35;
      kneePivot.add(bootLace);

      const bootSole = new THREE.Mesh(bootSoleGeo, soleMat);
      bootSole.position.set(0, -0.342, -0.055);
      kneePivot.add(bootSole);

      const bootHeel = new THREE.Mesh(bootHeelGeo, bootMat);
      bootHeel.position.set(0, -0.33, 0.032);
      kneePivot.add(bootHeel);

      const bootToe = new THREE.Mesh(bootToeGeo, bootMat);
      bootToe.scale.set(1.0, 0.72, 1.15);
      bootToe.position.set(0, -0.315, -0.125);
      kneePivot.add(bootToe);

      return { hipPivot, kneePivot };
    };

    const leftLeg = buildLeg(-1);
    const rightLeg = buildLeg(1);

    // --- Torso, Tailored Coat, Shirt & Tie, Pocket Pens, Belt & Cryo Pack ---
    const torsoPivot = new THREE.Group();
    torsoPivot.position.set(0, 0.7, 0);
    bodyPivot.add(torsoPivot);

    const labCoat = new THREE.Mesh(coatBackGeo, coatMat);
    labCoat.castShadow = castShadow;
    torsoPivot.add(labCoat);

    const shirtChest = new THREE.Mesh(shirtChestGeo, shirtMat);
    shirtChest.position.set(0, 0.34, -0.135);
    torsoPivot.add(shirtChest);

    const shirtCollar = new THREE.Mesh(shirtCollarGeo, coatMat);
    shirtCollar.rotation.x = Math.PI / 2 + 0.12;
    shirtCollar.position.set(0, 0.535, -0.015);
    torsoPivot.add(shirtCollar);

    const tie = new THREE.Mesh(tieGeo, tieMat);
    tie.position.set(0, 0.33, -0.238);
    torsoPivot.add(tie);

    for (const side of [-1, 1] as const) {
      const lapel = new THREE.Mesh(lapelGeo, coatMat);
      lapel.position.set(side * 0.09, 0.25, -0.205);
      lapel.rotation.y = side * 0.28;
      lapel.rotation.z = side * -0.18;
      torsoPivot.add(lapel);

      const harnessStrap = new THREE.Mesh(harnessStrapGeo, bootMat);
      harnessStrap.position.set(side * 0.145, 0.35, 0.055);
      torsoPivot.add(harnessStrap);
    }

    for (const by of [0.06, 0.18]) {
      const btn = new THREE.Mesh(buttonGeo, soleMat);
      btn.rotation.x = Math.PI / 2;
      btn.position.set(0.025, by, -0.228);
      torsoPivot.add(btn);
    }

    // Stitched Chest Pocket + Pens + Scientist ID Badge
    const pocket = new THREE.Mesh(pocketGeo, coatMat);
    pocket.position.set(-0.125, 0.31, -0.218);
    torsoPivot.add(pocket);

    const penCyan = new THREE.Mesh(penGeo, plasmaCoilMat);
    penCyan.position.set(-0.14, 0.35, -0.22);
    torsoPivot.add(penCyan);

    const penGold = new THREE.Mesh(penGeo, accentCopperMat);
    penGold.position.set(-0.115, 0.352, -0.22);
    torsoPivot.add(penGold);

    const idBadge = new THREE.Mesh(idBadgeGeo, idBadgeMat);
    idBadge.position.set(0.125, 0.32, -0.222);
    torsoPivot.add(idBadge);

    const belt = new THREE.Mesh(beltGeo, bootMat);
    belt.position.set(0, 0.13, 0);
    torsoPivot.add(belt);

    const buckle = new THREE.Mesh(buckleGeo, metalFrameMat);
    buckle.position.set(0, 0.13, -0.215);
    torsoPivot.add(buckle);

    const hipVial = new THREE.Mesh(hipVialGeo, plasmaCoilMat);
    hipVial.position.set(-0.22, 0.11, -0.05);
    hipVial.rotation.z = 0.15;
    torsoPivot.add(hipVial);

    // Cryo-Reagent Backpack with Ribbed Steel Protective Rings
    const packPlate = new THREE.Mesh(packPlateGeo, bootMat);
    packPlate.position.set(0, 0.31, 0.23);
    torsoPivot.add(packPlate);

    for (const side of [-1, 1] as const) {
      const tankCore = new THREE.Mesh(tankCoreGeo, plasmaCoilMat);
      tankCore.position.set(side * 0.08, 0.32, 0.288);
      torsoPivot.add(tankCore);

      for (const cy of [0.19, 0.45]) {
        const cap = new THREE.Mesh(tankCapGeo, metalFrameMat);
        cap.position.set(side * 0.08, cy, 0.288);
        torsoPivot.add(cap);
      }

      const midCage = new THREE.Mesh(tankCageGeo, metalFrameMat);
      midCage.rotation.x = Math.PI / 2;
      midCage.position.set(side * 0.08, 0.32, 0.288);
      torsoPivot.add(midCage);
    }

    const hose = new THREE.Mesh(hoseGeo, metalFrameMat);
    torsoPivot.add(hose);

    // --- Left Support Arm + Elbow + Gloved Hand ---
    const leftArmPivot = new THREE.Group();
    leftArmPivot.position.set(-0.238, 0.46, 0);
    torsoPivot.add(leftArmPivot);

    leftArmPivot.add(new THREE.Mesh(shoulderCapGeo, coatMat));

    const leftUpper = new THREE.Mesh(upperArmGeo, coatMat);
    leftUpper.position.set(0.02, -0.11, -0.09);
    leftUpper.rotation.x = 0.75;
    leftUpper.rotation.z = 0.32;
    leftArmPivot.add(leftUpper);

    const leftElbow = new THREE.Mesh(elbowJointGeo, coatMat);
    leftElbow.position.set(0.065, -0.18, -0.18);
    leftArmPivot.add(leftElbow);

    const leftFore = new THREE.Mesh(forearmGeo, coatMat);
    leftFore.position.set(0.14, -0.13, -0.24);
    leftFore.rotation.x = 1.28;
    leftFore.rotation.z = -0.68;
    leftArmPivot.add(leftFore);

    const leftCuff = new THREE.Mesh(cuffGeo, coatMat);
    leftCuff.position.set(0.22, -0.125, -0.3);
    leftCuff.rotation.z = Math.PI / 2;
    leftArmPivot.add(leftCuff);

    const leftPalm = new THREE.Mesh(palmGeo, gloveMat);
    leftPalm.position.set(0.265, -0.12, -0.335);
    leftArmPivot.add(leftPalm);

    const leftThumb = new THREE.Mesh(thumbGeo, gloveMat);
    leftThumb.rotation.x = 0.5;
    leftThumb.position.set(0.255, -0.085, -0.33);
    leftArmPivot.add(leftThumb);

    const leftFingers = new THREE.Mesh(fingerCurlGeo, gloveMat);
    leftFingers.rotation.z = Math.PI / 2;
    leftFingers.position.set(0.28, -0.11, -0.37);
    leftArmPivot.add(leftFingers);

    // --- Right Firing Arm + Elbow + Multi-Part Plasma Reagent Carbine ---
    const gunPivot = new THREE.Group();
    gunPivot.position.set(0.238, 0.45, -0.02);
    torsoPivot.add(gunPivot);

    gunPivot.add(new THREE.Mesh(shoulderCapGeo, coatMat));

    const rightUpper = new THREE.Mesh(upperArmGeo, coatMat);
    rightUpper.position.set(0.02, -0.12, -0.08);
    rightUpper.rotation.x = 0.85;
    gunPivot.add(rightUpper);

    const rightElbow = new THREE.Mesh(elbowJointGeo, coatMat);
    rightElbow.position.set(0.0, -0.185, -0.17);
    gunPivot.add(rightElbow);

    const rightFore = new THREE.Mesh(forearmGeo, coatMat);
    rightFore.position.set(-0.02, -0.13, -0.24);
    rightFore.rotation.x = 1.42;
    gunPivot.add(rightFore);

    const rightCuff = new THREE.Mesh(cuffGeo, coatMat);
    rightCuff.position.set(-0.02, -0.12, -0.3);
    rightCuff.rotation.x = Math.PI / 2;
    gunPivot.add(rightCuff);

    const rightPalm = new THREE.Mesh(palmGeo, gloveMat);
    rightPalm.position.set(-0.02, -0.11, -0.335);
    gunPivot.add(rightPalm);

    const rightThumb = new THREE.Mesh(thumbGeo, gloveMat);
    rightThumb.rotation.x = 0.45;
    rightThumb.position.set(-0.055, -0.08, -0.335);
    gunPivot.add(rightThumb);

    const rifleGroup = new THREE.Group();
    rifleGroup.position.set(-0.03, -0.07, -0.35);
    gunPivot.add(rifleGroup);

    const stock = new THREE.Mesh(stockGeo, bootMat);
    stock.position.set(0, -0.02, 0.14);
    rifleGroup.add(stock);

    const receiver = new THREE.Mesh(receiverGeo, gunMetalMat);
    receiver.castShadow = castShadow;
    rifleGroup.add(receiver);

    const plasmaCore = new THREE.Mesh(coreTubeGeo, plasmaCoilMat);
    plasmaCore.rotation.x = Math.PI / 2;
    plasmaCore.position.set(0, 0.02, -0.16);
    rifleGroup.add(plasmaCore);

    for (const cz of [-0.1, -0.2, -0.3]) {
      const ring = new THREE.Mesh(coolingRingGeo, accentCopperMat);
      ring.position.set(0, 0.02, cz);
      rifleGroup.add(ring);
    }

    const barrel = new THREE.Mesh(barrelGeo, gunMetalMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.02, -0.38);
    rifleGroup.add(barrel);

    const sight = new THREE.Mesh(sightRailGeo, plasmaCoilMat);
    sight.position.set(0, 0.095, -0.02);
    rifleGroup.add(sight);

    const muzzleGlow = new THREE.Mesh(muzzleGeo, muzzleMat);
    muzzleGlow.position.set(0, 0.02, -0.56);
    muzzleGlow.visible = false;
    rifleGroup.add(muzzleGlow);

    // --- Real-Life Sculpted Human Head, Facial Features, Layered Hair & Clear Goggles ---
    const headPivot = new THREE.Group();
    headPivot.position.set(0, 0.54, 0);
    torsoPivot.add(headPivot);

    const neck = new THREE.Mesh(neckGeo, skinMat);
    neck.position.set(0, 0.0, 0.01);
    headPivot.add(neck);

    // Sculpted anatomical cranium + jawline
    const cranium = new THREE.Mesh(sculptedHeadGeo, skinMat);
    cranium.position.set(0, 0.07, 0);
    cranium.scale.set(0.95, 1.0, 1.04);
    cranium.castShadow = castShadow;
    headPivot.add(cranium);

    const chin = new THREE.Mesh(chinSculptGeo, skinMat);
    chin.scale.set(1.05, 0.8, 1.0);
    chin.position.set(0, 0.115, -0.105);
    headPivot.add(chin);

    for (const side of [-1, 1] as const) {
      const cheek = new THREE.Mesh(cheekContourGeo, skinMat);
      cheek.scale.set(0.95, 0.82, 0.72);
      cheek.position.set(side * 0.082, 0.195, -0.122);
      headPivot.add(cheek);

      const ear = new THREE.Mesh(earGeo, skinMat);
      ear.scale.set(0.55, 1.15, 0.82);
      ear.position.set(side * 0.16, 0.23, 0.015);
      headPivot.add(ear);

      const sclera = new THREE.Mesh(eyeScleraGeo, eyeWhiteMat);
      sclera.position.set(side * 0.056, 0.245, -0.148);
      headPivot.add(sclera);

      const eyelid = new THREE.Mesh(eyelidGeo, skinMat);
      eyelid.rotation.x = -0.28;
      eyelid.position.set(side * 0.056, 0.251, -0.148);
      headPivot.add(eyelid);

      const iris = new THREE.Mesh(irisGeo, irisMat);
      iris.position.set(side * 0.056, 0.245, -0.168);
      headPivot.add(iris);

      const pupil = new THREE.Mesh(pupilGeo, pupilMat);
      pupil.position.set(side * 0.056, 0.245, -0.178);
      headPivot.add(pupil);

      const corneaGlint = new THREE.Mesh(glintGeo, eyeWhiteMat);
      corneaGlint.position.set(side * 0.056 + 0.008, 0.252, -0.184);
      headPivot.add(corneaGlint);

      const brow = new THREE.Mesh(browGeo, hairMat);
      brow.position.set(side * 0.058, 0.292, -0.155);
      brow.rotation.z = side * -0.09;
      headPivot.add(brow);
    }

    const noseBridge = new THREE.Mesh(noseBridgeGeo, skinMat);
    noseBridge.rotation.x = -0.22;
    noseBridge.position.set(0, 0.215, -0.168);
    headPivot.add(noseBridge);

    const noseTip = new THREE.Mesh(noseTipGeo, skinMat);
    noseTip.position.set(0, 0.188, -0.186);
    headPivot.add(noseTip);

    const upperLip = new THREE.Mesh(lipGeo, lipMat);
    upperLip.rotation.z = Math.PI / 2;
    upperLip.position.set(0, 0.15, -0.156);
    headPivot.add(upperLip);

    const lowerLip = new THREE.Mesh(lipGeo, lipMat);
    lowerLip.scale.set(0.85, 0.85, 0.9);
    lowerLip.rotation.z = Math.PI / 2;
    lowerLip.position.set(0, 0.136, -0.152);
    headPivot.add(lowerLip);

    // Fitted Sculpted Human Hair (tilted slightly back to reveal natural hairline & forehead)
    const hairCrown = new THREE.Mesh(hairCrownGeo, hairMat);
    hairCrown.scale.set(0.95, 0.96, 1.05);
    hairCrown.rotation.x = 0.24;
    hairCrown.position.set(0, 0.265, 0.026);
    headPivot.add(hairCrown);

    const hairBack = new THREE.Mesh(hairBackGeo, hairMat);
    hairBack.scale.set(0.9, 0.88, 0.64);
    hairBack.position.set(0, 0.228, 0.086);
    headPivot.add(hairBack);

    for (const side of [-1, 1] as const) {
      const sideburn = new THREE.Mesh(sideburnGeo, hairMat);
      sideburn.position.set(side * 0.146, 0.242, -0.012);
      headPivot.add(sideburn);
    }

    // Soft contoured forehead hair sweep (flush against hairline, no cap-like overhang)
    for (const [lx, rx, rz] of [
      [-0.042, 0.08, 1.38],
      [0.038, 0.06, 1.22],
    ] as const) {
      const lock = new THREE.Mesh(hairLockGeo, hairMat);
      lock.rotation.set(rx, 0, rz);
      lock.position.set(lx, 0.352, -0.082);
      headPivot.add(lock);
    }

    // Sleek Transparent Lab Safety Glasses (clear human eyes & brows clearly visible)
    for (const side of [-1, 1] as const) {
      const rim = new THREE.Mesh(goggleRimGeo, metalFrameMat);
      rim.scale.set(1.18, 0.84, 0.8);
      rim.position.set(side * 0.058, 0.246, -0.172);
      headPivot.add(rim);

      const lens = new THREE.Mesh(goggleLensGeo, goggleLensMat);
      lens.scale.set(1.14, 0.8, 1);
      lens.position.set(side * 0.058, 0.246, -0.173);
      headPivot.add(lens);

      const temple = new THREE.Mesh(goggleTempleGeo, metalFrameMat);
      temple.position.set(side * 0.122, 0.252, -0.082);
      temple.rotation.y = side * -0.12;
      headPivot.add(temple);
    }

    const goggleBridge = new THREE.Mesh(goggleBridgeGeo, metalFrameMat);
    goggleBridge.position.set(0, 0.252, -0.174);
    headPivot.add(goggleBridge);

    // Optional Contra Headband + Tapered Cloth Tails
    let headbandTails: THREE.Group | null = null;
    if (options.variant === 'contra') {
      const headband = new THREE.Mesh(headbandGeo, headbandMat);
      headband.scale.set(0.95, 1.03, 1.04);
      headband.rotation.x = Math.PI / 2 + 0.16;
      headband.position.set(0, 0.33, 0.01);
      headPivot.add(headband);

      headbandTails = new THREE.Group();
      headbandTails.position.set(0, 0.31, 0.165);
      headPivot.add(headbandTails);

      const t1 = new THREE.Mesh(headbandTailGeo, headbandMat);
      t1.position.set(-0.028, -0.03, 0.068);
      t1.rotation.set(-0.52, -0.22, 0);
      headbandTails.add(t1);

      const t2 = new THREE.Mesh(headbandTailGeo, headbandMat);
      t2.position.set(0.028, -0.05, 0.062);
      t2.rotation.set(-0.68, 0.18, 0);
      headbandTails.add(t2);
    }

    return {
      root,
      bodyPivot,
      torsoPivot,
      headPivot,
      leftHipPivot: leftLeg.hipPivot,
      leftKneePivot: leftLeg.kneePivot,
      rightHipPivot: rightLeg.hipPivot,
      rightKneePivot: rightLeg.kneePivot,
      leftArmPivot,
      gunPivot,
      rifleGroup,
      muzzleGlow,
      headbandTails,
    };
  };

  const dispose = () => {
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
    textures.forEach((t) => t.dispose());
  };

  return { createInstance, dispose };
}

/**
 * Animates articulated hips, knees, crouch stance, breathing, 8-way rifle aim,
 * recoil kickback, and fluttering Contra headband cloth.
 */
export function updateScientistAvatarPose(
  inst: ScientistAvatarInstance,
  pose: ScientistPoseInput
): void {
  const s = Math.max(0, Math.min(1, pose.speedFactor));
  const stride = Math.sin(pose.walkPhase) * 0.62 * s;
  const oppStride = -stride;

  if (pose.crouch) {
    inst.bodyPivot.position.y = -0.28;
    inst.leftHipPivot.rotation.x = 0.72;
    inst.leftKneePivot.rotation.x = -1.25;
    inst.rightHipPivot.rotation.x = -0.32;
    inst.rightKneePivot.rotation.x = -0.95;
    inst.torsoPivot.rotation.x = -0.24;
  } else {
    const bounce = Math.abs(Math.sin(pose.walkPhase)) * 0.045 * s;
    inst.bodyPivot.position.y = bounce;
    inst.leftHipPivot.rotation.x = stride;
    inst.rightHipPivot.rotation.x = oppStride;
    inst.leftKneePivot.rotation.x = -Math.max(0, Math.sin(pose.walkPhase)) * 0.65 * s;
    inst.rightKneePivot.rotation.x = -Math.max(0, -Math.sin(pose.walkPhase)) * 0.65 * s;
    inst.torsoPivot.rotation.x = -0.06 * s + Math.sin(pose.elapsed * 3.2) * 0.018;
  }

  inst.torsoPivot.rotation.y = Math.cos(pose.walkPhase) * 0.05 * s;
  inst.headPivot.rotation.y = -inst.torsoPivot.rotation.y * 0.6;
  inst.headPivot.rotation.x = -inst.torsoPivot.rotation.x * 0.5;

  const clampedPitch = Math.max(-1.45, Math.min(1.45, pose.aimPitch));
  inst.gunPivot.rotation.x = clampedPitch;
  inst.leftArmPivot.rotation.x = clampedPitch * 0.72;

  const kick = Math.max(0, Math.min(1, pose.recoil));
  inst.rifleGroup.position.z = -0.35 + kick * 0.075;
  inst.muzzleGlow.visible = kick > 0.45;
  inst.muzzleGlow.scale.setScalar(0.85 + kick * 0.65);

  if (inst.headbandTails) {
    inst.headbandTails.rotation.x = 0.25 * s + Math.sin(pose.elapsed * 13) * (0.1 + 0.18 * s);
    inst.headbandTails.rotation.y = Math.cos(pose.elapsed * 9) * 0.14;
  }
}
