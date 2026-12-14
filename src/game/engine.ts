import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EnemyManager } from './ai';
import { TacticalAudioEngine } from './audio';
import { buildDeadZoneMap, MapBuildResult } from './mapBuilder';
import { animateSoldierRig, createSoldierRig, SoldierRig } from './models';
import { createProceduralTextures, ProceduralTextureSet } from './textures';
import {
  GameMode,
  GameScreen,
  GameSettings,
  HudSnapshot,
  RadarBlip,
  SkinId,
  STORY_MISSIONS,
  WEAPON_ORDER,
  WEAPON_SPECS,
  WeaponId,
} from './types';

interface TracerItem {
  line: THREE.Line;
  life: number;
  maxLife: number;
}

interface ParticleItem {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
}

interface ObjectiveProp {
  mesh: THREE.Group;
  position: THREE.Vector3;
  completed: boolean;
  progress: number;
}

interface PickupProp {
  mesh: THREE.Group;
  position: THREE.Vector3;
  type: 'health' | 'ammo';
  cooldown: number;
}

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onMissionResult: (outcome: 'victory' | 'gameover', stats: { kills: number; headshots: number; wave: number; accuracy: number; missionCompleted: number }) => void;
  onPauseRequest: () => void;
}

const _camTarget = new THREE.Vector3();
const _camDesired = new THREE.Vector3();
const _camDir = new THREE.Vector3();
const _shootOrigin = new THREE.Vector3();
const _shootDir = new THREE.Vector3();
const _screenCenter = new THREE.Vector2(0, 0);

