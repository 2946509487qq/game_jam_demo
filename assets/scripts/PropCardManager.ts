import { _decorator, Component, EventTarget, instantiate, Node, Prefab, UITransform } from 'cc';
import { PropCardView } from './PropCardView';
const { ccclass, property } = _decorator;

@ccclass('PropCardManager')
export class PropCardManager extends Component {
    @property({ type: Prefab }) cardPrefab: Prefab | null = null;
    @property({ type: Node }) container: Node | null = null;
    @property public containerWidth = 750;
    public readonly events = new EventTarget();
    private cards: PropCardView[] = [];
    private selected = new Set<number>();
    public refresh(count: number, onSelect?: (index: number) => void): void {
        this.cards.forEach(card => card.node.destroy()); this.cards = []; this.selected.clear();
        if (!this.cardPrefab || !this.container) return;
        const width = 164;
        const transform = this.container.getComponent(UITransform);
        if (transform && this.containerWidth > 0) transform.width = this.containerWidth;
        const containerWidth = transform?.contentSize.width ?? this.containerWidth;
        // 固定 Cards 区域宽度，卡片数量增加时只压缩间距，不改变容器尺寸。
        const gap = count > 1 ? (containerWidth - count * width) / (count - 1) : 0;
        const start = -((count - 1) * (width + gap)) / 2;
        for (let i = 0; i < count; i++) { const node = instantiate(this.cardPrefab); node.parent = this.container; node.setPosition(start + i * (width + gap), 0, 0); const view = node.getComponent(PropCardView) || node.addComponent(PropCardView); view.setup(i, index => { this.toggle(index); onSelect?.(index); this.events.emit('selected', index); }); this.cards.push(view); }
    }
    public toggle(index: number): void { if (this.selected.has(index)) { this.selected.delete(index); this.cards[index]?.setSelected(false); } else { this.selected.add(index); this.cards[index]?.setSelected(true); } }
    public clear(): void { this.selected.clear(); this.cards.forEach(card => card.setSelected(false)); }
    public isSelected(index: number): boolean { return this.selected.has(index); }
}
