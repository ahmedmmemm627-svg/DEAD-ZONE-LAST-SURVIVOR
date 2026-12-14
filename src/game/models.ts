import * as THREE from 'three';
import { ProceduralTextureSet } from './textures';
import { SkinId, SOLDIER_SKINS, WeaponId } from './types';

export interface SoldierRig {
  root: THREE.Group;
  pelvis: THREE.Group;
  torso: THREE.Group;
  headGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  leftShin: THREE.Group;
  rightLeg: THREE.Group;
  rightShin: THREE.Group;
  weaponMount: THREE.Group;
  muzzlePoint: THREE.Object3D;
  muzzleFlash: THREE.Mesh;
  hitMeshes: THREE.Object3D[];
  headHitMesh: THREE.Object3D;
  weaponMeshes: Record<WeaponId, THREE.Group>;
  clothMat: THREE.MeshStandardMaterial;
  secondaryMat: THREE.MeshStandardMaterial;
  armorMat: THREE.MeshStandardMaterial;
  helmetMat: THREE.MeshStandardMaterial;
  visorMat: THREE.MeshStandardMaterial;
  applySkin: (skinId: SkinId) => void;
  setWeapon: (weaponId: WeaponId) => void;
}

export interface AnimationParams {
  speedNormalized: number; // 0..1.4
  isCrouching: boolean;
  isAiming: boolean;
  isGrounded: boolean;
  recoilAmount: number;
  aimPitch: number;
  walkPhase: number;
}

function createWeaponModel(id: WeaponId): THREE.Group {
  const g = new THREE.Group();
  const gunMetal = new THREE.MeshStandardMaterial({
    color: 0x22262b,
    roughness: 0.35,
    metalness: 0.85,
  });
  const polymer = new THREE.MeshStandardMaterial({
    color: 0x15171a,
    roughness: 0.72,
    metalness: 0.15,
  });
  const opticLens = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.6,
    roughness: 0.15,
    metalness: 0.4,
  });

  if (id === 'assault') {
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 0.42), gunMetal);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.02, 0.38, 8), gunMetal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.02, 0.38);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.11, 0.24), polymer);
    stock.position.set(0, -0.01, -0.3);
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.18, 0.075), polymer);
    mag.position.set(0, -0.13, 0.08);
    mag.rotation.x = 0.18;
    const scope = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.055, 0.14), gunMetal);
    scope.position.set(0, 0.085, 0.02);
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.02, 8), opticLens);
    lens.rotation.x = Math.PI / 2;
    lens.position.set(0, 0.085, 0.095);
    g.add(receiver, barrel, stock, mag, scope, lens);
  } else if (id === 'smg') {
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.11, 0.3), gunMetal);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.22, 8), polymer);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.015, 0.25);
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.22, 0.05), gunMetal);
    mag.position.set(0, -0.15, 0.06);
    mag.rotation.x = -0.1;
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.1, 0.05), polymer);
    grip.position.set(0, -0.08, -0.08);
    g.add(receiver, barrel, mag, grip);
  } else if (id === 'shotgun') {
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.11, 0.45), gunMetal);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.026, 0.52, 8), gunMetal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.025, 0.44);
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.42, 8), polymer);
    tube.rotation.x = Math.PI / 2;
    tube.position.set(0, -0.02, 0.38);
    const pump = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 0.18), polymer);
    pump.position.set(0, -0.02, 0.36);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.11, 0.26), polymer);
    stock.position.set(0, -0.02, -0.32);
    g.add(receiver, barrel, tube, pump, stock);
  } else {
    // Sniper SR-25
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 0.52), gunMetal);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.02, 0.62, 8), gunMetal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.02, 0.54);
    const silencer = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.22, 10), polymer);
    silencer.rotation.x = Math.PI / 2;
    silencer.position.set(0, 0.02, 0.85);
    const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.024, 0.3, 10), gunMetal);
    scope.rotation.x = Math.PI / 2;
    scope.position.set(0, 0.1, 0.06);
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.02, 10), opticLens);
    lens.rotation.x = Math.PI / 2;
    lens.position.set(0, 0.1, 0.21);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.12, 0.28), polymer);
    stock.position.set(0, -0.01, -0.36);
    g.add(receiver, barrel, silencer, scope, lens, stock);
  }

  g.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      obj.castShadow = true;
    }
  });
  return g;
}

