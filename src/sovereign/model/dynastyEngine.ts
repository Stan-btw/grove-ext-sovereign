import { createTacticalBattle } from './battleFormulas';
import type {
  ActiveScheme,
  Character,
  ChronicleEntry,
  SchemeType,
  SocialRank,
  SovereignWorldState,
  TraitId,
  WorldEvent,
} from './types';
import { BATTALIONS, TRAITS, WEAPONS } from './weaponsAndTraits';
import { applyTraitBonuses, buildCombatStatsFromStats } from './worldSeed';

function addChronicle(
  state: SovereignWorldState,
  text: string,
  type: ChronicleEntry['type']
): ChronicleEntry[] {
  const entry: ChronicleEntry = {
    id: `chron_${state.totalDays}_${Math.random().toString(36).slice(2, 7)}`,
    year: state.year,
    month: state.month,
    day: state.day,
    text,
    type,
  };
  return [entry, ...state.chronicle].slice(0, 60);
}

export function getPlayerProvinces(state: SovereignWorldState, charId = state.playerCharacterId) {
  return Object.values(state.provinces).filter((p) => p.holderId === charId);
}

export function computeMonthlyGoldIncome(state: SovereignWorldState): number {
  const player = state.characters[state.playerCharacterId];
  if (!player) return 0;
  const owned = getPlayerProvinces(state, player.id);
  const baseAdventureIncome = player.rank === 'adventurer' ? 6 : 0;
  const domainTaxes = owned.reduce((acc, p) => {
    const buildingTax = p.buildings.reduce((bAcc, b) => bAcc + b.taxBonus * b.level, 0);
    return acc + p.taxIncome + buildingTax;
  }, 0);
  const stewardshipMult = 1 + player.stats.stewardship * 0.04 + (player.traits.includes('greedy') ? 0.2 : 0);
  return Math.round((baseAdventureIncome + domainTaxes) * stewardshipMult);
}

/**
 * Advances the real-time world clock by 1 day, triggering monthly schemes/taxes and yearly aging/births.
 */
export function advanceWorldDay(
  state: SovereignWorldState,
  rng: () => number = Math.random
): SovereignWorldState {
  if (state.activeBattle || state.activeEvent || state.pendingSuccession) {
    return state;
  }

  let day = state.day + 1;
  let month = state.month;
  let year = state.year;
  const totalDays = state.totalDays + 1;
  let isNewMonth = false;
  let isNewYear = false;

  if (day > 30) {
    day = 1;
    month += 1;
    isNewMonth = true;
    if (month > 12) {
      month = 1;
      year += 1;
      isNewYear = true;
    }
  }

  let next: SovereignWorldState = {
    ...state,
    day,
    month,
    year,
    totalDays,
  };

  if (isNewMonth) {
    next = processMonthlyTick(next, rng);
  }
  if (isNewYear) {
    next = processYearlyTick(next, rng);
  }

  return next;
}

