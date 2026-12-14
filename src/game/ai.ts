import * as THREE from 'three';
import { BoxCollider, CoverNode, MapBuildResult } from './mapBuilder';
import { animateSoldierRig, createSoldierRig, SoldierRig } from './models';
import { ProceduralTextureSet } from './textures';
import { WeaponId } from './types';

export type EnemyVariant = 'rifleman' | 'scout' | 'heavy';
export type EnemyState = 'patrol' | 'alert' | 'engage' | 'takeCover' | 'flank' | 'dead';

export interface EnemyEntity {
  id: number;
  variant: EnemyVariant;
  weaponId: WeaponId;
  rig: SoldierRig;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  yaw: number;
  health: number;
  maxHealth: number;
  state: EnemyState;
  homePos: THREE.Vector3;
  targetPos: THREE.Vector3;
  coverNode: CoverNode | null;
  fireCooldown: number;
  burstRemaining: number;
  burstPauseTimer: number;
  stateTimer: number;
  alertTimer: number;
  hitFlashTimer: number;
  muzzleTimer: number;
  walkPhase: number;
  deathTimer: number;
  flankSide: number;
  hpBarBg: THREE.Mesh;
  hpBarFill: THREE.Mesh;
}

const _dir = new THREE.Vector3();
const _toPlayer = new THREE.Vector3();
const _eyeOrigin = new THREE.Vector3();
const _playerCenter = new THREE.Vector3();
const _raycaster = new THREE.Raycaster();

export class EnemyManager {
  public enemies: EnemyEntity[] = [];
  private nextId = 1;
  private scene: THREE.Scene;
  private textures: ProceduralTextureSet;
  private map: MapBuildResult;

  private hpBgGeo = new THREE.PlaneGeometry(0.9, 0.1);
  private hpFillGeo = new THREE.PlaneGeometry(0.86, 0.065);
  private hpBgMat = new THREE.MeshBasicMaterial({ color: 0x090b0e, side: THREE.DoubleSide, transparent: true, opacity: 0.78 });
  private sniperPassiveMode = false;
  private sniperAmbushMode = false;

  constructor(scene: THREE.Scene, textures: ProceduralTextureSet, map: MapBuildResult) {
    this.scene = scene;
    this.textures = textures;
    this.map = map;
  }

  public setSniperMode(enabled: boolean): void {
    this.sniperPassiveMode = enabled;
    this.sniperAmbushMode = false;
  }

  public triggerSniperAmbush(): void {
    this.sniperPassiveMode = false;
    this.sniperAmbushMode = true;
    for (const e of this.enemies) {
      if (e.state === 'dead') continue;
      e.state = 'engage';
      e.alertTimer = 30;
      e.hpBarBg.visible = true;
      e.burstPauseTimer = 0;
      e.burstRemaining = 5;
      e.fireCooldown = 0.05 + Math.random() * 0.18;
    }
  }

  public clearAll(): void {
    for (const e of this.enemies) {
      this.scene.remove(e.rig.root);
    }
    this.enemies = [];
    this.sniperAmbushMode = false;
  }

