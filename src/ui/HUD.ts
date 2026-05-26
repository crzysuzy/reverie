import { Container, Graphics, Text } from 'pixi.js';

const PAD = 20;
const HP_WIDTH = 240;
const HP_HEIGHT = 18;
const COOLDOWN_RADIUS = 22;
const ESSENCE_BAR_WIDTH = 240;
const ESSENCE_BAR_HEIGHT = 8;
const ESSENCE_GAP = 8;
const MUTATION_DOT_RADIUS = 6;
const MUTATION_DOT_SPACING = 16;
const MUTATION_ROW_GAP = 12;
const BOSS_BAR_WIDTH = 480;
const BOSS_BAR_HEIGHT = 22;
const BOSS_BAR_TOP_MARGIN = 24;
const BOSS_BAR_COLOR = 0xc0203f; // crimson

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
  private bossBarGroup: Container;
  private bossBarBg: Graphics;
  private bossBarFg: Graphics;
  private bossBarLabel: Text;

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

    this.mutationRow = new Container();
    this.mutationRow.position.set(PAD, essenceY + ESSENCE_BAR_HEIGHT + MUTATION_ROW_GAP);

    this.timerText = new Text({
      text: '0:00',
      style: { fill: 0xffffff, fontSize: 22, fontFamily: 'monospace' },
    });
    this.timerText.anchor.set(1, 0);

    this.cooldownIndicator = new Graphics();
    this.cooldownLabel = new Text({
      text: 'LMB',
      style: { fill: 0xffffff, fontSize: 10, fontFamily: 'Arial', fontWeight: 'bold' },
    });
    this.cooldownLabel.anchor.set(0.5);

    // Boss HP bar — top center.
    this.bossBarGroup = new Container();
    this.bossBarBg = new Graphics()
      .rect(0, 0, BOSS_BAR_WIDTH, BOSS_BAR_HEIGHT)
      .fill({ color: 0x000000, alpha: 0.6 });
    this.bossBarFg = new Graphics()
      .rect(0, 0, BOSS_BAR_WIDTH, BOSS_BAR_HEIGHT)
      .fill(BOSS_BAR_COLOR);
    this.bossBarLabel = new Text({
      text: 'THE WOUND',
      style: { fill: 0xffffff, fontSize: 14, fontFamily: 'Arial', fontWeight: 'bold', letterSpacing: 2 },
    });
    this.bossBarLabel.anchor.set(0.5, 0);
    this.bossBarLabel.position.set(BOSS_BAR_WIDTH / 2, -22);
    this.bossBarGroup.addChild(this.bossBarBg, this.bossBarFg, this.bossBarLabel);
    this.bossBarGroup.visible = false;

    this.container.addChild(
      this.hpBg, this.hpFg, this.hpLabel,
      this.essenceBg, this.essenceFg, this.essenceLabel,
      this.mutationRow,
      this.timerText,
      this.cooldownIndicator, this.cooldownLabel,
      this.bossBarGroup,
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

  setEssenceProgress(count: number, threshold: number): void {
    this.essenceFg.scale.x = Math.max(0, Math.min(1, count / threshold));
    this.essenceLabel.text = `${count}/${threshold}`;
  }

  setCastPrompt(label: string): void {
    if (this.cooldownLabel.text !== label) {
      this.cooldownLabel.text = label;
    }
  }

  setActiveMutations(colors: number[]): void {
    this.mutationRow.removeChildren();
    for (let i = 0; i < colors.length; i++) {
      const dot = new Graphics().circle(0, 0, MUTATION_DOT_RADIUS).fill(0xffffff);
      dot.tint = colors[i]!;
      dot.position.set(MUTATION_DOT_RADIUS + i * MUTATION_DOT_SPACING, MUTATION_DOT_RADIUS);
      this.mutationRow.addChild(dot);
    }
  }

  /** Show/update the boss HP bar. Pass null when no boss is active. */
  setBossHp(fraction: number | null): void {
    if (fraction === null) {
      this.bossBarGroup.visible = false;
      return;
    }
    this.bossBarGroup.visible = true;
    this.bossBarFg.scale.x = Math.max(0, Math.min(1, fraction));
  }

  resize(width: number, height: number): void {
    this.timerText.position.set(width - PAD, PAD);
    this.cooldownIndicator.position.set(PAD + COOLDOWN_RADIUS, height - PAD - COOLDOWN_RADIUS);
    this.cooldownLabel.position.set(PAD + COOLDOWN_RADIUS, height - PAD - COOLDOWN_RADIUS);
    this.bossBarGroup.position.set((width - BOSS_BAR_WIDTH) / 2, BOSS_BAR_TOP_MARGIN + 22);
  }
}