function processMonthlyTick(
  state: SovereignWorldState,
  rng: () => number
): SovereignWorldState {
  const player = state.characters[state.playerCharacterId];
  if (!player || !player.alive) return state;

  const monthlyGold = computeMonthlyGoldIncome(state);
  const ownedCount = getPlayerProvinces(state).length;
  const monthlyPrestige = 4 + ownedCount * 5 + (player.rank === 'king' ? 15 : 0);

  const characters: Record<string, Character> = {
    ...state.characters,
    [player.id]: {
      ...player,
      gold: player.gold + monthlyGold,
      prestige: player.prestige + monthlyPrestige,
    },
  };

  let chronicle = state.chronicle;
  const remainingSchemes: ActiveScheme[] = [];
  const provinces = { ...state.provinces };

  for (const scheme of state.activeSchemes) {
    const nextProgress = scheme.progress + scheme.monthlySpeed;
    if (nextProgress < 100) {
      remainingSchemes.push({ ...scheme, progress: nextProgress });
      continue;
    }

    const target = characters[scheme.targetId];
    const currentPlayer = characters[state.playerCharacterId];
    const succeeded = rng() * 100 <= scheme.successChance;

    if (scheme.type === 'assassinate' && target && target.alive) {
      if (succeeded) {
        characters[target.id] = {
          ...target,
          alive: false,
          deathReason: 'Assassiné dans l’ombre',
          deathYear: state.year,
        };
        chronicle = addChronicle(
          state,
          `🗡️ Complot réussi : ${target.name} a été retrouvé sans vie dans ses appartements.`,
          'intrigue'
        );
        // If player's spouse or player had claim, transfer or open fief
        for (const prov of Object.values(provinces)) {
          if (prov.holderId === target.id && currentPlayer.claims.includes(prov.id)) {
            provinces[prov.id] = { ...prov, holderId: currentPlayer.id };
            if (currentPlayer.rank === 'adventurer') {
              characters[currentPlayer.id] = { ...characters[currentPlayer.id], rank: 'count' };
            }
            chronicle = addChronicle(
              state,
              `👑 Suite à la mort de ${target.name}, ${currentPlayer.name} s'empare de ${prov.name} !`,
              'ascension'
            );
          }
        }
      } else {
        characters[currentPlayer.id] = {
          ...currentPlayer,
          stress: Math.min(100, currentPlayer.stress + 15),
        };
        chronicle = addChronicle(
          state,
          `⚠️ Le complot d'assassinat contre ${target.name} a été déjoué par ses gardes !`,
          'intrigue'
        );
      }
    } else if (scheme.type === 'fabricate_claim' && scheme.targetProvinceId) {
      const prov = provinces[scheme.targetProvinceId];
      if (prov && !currentPlayer.claims.includes(prov.id)) {
        characters[currentPlayer.id] = {
          ...currentPlayer,
          claims: [...currentPlayer.claims, prov.id],
        };
        chronicle = addChronicle(
          state,
          `📜 Des chartes falsifiées confèrent à ${currentPlayer.name} une revendication légitime sur ${prov.name}.`,
          'intrigue'
        );
      }
    } else if (scheme.type === 'discover_secret' && target) {
      if (succeeded) {
        const newHook = {
          id: `hook_${state.totalDays}`,
          targetId: target.id,
          secretDescription: `Correspondance trahissant la Couronne (${target.name})`,
          strength: 'strong' as const,
        };
        characters[currentPlayer.id] = {
          ...currentPlayer,
          hooks: [...currentPlayer.hooks, newHook],
        };
        chronicle = addChronicle(
          state,
          `👁️ Vos espions ont découvert un secret majeur (Hameçon Fort) sur ${target.name} !`,
          'intrigue'
        );
      }
    }
  }

  let activeEvent = state.activeEvent;
  if (!activeEvent && rng() < 0.22) {
    activeEvent = generateEmergentEvent(
      { ...state, characters, provinces },
      rng
    );
  }

  return {
    ...state,
    characters,
    provinces,
    activeSchemes: remainingSchemes,
    activeEvent,
    chronicle,
  };
}

function processYearlyTick(
  state: SovereignWorldState,
  rng: () => number
): SovereignWorldState {
  const characters: Record<string, Character> = {};
  let chronicle = state.chronicle;

  for (const [id, char] of Object.entries(state.characters)) {
    if (!char.alive) {
      characters[id] = char;
      continue;
    }
    const nextAge = char.age + 1;
    characters[id] = { ...char, age: nextAge };
  }

  const player = characters[state.playerCharacterId];
  if (!player) return state;

  // Childbirth check if player is married
  if (player.spouseId && characters[player.spouseId]?.alive && player.childrenIds.length < 4) {
    const spouse = characters[player.spouseId];
    if (spouse.age < 45 && rng() < 0.45) {
      const childId = `child_${state.year}_${player.childrenIds.length + 1}`;
      const isBoy = rng() < 0.5;
      const boyNames = ['Valerius', 'Cassian', 'Aldric', 'Lorian', 'Draven', 'Kaelen'];
      const girlNames = ['Lyanna', 'Elowen', 'Caelia', 'Oriana', 'Sylphie', 'Aurelia'];
      const childName = isBoy
        ? boyNames[(state.year + player.childrenIds.length) % boyNames.length]
        : girlNames[(state.year + player.childrenIds.length) % girlNames.length];

      // Genetic trait inheritance from parents
      const inheritedTraits: TraitId[] = [];
      for (const tid of [...player.traits, ...spouse.traits]) {
        if (TRAITS[tid]?.hereditary && !inheritedTraits.includes(tid) && rng() < 0.65) {
          inheritedTraits.push(tid);
        }
      }
      if (inheritedTraits.length === 0) {
        inheritedTraits.push(rng() < 0.5 ? 'ambitious' : 'brave');
      }

      const childBaseStats = {
        martial: Math.max(5, Math.round((player.stats.martial + spouse.stats.martial) / 2)),
        prowess: Math.max(5, Math.round((player.stats.prowess + spouse.stats.prowess) / 2)),
        stewardship: Math.max(5, Math.round((player.stats.stewardship + spouse.stats.stewardship) / 2)),
        intrigue: Math.max(5, Math.round((player.stats.intrigue + spouse.stats.intrigue) / 2)),
        learning: Math.max(5, Math.round((player.stats.learning + spouse.stats.learning) / 2)),
      };
      const finalStats = applyTraitBonuses(childBaseStats, inheritedTraits);

      const child: Character = {
        id: childId,
        name: childName,
        epithet: `de la ${state.houses[state.playerHouseId].name}`,
        houseId: state.playerHouseId,
        age: 16, // Ready for coming-of-age / squirehood fast in gameplay
        birthYear: state.year,
        alive: true,
        gender: isBoy ? 'M' : 'F',
        rank: 'adventurer',
        originPath: player.originPath,
        locationProvinceId: player.locationProvinceId,
        stats: finalStats,
        combat: buildCombatStatsFromStats(finalStats, inheritedTraits, 18),
        weaponId: player.weaponId,
        battalion: BATTALIONS.militia_band,
        traits: inheritedTraits,
        stress: 0,
        gold: 80,
        prestige: 50,
        pietyOrLore: 30,
        fatherId: player.gender === 'M' ? player.id : spouse.id,
        motherId: player.gender === 'F' ? player.id : spouse.id,
        childrenIds: [],
        claims: [...player.claims],
        opinions: { [player.id]: 80 },
        hooks: [],
        prisonerIds: [],
      };

      characters[childId] = child;
      characters[player.id] = {
        ...characters[player.id],
        childrenIds: [...characters[player.id].childrenIds, childId],
      };
      characters[spouse.id] = {
        ...characters[spouse.id],
        childrenIds: [...characters[spouse.id].childrenIds, childId],
      };

      chronicle = addChronicle(
        state,
        `👶 Naissance dynastique : ${child.name} rejoint la ${state.houses[state.playerHouseId].name} (Traits : ${inheritedTraits
          .map((t) => TRAITS[t].name)
          .join(', ')}) !`,
        'birth'
      );
    }
  }

  // Natural old-age or stress mortality check for player
  const updatedPlayer = characters[state.playerCharacterId];
  if (
    updatedPlayer &&
    ((updatedPlayer.age >= 64 && rng() < 0.35) || updatedPlayer.stress >= 100)
  ) {
    return triggerPlayerDeath(
      { ...state, characters, chronicle },
      updatedPlayer.stress >= 100
        ? 'Crise cardiaque foudroyante liée au Stress'
        : 'Mort paisiblement de vieillesse'
    );
  }

  return {
    ...state,
    characters,
    chronicle,
  };
}