export function createSoldierRig(
  textures: ProceduralTextureSet,
  initialSkin: SkinId = 'desert_ops',
  isEnemy = false,
  enemyVariant: 'rifleman' | 'scout' | 'heavy' = 'rifleman'
): SoldierRig {
  const skin = SOLDIER_SKINS[initialSkin];

  const clothMat = new THREE.MeshStandardMaterial({
    map: textures.camoClothMap,
    color: isEnemy ? (enemyVariant === 'heavy' ? 0x3b2727 : enemyVariant === 'scout' ? 0x3a3f34 : 0x3b3532) : skin.primaryColor,
    roughness: 0.86,
    metalness: 0.04,
  });

  const secondaryMat = new THREE.MeshStandardMaterial({
    color: isEnemy ? 0x1e1b1b : skin.secondaryColor,
    roughness: 0.82,
    metalness: 0.08,
  });

  const armorMat = new THREE.MeshStandardMaterial({
    color: isEnemy ? (enemyVariant === 'heavy' ? 0x5c1f1f : 0x26292e) : skin.armorColor,
    roughness: 0.52,
    metalness: 0.38,
  });

  const helmetMat = new THREE.MeshStandardMaterial({
    color: isEnemy ? 0x202226 : skin.helmetColor,
    roughness: 0.48,
    metalness: 0.35,
  });

  const visorMat = new THREE.MeshStandardMaterial({
    color: isEnemy ? 0xef4444 : skin.visorColor,
    emissive: isEnemy ? 0xdc2626 : skin.visorColor,
    emissiveIntensity: isEnemy ? 0.75 : 0.45,
    roughness: 0.18,
    metalness: 0.75,
  });

  const bootMat = new THREE.MeshStandardMaterial({
    color: 0x171717,
    roughness: 0.88,
    metalness: 0.1,
  });

  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xc69878,
    roughness: 0.72,
    metalness: 0.02,
  });

  const root = new THREE.Group();
  const scaleFactor = isEnemy && enemyVariant === 'heavy' ? 1.14 : 1.0;
  root.scale.setScalar(scaleFactor);

  // Soft radial contact shadow flush with ground
  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.15, 1.15),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadowMap,
      transparent: true,
      depthWrite: false,
      opacity: 0.55,
    })
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.02;
  root.add(contactShadow);

  const pelvis = new THREE.Group();
  pelvis.position.set(0, 0.94, 0);
  root.add(pelvis);

  // Waist belt + tactical holster
  const hipMesh = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.16, 0.24), secondaryMat);
  hipMesh.castShadow = true;
  pelvis.add(hipMesh);

  // Torso group
  const torso = new THREE.Group();
  torso.position.set(0, 0.08, 0);
  pelvis.add(torso);

  const chestCloth = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.48, 0.24), clothMat);
  chestCloth.position.y = 0.24;
  chestCloth.castShadow = true;
  torso.add(chestCloth);

  // Tactical plate carrier vest + ammo pouches
  const plateCarrier = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.38, 0.28), armorMat);
  plateCarrier.position.y = 0.25;
  plateCarrier.castShadow = true;
  torso.add(plateCarrier);

  const pouch1 = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.12, 0.06), secondaryMat);
  pouch1.position.set(-0.09, 0.15, 0.16);
  const pouch2 = pouch1.clone();
  pouch2.position.set(0.09, 0.15, 0.16);
  torso.add(pouch1, pouch2);

  // Backpack & radio antenna
  const backpack = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.34, 0.14), secondaryMat);
  backpack.position.set(0, 0.26, -0.19);
  backpack.castShadow = true;
  torso.add(backpack);

  const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.012, 0.36, 6), bootMat);
  antenna.position.set(0.1, 0.56, -0.2);
  torso.add(antenna);

  // Heavy pauldrons for heavy enemies
  if (isEnemy && enemyVariant === 'heavy') {
    const pLeft = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.18, 0.24), armorMat);
    pLeft.position.set(-0.27, 0.42, 0);
    const pRight = pLeft.clone();
    pRight.position.x = 0.27;
    torso.add(pLeft, pRight);
  }

  // Head + Helmet + Tactical Visor
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.54, 0);
  torso.add(headGroup);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.1, 8), skinMat);
  neck.position.y = 0.02;
  headGroup.add(neck);

  const headSphere = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.22, 0.22), skinMat);
  headSphere.position.y = 0.15;
  headSphere.castShadow = true;
  headGroup.add(headSphere);

  // Balaclava / face mask
  const mask = new THREE.Mesh(new THREE.BoxGeometry(0.215, 0.11, 0.225), secondaryMat);
  mask.position.y = 0.1;
  headGroup.add(mask);

  // Ballistic Helmet
  const helmet = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.14, 0.26), helmetMat);
  helmet.position.set(0, 0.23, -0.01);
  helmet.castShadow = true;
  headGroup.add(helmet);

  // Goggles / Visor
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.055, 0.05), visorMat);
  visor.position.set(0, 0.17, 0.11);
  headGroup.add(visor);

  // Arms
  const buildArm = (side: -1 | 1) => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.26, 0.44, 0);
    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.28, 0.12), clothMat);
    upper.position.y = -0.12;
    upper.castShadow = true;
    const elbow = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.26, 0.115), secondaryMat);
    elbow.position.set(0, -0.36, 0.06);
    elbow.rotation.x = -0.55;
    elbow.castShadow = true;
    const glove = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 0.09), bootMat);
    glove.position.set(0, -0.47, 0.15);
    arm.add(upper, elbow, glove);
    torso.add(arm);
    return arm;
  };

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  // Weapon mount attached to torso/right shoulder so aim alignment is crisp
  const weaponMount = new THREE.Group();
  weaponMount.position.set(0.18, 0.28, 0.26);
  torso.add(weaponMount);

  const weaponMeshes: Record<WeaponId, THREE.Group> = {
    assault: createWeaponModel('assault'),
    smg: createWeaponModel('smg'),
    shotgun: createWeaponModel('shotgun'),
    sniper: createWeaponModel('sniper'),
  };
  Object.values(weaponMeshes).forEach((wm) => {
    wm.visible = false;
    weaponMount.add(wm);
  });
  weaponMeshes.assault.visible = true;

  const muzzlePoint = new THREE.Object3D();
  muzzlePoint.position.set(0, 0.02, 0.62);
  weaponMount.add(muzzlePoint);

  const muzzleFlash = new THREE.Mesh(
    new THREE.SphereGeometry(0.09, 6, 6),
    new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.9 })
  );
  muzzleFlash.position.copy(muzzlePoint.position);
  muzzleFlash.scale.set(1, 1, 2.2);
  muzzleFlash.visible = false;
  weaponMount.add(muzzleFlash);

  // Legs (pivot at hip, shin pivots at knee)
  const buildLeg = (side: -1 | 1): [THREE.Group, THREE.Group] => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.11, -0.02, 0);
    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.44, 0.16), clothMat);
    thigh.position.y = -0.22;
    thigh.castShadow = true;
    leg.add(thigh);

    const kneePad = new THREE.Mesh(new THREE.BoxGeometry(0.155, 0.1, 0.175), armorMat);
    kneePad.position.set(0, -0.44, 0.01);
    leg.add(kneePad);

    const shin = new THREE.Group();
    shin.position.set(0, -0.44, 0);
    const calf = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.4, 0.14), secondaryMat);
    calf.position.y = -0.2;
    calf.castShadow = true;
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 0.23), bootMat);
    boot.position.set(0, -0.42, 0.04);
    boot.castShadow = true;
    shin.add(calf, boot);
    leg.add(shin);

    pelvis.add(leg);
    return [leg, shin];
  };

  const [leftLeg, leftShin] = buildLeg(-1);
  const [rightLeg, rightShin] = buildLeg(1);

  const hitMeshes = [chestCloth, plateCarrier, hipMesh, leftLeg, rightLeg];

  const applySkin = (skinId: SkinId) => {
    const s = SOLDIER_SKINS[skinId];
    clothMat.color.setHex(s.primaryColor);
    secondaryMat.color.setHex(s.secondaryColor);
    armorMat.color.setHex(s.armorColor);
    helmetMat.color.setHex(s.helmetColor);
    visorMat.color.setHex(s.visorColor);
    visorMat.emissive.setHex(s.visorColor);
  };

  const setWeapon = (weaponId: WeaponId) => {
    (Object.keys(weaponMeshes) as WeaponId[]).forEach((k) => {
      weaponMeshes[k].visible = k === weaponId;
    });
    const zOffset = weaponId === 'sniper' ? 0.96 : weaponId === 'shotgun' ? 0.72 : weaponId === 'smg' ? 0.4 : 0.6;
    muzzlePoint.position.set(0, 0.02, zOffset);
    muzzleFlash.position.copy(muzzlePoint.position);
  };

  return {
    root,
    pelvis,
    torso,
    headGroup,
    leftArm,
    rightArm,
    leftLeg,
    leftShin,
    rightLeg,
    rightShin,
    weaponMount,
    muzzlePoint,
    muzzleFlash,
    hitMeshes,
    headHitMesh: headSphere,
    weaponMeshes,
    clothMat,
    secondaryMat,
    armorMat,
    helmetMat,
    visorMat,
    applySkin,
    setWeapon,
  };
}

