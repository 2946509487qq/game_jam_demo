import { _decorator, Component, instantiate, Label, Layout, Node, Prefab, UITransform, Vec3 } from 'cc';
import { createInitialState, resolveRound } from './GameRules';
import { EVENT_NAMES, ITEM_NAMES, EventType, GameState, ItemType, RoundAction } from './GameTypes';
import { TerritoryErosionTest } from './TerritoryErosionTest';
import { StoryDialog } from './StoryDialog';
import { PropCardView } from './PropCardView';
import { PropCardManager } from './PropCardManager';
const { ccclass, property } = _decorator;

@ccclass('GameController')
export class GameController extends Component {
    @property({ type: Label }) statusLabel: Label | null = null;
    @property({ type: Label }) logLabel: Label | null = null;
    @property({ type: Node }) eventPanel: Node | null = null;
    @property({ type: Label }) eventCountdownLabel: Label | null = null;
    @property({ type: Node }) eventTipNode: Node | null = null;
    @property({ type: Label }) eventTipLabel: Label | null = null;
    @property({ type: Label }) selectEventTargetCountdownLabel: Label | null = null;
    @property({ type: Node }) eventTargetPanel: Node | null = null;
    @property({ type: [Node] }) eventTargetNodes: Node[] = [];
    @property public eventSelectionSeconds = 5;
    @property public selectEventTagertCooldown = 5;
    @property({ type: TerritoryErosionTest }) territoryMap: TerritoryErosionTest | null = null;
    @property({ type: [Node] }) territoryNameLabels: Node[] = [];
    @property({ type: [Node] }) territoryCityLabels: Node[] = [];
    @property({ type: StoryDialog }) storyDialog: StoryDialog | null = null;
    @property({ type: Node }) propInfoPanel: Node | null = null;
    @property({ type: Label }) propInfoLabel: Label | null = null;
    @property({ type: Prefab }) propCardPrefab: Prefab | null = null;
    @property({ type: Node }) propCardsContainer: Node | null = null;
    @property({ type: PropCardManager }) propCardManager: PropCardManager | null = null;
    private propCards: PropCardView[] = [];
    private state!: GameState; private selected: EventType = EventType.Hunt; private target = 1; private actions: RoundAction[] = []; private selectedItems: ItemType[] = []; private paused = false;
    onLoad() {
        this.bindEventTargets();
        this.newGame();
        this.rebuildPropCards();
    }
    private eventRemaining = 0;
    update(dt: number) {
        if (this.state?.phase === 'EventSelection') {
            this.eventRemaining = Math.max(0, this.eventRemaining - dt);
            if (this.eventCountdownLabel) this.eventCountdownLabel.string = `倒计时：${Math.ceil(this.eventRemaining)}s`;
            if (this.eventRemaining <= 0) this.chooseEvent(this.selected);
        }
        if (this.state?.phase === 'TargetSelection') {
            this.eventRemaining = Math.max(0, this.eventRemaining - dt);
            if (this.selectEventTargetCountdownLabel) this.selectEventTargetCountdownLabel.string = `倒计时：${Math.ceil(this.eventRemaining)}s`;
            if (this.eventRemaining <= 0) this.submitEvent();
        }
        if (this.state?.phase === 'RoundStart' && (!this.storyDialog || this.storyDialog.finished)) {
            this.state.phase = 'EventSelection' as any;
            this.eventRemaining = this.eventSelectionSeconds;
            this.refresh();
            if (this.eventPanel) this.eventPanel.active = true;
        }
    }
    newGame() {
        this.state = createInitialState();
        this.actions = [];
        this.selected = EventType.Hunt;
        this.target = 1;
        this.state.phase = this.storyDialog ? 'RoundStart' as any : 'EventSelection' as any;
        this.eventRemaining = this.eventSelectionSeconds;
        this.storyDialog?.start();
        this.syncEventPanels();
        this.refresh();
        this.updateTerritoryMap();
        if (this.eventPanel) this.eventPanel.active = !this.storyDialog;
    }
    chooseEvent(event: EventType) {
        if (this.state.phase !== 'EventSelection') return;
        this.selected = event;
        if (event === EventType.Defend || event === EventType.Hunt) {
            this.submitEvent();
            return;
        }
        this.state.phase = 'TargetSelection' as any;
        this.eventRemaining = this.selectEventTagertCooldown;
        this.target = this.findDefaultTarget();
        this.syncEventPanels();
        this.refresh();
    }
    selectTarget(id: number) { if (this.state.phase === 'TargetSelection' && id > 0 && id < this.state.players.length) this.target = id; }
    selectItem(index: number) {
        if (this.state.phase !== 'ItemSelection') return;
        const cardIndex = Number(index);
        const item = this.state.players[0].inventory[cardIndex];
        if (item === undefined) return;
        const selectedAt = this.selectedItems.indexOf(item);
        if (selectedAt >= 0) {
            this.selectedItems.splice(selectedAt, 1);
            this.propCards[cardIndex]?.setSelected(false);
            if (this.propInfoPanel) this.propInfoPanel.active = false;
            return;
        }
        this.selectedItems.push(item);
        this.propCards[cardIndex]?.setSelected(true);
        if (this.propInfoPanel) this.propInfoPanel.active = true;
        if (this.propInfoLabel) this.propInfoLabel.string = `${ITEM_NAMES[item]}\n\n${this.itemDescription(item)}`;
    }
    clearItems() { this.selectedItems = []; this.propCards.forEach(card => card.setSelected(false)); if (this.propInfoPanel) this.propInfoPanel.active = false; }
    togglePause() { this.paused = !this.paused; }
    restart() { this.newGame(); this.rebuildPropCards(); }
    chooseTarget(id: number) { this.target = id; }
    submitEvent() {
        if (this.state.phase !== 'EventSelection' && this.state.phase !== 'TargetSelection') return;
        this.actions = [{ playerId: 0, event: this.selected, targetId: this.target, shots: 1, items: [] }];
        for (let i = 1; i < this.state.players.length; i++) this.actions.push(this.aiAction(i));
        this.state.phase = 'ItemSelection' as any;
        this.syncEventPanels();
        this.refresh();
    }
    submitItems(items?: ItemType[]) {
        if (this.state.phase !== 'ItemSelection') return;
        // Cocos Button 会传入 Event 参数，不能把它当作道具数组；始终使用内部选择结果。
        this.actions[0].items = Array.isArray(items) ? items : this.selectedItems.slice();
        this.state.phase = 'Resolution' as any;
        const result = resolveRound(this.state, this.actions);
        this.state.log.push(...result.lines);
        this.actions = [];
        this.clearItems();
        if (this.state.winner !== null) {
            this.state.phase = 'GameOver' as any;
            this.refresh();
            return;
        }
        // 结算展示期间禁止再次选择；展示完成后进入下一天并重新弹出事件窗口。
        this.state.phase = 'ResultDisplay' as any;
        this.syncEventPanels();
        this.refresh();
        this.scheduleOnce(() => {
            this.state.day += 1;
            this.state.phase = 'EventSelection' as any;
            this.eventRemaining = this.eventSelectionSeconds;
            this.rebuildPropCards();
            this.syncEventPanels();
            this.refresh();
        }, 2.0);
    }
    private aiAction(id: number): RoundAction { const p = this.state.players[id]; const targets = this.state.players.filter(x => x.id !== id && x.alive).sort((a, b) => a.cities - b.cities); const event = p.cities < 40 ? EventType.Hunt : (Math.random() < .55 ? EventType.Raid : EventType.Hunt); return { playerId: id, event, targetId: targets[0]?.id ?? 0, shots: 1, items: [] }; }
    private itemDescription(item: ItemType): string { const text: Record<number, string> = { 0: '本轮奇袭必定成功。', 1: '禁用目标的道具。', 2: '立即获得额外城池。', 3: '打野收益提高。', 4: '打野收益转移。', 5: '获得城池收益分成。', 6: '主动割让城池并限制攻击。', 7: '对所有敌人发动奇袭。', 8: '本轮额外触发一次事件。', 9: '将受到的伤害转移给目标。', 10: '收益翻倍但持续扣城。', 11: '免疫本轮惩罚。', 12: '进入或退出闭关状态。', 13: '使他人道具失效。' }; return text[item] || '暂无说明'; }
    private rebuildPropCards(): void {
        if (this.propCardManager) { this.propCardManager.refresh(this.state.players[0].inventory.length); return; }
        const layout = this.propCardsContainer?.getComponent(Layout);
        // 刷新前让 Layout 完成一次旧布局，随后关闭，避免覆盖卡片动态位置。
        if (layout) layout.enabled = true;
        layout?.updateLayout();
        if (layout) layout.enabled = false;
        this.propCards.forEach(card => card.node.destroy());
        this.propCards = [];
        if (!this.propCardPrefab || !this.propCardsContainer) return;
        const inventory = this.state.players[0].inventory;
        inventory.forEach((_, index) => { const node = instantiate(this.propCardPrefab!); node.parent = this.propCardsContainer; const view = node.getComponent(PropCardView) || node.addComponent(PropCardView); view.setup(index, i => this.selectItem(i)); this.propCards.push(view); });
    }
    private bindEventTargets(): void {
        this.eventTargetNodes.forEach((node, index) => {
            if (!node) return;
            node.off(Node.EventType.TOUCH_END);
            node.on(Node.EventType.TOUCH_END, () => this.handleEventTargetClick(index), this);
        });
    }
    private handleEventTargetClick(index: number): void {
        if (this.state.phase !== 'TargetSelection') return;
        this.selectTarget(index + 1);
        this.submitEvent();
    }
    private findDefaultTarget(): number {
        const playerCount = this.state?.players.length ?? 0;
        for (let i = 1; i < playerCount; i++) {
            if (this.state.players[i]?.alive) return i;
        }
        return 1;
    }
    private syncEventPanels(): void {
        const eventActive = this.state?.phase === 'EventSelection';
        const targetActive = this.state?.phase === 'TargetSelection';
        if (this.eventPanel) this.eventPanel.active = eventActive;
        if (this.eventTipNode) this.eventTipNode.active = targetActive;
        if (this.eventTargetPanel) this.eventTargetPanel.active = targetActive;
        if (this.eventCountdownLabel?.node) this.eventCountdownLabel.node.active = eventActive;
        if (this.selectEventTargetCooldownLabel?.node) this.selectEventTargetCooldownLabel.node.active = targetActive;
        if (this.eventTipLabel) {
            this.eventTipLabel.string = this.selected === EventType.Raid ? '请选择一个国家作为奇袭目标' : '请选择一个国家作为约战对象';
        }
        this.eventTargetNodes.forEach(node => { if (node) node.active = targetActive; });
    }
    private refresh() { if (this.statusLabel) this.statusLabel.string = `第${Math.max(1, this.state.day)}天`; if (this.logLabel) this.logLabel.string = this.state.log.slice(-8).join('\n'); this.updateTerritoryMap(); }
    private updateTerritoryMap() {
        const cities = this.state.players.map(p => p.cities);
        this.territoryMap?.setTerritoryCities(cities);
        this.updateTerritoryLabels(cities);
    }

