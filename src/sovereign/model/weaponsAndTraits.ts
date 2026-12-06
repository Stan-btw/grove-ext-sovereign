import type {
  BattalionDef,
  CharacterStats,
  OriginPath,
  SocialRank,
  TerrainType,
  TraitId,
  WeaponDef,
} from './types';

export const WEAPONS: Record<string, WeaponDef> = {
  iron_sword: {
    id: 'iron_sword',
    name: 'Épée de Fer',
    type: 'sword',
    might: 6,
    hit: 90,
    crit: 5,
    weight: 5,
    minRange: 1,
    maxRange: 1,
    description: 'Précise et équilibrée. Avantage sur les Haches.',
  },
  silver_blade: {
    id: 'silver_blade',
    name: "Lame d'Argent Royale",
    type: 'sword',
    might: 11,
    hit: 90,
    crit: 15,
    weight: 6,
    minRange: 1,
    maxRange: 1,
    description: 'Arme de maître forgée pour les seigneurs. Haut taux de critique.',
  },
  war_axe: {
    id: 'war_axe',
    name: 'Hache de Guerre',
    type: 'axe',
    might: 9,
    hit: 75,
    crit: 5,
    weight: 8,
    minRange: 1,
    maxRange: 1,
    description: 'Lourde et dévastatrice. Avantage sur les Lances.',
  },
  crimson_halberd: {
    id: 'crimson_halberd',
    name: 'Hache-Briseuse Pourpre',
    type: 'axe',
    might: 13,
    hit: 80,
    crit: 10,
    weight: 9,
    minRange: 1,
    maxRange: 1,
    description: 'Fend les boucliers les plus épais.',
  },
  steel_lance: {
    id: 'steel_lance',
    name: "Lance d'Acier",
    type: 'lance',
    might: 8,
    hit: 82,
    crit: 5,
    weight: 7,
    minRange: 1,
    maxRange: 1,
    description: 'Allonge redoutable. Avantage sur les Épées.',
  },
  valdorian_spear: {
    id: 'valdorian_spear',
    name: 'Pertuisane Impériale',
    type: 'lance',
    might: 12,
    hit: 85,
    crit: 12,
    weight: 7,
    minRange: 1,
    maxRange: 1,
    description: 'Relique militaire des anciens rois de Valdoria.',
  },
  composite_bow: {
    id: 'composite_bow',
    name: 'Arc Composite',
    type: 'bow',
    might: 7,
    hit: 85,
    crit: 10,
    weight: 5,
    minRange: 2,
    maxRange: 2,
    description: 'Frappe à 2 cases de distance sans subir de riposte au corps-à-corps.',
  },
  alchemical_tome: {
    id: 'alchemical_tome',
    name: 'Grimoire Pyromantique',
    type: 'tome',
    might: 8,
    hit: 88,
    crit: 8,
    weight: 4,
    minRange: 1,
    maxRange: 2,
    targetsResistance: true,
    description: "Feu alchimique rare qui attaque à 1-2 cases et ignore l'armure physique.",
  },
};

export const BATTALIONS: Record<string, BattalionDef> = {
  militia_band: {
    id: 'militia_band',
    name: 'Compagnie de Francs-Lames',
    troops: 100,
    maxTroops: 100,
    mightBonus: 2,
    defenseBonus: 1,
    avoidBonus: 5,
    gambitName: 'Pluie de Traits',
  },
  feudal_footmen: {
    id: 'feudal_footmen',
    name: 'Ost Féodal Lourd',
    troops: 250,
    maxTroops: 250,
    mightBonus: 3,
    defenseBonus: 3,
    avoidBonus: 0,
    gambitName: 'Mur de Boucliers',
  },
  royal_knights: {
    id: 'royal_knights',
    name: 'Chevaliers de la Couronne',
    troops: 500,
    maxTroops: 500,
    mightBonus: 5,
    defenseBonus: 4,
    avoidBonus: 10,
    gambitName: 'Charge Lancée',
  },
};

export interface TraitDefinition {
  id: TraitId;
  name: string;
  description: string;
  hereditary: boolean;
  statsBonus: Partial<CharacterStats>;
  combatBonus?: {
    strength?: number;
    speed?: number;
    defense?: number;
    crit?: number;
  };
}

