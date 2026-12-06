export type SocialRank = 'adventurer' | 'baron' | 'count' | 'duke' | 'king' | 'emperor';

export type OriginPath =
  | 'sword_mercenary'
  | 'shadow_schemer'
  | 'gold_merchant'
  | 'lore_scholar'
  | 'landed_count';

export type WeaponType = 'sword' | 'axe' | 'lance' | 'bow' | 'tome';

export type WeaponTriangleAdvantage = 'advantage' | 'disadvantage' | 'neutral';

export type TerrainType = 'plains' | 'forest' | 'fortress' | 'mountains' | 'ruins' | 'water';

export type TraitId =
  | 'ambitious'
  | 'just'
  | 'ruthless'
  | 'schemer'
  | 'herculean'
  | 'genius'
  | 'charismatic'
  | 'mystic'
  | 'greedy'
  | 'brave';

export interface CharacterStats {
  martial: number; // Command & physical might
  prowess: number; // Speed, evasion & duel skill
  stewardship: number; // Domain taxes & trade
  intrigue: number; // Schemes, hooks & crit rate
  learning: number; // Lore, ruins, magic & medicine
}

export interface CombatStats {
  hp: number;
  maxHp: number;
  strength: number;
  magic: number;
  speed: number;
  skill: number; // Affects Hit % and Crit %
  defense: number;
  resistance: number;
  movement: number;
}

export interface WeaponDef {
  id: string;
  name: string;
  type: WeaponType;
  might: number;
  hit: number;
  crit: number;
  weight: number;
  minRange: number;
  maxRange: number;
  targetsResistance?: boolean;
  description: string;
}

export interface BattalionDef {
  id: string;
  name: string;
  troops: number;
  maxTroops: number;
  mightBonus: number;
  defenseBonus: number;
  avoidBonus: number;
  gambitName: string;
}

export interface SecretHook {
  id: string;
  targetId: string;
  secretDescription: string;
  strength: 'weak' | 'strong';
}

export interface Character {
  id: string;
  name: string;
  epithet?: string;
  houseId: string;
  age: number;
  birthYear: number;
  alive: boolean;
  deathReason?: string;
  deathYear?: number;
  gender: 'M' | 'F';
  rank: SocialRank;
  originPath: OriginPath;
  locationProvinceId: string;
  stats: CharacterStats;
  combat: CombatStats;
  weaponId: string;
  battalion?: BattalionDef;
  traits: TraitId[];
  stress: number; // 0..100
  gold: number;
  prestige: number;
  pietyOrLore: number;
  fatherId?: string;
  motherId?: string;
  spouseId?: string;
  childrenIds: string[];
  claims: string[]; // Province IDs
  opinions: Record<string, number>; // characterId -> -100..100
  hooks: SecretHook[];
  prisonerIds: string[];
  imprisonedById?: string;
  injured?: boolean;
}

export interface DynastyHouse {
  id: string;
  name: string;
  motto: string;
  crestIcon: 'crown' | 'wolf' | 'dragon' | 'stag' | 'sun' | 'raven';
  renown: number;
  founderId: string;
  headId: string;
  legacyPerks: string[];
}

export interface ProvinceBuilding {
  id: 'market' | 'barracks' | 'walls' | 'academy' | 'spy_guild';
  name: string;
  level: number;
  taxBonus: number;
  levyBonus: number;
  cost: number;
}

export interface Province {
  id: string;
  name: string;
  duchy: string;
  kingdom: string;
  terrain: TerrainType;
  holderId: string;
  liegeId?: string;
  taxIncome: number;
  levySize: number;
  development: number;
  fortLevel: number;
  x: number; // Normalized 0..1000 map coordinates
  y: number;
  neighbors: string[];
  hasAncientRuin: boolean;
  ruinExplored: boolean;
  buildings: ProvinceBuilding[];
}

export type SchemeType =
  | 'assassinate'
  | 'fabricate_claim'
  | 'discover_secret'
  | 'seduce'
  | 'abduct';

