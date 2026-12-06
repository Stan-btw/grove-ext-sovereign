import type {
  AdventureContract,
  Character,
  CharacterStats,
  DynastyHouse,
  MapPreset,
  OriginPath,
  Province,
  SovereignWorldState,
  TraitId,
} from './types';
import { BATTALIONS, ORIGIN_PATHS, TRAITS, WEAPONS } from './weaponsAndTraits';

export interface FounderConfig {
  name: string;
  gender: 'M' | 'F';
  houseName: string;
  motto: string;
  crestIcon: DynastyHouse['crestIcon'];
  originPath: OriginPath;
  weaponId: string;
  traits: TraitId[];
  mapSeed?: number;
  mapPreset?: MapPreset;
}

export function buildCombatStatsFromStats(
  stats: CharacterStats,
  traits: TraitId[],
  age: number
): Character['combat'] {
  const isHerculean = traits.includes('herculean');
  const maxHp = 24 + stats.martial + (isHerculean ? 8 : 0) - (age > 55 ? 4 : 0);
  return {
    hp: maxHp,
    maxHp,
    strength: 6 + Math.floor(stats.martial * 0.7) + (traits.includes('ruthless') ? 2 : 0),
    magic: 4 + Math.floor(stats.learning * 0.8),
    speed: 6 + Math.floor(stats.prowess * 0.7) + (traits.includes('schemer') ? 2 : 0),
    skill: 7 + Math.floor((stats.martial + stats.intrigue) * 0.5),
    defense: 4 + Math.floor(stats.martial * 0.4) + (traits.includes('just') ? 2 : 0),
    resistance: 3 + Math.floor(stats.learning * 0.5),
    movement: 4,
  };
}

export function applyTraitBonuses(base: CharacterStats, traits: TraitId[]): CharacterStats {
  const result = { ...base };
  for (const tid of traits) {
    const def = TRAITS[tid];
    if (!def) continue;
    if (def.statsBonus.martial) result.martial += def.statsBonus.martial;
    if (def.statsBonus.prowess) result.prowess += def.statsBonus.prowess;
    if (def.statsBonus.stewardship) result.stewardship += def.statsBonus.stewardship;
    if (def.statsBonus.intrigue) result.intrigue += def.statsBonus.intrigue;
    if (def.statsBonus.learning) result.learning += def.statsBonus.learning;
  }
  return result;
}