export function generateEmergentEvent(
  state: SovereignWorldState,
  rng: () => number = Math.random
): WorldEvent {
  const player = state.characters[state.playerCharacterId];
  const roll = rng();

  if (player.rank === 'adventurer' && roll < 0.4) {
    return {
      id: `evt_fief_offer_${state.totalDays}`,
      title: 'Une Charte de Fief aux Frontières',
      description:
        "Un seigneur endetté de la cour propose de vous céder des droits seigneuriaux ou une bourse d'or en échange de votre appui politique.",
      category: 'feudal',
      choices: [
        {
          id: 'claim_prov',
          label: 'Exiger une revendication féodale sur Clair-Bastion',
          tooltip: 'Obtenez une revendication légitime pour conquérir ou acheter la province.',
          prestigeDelta: 40,
          effectKind: 'gain_claim',
        },
        {
          id: 'take_gold',
          label: "Accepter 120 pièces d'or sonnantes",
          tooltip: 'Renforcez votre trésorerie immédiatement.',
          goldDelta: 120,
          effectKind: 'gain_gold',
        },
      ],
    };
  }

  if (roll < 0.7) {
    return {
      id: `evt_intrigue_${state.totalDays}`,
      title: 'Murmures dans les Couloirs du Château',
      description:
        "Un serviteur corrompu vous propose des lettres compromettantes concernant un grand noble du Royaume, ou un banquet pour apaiser votre esprit.",
      category: 'intrigue',
      choices: [
        {
          id: 'buy_hook',
          label: 'Saisir le secret (Hameçon Fort + Prestige)',
          tooltip: 'Idéal pour faire chanter un seigneur ou usurper un titre.',
          goldDelta: -30,
          prestigeDelta: 60,
          effectKind: 'gain_hook',
        },
        {
          id: 'feast_relax',
          label: 'Organiser un festin avec vos compagnons (-25 Stress)',
          tooltip: 'Réduit le stress et renforce la loyauté de votre suite.',
          stressDelta: -25,
          prestigeDelta: 30,
          effectKind: 'heal_stress',
        },
      ],
    };
  }

  return {
    id: `evt_skirmish_${state.totalDays}`,
    title: 'Défi Chevaleresque sur la Route Royale',
    description:
      'Une troupe rivale bloque le col. Vous pouvez mener vos compagnons sur la grille tactique Fire Emblem ou négocier un péage diplomatique.',
    category: 'war',
    choices: [
      {
        id: 'fight_fe',
        label: 'Tirer l’épée ! (Lancer la Bataille Tactique Fire Emblem)',
        tooltip: 'Engagez le combat tour par tour pour la gloire et le butin.',
        prestigeDelta: 50,
        effectKind: 'trigger_battle',
      },
      {
        id: 'diplomacy_pass',
        label: "Négocier le passage par l'Intendance (+75 Or)",
        tooltip: 'Vous transformez la rencontre en accord commercial.',
        goldDelta: 75,
        effectKind: 'gain_gold',
      },
    ],
  };
}

