import { Container, Graphics, Text } from 'pixi.js';

const PAD = 20;
const HP_WIDTH = 240;
const HP_HEIGHT = 18;
const COOLDOWN_RADIUS = 22;
const ESSENCE_BAR_WIDTH = 240;
const ESSENCE_BAR_HEIGHT = 8;
const ESSENCE_GAP = 8;             // spacing between HP bar and essence bar
const MUTATION_DOT_RADIUS = 6;
const MUTATION_DOT_SPACING = 16;
const MUTATION_ROW_GAP = 12;       // spacing between essence bar and mutation row

export class HUD {
  readonly container = new Container();
  private hpBg: Graphics;
  private hpFg: Graphics;
  private hpLabel: Text;
  private timerText: Text;
  private cooldownIndicator: Graphics;
  private cooldownLabel: Text;
  private essenceBg: Graphics;
  private essenceFg: Graphics;
  private essenceLabel: Text;
  private mutationRow: Container;

  constructor() {
    // HP bar (top-left).
    this.hpBg = new Graphics()
      .rect(0, 0, HP_WIDTH, HP_HEIGHT)
      .fill({ color: 0x000000, alpha: 0.5 });
    this.hpBg.position.set(PAD, PAD);

    this.hpFg = new Graphics()
      .rect(0, 0, HP_WIDTH, HP_HEIGHT)
      .fill(0xffe066);
    this.hpFg.position.set(PAD, PAD);

    this.hpLabel = new Text({
      text: 'HP',
      style: { fill: 0xffffff, fontSize: 11, fontFamily: 'Arial', fontWeight: 'bold' },
    });
    this.hpLabel.position.set(PAD + 6, PAD + 3);

    // Essence bar (just below HP).
    const essenceY = PAD + HP_HEIGHT + ESSENCE_GAP;
    this.essenceBg = new Graphics()
      .rect(0, 0, ESSENCE_BAR_WIDTH, ESSENCE_BAR_HEIGHT)
      .fill({ color: 0x000000, alpha: 0.5 });
    this.essenceBg.position.set(PAD, essenceY);

    this.essenceFg = new Graphics()
      .rect(0, 0, ESSENCE_BAR_WIDTH, ESSENCE_BAR_HEIGHT)
      .fill(0xc0a0ff);
    this.essenceFg.position.set(PAD, essenceY);
    this.essenceFg.scale.x = 0;

    this.essenceLabel = new Text({
      text: '0/5',
      style: { fill: 0xc0a0ff, fontSize: 10, fontFamily: 'Arial', fontWeight: 'bold' },
    });
    this.essenceLabel.position.set(PAD + ESSENCE_BAR_WIDTH + 6, essenceY - 2);

    // Mutation icon row (below essence bar).
    this.mutationRow = new Container();
    this.mutationRow.position.set(PAD, essenceY + ESSENCE_BAR_HEIGHT + MUTATION_ROW_GAP);

    // Timer (top-right).
    this.timerText = new Text({
      text: '0:00',
      style: { fill: 0xffffff, fontSize: 22, fontFamily: 'monospace' },
    });
    this.timerText.anchor.set(1, 0);

    // Cooldown ring (bottom-left).
    this.cooldownIndicator = new Graphics();
    this.cooldownLabel = new Text({
      text: 'LMB',
      style: { fill: 0xffffff, fontSize: 10, fontFamily: 'Arial', fontWeight: 'bold' },
    });
    this.cooldownLabel.anchor.set(0.5);

    this.container.addChild(
      this.hpBg, this.hpFg, this.hpLabel,
      this.essenceBg, this.essenceFg, this.essenceLabel,
      this.mutationRow,
      this.timerText,
      this.cooldownIndicator, this.cooldownLabel,
    );

    this.resize(window.innerWidth, window.innerHeight);
  }

  setHpFraction(f: number): void {
    this.hpFg.scale.x = Math.max(0, Math.min(1, f));
  }

  setRunTime(seconds: number): void {
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    this.timerText.text = `${m}:${s.toString().padStart(2, '0')}`;
  }

  setCastCooldown(fraction: number): void {
    this.cooldownIndicator.clear();
    this.cooldownIndicator
      .circle(0, 0, COOLDOWN_RADIUS)
      .fill({ color: 0x000000, alpha: 0.5 });
    if (fraction >= 1) {
      this.cooldownIndicator.circle(0, 0, COOLDOWN_RADIUS - 3).fill(0xffe066);
    } else if (fraction > 0) {
      this.cooldownIndicator.moveTo(0, 0);
      this.cooldownIndicator.arc(0, 0, COOLDOWN_RADIUS - 3, -Math.PI / 2, -Math.PI / 2 + fraction * Math.PI * 2);
      this.cooldownIndicator.lineTo(0, 0);
      this.cooldownIndicator.fill(0xffe066);
    }
  }

  /** count of essences absorbed toward next pick; threshold = denominator for label. */
  setEssenceProgress(count: number, threshold: number): void {
    this.essenceFg.scale.x = Math.max(0, Math.min(1, count / threshold));
    this.essenceLabel.text = `${count}/${threshold}`;
  }

  /** Replace the mutation icon row with one colored dot per active mutation. */
  setActiveMutations(colors: number[]): void {
    this.mutationRow.removeChildren();
    for (let i = 0; i < colors.length; i++) {
      const dot = new Graphics().circle(0, 0, MUTATION_DOT_RADIUS).fill(0xffffff);
      dot.tint = colors[i]!;
      dot.position.set(MUTATION_DOT_RADIUS + i * MUTATION_DOT_SPACING, MUTATION_DOT_RADIUS);
      this.mutationRow.addChild(dot);
    }
  }

  resize(width: number, height: number): void {
    this.timerText.position.set(width - PAD, PAD);
    this.cooldownIndicator.position.set(PAD + COOLDOWN_RADIUS, height - PAD - COOLDOWN_RADIUS);
    this.cooldownLabel.position.set(PAD + COOLDOWN_RADIUS, height - PAD - COOLDOWN_RADIUS);
  }
}
