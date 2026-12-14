export type GameMode = 'story' | 'survival' | 'free' | 'sniper';

export type GameScreen = 'menu' | 'playing' | 'paused' | 'victory' | 'gameover' | 'exited';

export type GraphicsQuality = 'low' | 'medium' | 'high';

export type SkinId = 'desert_ops' | 'night_shadow' | 'forest_recon' | 'urban_steel';

export type WeaponId = 'assault' | 'smg' | 'shotgun' | 'sniper';

export type TouchMode = 'auto' | 'always' | 'off';

export interface SoldierSkin {
  id: SkinId;
  nameAr: string;
  subtitleAr: string;
  primaryColor: number;
  secondaryColor: number;
  armorColor: number;
  helmetColor: number;
  visorColor: number;
  swatchHex: string;
  accentHex: string;
}

export interface WeaponSpec {
  id: WeaponId;
  nameAr: string;
  shortAr: string;
  magSize: number;
  reserveMax: number;
  fireRate: number; // shots per second
  damage: number;
  headshotMult: number;
  reloadTime: number; // seconds
  spreadBase: number;
  spreadAds: number;
  pellets: number;
  range: number;
  recoilKick: number;
  automatic: boolean;
  adsFov: number;
}

export interface GameSettings {
  graphicsQuality: GraphicsQuality;
  shadowsEnabled: boolean;
  aimSensitivity: number; // 0.2 - 3.0
  adsSensitivity: number; // 0.2 - 2.5
  autoFireOnEnemy: boolean;
  masterVolume: number; // 0 - 1
  sfxVolume: number; // 0 - 1
  musicVolume: number; // 0 - 1
  muted: boolean;
  touchMode: TouchMode;
  selectedSkin: SkinId;
}

export interface GameProgress {
  completedStoryMissions: number;
  highestSurvivalWave: number;
  totalKills: number;
  bestAccuracy: number;
}

export interface SaveData {
  settings: GameSettings;
  progress: GameProgress;
}

export interface StoryMission {
  id: number;
  titleAr: string;
  briefingAr: string;
  objectiveLabelAr: string;
  type: 'intel' | 'sabotage' | 'eliminate_extract';
  targetCount: number;
}

export interface RadarBlip {
  x: number; // normalized -1 to 1 relative to player forward
  z: number;
  type: 'enemy' | 'objective' | 'pickup';
  alerted?: boolean;
}

export interface HudSnapshot {
  health: number;
  maxHealth: number;
  armor: number;
  stamina: number;
  weaponId: WeaponId;
  ammoInMag: number;
  ammoReserve: number;
  reloading: boolean;
  reloadProgress: number;
  isAiming: boolean;
  isCrouching: boolean;
  isSprinting: boolean;
  score: number;
  kills: number;
  headshots: number;
  shotsFired: number;
  shotsHit: number;
  wave: number;
  enemiesAlive: number;
  missionIndex: number;
  missionTitleAr: string;
  objectiveTextAr: string;
  objectiveProgress: number;
  objectiveTarget: number;
  objectiveDistanceMeters: number | null;
  hitMarkerTimer: number;
  killMarkerTimer: number;
  damageFlashTimer: number;
  healFlashTimer: number;
  lastHealAmount: number;
  crosshairSpread: number;
  targetUnderCrosshair: boolean;
  zoneNameAr: string;
  interactionHintAr: string | null;
  radarBlips: RadarBlip[];
  elapsedSeconds: number;
}

export const SOLDIER_SKINS: Record<SkinId, SoldierSkin> = {
  desert_ops: {
    id: 'desert_ops',
    nameAr: 'عمليات الصحراء',
    subtitleAr: 'تمويه رملي تكتيكي ودرع خفيف',
    primaryColor: 0x9c8663,
    secondaryColor: 0x5c4d37,
    armorColor: 0x3b352c,
    helmetColor: 0x8c7755,
    visorColor: 0xd97706,
    swatchHex: '#9c8663',
    accentHex: '#d97706',
  },
  night_shadow: {
    id: 'night_shadow',
    nameAr: 'الشبح الليلي',
    subtitleAr: 'بدلة اقتحام داكنة ونظارة رؤية',
    primaryColor: 0x22272e,
    secondaryColor: 0x14171c,
    armorColor: 0x2d333b,
    helmetColor: 0x1b1f24,
    visorColor: 0x38bdf8,
    swatchHex: '#22272e',
    accentHex: '#38bdf8',
  },
  forest_recon: {
    id: 'forest_recon',
    nameAr: 'الاستطلاع الجبلي',
    subtitleAr: 'زي زيتي عسكري للمناطق الوعرة',
    primaryColor: 0x4b5d3b,
    secondaryColor: 0x2f3b25,
    armorColor: 0x2a2f26,
    helmetColor: 0x425234,
    visorColor: 0x84cc16,
    swatchHex: '#4b5d3b',
    accentHex: '#84cc16',
  },
  urban_steel: {
    id: 'urban_steel',
    nameAr: 'فولاذ المدن',
    subtitleAr: 'تجهيز ثقيل للمواجهات المباشرة',
    primaryColor: 0x4f5661,
    secondaryColor: 0x2c3138,
    armorColor: 0x1f242b,
    helmetColor: 0x3d434d,
    visorColor: 0xef4444,
    swatchHex: '#4f5661',
    accentHex: '#ef4444',
  },
};

