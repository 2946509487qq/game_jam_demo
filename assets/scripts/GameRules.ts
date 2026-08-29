import { DEFAULT_CONFIG, EventType, GameState, ItemType, PlayerState, RoundAction, RoundResult } from './GameTypes';

export function createInitialState(): GameState {
    const colors = ['#45b97c', '#f05b5b', '#4b8bea'];
    const players: PlayerState[] = colors.map((color, id) => ({ id, name: id === 0 ? '玩家' : `AI-${id}`, color, cities: DEFAULT_CONFIG.initialCities, alive: true, isHuman: id === 0, inventory: [Math.floor(Math.random() * 14) as ItemType], defend: false, seclusion: 0, disabled: 0, duelBlocked: 0, damageRedirect: null, incomeMultiplier: 1, huntMultiplier: 1, punishmentImmune: false, huntTaxOwner: null, wolfOwner: null, extraEvents: 0, raidBlockedBy: {} }));
    return { day: 1, phase: 'RoundStart' as any, players, actions: [], log: [], winner: null };
}
const alive = (p: PlayerState) => p.alive && p.cities > 0;
const transfer = (from: PlayerState, to: PlayerState, amount: number, deltas: Record<number, number>) => { const n = Math.max(0, Math.min(amount, from.cities)); from.cities -= n; to.cities += n; deltas[from.id] = (deltas[from.id] || 0) - n; deltas[to.id] = (deltas[to.id] || 0) + n; };

export function resolveRound(state: GameState, actions: RoundAction[]): RoundResult {
    const lines: string[] = []; const deltas: Record<number, number> = {}; const eliminated: number[] = [];
    state.players.forEach(p => { p.defend = false; p.punishmentImmune = false; p.incomeMultiplier = 1; p.huntMultiplier = 1; });
    const blocked = new Set<number>();
    actions.forEach(a => (Array.isArray(a.items) ? a.items : []).forEach(item => { const p = state.players[a.playerId]; if (!p.inventory.includes(item)) return; p.inventory.splice(p.inventory.indexOf(item), 1); switch (item) {
        case ItemType.Cry: if (state.players[a.targetId]) state.players[a.targetId].disabled = Math.max(state.players[a.targetId].disabled, 3); break;
        case ItemType.Architect: p.cities += DEFAULT_CONFIG.architectGain; blocked.add(p.id); deltas[p.id] = (deltas[p.id] || 0) + DEFAULT_CONFIG.architectGain; break;
        case ItemType.Rest: p.huntMultiplier = 3; break;
        case ItemType.Clone: p.inventory.push(ItemType.Clone); break;
        case ItemType.LoneStar: p.cities -= 5; p.incomeMultiplier = 2; break;
        case ItemType.Retreat: p.punishmentImmune = true; break;
        case ItemType.Seclusion: p.seclusion = p.seclusion ? 0 : 1; break;
        case ItemType.LoveBrain: p.damageRedirect = a.targetId; break;
        case ItemType.Nullify: state.players.forEach(x => { if (x.id !== p.id) x.inventory = []; }); break;
        case ItemType.Mine: p.huntTaxOwner = p.id; break;
        case ItemType.Wolf: p.wolfOwner = p.id; break;
        case ItemType.Love: if (state.players[a.targetId]) { transfer(p, state.players[a.targetId], 30, deltas); state.players[a.targetId].raidBlockedBy[p.id] = 3; } break;
        case ItemType.Chaos: state.players.filter(x => x.id !== p.id && x.alive).forEach(x => transfer(x, p, value, deltas)); break;
    }}));
    actions.forEach(a => { const p = state.players[a.playerId]; if (!alive(p) || blocked.has(p.id) || p.disabled > 0 || p.seclusion > 0) return; const target = state.players[a.targetId]; const value = DEFAULT_CONFIG.baseTransfer + state.day * DEFAULT_CONFIG.dayIncrement; switch (a.event) {
        case EventType.Defend: p.defend = true; lines.push(`${p.name}进入守城状态`); break;
        case EventType.Hunt: if (Math.ceil(Math.random() * 6) % 2) { const gain = 10 * p.huntMultiplier * p.incomeMultiplier; const owner = state.players.find(x => x.huntTaxOwner === x.id && x.id !== p.id); if (owner) { owner.cities += gain; deltas[owner.id] = (deltas[owner.id] || 0) + gain; lines.push(`${p.name}打野收益归${owner.name}`); } else { p.cities += gain; deltas[p.id] = (deltas[p.id] || 0) + gain; } const wolf = state.players.find(x => x.wolfOwner === x.id && x.id !== p.id); if (wolf) transfer(p, wolf, Math.min(10, p.cities), deltas); lines.push(`${p.name}打野获得${gain}座城池`); } else { const item = Math.floor(Math.random() * 14) as ItemType; p.inventory.push(item); lines.push(`${p.name}打野获得道具`); } break;
        case EventType.Raid: if (!target || !alive(target)) break; if (target.raidBlockedBy[p.id] > 0) break; if (target.defend && !a.items.includes(ItemType.SkyEscape)) { if (p.punishmentImmune) break; transfer(p, target, value, deltas); lines.push(`${p.name}奇袭失败，损失${value}座城池`); } else transfer(target, p, value, deltas); break;
        case EventType.Duel: if (!target || !alive(target)) break; const bullet = Math.floor(Math.random() * 6); const loss = bullet < Math.min(2, Math.max(1, a.shots)) ? p : target; const win = loss.id === p.id ? target : p; transfer(loss, win, value, deltas); lines.push(`${p.name}与${target.name}约战，${loss.name}输掉${value}座城池`); break;
    }});
    state.players.forEach(p => { if (p.cities <= 0 && p.alive) { p.cities = 0; p.alive = false; eliminated.push(p.id); lines.push(`${p.name}被淘汰`); } if (p.disabled > 0) p.disabled--; if (p.duelBlocked > 0) p.duelBlocked--; });
    const survivors = state.players.filter(alive); if (survivors.length <= 1) state.winner = survivors[0]?.id ?? null;
    state.day++; return { lines, deltas, eliminated };
}