export class DeadZoneEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private settings: GameSettings;

  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private dirLight!: THREE.DirectionalLight;
  private textures!: ProceduralTextureSet;
  private map!: MapBuildResult;
  private playerRig!: SoldierRig;
  private enemyManager!: EnemyManager;
  public audio = new TacticalAudioEngine();

  private isSoftwareGl = false;
  private frameId = 0;
  private disposed = false;
  private clock = new THREE.Clock();

  // State
  private screen: GameScreen = 'menu';
  private mode: GameMode = 'story';
  private missionIndex = 0;
  private characterPreviewMode = false;

  // Player physics & combat state
  private playerPos = new THREE.Vector3(0, 0, 22);
  private playerVelY = 0;
  private isGrounded = true;
  private coyoteTimer = 0;
  private playerYaw = Math.PI; // Facing North toward central plaza
  private camYaw = Math.PI;
  private camPitch = 0.14;
  private walkPhase = 0;
  private footstepTimer = 0;

  private health = 150;
  private maxHealth = 150;
  private armor = 75;
  private stamina = 100;
  private timeSinceDamage = 10;

  private currentWeapon: WeaponId = 'assault';
  private ammoState: Record<WeaponId, { mag: number; reserve: number }> = {
    assault: { mag: 30, reserve: 180 },
    smg: { mag: 40, reserve: 240 },
    shotgun: { mag: 8, reserve: 48 },
    sniper: { mag: 8, reserve: 40 },
  };
  private fireCooldown = 0;
  private reloading = false;
  private reloadTimer = 0;
  private recoilOffset = 0;
  private cameraShake = 0;
  private muzzleFlashTimer = 0;
  private hitMarkerTimer = 0;
  private killMarkerTimer = 0;
  private damageFlashTimer = 0;
  private healFlashTimer = 0;
  private lastHealAmount = 0;
  private targetUnderCrosshair = false;
  private sniperAmbushActive = false;
  private sniperAmbushTimer = 0;

  // Stats & Mode state
  private score = 0;
  private kills = 0;
  private headshots = 0;
  private shotsFired = 0;
  private shotsHit = 0;
  private wave = 1;
  private wavePauseTimer = 0;
  private elapsedSeconds = 0;
  private hudEmitTimer = 0;

  // Objectives & Pickups
  private objectiveProps: ObjectiveProp[] = [];
  private extractionRing: THREE.Mesh | null = null;
  private pickupProps: PickupProp[] = [];
  private freeModeTargets: { mesh: THREE.Group; basePos: THREE.Vector3; hitTimer: number }[] = [];

  // Visual FX pools
  private tracers: TracerItem[] = [];
  private particles: ParticleItem[] = [];
  private particleGeo = new THREE.BoxGeometry(0.08, 0.08, 0.08);
  private sparkMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
  private dustMat = new THREE.MeshBasicMaterial({ color: 0x9ca3af });
  private bloodMat = new THREE.MeshBasicMaterial({ color: 0x991b1b });

  // Input state
  private keys: Record<string, boolean> = {};
  private touchMoveX = 0;
  private touchMoveY = 0;
  private touchAiming = false;
  private touchFiring = false;
  private mouseFiring = false;
  private mouseAiming = false;
  private isCrouching = false;
  private isPointerLocked = false;
  private raycaster = new THREE.Raycaster();
  private menuOrbitAngle = 0.6;

  constructor(container: HTMLElement, initialSettings: GameSettings, callbacks: EngineCallbacks) {
    this.container = container;
    this.settings = { ...initialSettings };
    this.callbacks = callbacks;

    this.initThree();
    this.setupListeners();
    this.startLoop();
  }

  private detectSoftwareGl(): boolean {
    try {
      const probe = document.createElement('canvas');
      const gl = probe.getContext('webgl2') || probe.getContext('webgl');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    } catch {
      return false;
    }
  }

  private initThree(): void {
    this.isSoftwareGl = this.detectSoftwareGl();

    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && this.settings.graphicsQuality !== 'low',
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(w, h);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    const skyColor = new THREE.Color(0x28323d);
    this.scene.background = skyColor;
    this.scene.fog = new THREE.FogExp2(0x28323d, 0.0082);

    // Procedural Studio PBR Environment Reflections
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(64, w / h, 0.15, 280);
    this.camera.rotation.order = 'YXZ';

    // Warm Sunset Key Sunlight + Cool Hemisphere Sky Fill
    const hemi = new THREE.HemisphereLight(0x9ec5e8, 0x4f4334, 0.72);
    this.scene.add(hemi);

    this.dirLight = new THREE.DirectionalLight(0xffedd5, 2.25);
    this.dirLight.position.set(42, 62, 34);
    this.dirLight.shadow.camera.near = 5;
    this.dirLight.shadow.camera.far = 175;
    this.dirLight.shadow.camera.left = -64;
    this.dirLight.shadow.camera.right = 64;
    this.dirLight.shadow.camera.top = 64;
    this.dirLight.shadow.camera.bottom = -64;
    this.dirLight.shadow.bias = -0.0005;
    this.dirLight.shadow.normalBias = 0.025;
    this.scene.add(this.dirLight);

    // Subtle rim light for metallic highlights
    const rimLight = new THREE.DirectionalLight(0x64748b, 0.55);
    rimLight.position.set(-45, 25, -40);
    this.scene.add(rimLight);

    // Procedural atmospheric sky dome
    const skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(220, 20, 12),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: {
          topColor: { value: new THREE.Color(0x141d26) },
          horizonColor: { value: new THREE.Color(0x3a424c) },
        },
        vertexShader: `
          varying vec3 vWorldPos;
          void main() {
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vWorldPos = wp.xyz;
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: `
          varying vec3 vWorldPos;
          uniform vec3 topColor;
          uniform vec3 horizonColor;
          void main() {
            float h = normalize(vWorldPos).y;
            float t = smoothstep(-0.05, 0.55, h);
            gl_FragColor = vec4(mix(horizonColor, topColor, t), 1.0);
          }
        `,
      })
    );
    this.scene.add(skyDome);

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createProceduralTextures(maxAniso);

    this.map = buildDeadZoneMap(this.textures);
    this.scene.add(this.map.group);

    this.playerRig = createSoldierRig(this.textures, this.settings.selectedSkin, false);
    this.playerRig.root.position.copy(this.playerPos);
    this.scene.add(this.playerRig.root);

    this.enemyManager = new EnemyManager(this.scene, this.textures, this.map);
    this.createPickupProps();
    this.createFreeModeTargets();
    this.applyGraphicsSettings();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
  }

  private createPickupProps(): void {
    for (const spot of this.map.pickupSpots) {
      const g = new THREE.Group();
      g.position.copy(spot.position);
      const isHealth = spot.type === 'health';
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(0.65, 0.4, 0.45),
        new THREE.MeshStandardMaterial({
          color: isHealth ? 0x16a34a : 0xd97706,
          roughness: 0.45,
          metalness: 0.25,
        })
      );
      box.position.y = 0.35;
      box.castShadow = true;
      const stripe = new THREE.Mesh(
        new THREE.BoxGeometry(0.67, 0.1, 0.47),
        new THREE.MeshBasicMaterial({ color: isHealth ? 0xffffff : 0xfef08a })
      );
      stripe.position.y = 0.35;
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.55, 0.68, 20),
        new THREE.MeshBasicMaterial({
          color: isHealth ? 0x22c55e : 0xf59e0b,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.55,
        })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.04;
      g.add(box, stripe, ring);
      this.scene.add(g);

      this.pickupProps.push({
        mesh: g,
        position: spot.position.clone(),
        type: spot.type,
        cooldown: 0,
      });
    }
  }

  private createFreeModeTargets(): void {
    const spots = [
      new THREE.Vector3(-8, 0, -14),
      new THREE.Vector3(6, 0, -16),
      new THREE.Vector3(-24, 0, -24),
      new THREE.Vector3(18, 0, 12),
    ];
    for (const pos of spots) {
      const g = new THREE.Group();
      g.position.copy(pos);
      const post = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.08, 1.4, 8),
        new THREE.MeshStandardMaterial({ color: 0x374151, metalness: 0.7, roughness: 0.4 })
      );
      post.position.y = 0.7;
      const board = new THREE.Mesh(
        new THREE.CylinderGeometry(0.45, 0.45, 0.08, 16),
        new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.5 })
      );
      board.rotation.x = Math.PI / 2;
      board.position.y = 1.45;
      const bullseye = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.18, 0.09, 14),
        new THREE.MeshBasicMaterial({ color: 0xfef08a })
      );
      bullseye.rotation.x = Math.PI / 2;
      bullseye.position.y = 1.45;
      g.add(post, board, bullseye);
      g.visible = false;
      this.scene.add(g);
      this.freeModeTargets.push({ mesh: g, basePos: pos.clone(), hitTimer: 0 });
    }
  }

  public applySettings(newSettings: GameSettings): void {
    this.settings = { ...newSettings };
    this.playerRig.applySkin(this.settings.selectedSkin);
    this.audio.updateSettings(
      this.settings.masterVolume,
      this.settings.sfxVolume,
      this.settings.musicVolume,
      this.settings.muted
    );
    this.applyGraphicsSettings();
  }

  private applyGraphicsSettings(): void {
    const q = this.settings.graphicsQuality;
    const maxPr = this.isSoftwareGl ? 1 : q === 'low' ? 1 : q === 'medium' ? 1.5 : 2;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxPr));

    const shadowsOn = !this.isSoftwareGl && this.settings.shadowsEnabled && q !== 'low';
    this.renderer.shadowMap.enabled = shadowsOn;
    this.dirLight.castShadow = shadowsOn;

    const mapRes = q === 'high' ? 2048 : q === 'medium' ? 1024 : 512;
    if (this.dirLight.shadow.mapSize.width !== mapRes) {
      this.dirLight.shadow.mapSize.set(mapRes, mapRes);
      if (this.dirLight.shadow.map) {
        this.dirLight.shadow.map.dispose();
        this.dirLight.shadow.map = null;
      }
    }
    this.renderer.shadowMap.needsUpdate = true;
  }

  public setCharacterPreview(active: boolean): void {
    this.characterPreviewMode = active;
  }

  public setScreen(screen: GameScreen): void {
    this.screen = screen;
    this.keys = {};
    this.mouseFiring = false;
    this.mouseAiming = false;
    this.touchFiring = false;
    this.touchMoveX = 0;
    this.touchMoveY = 0;
    if (screen !== 'playing') {
      this.targetUnderCrosshair = false;
      this.playerRig.root.visible = true;
      if (document.pointerLockElement === this.renderer.domElement) {
        document.exitPointerLock();
      }
    } else {
      this.audio.init();
    }
  }

  public startSession(mode: GameMode, missionIdx = 0): void {
    this.audio.init();
    this.mode = mode;
    this.missionIndex = missionIdx;
    this.characterPreviewMode = false;
    this.screen = 'playing';

    // Reset all input & firing states so weapon never fires stray rounds
    this.keys = {};
    this.mouseFiring = false;
    this.mouseAiming = false;
    this.touchFiring = false;
    this.touchAiming = false;
    this.touchMoveX = 0;
    this.touchMoveY = 0;
    this.targetUnderCrosshair = false;
    this.fireCooldown = 0;
    this.sniperAmbushActive = false;
    this.sniperAmbushTimer = 0;

    // Reset player
    if (mode === 'sniper') {
      this.playerPos.copy(this.map.sniperTowerPos);
      this.camPitch = 0.22;
    } else {
      this.playerPos.set(0, 0, 44);
      this.camPitch = 0.12;
    }
    this.playerVelY = 0;
    this.isGrounded = true;
    this.playerYaw = Math.PI;
    this.camYaw = Math.PI;
    this.health = this.maxHealth;
    this.armor = 75;
    this.stamina = 100;
    this.timeSinceDamage = 10;
    this.isCrouching = false;
    this.reloading = false;
    this.reloadTimer = 0;
    this.recoilOffset = 0;
    this.score = 0;
    this.kills = 0;
    this.headshots = 0;
    this.shotsFired = 0;
    this.shotsHit = 0;
    this.wave = 1;
    this.wavePauseTimer = 0;
    this.elapsedSeconds = 0;
    this.hitMarkerTimer = 0;
    this.killMarkerTimer = 0;
    this.damageFlashTimer = 0;
    this.healFlashTimer = 0;
    this.lastHealAmount = 0;

    this.playerRig.root.visible = true;
    this.currentWeapon = mode === 'sniper' ? 'sniper' : 'assault';
    this.playerRig.setWeapon(this.currentWeapon);
    for (const wid of WEAPON_ORDER) {
      this.ammoState[wid] = {
        mag: WEAPON_SPECS[wid].magSize,
        reserve: WEAPON_SPECS[wid].reserveMax,
      };
    }

    this.clearObjectives();
    this.enemyManager.clearAll();
    this.enemyManager.setSniperMode(mode === 'sniper');
    this.pickupProps.forEach((p) => {
      p.cooldown = 0;
      p.mesh.visible = mode !== 'sniper';
    });
    this.freeModeTargets.forEach((t) => {
      t.mesh.visible = mode === 'free';
    });

    if (mode === 'story') {
      this.setupStoryMission(missionIdx);
    } else if (mode === 'survival') {
      this.spawnSurvivalWave(1);
    } else if (mode === 'sniper') {
      for (let i = 0; i < this.map.sniperTargetSpawns.length; i++) {
        const sp = this.map.sniperTargetSpawns[i];
        const variant = i === 5 ? 'heavy' : i % 3 === 1 ? 'scout' : 'rifleman';
        this.enemyManager.spawnEnemy(sp, variant, false);
      }
    } else {
      // Free mode: spawn 4 roaming skirmishers + shooting targets
      for (let i = 0; i < 4; i++) {
        const sp = this.map.enemySpawns[i % this.map.enemySpawns.length];
        this.enemyManager.spawnEnemy(sp, i === 3 ? 'scout' : 'rifleman', false);
      }
    }

    this.emitHud();
  }

  private clearObjectives(): void {
    for (const o of this.objectiveProps) {
      this.scene.remove(o.mesh);
    }
    this.objectiveProps = [];
    if (this.extractionRing) {
      this.scene.remove(this.extractionRing);
      this.extractionRing = null;
    }
  }

  private setupStoryMission(idx: number): void {
    const mission = STORY_MISSIONS[idx] ?? STORY_MISSIONS[0];
    if (mission.type === 'intel') {
      for (const pos of this.map.intelSpots) {
        const g = new THREE.Group();
        g.position.copy(pos);
        const caseMesh = new THREE.Mesh(
          new THREE.BoxGeometry(0.55, 0.22, 0.4),
          new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xb45309, emissiveIntensity: 0.45, metalness: 0.5, roughness: 0.3 })
        );
        caseMesh.position.y = 0.65;
        const beam = new THREE.Mesh(
          new THREE.CylinderGeometry(0.06, 0.25, 3.2, 12),
          new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.26 })
        );
        beam.position.y = 1.6;
        g.add(caseMesh, beam);
        this.scene.add(g);
        this.objectiveProps.push({ mesh: g, position: pos.clone(), completed: false, progress: 0 });
      }
      // Spawn 6 defenders around base
      for (let i = 0; i < 6; i++) {
        const variant = i === 2 ? 'heavy' : i % 2 === 1 ? 'scout' : 'rifleman';
        this.enemyManager.spawnEnemy(this.map.enemySpawns[i], variant, false);
      }
    } else if (mission.type === 'sabotage') {
      for (const pos of this.map.jammerSpots) {
        const g = new THREE.Group();
        g.position.copy(pos);
        const rack = new THREE.Mesh(
          new THREE.BoxGeometry(0.75, 1.35, 0.65),
          new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.35 })
        );
        rack.position.y = 0.675;
        const dish = new THREE.Mesh(
          new THREE.CylinderGeometry(0.28, 0.1, 0.4, 10),
          new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xdc2626, emissiveIntensity: 0.85 })
        );
        dish.position.y = 1.55;
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(1.1, 1.35, 24),
          new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide, transparent: true, opacity: 0.5 })
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.y = 0.05;
        g.add(rack, dish, ring);
        this.scene.add(g);
        this.objectiveProps.push({ mesh: g, position: pos.clone(), completed: false, progress: 0 });
      }
      for (let i = 0; i < 7; i++) {
        const variant = i >= 5 ? 'heavy' : i % 2 === 0 ? 'rifleman' : 'scout';
        this.enemyManager.spawnEnemy(this.map.enemySpawns[(i + 2) % this.map.enemySpawns.length], variant, false);
      }
    } else {
      // Mission 3: Eliminate 8 elite enemies then extract at central helipad
      for (let i = 0; i < 8; i++) {
        const variant = i % 3 === 0 ? 'heavy' : i % 2 === 0 ? 'scout' : 'rifleman';
        this.enemyManager.spawnEnemy(this.map.enemySpawns[i % this.map.enemySpawns.length], variant, true);
      }
      this.extractionRing = new THREE.Mesh(
        new THREE.RingGeometry(2.8, 3.3, 32),
        new THREE.MeshBasicMaterial({ color: 0x22c55e, side: THREE.DoubleSide, transparent: true, opacity: 0.7 })
      );
      this.extractionRing.rotation.x = -Math.PI / 2;
      this.extractionRing.position.set(this.map.extractionPoint.x, 0.06, this.map.extractionPoint.z);
      this.extractionRing.visible = false;
      this.scene.add(this.extractionRing);
    }
  }

  private spawnSurvivalWave(waveNum: number): void {
    const count = Math.min(14, 3 + waveNum * 2);
    for (let i = 0; i < count; i++) {
      // Pick spawns at least 18m away from player
      const candidates = this.map.enemySpawns.filter((s) => s.distanceTo(this.playerPos) > 16);
      const sp = candidates[i % candidates.length] ?? this.map.enemySpawns[i % this.map.enemySpawns.length];
      const variant = waveNum >= 3 && i % 4 === 0 ? 'heavy' : waveNum >= 2 && i % 2 === 1 ? 'scout' : 'rifleman';
      this.enemyManager.spawnEnemy(sp, variant, true);
    }
  }

  // =========================================================================
  // TOUCH & BUTTON ACTION API
  // =========================================================================
  public setTouchMove(nx: number, ny: number): void {
    this.touchMoveX = nx;
    this.touchMoveY = ny;
  }

  public addLookDelta(dx: number, dy: number): void {
    if (this.screen !== 'playing') return;
    const activeSens = this.isAiming() ? this.settings.adsSensitivity : this.settings.aimSensitivity;
    const sens = 0.0038 * activeSens;
    this.camYaw -= dx * sens;
    const maxDownPitch = this.mode === 'sniper' ? 0.96 : 0.72;
    this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * sens, -0.55, maxDownPitch);
  }

  public setTouchFire(firing: boolean): void {
    this.touchFiring = firing;
    if (firing) this.audio.init();
  }

  public toggleTouchAim(): void {
    this.touchAiming = !this.touchAiming;
    this.emitHud();
  }

  public triggerJump(): void {
    if (this.screen !== 'playing') return;
    if (this.isGrounded || this.coyoteTimer > 0) {
      this.playerVelY = 7.2;
      this.isGrounded = false;
      this.coyoteTimer = 0;
      this.isCrouching = false;
    }
  }

  public toggleCrouch(): void {
    if (this.screen !== 'playing') return;
    this.isCrouching = !this.isCrouching;
  }

  public triggerReload(): void {
    if (this.screen !== 'playing' || this.reloading) return;
    const spec = WEAPON_SPECS[this.currentWeapon];
    const st = this.ammoState[this.currentWeapon];
    if (st.mag >= spec.magSize || st.reserve <= 0) return;
    this.reloading = true;
    this.reloadTimer = spec.reloadTime;
    this.audio.playReload();
  }

  public switchWeapon(targetId?: WeaponId): void {
    if (this.screen !== 'playing' || this.mode === 'sniper') return;
    if (targetId && targetId !== this.currentWeapon) {
      this.currentWeapon = targetId;
    } else {
      const idx = WEAPON_ORDER.indexOf(this.currentWeapon);
      this.currentWeapon = WEAPON_ORDER[(idx + 1) % WEAPON_ORDER.length];
    }
    this.reloading = false;
    this.reloadTimer = 0;
    this.playerRig.setWeapon(this.currentWeapon);
    this.audio.playPickup();
    this.emitHud();
  }

  private isAiming(): boolean {
    return this.mouseAiming || this.touchAiming;
  }

  // =========================================================================
  // INPUT LISTENERS (Desktop Keyboard/Mouse + Pointer Lock)
  // =========================================================================
  private onKeyDown = (e: KeyboardEvent) => {
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code) && this.screen === 'playing') {
      e.preventDefault();
    }
    this.keys[e.code] = true;
    if (this.screen !== 'playing') return;

    if (e.code === 'Escape' || e.code === 'KeyP') {
      this.callbacks.onPauseRequest();
    } else if (e.code === 'Space') {
      this.triggerJump();
    } else if (e.code === 'KeyC') {
      this.toggleCrouch();
    } else if (e.code === 'KeyR') {
      this.triggerReload();
    } else if (e.code === 'KeyQ') {
      this.switchWeapon();
    } else if (e.code === 'Digit1') {
      this.switchWeapon('assault');
    } else if (e.code === 'Digit2') {
      this.switchWeapon('smg');
    } else if (e.code === 'Digit3') {
      this.switchWeapon('shotgun');
    } else if (e.code === 'Digit4') {
      this.switchWeapon('sniper');
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys[e.code] = false;
  };

  private onBlur = () => {
    this.keys = {};
    this.mouseFiring = false;
    this.mouseAiming = false;
    this.touchFiring = false;
  };

  private onMouseDown = (e: MouseEvent) => {
    if (this.screen !== 'playing') return;
    if (this.settings.touchMode === 'always') return;
    if (e.target !== this.renderer.domElement) return;
    this.audio.init();
    if (!this.isPointerLocked) {
      this.renderer.domElement.requestPointerLock?.();
    }
    if (e.button === 0 && (e.buttons & 1) !== 0) this.mouseFiring = true;
    if (e.button === 2 && (e.buttons & 2) !== 0) {
      this.mouseAiming = true;
      this.emitHud();
    }
  };

  private onMouseUp = (e: MouseEvent) => {
    if (e.button === 0) this.mouseFiring = false;
    if (e.button === 2) {
      this.mouseAiming = false;
      this.emitHud();
    }
  };

  private onMouseMove = (e: MouseEvent) => {
    if (this.screen !== 'playing') return;
    if (this.mouseFiring && (e.buttons & 1) === 0) this.mouseFiring = false;
    if (this.mouseAiming && (e.buttons & 2) === 0) this.mouseAiming = false;
    if (this.isPointerLocked || this.mouseFiring || this.mouseAiming) {
      this.addLookDelta(e.movementX, e.movementY);
    }
  };

  private onContextMenu = (e: MouseEvent) => {
    if (this.screen === 'playing') e.preventDefault();
  };

  private onPointerLockChange = () => {
    this.isPointerLocked = document.pointerLockElement === this.renderer.domElement;
    // Clear mouse buttons across lock transitions so mouseup is never lost
    this.mouseFiring = false;
    this.mouseAiming = false;
  };

  public forceResize(): void {
    this.onResize();
  }

  private onResize = () => {
    if (!this.container || this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private setupListeners(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    window.addEventListener('resize', this.onResize);
    window.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mouseup', this.onMouseUp);
    window.addEventListener('mousemove', this.onMouseMove);
    window.addEventListener('contextmenu', this.onContextMenu);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
  }

  // =========================================================================
  // MAIN SIMULATION & RENDER LOOP
  // =========================================================================
  private startLoop(): void {
    const tick = () => {
      if (this.disposed) return;
      const rawDt = this.clock.getDelta();
      const dt = Math.min(rawDt, 0.05);

      if (this.screen === 'menu') {
        this.updateMenuCamera(dt);
      } else if (this.screen === 'playing') {
        this.updateGameplay(dt);
      }

      this.updateFx(dt);
      this.renderer.render(this.scene, this.camera);

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.afterDraw(tick);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (gl && typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(cb, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    } else {
      this.frameId = window.setTimeout(cb, 80);
    }
  }

  private updateMenuCamera(dt: number): void {
    this.playerRig.root.visible = true;
    if (this.characterPreviewMode) {
      // Stand soldier in well-lit central courtyard for live skin inspection
      this.playerPos.set(0, 0, 12);
      this.playerRig.root.position.copy(this.playerPos);
      this.playerRig.root.rotation.y = Math.sin(performance.now() * 0.0007) * 0.45;
      animateSoldierRig(
        this.playerRig,
        {
          speedNormalized: 0,
          isCrouching: false,
          isAiming: false,
          isGrounded: true,
          recoilAmount: 0,
          aimPitch: 0,
          walkPhase: 0,
        },
        dt
      );
      _camDesired.set(0.65, 1.55, 15.6);
      _camTarget.set(0.15, 1.25, 12);
      this.camera.position.lerp(_camDesired, 1 - Math.exp(-6 * dt));
      this.camera.lookAt(_camTarget);
    } else {
      this.menuOrbitAngle += dt * 0.14;
      const r = 42;
      _camDesired.set(Math.cos(this.menuOrbitAngle) * r, 16, Math.sin(this.menuOrbitAngle) * r);
      _camTarget.set(0, 2.5, 0);
      this.camera.position.lerp(_camDesired, 1 - Math.exp(-3 * dt));
      this.camera.lookAt(_camTarget);
    }
  }

  private updateGameplay(dt: number): void {
    this.elapsedSeconds += dt;
    if (this.hitMarkerTimer > 0) this.hitMarkerTimer -= dt;
    if (this.killMarkerTimer > 0) this.killMarkerTimer -= dt;
    if (this.damageFlashTimer > 0) this.damageFlashTimer -= dt;
    if (this.healFlashTimer > 0) this.healFlashTimer -= dt;
    if (this.muzzleFlashTimer > 0) {
      this.muzzleFlashTimer -= dt;
      if (this.muzzleFlashTimer <= 0) this.playerRig.muzzleFlash.visible = false;
    }

    // Tactical health regeneration when out of direct fire for 3.5s
    this.timeSinceDamage += dt;
    if (this.health > 0 && this.health < this.maxHealth && this.timeSinceDamage >= 3.5) {
      this.health = Math.min(this.maxHealth, this.health + dt * 9);
    }

    // 1. Gather movement vector (Keyboard + Touch Joystick)
    let moveFwd = (this.keys['KeyW'] || this.keys['ArrowUp'] ? 1 : 0) - (this.keys['KeyS'] || this.keys['ArrowDown'] ? 1 : 0);
    let moveRight = (this.keys['KeyD'] || this.keys['ArrowRight'] ? 1 : 0) - (this.keys['KeyA'] || this.keys['ArrowLeft'] ? 1 : 0);

    moveFwd += this.touchMoveY;
    moveRight += this.touchMoveX;

    const inputMag = Math.hypot(moveFwd, moveRight);
    if (inputMag > 1) {
      moveFwd /= inputMag;
      moveRight /= inputMag;
    }

    const wantsSprint =
      (this.keys['ShiftLeft'] || this.keys['ShiftRight'] || Math.hypot(this.touchMoveX, this.touchMoveY) > 0.85) &&
      moveFwd > 0.25 &&
      !this.isAiming() &&
      !this.isCrouching &&
      this.stamina > 5;

    if (wantsSprint && inputMag > 0.1) {
      this.stamina = Math.max(0, this.stamina - dt * 22);
    } else {
      this.stamina = Math.min(100, this.stamina + dt * 16);
    }

    const baseSpeed = this.isCrouching ? 3.3 : this.isAiming() ? 4.1 : wantsSprint ? 8.6 : 5.8;

    // Camera-relative horizontal movement
    const sinY = Math.sin(this.camYaw);
    const cosY = Math.cos(this.camYaw);
    // Forward vector of camera on XZ plane is (-sinY, -cosY), right vector is (cosY, -sinY)
    const worldDirX = -sinY * moveFwd + cosY * moveRight;
    const worldDirZ = -cosY * moveFwd - sinY * moveRight;

    const horizSpeed = Math.hypot(worldDirX, worldDirZ) * baseSpeed;
    this.playerPos.x += worldDirX * baseSpeed * dt;
    this.playerPos.z += worldDirZ * baseSpeed * dt;

    // Resolve horizontal AABB collisions
    this.playerPos.x = THREE.MathUtils.clamp(this.playerPos.x, -53.5, 53.5);
    this.playerPos.z = THREE.MathUtils.clamp(this.playerPos.z, -53.5, 53.5);
    const pRadius = 0.45;
    for (const c of this.map.colliders) {
      if (this.playerPos.y + 1.65 <= c.minY || this.playerPos.y >= c.maxY - 0.12) continue;
      const cx = THREE.MathUtils.clamp(this.playerPos.x, c.minX, c.maxX);
      const cz = THREE.MathUtils.clamp(this.playerPos.z, c.minZ, c.maxZ);
      const dx = this.playerPos.x - cx;
      const dz = this.playerPos.z - cz;
      const dSq = dx * dx + dz * dz;
      if (dSq < pRadius * pRadius) {
        const d = Math.sqrt(dSq);
        if (d > 0.0001) {
          const push = pRadius - d;
          this.playerPos.x += (dx / d) * push;
          this.playerPos.z += (dz / d) * push;
        } else {
          this.playerPos.x += pRadius;
        }
      }
    }

    // Vertical physics & stair/2nd-floor grounding
    const groundY = this.map.getGroundHeightAt(this.playerPos.x, this.playerPos.z, this.playerPos.y);
    if (!this.isGrounded) {
      this.playerVelY -= 19.5 * dt;
      this.playerPos.y += this.playerVelY * dt;
      if (this.playerPos.y <= groundY) {
        this.playerPos.y = groundY;
        this.playerVelY = 0;
        this.isGrounded = true;
      }
    } else {
      if (this.playerPos.y > groundY + 0.35) {
        this.isGrounded = false;
        this.coyoteTimer = 0.12;
      } else {
        this.playerPos.y = THREE.MathUtils.damp(this.playerPos.y, groundY, 22, dt);
      }
    }
    if (this.coyoteTimer > 0) this.coyoteTimer -= dt;

    // Footstep sound cadence
    if (this.isGrounded && horizSpeed > 1.2) {
      this.walkPhase += dt * (4.2 + horizSpeed * 0.95);
      this.footstepTimer -= dt;
      if (this.footstepTimer <= 0) {
        this.audio.playFootstep(wantsSprint);
        this.footstepTimer = wantsSprint ? 0.29 : this.isCrouching ? 0.52 : 0.4;
      }
    }

    // Character yaw alignment (always align toward camera aim direction for crisp TPS shooting)
    const targetPlayerYaw = this.camYaw + Math.PI;
    let yDiff = targetPlayerYaw - this.playerYaw;
    while (yDiff > Math.PI) yDiff -= Math.PI * 2;
    while (yDiff < -Math.PI) yDiff += Math.PI * 2;
    this.playerYaw += yDiff * Math.min(1, dt * 16);

    this.playerRig.root.position.copy(this.playerPos);
    this.playerRig.root.rotation.y = this.playerYaw;

    // 2. Weapon Reload & Cooldown Timers
    if (this.reloading) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        const spec = WEAPON_SPECS[this.currentWeapon];
        const st = this.ammoState[this.currentWeapon];
        const needed = spec.magSize - st.mag;
        const take = this.mode === 'free' ? needed : Math.min(needed, st.reserve);
        st.mag += take;
        if (this.mode !== 'free') st.reserve -= take;
        this.reloading = false;
      }
    }

    if (this.fireCooldown > 0) this.fireCooldown -= dt;
    this.recoilOffset = THREE.MathUtils.damp(this.recoilOffset, 0, 14, dt);
    this.cameraShake = THREE.MathUtils.damp(this.cameraShake, 0, 12, dt);

    // Animate player soldier rig
    animateSoldierRig(
      this.playerRig,
      {
        speedNormalized: horizSpeed / 5.8,
        isCrouching: this.isCrouching,
        isAiming: this.isAiming(),
        isGrounded: this.isGrounded,
        recoilAmount: this.recoilOffset,
        aimPitch: this.camPitch,
        walkPhase: this.walkPhase,
      },
      dt
    );

    // 3. Camera: First-Person Magnified Scope View when Aiming, Third-Person when hip-fire
    const aiming = this.isAiming();
    const spec = WEAPON_SPECS[this.currentWeapon];
    const targetFov = aiming ? spec.adsFov : wantsSprint ? 70 : 64;
    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, aiming ? 16 : 12, dt);
    this.camera.updateProjectionMatrix();

    // Hide third-person body in first-person scope view so helmet/shoulder never blocks the lens
    this.playerRig.root.visible = !aiming;

    const cosP = Math.cos(this.camPitch);
    const sinP = Math.sin(this.camPitch);

    if (aiming) {
      const eyeY = this.isCrouching ? 1.28 : 1.72;
      _camTarget.set(this.playerPos.x, this.playerPos.y + eyeY, this.playerPos.z);
      _camDesired.copy(_camTarget);

      if (this.cameraShake > 0.001) {
        _camDesired.x += (Math.random() - 0.5) * this.cameraShake * 0.45;
        _camDesired.y += (Math.random() - 0.5) * this.cameraShake * 0.45;
      }

      this.camera.position.lerp(_camDesired, 1 - Math.exp(-38 * dt));
      const lookAheadX = _camTarget.x - sinY * cosP * 30;
      const lookAheadY = _camTarget.y - sinP * 30 + this.recoilOffset * 4;
      const lookAheadZ = _camTarget.z - cosY * cosP * 30;
      this.camera.lookAt(lookAheadX, lookAheadY, lookAheadZ);
    } else {
      const shoulderOffset = 0.72;
      const camHeight = (this.isCrouching ? 1.25 : 1.72) + 0.05;
      const camDist = 3.55;

      const pivotX = this.playerPos.x + cosY * shoulderOffset;
      const pivotY = this.playerPos.y + camHeight;
      const pivotZ = this.playerPos.z - sinY * shoulderOffset;

      const idealX = pivotX + sinY * cosP * camDist;
      const idealY = pivotY + sinP * camDist;
      const idealZ = pivotZ + cosY * cosP * camDist;

      // Camera wall collision check
      _camTarget.set(pivotX, pivotY, pivotZ);
      _camDesired.set(idealX, Math.max(0.45, idealY), idealZ);
      _camDir.subVectors(_camDesired, _camTarget);
      const maxCamDist = _camDir.length();
      _camDir.divideScalar(maxCamDist);

      this.raycaster.set(_camTarget, _camDir);
      this.raycaster.near = 0.2;
      this.raycaster.far = maxCamDist;
      const camHits = this.raycaster.intersectObjects(this.map.raycastMeshes, false);
      if (camHits.length > 0) {
        const safeDist = Math.max(0.65, camHits[0].distance - 0.25);
        _camDesired.copy(_camTarget).addScaledVector(_camDir, safeDist);
      }

      // Apply decaying camera shake
      if (this.cameraShake > 0.001) {
        _camDesired.x += (Math.random() - 0.5) * this.cameraShake;
        _camDesired.y += (Math.random() - 0.5) * this.cameraShake;
      }

      this.camera.position.lerp(_camDesired, 1 - Math.exp(-20 * dt));
      const lookAheadX = pivotX - sinY * cosP * 18;
      const lookAheadY = pivotY - sinP * 18 + this.recoilOffset * 4;
      const lookAheadZ = pivotZ - cosY * cosP * 18;
      this.camera.lookAt(lookAheadX, lookAheadY, lookAheadZ);
    }

    this.camera.updateMatrixWorld();
    this.playerRig.root.updateMatrixWorld(true);

    // 3b. Crosshair target detection & Fire (in sniper mode require manual trigger for precision)
    this.targetUnderCrosshair = this.checkTargetUnderCrosshair(spec.range);
    const wantsManualFire = this.mouseFiring || this.touchFiring;
    const wantsAutoTargetFire =
      this.mode !== 'sniper' && Boolean(this.settings.autoFireOnEnemy && this.targetUnderCrosshair);
    if ((wantsManualFire || wantsAutoTargetFire) && !this.reloading && this.fireCooldown <= 0) {
      this.firePlayerWeapon();
      if (!spec.automatic) {
        this.mouseFiring = false;
        this.touchFiring = false;
      }
    }

    // 4. Update Pickups, Objectives, Enemies
    this.updatePickups(dt);
    this.updateObjectivesAndModes(dt);

    const aliveBefore = this.enemyManager.getAliveCount();
    this.audio.setCombatIntensity(aliveBefore > 0 && this.mode !== 'free');

    this.enemyManager.update(dt, this.playerPos, this.camera.position, this.health <= 0, (enemy, origin, hitPlayer, dmg, endPt) => {
      const dist = origin.distanceTo(this.playerPos);
      this.audio.playGunshot(enemy.weaponId, Math.max(0.12, 1 - dist / 65));
      this.spawnTracer(origin, endPt, 0xf87171);
      if (hitPlayer) {
        this.applyPlayerDamage(dmg);
      } else {
        this.spawnImpactParticles(endPt, false);
      }
    });

    // 5. Emit throttled HUD snapshot (~20Hz)
    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= 0.05) {
      this.hudEmitTimer = 0;
      this.emitHud();
    }
  }

  private checkTargetUnderCrosshair(maxRange: number): boolean {
    const enemyMeshes: THREE.Object3D[] = [];
    for (const e of this.enemyManager.enemies) {
      if (e.state !== 'dead') enemyMeshes.push(e.rig.root);
    }
    if (enemyMeshes.length === 0) return false;

    const rayTargets: THREE.Object3D[] = [...this.map.raycastMeshes, ...enemyMeshes];
    this.raycaster.setFromCamera(_screenCenter, this.camera);
    this.raycaster.near = 0.5;
    this.raycaster.far = maxRange;
    const hits = this.raycaster.intersectObjects(rayTargets, true);
    return hits.length > 0 && hits[0].object.userData.enemyId !== undefined;
  }

  private firePlayerWeapon(): void {
    const spec = WEAPON_SPECS[this.currentWeapon];
    const st = this.ammoState[this.currentWeapon];
    if (st.mag <= 0) {
      this.triggerReload();
      return;
    }

    if (this.mode !== 'free') st.mag--;
    this.fireCooldown = 1 / spec.fireRate;
    this.recoilOffset = Math.min(0.14, this.recoilOffset + spec.recoilKick);
    this.cameraShake = Math.min(0.12, this.cameraShake + spec.recoilKick * 1.1);
    this.camPitch = THREE.MathUtils.clamp(
      this.camPitch - spec.recoilKick * 0.45,
      -0.55,
      this.mode === 'sniper' ? 0.96 : 0.72
    );

    this.playerRig.muzzleFlash.visible = !this.isAiming();
    this.muzzleFlashTimer = 0.05;
    this.audio.playGunshot(this.currentWeapon, 1.0);
    if (this.mode !== 'sniper') {
      this.enemyManager.alertNearby(this.playerPos, 32);
    }

    if (this.isAiming()) {
      this.camera.getWorldDirection(_shootDir);
      _shootOrigin.copy(this.camera.position).addScaledVector(_shootDir, 0.5);
      _shootOrigin.y -= 0.08;
    } else {
      this.playerRig.muzzlePoint.getWorldPosition(_shootOrigin);
    }

    // Collect raycast targets (map walls + alive enemies + free mode targets)
    const enemyMeshes: THREE.Object3D[] = [];
    for (const e of this.enemyManager.enemies) {
      if (e.state !== 'dead') enemyMeshes.push(e.rig.root);
    }
    const targetMeshes: THREE.Object3D[] = [...this.map.raycastMeshes, ...enemyMeshes];
    if (this.mode === 'free') {
      for (const ft of this.freeModeTargets) targetMeshes.push(ft.mesh);
    }

    // Center-screen camera ray establishes exact aim focal point
    this.raycaster.setFromCamera(_screenCenter, this.camera);
    this.raycaster.near = 0.5;
    this.raycaster.far = spec.range;
    const camAimHits = this.raycaster.intersectObjects(targetMeshes, true);
    const focalPoint =
      camAimHits.length > 0
        ? camAimHits[0].point.clone()
        : this.raycaster.ray.origin.clone().addScaledVector(this.raycaster.ray.direction, spec.range);

    const spread =
      this.mode === 'sniper'
        ? this.isAiming()
          ? 0.0004
          : 0.003
        : this.isAiming()
        ? spec.spreadAds
        : spec.spreadBase;
    this.shotsFired++;
    let registeredHitThisShot = false;
    let lastMissEndPt: THREE.Vector3 | null = null;
    let lastMissRay: THREE.Ray | null = null;

    for (let p = 0; p < spec.pellets; p++) {
      _shootDir.subVectors(focalPoint, _shootOrigin).normalize();
      _shootDir.x += (Math.random() - 0.5) * spread;
      _shootDir.y += (Math.random() - 0.5) * spread;
      _shootDir.z += (Math.random() - 0.5) * spread;
      _shootDir.normalize();

      this.raycaster.set(_shootOrigin, _shootDir);
      this.raycaster.near = 0.1;
      this.raycaster.far = spec.range;
      const hits = this.raycaster.intersectObjects(targetMeshes, true);

      let endPt = _shootOrigin.clone().addScaledVector(_shootDir, spec.range);
      if (hits.length > 0) {
        const hit = hits[0];
        endPt = hit.point.clone();

        const enemyId = hit.object.userData.enemyId as number | undefined;
        if (enemyId !== undefined) {
          const isHead = Boolean(hit.object.userData.isHead);
          const dmg =
            this.mode === 'sniper'
              ? 220
              : Math.round(spec.damage * (isHead ? spec.headshotMult : 1));
          const res = this.enemyManager.damageEnemy(enemyId, dmg, this.playerPos);
          if (res) {
            registeredHitThisShot = true;
            this.hitMarkerTimer = 0.16;
            this.audio.playHitmarker(isHead);
            this.spawnImpactParticles(endPt, true);
            if (res.killed) {
              this.kills++;
              if (isHead) this.headshots++;
              this.score += isHead ? 150 : 100;
              this.killMarkerTimer = 0.35;

              // Restore +10 on the 100-scale health bar (15 HP out of 150 maxHealth) on enemy kill
              const displayHeal = 10;
              const actualHeal = Math.round((displayHeal / 100) * this.maxHealth);
              this.health = Math.min(this.maxHealth, this.health + actualHeal);
              this.armor = Math.min(100, this.armor + 8);
              this.lastHealAmount = displayHeal;
              this.healFlashTimer = 1.4;
              this.audio.playPickup();
            }
          }
        } else {
          // Check Free Mode target board
          const freeT = this.freeModeTargets.find((ft) => hit.object.parent === ft.mesh);
          if (freeT) {
            freeT.hitTimer = 0.25;
            this.hitMarkerTimer = 0.16;
            this.audio.playHitmarker(true);
            registeredHitThisShot = true;
          }
          this.spawnImpactParticles(endPt, false);
          lastMissEndPt = endPt.clone();
          lastMissRay = this.raycaster.ray.clone();
        }
      } else {
        lastMissEndPt = endPt.clone();
        lastMissRay = this.raycaster.ray.clone();
      }
      this.spawnTracer(_shootOrigin, endPt, 0xfde68a);
    }

    // In Sniper Mode, if a shot misses beside an enemy, trigger immediate lethal enemy counter-fire!
    if (this.mode === 'sniper' && !registeredHitThisShot && !this.sniperAmbushActive && lastMissEndPt && lastMissRay) {
      const closestPt = new THREE.Vector3();
      const enemyCenter = new THREE.Vector3();
      let missedNearEnemy = false;
      for (const e of this.enemyManager.enemies) {
        if (e.state === 'dead') continue;
        enemyCenter.set(e.position.x, e.position.y + 1.15, e.position.z);
        lastMissRay.closestPointToPoint(enemyCenter, closestPt);
        const distToRay = closestPt.distanceTo(enemyCenter);
        const distToImpact = lastMissEndPt.distanceTo(e.position);
        if (distToRay <= 10 || distToImpact <= 16) {
          missedNearEnemy = true;
          break;
        }
      }
      if (missedNearEnemy) {
        this.sniperAmbushActive = true;
        this.sniperAmbushTimer = 0.55;
        this.enemyManager.triggerSniperAmbush();
        this.audio.playPlayerDamage();
        this.emitHud();
      }
    }

    if (registeredHitThisShot) this.shotsHit++;
    if (st.mag === 0 && st.reserve > 0) {
      this.triggerReload();
    }
  }

  private applyPlayerDamage(amount: number): void {
    if (this.mode === 'free' || this.health <= 0) return;
    this.timeSinceDamage = 0;
    let remaining = amount;
    if (this.armor > 0) {
      const absorbed = Math.min(this.armor, remaining * 0.65);
      this.armor = Math.max(0, this.armor - absorbed);
      remaining -= absorbed;
    }
    this.health = Math.max(0, this.health - remaining);
    this.damageFlashTimer = 0.28;
    this.cameraShake = Math.min(0.14, this.cameraShake + 0.06);
    this.audio.playPlayerDamage();

    if (this.health <= 0) {
      this.finishSession('gameover');
    }
  }

  private updatePickups(dt: number): void {
    for (const p of this.pickupProps) {
      if (p.cooldown > 0) {
        p.cooldown -= dt;
        p.mesh.visible = p.cooldown <= 0;
        continue;
      }
      p.mesh.children[0].rotation.y += dt * 1.6;
      if (this.playerPos.distanceTo(p.position) < 1.8) {
        let used = false;
        if (p.type === 'health' && (this.health < this.maxHealth || this.armor < 100)) {
          this.health = Math.min(this.maxHealth, this.health + 60);
          this.armor = Math.min(100, this.armor + 25);
          used = true;
        } else if (p.type === 'ammo') {
          const spec = WEAPON_SPECS[this.currentWeapon];
          this.ammoState[this.currentWeapon].reserve = Math.min(
            spec.reserveMax,
            this.ammoState[this.currentWeapon].reserve + spec.magSize * 2
          );
          used = true;
        }
        if (used) {
          this.audio.playPickup();
          p.cooldown = 16;
          p.mesh.visible = false;
        }
      }
    }

    // Free mode target hit wobble
    for (const ft of this.freeModeTargets) {
      if (ft.hitTimer > 0) {
        ft.hitTimer -= dt;
        ft.mesh.rotation.x = Math.sin(ft.hitTimer * 35) * 0.35;
      } else {
        ft.mesh.rotation.x = THREE.MathUtils.damp(ft.mesh.rotation.x, 0, 10, dt);
      }
    }
  }

  private updateObjectivesAndModes(dt: number): void {
    if (this.mode === 'story') {
      const mission = STORY_MISSIONS[this.missionIndex];
      if (mission.type === 'intel' || mission.type === 'sabotage') {
        for (const obj of this.objectiveProps) {
          if (obj.completed) continue;
          obj.mesh.children[0].rotation.y += dt * 1.8;
          if (this.playerPos.distanceTo(obj.position) < 2.2) {
            obj.progress += dt;
            const needTime = mission.type === 'intel' ? 0.35 : 1.5;
            if (obj.progress >= needTime) {
              obj.completed = true;
              obj.mesh.visible = false;
              this.score += 250;
              this.audio.playPickup();
              // Sabotaging a jammer alerts nearby guards!
              if (mission.type === 'sabotage') {
                this.enemyManager.alertNearby(this.playerPos, 35);
              }
            }
          } else {
            obj.progress = Math.max(0, obj.progress - dt * 0.5);
          }
        }
        const doneCount = this.objectiveProps.filter((o) => o.completed).length;
        if (doneCount >= mission.targetCount) {
          this.finishSession('victory');
        }
      } else {
        // Eliminate 8 & Extract
        const alive = this.enemyManager.getAliveCount();
        if (alive === 0 && this.extractionRing) {
          this.extractionRing.visible = true;
          this.extractionRing.rotation.z += dt * 1.4;
          if (this.playerPos.distanceTo(this.map.extractionPoint) < 3.4) {
            this.finishSession('victory');
          }
        }
      }
    } else if (this.mode === 'survival') {
      const alive = this.enemyManager.getAliveCount();
      if (alive === 0) {
        if (this.wavePauseTimer <= 0) {
          this.wavePauseTimer = 3.2;
          this.audio.playMissionComplete();
          this.health = Math.min(this.maxHealth, this.health + 45);
          this.armor = Math.min(100, this.armor + 20);
        } else {
          this.wavePauseTimer -= dt;
          if (this.wavePauseTimer <= 0) {
            this.wave++;
            this.spawnSurvivalWave(this.wave);
          }
        }
      }
    } else if (this.mode === 'sniper') {
      if (this.sniperAmbushActive) {
        this.sniperAmbushTimer -= dt;
        if (this.sniperAmbushTimer <= 0 && this.health > 0) {
          this.applyPlayerDamage(350);
        }
      } else if (this.enemyManager.getAliveCount() === 0) {
        this.finishSession('victory');
      }
    } else {
      // Free mode: respawn skirmishers gently if all defeated so player always has combat practice
      if (this.enemyManager.getAliveCount() === 0) {
        for (let i = 0; i < 3; i++) {
          const sp = this.map.enemySpawns[(i * 3) % this.map.enemySpawns.length];
          if (sp.distanceTo(this.playerPos) > 15) {
            this.enemyManager.spawnEnemy(sp, 'rifleman', false);
          }
        }
      }
    }
  }

  private finishSession(outcome: 'victory' | 'gameover'): void {
    if (outcome === 'victory') {
      this.audio.playMissionComplete();
    }
    this.screen = outcome;
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock();
    }
    const accuracy = this.shotsFired > 0 ? Math.round((this.shotsHit / this.shotsFired) * 100) : 0;
    this.callbacks.onMissionResult(outcome, {
      kills: this.kills,
      headshots: this.headshots,
      wave: this.wave,
      accuracy,
      missionCompleted: outcome === 'victory' && this.mode === 'story' ? this.missionIndex + 1 : 0,
    });
  }

  private spawnTracer(start: THREE.Vector3, end: THREE.Vector3, colorHex: number): void {
    const geom = new THREE.BufferGeometry().setFromPoints([start.clone(), end.clone()]);
    const mat = new THREE.LineBasicMaterial({ color: colorHex, transparent: true, opacity: 0.85 });
    const line = new THREE.Line(geom, mat);
    this.scene.add(line);
    this.tracers.push({ line, life: 0.075, maxLife: 0.075 });
  }

  private spawnImpactParticles(pos: THREE.Vector3, isBlood: boolean): void {
    const count = this.settings.graphicsQuality === 'low' ? 2 : 5;
    const mat = isBlood ? this.bloodMat : Math.random() > 0.4 ? this.sparkMat : this.dustMat;
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(this.particleGeo, mat);
      m.position.copy(pos);
      this.scene.add(m);
      this.particles.push({
        mesh: m,
        vel: new THREE.Vector3((Math.random() - 0.5) * 5, 1.5 + Math.random() * 3.5, (Math.random() - 0.5) * 5),
        life: 0.28 + Math.random() * 0.15,
        maxLife: 0.4,
      });
    }
  }

  private updateFx(dt: number): void {
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const t = this.tracers[i];
      t.life -= dt;
      if (t.life <= 0) {
        this.scene.remove(t.line);
        t.line.geometry.dispose();
        (t.line.material as THREE.Material).dispose();
        this.tracers.splice(i, 1);
      } else {
        (t.line.material as THREE.LineBasicMaterial).opacity = t.life / t.maxLife;
      }
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      p.vel.y -= 12 * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      const s = Math.max(0.01, p.life / p.maxLife);
      p.mesh.scale.setScalar(s);
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        this.particles.splice(i, 1);
      }
    }
  }

  private emitHud(): void {
    const st = this.ammoState[this.currentWeapon];
    const spec = WEAPON_SPECS[this.currentWeapon];

    // Objective progress & distance
    let objText = 'استكشف المنطقة العسكرية وتدرب على التصويب';
    let objProg = 0;
    let objTarget = 1;
    let objDist: number | null = null;
    let hint: string | null = null;

    if (this.mode === 'story') {
      const m = STORY_MISSIONS[this.missionIndex];
      objText = m.objectiveLabelAr;
      if (m.type === 'intel' || m.type === 'sabotage') {
        objProg = this.objectiveProps.filter((o) => o.completed).length;
        objTarget = m.targetCount;
        let nearest = Infinity;
        for (const o of this.objectiveProps) {
          if (o.completed) continue;
          const d = this.playerPos.distanceTo(o.position);
          if (d < nearest) nearest = d;
          if (d < 2.6 && m.type === 'sabotage') {
            hint = 'جاري تعطيل جهاز التشويش...';
          }
        }
        if (nearest < Infinity) objDist = Math.round(nearest);
      } else {
        const alive = this.enemyManager.getAliveCount();
        objTarget = m.targetCount;
        objProg = Math.max(0, m.targetCount - alive);
        if (alive === 0) {
          objText = 'توجّه إلى مهبط المروحية في الساحة الوسطى للإخلاء';
          objDist = Math.round(this.playerPos.distanceTo(this.map.extractionPoint));
        }
      }
    } else if (this.mode === 'survival') {
      objText = this.wavePauseTimer > 0 ? `الاستعداد للموجة ${this.wave + 1}...` : `الموجة ${this.wave} — اقضِ على جميع الأعداء`;
      objProg = this.kills;
      objTarget = this.wave * 2 + 3;
    } else if (this.mode === 'sniper') {
      const totalTargets = this.map.sniperTargetSpawns.length;
      objText = 'اقنص الأعداء شخصاً تلو الآخر — أي طلقة بجانب العدو تكشفك فوراً';
      objProg = this.kills;
      objTarget = totalTargets;
      if (this.sniperAmbushActive) {
        hint = 'أخطأت الهدف! الأعداء يطلقون النار عليك الآن!';
      }
      let nearest = Infinity;
      for (const e of this.enemyManager.enemies) {
        if (e.state === 'dead') continue;
        const d = this.playerPos.distanceTo(e.position);
        if (d < nearest) nearest = d;
      }
      if (nearest < Infinity) objDist = Math.round(nearest);
    }

    // Build radar blips relative to camera yaw
    const radarRange = 45;
    const blips: RadarBlip[] = [];
    const cosY = Math.cos(-this.camYaw);
    const sinY = Math.sin(-this.camYaw);
    const toRadar = (worldPos: THREE.Vector3) => {
      const dx = worldPos.x - this.playerPos.x;
      const dz = worldPos.z - this.playerPos.z;
      const rx = (dx * cosY - dz * sinY) / radarRange;
      const rz = (dx * sinY + dz * cosY) / radarRange;
      const len = Math.hypot(rx, rz);
      if (len > 1) return { x: rx / len, z: rz / len };
      return { x: rx, z: rz };
    };

    for (const e of this.enemyManager.enemies) {
      if (e.state === 'dead') continue;
      const r = toRadar(e.position);
      blips.push({ x: r.x, z: r.z, type: 'enemy', alerted: e.state !== 'patrol' });
    }
    for (const o of this.objectiveProps) {
      if (o.completed) continue;
      const r = toRadar(o.position);
      blips.push({ x: r.x, z: r.z, type: 'objective' });
    }
    if (this.extractionRing?.visible) {
      const r = toRadar(this.map.extractionPoint);
      blips.push({ x: r.x, z: r.z, type: 'objective' });
    }

    this.callbacks.onHudUpdate({
      health: Math.round(this.health),
      maxHealth: this.maxHealth,
      armor: Math.round(this.armor),
      stamina: Math.round(this.stamina),
      weaponId: this.currentWeapon,
      ammoInMag: st.mag,
      ammoReserve: st.reserve,
      reloading: this.reloading,
      reloadProgress: this.reloading ? 1 - Math.max(0, this.reloadTimer / spec.reloadTime) : 0,
      isAiming: this.isAiming(),
      isCrouching: this.isCrouching,
      isSprinting: this.stamina < 95 && (this.keys['ShiftLeft'] || Math.hypot(this.touchMoveX, this.touchMoveY) > 0.85),
      score: this.score,
      kills: this.kills,
      headshots: this.headshots,
      shotsFired: this.shotsFired,
      shotsHit: this.shotsHit,
      wave: this.wave,
      enemiesAlive: this.enemyManager.getAliveCount(),
      missionIndex: this.missionIndex,
      missionTitleAr:
        this.mode === 'story'
          ? STORY_MISSIONS[this.missionIndex].titleAr
          : this.mode === 'survival'
          ? `نمط البقاء · الموجة ${this.wave}`
          : this.mode === 'sniper'
          ? 'نمط القناص · برج المراقبة العالي'
          : 'النمط الحر · استكشاف وتدريب',
      objectiveTextAr: objText,
      objectiveProgress: objProg,
      objectiveTarget: objTarget,
      objectiveDistanceMeters: objDist,
      hitMarkerTimer: this.hitMarkerTimer,
      killMarkerTimer: this.killMarkerTimer,
      damageFlashTimer: this.damageFlashTimer,
      healFlashTimer: this.healFlashTimer,
      lastHealAmount: this.lastHealAmount,
      crosshairSpread: (this.isAiming() ? 0.45 : 1.0) + this.recoilOffset * 18,
      targetUnderCrosshair: this.targetUnderCrosshair,
      zoneNameAr: this.map.getZoneNameAr(this.playerPos.x, this.playerPos.z),
      interactionHintAr: hint,
      radarBlips: blips,
      elapsedSeconds: Math.floor(this.elapsedSeconds),
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('mousedown', this.onMouseDown);
    window.removeEventListener('mouseup', this.onMouseUp);
    window.removeEventListener('mousemove', this.onMouseMove);
    window.removeEventListener('contextmenu', this.onContextMenu);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);

    this.audio.dispose();
    this.textures.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