export function resolveEventChoice(
  state: SovereignWorldState,
  choiceId: string
): SovereignWorldState {
  const evt = state.activeEvent;
  if (!evt) return state;
  const choice = evt.choices.find((c) => c.id === choiceId);
  if (!choice) return { ...state, activeEvent: null };

  const player = state.characters[state.playerCharacterId];
  let updatedPlayer: Character = {
    ...player,
    gold: Math.max(0, player.gold + (choice.goldDelta ?? 0)),
    prestige: player.prestige + (choice.prestigeDelta ?? 0),
    stress: Math.max(0, Math.min(100, player.stress + (choice.stressDelta ?? 0))),
  };

  let chronicle = state.chronicle;

  if (choice.effectKind === 'gain_claim') {
    const targetProvId = state.selectedProvinceId || 'prov_val_2';
    if (!updatedPlayer.claims.includes(targetProvId)) {
      updatedPlayer = {
        ...updatedPlayer,
        claims: [...updatedPlayer.claims, targetProvId],
      };
    }
    chronicle = addChronicle(
      state,
      `📜 ${updatedPlayer.name} obtient une revendication officielle sur ${state.provinces[targetProvId]?.name}.`,
      'ascension'
    );
  } else if (choice.effectKind === 'gain_hook') {
    updatedPlayer = {
      ...updatedPlayer,
      hooks: [
        ...updatedPlayer.hooks,
        {
          id: `hook_evt_${state.totalDays}`,
          targetId: 'npc_duke_malakor',
          secretDescription: 'Complot secret contre le Trône de Valdoria',
          strength: 'strong',
        },
      ],
    };
  } else if (choice.effectKind === 'trigger_battle') {
    const nextState: SovereignWorldState = {
      ...state,
      characters: { ...state.characters, [player.id]: updatedPlayer },
      activeEvent: null,
      speed: 0,
    };
    return startBattleForProvince(nextState, state.selectedProvinceId, 'contract', 140, 90, false);
  }

  return {
    ...state,
    characters: { ...state.characters, [player.id]: updatedPlayer },
    activeEvent: null,
    chronicle,
  };
}

export function startScheme(
  state: SovereignWorldState,
  type: SchemeType,
  targetCharacterId: string,
  targetProvinceId?: string
): SovereignWorldState {
  const player = state.characters[state.playerCharacterId];
  const target = state.characters[targetCharacterId];
  if (!player || !target) return state;

  const baseChance =
    50 + (player.stats.intrigue - target.stats.intrigue) * 4 + (player.traits.includes('schemer') ? 15 : 0);
  const successChance = Math.max(15, Math.min(95, baseChance));
  const monthlySpeed = Math.max(20, 25 + player.stats.intrigue * 2);

  const newScheme: ActiveScheme = {
    id: `scheme_${state.totalDays}_${type}`,
    type,
    ownerId: player.id,
    targetId: target.id,
    targetProvinceId,
    progress: 20,
    successChance,
    secrecy: 85,
    monthlySpeed,
  };

  return {
    ...state,
    activeSchemes: [...state.activeSchemes.filter((s) => s.type !== type), newScheme],
    chronicle: addChronicle(
      state,
      `🕸️ Vous initiez un complot (${type}) ciblant ${target.name} (${successChance}% de réussite).`,
      'intrigue'
    ),
  };
}

export function startBattleForProvince(
  state: SovereignWorldState,
  provinceId: string,
  reason: 'contract' | 'claim_war' | 'rebellion' | 'ruin_guardians',
  rewardGold: number,
  rewardPrestige: number,
  conquersProvince: boolean,
  contractId?: string
): SovereignWorldState {
  const player = state.characters[state.playerCharacterId];
  const prov = state.provinces[provinceId] ?? Object.values(state.provinces)[0];
  const holder = state.characters[prov.holderId] ?? Object.values(state.characters)[1];

  const allies = player.childrenIds
    .map((cid) => state.characters[cid])
    .filter((c): c is Character => Boolean(c && c.alive));

  const battle = createTacticalBattle(player, allies, holder, prov.terrain, {
    reason,
    provinceId: prov.id,
    targetCharacterId: holder.id,
    contractId,
    rewardGold,
    rewardPrestige,
    conquersProvince,
  });

  return {
    ...state,
    speed: 0,
    activeBattle: battle,
  };
}