export function animateSoldierRig(rig: SoldierRig, p: AnimationParams, dt: number): void {
  const dampRate = 14;
  const moveAmt = Math.min(1.3, p.speedNormalized);
  const targetPelvisY = p.isCrouching ? 0.66 : 0.94 + Math.abs(Math.sin(p.walkPhase * 2)) * 0.035 * Math.min(1, moveAmt);
  rig.pelvis.position.y = THREE.MathUtils.damp(rig.pelvis.position.y, targetPelvisY, dampRate, dt);

  if (!p.isGrounded) {
    // Airborne jump pose
    rig.leftLeg.rotation.x = THREE.MathUtils.damp(rig.leftLeg.rotation.x, -0.45, 12, dt);
    rig.leftShin.rotation.x = THREE.MathUtils.damp(rig.leftShin.rotation.x, 0.75, 12, dt);
    rig.rightLeg.rotation.x = THREE.MathUtils.damp(rig.rightLeg.rotation.x, 0.25, 12, dt);
    rig.rightShin.rotation.x = THREE.MathUtils.damp(rig.rightShin.rotation.x, 0.35, 12, dt);
  } else if (moveAmt > 0.05) {
    const stride = Math.sin(p.walkPhase) * 0.62 * Math.min(1.15, moveAmt);
    const kneeL = Math.max(0, -Math.cos(p.walkPhase)) * 0.75 * Math.min(1, moveAmt);
    const kneeR = Math.max(0, Math.cos(p.walkPhase)) * 0.75 * Math.min(1, moveAmt);
    const crouchBias = p.isCrouching ? -0.45 : 0;

    rig.leftLeg.rotation.x = THREE.MathUtils.damp(rig.leftLeg.rotation.x, stride + crouchBias, dampRate, dt);
    rig.rightLeg.rotation.x = THREE.MathUtils.damp(rig.rightLeg.rotation.x, -stride + crouchBias, dampRate, dt);
    rig.leftShin.rotation.x = THREE.MathUtils.damp(rig.leftShin.rotation.x, kneeL + (p.isCrouching ? 0.75 : 0.08), dampRate, dt);
    rig.rightShin.rotation.x = THREE.MathUtils.damp(rig.rightShin.rotation.x, kneeR + (p.isCrouching ? 0.75 : 0.08), dampRate, dt);
  } else {
    // Idle or crouched idle
    const legIdle = p.isCrouching ? -0.55 : 0.04;
    const kneeIdle = p.isCrouching ? 0.95 : 0.06;
    rig.leftLeg.rotation.x = THREE.MathUtils.damp(rig.leftLeg.rotation.x, legIdle, dampRate, dt);
    rig.rightLeg.rotation.x = THREE.MathUtils.damp(rig.rightLeg.rotation.x, -legIdle * 0.5, dampRate, dt);
    rig.leftShin.rotation.x = THREE.MathUtils.damp(rig.leftShin.rotation.x, kneeIdle, dampRate, dt);
    rig.rightShin.rotation.x = THREE.MathUtils.damp(rig.rightShin.rotation.x, kneeIdle, dampRate, dt);
  }

  // Torso forward lean & breathing
  const breath = Math.sin(performance.now() * 0.0025) * 0.015;
  const targetLean = p.isCrouching ? 0.22 : moveAmt > 0.9 ? 0.16 : 0.03;
  rig.torso.rotation.x = THREE.MathUtils.damp(rig.torso.rotation.x, targetLean + breath, 12, dt);

  // Aiming arms & weapon mount
  const aimPitchClamped = THREE.MathUtils.clamp(p.aimPitch, -0.6, 0.6);
  const recoilLift = p.recoilAmount * 2.2;
  const targetWeaponX = p.isAiming ? 0.08 : 0.18;
  const targetWeaponY = p.isAiming ? 0.36 : 0.28;
  rig.weaponMount.position.x = THREE.MathUtils.damp(rig.weaponMount.position.x, targetWeaponX, 16, dt);
  rig.weaponMount.position.y = THREE.MathUtils.damp(rig.weaponMount.position.y, targetWeaponY, 16, dt);
  rig.weaponMount.position.z = THREE.MathUtils.damp(rig.weaponMount.position.z, 0.26 - p.recoilAmount * 0.8, 22, dt);
  rig.weaponMount.rotation.x = THREE.MathUtils.damp(rig.weaponMount.rotation.x, -aimPitchClamped - recoilLift, 18, dt);

  rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, -0.95 - aimPitchClamped - recoilLift, 16, dt);
  rig.rightArm.rotation.y = THREE.MathUtils.damp(rig.rightArm.rotation.y, 0.22, 16, dt);
  rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, -1.05 - aimPitchClamped - recoilLift * 0.7, 16, dt);
  rig.leftArm.rotation.y = THREE.MathUtils.damp(rig.leftArm.rotation.y, -0.42, 16, dt);

  rig.headGroup.rotation.x = THREE.MathUtils.damp(rig.headGroup.rotation.x, -aimPitchClamped * 0.65, 14, dt);
}