    /** 根据地图实际尺寸和领地规模同步标签位置。 */
    private updateTerritoryLabels(cities: number[]): void {
        if (!this.territoryMap?.node) return;
        const mapTransform = this.territoryMap.node.getComponent(UITransform);
        if (!mapTransform) return;
        // contentSize 是未缩放尺寸，标签与地图同级，因此需要换算为实际显示尺寸。
        const size = mapTransform.contentSize;
        const mapScale = this.territoryMap.node.scale;
        const displayWidth = size.width * mapScale.x;
        const displayHeight = size.height * mapScale.y;
        const mapPos = this.territoryMap.node.position;
        // 玩家 ID 对应地图上的固定区域：玩家左下、AI-1 右下、AI-2 上方。
        const centers = [[0.15, 0.80], [0.85, 0.80], [0.50, 0.18]];
        const update = (nodes: Node[], offset: number) => nodes.forEach((node, i) => {
            if (!node || i > 2) return;
            const scale = Math.sqrt(Math.max(0, cities[i] || 0) / 100);
            const inward = (1 - scale) * 0.035;
            const cx = centers[i][0] + (0.5 - centers[i][0]) * inward;
            const cy = centers[i][1] + (0.5 - centers[i][1]) * inward;
            node.setPosition(new Vec3((cx - 0.5) * displayWidth + mapPos.x, (cy - 0.5) * displayHeight + mapPos.y + offset * Math.max(0.75, scale), node.position.z));
            node.active = this.state.players[i]?.alive ?? false;
            const label = node.getComponent(Label);
            if (label) label.string = offset > 0 ? this.state.players[i]?.name ?? '' : String(Math.round(cities[i] || 0));
        });
        update(this.territoryNameLabels, 24);
        update(this.territoryCityLabels, -24);
    }
}