export function executeAdventureContract(
  state: SovereignWorldState,
  contractId: string
): SovereignWorldState {
  const contract = state.contracts.find((c) => c.id === contractId);
  if (!contract) return state;
  const player = state.characters[state.playerCharacterId];

  if (contract.kind === 'mercenary_battle' || contract.kind === 'ruin_expedition') {
    return startBattleForProvince(
      state,
      contract.provinceId,
      contract.kind === 'ruin_expedition' ? 'ruin_guardians' : 'contract',
      contract.rewardGold,
      contract.rewardPrestige,
      false,
      contract.id
    );
  }

  // Trade or Shadow Heist instant resolution with stat bonus
  const updatedClaims =
    contract.grantsClaimOrFief && !player.claims.includes(contract.provinceId)
      ? [...player.claims, contract.provinceId]
      : player.claims;

  const updatedHooks =
    contract.kind === 'shadow_heist'
      ? [
          ...player.hooks,
          {
            id: `hook_${state.totalDays}`,
            targetId: state.provinces[contract.provinceId]?.holderId ?? 'npc_count_vael',
            secretDescription: `Registres secrets de ${state.provinces[contract.provinceId]?.name}`,
            strength: 'strong' as const,
          },
        ]
      : player.hooks;

  const updatedPlayer: Character = {
    ...player,
    gold: player.gold + contract.rewardGold,
    prestige: player.prestige + contract.rewardPrestige,
    claims: updatedClaims,
    hooks: updatedHooks,
    locationProvinceId: contract.provinceId,
  };

  return {
    ...state,
    characters: { ...state.characters, [player.id]: updatedPlayer },
    contracts: state.contracts.filter((c) => c.id !== contractId),
    chronicle: addChronicle(
      state,
      `✨ Contrat accompli : "${contract.title}" (+${contract.rewardGold} Or, +${contract.rewardPrestige} Prestige).`,
      'ascension'
    ),
  };
}

export function resolveBattleIntoWorld(state: SovereignWorldState): SovereignWorldState {
  const battle = state.activeBattle;
  if (!battle) return state;

  const player = state.characters[state.playerCharacterId];
  const characters = { ...state.characters };
  const provinces = { ...state.provinces };
  let chronicle = state.chronicle;

  const playerCmdUnit = battle.units.find((u) => u.team === 'player' && u.isCommander);
  const isVictory = battle.phase === 'victory';

  // Apply unit fates (Permadeath / Capture / Wounds) to real world characters!
  for (const unit of battle.units) {
    const worldChar = characters[unit.characterId];
    if (!worldChar || unit.characterId === player.id) continue;

    if (unit.hp <= 0) {
      if (unit.defeatedFate === 'killed') {
        characters[worldChar.id] = {
          ...worldChar,
          alive: false,
          deathReason: `Tué au combat à ${provinces[battle.context.provinceId]?.name}`,
          deathYear: state.year,
        };
        chronicle = addChronicle(
          state,
          `💀 ${worldChar.name} a péri sur le champ de bataille (Mort Permanente) !`,
          'death'
        );
      } else if (unit.defeatedFate === 'captured' && unit.team === 'enemy' && isVictory) {
        characters[worldChar.id] = {
          ...worldChar,
          imprisonedById: player.id,
        };
        characters[player.id] = {
          ...characters[player.id],
          prisonerIds: [...new Set([...characters[player.id].prisonerIds, worldChar.id])],
        };
        chronicle = addChronicle(
          state,
          `⛓️ ${worldChar.name} a été capturé vivant et jeté dans vos cachots !`,
          'war'
        );
      } else if (unit.defeatedFate === 'wounded') {
        characters[worldChar.id] = {
          ...worldChar,
          injured: true,
        };
      }
    }
  }

  if (!isVictory && playerCmdUnit && playerCmdUnit.hp <= 0 && playerCmdUnit.defeatedFate === 'killed') {
    const cleared = { ...state, activeBattle: null, characters, provinces, chronicle };
    return triggerPlayerDeath(
      cleared,
      `Tombé les armes à la main lors de la bataille de ${provinces[battle.context.provinceId]?.name}`
    );
  }

  if (isVictory) {
    const currentPlayer = characters[player.id];
    const prov = provinces[battle.context.provinceId];
    let nextRank: SocialRank = currentPlayer.rank;

    if (battle.context.conquersProvince && prov) {
      provinces[prov.id] = { ...prov, holderId: currentPlayer.id };
      if (nextRank === 'adventurer' || nextRank === 'baron') {
        nextRank = 'count';
      }
      chronicle = addChronicle(
        state,
        `🚩 Victoire décisive ! ${currentPlayer.name} conquiert ${prov.name} et s'impose comme Seigneur !`,
        'war'
      );
    } else {
      chronicle = addChronicle(
        state,
        `⚔️ Victoire tactique à ${prov?.name} (+${battle.context.rewardGold} Or, +${battle.context.rewardPrestige} Prestige).`,
        'war'
      );
    }

    const claims =
      prov && !currentPlayer.claims.includes(prov.id)
        ? [...currentPlayer.claims, prov.id]
        : currentPlayer.claims;

    characters[player.id] = {
      ...currentPlayer,
      rank: nextRank,
      gold: currentPlayer.gold + battle.context.rewardGold,
      prestige: currentPlayer.prestige + battle.context.rewardPrestige,
      claims,
    };
  }

  const remainingContracts = battle.context.contractId
    ? state.contracts.filter((c) => c.id !== battle.context.contractId)
    : state.contracts;

  return {
    ...state,
    characters,
    provinces,
    contracts: remainingContracts,
    activeBattle: null,
    chronicle,
  };
}

