import Phaser from 'phaser';
import { menuMusic } from '../audio/music';
import { GAME_HEIGHT, GAME_WIDTH, PALETTE, SCENES, TEXT, textPx } from '../config';
import { fitToDesign } from '../ui/fit';
import { hint, touch } from '../ui/touch';
import { routePath, routePosition } from '../data/geo';
import { MAP_LABELS, type LabelKind } from '../data/mapLabels';
import { ATTRIBUTION, CHART_H, CHART_W, KM_PER_PX, snapToWater, toChart } from '../map/chart';
import { CHART_KEY } from '../art/chartArt';
import { GameState } from '../state/GameState';
import { drawBoatArrow } from './UIScene';

/**
 * FULL CHART (overlay opened with [M] from the boat; the BoatScene is paused underneath).
 * The real coastline at 1 px = 120 m, today's route and stops, and where we are now.
 *
 * TODO ideas: tap a stop to read about it, show reported sightings from other boats,
 * let the captain re-plan the route based on where whales were seen.
 */
// Place names are part of the map, packed close together: on phones they only grow a little
// (not the usual textPx boost), or neighbors run into each other.
const MAP_FONT = touch.enabled ? '9px' : '8px';
const LABEL_STYLE: Record<LabelKind, Phaser.Types.GameObjects.Text.TextStyle> = {
  island: { ...TEXT.small, fontSize: MAP_FONT, color: '#f4f1de', stroke: '#1d4229', strokeThickness: 3 },
  town: { ...TEXT.small, fontSize: MAP_FONT, color: '#ffe08a', stroke: '#0a1a26', strokeThickness: 3 },
  water: { ...TEXT.small, fontSize: MAP_FONT, color: '#bfe3ee' },
};

export class ChartScene extends Phaser.Scene {
  constructor() {
    super(SCENES.Chart);
  }

  create() {
    fitToDesign(this, { backdrop: PALETTE.uiPanel });
    menuMusic(this);
    const cx = GAME_WIDTH - CHART_W - 14, cy = Math.round((GAME_HEIGHT - CHART_H) / 2);
    const at = (lat: number, lon: number) => { const p = toChart(lat, lon); return { x: cx + p.x, y: cy + p.y }; };

    // Chart with a paper-ish frame
    this.add.rectangle(cx - 5, cy - 5, CHART_W + 10, CHART_H + 10, 0xe8dcb5).setOrigin(0);
    this.add.rectangle(cx - 2, cy - 2, CHART_W + 4, CHART_H + 4, 0x0a1a26).setOrigin(0);
    this.add.image(cx, cy, CHART_KEY).setOrigin(0);

    for (const l of MAP_LABELS) {
      const p = at(l.lat, l.lon);
      const t = this.add.text(Math.round(p.x), Math.round(p.y), l.name, LABEL_STYLE[l.kind]).setOrigin(0.5).setName('map-label');
      if (l.kind === 'water') t.setAlpha(0.75);
      if (l.kind === 'town') {
        t.setOrigin(0, 0.5).setX(Math.round(p.x) + 5);
        this.add.rectangle(Math.round(p.x), Math.round(p.y), 4, 4, 0xffe08a).setStrokeStyle(1, 0x0a1a26);
      }
    }

    // Route (dotted) + numbered stops
    const path = routePath(GameState.route);
    const g = this.add.graphics();
    g.fillStyle(0xffffff, 0.9);
    for (let i = 1; i < path.pts.length; i++) {
      const a = path.pts[i - 1], b = path.pts[i];
      const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 4);
      for (let k = 0; k < n; k++) g.fillRect(Math.round(cx + a.x + ((b.x - a.x) * k) / n), Math.round(cy + a.y + ((b.y - a.y) * k) / n), 2, 2);
    }
    const stops = path.stops.filter((s, i) => path.stops.indexOf(s) === i);
    const mk = parseInt(textPx(8)) + 4; // stop marker square, big enough for its number
    stops.forEach((s, i) => {
      // markers sit where the boat actually goes (the marina basin is narrower than a chart pixel)
      const w = snapToWater(toChart(s.lat, s.lon));
      const x = Math.round(cx + w.x), y = Math.round(cy + w.y);
      this.add.rectangle(x, y, mk, mk, s.isHome ? 0xffffff : PALETTE.uiAccent).setStrokeStyle(2, 0x0a1a26);
      this.add.text(x + 1, y + 1, s.isHome ? 'H' : String(i), { ...TEXT.small, fontSize: textPx(8), color: '#0a1a26' }).setOrigin(0.5);
    });