export const WEAPON_SPECS: Record<WeaponId, WeaponSpec> = {
  assault: {
    id: 'assault',
    nameAr: 'بندقية هجومية M4',
    shortAr: 'M4',
    magSize: 30,
    reserveMax: 180,
    fireRate: 8.5,
    damage: 28,
    headshotMult: 1.85,
    reloadTime: 1.55,
    spreadBase: 0.022,
    spreadAds: 0.006,
    pellets: 1,
    range: 95,
    recoilKick: 0.018,
    automatic: true,
    adsFov: 32,
  },
  smg: {
    id: 'smg',
    nameAr: 'رشاش تكتيكي MPX',
    shortAr: 'MPX',
    magSize: 40,
    reserveMax: 240,
    fireRate: 12.5,
    damage: 19,
    headshotMult: 1.7,
    reloadTime: 1.25,
    spreadBase: 0.032,
    spreadAds: 0.012,
    pellets: 1,
    range: 65,
    recoilKick: 0.013,
    automatic: true,
    adsFov: 38,
  },
  shotgun: {
    id: 'shotgun',
    nameAr: 'بندقية اقتحام M870',
    shortAr: 'M870',
    magSize: 8,
    reserveMax: 48,
    fireRate: 1.35,
    damage: 21,
    headshotMult: 1.5,
    reloadTime: 1.85,
    spreadBase: 0.075,
    spreadAds: 0.052,
    pellets: 6,
    range: 34,
    recoilKick: 0.055,
    automatic: false,
    adsFov: 42,
  },
  sniper: {
    id: 'sniper',
    nameAr: 'قناصة تكتيكية SR-25',
    shortAr: 'SR-25',
    magSize: 8,
    reserveMax: 40,
    fireRate: 1.2,
    damage: 92,
    headshotMult: 2.2,
    reloadTime: 2.1,
    spreadBase: 0.028,
    spreadAds: 0.0015,
    pellets: 1,
    range: 145,
    recoilKick: 0.048,
    automatic: false,
    adsFov: 16,
  },
};

export const WEAPON_ORDER: WeaponId[] = ['assault', 'smg', 'shotgun', 'sniper'];

export const STORY_MISSIONS: StoryMission[] = [
  {
    id: 1,
    titleAr: 'المهمة الأولى: استعادة البيانات المشفرة',
    briefingAr: 'تسلل إلى المبنى الإداري والمستودع لجمع حقائب البيانات العسكرية قبل تدميرها.',
    objectiveLabelAr: 'اجمع حقائب البيانات الاستخباراتية',
    type: 'intel',
    targetCount: 3,
  },
  {
    id: 2,
    titleAr: 'المهمة الثانية: تعطيل أجهزة التشويش',
    briefingAr: 'تنتشر أجهزة التشويش في منطقة الحاويات والساحة. اقترب منها لتعطيلها ومواجهة الحراس.',
    objectiveLabelAr: 'عطّل محطات التشويش اللاسلكي',
    type: 'sabotage',
    targetCount: 3,
  },
  {
    id: 3,
    titleAr: 'المهمة الثالثة: كسر الحصار والإخلاء',
    briefingAr: 'اقضِ على فرقة النخبة المعادية ثم توجّه إلى مهبط المروحية في الساحة الوسطى للإخلاء.',
    objectiveLabelAr: 'صفِّ الأعداء وتوجّه إلى نقطة الإخلاء',
    type: 'eliminate_extract',
    targetCount: 8,
  },
];
