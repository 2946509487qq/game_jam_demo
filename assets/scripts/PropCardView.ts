import { _decorator, Component, Node } from 'cc';
const { ccclass } = _decorator;

/** 单张道具卡片的表现组件，只负责触控通知和选中动画。 */
@ccclass('PropCardView')
export class PropCardView extends Component {
    private index = 0;
    private onSelect: ((index: number) => void) | null = null;
    private lastSelectTime = 0;
    public setup(index: number, onSelect: (index: number) => void): void { this.index = index; this.onSelect = onSelect; }
    onLoad(): void {
        this.node.on(Node.EventType.TOUCH_END, this.handleSelect, this);
        this.node.on(Node.EventType.MOUSE_UP, this.handleSelect, this);
    }
    private handleSelect(): void {
        const now = Date.now();
        if (now - this.lastSelectTime < 100) return;
        this.lastSelectTime = now;
        this.onSelect?.(this.index);
    }
    public setSelected(selected: boolean): void { this.node.setPosition(this.node.position.x, selected ? 18 : 0, this.node.position.z); }
}
