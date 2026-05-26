import { Container, Graphics, Text } from 'pixi.js';
import { Input } from '../input/Input';

const PANEL_WIDTH = 460;
const PANEL_HEIGHT = 380;
const BTN_WIDTH = 220;
const BTN_HEIGHT = 56;
const BTN_RADIUS = 8;

/**
 * Win-screen overlay. Shown when sceneState transitions to 'won'.
 * `update()` returns true exactly once — on the frame the Play Again button is clicked.
 */
export class RunComplete {
  readonly container = new Container();
  private dim: Graphics;
  private panel: Graphics;
  private titleText: Text;
  private statText: Text;
  private mutationRow: Container;
  private btn: Graphics;
  private btnLabel: Text;
  private btnPos = { x: 0, y: 0 };

  constructor() {
    this.dim = new Graphics();

    this.panel = new Graphics();
    this.titleText = new Text({
      text: 'RUN COMPLETE',
      style: { fill: 0xffffff, fontSize: 36, fontFamily: 'Arial', fontWeight: 'bold', letterSpacing: 4 },
    });
    this.titleText.anchor.set(0.5, 0);

    this.statText = new Text({
      text: '',
      style: { fill: 0xffffff, fontSize: 16, fontFamily: 'monospace', align: 'center', lineHeight: 24 },
    });
    this.statText.anchor.set(0.5, 0);

    this.mutationRow = new Container();

    this.btn = new Graphics();
    this.btnLabel = new Text({
      text: 'PLAY AGAIN',
      style: { fill: 0xffffff, fontSize: 20, fontFamily: 'Arial', fontWeight: 'bold', letterSpacing: 2 },
    });
    this.btnLabel.anchor.set(0.5);

    this.container.addChild(this.dim, this.panel, this.titleText, this.statText, this.mutationRow, this.btn, this.btnLabel);
    this.container.visible = false;
  }

  /** Show overlay with current run stats. */
  open(runTime: number, enemiesKilled: number, mutationColors: number[], viewportWidth: number, viewportHeight: number): void {
    this.container.visible = true;

    this.dim.clear();
    this.dim.rect(0, 0, viewportWidth, viewportHeight).fill({ color: 0x000000, alpha: 0.75 });

    const panelX = (viewportWidth - PANEL_WIDTH) / 2;
    const panelY = (viewportHeight - PANEL_HEIGHT) / 2;
    this.panel.clear();
    this.panel.rect(panelX, panelY, PANEL_WIDTH, PANEL_HEIGHT).fill({ color: 0x1a1228, alpha: 0.95 });
    this.panel.rect(panelX, panelY, PANEL_WIDTH, PANEL_HEIGHT).stroke({ color: 0xffe066, width: 3 });

    this.titleText.position.set(viewportWidth / 2, panelY + 28);

    const m = Math.floor(runTime / 60);
    const s = Math.floor(runTime % 60);
    const runStr = `${m}:${s.toString().padStart(2, '0')}`;
    this.statText.text = `Time:    ${runStr}\nKills:   ${enemiesKilled}\nMutations: ${mutationColors.length} / 8`;
    this.statText.position.set(viewportWidth / 2, panelY + 100);

    // Mutation dot row, centered.
    this.mutationRow.removeChildren();
    const DOT_R = 8;
    const DOT_SPACING = 24;
    const totalRowW = mutationColors.length === 0 ? 0 : (mutationColors.length - 1) * DOT_SPACING;
    const rowStartX = viewportWidth / 2 - totalRowW / 2;
    const rowY = panelY + 220;
    for (let i = 0; i < mutationColors.length; i++) {
      const dot = new Graphics().circle(0, 0, DOT_R).fill(0xffffff);
      dot.tint = mutationColors[i]!;
      dot.position.set(rowStartX + i * DOT_SPACING, rowY);
      this.mutationRow.addChild(dot);
    }

    // Button.
    const btnX = (viewportWidth - BTN_WIDTH) / 2;
    const btnY = panelY + PANEL_HEIGHT - BTN_HEIGHT - 28;
    this.btnPos = { x: btnX, y: btnY };
    this.btn.clear();
    this.btn.roundRect(btnX, btnY, BTN_WIDTH, BTN_HEIGHT, BTN_RADIUS).fill({ color: 0xffe066 });
    this.btnLabel.position.set(btnX + BTN_WIDTH / 2, btnY + BTN_HEIGHT / 2);
    this.btnLabel.style.fill = 0x1a1228;
  }

  close(): void {
    this.container.visible = false;
  }

  /** Returns true exactly once: on the frame the player clicks Play Again. */
  update(): boolean {
    if (!this.container.visible) return false;
    if (!Input.wasPressed('Mouse0')) return false;
    const m = Input.mousePos();
    return (
      m.x >= this.btnPos.x &&
      m.x <= this.btnPos.x + BTN_WIDTH &&
      m.y >= this.btnPos.y &&
      m.y <= this.btnPos.y + BTN_HEIGHT
    );
  }
}