  public spawnEnemy(pos: THREE.Vector3, variant: EnemyVariant, alerted = false): EnemyEntity {
    const rig = createSoldierRig(this.textures, 'night_shadow', true, variant);
    const weaponId: WeaponId = variant === 'heavy' ? 'shotgun' : variant === 'scout' ? 'smg' : 'assault';
    rig.setWeapon(weaponId);
    rig.root.position.copy(pos);
    this.scene.add(rig.root);

    // Overhead tactical HP bar
    const hpBarBg = new THREE.Mesh(this.hpBgGeo, this.hpBgMat);
    hpBarBg.position.set(0, 2.25, 0);
    const hpFillMat = new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide });
    const hpBarFill = new THREE.Mesh(this.hpFillGeo, hpFillMat);
    hpBarFill.position.set(0, 0, 0.005);
    hpBarBg.add(hpBarFill);
    hpBarBg.visible = alerted;
    rig.root.add(hpBarBg);

    const maxHealth = variant === 'heavy' ? 175 : variant === 'scout' ? 80 : 110;
    const patrolIdx = Math.floor(Math.random() * this.map.patrolPoints.length);

    const entity: EnemyEntity = {
      id: this.nextId++,
      variant,
      weaponId,
      rig,
      position: pos.clone(),
      velocity: new THREE.Vector3(),
      yaw: Math.random() * Math.PI * 2,
      health: maxHealth,
      maxHealth,
      state: alerted ? 'engage' : 'patrol',
      homePos: pos.clone(),
      targetPos: this.sniperPassiveMode ? pos.clone() : this.map.patrolPoints[patrolIdx].clone(),
      coverNode: null,
      fireCooldown: 0.4 + Math.random() * 0.6,
      burstRemaining: 3,
      burstPauseTimer: 0,
      stateTimer: 2 + Math.random() * 2,
      alertTimer: alerted ? 14 : 0,
      hitFlashTimer: 0,
      muzzleTimer: 0,
      walkPhase: Math.random() * 6,
      deathTimer: 0,
      flankSide: Math.random() > 0.5 ? 1 : -1,
      hpBarBg,
      hpBarFill,
    };

    // Tag all meshes inside enemy rig with enemyId for instant raycast hit detection
    rig.root.traverse((obj) => {
      obj.userData.enemyId = entity.id;
      obj.userData.isHead = obj === rig.headHitMesh;
    });

    this.enemies.push(entity);
    return entity;
  }

  public getAliveCount(): number {
    let count = 0;
    for (const e of this.enemies) {
      if (e.state !== 'dead') count++;
    }
    return count;
  }

  public alertNearby(origin: THREE.Vector3, radius: number): void {
    for (const e of this.enemies) {
      if (e.state === 'dead') continue;
      if (e.position.distanceTo(origin) <= radius) {
        if (e.state === 'patrol') {
          e.state = 'alert';
          e.targetPos.copy(origin);
          e.stateTimer = 3.5;
        }
        e.alertTimer = Math.max(e.alertTimer, 10);
      }
    }
  }

  public damageEnemy(
    enemyId: number,
    damage: number,
    playerPos: THREE.Vector3
  ): { killed: boolean; position: THREE.Vector3 } | null {
    const e = this.enemies.find((x) => x.id === enemyId);
    if (!e || e.state === 'dead') return null;

    e.health = Math.max(0, e.health - damage);
    e.hitFlashTimer = 0.12;
    e.hpBarBg.visible = true;
    const ratio = e.health / e.maxHealth;
    e.hpBarFill.scale.x = Math.max(0.001, ratio);
    e.hpBarFill.position.x = -(1 - ratio) * 0.43;

    // Alert squadmates nearby when hit (unless sniper stealth kill is still unbroken!)
    if (!this.sniperPassiveMode) {
      this.alertNearby(e.position, 24);
      if (e.state === 'patrol' || e.state === 'alert') {
        e.state = 'engage';
        e.alertTimer = 14;
      }
    }

    // Low HP -> seek tactical cover
    if (e.health > 0 && e.health < e.maxHealth * 0.52 && e.state !== 'takeCover') {
      const cover = this.findBestCover(e.position, playerPos);
      if (cover) {
        e.coverNode = cover;
        e.targetPos.copy(cover.position);
        e.state = 'takeCover';
        e.stateTimer = 4.2;
      }
    }

    if (e.health <= 0) {
      e.state = 'dead';
      e.deathTimer = 3.5;
      e.hpBarBg.visible = false;
      e.rig.muzzleFlash.visible = false;
      return { killed: true, position: e.position.clone() };
    }

    return { killed: false, position: e.position.clone() };
  }

  private findBestCover(fromPos: THREE.Vector3, threatPos: THREE.Vector3): CoverNode | null {
    let best: CoverNode | null = null;
    let bestScore = Infinity;
    for (const node of this.map.coverNodes) {
      const dist = node.position.distanceTo(fromPos);
      if (dist > 28) continue;
      // Prefer cover whose wall normal faces AWAY from threat or shields against threat
      _toPlayer.subVectors(threatPos, node.position).normalize();
      const shieldDot = node.wallNormal.dot(_toPlayer);
      if (shieldDot < 0.2) {
        // Cover is on the shielded side relative to player
        const score = dist + shieldDot * 8;
        if (score < bestScore) {
          bestScore = score;
          best = node;
        }
      }
    }
    return best;
  }

  private hasLineOfSight(enemyPos: THREE.Vector3, playerPos: THREE.Vector3): boolean {
    _eyeOrigin.set(enemyPos.x, enemyPos.y + 1.55, enemyPos.z);
    _playerCenter.set(playerPos.x, playerPos.y + 1.25, playerPos.z);
    _dir.subVectors(_playerCenter, _eyeOrigin);
    const dist = _dir.length();
    if (dist > 68) return false;
    _dir.divideScalar(dist);

    _raycaster.set(_eyeOrigin, _dir);
    _raycaster.near = 0.4;
    _raycaster.far = dist - 0.35;
    const hits = _raycaster.intersectObjects(this.map.raycastMeshes, false);
    return hits.length === 0;
  }

  private resolveHorizontalCollisions(pos: THREE.Vector3, colliders: BoxCollider[], radius = 0.48): void {
    pos.x = THREE.MathUtils.clamp(pos.x, -53, 53);
    pos.z = THREE.MathUtils.clamp(pos.z, -53, 53);

    for (const c of colliders) {
      if (pos.y + 1.7 <= c.minY || pos.y >= c.maxY - 0.1) continue;
      const closestX = THREE.MathUtils.clamp(pos.x, c.minX, c.maxX);
      const closestZ = THREE.MathUtils.clamp(pos.z, c.minZ, c.maxZ);
      const dx = pos.x - closestX;
      const dz = pos.z - closestZ;
      const distSq = dx * dx + dz * dz;
      if (distSq < radius * radius) {
        const dist = Math.sqrt(distSq);
        if (dist > 0.0001) {
          const push = radius - dist;
          pos.x += (dx / dist) * push;
          pos.z += (dz / dist) * push;
        } else {
          pos.x += radius;
        }
      }
    }
  }

  public update(
    dt: number,
    playerPos: THREE.Vector3,
    cameraPos: THREE.Vector3,
    playerDead: boolean,
    onEnemyShoot: (enemy: EnemyEntity, origin: THREE.Vector3, hitPlayer: boolean, damage: number, endPoint: THREE.Vector3) => void
  ): void {
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];

      if (e.state === 'dead') {
        e.deathTimer -= dt;
        e.rig.root.rotation.x = THREE.MathUtils.damp(e.rig.root.rotation.x, -Math.PI / 2, 8, dt);
        e.rig.root.position.y = THREE.MathUtils.damp(e.rig.root.position.y, e.position.y + 0.18, 8, dt);
        if (e.deathTimer <= 0) {
          this.scene.remove(e.rig.root);
          this.enemies.splice(i, 1);
        }
        continue;
      }

      // Hit flash feedback
      if (e.hitFlashTimer > 0) {
        e.hitFlashTimer -= dt;
        e.rig.armorMat.emissive.setHex(e.hitFlashTimer > 0 ? 0x7f1d1d : 0x000000);
      }

      if (e.muzzleTimer > 0) {
        e.muzzleTimer -= dt;
        if (e.muzzleTimer <= 0) e.rig.muzzleFlash.visible = false;
      }

      // Billboard HP bar toward camera
      if (e.hpBarBg.visible) {
        e.hpBarBg.lookAt(cameraPos);
      }

      const distToPlayer = e.position.distanceTo(playerPos);
      const canSee = this.sniperPassiveMode
        ? false
        : this.sniperAmbushMode
        ? !playerDead
        : !playerDead && distToPlayer < 58 && this.hasLineOfSight(e.position, playerPos);

      if (canSee && !this.sniperAmbushMode) {
        e.alertTimer = 12;
        if (e.state === 'patrol' || e.state === 'alert') {
          e.state = e.variant === 'scout' ? 'flank' : 'engage';
          this.alertNearby(e.position, 22);
        }
      } else if (!this.sniperAmbushMode && e.alertTimer > 0) {
        e.alertTimer -= dt;
        if (e.alertTimer <= 0) {
          e.state = 'patrol';
          e.hpBarBg.visible = false;
        }
      }

      e.stateTimer -= dt;
      let moveSpeed = 0;
      let desiredDirX = 0;
      let desiredDirZ = 0;
      let isCrouching = false;

      if (this.sniperAmbushMode) {
        // Compromised sniper: stand ground and immediately fire up at the sniper tower
        moveSpeed = 0;
      } else if (e.state === 'patrol') {
        moveSpeed = this.sniperPassiveMode ? 1.35 : 2.4;
        const d = e.position.distanceTo(e.targetPos);
        if (d < 1.2 || e.stateTimer <= 0) {
          if (this.sniperPassiveMode) {
            e.targetPos.set(
              e.homePos.x + (Math.random() - 0.5) * 6,
              e.homePos.y,
              e.homePos.z + (Math.random() - 0.5) * 6
            );
            e.stateTimer = 3.5 + Math.random() * 2.5;
          } else {
            const next = this.map.patrolPoints[Math.floor(Math.random() * this.map.patrolPoints.length)];
            e.targetPos.copy(next);
            e.stateTimer = 5 + Math.random() * 4;
          }
        }
        desiredDirX = e.targetPos.x - e.position.x;
        desiredDirZ = e.targetPos.z - e.position.z;
      } else if (e.state === 'alert') {
        moveSpeed = 3.8;
        desiredDirX = e.targetPos.x - e.position.x;
        desiredDirZ = e.targetPos.z - e.position.z;
        if (e.position.distanceTo(e.targetPos) < 2.2 || e.stateTimer <= 0) {
          e.state = 'patrol';
        }
      } else if (e.state === 'takeCover') {
        const dCover = e.position.distanceTo(e.targetPos);
        if (dCover > 1.0) {
          moveSpeed = e.variant === 'scout' ? 5.2 : 4.2;
          desiredDirX = e.targetPos.x - e.position.x;
          desiredDirZ = e.targetPos.z - e.position.z;
        } else {
          isCrouching = true;
          moveSpeed = 0;
        }
        if (e.stateTimer <= 0) {
          e.state = 'engage';
          e.stateTimer = 3.5;
        }
      } else if (e.state === 'flank') {
        // Scouts strafe laterally while closing distance
        _toPlayer.subVectors(playerPos, e.position);
        const len = Math.max(0.01, _toPlayer.length());
        const fx = _toPlayer.x / len;
        const fz = _toPlayer.z / len;
        const sx = -fz * e.flankSide;
        const sz = fx * e.flankSide;
        const approachWeight = distToPlayer > 14 ? 0.65 : distToPlayer < 8 ? -0.4 : 0.15;
        desiredDirX = fx * approachWeight + sx * 0.85;
        desiredDirZ = fz * approachWeight + sz * 0.85;
        moveSpeed = 4.6;
        if (e.stateTimer <= 0) {
          e.flankSide *= -1;
          e.stateTimer = 2.5 + Math.random() * 2;
        }
      } else {
        // Engage: advance if far, hold/strafe if in sweet spot
        if (!canSee || distToPlayer > 22) {
          desiredDirX = playerPos.x - e.position.x;
          desiredDirZ = playerPos.z - e.position.z;
          moveSpeed = e.variant === 'heavy' ? 2.8 : 3.8;
        } else if (distToPlayer < 8) {
          desiredDirX = e.position.x - playerPos.x;
          desiredDirZ = e.position.z - playerPos.z;
          moveSpeed = 2.4;
        } else {
          // Slight strafe
          _toPlayer.subVectors(playerPos, e.position).normalize();
          desiredDirX = -_toPlayer.z * e.flankSide;
          desiredDirZ = _toPlayer.x * e.flankSide;
          moveSpeed = 1.8;
          if (e.stateTimer <= 0) {
            e.flankSide *= -1;
            e.stateTimer = 2.2;
          }
        }
      }

      // Normalize movement vector
      const mag = Math.hypot(desiredDirX, desiredDirZ);
      if (mag > 0.05 && moveSpeed > 0) {
        desiredDirX /= mag;
        desiredDirZ /= mag;
        e.position.x += desiredDirX * moveSpeed * dt;
        e.position.z += desiredDirZ * moveSpeed * dt;
        this.resolveHorizontalCollisions(e.position, this.map.colliders);
      }

      const groundY = this.map.getGroundHeightAt(e.position.x, e.position.z, e.position.y);
      e.position.y = THREE.MathUtils.damp(e.position.y, groundY, 14, dt);

      // Facing direction: face player when engaged/alert, else movement dir
      let targetYaw = e.yaw;
      if (canSee || e.state === 'engage' || e.state === 'flank' || e.state === 'takeCover') {
        targetYaw = Math.atan2(playerPos.x - e.position.x, playerPos.z - e.position.z);
      } else if (mag > 0.1) {
        targetYaw = Math.atan2(desiredDirX, desiredDirZ);
      }
      // Shortest angle damping
      let diff = targetYaw - e.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      e.yaw += diff * Math.min(1, dt * 8);

      e.rig.root.position.copy(e.position);
      e.rig.root.rotation.y = e.yaw;

      const speedNorm = moveSpeed / 4.2;
      e.walkPhase += dt * (2.5 + speedNorm * 6.5);

      // Firing logic when enemy has line of sight
      if (canSee && !playerDead) {
        if (e.burstPauseTimer > 0) {
          e.burstPauseTimer -= dt;
        } else {
          e.fireCooldown -= dt;
          if (e.fireCooldown <= 0) {
            const muzzlePos = new THREE.Vector3();
            e.rig.muzzlePoint.getWorldPosition(muzzlePos);

            e.rig.muzzleFlash.visible = true;
            e.muzzleTimer = 0.055;

            if (this.sniperAmbushMode) {
              const sniperPt = new THREE.Vector3(playerPos.x, playerPos.y + 1.35, playerPos.z);
              onEnemyShoot(e, muzzlePos, true, 160, sniperPt);
              e.fireCooldown = 0.14;
              continue;
            }

            const spread = e.variant === 'heavy' ? 0.15 : e.variant === 'scout' ? 0.125 : 0.115;
            const aimTarget = new THREE.Vector3(
              playerPos.x + (Math.random() - 0.5) * distToPlayer * spread,
              playerPos.y + 1.2 + (Math.random() - 0.5) * distToPlayer * spread * 0.7,
              playerPos.z + (Math.random() - 0.5) * distToPlayer * spread
            );

            const shotDir = aimTarget.clone().sub(muzzlePos).normalize();
            const distToTarget = muzzlePos.distanceTo(playerPos);
            // Check wall occlusion on randomized shot ray
            _raycaster.set(muzzlePos, shotDir);
            _raycaster.near = 0.2;
            _raycaster.far = distToTarget + 2;
            const wallHits = _raycaster.intersectObjects(this.map.raycastMeshes, false);

            let hitPlayer = false;
            const endPoint = muzzlePos.clone().addScaledVector(shotDir, 45);
            if (wallHits.length > 0 && wallHits[0].distance < distToTarget - 0.3) {
              endPoint.copy(wallHits[0].point);
            } else {
              // Check proximity of shot ray to player capsule
              const closestPt = new THREE.Vector3();
              _raycaster.ray.closestPointToPoint(
                _playerCenter.set(playerPos.x, playerPos.y + 1.15, playerPos.z),
                closestPt
              );
              if (closestPt.distanceTo(_playerCenter) < 0.54) {
                hitPlayer = true;
                endPoint.copy(closestPt);
              }
            }

            const dmg = e.variant === 'heavy' ? 9 : e.variant === 'scout' ? 5 : 6;
            onEnemyShoot(e, muzzlePos, hitPlayer, dmg, endPoint);

            e.burstRemaining--;
            if (e.burstRemaining <= 0) {
              e.burstRemaining = e.variant === 'scout' ? 4 : 3;
              e.burstPauseTimer = e.variant === 'heavy' ? 1.85 : 1.55 + Math.random() * 0.65;
            }
            e.fireCooldown = e.variant === 'scout' ? 0.19 : e.variant === 'heavy' ? 0.52 : 0.28;
          }
        }
      }

      animateSoldierRig(
        e.rig,
        {
          speedNormalized: speedNorm,
          isCrouching,
          isAiming: canSee,
          isGrounded: true,
          recoilAmount: e.muzzleTimer > 0 ? 0.04 : 0,
          aimPitch: 0,
          walkPhase: e.walkPhase,
        },
        dt
      );
    }
  }
}
