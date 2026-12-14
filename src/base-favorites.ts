import type { CardMechanic } from './types'

interface LegendBaseFavorites {
  popularHidden: readonly string[]
  popularReactions: readonly string[]
}

// Use the legend IDs from the card API. Actions and Reactions both belong in popularReactions.
export const BASE_FAVORITES_BY_LEGEND: Readonly<Record<string, LegendBaseFavorites>> = {
  ahri: {
    popularHidden: ['	Wages of Pain'],
    popularReactions: ['Discipline', 'Stupefy', 'Defy','Smoke Screen','	Eclipse',	'Wages of Pain','Not So Fast','Hush', 'Decree of Insight','Decree of Focus'],
  },
  akali: {
    popularHidden: ['Back Off'],
    popularReactions: ['Defy', 'Discipline', 'Vilemaw', 'Not So Fast', 'Back Off', 'Decree of Focus', 'Hush', 'Thermo Beam'],
  },
  ambessa: {
    popularHidden: [],
    popularReactions: ['Punch First', 'Sacrifice', 'Deathgrip', 'Grim Resolve', 'Call to Glory', 'Salvage'],
  },
  annie: {
    popularHidden: [],
    popularReactions: ['Gust', 'Star-Crossed', 'An Offer You Can\'t Refuse', 'Lunar Boon', 'Thermo Beam'],
  },
  azir: {
    popularHidden: ['Hidden Blade', 'Back Off', 'Guards!'],
    popularReactions: ['Defy', 'Discipline', 'Battle Preparations', 'Deathgrip', 'Hidden Blade', 'Back Off', 'Decree of Focus', 'Hush', 'Salvage'],
  },
  darius: {
    popularHidden: ['Facebreaker', 'Hidden Blade'],
    popularReactions: ['Cleave', 'Blood Money', 'Facebreaker', 'Hidden Blade', 'Salvage', 'Rally the Troops'],
  },
  diana: {
    popularHidden: ['Switcheroo'],
    popularReactions: ['Gust', 'Stupefy', 'Star-Crossed', 'Retreat', 'An Offer You Can\'t Refuse', 'Hard Bargain', 'Switcheroo', 'Moonfall', 'Bellows Breath', 'Decree of Insight', 'Abandon'],
  },
  draven: {
    popularHidden: ['Switcheroo', 'Edge of Night'],
    popularReactions: ['Switcheroo', 'Gust', 'Star-Crossed', 'Abandon', 'An Offer You Can\'t Refuse', 'Rebuke', 'Siren\'s Song', 'Brawl', 'Existential Dread'],
  },
  ekko: {
    popularHidden: ['Temporal Breach'],
    popularReactions: ['Cleave', 'Stupefy', 'Bellows Breath', 'Decree of Insight'],
  },
  evelynn: {
    popularHidden: ['Edge of Night', 'Switcheroo'],
    popularReactions: ['Punch First', 'Switcheroo', 'Star-Crossed', 'Gust', 'An Offer You Can\'t Refuse', 'Hard Bargain', 'Abandon', 'Rebuke'],
  },
  ezreal: {
    popularHidden: ['Temporal Breach', 'Bedeviling Stranger', 'Wages of Pain'],
    popularReactions: ['Bellows Breath', 'Stupefy', 'Star-Crossed', 'Gust', 'An Offer You Can\'t Refuse', 'Abandon', 'Eclipse', 'Frigid Touch', 'Hard Bargain', 'Wages of Pain'],
  },
  fiora: {
    popularHidden: ['Disciple of Shen'],
    popularReactions: ['Punch First', 'Flurry of Blades', 'Riposte', 'Sacrifice'],
  },
  garen: {
    popularHidden: ['Facebreaker'],
    popularReactions: ['Challenge', 'Confront', 'Facebreaker', 'Flurry of Blades', 'Punch First', 'Repulse', 'Retreat', 'Sacrifice', 'Tactical Retreat', 'Unyielding Spirit'],
  },
  irelia: {
    popularHidden: ['Edge of Night', 'Tideturner'],
    popularReactions: ['Defy', 'Discipline', 'Battle Preparations', 'Star-Crossed', 'Gust', 'Find Your Center', 'Hunker Down', 'Abandon', 'Decree of Focus', 'Defiant Dance', 'En Garde', 'Hush', 'Not So Fast'],
  },
  ivern: {
    popularHidden: ['Back Off', 'Emperor\'s Divide', 'Hidden Blade', 'Kennen, Keeper of Balance'],
    popularReactions: ['Back Off', 'Decree of Focus', 'Defy', 'Discipline', 'Emperor\'s Divide', 'Friendship', 'Hidden Blade', 'Ki Burst', 'Life from Stone', 'Not So Fast', 'Salvage', 'Vilemaw'],
  },
  'jarvan-iv': {
    popularHidden: ['Hidden Blade', 'Kennen, Keeper of Balance'],
    popularReactions: ['Call to Glory', 'Hidden Blade', 'Punch First', 'Salvage', 'Unyielding Spirit'],
  },
  jax: {
    popularHidden: [],
    popularReactions: ['Counter Strike', 'Defy', 'Discipline', 'Punch First', 'Thwonk!', 'Wind Wall'],
  },
  jayce: {
    popularHidden: ['Temporal Breach'],
    popularReactions: ['Bellows Breath', 'Clairvoyance', 'Disposal Order', 'Flurry of Blades', 'Repulse'],
  },
  jhin: {
    popularHidden: ['Consult the Past', 'Temporal Breach'],
    popularReactions: ['Bellows Breath', 'Consult the Past', 'Decree of Insight', 'Decree of Rage', 'Scorched Earth', 'Stupefy', 'Thermo Beam'],
  },
  jinx: {
    popularHidden: [],
    popularReactions: ['Against the Odds', 'Gust', 'Hard Bargain', 'Star-Crossed'],
  },
  'k-sante': {
    popularHidden: [],
    popularReactions: ['Defy', 'Discipline', 'Disposal Order', 'Find Your Center', 'Flurry of Blades', 'Hush', 'Not So Fast', 'Ntofo Strikes', 'Punch First', 'Unyielding Spirit', 'Vilemaw', 'Wind Wall'],
  },
  'kai-sa': {
    popularHidden: ['Temporal Breach'],
    popularReactions: ['Stupefy', 'Bellows Breath', 'Decree of Insight', 'Hextech Ray', 'Lost to the Sands', 'Sky Splitter', 'Smoke Screen'],
  },
  kennen: {
    popularHidden: ['Switcheroo', 'Edge of Night', 'Bedeviling Stranger'],
    popularReactions: ['Gust', 'Star-Crossed', 'Switcheroo', 'Abandon', 'An Offer You Can\'t Refuse', 'Rebuke'],
  },
  'kha-zix': {
    popularHidden: ['Switcheroo'],
    popularReactions: ['Punch First', 'Star-Crossed', 'Switcheroo', 'Gust', 'An Offer You Can\'t Refuse', 'Hard Bargain', 'Unyielding Spirit'],
  },
  leblanc: {
    popularHidden: ['Facebreaker', 'Hidden Blade'],
    popularReactions: ['Bellows Breath', 'Facebreaker', 'Hidden Blade', 'Sacrifice', 'Salvage'],
  },
  'lee-sin': {
    popularHidden: [],
    popularReactions: ['Defy', 'Discipline', 'En Garde', 'Find Your Center', 'Hush', 'Not So Fast', 'Punch First', 'Thwonk!', 'Vilemaw'],
  },
  leona: {
    popularHidden: ['Back Off', 'Emperor\'s Divide', 'Kennen, Keeper of Balance'],
    popularReactions: ['Back Off', 'Call to Glory', 'Decree of Focus', 'Defy', 'Discipline', 'Emperor\'s Divide', 'En Garde', 'Hush', 'Not So Fast', 'Salvage', 'Zenith Blade'],
  },
  lillia: {
    popularHidden: ['Back Off', 'Consult the Past', 'Smoke and Mirrors'],
    popularReactions: ['Defy', 'Discipline', 'Stupefy', 'Battle Preparations', 'Abandon', 'Back Off', 'Consult the Past', 'Decree of Focus', 'Decree of Insight', 'Hunker Down', 'Life from Stone', 'Lilting Lullaby', 'Not So Fast', 'Smoke and Mirrors'],
  },
  lucian: {
    popularHidden: [],
    popularReactions: ['Punch First', 'Relentless Pursuit'],
  },
  lux: {
    popularHidden: ['Wages of Pain'],
    popularReactions: ['Bellows Breath', 'Stupefy', 'Wages of Pain'],
  },
  'master-yi': {
    popularHidden: ['Back Off', 'Emperor\'s Divide'],
    popularReactions: ['Defy', 'Discipline', 'Punch First', 'Abandon', 'Alpha Strike', 'Back Off', 'Decree of Focus', 'Emperor\'s Divide', 'En Garde', 'Grim Resolve', 'Hush', 'Ki Burst', 'Not So Fast', 'Repulse', 'Unyielding Spirit'],
  },
  mel: {
    popularHidden: ['Switcheroo', 'Temporal Breach', 'Tideturner'],
    popularReactions: ['Star-Crossed', 'Gust', 'Stupefy', 'Bellows Breath', 'Switcheroo', 'Abandon', 'An Offer You Can\'t Refuse', 'Decree of Insight', 'Flash', 'Rebuttal', 'Shock Blast'],
  },
  'miss-fortune': {
    popularHidden: [],
    popularReactions: ['An Offer You Can\'t Refuse', 'Bullet Time', 'Lunar Boon', 'Punch First', 'Vilemaw'],
  },
  mordekaiser: {
    popularHidden: ['Hidden Blade'],
    popularReactions: ['Cleave', 'Deathgrip', 'Hidden Blade', 'Imperial Decree', 'Sacrifice', 'Salvage'],
  },
  nasus: {
    popularHidden: ['Temporal Breach', 'Back Off', 'Wages of Pain'],
    popularReactions: ['Defy', 'Bellows Breath', 'Find Your Center', 'Discipline', 'Stupefy', 'Back Off', 'Decree of Focus', 'Decree of Insight', 'Life from Stone', 'Retreat', 'Wages of Pain'],
  },
  orianna: {
    popularHidden: ['Temporal Breach'],
    popularReactions: ['Defy', 'Discipline', 'Bellows Breath', 'Decree of Insight', 'Hush', 'Not So Fast', 'Retreat', 'Stupefy'],
  },
  ornn: {
    popularHidden: [],
    popularReactions: ['Defy', 'Bellows Breath', 'Decree of Focus', 'Decree of Insight', 'Hush'],
  },
  poppy: {
    popularHidden: [],
    popularReactions: ['Confront', 'Disposal Order', 'Flurry of Blades', 'Sacrifice', 'Salvage'],
  },
  pyke: {
    popularHidden: ['Switcheroo', 'Bedeviling Stranger'],
    popularReactions: ['Star-Crossed', 'Gust', 'Switcheroo', 'An Offer You Can\'t Refuse', 'Decree of Rage', 'Morgana, Vindictive', 'Rebuke', 'Void Seeker'],
  },
  'rek-sai': {
    popularHidden: [],
    popularReactions: ['Decree of Rage', 'Imperial Decree', 'Inferna', 'Salvage', 'Vilemaw'],
  },
  'renata-glasc': {
    popularHidden: [],
    popularReactions: [],
  },
  renekton: {
    popularHidden: [],
    popularReactions: ['Morgana, Vindictive'],
  },
  rengar: {
    popularHidden: ['Elnuk Herd'],
    popularReactions: ['Punch First', 'Grim Apothecary', 'Inferna', 'Repulse', 'Thrill of the Hunt'],
  },
  riven: {
    popularHidden: ['Switcheroo', 'Edge of Night', 'Bedeviling Stranger', 'Tideturner'],
    popularReactions: ['Defy', 'Discipline', 'Switcheroo', 'Gust', 'Battle Preparations', 'Star-Crossed', 'Abandon', 'An Offer You Can\'t Refuse', 'Decree of Focus', 'Hush', 'Not So Fast', 'Rebuke'],
  },
  rumble: {
    popularHidden: ['Consult the Past'],
    popularReactions: ['Cleave', 'Consult the Past', 'Retreat', 'Stupefy'],
  },
  seraphine: {
    popularHidden: ['Hidden Blade'],
    popularReactions: ['Bellows Breath', 'Stupefy', 'For Demacia!', 'Hidden Blade', 'High Note', 'Imperial Decree'],
  },
  sett: {
    popularHidden: [],
    popularReactions: ['Punch First', 'Call to Glory', 'Repulse', 'Salvage'],
  },
  shen: {
    popularHidden: ['Back Off', 'Disciple of Shen', 'Emperor\'s Divide', 'Hidden Blade', 'Kennen, Keeper of Balance'],
    popularReactions: ['Back Off', 'Decree of Focus', 'Defy', 'Discipline', 'Emperor\'s Divide', 'Hidden Blade', 'Ki Barrier', 'Not So Fast', 'Salvage', 'Vilemaw'],
  },
  sivir: {
    popularHidden: [],
    popularReactions: [],
  },
  teemo: {
    popularHidden: ['Bedeviling Stranger', 'Consult the Past', 'Edge of Night', 'Momentary Companion', 'Sprite Call', 'Switcheroo', 'Temporal Breach', 'Tideturner', 'Wages of Pain'],
    popularReactions: ['Abandon', 'Acceptable Losses', 'An Offer You Can\'t Refuse', 'Bellows Breath', 'Consult the Past', 'Hard Bargain', 'Rebuke', 'Sprite Call', 'Switcheroo', 'Wages of Pain'],
  },
  vex: {
    popularHidden: ['Switcheroo', 'Edge of Night', 'Back Off', 'Bedeviling Stranger', 'Emperor\'s Divide', 'Tideturner', 'Tornado Warrior'],
    popularReactions: ['Defy', 'Switcheroo', 'Discipline', 'Star-Crossed', 'Gust', 'Abandon', 'An Offer You Can\'t Refuse', 'Back Off', 'Decree of Focus', 'Emperor\'s Divide', 'Hush', 'Rebuke', 'Vilemaw'],
  },
  vi: {
    popularHidden: [],
    popularReactions: ['Deathgrip', 'Decree of Rage', 'Salvage', 'Vilemaw'],
  },
  viktor: {
    popularHidden: ['Facebreaker', 'Hidden Blade', 'Kennen, Keeper of Balance'],
    popularReactions: ['Bellows Breath', 'Stupefy', 'Salvage', 'Blood Money', 'Decree of Insight', 'Eclipse', 'Facebreaker', 'Hidden Blade', 'Imperial Decree', 'Vilemaw'],
  },
  volibear: {
    popularHidden: [],
    popularReactions: ['Confront', 'Flurry of Blades', 'Inferna', 'Show of Strength', 'Sky Splitter'],
  },
  yasuo: {
    popularHidden: ['Bedeviling Stranger', 'Switcheroo', 'Tideturner'],
    popularReactions: ['An Offer You Can\'t Refuse', 'Decree of Focus', 'Defy', 'Discipline', 'En Garde', 'Hush', 'Last Breath', 'Mystic Reversal', 'Not So Fast', 'Star-Crossed', 'Switcheroo'],
  },
  zed: {
    popularHidden: ['Switcheroo'],
    popularReactions: ['Gust', 'Ruthless Strike', 'Switcheroo', 'Wind and Ghosts'],
  },
  ziggs: {
    popularHidden: [],
    popularReactions: ['An Offer You Can\'t Refuse', 'Decree of Rage', 'Star-Crossed', 'Void Seeker'],
  },
}

export function isBaseFavoriteForLegend(
  legendId: string,
  cardName: string,
  mechanic: CardMechanic,
): boolean {
  const favorites = BASE_FAVORITES_BY_LEGEND[legendId]
  if (!favorites) return false

  const names = mechanic === 'Hidden' ? favorites.popularHidden : favorites.popularReactions
  return names.includes(cardName)
}
