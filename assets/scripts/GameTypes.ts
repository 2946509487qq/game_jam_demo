export enum RoundPhase { RoundStart = 'RoundStart', EventSelection = 'EventSelection', TargetSelection = 'TargetSelection', ItemSelection = 'ItemSelection', Resolution = 'Resolution', ResultDisplay = 'ResultDisplay', GameOver = 'GameOver' }
export enum EventType { Duel = 'duel', Raid = 'raid', Defend = 'defend', Hunt = 'hunt' }
export enum ItemType { SkyEscape, Cry, Architect, Rest, Mine, Wolf, Love, Chaos, Clone, LoveBrain, LoneStar, Retreat, Seclusion, Nullify }

export interface PlayerState {
    id: number; name: string; color: string; cities: number; alive: boolean; isHuman: boolean;
    inventory: ItemType[]; defend: boolean; seclusion: number; disabled: number; duelBlocked: number;
    damageRedirect: number | null; incomeMultiplier: number; huntMultiplier: number; punishmentImmune: boolean;
    huntTaxOwner: number | null; wolfOwner: number | null; extraEvents: number; raidBlockedBy: Record<number, number>;
}
export interface RoundAction { playerId: number; event: EventType; targetId: number; shots: number; items: ItemType[]; }
export interface RoundResult { lines: string[]; deltas: Record<number, number>; eliminated: number[]; }
export interface GameState { day: number; phase: RoundPhase; players: PlayerState[]; actions: RoundAction[]; log: string[]; winner: number | null; }

export const ITEM_NAMES: Record<ItemType, string> = {
    [ItemType.SkyEscape]: '瞒天过海', [ItemType.Cry]: '你已急哭', [ItemType.Architect]: '建筑师', [ItemType.Rest]: '以逸待劳',
    [ItemType.Mine]: '此山是我开', [ItemType.Wolf]: '狼的诱惑', [ItemType.Love]: '这就是爱', [ItemType.Chaos]: '在座的各位都是乐色',
    [ItemType.Clone]: '影分身之术', [ItemType.LoveBrain]: '恋爱脑', [ItemType.LoneStar]: '天煞孤星', [ItemType.Retreat]: '走为上计',
    [ItemType.Seclusion]: '闭关/出关', [ItemType.Nullify]: '破万法'
};
export const EVENT_NAMES: Record<EventType, string> = { duel: '约战', raid: '奇袭', defend: '守城', hunt: '打野' };

export const DEFAULT_CONFIG = { initialCities: 100, baseTransfer: 10, architectGain: 25, dayIncrement: 0, maxDays: 0 };
