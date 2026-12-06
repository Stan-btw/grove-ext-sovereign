import React, { useMemo, useState } from 'react';
import { Flag, Shield, Skull, Swords, Trophy } from 'lucide-react';
import {
  canUnitAttackAtDistance,
  computeCombatForecast,
  executeCombatRound,
  getEffectiveSpeed,
  getReachableTiles,
  manhattanDistance,
  runEnemyPhase,
} from '../model/battleFormulas';
import type { BattleState, TacticalUnit } from '../model/types';
import { TERRAIN_MODIFIERS } from '../model/weaponsAndTraits';

interface TacticalBattleViewProps {
  battle: BattleState;
  onUpdateBattle: (next: BattleState) => void;
  onFinishBattle: () => void;
}

const TERRAIN_BADGE: Record<string, string> = {
  plains: '·',
  forest: '🌲',
  fortress: '🏰',
  mountains: '⛰️',
  ruins: '🏛️',
  water: '≈',
};

export function TacticalBattleView({
  battle,
  onUpdateBattle,
  onFinishBattle,
}: TacticalBattleViewProps) {
  const [targetEnemyId, setTargetEnemyId] = useState<string | null>(null);

  const selectedUnit: TacticalUnit | undefined = useMemo(
    () => battle.units.find((u) => u.id === battle.selectedUnitId && u.hp > 0),
    [battle.units, battle.selectedUnitId]
  );

  const reachableTiles = useMemo(() => {
    if (!selectedUnit || selectedUnit.team !== 'player' || selectedUnit.hasMoved) {
      return [];
    }
    return getReachableTiles(battle, selectedUnit.id);
  }, [battle, selectedUnit]);

  const reachableSet = useMemo(
    () => new Set(reachableTiles.map((t) => `${t.x},${t.y}`)),
    [reachableTiles]
  );

  const attackableEnemies = useMemo(() => {
    if (!selectedUnit || selectedUnit.team !== 'player' || selectedUnit.hasActed) return [];
    return battle.units.filter(
      (u) =>
        u.team === 'enemy' &&
        u.hp > 0 &&
        canUnitAttackAtDistance(selectedUnit, manhattanDistance(selectedUnit, u))
    );
  }, [battle.units, selectedUnit]);

  const attackableSet = useMemo(
    () => new Set(attackableEnemies.map((e) => `${e.x},${e.y}`)),
    [attackableEnemies]
  );

  const activeTarget = useMemo(() => {
    if (!selectedUnit) return null;
    if (targetEnemyId) {
      const match = attackableEnemies.find((e) => e.id === targetEnemyId);
      if (match) return match;
    }
    return attackableEnemies[0] ?? null;
  }, [selectedUnit, targetEnemyId, attackableEnemies]);

  const combatForecast = useMemo(() => {
    if (!selectedUnit || !activeTarget) return null;
    const atkTerrain = battle.tiles[selectedUnit.y][selectedUnit.x].terrain;
    const defTerrain = battle.tiles[activeTarget.y][activeTarget.x].terrain;
    return computeCombatForecast(selectedUnit, activeTarget, atkTerrain, defTerrain);
  }, [battle.tiles, selectedUnit, activeTarget]);

  const handleTileClick = (x: number, y: number) => {
    if (battle.phase !== 'player') return;

    const unitOnTile = battle.units.find((u) => u.hp > 0 && u.x === x && u.y === y);

    // Click on an attackable enemy -> select target for forecast or attack
    if (
      unitOnTile &&
      unitOnTile.team === 'enemy' &&
      selectedUnit &&
      selectedUnit.team === 'player' &&
      !selectedUnit.hasActed &&
      canUnitAttackAtDistance(selectedUnit, manhattanDistance(selectedUnit, unitOnTile))
    ) {
      setTargetEnemyId(unitOnTile.id);
      return;
    }

    // Click on another unit -> select it
    if (unitOnTile) {
      setTargetEnemyId(null);
      onUpdateBattle({ ...battle, selectedUnitId: unitOnTile.id });
      return;
    }

    // Click on reachable empty tile -> move selected player unit
    if (
      selectedUnit &&
      selectedUnit.team === 'player' &&
      !selectedUnit.hasMoved &&
      reachableSet.has(`${x},${y}`)
    ) {
      const updatedUnits = battle.units.map((u) =>
        u.id === selectedUnit.id ? { ...u, x, y, hasMoved: true } : u
      );
      setTargetEnemyId(null);
      onUpdateBattle({ ...battle, units: updatedUnits });
    }
  };

  const handleConfirmAttack = () => {
    if (!selectedUnit || !activeTarget) return;
    const nextState = executeCombatRound(battle, selectedUnit.id, activeTarget.id);
    setTargetEnemyId(null);
    onUpdateBattle(nextState);
  };

  const handleWaitUnit = () => {
    if (!selectedUnit || selectedUnit.team !== 'player') return;
    const updatedUnits = battle.units.map((u) =>
      u.id === selectedUnit.id ? { ...u, hasMoved: true, hasActed: true } : u
    );
    onUpdateBattle({ ...battle, units: updatedUnits });
  };

  const handleEndPlayerPhase = () => {
    if (battle.phase !== 'player') return;
    const afterEnemy = runEnemyPhase(battle);
    onUpdateBattle(afterEnemy);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 h-full min-h-0">
      {/* Left: Tactical Grid */}
      <div className="lg:col-span-8 flex flex-col rounded-2xl border border-border/60 bg-card p-4 min-h-0">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/40 pb-3 mb-3">
          <div className="flex items-center gap-2.5">
            <span className="rounded-lg bg-primary px-2.5 py-1 font-mono text-xs font-bold text-primary-foreground">
              Tour {battle.turn}
            </span>
            <div>
              <h3 className="text-sm font-bold text-foreground">
                Grille Tactique Fire Emblem —{' '}
                {battle.phase === 'player'
                  ? 'Phase Joueur'
                  : battle.phase === 'enemy'
                  ? 'Phase Ennemie'
                  : battle.phase === 'victory'
                  ? 'VICTOIRE !'
                  : 'DÉFAITE'}
              </h3>
              <p className="text-[11px] text-muted-foreground font-mono">
                Triangle : Épée &gt; Hache &gt; Lance &gt; Épée (±15% Préc, ±2 Dégâts) · Double attaque si Vitesse ≥ +4
              </p>
            </div>
          </div>

          {battle.phase === 'player' ? (
            <button
              type="button"
              onClick={handleEndPlayerPhase}
              className="rounded-xl border border-border bg-background px-3.5 py-1.5 text-xs font-semibold text-foreground hover:bg-muted transition-colors cursor-pointer"
            >
              Terminer la Phase Joueur →
            </button>
          ) : (
            <button
              type="button"
              onClick={onFinishBattle}
              className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-primary-foreground hover:opacity-90 cursor-pointer"
            >
              <Trophy className="size-4" />
              Conclure la Bataille & Appliquer au Monde
            </button>
          )}
        </div>

        {/* Tactical Board */}
        <div className="flex-1 flex items-center justify-center overflow-auto">
          <div
            className="grid gap-1.5 p-2 rounded-xl border border-border bg-background/80"
            style={{
              gridTemplateColumns: `repeat(${battle.width}, minmax(54px, 1fr))`,
            }}
          >
            {battle.tiles.flatMap((row) =>
              row.map((tile) => {
                const key = `${tile.x},${tile.y}`;
                const unit = battle.units.find(
                  (u) => u.hp > 0 && u.x === tile.x && u.y === tile.y
                );
                const isSelected = unit && unit.id === selectedUnit?.id;
                const isReachable = reachableSet.has(key);
                const isAttackable = attackableSet.has(key);
                const isTarget = unit && unit.id === activeTarget?.id;

                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => handleTileClick(tile.x, tile.y)}
                    className={`relative h-14 w-14 rounded-lg border flex flex-col items-center justify-between p-1 text-center transition-all cursor-pointer ${
                      isSelected
                        ? 'border-foreground ring-2 ring-foreground bg-muted/70'
                        : isTarget
                        ? 'border-destructive ring-2 ring-destructive bg-destructive/15'
                        : isAttackable
                        ? 'border-destructive/80 bg-destructive/10 hover:bg-destructive/20'
                        : isReachable
                        ? 'border-foreground/50 bg-muted/40 hover:bg-muted/70'
                        : 'border-border/50 bg-card hover:border-border'
                    }`}
                    title={`${TERRAIN_MODIFIERS[tile.terrain].label} (Déf +${
                      TERRAIN_MODIFIERS[tile.terrain].defBonus
                    }, Esq +${TERRAIN_MODIFIERS[tile.terrain].avoidBonus}%)`}
                  >
                    <div className="w-full flex items-center justify-between text-[9px] font-mono text-muted-foreground">
                      <span>{TERRAIN_BADGE[tile.terrain]}</span>
                      {TERRAIN_MODIFIERS[tile.terrain].defBonus > 0 && (
                        <span>+{TERRAIN_MODIFIERS[tile.terrain].defBonus}</span>
                      )}
                    </div>

                    {unit ? (
                      <div
                        className={`w-full rounded-md px-1 py-0.5 text-[10px] font-bold truncate ${
                          unit.team === 'player'
                            ? unit.hasActed
                              ? 'bg-muted text-muted-foreground'
                              : 'bg-primary text-primary-foreground'
                            : 'border border-destructive/70 bg-destructive/15 text-foreground'
                        }`}
                      >
                        {unit.isCommander ? '👑 ' : ''}
                        {unit.name.split(' ')[0]}
                      </div>
                    ) : (
                      <div className="text-[10px] text-muted-foreground/30 font-mono">
                        {isReachable ? '●' : ''}
                      </div>
                    )}

                    {unit && (
                      <div className="w-full font-mono text-[9px] text-foreground flex items-center justify-between">
                        <span>
                          {unit.weapon.type === 'sword'
                            ? '🗡️'
                            : unit.weapon.type === 'axe'
                            ? '🪓'
                            : unit.weapon.type === 'lance'
                            ? '🔱'
                            : unit.weapon.type === 'bow'
                            ? '🏹'
                            : '🔥'}
                        </span>
                        <span>
                          {unit.hp}/{unit.maxHp}
                        </span>
                      </div>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Right: Combat Forecast, Selected Unit & Battle Log */}
      <div className="lg:col-span-4 flex flex-col gap-3 min-h-0 overflow-y-auto">
        {/* Fire Emblem Combat Forecast Card */}
        {combatForecast && selectedUnit && activeTarget ? (
          <div className="rounded-2xl border border-foreground bg-card p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-border/40 pb-2">
              <span className="text-xs font-bold uppercase tracking-wider flex items-center gap-1.5">
                <Swords className="size-3.5" />
                Prévision de Combat (Forecast)
              </span>
              <span className="font-mono text-[10px] rounded-md border border-border px-2 py-0.5">
                {combatForecast.triangle === 'advantage'
                  ? '▲ Avantage Triangle (+15% Hit, +2 Dmg)'
                  : combatForecast.triangle === 'disadvantage'
                  ? '▼ Désavantage Triangle (-15% Hit, -2 Dmg)'
                  : '● Triangle Neutre'}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs font-mono">
              {/* Attacker */}
              <div className="rounded-xl border border-border bg-background/60 p-2.5 space-y-1">
                <div className="font-sans font-bold text-foreground truncate">
                  {selectedUnit.name}
                </div>
                <div className="text-[10px] text-muted-foreground">{selectedUnit.weapon.name}</div>
                <div className="pt-1 flex justify-between">
                  <span>PV :</span>
                  <strong>{selectedUnit.hp}</strong>
                </div>
                <div className="flex justify-between">
                  <span>Dégâts :</span>
                  <strong>
                    {combatForecast.attackerDamage}
                    {combatForecast.attackerStrikes === 2 ? ' ×2' : ''}
                  </strong>
                </div>
                <div className="flex justify-between">
                  <span>Toucher :</span>
                  <strong>{combatForecast.attackerHit}%</strong>
                </div>
                <div className="flex justify-between">
                  <span>Critique :</span>
                  <strong>{combatForecast.attackerCrit}%</strong>
                </div>
              </div>

              {/* Defender */}
              <div className="rounded-xl border border-border bg-background/60 p-2.5 space-y-1">
                <div className="font-sans font-bold text-foreground truncate">
                  {activeTarget.name}
                </div>
                <div className="text-[10px] text-muted-foreground">{activeTarget.weapon.name}</div>
                <div className="pt-1 flex justify-between">
                  <span>PV :</span>
                  <strong>{activeTarget.hp}</strong>
                </div>
                <div className="flex justify-between">
                  <span>Riposte :</span>
                  <strong>
                    {combatForecast.defenderCanCounter
                      ? `${combatForecast.defenderDamage}${
                          combatForecast.defenderStrikes === 2 ? ' ×2' : ''
                        }`
                      : 'Aucune'}
                  </strong>
                </div>
                <div className="flex justify-between">
                  <span>Toucher :</span>
                  <strong>
                    {combatForecast.defenderCanCounter ? `${combatForecast.defenderHit}%` : '—'}
                  </strong>
                </div>
                <div className="flex justify-between">
                  <span>Critique :</span>
                  <strong>
                    {combatForecast.defenderCanCounter ? `${combatForecast.defenderCrit}%` : '—'}
                  </strong>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={handleConfirmAttack}
              className="w-full rounded-xl bg-primary py-2.5 text-xs font-bold text-primary-foreground hover:opacity-90 transition-opacity cursor-pointer"
            >
              ⚔️ Engager l’Assaut contre {activeTarget.name}
            </button>
          </div>
        ) : (
          selectedUnit && (
            <div className="rounded-2xl border border-border/60 bg-card p-4 space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-[10px] font-mono uppercase text-muted-foreground">
                    {selectedUnit.titleOrRole} · {selectedUnit.team === 'player' ? 'Allié' : 'Ennemi'}
                  </div>
                  <div className="text-sm font-bold text-foreground">{selectedUnit.name}</div>
                </div>
                <span className="font-mono text-xs rounded-lg border border-border px-2.5 py-1">
                  PV {selectedUnit.hp}/{selectedUnit.maxHp}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2 font-mono text-[11px] text-center">
                <div className="rounded-lg border border-border/50 p-1.5">
                  <div className="text-[9px] text-muted-foreground">Force/Mag</div>
                  <div>
                    {selectedUnit.strength}/{selectedUnit.magic}
                  </div>
                </div>
                <div className="rounded-lg border border-border/50 p-1.5">
                  <div className="text-[9px] text-muted-foreground">Vit. Eff.</div>
                  <div>{getEffectiveSpeed(selectedUnit)}</div>
                </div>
                <div className="rounded-lg border border-border/50 p-1.5">
                  <div className="text-[9px] text-muted-foreground">Déf/Rés</div>
                  <div>
                    {selectedUnit.defense}/{selectedUnit.resistance}
                  </div>
                </div>
              </div>

              <div className="text-[11px] text-muted-foreground flex items-center justify-between pt-1">
                <span>
                  Arme : <strong className="text-foreground">{selectedUnit.weapon.name}</strong> (Portée{' '}
                  {selectedUnit.weapon.minRange}-{selectedUnit.weapon.maxRange})
                </span>
                {selectedUnit.team === 'player' && !selectedUnit.hasActed && (
                  <button
                    type="button"
                    onClick={handleWaitUnit}
                    className="rounded-lg border border-border px-2.5 py-1 text-[10px] font-semibold text-foreground hover:bg-muted cursor-pointer"
                  >
                    Attendre
                  </button>
                )}
              </div>
            </div>
          )
        )}

        {/* Fallen / Captured Destiny Tracker */}
        {battle.units.some((u) => u.hp <= 0) && (
          <div className="rounded-2xl border border-border/60 bg-card p-3.5 text-xs space-y-1.5">
            <div className="font-semibold flex items-center gap-1.5 text-foreground">
              <Skull className="size-3.5" />
              <span>Pertes & Captures Dynastiques</span>
            </div>
            {battle.units
              .filter((u) => u.hp <= 0)
              .map((u) => (
                <div
                  key={u.id}
                  className="flex items-center justify-between text-[11px] font-mono text-muted-foreground"
                >
                  <span>{u.name}</span>
                  <span className="text-foreground">
                    {u.defeatedFate === 'captured'
                      ? '⛓️ Capturé'
                      : u.defeatedFate === 'wounded'
                      ? '🩸 Blessé'
                      : '💀 Tué (Permadeath)'}
                  </span>
                </div>
              ))}
          </div>
        )}

        {/* Combat Log */}
        <div className="flex-1 rounded-2xl border border-border/60 bg-card p-4 flex flex-col min-h-[160px]">
          <div className="flex items-center gap-2 text-xs font-semibold border-b border-border/40 pb-2 mb-2">
            <Flag className="size-3.5 text-muted-foreground" />
            <span>Journal Tactique</span>
          </div>
          <div className="flex-1 overflow-y-auto space-y-1.5 font-mono text-[11px] text-muted-foreground">
            {battle.combatLog.map((entry, idx) => (
              <div key={idx} className="leading-snug">
                {entry}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
