export type DomainColor = 'Fury' | 'Calm' | 'Mind' | 'Body' | 'Chaos' | 'Order';

export type CardMechanic = 'Hidden' | 'Action' | 'Reaction';

export interface Card {
  id: string;
  cardType: string;
  isSignature: boolean;
  isBanned: boolean;
  name: string;
  rarity?: string;
  cost: number;
  powerCost?: number;
  might?: number;
  flavorText?: string;
  artist?: string;
  setCode?: string;
  setLabel?: string;
  collectorNumber?: number;
  tags?: string[];
  colors: DomainColor[];
  mechanics: CardMechanic[];
  effect: string;
  imageUrl: string;
  isSignatureOf?: string;
}

export interface Legend {
  id: string;
  name: string;
  colors: DomainColor[];
  imageUrl: string;
  signatureCardId?: string;
}