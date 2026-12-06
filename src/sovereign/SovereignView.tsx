import React, { useEffect, useState } from 'react';
import {
  Clock,
  Coins,
  Compass,
  Crown,
  Eye,
  Pause,
  Play,
  RotateCcw,
  ScrollText,
  Sparkles,
  Swords,
  Users,
} from 'lucide-react';
import { BentoStatCell, BentoStatRail } from '@grove/ui';
import { CharacterAndDynastyPanel } from './components/CharacterAndDynastyPanel';
import { EventAndSuccessionModals } from './components/EventAndSuccessionModals';
import { FounderCreationView } from './components/FounderCreationView';
import { IntrigueAndRealmPanel } from './components/IntrigueAndRealmPanel';
import { TacticalBattleView } from './components/TacticalBattleView';
import { WorldMapCanvas } from './components/WorldMapCanvas';
import {
  advanceWorldDay,
  buyOrUsurpProvince,
  computeMonthlyGoldIncome,
  elevateSocialRank,
  executeAdventureContract,
  getPlayerProvinces,
  proposeMarriage,
  ransomOrExecutePrisoner,
  resolveBattleIntoWorld,
  resolveEventChoice,
  selectSuccessor,
  startBattleForProvince,
  startScheme,
  triggerPlayerDeath,
  upgradeProvinceBuilding,
} from './model/dynastyEngine';
import type { ClockSpeed, SovereignWorldState } from './model/types';
import { RANK_LABELS } from './model/weaponsAndTraits';
import { createInitialWorld, type FounderConfig } from './model/worldSeed';

const STORAGE_KEY = 'grove_sovereign_world_v1';

type SovereignTab = 'map' | 'intrigue' | 'dynasty';