export function createInitialWorld(config: FounderConfig): SovereignWorldState {
  const startYear = 1066;
  const playerHouseId = 'house_player';
  const playerCharId = 'char_founder';

  const originDef = ORIGIN_PATHS[config.originPath];
  const baseStats: CharacterStats = {
    martial: 7,
    prowess: 7,
    stewardship: 6,
    intrigue: 6,
    learning: 6,
  };
  const founderStats = applyTraitBonuses(baseStats, config.traits);
  const startProvinceId = config.originPath === 'landed_count' ? 'prov_val_2' : 'prov_val_1';

  const founder: Character = {
    id: playerCharId,
    name: config.name.trim() || 'Aedan',
    epithet: config.originPath === 'landed_count' ? 'le Jeune Seigneur' : 'le Sans-Terre',
    houseId: playerHouseId,
    age: 22,
    birthYear: startYear - 22,
    alive: true,
    gender: config.gender,
    rank: originDef.startingRank,
    originPath: config.originPath,
    locationProvinceId: startProvinceId,
    stats: founderStats,
    combat: buildCombatStatsFromStats(founderStats, config.traits, 22),
    weaponId: WEAPONS[config.weaponId] ? config.weaponId : originDef.startingWeaponId,
    battalion:
      originDef.startingRank === 'count' ? BATTALIONS.feudal_footmen : BATTALIONS.militia_band,
    traits: config.traits,
    stress: 10,
    gold: originDef.startingGold,
    prestige: originDef.startingRank === 'count' ? 180 : 60,
    pietyOrLore: 50,
    childrenIds: [],
    claims: config.originPath === 'landed_count' ? ['prov_val_3'] : [],
    opinions: {},
    hooks: [],
    prisonerIds: [],
  };

  const houses: Record<string, DynastyHouse> = {
    [playerHouseId]: {
      id: playerHouseId,
      name: config.houseName.trim() || 'Maison Vaelor',
      motto: config.motto.trim() || 'Par le Sang et la Couronne',
      crestIcon: config.crestIcon,
      renown: 100,
      founderId: playerCharId,
      headId: playerCharId,
      legacyPerks: [],
    },
    house_valdor: {
      id: 'house_valdor',
      name: 'Maison Valdor',
      motto: 'Le Lion ne plie jamais',
      crestIcon: 'crown',
      renown: 450,
      founderId: 'npc_king_valdor',
      headId: 'npc_king_valdor',
      legacyPerks: ['Sang Royal'],
    },
    house_blackthorn: {
      id: 'house_blackthorn',
      name: 'Maison Ronce-Noire',
      motto: "Dans l'ombre nous régnons",
      crestIcon: 'raven',
      renown: 290,
      founderId: 'npc_duke_malakor',
      headId: 'npc_duke_malakor',
      legacyPerks: [],
    },
    house_frostbane: {
      id: 'house_frostbane',
      name: 'Maison Givre-Fer',
      motto: 'Froid comme l’acier',
      crestIcon: 'wolf',
      renown: 320,
      founderId: 'npc_king_torin',
      headId: 'npc_king_torin',
      legacyPerks: [],
    },
  };

  const makeNpc = (
    id: string,
    name: string,
    epithet: string,
    houseId: string,
    age: number,
    gender: 'M' | 'F',
    rank: Character['rank'],
    provinceId: string,
    stats: CharacterStats,
    traits: TraitId[],
    weaponId: string,
    gold: number
  ): Character => ({
    id,
    name,
    epithet,
    houseId,
    age,
    birthYear: startYear - age,
    alive: true,
    gender,
    rank,
    originPath: 'landed_count',
    locationProvinceId: provinceId,
    stats: applyTraitBonuses(stats, traits),
    combat: buildCombatStatsFromStats(stats, traits, age),
    weaponId,
    battalion: rank === 'king' ? BATTALIONS.royal_knights : BATTALIONS.feudal_footmen,
    traits,
    stress: 15,
    gold,
    prestige: rank === 'king' ? 600 : rank === 'duke' ? 350 : 160,
    pietyOrLore: 80,
    childrenIds: [],
    claims: [],
    opinions: { [playerCharId]: 10 },
    hooks: [],
    prisonerIds: [],
  });

  const characters: Record<string, Character> = {
    [playerCharId]: founder,
    npc_king_valdor: makeNpc(
      'npc_king_valdor',
      'Roi Alaric IV',
      'le Lion d’Or',
      'house_valdor',
      46,
      'M',
      'king',
      'prov_val_1',
      { martial: 11, prowess: 9, stewardship: 10, intrigue: 7, learning: 8 },
      ['ambitious', 'just'],
      'silver_blade',
      650
    ),
    npc_princess_elena: makeNpc(
      'npc_princess_elena',
      'Princesse Éléna Valdor',
      'la Rose d’Argent',
      'house_valdor',
      20,
      'F',
      'count',
      'prov_val_1',
      { martial: 7, prowess: 8, stewardship: 9, intrigue: 10, learning: 11 },
      ['genius', 'charismatic'],
      'alchemical_tome',
      240
    ),
    npc_duke_malakor: makeNpc(
      'npc_duke_malakor',
      'Duc Malakor Ronce-Noire',
      'le Murmure',
      'house_blackthorn',
      38,
      'M',
      'duke',
      'prov_syl_1',
      { martial: 9, prowess: 10, stewardship: 8, intrigue: 14, learning: 9 },
      ['schemer', 'ruthless'],
      'crimson_halberd',
      420
    ),
    npc_lady_seraphina: makeNpc(
      'npc_lady_seraphina',
      'Dame Séraphine Ronce-Noire',
      'Lame-Vif',
      'house_blackthorn',
      23,
      'F',
      'count',
      'prov_syl_2',
      { martial: 11, prowess: 12, stewardship: 7, intrigue: 9, learning: 7 },
      ['brave', 'herculean'],
      'valdorian_spear',
      210
    ),
    npc_count_vael: makeNpc(
      'npc_count_vael',
      'Comte Gaspard de Val-Vert',
      'le Gras',
      'house_valdor',
      51,
      'M',
      'count',
      'prov_val_3',
      { martial: 5, prowess: 4, stewardship: 12, intrigue: 6, learning: 6 },
      ['greedy'],
      'war_axe',
      480
    ),
    npc_king_torin: makeNpc(
      'npc_king_torin',
      'Roi Torin Givre-Fer',
      'Brise-Montagne',
      'house_frostbane',
      42,
      'M',
      'king',
      'prov_giv_1',
      { martial: 14, prowess: 13, stewardship: 8, intrigue: 5, learning: 6 },
      ['herculean', 'brave'],
      'crimson_halberd',
      520
    ),
    npc_lord_cassian: makeNpc(
      'npc_lord_cassian',
      'Seigneur Cassian Givre-Fer',
      'le Loup Blanc',
      'house_frostbane',
      24,
      'M',
      'count',
      'prov_giv_2',
      { martial: 10, prowess: 11, stewardship: 8, intrigue: 8, learning: 7 },
      ['ambitious', 'brave'],
      'steel_lance',
      190
    ),
  };

  characters.npc_king_valdor.childrenIds = ['npc_princess_elena'];
  characters.npc_princess_elena.fatherId = 'npc_king_valdor';

  const defaultBuildings = () => [
    { id: 'market' as const, name: 'Marché des Guildes', level: 1, taxBonus: 6, levyBonus: 0, cost: 120 },
    { id: 'barracks' as const, name: "Caserne d'Armes", level: 1, taxBonus: 0, levyBonus: 80, cost: 140 },
    { id: 'walls' as const, name: 'Remparts de Pierre', level: 1, taxBonus: 2, levyBonus: 40, cost: 160 },
  ];

  const provinces: Record<string, Province> = {
    prov_val_1: {
      id: 'prov_val_1',
      name: 'Couronne-Valdor',
      duchy: 'Duché de Valdoria',
      kingdom: 'Royaume de Valdoria',
      terrain: 'fortress',
      holderId: 'npc_king_valdor',
      taxIncome: 28,
      levySize: 450,
      development: 18,
      fortLevel: 4,
      x: 420,
      y: 420,
      neighbors: ['prov_val_2', 'prov_val_3', 'prov_syl_1', 'prov_giv_2'],
      hasAncientRuin: false,
      ruinExplored: false,
      buildings: defaultBuildings(),
    },
    prov_val_2: {
      id: 'prov_val_2',
      name: 'Clair-Bastion',
      duchy: 'Duché de Valdoria',
      kingdom: 'Royaume de Valdoria',
      terrain: 'plains',
      holderId: config.originPath === 'landed_count' ? playerCharId : 'npc_princess_elena',
      liegeId: 'npc_king_valdor',
      taxIncome: 18,
      levySize: 220,
      development: 12,
      fortLevel: 2,
      x: 250,
      y: 470,
      neighbors: ['prov_val_1', 'prov_val_3'],
      hasAncientRuin: true,
      ruinExplored: false,
      buildings: defaultBuildings(),
    },
    prov_val_3: {
      id: 'prov_val_3',
      name: 'Val-Vert',
      duchy: 'Duché de Valdoria',
      kingdom: 'Royaume de Valdoria',
      terrain: 'plains',
      holderId: 'npc_count_vael',
      liegeId: 'npc_king_valdor',
      taxIncome: 22,
      levySize: 190,
      development: 14,
      fortLevel: 2,
      x: 380,
      y: 620,
      neighbors: ['prov_val_1', 'prov_val_2', 'prov_syl_2'],
      hasAncientRuin: false,
      ruinExplored: false,
      buildings: defaultBuildings(),
    },
    prov_syl_1: {
      id: 'prov_syl_1',
      name: 'Ronce-Noire',
      duchy: 'Duché de Sylvemar',
      kingdom: 'Royaume de Valdoria',
      terrain: 'forest',
      holderId: 'npc_duke_malakor',
      liegeId: 'npc_king_valdor',
      taxIncome: 24,
      levySize: 340,
      development: 15,
      fortLevel: 3,
      x: 660,
      y: 460,
      neighbors: ['prov_val_1', 'prov_syl_2', 'prov_giv_1'],
      hasAncientRuin: true,
      ruinExplored: false,
      buildings: defaultBuildings(),
    },
    prov_syl_2: {
      id: 'prov_syl_2',
      name: 'Bois-Brumeux',
      duchy: 'Duché de Sylvemar',
      kingdom: 'Royaume de Valdoria',
      terrain: 'ruins',
      holderId: 'npc_lady_seraphina',
      liegeId: 'npc_duke_malakor',
      taxIncome: 16,
      levySize: 230,
      development: 11,
      fortLevel: 2,
      x: 630,
      y: 650,
      neighbors: ['prov_val_3', 'prov_syl_1'],
      hasAncientRuin: true,
      ruinExplored: false,
      buildings: defaultBuildings(),
    },
    prov_giv_1: {
      id: 'prov_giv_1',
      name: 'Citadelle de Givre-Fer',
      duchy: 'Duché des Pics',
      kingdom: 'Royaume de Givre-Fer',
      terrain: 'mountains',
      holderId: 'npc_king_torin',
      taxIncome: 26,
      levySize: 420,
      development: 16,
      fortLevel: 4,
      x: 680,
      y: 210,
      neighbors: ['prov_giv_2', 'prov_syl_1'],
      hasAncientRuin: false,
      ruinExplored: false,
      buildings: defaultBuildings(),
    },
    prov_giv_2: {
      id: 'prov_giv_2',
      name: 'Col des Loups',
      duchy: 'Duché des Pics',
      kingdom: 'Royaume de Givre-Fer',
      terrain: 'mountains',
      holderId: 'npc_lord_cassian',
      liegeId: 'npc_king_torin',
      taxIncome: 15,
      levySize: 240,
      development: 10,
      fortLevel: 2,
      x: 410,
      y: 210,
      neighbors: ['prov_val_1', 'prov_giv_1'],
      hasAncientRuin: true,
      ruinExplored: false,
      buildings: defaultBuildings(),
    },
  };

  const contracts: AdventureContract[] = [
    {
      id: 'contract_1',
      title: 'Purger les Pillards de Clair-Bastion',
      description:
        "Une bande de déserteurs ravage les villages de Clair-Bastion. Menez l'assaut tactique pour obtenir de l'or et une revendication féodale.",
      kind: 'mercenary_battle',
      provinceId: 'prov_val_2',
      patronId: 'npc_king_valdor',
      difficulty: 1,
      rewardGold: 130,
      rewardPrestige: 85,
      grantsClaimOrFief: true,
    },
    {
      id: 'contract_2',
      title: 'Expédition dans les Ruines de Bois-Brumeux',
      description:
        'Explorez la nécropole pré-impériale inspirée des anciens âges pour extraire des reliques et des secrets arcaniques.',
      kind: 'ruin_expedition',
      provinceId: 'prov_syl_2',
      patronId: 'npc_duke_malakor',
      difficulty: 2,
      rewardGold: 160,
      rewardPrestige: 110,
    },
    {
      id: 'contract_3',
      title: 'Caravane de Fer entre Givre-Fer et Couronne-Valdor',
      description:
        'Achetez du minerai nordique et revendez-le aux forgerons royaux pour un profit massif.',
      kind: 'caravan_trade',
      provinceId: 'prov_giv_1',
      patronId: 'npc_king_torin',
      difficulty: 1,
      rewardGold: 180,
      rewardPrestige: 50,
    },
    {
      id: 'contract_4',
      title: 'Voler la Correspondance Secrète de Val-Vert',
      description:
        'Infiltrez le manoir du Comte Gaspard pour obtenir un Hameçon Fort (Hook) et le faire chanter.',
      kind: 'shadow_heist',
      provinceId: 'prov_val_3',
      patronId: 'npc_duke_malakor',
      difficulty: 2,
      rewardGold: 110,
      rewardPrestige: 90,
      grantsClaimOrFief: true,
    },
  ];

  return {
    year: startYear,
    month: 3,
    day: 1,
    totalDays: 0,
    speed: 0,
    mapSeed: config.mapSeed ?? Math.floor(1000 + Math.random() * 89999),
    mapPreset: config.mapPreset ?? 'continent',
    playerCharacterId: playerCharId,
    playerHouseId,
    characters,
    houses,
    provinces,
    activeSchemes: [],
    contracts,
    activeEvent: null,
    activeBattle: null,
    pendingSuccession: null,
    selectedProvinceId: startProvinceId,
    chronicle: [
      {
        id: 'chron_init',
        year: startYear,
        month: 3,
        day: 1,
        text: `En l'an ${startYear}, ${founder.name} de la ${houses[playerHouseId].name} ("${houses[playerHouseId].motto}") entame son destin en tant que ${
          founder.rank === 'adventurer' ? 'Sans-Terre ambitieux' : 'Comte de Clair-Bastion'
        }.`,
        type: 'ascension',
      },
    ],
  };
}
