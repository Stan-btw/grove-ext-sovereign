import type {
  BattleContext,
  BattleState,
  Character,
  CombatForecast,
  TacticalTile,
  TacticalUnit,
  TerrainType,
  WeaponTriangleAdvantage,
  WeaponType,
} from './types';
import { BATTALIONS, TERRAIN_MODIFIERS, WEAPONS } from './weaponsAndTraits';

const DOUBLE_ATTACK_SPEED_THRESHOLD = 4;

/**
 * Classic Fire Emblem Weapon Triangle:
 * Swords beat Axes, Axes beat Lances, Lances beat Swords.
 */
export function getWeaponTriangleAdvantage(
  attackerWeapon: WeaponType,
  defenderWeapon: WeaponType
): WeaponTriangleAdvantage {
  if (attackerWeapon === defenderWeapon) return 'neutral';
  if (
    (attackerWeapon === 'sword' && defenderWeapon === 'axe') ||
    (attackerWeapon === 'axe' && defenderWeapon === 'lance') ||
    (attackerWeapon === 'lance' && defenderWeapon === 'sword')
  ) {
    return 'advantage';
  }
  if (
    (attackerWeapon === 'axe' && defenderWeapon === 'sword') ||
    (attackerWeapon === 'lance' && defenderWeapon === 'axe') ||
    (attackerWeapon === 'sword' && defenderWeapon === 'lance')
  ) {
    return 'disadvantage';
  }
  return 'neutral';
}

export function getEffectiveSpeed(unit: TacticalUnit): number {
  const weightPenalty = Math.max(0, unit.weapon.weight - Math.floor(unit.strength / 3));
  return Math.max(1, unit.speed - weightPenalty);
}