export interface ActiveScheme {
  id: string;
  type: SchemeType;
  ownerId: string;
  targetId: string;
  targetProvinceId?: string;
  progress: number; // 0..100
  successChance: number; // 5..95
  secrecy: number; // 5..95
  monthlySpeed: number;
}

export type ContractKind = 'mercenary_battle' | 'ruin_expedition' | 'caravan_trade' | 'shadow_heist';

export interface AdventureContract {
  id: string;
  title: string;
  description: string;
  kind: ContractKind;
  provinceId: string;
  patronId: string;
  difficulty: 1 | 2 | 3;
  rewardGold: number;
  rewardPrestige: number;
  grantsClaimOrFief?: boolean;
}

export interface WorldEventChoice {
  id: string;
  label: string;
  tooltip: string;
  stressDelta?: number;
  goldDelta?: number;
  prestigeDelta?: number;
  statCheck?: { stat: keyof CharacterStats; threshold: number };
  effectKind:
    | 'gain_gold'
    | 'gain_prestige'
    | 'gain_claim'
    | 'gain_hook'
    | 'marry_noble'
    | 'adopt_heir'
    | 'grant_barony'
    | 'heal_stress'
    | 'trigger_battle';
}

export interface WorldEvent {
  id: string;
  title: string;
  description: string;
  category: 'intrigue' | 'feudal' | 'family' | 'lore' | 'war';
  choices: WorldEventChoice[];
}

export interface ChronicleEntry {
  id: string;
  year: number;
  month: number;
  day: number;
  text: string;
  type: 'birth' | 'death' | 'war' | 'intrigue' | 'ascension' | 'lore';
}

// ─── Fire Emblem Tactical Battle Types ────────────────────────────────────────

export interface TacticalTile {
  x: number;
  y: number;
  terrain: TerrainType;
}

export interface TacticalUnit {
  id: string;
  characterId: string;
  name: string;
  titleOrRole: string;
  team: 'player' | 'enemy';
  isCommander: boolean;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  strength: number;
  magic: number;
  speed: number;
  skill: number;
  defense: number;
  resistance: number;
  movement: number;
  weapon: WeaponDef;
  battalion?: BattalionDef;
  hasMoved: boolean;
  hasActed: boolean;
  defeatedFate?: 'wounded' | 'captured' | 'killed';
}

export interface CombatForecast {
  attackerId: string;
  defenderId: string;
  triangle: WeaponTriangleAdvantage;
  attackerDamage: number;
  attackerHit: number;
  attackerCrit: number;
  attackerStrikes: 1 | 2;
  defenderCanCounter: boolean;
  defenderDamage: number;
  defenderHit: number;
  defenderCrit: number;
  defenderStrikes: 1 | 2;
}

export interface BattleContext {
  reason: 'contract' | 'claim_war' | 'rebellion' | 'ruin_guardians';
  provinceId: string;
  targetCharacterId?: string;
  contractId?: string;
  rewardGold: number;
  rewardPrestige: number;
  conquersProvince: boolean;
}

export interface BattleState {
  width: number;
  height: number;
  turn: number;
  phase: 'player' | 'enemy' | 'victory' | 'defeat';
  tiles: TacticalTile[][];
  units: TacticalUnit[];
  selectedUnitId: string | null;
  combatLog: string[];
  context: BattleContext;
}

export type ClockSpeed = 0 | 1 | 2 | 5;

export type MapPreset = 'continent' | 'archipelago' | 'highlands';

export interface SovereignWorldState {
  year: number;
  month: number; // 1..12
  day: number; // 1..30
  totalDays: number;
  speed: ClockSpeed;
  mapSeed?: number;
  mapPreset?: MapPreset;
  playerCharacterId: string;
  playerHouseId: string;
  characters: Record<string, Character>;
  houses: Record<string, DynastyHouse>;
  provinces: Record<string, Province>;
  activeSchemes: ActiveScheme[];
  contracts: AdventureContract[];
  activeEvent: WorldEvent | null;
  activeBattle: BattleState | null;
  pendingSuccession: {
    deceasedId: string;
    candidates: string[]; // All living children / relatives
    primaryHeirId: string;
  } | null;
  chronicle: ChronicleEntry[];
  selectedProvinceId: string;
}
