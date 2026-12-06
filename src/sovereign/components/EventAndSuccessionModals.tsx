import React from 'react';
import { Crown, Scroll, Sparkles, Swords } from 'lucide-react';
import type { SovereignWorldState } from '../model/types';
import { RANK_LABELS, TRAITS } from '../model/weaponsAndTraits';

interface EventAndSuccessionModalsProps {
  world: SovereignWorldState;
  onSelectEventChoice: (choiceId: string) => void;
  onSelectSuccessor: (heirId: string) => void;
}

export function EventAndSuccessionModals({
  world,
  onSelectEventChoice,
  onSelectSuccessor,
}: EventAndSuccessionModalsProps) {
  // 1. Succession Modal (Highest priority when the player character dies)
  if (world.pendingSuccession) {
    const deceased = world.characters[world.pendingSuccession.deceasedId];
    const primaryHeirId = world.pendingSuccession.primaryHeirId;
    const candidates = world.pendingSuccession.candidates
      .map((id) => world.characters[id])
      .filter(Boolean);
    const house = world.houses[world.playerHouseId];

    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
        <div className="w-full max-w-2xl rounded-2xl border border-border bg-card p-6 shadow-2xl space-y-5">
          <div className="border-b border-border pb-4">
            <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-widest text-muted-foreground">
              <Crown className="size-4" />
              <span>Succession Dynastique · {house.name}</span>
            </div>
            <h2 className="text-xl font-bold text-foreground mt-1">
              {deceased.name} {deceased.epithet ? `"${deceased.epithet}"` : ''} n’est plus
            </h2>
            <p className="text-xs text-muted-foreground mt-1">
              {deceased.deathReason} en l’an {world.year} à l’âge de {deceased.age} ans. Choisissez quel descendant incarner pour poursuivre votre Légende :
            </p>
          </div>

          <div className="space-y-3 max-h-[340px] overflow-y-auto">
            {candidates.map((cand) => {
              const isPrimary = cand.id === primaryHeirId;
              return (
                <div
                  key={cand.id}
                  className="rounded-xl border border-border bg-background/70 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-foreground">
                        {cand.name} ({cand.age} ans)
                      </span>
                      <span className="rounded-md border border-border px-2 py-0.5 font-mono text-[10px]">
                        {isPrimary
                          ? `👑 Héritier Principal (${RANK_LABELS[deceased.rank]})`
                          : '🗡️ Cadet Sans-Terre (Repartir à l’Aventure)'}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {isPrimary
                        ? 'Conserve tous les titres, les provinces conquises et le trésor royal de votre parent.'
                        : 'Laisse la couronne à votre aîné (géré par l’IA) et repart comme aventurier libre dans ce même monde !'}
                    </p>
                    <div className="font-mono text-[11px] text-muted-foreground pt-1">
                      Martial {cand.stats.martial} · Prouesse {cand.stats.prowess} · Intrigue{' '}
                      {cand.stats.intrigue} · Traits :{' '}
                      {cand.traits.map((t) => TRAITS[t]?.name).join(', ')}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onSelectSuccessor(cand.id)}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-xs font-bold text-primary-foreground hover:opacity-90 cursor-pointer shrink-0"
                  >
                    {isPrimary ? <Crown className="size-4" /> : <Swords className="size-4" />}
                    <span>Incarner {cand.name}</span>
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // 2. Emergent Narrative Event Modal (CK3 Style)
  if (world.activeEvent) {
    const evt = world.activeEvent;
    return (
      <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs">
        <div className="w-full max-w-lg rounded-2xl border border-border bg-card p-6 shadow-2xl space-y-4">
          <div className="border-b border-border/50 pb-3">
            <div className="flex items-center gap-2 text-[10px] font-mono uppercase tracking-widest text-muted-foreground">
              <Scroll className="size-3.5" />
              <span>Événement de Cour · An {world.year}</span>
            </div>
            <h3 className="text-lg font-bold text-foreground mt-1">{evt.title}</h3>
          </div>

          <p className="text-xs text-muted-foreground leading-relaxed">{evt.description}</p>

          <div className="space-y-2.5 pt-2">
            {evt.choices.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => onSelectEventChoice(c.id)}
                className="w-full text-left rounded-xl border border-border bg-background p-3 hover:border-foreground transition-colors cursor-pointer"
              >
                <div className="text-xs font-semibold text-foreground flex items-center justify-between">
                  <span>{c.label}</span>
                  <Sparkles className="size-3.5 text-muted-foreground" />
                </div>
                <div className="text-[11px] text-muted-foreground mt-1">{c.tooltip}</div>
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return null;
}
