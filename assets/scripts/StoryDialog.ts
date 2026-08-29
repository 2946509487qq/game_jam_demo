import { _decorator, Component, Label, Node } from 'cc';

const { ccclass, property } = _decorator;

/** 开局剧情：逐字显示字幕，随后向上滚动并关闭。 */
@ccclass('StoryDialog')
export class StoryDialog extends Component {
    @property({ type: Label }) public storyLabel: Label | null = null;
    @property({ type: Node }) public scrollRoot: Node | null = null;
    @property public charsPerSecond = 18;
    @property public scrollSeconds = 2.2;
    @property({ type: [String] }) public lines: string[] = ['乱世将临，三方势力争夺天下。', '活到最后的人，才能鲸吞天下。'];
    public finished = false;
    private playing = false;
    private elapsed = 0;
    private text = '';
    private startY = 0;

    onLoad(): void { this.start(); }

    public start(): void {
        this.finished = false;
        this.playing = true;
        this.elapsed = 0;
        this.text = this.lines.join('\n\n');
        this.startY = this.scrollRoot?.position.y ?? 0;
        if (this.storyLabel) this.storyLabel.string = '';
        this.node.active = true;
    }

    update(dt: number): void {
        if (!this.playing) return;
        this.elapsed += dt;
        const typeDuration = Math.max(0.1, this.text.length / Math.max(1, this.charsPerSecond));
        if (this.elapsed <= typeDuration) {
            const count = Math.min(this.text.length, Math.floor(this.elapsed * this.charsPerSecond));
            if (this.storyLabel) this.storyLabel.string = this.text.slice(0, count);
            return;
        }
        const progress = Math.min(1, (this.elapsed - typeDuration) / Math.max(0.1, this.scrollSeconds));
        if (this.scrollRoot) this.scrollRoot.setPosition(this.scrollRoot.position.x, this.startY + progress * 180, this.scrollRoot.position.z);
        if (progress >= 1) {
            this.playing = false;
            this.finished = true;
            this.node.active = false;
        }
    }
}
