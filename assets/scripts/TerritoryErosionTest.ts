import { _decorator, Component, Material, Sprite, Vec4 } from 'cc';

const { ccclass, property, executeInEditMode } = _decorator;

@ccclass('TerritoryErosionTest')
@executeInEditMode
export class TerritoryErosionTest extends Component {
    @property({ type: Sprite })
    public mapSprite: Sprite | null = null;
    @property({ type: Material })
    public territoryMaterial: Material | null = null;

    @property
    public cycleSeconds = 12;

    @property({ range: [0, 0.15, 0.005] })
    public irregularity = 0.014;

    @property({ range: [0.005, 0.05, 0.001] })
    public borderWidth = 0.0032;

    @property({ range: [0, 1, 0.05] })
    public tintStrength = 0.38;

    @property({ range: [0, 1.2, 0.05] })
    public lineRoughness = 0.65;

    @property({ range: [20, 140, 1] })
    public lineNoiseScale = 72;

    @property({ range: [0, 0.15, 0.005] })
    public boundaryWarp = 0.075;

    @property({ range: [1, 12, 0.1] })
    public boundaryWarpScale = 4.2;

    private material: Material | null = null;
    private elapsed = 0;
    private territoryCities = [100, 100, 100, 100];

    onLoad(): void {
        if (!this.mapSprite?.spriteFrame) {
            console.error('[TerritoryErosionTest] Map Sprite is not bound.');
            return;
        }
        if (!this.territoryMaterial) { console.error('[TerritoryErosionTest] Territory material is not serialized/bound.'); return; }
        this.material = this.territoryMaterial;
        this.mapSprite.customMaterial = this.material;
        this.updateMaterial(0);
    }

    update(dt: number): void {
        if (!this.material) return;
        this.elapsed = (this.elapsed + dt) % this.cycleSeconds;
        const phase = this.elapsed / this.cycleSeconds;
        const progress = phase < 0.5 ? phase * 2 : 2 - phase * 2;
        this.updateMaterial(progress * 0.025);
    }

    public setTerritoryCities(cities: number[]): void {
        if (cities.length !== 3) throw new Error('TerritoryErosionTest requires three territory values.');
        this.territoryCities = cities.map(value => Math.max(0, value));
        this.updateMaterial(0);
    }

    private updateMaterial(progress: number): void {
        this.material?.setProperty('territoryParams', new Vec4(
            progress,
            this.irregularity,
            this.borderWidth,
            this.tintStrength,
        ));
        this.material?.setProperty('borderParams', new Vec4(
            this.lineRoughness,
            this.lineNoiseScale,
            0,
            0,
        ));
        this.material?.setProperty('shapeParams', new Vec4(
            this.boundaryWarp,
            this.boundaryWarpScale,
            0.35,
            0,
        ));
        const centers = [[0.25, 0.28], [0.75, 0.28], [0.50, 0.75]];
        const radius = (cities: number) => 0.23 * Math.sqrt(cities / 100);
        this.material?.setProperty('redData', new Vec4(centers[0][0], centers[0][1], radius(this.territoryCities[0]), 0));
        this.material?.setProperty('blueData', new Vec4(centers[1][0], centers[1][1], radius(this.territoryCities[1]), 0));
        this.material?.setProperty('greenData', new Vec4(centers[2][0], centers[2][1], radius(this.territoryCities[2]), 0));
        this.material?.setProperty('yellowData', new Vec4(0.5, 0.5, 0.0, 0));
    }
}
