import * as THREE from 'three';
import { ProceduralTextureSet } from './textures';

export interface BoxCollider {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
}

export interface WalkableSurface {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  getHeight: (x: number, z: number) => number;
}

export interface CoverNode {
  id: number;
  position: THREE.Vector3;
  wallNormal: THREE.Vector3;
}

export interface MapBuildResult {
  group: THREE.Group;
  colliders: BoxCollider[];
  raycastMeshes: THREE.Object3D[];
  walkableSurfaces: WalkableSurface[];
  coverNodes: CoverNode[];
  patrolPoints: THREE.Vector3[];
  enemySpawns: THREE.Vector3[];
  intelSpots: THREE.Vector3[];
  jammerSpots: THREE.Vector3[];
  extractionPoint: THREE.Vector3;
  sniperTowerPos: THREE.Vector3;
  sniperTargetSpawns: THREE.Vector3[];
  pickupSpots: { position: THREE.Vector3; type: 'health' | 'ammo' }[];
  getGroundHeightAt: (x: number, z: number, currentY?: number) => number;
  getZoneNameAr: (x: number, z: number) => string;
}

export const MAP_HALF_BOUND = 54;

export function buildDeadZoneMap(textures: ProceduralTextureSet): MapBuildResult {
  const group = new THREE.Group();
  const colliders: BoxCollider[] = [];
  const raycastMeshes: THREE.Object3D[] = [];
  const walkableSurfaces: WalkableSurface[] = [];
  const coverNodes: CoverNode[] = [];
  let coverId = 1;

  // Shared PBR Materials (varied roughness/metalness for realism)
  const matAsphalt = new THREE.MeshStandardMaterial({
    map: textures.asphaltMap,
    bumpMap: textures.asphaltBump,
    bumpScale: 0.05,
    roughness: 0.88,
    metalness: 0.05,
  });

  const matSandGround = new THREE.MeshStandardMaterial({
    map: textures.sandDirtMap,
    roughness: 0.96,
    metalness: 0.0,
  });

  const matConcrete = new THREE.MeshStandardMaterial({
    map: textures.concreteMap,
    bumpMap: textures.concreteBump,
    bumpScale: 0.04,
    roughness: 0.85,
    metalness: 0.04,
  });

  const matDarkConcrete = new THREE.MeshStandardMaterial({
    map: textures.concreteMap,
    bumpMap: textures.concreteBump,
    bumpScale: 0.04,
    color: 0x525654,
    roughness: 0.9,
    metalness: 0.05,
  });

  const matSteel = new THREE.MeshStandardMaterial({
    map: textures.metalPlateMap,
    color: 0x5f666d,
    roughness: 0.42,
    metalness: 0.78,
  });

  const matDarkSteel = new THREE.MeshStandardMaterial({
    color: 0x2a2e33,
    roughness: 0.38,
    metalness: 0.85,
  });

  const matRustSteel = new THREE.MeshStandardMaterial({
    color: 0x5a3a2b,
    roughness: 0.72,
    metalness: 0.52,
  });

  const matCrate = new THREE.MeshStandardMaterial({
    map: textures.crateWoodMap,
    roughness: 0.82,
    metalness: 0.08,
  });

  const matSandbag = new THREE.MeshStandardMaterial({
    color: 0x9b8b6c,
    roughness: 0.94,
    metalness: 0.0,
  });

  const matHazard = new THREE.MeshStandardMaterial({
    map: textures.hazardStripeMap,
    roughness: 0.6,
    metalness: 0.2,
  });

  const matContainerRed = new THREE.MeshStandardMaterial({
    map: textures.containerRedMap,
    bumpMap: textures.containerBump,
    bumpScale: 0.06,
    roughness: 0.58,
    metalness: 0.45,
  });

  const matContainerBlue = new THREE.MeshStandardMaterial({
    map: textures.containerBlueMap,
    bumpMap: textures.containerBump,
    bumpScale: 0.06,
    roughness: 0.58,
    metalness: 0.45,
  });

  const matContainerOlive = new THREE.MeshStandardMaterial({
    map: textures.containerOliveMap,
    bumpMap: textures.containerBump,
    bumpScale: 0.06,
    roughness: 0.62,
    metalness: 0.4,
  });

  const matRock = new THREE.MeshStandardMaterial({
    color: 0x5a5246,
    roughness: 0.94,
    metalness: 0.02,
    flatShading: true,
  });

  const matSearchlightGlass = new THREE.MeshStandardMaterial({
    color: 0xfff3c4,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.85,
    roughness: 0.15,
    metalness: 0.2,
  });

  const addStaticBox = (
    w: number,
    h: number,
    d: number,
    x: number,
    yCenter: number,
    z: number,
    mat: THREE.Material,
    collide = true,
    castShadow = true,
    receiveShadow = true
  ): THREE.Mesh => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, yCenter, z);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = receiveShadow;
    group.add(mesh);
    if (collide) {
      colliders.push({
        minX: x - w / 2,
        maxX: x + w / 2,
        minY: yCenter - h / 2,
        maxY: yCenter + h / 2,
        minZ: z - d / 2,
        maxZ: z + d / 2,
      });
      raycastMeshes.push(mesh);
    }
    return mesh;
  };

  const addCoverPair = (x: number, z: number, nx: number, nz: number) => {
    coverNodes.push({
      id: coverId++,
      position: new THREE.Vector3(x, 0, z),
      wallNormal: new THREE.Vector3(nx, 0, nz).normalize(),
    });
  };

  // =========================================================================
  // 0. TERRAIN & CENTRAL COURTYARD SURFACE (No void edges!)
  // =========================================================================
  const outerGround = new THREE.Mesh(new THREE.PlaneGeometry(340, 340), matSandGround);
  outerGround.rotation.x = -Math.PI / 2;
  outerGround.position.y = -0.02;
  outerGround.receiveShadow = true;
  group.add(outerGround);
  raycastMeshes.push(outerGround);

  // Inner paved military compound pad (112x112m)
  const compoundPad = new THREE.Mesh(new THREE.PlaneGeometry(112, 112), matAsphalt);
  compoundPad.rotation.x = -Math.PI / 2;
  compoundPad.position.y = 0;
  compoundPad.receiveShadow = true;
  group.add(compoundPad);
  raycastMeshes.push(compoundPad);

  // Helipad decal in the central open plaza (offset +0.025 on Y to prevent Z-fighting)
  const helipadMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(16, 16),
    new THREE.MeshStandardMaterial({
      map: textures.helipadMap,
      transparent: true,
      roughness: 0.85,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  helipadMesh.rotation.x = -Math.PI / 2;
  helipadMesh.position.set(0, 0.025, 0);
  helipadMesh.receiveShadow = true;
  group.add(helipadMesh);

  // =========================================================================
  // 1. ABANDONED MILITARY BASE PERIMETER, GATEHOUSE & RADAR STATION
  // =========================================================================
  // Perimeter blast walls with guard gate opening on South (-10..10) & outer rock ridges
  const wallH = 3.4;
  // North wall
  addStaticBox(112, wallH, 1.2, 0, wallH / 2, -56, matDarkConcrete);
  // South walls (with main gate opening at x: -8..8)
  addStaticBox(48, wallH, 1.2, -32, wallH / 2, 56, matDarkConcrete);
  addStaticBox(48, wallH, 1.2, 32, wallH / 2, 56, matDarkConcrete);
  // West & East walls
  addStaticBox(1.2, wallH, 112, -56, wallH / 2, 0, matDarkConcrete);
  addStaticBox(1.2, wallH, 112, 56, wallH / 2, 0, matDarkConcrete);

  // Guard Gatehouse & Boom Barrier at South Entrance (x: -10, z: 52)
  const buildGatehouse = (gx: number, gz: number) => {
    const g = new THREE.Group();
    g.position.set(gx, 0, gz);
    // Base concrete plinth
    const base = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.25, 4.4), matDarkConcrete);
    base.position.y = 0.125;
    base.receiveShadow = true;
    g.add(base);
    // Booth walls
    const walls = new THREE.Mesh(new THREE.BoxGeometry(4.4, 2.7, 3.6), matConcrete);
    walls.position.y = 1.6;
    walls.castShadow = true;
    walls.receiveShadow = true;
    g.add(walls);
    // Roof overhang + hazard trim
    const roof = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.35, 4.6), matDarkSteel);
    roof.position.y = 3.1;
    roof.castShadow = true;
    g.add(roof);
    const trim = new THREE.Mesh(new THREE.BoxGeometry(5.45, 0.18, 4.65), matHazard);
    trim.position.y = 2.95;
    g.add(trim);
    // Boom gate arm
    const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.3, 0.5), matHazard);
    pylon.position.set(3.2, 0.65, 1.2);
    g.add(pylon);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 7.5, 10), matHazard);
    arm.rotation.z = Math.PI / 2 - 0.18;
    arm.position.set(6.8, 1.7, 1.2);
    arm.castShadow = true;
    g.add(arm);
    group.add(g);

    colliders.push({
      minX: gx - 2.4,
      maxX: gx + 2.4,
      minY: 0,
      maxY: 3.3,
      minZ: gz - 2.0,
      maxZ: gz + 2.0,
    });
    raycastMeshes.push(walls, roof);
  };
  buildGatehouse(-11, 52);

  // Military Comms & Radar Station (South-West Quadrant: x: -40, z: 24)
  const buildRadarStation = (rx: number, rz: number) => {
    const rGroup = new THREE.Group();
    rGroup.position.set(rx, 0, rz);
    // Concrete bunker pad
    const pad = new THREE.Mesh(new THREE.BoxGeometry(10, 0.4, 10), matDarkConcrete);
    pad.position.y = 0.2;
    pad.receiveShadow = true;
    rGroup.add(pad);
    // Comms shelter container
    const shelter = new THREE.Mesh(new THREE.BoxGeometry(5.5, 2.8, 4.2), matContainerOlive);
    shelter.position.set(-1.5, 1.8, 0);
    shelter.castShadow = true;
    shelter.receiveShadow = true;
    rGroup.add(shelter);
    // Steel lattice tower mast
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.45, 7.5, 8), matSteel);
    mast.position.set(2.5, 4.15, -1.5);
    mast.castShadow = true;
    rGroup.add(mast);
    // Parabolic radar dish (LatheGeometry!)
    const dishPts = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.8, 0.18),
      new THREE.Vector2(1.4, 0.55),
      new THREE.Vector2(1.65, 0.9),
    ];
    const dish = new THREE.Mesh(new THREE.LatheGeometry(dishPts, 18), matSteel);
    dish.position.set(2.5, 7.8, -1.5);
    dish.rotation.x = Math.PI / 3;
    dish.rotation.z = -Math.PI / 6;
    dish.castShadow = true;
    rGroup.add(dish);
    // Feed horn accent
    const horn = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, 1.1, 8), matDarkSteel);
    horn.position.set(2.9, 8.2, -0.9);
    horn.rotation.x = Math.PI / 3;
    rGroup.add(horn);

    group.add(rGroup);
    colliders.push({
      minX: rx - 4.4,
      maxX: rx + 1.4,
      minY: 0,
      maxY: 3.3,
      minZ: rz - 2.2,
      maxZ: rz + 2.2,
    });
    raycastMeshes.push(shelter, pad);
    addCoverPair(rx + 2.6, rz + 2.2, 0, -1);
    addCoverPair(rx - 5.4, rz, 1, 0);
  };
  buildRadarStation(-36, 26);

  // =========================================================================
  // 2. LARGE WAREHOUSE (مستودع كبير - North-West: x: -42..-16, z: -42..-16)
  // =========================================================================
  const buildWarehouse = () => {
    const wx = -29;
    const wz = -30;
    const width = 24;
    const depth = 22;
    const wallHeight = 6.2;

    // Warehouse concrete slab
    addStaticBox(width, 0.16, depth, wx, 0.08, wz, matConcrete, false, false, true);

    // North solid back wall
    addStaticBox(width, wallHeight, 0.6, wx, wallHeight / 2, wz - depth / 2, matConcrete);
    // West solid wall
    addStaticBox(0.6, wallHeight, depth, wx - width / 2, wallHeight / 2, wz, matConcrete);
    // South wall with 8m wide central loading bay doorway
    addStaticBox(7.5, wallHeight, 0.6, wx - 8.25, wallHeight / 2, wz + depth / 2, matConcrete);
    addStaticBox(7.5, wallHeight, 0.6, wx + 8.25, wallHeight / 2, wz + depth / 2, matConcrete);
    addStaticBox(9, 1.6, 0.7, wx, wallHeight - 0.8, wz + depth / 2, matHazard, false, true, true);
    // East wall with 6m doorway facing central yard / admin building
    addStaticBox(0.6, wallHeight, 7.5, wx + width / 2, wallHeight / 2, wz - 7.25, matConcrete);
    addStaticBox(0.6, wallHeight, 7.5, wx + width / 2, wallHeight / 2, wz + 7.25, matConcrete);
    addStaticBox(0.7, 1.6, 7.2, wx + width / 2, wallHeight - 0.8, wz, matHazard, false, true, true);

    // Steel structural trusses & pitched roof panels
    const roofGroup = new THREE.Group();
    const leftSlope = new THREE.Mesh(new THREE.BoxGeometry(13.2, 0.25, depth + 1.2), matRustSteel);
    leftSlope.position.set(wx - 6.1, wallHeight + 1.15, wz);
    leftSlope.rotation.z = 0.18;
    leftSlope.castShadow = true;
    leftSlope.receiveShadow = true;
    roofGroup.add(leftSlope);

    const rightSlope = new THREE.Mesh(new THREE.BoxGeometry(13.2, 0.25, depth + 1.2), matRustSteel);
    rightSlope.position.set(wx + 6.1, wallHeight + 1.15, wz);
    rightSlope.rotation.z = -0.18;
    rightSlope.castShadow = true;
    rightSlope.receiveShadow = true;
    roofGroup.add(rightSlope);

    // Steel beams
    for (let zOff = -8; zOff <= 8; zOff += 8) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(width - 0.5, 0.32, 0.32), matDarkSteel);
      beam.position.set(wx, wallHeight - 0.2, wz + zOff);
      roofGroup.add(beam);
    }
    group.add(roofGroup);

    // Interior cargo crates & fuel drum clusters for indoor tactical cover
    addStaticBox(2.4, 2.0, 2.4, wx - 5.5, 1.0, wz - 4.5, matCrate);
    addStaticBox(2.2, 1.7, 2.2, wx - 3.1, 0.85, wz - 4.5, matCrate);
    addStaticBox(2.4, 2.2, 2.4, wx + 4.5, 1.1, wz - 5.0, matCrate);
    addStaticBox(2.0, 1.6, 3.2, wx + 1.5, 0.8, wz + 2.5, matCrate);
    addCoverPair(wx - 4.5, wz - 2.5, 0, 1);
    addCoverPair(wx + 1.5, wz + 0.2, 0, -1);
    addCoverPair(wx + 4.5, wz - 2.8, 0, 1);
    addCoverPair(wx - 6, wz + 13.5, 0, 1);

    // Fuel barrels
    const barrelGeo = new THREE.CylinderGeometry(0.45, 0.45, 1.25, 14);
    for (const [bx, bz] of [
      [wx - 8.5, wz + 4.5],
      [wx - 7.4, wz + 4.8],
      [wx + 8.5, wz - 4.2],
    ]) {
      const barrel = new THREE.Mesh(barrelGeo, matContainerRed);
      barrel.position.set(bx, 0.625, bz);
      barrel.castShadow = true;
      barrel.receiveShadow = true;
      group.add(barrel);
      colliders.push({
        minX: bx - 0.5,
        maxX: bx + 0.5,
        minY: 0,
        maxY: 1.3,
        minZ: bz - 0.5,
        maxZ: bz + 0.5,
      });
      raycastMeshes.push(barrel);
    }
  };
  buildWarehouse();

  // =========================================================================
  // 3. TWO-STORY ADMINISTRATIVE BUILDING (مبنى إداري من طابقين)
  //    North-East Quadrant: x: 18..40, z: -40..-18, walkable 2nd floor + stairs!
  // =========================================================================
  const buildAdminBuilding = () => {
    const ax = 29;
    const az = -29;
    const w = 18;
    const d = 18;
    const floor1H = 3.6;
    const floor2H = 3.4;

    // Ground floor slab
    addStaticBox(w, 0.16, d, ax, 0.08, az, matConcrete, false, false, true);

    // Ground floor walls (open doorways on West and South)
    // North wall solid
    addStaticBox(w, floor1H, 0.55, ax, floor1H / 2, az - d / 2, matConcrete);
    // East wall solid
    addStaticBox(0.55, floor1H, d, ax + w / 2, floor1H / 2, az, matConcrete);
    // South wall with 4.5m doorway
    addStaticBox(6.75, floor1H, 0.55, ax - 5.625, floor1H / 2, az + d / 2, matConcrete);
    addStaticBox(6.75, floor1H, 0.55, ax + 5.625, floor1H / 2, az + d / 2, matConcrete);
    // West wall with 4.5m doorway
    addStaticBox(0.55, floor1H, 6.75, ax - w / 2, floor1H / 2, az - 5.625, matConcrete);
    addStaticBox(0.55, floor1H, 6.75, ax - w / 2, floor1H / 2, az + 5.625, matConcrete);

    // Interior office desk/partition
    addStaticBox(4.2, 1.3, 0.9, ax + 2.5, 0.65, az - 2.0, matCrate);
    addCoverPair(ax + 2.5, az - 0.5, 0, 1);

    // 2nd Floor Deck (Walkable slab at y = 3.6!)
    addStaticBox(w + 1.2, 0.35, d + 1.2, ax, floor1H - 0.175, az, matDarkConcrete, false, true, true);
    walkableSurfaces.push({
      minX: ax - w / 2 - 0.5,
      maxX: ax + w / 2 + 0.5,
      minZ: az - d / 2 - 0.5,
      maxZ: az + d / 2 + 0.5,
      getHeight: () => floor1H,
    });

    // 2nd Floor half-walls / tactical parapet around balcony (leaves opening on West-South for stairs)
    const paraH = 1.15;
    const paraY = floor1H + paraH / 2;
    // North 2nd-story full wall with window gaps
    addStaticBox(w, floor2H, 0.45, ax, floor1H + floor2H / 2, az - d / 2, matConcrete);
    // East 2nd-story parapet
    addStaticBox(0.45, paraH, d, ax + w / 2, paraY, az, matConcrete);
    // South 2nd-story parapet (with gap at West corner for stair landing)
    addStaticBox(12.5, paraH, 0.45, ax + 2.75, paraY, az + d / 2, matConcrete);
    // West 2nd-story parapet (leaving 4.2m stair entry near az + 5)
    addStaticBox(0.45, paraH, 12.5, ax - w / 2, paraY, az - 2.75, matConcrete);

    // 2nd Floor corner pillars + Partial Overhang Roof (tactical shade + silhouette)
    for (const [px, pz] of [
      [ax - w / 2 + 0.4, az - d / 2 + 0.4],
      [ax + w / 2 - 0.4, az - d / 2 + 0.4],
      [ax + w / 2 - 0.4, az + d / 2 - 0.4],
      [ax - w / 2 + 0.4, az + d / 2 - 0.4],
    ]) {
      addStaticBox(0.55, floor2H, 0.55, px, floor1H + floor2H / 2, pz, matDarkSteel);
    }
    // Roof covering northern 65% of 2nd floor
    const roof = new THREE.Mesh(new THREE.BoxGeometry(w + 1.4, 0.35, 11.5), matDarkSteel);
    roof.position.set(ax, floor1H + floor2H + 0.15, az - 3.2);
    roof.castShadow = true;
    roof.receiveShadow = true;
    group.add(roof);
    raycastMeshes.push(roof);

    // Exterior Walkable Staircase along the South-West side (x: 13..20, z: -19..-15)
    // Ascends from x = 13 (y = 0) up to x = 20.5 (y = 3.6) -> enters 2nd floor South-West gap!
    const stairStartX = 12.2;
    const stairEndX = 20.2;
    const stairZ = -19.2;
    const stairWidth = 3.2;
    const steps = 12;
    for (let i = 0; i < steps; i++) {
      const t = (i + 1) / steps;
      const sx = THREE.MathUtils.lerp(stairStartX, stairEndX, t);
      const sy = t * floor1H;
      const stepMesh = new THREE.Mesh(
        new THREE.BoxGeometry((stairEndX - stairStartX) / steps + 0.15, 0.28, stairWidth),
        matConcrete
      );
      stepMesh.position.set(sx, sy - 0.14, stairZ);
      stepMesh.castShadow = true;
      stepMesh.receiveShadow = true;
      group.add(stepMesh);
      raycastMeshes.push(stepMesh);
    }
    // Landing platform connecting stairs to 2nd floor
    addStaticBox(3.4, 0.3, 3.6, 20.8, floor1H - 0.15, stairZ, matDarkConcrete, false, true, true);
    walkableSurfaces.push({
      minX: 19.2,
      maxX: 22.8,
      minZ: stairZ - 1.9,
      maxZ: stairZ + 1.9,
      getHeight: () => floor1H,
    });
    // Smooth ramp surface for player & AI walking
    walkableSurfaces.push({
      minX: stairStartX - 0.4,
      maxX: stairEndX + 0.2,
      minZ: stairZ - stairWidth / 2,
      maxZ: stairZ + stairWidth / 2,
      getHeight: (x: number) => {
        const t = THREE.MathUtils.clamp((x - stairStartX) / (stairEndX - stairStartX), 0, 1);
        return t * floor1H;
      },
    });
    // Outer stair railing
    addStaticBox(8.4, 0.9, 0.16, (stairStartX + stairEndX) / 2, floor1H * 0.5 + 0.6, stairZ + stairWidth / 2, matDarkSteel, false);

    addCoverPair(ax - 11.2, az + 2, -1, 0);
    addCoverPair(ax, az + 11.2, 0, 1);
  };
  buildAdminBuilding();

  // =========================================================================
  // 4. SHIPPING CONTAINER YARD (منطقة حاويات شحن - South-East Quadrant)
  // =========================================================================
  const addShippingContainer = (
    x: number,
    yBase: number,
    z: number,
    lengthZ: number,
    mat: THREE.Material,
    rotated90 = false
  ) => {
    const w = rotated90 ? lengthZ : 2.8;
    const d = rotated90 ? 2.8 : lengthZ;
    const h = 2.9;

    const cGroup = new THREE.Group();
    cGroup.position.set(x, yBase, z);

    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    body.position.y = h / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    cGroup.add(body);

    // Corner steel framing posts for composite multi-part realism
    const frameGeo = new THREE.BoxGeometry(0.18, h + 0.06, 0.18);
    for (const sx of [-w / 2 + 0.08, w / 2 - 0.08]) {
      for (const sz of [-d / 2 + 0.08, d / 2 - 0.08]) {
        const post = new THREE.Mesh(frameGeo, matDarkSteel);
        post.position.set(sx, h / 2, sz);
        cGroup.add(post);
      }
    }

    // Roof ribs
    const topCap = new THREE.Mesh(new THREE.BoxGeometry(w + 0.06, 0.12, d + 0.06), matDarkSteel);
    topCap.position.y = h;
    cGroup.add(topCap);

    group.add(cGroup);

    colliders.push({
      minX: x - w / 2,
      maxX: x + w / 2,
      minY: yBase,
      maxY: yBase + h,
      minZ: z - d / 2,
      maxZ: z + d / 2,
    });
    raycastMeshes.push(body);
  };

  // Yard containers (creating tight flanking corridors & multi-level verticality)
  addShippingContainer(20, 0, 16, 7.5, matContainerRed, true);
  addShippingContainer(34, 0, 15, 7.5, matContainerBlue, false);
  addShippingContainer(34, 2.9, 15, 7.5, matContainerOlive, false); // Stacked!
  addShippingContainer(23, 0, 27, 8.0, matContainerOlive, false);
  addShippingContainer(36, 0, 30, 8.0, matContainerRed, true);
  addShippingContainer(16, 0, 36, 7.5, matContainerBlue, true);
  addShippingContainer(44, 0, 22, 8.5, matContainerOlive, false);

  // Container yard cover nodes
  addCoverPair(20, 12.8, 0, -1);
  addCoverPair(20, 19.2, 0, 1);
  addCoverPair(26.2, 27, 1, 0);
  addCoverPair(30.8, 15, -1, 0);
  addCoverPair(36, 26.8, 0, -1);

  // =========================================================================
  // 5. CENTRAL OPEN COURTYARD (ساحة مفتوحة في منتصف الخريطة)
  //    Wrecked Armored Vehicle + Concrete Jersey Barriers + Sandbag Rings
  // =========================================================================
  const buildWreckedAPC = (vx: number, vz: number) => {
    const apc = new THREE.Group();
    apc.position.set(vx, 0, vz);
    apc.rotation.y = -0.42;

    // 4 heavy tires
    const wheelGeo = new THREE.CylinderGeometry(0.58, 0.58, 0.45, 14);
    wheelGeo.rotateZ(Math.PI / 2);
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x1a1c1e, roughness: 0.9, metalness: 0.05 });
    for (const [wx, wz] of [
      [-1.35, -1.6],
      [1.35, -1.6],
      [-1.35, 1.6],
      [1.35, 1.6],
    ]) {
      const wheel = new THREE.Mesh(wheelGeo, tireMat);
      wheel.position.set(wx, 0.58, wz);
      wheel.castShadow = true;
      apc.add(wheel);
    }

    // Armored hull
    const hull = new THREE.Mesh(new THREE.BoxGeometry(2.5, 1.15, 4.9), matRustSteel);
    hull.position.set(0, 1.05, 0);
    hull.castShadow = true;
    hull.receiveShadow = true;
    apc.add(hull);

    // Sloped glacis cab
    const cab = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.72, 2.2), matContainerOlive);
    cab.position.set(0, 1.85, -0.3);
    cab.castShadow = true;
    apc.add(cab);

    // Turret + broken gun barrel
    const turret = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.9, 0.55, 8), matDarkSteel);
    turret.position.set(0, 2.42, -0.2);
    turret.castShadow = true;
    apc.add(turret);

    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 2.3, 10), matDarkSteel);
    barrel.rotation.x = Math.PI / 2 - 0.15;
    barrel.position.set(0, 2.45, 1.15);
    apc.add(barrel);

    group.add(apc);
    colliders.push({
      minX: vx - 2.3,
      maxX: vx + 2.3,
      minY: 0,
      maxY: 2.3,
      minZ: vz - 2.4,
      maxZ: vz + 2.4,
    });
    raycastMeshes.push(hull, cab);
    addCoverPair(vx - 3.2, vz, -1, 0);
    addCoverPair(vx + 3.2, vz, 1, 0);
  };
  buildWreckedAPC(-2.5, -2.0);

  // Jersey Barriers & Sandbag Bunkers around central plaza
  const addBarrier = (x: number, z: number, rotY = 0) => {
    const bGroup = new THREE.Group();
    bGroup.position.set(x, 0, z);
    bGroup.rotation.y = rotY;
    const base = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.45, 0.9), matDarkConcrete);
    base.position.y = 0.225;
    base.castShadow = true;
    base.receiveShadow = true;
    bGroup.add(base);
    const top = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.85, 0.45), matConcrete);
    top.position.y = 0.85;
    top.castShadow = true;
    top.receiveShadow = true;
    bGroup.add(top);
    group.add(bGroup);

    const isEastWest = Math.abs(Math.sin(rotY)) < 0.5;
    const hw = isEastWest ? 1.8 : 0.5;
    const hd = isEastWest ? 0.5 : 1.8;
    colliders.push({
      minX: x - hw,
      maxX: x + hw,
      minY: 0,
      maxY: 1.35,
      minZ: z - hd,
      maxZ: z + hd,
    });
    raycastMeshes.push(base, top);

    if (isEastWest) {
      addCoverPair(x, z - 1.3, 0, -1);
      addCoverPair(x, z + 1.3, 0, 1);
    } else {
      addCoverPair(x - 1.3, z, -1, 0);
      addCoverPair(x + 1.3, z, 1, 0);
    }
  };

  addBarrier(8.5, 4.5, Math.PI / 2);
  addBarrier(-10.5, 6.5, 0);
  addBarrier(4.0, -11.5, 0);
  addBarrier(-6.5, 14.5, 0);
  addBarrier(14.5, -3.5, Math.PI / 2);
  addBarrier(-18.5, -6.5, Math.PI / 2);

  // Sandbag Bunker Emplacement in West Plaza
  const addSandbagWall = (x: number, z: number, width: number, rotY = 0) => {
    const sGroup = new THREE.Group();
    sGroup.position.set(x, 0, z);
    sGroup.rotation.y = rotY;
    const bagGeo = new THREE.BoxGeometry(0.95, 0.34, 0.55);
    const cols = Math.max(2, Math.floor(width / 0.95));
    for (let row = 0; row < 3; row++) {
      for (let c = 0; c < cols; c++) {
        const bag = new THREE.Mesh(bagGeo, matSandbag);
        bag.position.set((c - (cols - 1) / 2) * 0.92 + (row % 2) * 0.15, 0.17 + row * 0.32, 0);
        bag.castShadow = true;
        bag.receiveShadow = true;
        sGroup.add(bag);
        if (row === 1 && c === 0) raycastMeshes.push(bag);
      }
    }
    group.add(sGroup);
    const isEW = Math.abs(Math.sin(rotY)) < 0.5;
    colliders.push({
      minX: x - (isEW ? width / 2 : 0.45),
      maxX: x + (isEW ? width / 2 : 0.45),
      minY: 0,
      maxY: 1.1,
      minZ: z - (isEW ? 0.45 : width / 2),
      maxZ: z + (isEW ? 0.45 : width / 2),
    });
  };
  addSandbagWall(-16, 14, 5.2, 0.3);
  addSandbagWall(9, 25, 4.6, -0.2);

  // =========================================================================
  // 6. FOUR CORNER WATCHTOWERS (أبراج مراقبة)
  // =========================================================================
  const buildWatchtower = (tx: number, tz: number) => {
    const tower = new THREE.Group();
    tower.position.set(tx, 0, tz);

    const legH = 7.2;
    const spread = 1.65;
    const legGeo = new THREE.CylinderGeometry(0.14, 0.18, legH, 8);
    for (const [lx, lz] of [
      [-spread, -spread],
      [spread, -spread],
      [-spread, spread],
      [spread, spread],
    ]) {
      const leg = new THREE.Mesh(legGeo, matDarkSteel);
      leg.position.set(lx, legH / 2, lz);
      leg.castShadow = true;
      tower.add(leg);
    }

    // Horizontal cross-bars
    for (const hLevel of [2.4, 4.8]) {
      const bar1 = new THREE.Mesh(new THREE.BoxGeometry(spread * 2.1, 0.16, 0.16), matSteel);
      bar1.position.set(0, hLevel, spread);
      const bar2 = bar1.clone();
      bar2.position.set(0, hLevel, -spread);
      const bar3 = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, spread * 2.1), matSteel);
      bar3.position.set(spread, hLevel, 0);
      const bar4 = bar3.clone();
      bar4.position.set(-spread, hLevel, 0);
      tower.add(bar1, bar2, bar3, bar4);
    }

    // Elevated Guard Deck
    const deck = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.3, 4.4), matCrate);
    deck.position.y = legH;
    deck.castShadow = true;
    deck.receiveShadow = true;
    tower.add(deck);

    // Guard cabin half-walls
    const railH = 1.1;
    const r1 = new THREE.Mesh(new THREE.BoxGeometry(4.4, railH, 0.18), matContainerOlive);
    r1.position.set(0, legH + railH / 2, 2.1);
    const r2 = r1.clone();
    r2.position.set(0, legH + railH / 2, -2.1);
    const r3 = new THREE.Mesh(new THREE.BoxGeometry(0.18, railH, 4.4), matContainerOlive);
    r3.position.set(2.1, legH + railH / 2, 0);
    const r4 = r3.clone();
    r4.position.set(-2.1, legH + railH / 2, 0);
    tower.add(r1, r2, r3, r4);

    // Pitched watchtower roof + searchlight housing
    const roof = new THREE.Mesh(new THREE.ConeGeometry(3.4, 1.4, 4), matRustSteel);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = legH + 3.2;
    roof.castShadow = true;
    tower.add(roof);

    for (const [cx, cz] of [
      [-1.9, -1.9],
      [1.9, -1.9],
      [-1.9, 1.9],
      [1.9, 1.9],
    ]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.4, 0.18), matDarkSteel);
      post.position.set(cx, legH + 1.3, cz);
      tower.add(post);
    }

    // Searchlight pointing toward center
    const lightHousing = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.22, 0.5, 10), matDarkSteel);
    lightHousing.position.set(0, legH + 1.2, 0);
    lightHousing.lookAt(-tx, 0, -tz);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.24, 10), matSearchlightGlass);
    lens.position.set(0, 0, 0.26);
    lightHousing.add(lens);
    tower.add(lightHousing);

    group.add(tower);
    colliders.push({
      minX: tx - 2.0,
      maxX: tx + 2.0,
      minY: 0,
      maxY: legH + 3,
      minZ: tz - 2.0,
      maxZ: tz + 2.0,
    });
    raycastMeshes.push(deck, r1, r2, r3, r4);
  };

  buildWatchtower(-46, -46);
  buildWatchtower(46, -46);
  buildWatchtower(-46, 46);
  buildWatchtower(46, 46);

  // =========================================================================
  // 6b. HIGH SNIPER OVERWATCH TOWER (برج القناص العالي - South Gate Overlook)
  // =========================================================================
  const sniperTowerX = 8;
  const sniperTowerZ = 48;
  const sniperDeckY = 10.8;
  const buildHighSniperTower = (tx: number, tz: number, deckY: number) => {
    const tower = new THREE.Group();
    tower.position.set(tx, 0, tz);

    const spread = 2.0;
    const legGeo = new THREE.CylinderGeometry(0.16, 0.22, deckY, 8);
    for (const [lx, lz] of [
      [-spread, -spread],
      [spread, -spread],
      [-spread, spread],
      [spread, spread],
    ]) {
      const leg = new THREE.Mesh(legGeo, matDarkSteel);
      leg.position.set(lx, deckY / 2, lz);
      leg.castShadow = true;
      tower.add(leg);
    }

    for (const hLevel of [2.7, 5.4, 8.1]) {
      const bar1 = new THREE.Mesh(new THREE.BoxGeometry(spread * 2.1, 0.16, 0.16), matSteel);
      bar1.position.set(0, hLevel, spread);
      const bar2 = bar1.clone();
      bar2.position.set(0, hLevel, -spread);
      const bar3 = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, spread * 2.1), matSteel);
      bar3.position.set(spread, hLevel, 0);
      const bar4 = bar3.clone();
      bar4.position.set(-spread, hLevel, 0);
      tower.add(bar1, bar2, bar3, bar4);
    }

    // Elevated Sniper Platform Deck (4.8m x 4.8m)
    const deck = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.3, 4.8), matDarkConcrete);
    deck.position.y = deckY;
    deck.castShadow = true;
    deck.receiveShadow = true;
    tower.add(deck);

    // Low protective curb + slim open guard rail so steep downward sniper shots never clip
    const railH = 0.45;
    const railY = deckY + 0.15 + railH / 2;
    const rN = new THREE.Mesh(new THREE.BoxGeometry(4.8, railH, 0.16), matContainerOlive);
    rN.position.set(0, railY, -2.31);
    const rS = rN.clone();
    rS.position.set(0, railY, 2.31);
    const rE = new THREE.Mesh(new THREE.BoxGeometry(0.16, railH, 4.8), matContainerOlive);
    rE.position.set(2.31, railY, 0);
    const rW = rE.clone();
    rW.position.set(-2.31, railY, 0);
    tower.add(rN, rS, rE, rW);

    // Corner roof pillars + high canopy
    for (const [cx, cz] of [
      [-2.15, -2.15],
      [2.15, -2.15],
      [-2.15, 2.15],
      [2.15, 2.15],
    ]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.15, 2.9, 0.15), matDarkSteel);
      post.position.set(cx, deckY + 1.6, cz);
      tower.add(post);
    }
    const roof = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.22, 5.2), matRustSteel);
    roof.position.y = deckY + 3.15;
    roof.castShadow = true;
    tower.add(roof);

    group.add(tower);

    // Ground-level column collider below deck
    colliders.push({
      minX: tx - 2.2,
      maxX: tx + 2.2,
      minY: 0,
      maxY: deckY,
      minZ: tz - 2.2,
      maxZ: tz + 2.2,
    });
    // Platform perimeter railing colliders so player stays safely on top
    colliders.push(
      { minX: tx - 2.5, maxX: tx + 2.5, minY: deckY, maxY: deckY + 2.4, minZ: tz - 2.5, maxZ: tz - 2.15 },
      { minX: tx - 2.5, maxX: tx + 2.5, minY: deckY, maxY: deckY + 2.4, minZ: tz + 2.15, maxZ: tz + 2.5 },
      { minX: tx - 2.5, maxX: tx - 2.15, minY: deckY, maxY: deckY + 2.4, minZ: tz - 2.5, maxZ: tz + 2.5 },
      { minX: tx + 2.15, maxX: tx + 2.5, minY: deckY, maxY: deckY + 2.4, minZ: tz - 2.5, maxZ: tz + 2.5 }
    );
    walkableSurfaces.push({
      minX: tx - 2.35,
      maxX: tx + 2.35,
      minZ: tz - 2.35,
      maxZ: tz + 2.35,
      getHeight: () => deckY + 0.15,
    });
    raycastMeshes.push(deck, roof);
  };
  buildHighSniperTower(sniperTowerX, sniperTowerZ, sniperDeckY);

  // =========================================================================
  // 7. NATURAL OUTDOOR PERIMETER (Rocks & Instanced Dead Scrub Trees beyond walls)
  // =========================================================================
  const rockGeo = new THREE.DodecahedronGeometry(1, 0);
  const rockCount = 46;
  const rockInst = new THREE.InstancedMesh(rockGeo, matRock, rockCount);
  const dummy = new THREE.Object3D();
  const colorTmp = new THREE.Color();

  for (let i = 0; i < rockCount; i++) {
    const angle = (i / rockCount) * Math.PI * 2 + (i % 3) * 0.12;
    const dist = 66 + (i % 7) * 9.5;
    dummy.position.set(Math.cos(angle) * dist, 0.6, Math.sin(angle) * dist);
    dummy.rotation.set(i * 0.5, i * 1.1, 0);
    const s = 2.0 + (i % 5) * 1.1;
    dummy.scale.set(s * 1.3, s * 0.75, s);
    dummy.updateMatrix();
    rockInst.setMatrixAt(i, dummy.matrix);
    colorTmp.setHex(0x5c5347).offsetHSL(0, 0, ((i % 4) - 1.5) * 0.03);
    rockInst.setColorAt(i, colorTmp);
  }
  rockInst.instanceMatrix.needsUpdate = true;
  if (rockInst.instanceColor) rockInst.instanceColor.needsUpdate = true;
  rockInst.computeBoundingSphere();
  rockInst.receiveShadow = true;
  group.add(rockInst);

  // Instanced arid pines/dead trunks around outer perimeter
  const trunkGeo = new THREE.CylinderGeometry(0.18, 0.34, 4.4, 7);
  trunkGeo.translate(0, 2.2, 0);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x3f3224, roughness: 0.95 });
  const treeCount = 36;
  const treeInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
  for (let i = 0; i < treeCount; i++) {
    const angle = (i / treeCount) * Math.PI * 2 + 0.08;
    const dist = 64 + (i % 5) * 11;
    dummy.position.set(Math.cos(angle) * dist, 0, Math.sin(angle) * dist);
    dummy.rotation.set((i % 3 - 1) * 0.08, i * 1.7, (i % 2 - 0.5) * 0.08);
    const scale = 0.85 + (i % 4) * 0.2;
    dummy.scale.set(scale, scale, scale);
    dummy.updateMatrix();
    treeInst.setMatrixAt(i, dummy.matrix);
  }
  treeInst.instanceMatrix.needsUpdate = true;
  treeInst.computeBoundingSphere();
  group.add(treeInst);

  // =========================================================================
  // 8. GAMEPLAY LOCATIONS (Spawns, Patrols, Objectives, Pickups)
  // =========================================================================
  const patrolPoints = [
    new THREE.Vector3(-28, 0, -24), // Inside warehouse
    new THREE.Vector3(-12, 0, -10), // Plaza NW
    new THREE.Vector3(6, 0, -8), // Plaza N
    new THREE.Vector3(24, 0, -28), // Admin ground floor
    new THREE.Vector3(28, 3.6, -24), // Admin 2nd floor balcony!
    new THREE.Vector3(25, 0, 21), // Container yard
    new THREE.Vector3(38, 0, 34), // Container yard SE
    new THREE.Vector3(-28, 0, 20), // Radar approach
    new THREE.Vector3(0, 0, 14), // South plaza
  ];

  const enemySpawns = [
    new THREE.Vector3(-26, 0, -32),
    new THREE.Vector3(28, 0, -30),
    new THREE.Vector3(26, 3.6, -24),
    new THREE.Vector3(24, 0, 20),
    new THREE.Vector3(38, 0, 26),
    new THREE.Vector3(-32, 0, 18),
    new THREE.Vector3(8, 0, -16),
    new THREE.Vector3(-14, 0, -8),
    new THREE.Vector3(12, 0, 26),
    new THREE.Vector3(-38, 0, -10),
  ];

  const intelSpots = [
    new THREE.Vector3(29, 3.6, -28), // Admin 2nd floor
    new THREE.Vector3(-29, 0, -34), // Warehouse interior
    new THREE.Vector3(-36, 0.4, 29), // Radar station
  ];

  const jammerSpots = [
    new THREE.Vector3(25, 0, 20), // Container corridor
    new THREE.Vector3(39, 0, 35), // Deep container yard
    new THREE.Vector3(-2.5, 0, 4.5), // Central plaza near APC
  ];

  const extractionPoint = new THREE.Vector3(0, 0, 0);
  const sniperTowerPos = new THREE.Vector3(sniperTowerX, sniperDeckY + 0.15, sniperTowerZ - 1.35);
  const sniperTargetSpawns = [
    new THREE.Vector3(0, 0, 18),      // South central plaza
    new THREE.Vector3(-8, 0, 8),      // West plaza
    new THREE.Vector3(11, 0, 0),      // East plaza
    new THREE.Vector3(-4, 0, -10),    // North central plaza
    new THREE.Vector3(20, 0, 11),     // Container yard north edge
    new THREE.Vector3(29, 3.6, -21),  // Admin 2nd floor balcony
    new THREE.Vector3(-24, 0, 14),    // West radar approach
    new THREE.Vector3(-28, 0, -14),   // Warehouse loading bay
  ];

  const pickupSpots: { position: THREE.Vector3; type: 'health' | 'ammo' }[] = [
    { position: new THREE.Vector3(-23, 0, -22), type: 'ammo' },
    { position: new THREE.Vector3(25, 0, -23), type: 'health' },
    { position: new THREE.Vector3(29, 3.6, -23), type: 'ammo' },
    { position: new THREE.Vector3(29, 0, 21), type: 'health' },
    { position: new THREE.Vector3(-31, 0, 22), type: 'ammo' },
    { position: new THREE.Vector3(5, 0, 7), type: 'health' },
  ];

  const getGroundHeightAt = (x: number, z: number, currentY = 0): number => {
    let bestH = 0;
    for (const s of walkableSurfaces) {
      if (x >= s.minX && x <= s.maxX && z >= s.minZ && z <= s.maxZ) {
        const h = s.getHeight(x, z);
        // Allow stepping onto surfaces within 1.1m above feet so stairs & 2nd floor work seamlessly
        if (h <= currentY + 1.15 && h > bestH) {
          bestH = h;
        }
      }
    }
    return bestH;
  };

  const getZoneNameAr = (x: number, z: number): string => {
    if (Math.hypot(x - sniperTowerX, z - sniperTowerZ) < 4) return 'برج القناص العالي';
    if (x < -14 && z < -14) return 'المستودع الكبير';
    if (x > 16 && z < -15) return 'المبنى الإداري';
    if (x > 10 && z > 8) return 'منطقة حاويات الشحن';
    if (x < -16 && z > 12) return 'محطة الرادار والقاعدة';
    if (Math.abs(x) <= 16 && Math.abs(z) <= 16) return 'الساحة الوسطى';
    if (Math.abs(x) > 38 && Math.abs(z) > 38) return 'محيط برج المراقبة';
    return 'المنطقة العسكرية';
  };

  return {
    group,
    colliders,
    raycastMeshes,
    walkableSurfaces,
    coverNodes,
    patrolPoints,
    enemySpawns,
    intelSpots,
    jammerSpots,
    extractionPoint,
    sniperTowerPos,
    sniperTargetSpawns,
    pickupSpots,
    getGroundHeightAt,
    getZoneNameAr,
  };
}