export function buyOrUsurpProvince(
  state: SovereignWorldState,
  provinceId: string
): SovereignWorldState {
  const player = state.characters[state.playerCharacterId];
  const prov = state.provinces[provinceId];
  if (!player || !prov || prov.holderId === player.id) return state;

  const hasHookOnHolder = player.hooks.some((h) => h.targetId === prov.holderId);
  const cost = hasHookOnHolder ? 100 : 250;
  if (player.gold < cost) return state;

  const nextRank: SocialRank =
    player.rank === 'adventurer' || player.rank === 'baron' ? 'count' : player.rank;

  const updatedPlayer: Character = {
    ...player,
    gold: player.gold - cost,
    prestige: player.prestige + 100,
    rank: nextRank,
    locationProvinceId: prov.id,
    battalion: nextRank === 'count' ? BATTALIONS.feudal_footmen : player.battalion,
  };

  return {
    ...state,
    characters: { ...state.characters, [player.id]: updatedPlayer },
    provinces: {
      ...state.provinces,
      [prov.id]: { ...prov, holderId: player.id },
    },
    chronicle: addChronicle(
      state,
      `🏰 Ascension Féodale : ${player.name} acquiert la seigneurie de ${prov.name} et devient ${
        nextRank === 'count' ? 'Comte' : 'Grand Seigneur'
      } !`,
      'ascension'
    ),
  };
}

export function elevateSocialRank(state: SovereignWorldState): SovereignWorldState {
  const player = state.characters[state.playerCharacterId];
  const owned = getPlayerProvinces(state).length;
  if (!player) return state;

  let targetRank: SocialRank | null = null;
  let goldCost = 0;
  let prestigeCost = 0;

  if (player.rank === 'adventurer' && owned >= 1) {
    targetRank = 'count';
  } else if (player.rank === 'count' && owned >= 2 && player.gold >= 200 && player.prestige >= 200) {
    targetRank = 'duke';
    goldCost = 200;
    prestigeCost = 100;
  } else if (player.rank === 'duke' && owned >= 3 && player.gold >= 350 && player.prestige >= 350) {
    targetRank = 'king';
    goldCost = 350;
    prestigeCost = 200;
  } else if (player.rank === 'king' && owned >= 5 && player.gold >= 500 && player.prestige >= 500) {
    targetRank = 'emperor';
    goldCost = 500;
    prestigeCost = 300;
  }

  if (!targetRank) return state;

  const updatedPlayer: Character = {
    ...player,
    rank: targetRank,
    gold: player.gold - goldCost,
    prestige: player.prestige - prestigeCost + 150,
    epithet:
      targetRank === 'emperor'
        ? 'le Souverain Suprême'
        : targetRank === 'king'
        ? 'le Roi Couronné'
        : 'le Grand Duc',
    battalion:
      targetRank === 'king' || targetRank === 'emperor'
        ? BATTALIONS.royal_knights
        : BATTALIONS.feudal_footmen,
  };

  const house = state.houses[state.playerHouseId];

  return {
    ...state,
    characters: { ...state.characters, [player.id]: updatedPlayer },
    houses: {
      ...state.houses,
      [house.id]: { ...house, renown: house.renown + 250 },
    },
    chronicle: addChronicle(
      state,
      `👑 COURONNEMENT HISTORIQUE : ${player.name} s'élève au rang de ${targetRank.toUpperCase()} !`,
      'ascension'
    ),
  };
}

export function upgradeProvinceBuilding(
  state: SovereignWorldState,
  provinceId: string,
  buildingId: 'market' | 'barracks' | 'walls' | 'academy' | 'spy_guild'
): SovereignWorldState {
  const player = state.characters[state.playerCharacterId];
  const prov = state.provinces[provinceId];
  if (!player || !prov || prov.holderId !== player.id) return state;

  const b = prov.buildings.find((item) => item.id === buildingId);
  if (!b || player.gold < b.cost) return state;

  const updatedBuildings = prov.buildings.map((item) =>
    item.id === buildingId
      ? { ...item, level: item.level + 1, cost: Math.round(item.cost * 1.4) }
      : item
  );

  return {
    ...state,
    characters: {
      ...state.characters,
      [player.id]: { ...player, gold: player.gold - b.cost, prestige: player.prestige + 25 },
    },
    provinces: {
      ...state.provinces,
      [prov.id]: {
        ...prov,
        development: prov.development + 2,
        buildings: updatedBuildings,
      },
    },
    chronicle: addChronicle(
      state,
      `🔨 ${prov.name} : amélioration de "${b.name}" au niveau ${b.level + 1}.`,
      'ascension'
    ),
  };
}