export const TRAITS: Record<TraitId, TraitDefinition> = {
  ambitious: {
    id: 'ambitious',
    name: 'Ambitieux',
    description: '+2 dans toutes les caractéristiques. Stress accru si sans titre.',
    hereditary: false,
    statsBonus: { martial: 2, prowess: 2, stewardship: 2, intrigue: 2, learning: 2 },
    combatBonus: { strength: 1, speed: 1 },
  },
  just: {
    id: 'just',
    name: 'Juste',
    description: '+3 Intendance, +2 Érudition. Respecté des vassaux, mais stresse lors des complots.',
    hereditary: false,
    statsBonus: { stewardship: 3, learning: 2, intrigue: -2 },
    combatBonus: { defense: 2 },
  },
  ruthless: {
    id: 'ruthless',
    name: 'Impitoyable',
    description: '+3 Martialité, +3 Intrigue. Aucun stress lors des assassinats ou exécutions.',
    hereditary: false,
    statsBonus: { martial: 3, intrigue: 3 },
    combatBonus: { strength: 2, crit: 10 },
  },
  schemer: {
    id: 'schemer',
    name: 'Maître des Ombres',
    description: '+5 Intrigue. Vitesse et chance de réussite des complots fortement accrues.',
    hereditary: false,
    statsBonus: { intrigue: 5, prowess: 2 },
    combatBonus: { speed: 3, crit: 10 },
  },
  herculean: {
    id: 'herculean',
    name: 'Force Herculéenne',
    description: 'Trait génétique héréditaire. +4 Prouesse, +3 Martialité, +8 PV max.',
    hereditary: true,
    statsBonus: { martial: 3, prowess: 4 },
    combatBonus: { strength: 3, defense: 2 },
  },
  genius: {
    id: 'genius',
    name: 'Génie',
    description: 'Trait génétique héréditaire. +4 dans toutes les caractéristiques.',
    hereditary: true,
    statsBonus: { martial: 4, prowess: 4, stewardship: 4, intrigue: 4, learning: 4 },
    combatBonus: { speed: 2, crit: 8 },
  },
  charismatic: {
    id: 'charismatic',
    name: 'Sang d’Argent',
    description: 'Trait héréditaire. Opinion générale +20, alliances et mariages facilités.',
    hereditary: true,
    statsBonus: { stewardship: 2, intrigue: 2 },
  },
  mystic: {
    id: 'mystic',
    name: 'Initié des Arcanes',
    description: '+5 Érudition. Maîtrise des ruines anciennes et de l’alchimie de guerre.',
    hereditary: false,
    statsBonus: { learning: 5 },
    combatBonus: { crit: 8 },
  },
  greedy: {
    id: 'greedy',
    name: 'Prince Marchand',
    description: '+4 Intendance, +20% revenus d’or et de caravanes.',
    hereditary: false,
    statsBonus: { stewardship: 4 },
  },
  brave: {
    id: 'brave',
    name: 'Coeur de Lion',
    description: '+3 Martialité, +3 Prouesse. Moral inébranlable sur la grille de bataille.',
    hereditary: false,
    statsBonus: { martial: 3, prowess: 3 },
    combatBonus: { strength: 2, speed: 2 },
  },
};

export const TERRAIN_MODIFIERS: Record<
  TerrainType,
  { label: string; defBonus: number; avoidBonus: number; moveCost: number; healPercent: number }
> = {
  plains: { label: 'Plaine', defBonus: 0, avoidBonus: 0, moveCost: 1, healPercent: 0 },
  forest: { label: 'Forêt', defBonus: 1, avoidBonus: 20, moveCost: 2, healPercent: 0 },
  fortress: { label: 'Forteresse', defBonus: 3, avoidBonus: 20, moveCost: 1, healPercent: 10 },
  mountains: { label: 'Montagne', defBonus: 2, avoidBonus: 30, moveCost: 3, healPercent: 0 },
  ruins: { label: 'Ruines Anciennes', defBonus: 2, avoidBonus: 15, moveCost: 1, healPercent: 5 },
  water: { label: 'Rivière / Mer', defBonus: 0, avoidBonus: 0, moveCost: 99, healPercent: 0 },
};

export const RANK_LABELS: Record<SocialRank, string> = {
  adventurer: 'Sans-Terre / Aventurier',
  baron: 'Baron',
  count: 'Comte',
  duke: 'Duc',
  king: 'Roi',
  emperor: 'Empereur',
};

export const ORIGIN_PATHS: Record<
  OriginPath,
  {
    label: string;
    subtitle: string;
    startingRank: SocialRank;
    startingGold: number;
    startingWeaponId: string;
    defaultTraits: TraitId[];
  }
> = {
  sword_mercenary: {
    label: "L'Épée — Capitaine Mercenaire (Sans-Terre)",
    subtitle: 'Vends ta lame aux seigneurs, remporte des batailles et conquiers ton premier fief.',
    startingRank: 'adventurer',
    startingGold: 120,
    startingWeaponId: 'iron_sword',
    defaultTraits: ['brave', 'ambitious'],
  },
  shadow_schemer: {
    label: "L'Ombre — Intrigant de Cour (Sans-Terre)",
    subtitle: 'Découvre les secrets des nobles, assassine les rivaux et épouse leurs héritiers.',
    startingRank: 'adventurer',
    startingGold: 140,
    startingWeaponId: 'iron_sword',
    defaultTraits: ['schemer', 'ruthless'],
  },
  gold_merchant: {
    label: "L'Or — Prince Caravanier (Sans-Terre)",
    subtitle: 'Bâtis une fortune commerciale, prête aux rois endettés et achète des comtés.',
    startingRank: 'adventurer',
    startingGold: 300,
    startingWeaponId: 'steel_lance',
    defaultTraits: ['greedy', 'charismatic'],
  },
  lore_scholar: {
    label: 'Le Mystère — Explorateur des Ruines (Sans-Terre)',
    subtitle: 'Fouille les vestiges anciens, maîtrise le feu alchimique et deviens Grand Érudit.',
    startingRank: 'adventurer',
    startingGold: 150,
    startingWeaponId: 'alchemical_tome',
    defaultTraits: ['mystic', 'genius'],
  },
  landed_count: {
    label: 'La Couronne — Jeune Comte Féodal (Seigneur)',
    subtitle: 'Commence directement à la tête d’un comté avec un château, des revenus et des rivaux.',
    startingRank: 'count',
    startingGold: 220,
    startingWeaponId: 'silver_blade',
    defaultTraits: ['ambitious', 'just'],
  },
};
