import React from 'react';
import { Crown, HeartHandshake, Lock, Shield, Skull, Sparkles, UserCheck, Users } from 'lucide-react';
import { BentoCard } from '@grove/ui';
import type { Character, SovereignWorldState } from '../model/types';
import { RANK_LABELS, TRAITS, WEAPONS } from '../model/weaponsAndTraits';

interface CharacterAndDynastyPanelProps {
  world: SovereignWorldState;
  onProposeMarriage: (candidateId: string) => void;
  onPrisonerAction: (prisonerId: string, action: 'ransom' | 'execute') => void;
  onTriggerAbdicationOrDeath: () => void;
}

export function CharacterAndDynastyPanel({
  world,
  onProposeMarriage,
  onPrisonerAction,
  onTriggerAbdicationOrDeath,
}: CharacterAndDynastyPanelProps) {
  const player = world.characters[world.playerCharacterId];
  const house = world.houses[world.playerHouseId];
  const spouse = player.spouseId ? world.characters[player.spouseId] : undefined;
  const children = player.childrenIds
    .map((id) => world.characters[id])
    .filter((c): c is Character => Boolean(c));

  const marriageCandidates = Object.values(world.characters).filter(
    (c) =>
      c.alive &&
      c.id !== player.id &&
      !c.spouseId &&
      c.gender !== player.gender &&
      c.houseId !== player.houseId
  );

  const prisoners = player.prisonerIds
    .map((id) => world.characters[id])
    .filter((c): c is Character => Boolean(c && c.alive));

  const weapon = WEAPONS[player.weaponId] ?? WEAPONS.iron_sword;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 h-full min-h-0 overflow-y-auto pr-1">
      {/* Fiche du Souverain / Aventurier */}
      <BentoCard
        title={`${player.name} ${player.epithet ? `"${player.epithet}"` : ''}`}
        subtitle={`${RANK_LABELS[player.rank]} · ${house.name} ("${house.motto}")`}
        icon={Crown}
        badge={
          <span className="rounded-lg border border-border px-2.5 py-1 font-mono text-[10px]">
            {player.age} ans · Stress {player.stress}/100
          </span>
        }
        className="lg:col-span-6"
      >
        <div className="space-y-4 text-xs">
          {/* 5 Caractéristiques CK3 */}
          <div>
            <div className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground mb-1.5">
              Caractéristiques de Gouvernance & d’Intrigue (CK3)
            </div>
            <div className="grid grid-cols-5 gap-2 text-center font-mono">
              <div className="rounded-xl border border-border/60 bg-background/60 p-2">
                <div className="text-[9px] text-muted-foreground">Martial</div>
                <div className="text-sm font-bold text-foreground">{player.stats.martial}</div>
              </div>
              <div className="rounded-xl border border-border/60 bg-background/60 p-2">
                <div className="text-[9px] text-muted-foreground">Prouesse</div>
                <div className="text-sm font-bold text-foreground">{player.stats.prowess}</div>
              </div>
              <div className="rounded-xl border border-border/60 bg-background/60 p-2">
                <div className="text-[9px] text-muted-foreground">Intend.</div>
                <div className="text-sm font-bold text-foreground">{player.stats.stewardship}</div>
              </div>
              <div className="rounded-xl border border-border/60 bg-background/60 p-2">
                <div className="text-[9px] text-muted-foreground">Intrigue</div>
                <div className="text-sm font-bold text-foreground">{player.stats.intrigue}</div>
              </div>
              <div className="rounded-xl border border-border/60 bg-background/60 p-2">
                <div className="text-[9px] text-muted-foreground">Érudition</div>
                <div className="text-sm font-bold text-foreground">{player.stats.learning}</div>
              </div>
            </div>
          </div>

          {/* Stats de Bataille Fire Emblem */}
          <div>
            <div className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground mb-1.5">
              Profil Tactique Fire Emblem · Arme : {weapon.name}
            </div>
            <div className="grid grid-cols-4 gap-2 text-center font-mono text-[11px]">
              <div className="rounded-lg border border-border/50 p-2">
                <span className="text-muted-foreground block text-[9px]">PV Max</span>
                <strong>{player.combat.maxHp}</strong>
              </div>
              <div className="rounded-lg border border-border/50 p-2">
                <span className="text-muted-foreground block text-[9px]">For / Mag</span>
                <strong>
                  {player.combat.strength} / {player.combat.magic}
                </strong>
              </div>
              <div className="rounded-lg border border-border/50 p-2">
                <span className="text-muted-foreground block text-[9px]">Vit / Hab</span>
                <strong>
                  {player.combat.speed} / {player.combat.skill}
                </strong>
              </div>
              <div className="rounded-lg border border-border/50 p-2">
                <span className="text-muted-foreground block text-[9px]">Déf / Rés</span>
                <strong>
                  {player.combat.defense} / {player.combat.resistance}
                </strong>
              </div>
            </div>
          </div>

          {/* Traits */}
          <div>
            <div className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground mb-1.5">
              Traits de Personnalité & Sang
            </div>
            <div className="flex flex-wrap gap-2">
              {player.traits.map((tid) => {
                const t = TRAITS[tid];
                if (!t) return null;
                return (
                  <span
                    key={tid}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-muted/30 px-2.5 py-1 text-xs font-medium"
                    title={t.description}
                  >
                    <Sparkles className="size-3 text-muted-foreground" />
                    <span>{t.name}</span>
                  </span>
                );
              })}
            </div>
          </div>

          {/* Abdication / Succession Trigger */}
          <div className="pt-2 border-t border-border/40 flex items-center justify-between gap-3">
            <span className="text-[11px] text-muted-foreground">
              Prêt à transmettre le flambeau à la génération suivante ?
            </span>
            <button
              type="button"
              onClick={onTriggerAbdicationOrDeath}
              className="rounded-xl border border-border bg-background px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-muted transition-colors cursor-pointer"
            >
              Abdiquer & Choisir son Descendant
            </button>
          </div>
        </div>
      </BentoCard>

      {/* Arbre Familial, Mariage & Descendance */}
      <BentoCard
        title="Lignée, Alliances Matrimoniales & Descendance"
        subtitle={`Renommée de la ${house.name} : ${house.renown} pts`}
        icon={Users}
        className="lg:col-span-6"
      >
        <div className="space-y-4 text-xs">
          {/* Époux / Épouse ou Propositions de Mariage */}
          {spouse ? (
            <div className="rounded-xl border border-border bg-muted/20 p-3 flex items-center justify-between">
              <div>
                <div className="text-[10px] font-mono uppercase text-muted-foreground">
                  Conjoint(e) Royal(e) / Noble
                </div>
                <div className="font-bold text-foreground text-sm">
                  {spouse.name} ({spouse.age} ans)
                </div>
                <div className="text-[11px] text-muted-foreground font-mono">
                  Traits : {spouse.traits.map((t) => TRAITS[t]?.name).join(', ')}
                </div>
              </div>
              <HeartHandshake className="size-5 text-muted-foreground" />
            </div>
          ) : (
            <div className="space-y-2">
              <div className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
                Partis Nobles Disponibles pour un Mariage Stratégique
              </div>
              {marriageCandidates.map((cand) => (
                <div
                  key={cand.id}
                  className="rounded-xl border border-border/60 bg-background/60 p-2.5 flex items-center justify-between gap-2"
                >
                  <div>
                    <div className="font-semibold text-foreground">
                      {cand.name} {cand.epithet ? `"${cand.epithet}"` : ''} ({cand.age} ans)
                    </div>
                    <div className="text-[10px] text-muted-foreground font-mono">
                      {world.houses[cand.houseId]?.name} · Traits :{' '}
                      {cand.traits.map((t) => TRAITS[t]?.name).join(', ')}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onProposeMarriage(cand.id)}
                    className="rounded-lg bg-primary px-3 py-1.5 text-[11px] font-semibold text-primary-foreground hover:opacity-90 cursor-pointer shrink-0"
                  >
                    💍 Épouser
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Enfants & Héritiers */}
          <div>
            <div className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground mb-1.5">
              Enfants & Héritiers de la Dynastie ({children.length})
            </div>
            {children.length === 0 ? (
              <div className="rounded-xl border border-border/50 bg-background/40 p-3 text-muted-foreground text-[11px]">
                Aucun enfant né pour l’instant. Épousez un(e) noble et laissez défiler les années avec l’horloge temps réel pour voir naître vos héritiers !
              </div>
            ) : (
              <div className="space-y-2">
                {children.map((child, idx) => (
                  <div
                    key={child.id}
                    className="rounded-xl border border-border/60 bg-background/60 p-2.5 flex items-center justify-between"
                  >
                    <div>
                      <div className="font-semibold text-foreground flex items-center gap-2">
                        <span>{child.name}</span>
                        <span className="font-mono text-[10px] rounded-sm border border-border px-1.5 py-0.5">
                          {idx === 0 ? '★ Héritier Principal' : 'Cadet Aventureux'}
                        </span>
                      </div>
                      <div className="font-mono text-[10px] text-muted-foreground mt-0.5">
                        Martial {child.stats.martial} · Intrigue {child.stats.intrigue} · Traits :{' '}
                        {child.traits.map((t) => TRAITS[t]?.name).join(', ')}
                      </div>
                    </div>
                    <UserCheck className="size-4 text-muted-foreground" />
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Cachots & Prisonniers */}
          <div>
            <div className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground mb-1.5">
              Cachots & Prisonniers Capturés en Bataille ({prisoners.length})
            </div>
            {prisoners.length === 0 ? (
              <div className="rounded-xl border border-border/50 bg-background/40 p-2.5 text-muted-foreground text-[11px]">
                Vos cachots sont vides. Capturez des seigneurs ennemis sur la grille tactique Fire Emblem.
              </div>
            ) : (
              <div className="space-y-2">
                {prisoners.map((pris) => (
                  <div
                    key={pris.id}
                    className="rounded-xl border border-border bg-background/60 p-2.5 flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2">
                      <Lock className="size-3.5 text-muted-foreground" />
                      <div>
                        <div className="font-semibold text-foreground">{pris.name}</div>
                        <div className="text-[10px] font-mono text-muted-foreground">
                          {RANK_LABELS[pris.rank]}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onPrisonerAction(pris.id, 'ransom')}
                        className="rounded-lg border border-border px-2.5 py-1 text-[10px] font-mono hover:bg-muted cursor-pointer"
                      >
                        💰 Rançonner
                      </button>
                      <button
                        type="button"
                        onClick={() => onPrisonerAction(pris.id, 'execute')}
                        className="rounded-lg border border-border px-2.5 py-1 text-[10px] font-mono text-destructive hover:bg-destructive/10 cursor-pointer"
                      >
                        <Skull className="size-3 inline mr-1" />
                        Exécuter
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </BentoCard>
    </div>
  );
}
