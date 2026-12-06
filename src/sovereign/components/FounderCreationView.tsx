import React, { useState } from 'react';
import { Compass, Crown, Dices, Shield, Sparkles, Swords, User } from 'lucide-react';
import { BentoCard } from '@grove/ui';
import { MAP_PRESET_LABELS } from '../model/dioramaMapGen';
import type { DynastyHouse, MapPreset, OriginPath, TraitId } from '../model/types';
import { ORIGIN_PATHS, TRAITS, WEAPONS } from '../model/weaponsAndTraits';
import type { FounderConfig } from '../model/worldSeed';

interface FounderCreationViewProps {
  onStartGame: (config: FounderConfig) => void;
}

const CREST_OPTIONS: Array<{ id: DynastyHouse['crestIcon']; label: string }> = [
  { id: 'crown', label: 'Couronne' },
  { id: 'wolf', label: 'Loup' },
  { id: 'dragon', label: 'Dragon' },
  { id: 'stag', label: 'Cerf' },
  { id: 'raven', label: 'Corbeau' },
  { id: 'sun', label: 'Soleil' },
];

export function FounderCreationView({ onStartGame }: FounderCreationViewProps) {
  const [name, setName] = useState('Aedan');
  const [gender, setGender] = useState<'M' | 'F'>('M');
  const [houseName, setHouseName] = useState('Maison Vaelor');
  const [motto, setMotto] = useState('Par le Sang, l’Acier et la Couronne');
  const [crestIcon, setCrestIcon] = useState<DynastyHouse['crestIcon']>('wolf');
  const [originPath, setOriginPath] = useState<OriginPath>('sword_mercenary');
  const [weaponId, setWeaponId] = useState<string>('iron_sword');
  const [selectedTraits, setSelectedTraits] = useState<TraitId[]>(['ambitious', 'brave']);
  const [mapPreset, setMapPreset] = useState<MapPreset>('continent');
  const [mapSeed, setMapSeed] = useState<number>(() => Math.floor(1000 + Math.random() * 89999));

  const handleOriginChange = (path: OriginPath) => {
    setOriginPath(path);
    const def = ORIGIN_PATHS[path];
    setWeaponId(def.startingWeaponId);
    setSelectedTraits(def.defaultTraits);
  };

  const toggleTrait = (tid: TraitId) => {
    if (selectedTraits.includes(tid)) {
      if (selectedTraits.length > 1) {
        setSelectedTraits(selectedTraits.filter((t) => t !== tid));
      }
      return;
    }
    if (selectedTraits.length >= 3) {
      setSelectedTraits([...selectedTraits.slice(1), tid]);
    } else {
      setSelectedTraits([...selectedTraits, tid]);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onStartGame({
      name,
      gender,
      houseName,
      motto,
      crestIcon,
      originPath,
      weaponId,
      traits: selectedTraits,
      mapSeed,
      mapPreset,
    });
  };

  return (
    <div className="h-full w-full overflow-y-auto bg-background text-foreground p-6">
      <form onSubmit={handleSubmit} className="max-w-5xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border pb-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-widest text-muted-foreground">
              <Crown className="size-3.5" />
              <span>Sovereign · Chroniques Dynastiques & Batailles Tactiques</span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight mt-1">
              Forger votre Fondateur & votre Maison
            </h1>
            <p className="text-xs text-muted-foreground mt-1">
              Commencez au bas de l’échelle comme aventurier sans terre ou comme petit comte, bâtissez votre empire et transmettez votre héritage à votre descendance.
            </p>
          </div>
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-xs font-semibold text-primary-foreground shadow-xs hover:opacity-90 transition-opacity cursor-pointer"
          >
            <Swords className="size-4" />
            Entrer dans le Monde (An 1066)
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Identité & Dynastie */}
          <BentoCard
            title="Identité & Blason Dynastique"
            subtitle="Votre nom et votre devise traverseront les générations"
            icon={User}
            className="lg:col-span-5"
          >
            <div className="space-y-3.5 text-xs">
              <div>
                <label className="block font-medium text-muted-foreground mb-1">
                  Nom du Fondateur
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="flex-1 rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground focus:outline-hidden"
                    placeholder="Ex: Aedan"
                  />
                  <button
                    type="button"
                    onClick={() => setGender(gender === 'M' ? 'F' : 'M')}
                    className="rounded-lg border border-border bg-muted/40 px-3 py-2 font-mono text-xs hover:bg-muted cursor-pointer"
                  >
                    {gender === 'M' ? '♂ Homme' : '♀ Femme'}
                  </button>
                </div>
              </div>

              <div>
                <label className="block font-medium text-muted-foreground mb-1">
                  Nom de la Maison Noble / Lignage
                </label>
                <input
                  type="text"
                  value={houseName}
                  onChange={(e) => setHouseName(e.target.value)}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block font-medium text-muted-foreground mb-1">
                  Devise Héraldique
                </label>
                <input
                  type="text"
                  value={motto}
                  onChange={(e) => setMotto(e.target.value)}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block font-medium text-muted-foreground mb-1.5">
                  Symbole de la Maison
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {CREST_OPTIONS.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setCrestIcon(c.id)}
                      className={`rounded-lg border px-2.5 py-2 text-center font-medium transition-colors cursor-pointer ${
                        crestIcon === c.id
                          ? 'border-foreground bg-primary text-primary-foreground'
                          : 'border-border bg-background text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      {c.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </BentoCard>

          {/* Voie de Départ */}
          <BentoCard
            title="Origine & Voie d'Ascension"
            subtitle="Partir de zéro (Sans-Terre) ou commencer avec un premier Comté"
            icon={Crown}
            className="lg:col-span-7"
          >
            <div className="space-y-2.5">
              {(Object.keys(ORIGIN_PATHS) as OriginPath[]).map((pathKey) => {
                const pathDef = ORIGIN_PATHS[pathKey];
                const active = originPath === pathKey;
                return (
                  <button
                    key={pathKey}
                    type="button"
                    onClick={() => handleOriginChange(pathKey)}
                    className={`w-full text-left rounded-xl border p-3 transition-colors cursor-pointer ${
                      active
                        ? 'border-foreground bg-muted/60 text-foreground'
                        : 'border-border/60 bg-background text-muted-foreground hover:border-border hover:text-foreground'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-foreground">
                        {pathDef.label}
                      </span>
                      <span className="font-mono text-[10px] rounded-md border border-border px-2 py-0.5">
                        {pathDef.startingGold} Or initial
                      </span>
                    </div>
                    <p className="text-[11px] text-muted-foreground mt-1">
                      {pathDef.subtitle}
                    </p>
                  </button>
                );
              })}
            </div>
          </BentoCard>

          {/* Arme Tactique Fire Emblem */}
          <BentoCard
            title="Arme Personnelle (Triangle Tactique Fire Emblem)"
            subtitle="Épée > Hache > Lance > Épée · Arc (2 cases) · Grimoire (cible la Résistance)"
            icon={Shield}
            className="lg:col-span-6"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {Object.values(WEAPONS).map((w) => {
                const active = weaponId === w.id;
                return (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => setWeaponId(w.id)}
                    className={`text-left rounded-xl border p-2.5 transition-colors cursor-pointer ${
                      active
                        ? 'border-foreground bg-muted/60 text-foreground'
                        : 'border-border/60 bg-background text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs font-semibold text-foreground">
                      <span>{w.name}</span>
                      <span className="font-mono text-[10px] uppercase text-muted-foreground">
                        {w.type}
                      </span>
                    </div>
                    <div className="font-mono text-[10px] text-muted-foreground mt-1">
                      Puissance {w.might} · Préc. {w.hit}% · Crit {w.crit}% · Portée {w.minRange}-{w.maxRange}
                    </div>
                  </button>
                );
              })}
            </div>
          </BentoCard>

          {/* Traits de Personnalité & Génétiques */}
          <BentoCard
            title="Traits de Personnalité & Génétiques (Max 3)"
            subtitle="Certains traits (Génie, Force Herculéenne, Sang d’Argent) se transmettent à vos enfants"
            icon={Sparkles}
            className="lg:col-span-6"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {Object.values(TRAITS).map((t) => {
                const active = selectedTraits.includes(t.id);
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => toggleTrait(t.id)}
                    className={`text-left rounded-xl border p-2.5 transition-colors cursor-pointer ${
                      active
                        ? 'border-foreground bg-muted/60 text-foreground'
                        : 'border-border/60 bg-background text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs font-semibold text-foreground">
                      <span>{t.name}</span>
                      {t.hereditary && (
                        <span className="font-mono text-[9px] rounded-sm border border-border px-1.5 py-0.5">
                          Héréditaire
                        </span>
                      )}
                    </div>
                    <p className="text-[10px] text-muted-foreground mt-1 line-clamp-2">
                      {t.description}
                    </p>
                  </button>
                );
              })}
            </div>
          </BentoCard>
          {/* Génération Procédurale du Diorama */}
          <BentoCard
            title="Monde & Génération Procédurale (Diorama Isométrique)"
            subtitle="Chaque graine génère un relief, des côtes, des fleuves et des frontières uniques"
            icon={Compass}
            className="lg:col-span-12"
          >
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end text-xs">
              <div className="md:col-span-8 grid grid-cols-1 sm:grid-cols-3 gap-2">
                {(Object.keys(MAP_PRESET_LABELS) as MapPreset[]).map((presetKey) => {
                  const active = mapPreset === presetKey;
                  const info = MAP_PRESET_LABELS[presetKey];
                  return (
                    <button
                      key={presetKey}
                      type="button"
                      onClick={() => setMapPreset(presetKey)}
                      className={`text-left rounded-xl border p-2.5 transition-colors cursor-pointer ${
                        active
                          ? 'border-foreground bg-muted/60 text-foreground'
                          : 'border-border/60 bg-background text-muted-foreground hover:border-border hover:text-foreground'
                      }`}
                    >
                      <div className="font-semibold text-foreground">{info.label}</div>
                      <p className="text-[10px] text-muted-foreground mt-0.5 line-clamp-2">
                        {info.description}
                      </p>
                    </button>
                  );
                })}
              </div>
              <div className="md:col-span-4 space-y-1">
                <label className="block font-medium text-muted-foreground">
                  Graine de génération (Seed)
                </label>
                <div className="flex gap-2">
                  <input
                    type="number"
                    value={mapSeed}
                    onChange={(e) => setMapSeed(Math.max(1, Number(e.target.value) || 1066))}
                    className="flex-1 rounded-lg border border-border bg-background px-3 py-2 font-mono text-xs text-foreground focus:outline-hidden"
                  />
                  <button
                    type="button"
                    onClick={() => setMapSeed(Math.floor(1000 + Math.random() * 89999))}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-muted/40 px-3 py-2 text-xs font-medium text-foreground hover:bg-muted cursor-pointer"
                    title="Tirer une graine aléatoire"
                  >
                    <Dices className="size-3.5" />
                    <span>Aléatoire</span>
                  </button>
                </div>
              </div>
            </div>
          </BentoCard>
        </div>
      </form>
    </div>
  );
}