export function manhattanDistance(a: { x: number; y: number }, b: { x: number; y: number }): number {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

export function canUnitAttackAtDistance(unit: TacticalUnit, distance: number): boolean {
  return distance >= unit.weapon.minRange && distance <= unit.weapon.maxRange;
}

/**
 * Computes the exact Fire Emblem Combat Forecast between attacker and defender.
 */
export function computeCombatForecast(
  attacker: TacticalUnit,
  defender: TacticalUnit,
  attackerTerrain: TerrainType,
  defenderTerrain: TerrainType,
  distance: number = manhattanDistance(attacker, defender)
): CombatForecast {
  const triangle = getWeaponTriangleAdvantage(attacker.weapon.type, defender.weapon.type);
  const reverseTriangle = getWeaponTriangleAdvantage(defender.weapon.type, attacker.weapon.type);

  const calcSide = (
    atk: TacticalUnit,
    def: TacticalUnit,
    defTerrain: TerrainType,
    tri: WeaponTriangleAdvantage
  ) => {
    const triDmg = tri === 'advantage' ? 2 : tri === 'disadvantage' ? -2 : 0;
    const triHit = tri === 'advantage' ? 15 : tri === 'disadvantage' ? -15 : 0;

    const terrainMod = TERRAIN_MODIFIERS[defTerrain];
    const battalionMight = atk.battalion?.mightBonus ?? 0;
    const defBattalionArmor = def.battalion?.defenseBonus ?? 0;
    const defBattalionAvoid = def.battalion?.avoidBonus ?? 0;

    const offensiveStat = atk.weapon.targetsResistance ? atk.magic : atk.strength;
    const defensiveStat = atk.weapon.targetsResistance
      ? def.resistance
      : def.defense + defBattalionArmor + terrainMod.defBonus;

    const rawDamage = offensiveStat + atk.weapon.might + battalionMight + triDmg - defensiveStat;
    const damage = Math.max(1, rawDamage);

    const accuracy = atk.weapon.hit + atk.skill * 2 + triHit;
    const avoid = getEffectiveSpeed(def) * 2 + terrainMod.avoidBonus + defBattalionAvoid;
    const hit = Math.max(5, Math.min(100, accuracy - avoid));

    const crit = Math.max(0, Math.min(100, atk.weapon.crit + Math.floor(atk.skill / 2) - 3));
    const strikes: 1 | 2 =
      getEffectiveSpeed(atk) >= getEffectiveSpeed(def) + DOUBLE_ATTACK_SPEED_THRESHOLD ? 2 : 1;

    return { damage, hit, crit, strikes };
  };

  const atkStats = calcSide(attacker, defender, defenderTerrain, triangle);
  const defenderCanCounter = canUnitAttackAtDistance(defender, distance);
  const defStats = defenderCanCounter
    ? calcSide(defender, attacker, attackerTerrain, reverseTriangle)
    : { damage: 0, hit: 0, crit: 0, strikes: 1 as const };

  return {
    attackerId: attacker.id,
    defenderId: defender.id,
    triangle,
    attackerDamage: atkStats.damage,
    attackerHit: atkStats.hit,
    attackerCrit: atkStats.crit,
    attackerStrikes: atkStats.strikes,
    defenderCanCounter,
    defenderDamage: defStats.damage,
    defenderHit: defStats.hit,
    defenderCrit: defStats.crit,
    defenderStrikes: defStats.strikes,
  };
}

/**
 * BFS reachable tiles for a unit on the tactical grid.
 */
export function getReachableTiles(
  state: BattleState,
  unitId: string
): Array<{ x: number; y: number; cost: number }> {
  const unit = state.units.find((u) => u.id === unitId);
  if (!unit || unit.hp <= 0) return [];

  const visited = new Map<string, number>();
  const queue: Array<{ x: number; y: number; cost: number }> = [{ x: unit.x, y: unit.y, cost: 0 }];
  visited.set(`${unit.x},${unit.y}`, 0);

  const occupiedByEnemy = new Set(
    state.units
      .filter((u) => u.hp > 0 && u.team !== unit.team)
      .map((u) => `${u.x},${u.y}`)
  );
  const occupiedByAlly = new Set(
    state.units
      .filter((u) => u.hp > 0 && u.id !== unit.id && u.team === unit.team)
      .map((u) => `${u.x},${u.y}`)
  );

  const dirs = [
    { dx: 1, dy: 0 },
    { dx: -1, dy: 0 },
    { dx: 0, dy: 1 },
    { dx: 0, dy: -1 },
  ];

  while (queue.length > 0) {
    const current = queue.shift()!;
    for (const { dx, dy } of dirs) {
      const nx = current.x + dx;
      const ny = current.y + dy;
      if (nx < 0 || ny < 0 || nx >= state.width || ny >= state.height) continue;

      const key = `${nx},${ny}`;
      if (occupiedByEnemy.has(key)) continue;

      const tile = state.tiles[ny][nx];
      const moveCost = TERRAIN_MODIFIERS[tile.terrain].moveCost;
      const nextCost = current.cost + moveCost;
      if (nextCost > unit.movement) continue;

      const best = visited.get(key);
      if (best === undefined || nextCost < best) {
        visited.set(key, nextCost);
        queue.push({ x: nx, y: ny, cost: nextCost });
      }
    }
  }

  const results: Array<{ x: number; y: number; cost: number }> = [];
  for (const [key, cost] of visited.entries()) {
    if (occupiedByAlly.has(key)) continue;
    const [x, y] = key.split(',').map(Number);
    results.push({ x, y, cost });
  }
  return results;
}

/**
 * Resolves a single combat exchange (Attacker -> Defender -> Attacker 2nd -> Defender 2nd).
 */
export function executeCombatRound(
  state: BattleState,
  attackerId: string,
  defenderId: string,
  rng: () => number = Math.random
): BattleState {
  const units = state.units.map((u) => ({ ...u }));
  const attacker = units.find((u) => u.id === attackerId);
  const defender = units.find((u) => u.id === defenderId);
  if (!attacker || !defender || attacker.hp <= 0 || defender.hp <= 0) return state;

  const atkTerrain = state.tiles[attacker.y][attacker.x].terrain;
  const defTerrain = state.tiles[defender.y][defender.x].terrain;
  const forecast = computeCombatForecast(attacker, defender, atkTerrain, defTerrain);
  const logs: string[] = [...state.combatLog];

  const performStrike = (
    striker: TacticalUnit,
    target: TacticalUnit,
    dmg: number,
    hitPct: number,
    critPct: number
  ) => {
    if (striker.hp <= 0 || target.hp <= 0) return;
    const rollHit = rng() * 100;
    if (rollHit > hitPct) {
      logs.unshift(`⚔️ ${striker.name} attaque ${target.name} mais esquive !`);
      return;
    }
    const isCrit = rng() * 100 < critPct;
    const finalDmg = isCrit ? dmg * 3 : dmg;
    target.hp = Math.max(0, target.hp - finalDmg);
    logs.unshift(
      isCrit
        ? `💥 COUP CRITIQUE ! ${striker.name} inflige ${finalDmg} dégâts à ${target.name} !`
        : `⚔️ ${striker.name} touche ${target.name} pour ${finalDmg} dégâts (${target.hp}/${target.maxHp} PV).`
    );

    if (target.hp === 0) {
      const fateRoll = rng();
      target.defeatedFate =
        fateRoll < 0.35 ? 'captured' : fateRoll < 0.75 ? 'wounded' : 'killed';
      const fateLabel =
        target.defeatedFate === 'captured'
          ? 'CAPTURÉ vivant !'
          : target.defeatedFate === 'wounded'
          ? 'grièvement BLESSÉ et hors de combat.'
          : 'TUÉ au combat (Mort Permanente) !';
      logs.unshift(`💀 ${target.name} tombe — ${fateLabel}`);
    }
  };

  // 1. Attacker first strike
  performStrike(
    attacker,
    defender,
    forecast.attackerDamage,
    forecast.attackerHit,
    forecast.attackerCrit
  );

  // 2. Defender counter-attack
  if (defender.hp > 0 && forecast.defenderCanCounter) {
    performStrike(
      defender,
      attacker,
      forecast.defenderDamage,
      forecast.defenderHit,
      forecast.defenderCrit
    );
  }

  // 3. Attacker double attack (Speed >= +4)
  if (attacker.hp > 0 && defender.hp > 0 && forecast.attackerStrikes === 2) {
    performStrike(
      attacker,
      defender,
      forecast.attackerDamage,
      forecast.attackerHit,
      forecast.attackerCrit
    );
  }

  // 4. Defender double counter-attack
  if (
    attacker.hp > 0 &&
    defender.hp > 0 &&
    forecast.defenderCanCounter &&
    forecast.defenderStrikes === 2
  ) {
    performStrike(
      defender,
      attacker,
      forecast.defenderDamage,
      forecast.defenderHit,
      forecast.defenderCrit
    );
  }

  attacker.hasMoved = true;
  attacker.hasActed = true;

  const nextPhase = evaluateBattleEnd(units, state.phase);
  return {
    ...state,
    units,
    selectedUnitId: null,
    phase: nextPhase,
    combatLog: logs.slice(0, 24),
  };
}

export function evaluateBattleEnd(
  units: TacticalUnit[],
  currentPhase: BattleState['phase']
): BattleState['phase'] {
  const playerAlive = units.some((u) => u.team === 'player' && u.isCommander && u.hp > 0);
  const enemiesAlive = units.some((u) => u.team === 'enemy' && u.hp > 0);
  if (!playerAlive) return 'defeat';
  if (!enemiesAlive) return 'victory';
  return currentPhase;
}

/**
 * Creates a Tactical Battle Grid from the world characters and province terrain.
 */
export function createTacticalBattle(
  playerChar: Character,
  allies: Character[],
  enemyLeader: Character,
  provinceTerrain: TerrainType,
  context: BattleContext
): BattleState {
  const width = 10;
  const height = 8;
  const tiles: TacticalTile[][] = [];

  for (let y = 0; y < height; y++) {
    const row: TacticalTile[] = [];
    for (let x = 0; x < width; x++) {
      let terrain: TerrainType = 'plains';
      if ((x === 4 || x === 5) && (y === 3 || y === 4)) {
        terrain = provinceTerrain === 'plains' ? 'fortress' : provinceTerrain;
      } else if ((x + y * 3) % 7 === 0) {
        terrain = 'forest';
      } else if ((x * 2 + y) % 11 === 0 && x > 1 && x < width - 2) {
        terrain = 'mountains';
      } else if (x === 7 && y === 2) {
        terrain = 'fortress';
      }
      row.push({ x, y, terrain });
    }
    tiles.push(row);
  }

  const toUnit = (
    char: Character,
    team: 'player' | 'enemy',
    isCommander: boolean,
    x: number,
    y: number
  ): TacticalUnit => ({
    id: `unit_${team}_${char.id}`,
    characterId: char.id,
    name: char.name,
    titleOrRole: isCommander ? 'Commandant' : 'Chevalier Lige',
    team,
    isCommander,
    x,
    y,
    hp: char.combat.hp,
    maxHp: char.combat.maxHp,
    strength: char.combat.strength,
    magic: char.combat.magic,
    speed: char.combat.speed,
    skill: char.combat.skill,
    defense: char.combat.defense,
    resistance: char.combat.resistance,
    movement: char.combat.movement,
    weapon: WEAPONS[char.weaponId] ?? WEAPONS.iron_sword,
    battalion: char.battalion,
    hasMoved: false,
    hasActed: false,
  });

  const units: TacticalUnit[] = [toUnit(playerChar, 'player', true, 1, 3)];

  allies.slice(0, 3).forEach((ally, idx) => {
    const positions = [
      { x: 1, y: 2 },
      { x: 1, y: 5 },
      { x: 2, y: 4 },
    ];
    units.push(toUnit(ally, 'player', false, positions[idx].x, positions[idx].y));
  });

  // Add standard retinue companions if player has fewer than 3 named allies
  if (units.filter((u) => u.team === 'player').length < 3) {
    units.push({
      id: 'unit_player_vanguard',
      characterId: 'retinue_lancier',
      name: 'Ser Aldric (Vanguard)',
      titleOrRole: 'Lancier Lige',
      team: 'player',
      isCommander: false,
      x: 2,
      y: 2,
      hp: 26,
      maxHp: 26,
      strength: 9,
      magic: 2,
      speed: 8,
      skill: 9,
      defense: 7,
      resistance: 4,
      movement: 4,
      weapon: WEAPONS.steel_lance,
      battalion: BATTALIONS.militia_band,
      hasMoved: false,
      hasActed: false,
    });
    units.push({
      id: 'unit_player_archer',
      characterId: 'retinue_archer',
      name: 'Lyra (Archère)',
      titleOrRole: 'Éclaireuse',
      team: 'player',
      isCommander: false,
      x: 0,
      y: 4,
      hp: 22,
      maxHp: 22,
      strength: 8,
      magic: 4,
      speed: 12,
      skill: 11,
      defense: 4,
      resistance: 6,
      movement: 4,
      weapon: WEAPONS.composite_bow,
      hasMoved: false,
      hasActed: false,
    });
  }

  // Enemy commander + guards covering the Weapon Triangle
  units.push(toUnit(enemyLeader, 'enemy', true, 8, 3));
  units.push({
    id: 'unit_enemy_axe',
    characterId: 'enemy_brigand_axe',
    name: 'Briseur de Boucliers',
    titleOrRole: 'Garde Lourd (Hache)',
    team: 'enemy',
    isCommander: false,
    x: 6,
    y: 2,
    hp: 24,
    maxHp: 24,
    strength: 9,
    magic: 1,
    speed: 6,
    skill: 7,
    defense: 5,
    resistance: 2,
    movement: 4,
    weapon: WEAPONS.war_axe,
    hasMoved: false,
    hasActed: false,
  });
  units.push({
    id: 'unit_enemy_lance',
    characterId: 'enemy_spearman',
    name: 'Sentinelle Féodale',
    titleOrRole: 'Lancier (Lance)',
    team: 'enemy',
    isCommander: false,
    x: 6,
    y: 5,
    hp: 25,
    maxHp: 25,
    strength: 8,
    magic: 2,
    speed: 8,
    skill: 8,
    defense: 6,
    resistance: 3,
    movement: 4,
    weapon: WEAPONS.steel_lance,
    hasMoved: false,
    hasActed: false,
  });

  return {
    width,
    height,
    turn: 1,
    phase: 'player',
    tiles,
    units,
    selectedUnitId: units[0].id,
    combatLog: [
      `📯 Bataille engagée ! Phase Joueur — Tour 1. Utilisez le Triangle des Armes (Épée > Hache > Lance).`,
    ],
    context,
  };
}

/**
 * Executes the entire Enemy Phase turn-by-turn AI.
 */
export function runEnemyPhase(state: BattleState, rng: () => number = Math.random): BattleState {
  let nextState: BattleState = {
    ...state,
    phase: 'enemy',
    units: state.units.map((u) =>
      u.team === 'enemy' ? { ...u, hasMoved: false, hasActed: false } : u
    ),
  };

  const enemyIds = nextState.units.filter((u) => u.team === 'enemy' && u.hp > 0).map((u) => u.id);

  for (const enemyId of enemyIds) {
    if (nextState.phase === 'victory' || nextState.phase === 'defeat') break;
    const enemy = nextState.units.find((u) => u.id === enemyId);
    if (!enemy || enemy.hp <= 0) continue;

    const reachable = getReachableTiles(nextState, enemy.id);
    const players = nextState.units.filter((u) => u.team === 'player' && u.hp > 0);
    if (players.length === 0) break;

    let bestAction: { tileX: number; tileY: number; targetId?: string; score: number } = {
      tileX: enemy.x,
      tileY: enemy.y,
      score: -9999,
    };

    for (const tile of reachable) {
      for (const player of players) {
        const dist = manhattanDistance({ x: tile.x, y: tile.y }, player);
        if (canUnitAttackAtDistance(enemy, dist)) {
          const forecast = computeCombatForecast(
            enemy,
            player,
            nextState.tiles[tile.y][tile.x].terrain,
            nextState.tiles[player.y][player.x].terrain,
            dist
          );
          const expectedDmg = forecast.attackerDamage * forecast.attackerStrikes;
          const koBonus = expectedDmg >= player.hp ? 50 : 0;
          const score = expectedDmg * 2 + koBonus - forecast.defenderDamage;
          if (score > bestAction.score) {
            bestAction = { tileX: tile.x, tileY: tile.y, targetId: player.id, score };
          }
        } else {
          const moveCloserScore = -dist * 3;
          if (moveCloserScore > bestAction.score) {
            bestAction = { tileX: tile.x, tileY: tile.y, score: moveCloserScore };
          }
        }
      }
    }

    // Move enemy
    nextState = {
      ...nextState,
      units: nextState.units.map((u) =>
        u.id === enemy.id
          ? { ...u, x: bestAction.tileX, y: bestAction.tileY, hasMoved: true }
          : u
      ),
    };

    if (bestAction.targetId) {
      nextState = executeCombatRound(nextState, enemy.id, bestAction.targetId, rng);
    }
  }

  if (nextState.phase === 'enemy') {
    // Apply start-of-turn fortress healing & transition back to Player Phase
    const updatedUnits = nextState.units.map((u) => {
      if (u.hp <= 0) return u;
      const terrain = nextState.tiles[u.y][u.x].terrain;
      const healPct = TERRAIN_MODIFIERS[terrain].healPercent;
      const healedHp =
        healPct > 0 ? Math.min(u.maxHp, u.hp + Math.max(1, Math.floor((u.maxHp * healPct) / 100))) : u.hp;
      return {
        ...u,
        hp: healedHp,
        hasMoved: false,
        hasActed: false,
      };
    });

    nextState = {
      ...nextState,
      turn: nextState.turn + 1,
      phase: 'player',
      units: updatedUnits,
      combatLog: [`🌅 Tour ${nextState.turn + 1} — Phase Joueur.`, ...nextState.combatLog].slice(0, 24),
    };
  }

  return nextState;
}