export function proposeMarriage(
  state: SovereignWorldState,
  spouseCandidateId: string
): SovereignWorldState {
  const player = state.characters[state.playerCharacterId];
  const candidate = state.characters[spouseCandidateId];
  if (!player || !candidate || player.spouseId || !candidate.alive) return state;

  const updatedPlayer: Character = {
    ...player,
    spouseId: candidate.id,
    prestige: player.prestige + 80,
  };
  const updatedSpouse: Character = {
    ...candidate,
    spouseId: player.id,
  };

  return {
    ...state,
    characters: {
      ...state.characters,
      [player.id]: updatedPlayer,
      [candidate.id]: updatedSpouse,
    },
    chronicle: addChronicle(
      state,
      `💍 Mariage Princier : ${player.name} épouse ${candidate.name}, scellant une alliance de sang !`,
      'birth'
    ),
  };
}

export function ransomOrExecutePrisoner(
  state: SovereignWorldState,
  prisonerId: string,
  action: 'ransom' | 'execute'
): SovereignWorldState {
  const player = state.characters[state.playerCharacterId];
  const prisoner = state.characters[prisonerId];
  if (!player || !prisoner) return state;

  const remainingPrisoners = player.prisonerIds.filter((id) => id !== prisonerId);

  if (action === 'ransom') {
    const ransomGold = prisoner.rank === 'king' ? 250 : prisoner.rank === 'duke' ? 160 : 90;
    return {
      ...state,
      characters: {
        ...state.characters,
        [player.id]: {
          ...player,
          gold: player.gold + ransomGold,
          prisonerIds: remainingPrisoners,
        },
        [prisoner.id]: {
          ...prisoner,
          imprisonedById: undefined,
        },
      },
      chronicle: addChronicle(
        state,
        `💰 ${prisoner.name} est libéré contre une rançon de ${ransomGold} pièces d'or.`,
        'intrigue'
      ),
    };
  }

  return {
    ...state,
    characters: {
      ...state.characters,
      [player.id]: {
        ...player,
        prestige: player.prestige + 60,
        stress: player.traits.includes('ruthless') ? player.stress : Math.min(100, player.stress + 15),
        prisonerIds: remainingPrisoners,
      },
      [prisoner.id]: {
        ...prisoner,
        alive: false,
        imprisonedById: undefined,
        deathReason: `Exécuté sur ordre de ${player.name}`,
        deathYear: state.year,
      },
    },
    chronicle: addChronicle(
      state,
      `🪓 ${prisoner.name} a été exécuté publiquement. La crainte de votre nom se répand.`,
      'death'
    ),
  };
}

/**
 * Triggers player character death and opens the Succession Modal.
 * Ensures at least two succession options exist (Primary Heir + Cadet/Relative) so the player can always continue!
 */
export function triggerPlayerDeath(
  state: SovereignWorldState,
  deathReason: string
): SovereignWorldState {
  const player = state.characters[state.playerCharacterId];
  if (!player) return state;

  const characters: Record<string, Character> = {
    ...state.characters,
    [player.id]: {
      ...player,
      alive: false,
      deathReason,
      deathYear: state.year,
    },
  };

  let livingChildren = player.childrenIds
    .map((id) => characters[id])
    .filter((c): c is Character => Boolean(c && c.alive));

  // If the player died before having children, create an ambitious young heir & a wandering bastard cadet of their House
  if (livingChildren.length === 0) {
    const heirId = `heir_${state.year}_1`;
    const cadetId = `cadet_${state.year}_2`;
    const heirStats = applyTraitBonuses(player.stats, ['ambitious', 'brave']);
    const cadetStats = applyTraitBonuses(player.stats, ['schemer', 'mystic']);

    const heir: Character = {
      id: heirId,
      name: `${player.name} II`,
      epithet: "l'Héritier Légitime",
      houseId: state.playerHouseId,
      age: 19,
      birthYear: state.year - 19,
      alive: true,
      gender: player.gender,
      rank: player.rank,
      originPath: player.originPath,
      locationProvinceId: player.locationProvinceId,
      stats: heirStats,
      combat: buildCombatStatsFromStats(heirStats, ['ambitious', 'brave'], 19),
      weaponId: player.weaponId,
      battalion: player.battalion,
      traits: ['ambitious', 'brave'],
      stress: 0,
      gold: player.gold,
      prestige: Math.round(player.prestige * 0.5),
      pietyOrLore: 40,
      fatherId: player.id,
      childrenIds: [],
      claims: [...player.claims],
      opinions: {},
      hooks: [...player.hooks],
      prisonerIds: [...player.prisonerIds],
    };

    const cadet: Character = {
      id: cadetId,
      name: `Kaelen`,
      epithet: 'le Cadet Errant',
      houseId: state.playerHouseId,
      age: 18,
      birthYear: state.year - 18,
      alive: true,
      gender: 'M',
      rank: 'adventurer',
      originPath: 'sword_mercenary',
      locationProvinceId: 'prov_syl_1',
      stats: cadetStats,
      combat: buildCombatStatsFromStats(cadetStats, ['schemer', 'mystic'], 18),
      weaponId: WEAPONS.iron_sword.id,
      battalion: BATTALIONS.militia_band,
      traits: ['schemer', 'mystic'],
      stress: 0,
      gold: 140,
      prestige: 60,
      pietyOrLore: 60,
      fatherId: player.id,
      childrenIds: [],
      claims: [...player.claims],
      opinions: {},
      hooks: [],
      prisonerIds: [],
    };

    characters[heirId] = heir;
    characters[cadetId] = cadet;
    characters[player.id].childrenIds = [heirId, cadetId];
    livingChildren = [heir, cadet];
  } else if (livingChildren.length === 1) {
    // Also provide a younger cadet sibling so the player always has the choice between Ruling or Adventuring!
    const cadetId = `cadet_${state.year}_2`;
    const cadetStats = applyTraitBonuses(player.stats, ['brave', 'schemer']);
    const cadet: Character = {
      id: cadetId,
      name: 'Lyra',
      epithet: 'la Cadette Aventureuse',
      houseId: state.playerHouseId,
      age: 18,
      birthYear: state.year - 18,
      alive: true,
      gender: 'F',
      rank: 'adventurer',
      originPath: 'sword_mercenary',
      locationProvinceId: 'prov_val_1',
      stats: cadetStats,
      combat: buildCombatStatsFromStats(cadetStats, ['brave', 'schemer'], 18),
      weaponId: WEAPONS.composite_bow.id,
      battalion: BATTALIONS.militia_band,
      traits: ['brave', 'schemer'],
      stress: 0,
      gold: 150,
      prestige: 70,
      pietyOrLore: 50,
      fatherId: player.id,
      childrenIds: [],
      claims: [...player.claims],
      opinions: {},
      hooks: [],
      prisonerIds: [],
    };
    characters[cadetId] = cadet;
    characters[player.id].childrenIds = [...characters[player.id].childrenIds, cadetId];
    livingChildren.push(cadet);
  }

  return {
    ...state,
    speed: 0,
    characters,
    pendingSuccession: {
      deceasedId: player.id,
      candidates: livingChildren.map((c) => c.id),
      primaryHeirId: livingChildren[0].id,
    },
    chronicle: addChronicle(
      state,
      `🕯️ Mort de ${player.name} (${deathReason}) à l'âge de ${player.age} ans. L'heure de la Succession a sonné.`,
      'death'
    ),
  };
}