export function SovereignView({
  onClose: _onClose,
  standalone: _standalone = false,
}: {
  onClose?: () => void;
  standalone?: boolean;
}) {
  const [world, setWorld] = useState<SovereignWorldState | null>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? (JSON.parse(saved) as SovereignWorldState) : null;
    } catch {
      return null;
    }
  });
  const [activeTab, setActiveTab] = useState<SovereignTab>('map');

  useEffect(() => {
    if (!world) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(world));
    } catch {
      // Ignore quota errors
    }
  }, [world]);

  // Real-Time-With-Pause loop (CK3 style)
  useEffect(() => {
    if (!world || world.speed === 0 || world.activeBattle || world.activeEvent || world.pendingSuccession) {
      return;
    }
    const intervalMs = world.speed === 5 ? 90 : world.speed === 2 ? 220 : 450;
    const timer = window.setInterval(() => {
      setWorld((prev) => (prev ? advanceWorldDay(prev) : null));
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [world?.speed, Boolean(world?.activeBattle), Boolean(world?.activeEvent), Boolean(world?.pendingSuccession)]);

  const handleStartNewGame = (config: FounderConfig) => {
    const fresh = createInitialWorld(config);
    setWorld(fresh);
    setActiveTab('map');
  };

  const handleResetToCreator = () => {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }
    setWorld(null);
  };

  if (!world) {
    return <FounderCreationView onStartGame={handleStartNewGame} />;
  }

  const player = world.characters[world.playerCharacterId];
  const house = world.houses[world.playerHouseId];
  const monthlyIncome = computeMonthlyGoldIncome(world);
  const ownedProvinces = getPlayerProvinces(world);

  const setSpeed = (speed: ClockSpeed) => {
    setWorld((prev) => (prev ? { ...prev, speed } : null));
  };

  return (
    <div className="flex flex-col h-full w-full bg-background text-foreground overflow-hidden">
      {/* Top Bento Stat Rail */}
      <div className="px-4 pt-3 pb-2 border-b border-border/60 shrink-0">
        <BentoStatRail columns={4}>
          <BentoStatCell
            label={`${house.name} · ${RANK_LABELS[player.rank]}`}
            value={`${player.name} (${player.age} ans)`}
            subtext={`Domaine : ${ownedProvinces.length} province(s) · Stress ${player.stress}/100`}
            icon={Crown}
            onClick={() => setActiveTab('dynasty')}
          />
          <BentoStatCell
            label="Trésor Royal & Revenus"
            value={`${player.gold} Or`}
            subtext={`+${monthlyIncome} Or / mois · Intendance ${player.stats.stewardship}`}
            icon={Coins}
            onClick={() => setActiveTab('intrigue')}
          />
          <BentoStatCell
            label="Prestige & Renommée Dynastique"
            value={`${player.prestige} Prest.`}
            subtext={`Renommée Maison : ${house.renown} · Enfants : ${player.childrenIds.length}`}
            icon={Sparkles}
            onClick={() => setActiveTab('dynasty')}
          />
          <BentoStatCell
            label="Horloge du Monde (Temps Réel + Pause)"
            value={`${String(world.day).padStart(2, '0')}/${String(world.month).padStart(2, '0')}/${world.year}`}
            subtext={
              world.speed === 0
                ? '⏸ En Pause — Cliquez sur ×1 / ×2 / ×5'
                : `▶ Vitesse ×${world.speed} en cours`
            }
            icon={Clock}
            live={world.speed > 0}
          />
        </BentoStatRail>

        {/* Navigation & Clock Controls Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 mt-2.5">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setActiveTab('map')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                activeTab === 'map' && !world.activeBattle
                  ? 'bg-primary text-primary-foreground'
                  : 'border border-border bg-card text-muted-foreground hover:text-foreground'
              }`}
            >
              <Compass className="size-3.5" />
              <span>Carte Féodale</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('intrigue')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                activeTab === 'intrigue' && !world.activeBattle
                  ? 'bg-primary text-primary-foreground'
                  : 'border border-border bg-card text-muted-foreground hover:text-foreground'
              }`}
            >
              <Eye className="size-3.5" />
              <span>Cour, Contrats & Complots</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('dynasty')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                activeTab === 'dynasty' && !world.activeBattle
                  ? 'bg-primary text-primary-foreground'
                  : 'border border-border bg-card text-muted-foreground hover:text-foreground'
              }`}
            >
              <Users className="size-3.5" />
              <span>Personnage, Lignée & Succession</span>
            </button>

            {!world.activeBattle && (
              <button
                type="button"
                onClick={() =>
                  setWorld((prev) =>
                    prev
                      ? startBattleForProvince(
                          prev,
                          prev.selectedProvinceId,
                          'contract',
                          120,
                          80,
                          false
                        )
                      : null
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-muted transition-colors cursor-pointer"
              >
                <Swords className="size-3.5" />
                <span>Livrer Bataille (Grille Fire Emblem)</span>
              </button>
            )}
          </div>

          {/* Clock Speed Controls & New Dynasty Button */}
          <div className="flex items-center gap-1.5">
            <div className="inline-flex items-center rounded-lg border border-border bg-card p-0.5 font-mono text-xs">
              <button
                type="button"
                onClick={() => setSpeed(0)}
                className={`px-2.5 py-1 rounded-md flex items-center gap-1 cursor-pointer ${
                  world.speed === 0 ? 'bg-primary text-primary-foreground font-bold' : 'text-muted-foreground'
                }`}
                title="Pause"
              >
                <Pause className="size-3" />
                <span>Pause</span>
              </button>
              {([1, 2, 5] as ClockSpeed[]).map((spd) => (
                <button
                  key={spd}
                  type="button"
                  onClick={() => setSpeed(spd)}
                  className={`px-2.5 py-1 rounded-md flex items-center gap-0.5 cursor-pointer ${
                    world.speed === spd
                      ? 'bg-primary text-primary-foreground font-bold'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <Play className="size-2.5" />
                  <span>×{spd}</span>
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleResetToCreator}
              className="inline-flex items-center gap-1 rounded-lg border border-border bg-card px-2.5 py-1.5 text-[11px] text-muted-foreground hover:text-foreground cursor-pointer"
              title="Créer un nouveau fondateur"
            >
              <RotateCcw className="size-3" />
              <span>Nouvelle Dynastie</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 min-h-0 p-4 overflow-hidden">
        {world.activeBattle ? (
          <TacticalBattleView
            battle={world.activeBattle}
            onUpdateBattle={(nextBattle) =>
              setWorld((prev) => (prev ? { ...prev, activeBattle: nextBattle } : null))
            }
            onFinishBattle={() =>
              setWorld((prev) => (prev ? resolveBattleIntoWorld(prev) : null))
            }
          />
        ) : activeTab === 'map' ? (
          <WorldMapCanvas
            world={world}
            onSelectProvince={(provinceId) =>
              setWorld((prev) => (prev ? { ...prev, selectedProvinceId: provinceId } : null))
            }
            onDeclareWar={(provinceId) =>
              setWorld((prev) =>
                prev
                  ? startBattleForProvince(prev, provinceId, 'claim_war', 160, 140, true)
                  : null
              )
            }
            onBuyOrUsurp={(provinceId) =>
              setWorld((prev) => (prev ? buyOrUsurpProvince(prev, provinceId) : null))
            }
            onRegenerateMap={(mapSeed, mapPreset) =>
              setWorld((prev) => (prev ? { ...prev, mapSeed, mapPreset } : null))
            }
          />
        ) : activeTab === 'intrigue' ? (
          <IntrigueAndRealmPanel
            world={world}
            onExecuteContract={(contractId) =>
              setWorld((prev) => (prev ? executeAdventureContract(prev, contractId) : null))
            }
            onStartScheme={(type, targetId, provId) =>
              setWorld((prev) => (prev ? startScheme(prev, type, targetId, provId) : null))
            }
            onUpgradeBuilding={(provId, bId) =>
              setWorld((prev) => (prev ? upgradeProvinceBuilding(prev, provId, bId) : null))
            }
            onElevateRank={() =>
              setWorld((prev) => (prev ? elevateSocialRank(prev) : null))
            }
          />
        ) : (
          <CharacterAndDynastyPanel
            world={world}
            onProposeMarriage={(candId) =>
              setWorld((prev) => (prev ? proposeMarriage(prev, candId) : null))
            }
            onPrisonerAction={(prisId, action) =>
              setWorld((prev) => (prev ? ransomOrExecutePrisoner(prev, prisId, action) : null))
            }
            onTriggerAbdicationOrDeath={() =>
              setWorld((prev) =>
                prev
                  ? triggerPlayerDeath(prev, 'Abdication volontaire en faveur de la nouvelle génération')
                  : null
              )
            }
          />
        )}
      </div>

      {/* Bottom Chronicle Ticker */}
      <div className="px-4 py-2 border-t border-border/60 bg-card/80 flex items-center gap-3 text-xs shrink-0">
        <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-muted-foreground shrink-0">
          <ScrollText className="size-3.5" />
          <span>Chroniques :</span>
        </span>
        <div className="font-mono text-[11px] text-foreground truncate">
          {world.chronicle[0]?.text}
        </div>
      </div>

      {/* Modals for Emergent Events & Dynastic Succession */}
      <EventAndSuccessionModals
        world={world}
        onSelectEventChoice={(choiceId) =>
          setWorld((prev) => (prev ? resolveEventChoice(prev, choiceId) : null))
        }
        onSelectSuccessor={(heirId) =>
          setWorld((prev) => (prev ? selectSuccessor(prev, heirId) : null))
        }
      />
    </div>
  );
}