    // You are here
    const pos = routePosition(GameState.route, GameState.tripFraction);
    const boat = this.add.graphics();
    drawBoatArrow(boat, cx + pos.chart.x, cy + pos.chart.y, pos.heading, 9);
    this.tweens.add({ targets: boat, alpha: 0.35, duration: 450, yoyo: true, repeat: -1 });

    // Scale bar (5 km) + attribution in the chart's bottom corners
    const km5 = 5 / KM_PER_PX;
    // (On phones the bigger attribution fills the bottom edge, so the scale bar sits above it.)
    const sbx = cx + 10, sby = cy + CHART_H - 14 - (touch.enabled ? 22 : 0);
    this.add.rectangle(sbx, sby, km5, 4, 0xffffff).setOrigin(0, 0.5).setStrokeStyle(1, 0x0a1a26);
    this.add.rectangle(sbx, sby, km5 / 2, 4, 0x0a1a26).setOrigin(0, 0.5);
    this.add.text(sbx + km5 + 6, sby, '5 km', { ...TEXT.small, fontSize: textPx(8), stroke: '#0a1a26', strokeThickness: 3 }).setOrigin(0, 0.5);
    this.add.text(cx + CHART_W - 4, cy + CHART_H - 4, ATTRIBUTION, { ...TEXT.small, fontSize: textPx(7), backgroundColor: '#0a1a26cc', padding: { x: 3, y: 2 } }).setOrigin(1, 1);

    // Side panel: title + today's stops
    const px = 20;
    // Stacked by measured height: text is bigger on phones.
    const title = this.add.text(px, 24, 'TODAY\'S CHART', TEXT.h2);
    const sub = this.add.text(px, title.y + title.height + 8, 'Salish Sea · San Juan Islands', { ...TEXT.small, color: '#bfe3ee', wordWrap: { width: cx - px - 20 } });
    const passed = (i: number) => path.stopKm[path.stops.indexOf(stops[i])] <= GameState.tripFraction * path.totalKm;
    let y = sub.y + sub.height + 16;
    stops.forEach((s, i) => {
      const marker = s.isHome ? 'H' : String(i);
      const name = s.name.replace(/ \(.*\)$/, '');
      const t = this.add.text(px + mk + 10, y, name, { ...TEXT.small, color: passed(i) && i > 0 ? '#7f97a6' : '#ffffff', wordWrap: { width: cx - px - mk - 30 } });
      const my = y + Math.min(t.height, mk) / 2;
      this.add.rectangle(px + mk / 2, my, mk, mk, s.isHome ? 0xffffff : PALETTE.uiAccent).setStrokeStyle(2, 0x0a1a26);
      this.add.text(px + mk / 2 + 1, my + 1, marker, { ...TEXT.small, fontSize: textPx(8), color: '#0a1a26' }).setOrigin(0.5);
      y += Math.max(30, t.height + 14);
    });
    this.add.text(px, GAME_HEIGHT - 58, `Route ${path.totalKm.toFixed(0)} km · ${Math.round(GameState.tripFraction * 100)}% done`, { ...TEXT.small, color: '#bfe3ee' });
    this.add.text(px, GAME_HEIGHT - 34, hint('[M]/[ESC] back to the boat', 'Tap to go back'), { ...TEXT.small, color: '#f2b134' });

    let closed = false;
    const opened = this.time.now;
    const close = () => {
      if (closed) return;
      closed = true;
      this.scene.stop();
      this.scene.resume(SCENES.Boat);
    };
    this.input.keyboard?.once('keydown-M', close);
    this.input.keyboard?.once('keydown-ESC', close);
    this.input.on('pointerdown', () => this.time.now - opened > 250 && close());
  }
}