/**
 * Completes the succession:
 * - Primary Heir receives the deceased's titles, provinces & treasury.
 * - If the player chooses a younger Cadet instead, the Primary Heir AI rules the realm while the player starts fresh as a landless adventurer in the same world!
 */
export function selectSuccessor(
  state: SovereignWorldState,
  chosenHeirId: string
): SovereignWorldState {
  const pending = state.pendingSuccession;
  if (!pending) return state;

  const deceased = state.characters[pending.deceasedId];
  const primaryHeir = state.characters[pending.primaryHeirId];
  const chosen = state.characters[chosenHeirId];
  if (!deceased || !primaryHeir || !chosen) return state;

  const provinces = { ...state.provinces };
  const ownedProvinceIds = Object.values(provinces)
    .filter((p) => p.holderId === deceased.id)
    .map((p) => p.id);

  // Transfer provinces to Primary Heir first
  for (const pid of ownedProvinceIds) {
    provinces[pid] = { ...provinces[pid], holderId: primaryHeir.id };
  }

  const characters = { ...state.characters };
  characters[primaryHeir.id] = {
    ...primaryHeir,
    rank: deceased.rank,
    gold: primaryHeir.gold + deceased.gold,
    prestige: primaryHeir.prestige + Math.round(deceased.prestige * 0.5),
    claims: [...new Set([...primaryHeir.claims, ...deceased.claims])],
    hooks: [...deceased.hooks],
    prisonerIds: [...deceased.prisonerIds],
  };

  // If the player picked a Cadet (non-primary heir), give them a starting purse & claim on their sibling's realm!
  if (chosen.id !== primaryHeir.id) {
    characters[chosen.id] = {
      ...characters[chosen.id],
      rank: 'adventurer',
      gold: Math.max(160, chosen.gold + 120),
      claims: [...new Set([...chosen.claims, ...ownedProvinceIds])],
    };
  }

  const house = state.houses[state.playerHouseId];

  return {
    ...state,
    playerCharacterId: chosen.id,
    characters,
    provinces,
    houses: {
      ...state.houses,
      [house.id]: {
        ...house,
        headId: chosen.id,
        renown: house.renown + 100,
      },
    },
    pendingSuccession: null,
    chronicle: addChronicle(
      state,
      chosen.id === primaryHeir.id
        ? `👑 ${chosen.name} hérite des titres de ${deceased.name} et prend la tête de la ${house.name} !`
        : `🗡️ Au lieu de la couronne, vous incarnez ${chosen.name} (Cadet sans-terre) tandis que votre aîné ${primaryHeir.name} gouverne le domaine familial !`,
      'ascension'
    ),
  };
}
