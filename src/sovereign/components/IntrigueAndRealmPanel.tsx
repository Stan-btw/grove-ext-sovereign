import React, { useState } from 'react';
import { Castle, Coins, Crown, Eye, Hammer, ScrollText, Swords } from 'lucide-react';
import { BentoCard } from '@grove/ui';
import { getPlayerProvinces } from '../model/dynastyEngine';
import type { SchemeType, SovereignWorldState } from '../model/types';
import { RANK_LABELS } from '../model/weaponsAndTraits';

interface IntrigueAndRealmPanelProps {
  world: SovereignWorldState;
  onExecuteContract: (contractId: string) => void;
  onStartScheme: (
    type: SchemeType,
    targetCharacterId: string,
    targetProvinceId?: string
  ) => void;
  onUpgradeBuilding: (
    provinceId: string,
    buildingId: 'market' | 'barracks' | 'walls' | 'academy' | 'spy_guild'
  ) => void;
  onElevateRank: () => void;
}

export function IntrigueAndRealmPanel({
  world,
  onExecuteContract,
  onStartScheme,
  onUpgradeBuilding,
  onElevateRank,
}: IntrigueAndRealmPanelProps) {
  const player = world.characters[world.playerCharacterId];
  const ownedProvinces = getPlayerProvinces(world);
  const rivals = Object.values(world.characters).filter(
    (c) => c.alive && c.id !== player.id
  );
  const [selectedTargetId, setSelectedTargetId] = useState<string>(
    rivals[0]?.id ?? 'npc_duke_malakor'
  );

  const selectedTarget = world.characters[selectedTargetId] ?? rivals[0];
  const targetProvince = Object.values(world.provinces).find(
    (p) => p.holderId === selectedTarget?.id
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 h-full min-h-0 overflow-y-auto pr-1">
      {/* Contrats d'Aventurier / Mercenariat / Commerce / Ruines */}
      <BentoCard
        title="Contrats, Expéditions & Opportunités"
        subtitle="Gagnez de l’or, du prestige et vos premières revendications féodales"
        icon={ScrollText}
        className="lg:col-span-6"
      >
        <div className="space-y-2.5 text-xs">
          {world.contracts.length === 0 ? (
            <div className="rounded-xl border border-border/50 p-4 text-muted-foreground text-center">
              Tous les contrats régionaux ont été accomplis. Conquérez des provinces sur la carte !
            </div>
          ) : (
            world.contracts.map((c) => (
              <div
                key={c.id}
                className="rounded-xl border border-border/60 bg-background/60 p-3 space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="font-semibold text-foreground block">{c.title}</span>
                    <span className="text-[10px] font-mono text-muted-foreground">
                      Province : {world.provinces[c.provinceId]?.name} · Difficulté {'★'.repeat(c.difficulty)}
                    </span>
                  </div>
                  <span className="font-mono text-[11px] rounded-md border border-border px-2 py-0.5 shrink-0">
                    +{c.rewardGold} Or · +{c.rewardPrestige} Prest.
                  </span>
                </div>
                <p className="text-[11px] text-muted-foreground leading-relaxed">
                  {c.description}
                </p>
                <button
                  type="button"
                  onClick={() => onExecuteContract(c.id)}
                  className="w-full rounded-lg bg-primary py-2 text-xs font-semibold text-primary-foreground hover:opacity-90 transition-opacity cursor-pointer flex items-center justify-center gap-1.5"
                >
                  {c.kind === 'mercenary_battle' || c.kind === 'ruin_expedition' ? (
                    <>
                      <Swords className="size-3.5" />
                      <span>Mener l’Expédition Tactique (Grille Fire Emblem)</span>
                    </>
                  ) : (
                    <>
                      <Coins className="size-3.5" />
                      <span>Exécuter l’Opération Immédiatement</span>
                    </>
                  )}
                </button>
              </div>
            ))
          )}
        </div>
      </BentoCard>

      {/* L'Ombre : Complots, Assassinats & Hameçons (Hooks) */}
      <BentoCard
        title="Chambre des Ombres & Complots (Style CK3)"
        subtitle="Assassinez des rivaux, fabriquez des titres ou découvrez des secrets"
        icon={Eye}
        className="lg:col-span-6"
      >
        <div className="space-y-3.5 text-xs">
          <div>
            <label className="block text-[10px] font-mono uppercase text-muted-foreground mb-1">
              Cible du Complot
            </label>
            <select
              value={selectedTarget?.id ?? ''}
              onChange={(e) => setSelectedTargetId(e.target.value)}
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground"
            >
              {rivals.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name} ({RANK_LABELS[r.rank]} — Intrigue {r.stats.intrigue})
                </option>
              ))}
            </select>
          </div>

          {selectedTarget && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => onStartScheme('assassinate', selectedTarget.id)}
                className="rounded-xl border border-border bg-background p-2.5 text-left hover:bg-muted/50 cursor-pointer"
              >
                <div className="font-semibold text-foreground">🗡️ Assassiner</div>
                <div className="text-[10px] text-muted-foreground mt-0.5">
                  Élimine {selectedTarget.name} dans l’ombre.
                </div>
              </button>

              <button
                type="button"
                onClick={() =>
                  onStartScheme(
                    'fabricate_claim',
                    selectedTarget.id,
                    targetProvince?.id ?? world.selectedProvinceId
                  )
                }
                className="rounded-xl border border-border bg-background p-2.5 text-left hover:bg-muted/50 cursor-pointer"
              >
                <div className="font-semibold text-foreground">📜 Falsifier un Titre</div>
                <div className="text-[10px] text-muted-foreground mt-0.5">
                  Crée une revendication sur {targetProvince?.name ?? 'sa province'}.
                </div>
              </button>

              <button
                type="button"
                onClick={() => onStartScheme('discover_secret', selectedTarget.id)}
                className="rounded-xl border border-border bg-background p-2.5 text-left hover:bg-muted/50 cursor-pointer"
              >
                <div className="font-semibold text-foreground">👁️ Espionner (Hook)</div>
                <div className="text-[10px] text-muted-foreground mt-0.5">
                  Trouve un secret pour le faire chanter.
                </div>
              </button>
            </div>
          )}

          {/* Complots en cours */}
          <div className="space-y-2 pt-1">
            <div className="text-[10px] font-mono uppercase text-muted-foreground">
              Complots Actifs (Progression Mensuelle via l’Horloge)
            </div>
            {world.activeSchemes.length === 0 ? (
              <div className="rounded-xl border border-border/50 bg-background/40 p-2.5 text-muted-foreground text-[11px]">
                Aucun complot en cours. Choisissez une cible ci-dessus.
              </div>
            ) : (
              world.activeSchemes.map((s) => {
                const t = world.characters[s.targetId];
                return (
                  <div
                    key={s.id}
                    className="rounded-xl border border-border bg-background/60 p-2.5 space-y-1.5"
                  >
                    <div className="flex items-center justify-between font-mono text-[11px]">
                      <span className="font-sans font-semibold text-foreground">
                        {s.type === 'assassinate'
                          ? '🗡️ Assassinat'
                          : s.type === 'fabricate_claim'
                          ? '📜 Falsification de Titre'
                          : '👁️ Recherche de Secret'}{' '}
                        → {t?.name}
                      </span>
                      <span>
                        {s.progress}% (Chance {s.successChance}%)
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                      <div
                        className="h-full bg-foreground transition-all"
                        style={{ width: `${Math.min(100, s.progress)}%` }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Hooks détenus */}
          {player.hooks.length > 0 && (
            <div className="space-y-1">
              <div className="text-[10px] font-mono uppercase text-muted-foreground">
                Secrets & Hameçons en votre Possession ({player.hooks.length})
              </div>
              {player.hooks.map((h) => (
                <div
                  key={h.id}
                  className="rounded-lg border border-border/60 bg-muted/20 px-2.5 py-1.5 font-mono text-[10px]"
                >
                  🔒 {h.secretDescription}
                </div>
              ))}
            </div>
          )}
        </div>
      </BentoCard>

      {/* Domaine Féodal, Bâtiments & Couronnement */}
      <BentoCard
        title="Gouvernance du Domaine & Élévation Royale"
        subtitle={`Rang Actuel : ${RANK_LABELS[player.rank]} · Provinces contrôlées : ${ownedProvinces.length}`}
        icon={Castle}
        action={
          <button
            type="button"
            onClick={onElevateRank}
            className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-[11px] font-semibold text-primary-foreground hover:opacity-90 cursor-pointer"
          >
            <Crown className="size-3.5" />
            Élever son Rang (Comte → Duc → Roi → Empereur)
          </button>
        }
        className="lg:col-span-12"
      >
        {ownedProvinces.length === 0 ? (
          <div className="rounded-xl border border-border/50 bg-background/40 p-4 text-xs text-muted-foreground">
            Vous êtes actuellement <strong>Sans-Terre</strong>. Accumulez de l’or via les contrats ou la guerre sur la Carte Politique pour conquérir ou acheter votre premier Comté !
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
            {ownedProvinces.map((prov) => (
              <div
                key={prov.id}
                className="rounded-xl border border-border/60 bg-background/60 p-3 space-y-2.5"
              >
                <div className="flex items-center justify-between border-b border-border/40 pb-2">
                  <div>
                    <div className="font-bold text-foreground">{prov.name}</div>
                    <div className="text-[10px] font-mono text-muted-foreground">
                      Développement {prov.development} · Impôt de base +{prov.taxIncome} Or
                    </div>
                  </div>
                </div>
                <div className="space-y-1.5">
                  {prov.buildings.map((b) => (
                    <div
                      key={b.id}
                      className="flex items-center justify-between rounded-lg border border-border/50 px-2.5 py-1.5"
                    >
                      <div>
                        <div className="font-medium text-foreground">
                          {b.name} (Niv. {b.level})
                        </div>
                        <div className="font-mono text-[10px] text-muted-foreground">
                          +{b.taxBonus * b.level} Or/mois · +{b.levyBonus * b.level} troupes
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={player.gold < b.cost}
                        onClick={() => onUpgradeBuilding(prov.id, b.id)}
                        className="inline-flex items-center gap-1 rounded-md border border-border bg-card px-2 py-1 font-mono text-[10px] hover:bg-muted disabled:opacity-40 cursor-pointer"
                      >
                        <Hammer className="size-3" />
                        {b.cost} Or
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </BentoCard>
    </div>
  );
}
