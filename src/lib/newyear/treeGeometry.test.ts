import { describe, it, expect } from 'vitest';
import {
    ADVENT_SCHEDULE,
    clampPointToTree,
    getDemoTreeOrnaments,
    getUnlockedAdventDay,
    isPointInsideTree,
    ORNAMENT_CATALOG,
    pickRandomTreePoint,
    treeHalfWidthAtY
} from './treeGeometry';
import {
    PIXEL_ORNAMENT_SPRITES,
    SPRITE_H,
    SPRITE_W,
    spriteToRects
} from './pixelSprites';
import {
    buildUnifiedPixelScene,
    SCENE_H,
    SCENE_W
} from './pixelUnifiedScene';
import {
    isPointInsideTree as serverIsPointInsideTree,
    treeHalfWidthAtY as serverTreeHalfWidthAtY
} from '../../../functions/src/newyearTree.logic';
import {
    ADVENT_SCHEDULE as serverAdventSchedule,
    getUnlockedAdventDay as serverGetUnlockedAdventDay
} from '../../../functions/src/newyearAdvent.logic';

describe('treeGeometry + unified pixel scene + Advent parity', () => {
    it('формула кроны на клиенте 1:1 совпадает с серверной', () => {
        for (let y = 0; y <= 100; y += 5) {
            expect(treeHalfWidthAtY(y)).toBeCloseTo(serverTreeHalfWidthAtY(y), 8);
            for (let x = 0; x <= 100; x += 5) {
                expect(isPointInsideTree(x, y)).toBe(serverIsPointInsideTree(x, y));
            }
        }
    });

    it('расписание адвента (21–31 дек) и функция даты 1:1 совпадают с сервером', () => {
        expect(ADVENT_SCHEDULE).toEqual(serverAdventSchedule);
        const dates = [
            new Date('2026-12-20T20:00:00Z'),
            new Date('2026-12-21T12:00:00Z'),
            new Date('2026-12-31T18:00:00Z'),
            new Date('2027-01-04T12:00:00Z'),
            new Date('2027-01-10T12:00:00Z')
        ];
        for (const d of dates) {
            expect(getUnlockedAdventDay(d)).toBe(serverGetUnlockedAdventDay(d));
        }
    });

    it('clampPointToTree всегда возвращает точку, которую принимает сервер', () => {
        const samples = [
            { x: 0, y: 0 },
            { x: 100, y: 100 },
            { x: 5, y: 20 },
            { x: 95, y: 20 },
            { x: 50, y: 95 },
            { x: 50, y: 5 },
            { x: NaN, y: Infinity }
        ];
        for (const s of samples) {
            const clamped = clampPointToTree(s.x, s.y);
            expect(serverIsPointInsideTree(clamped.x, clamped.y)).toBe(true);
        }
    });

    it('pickRandomTreePoint всегда попадает внутрь кроны и избегает наложения', () => {
        const existing = [{ x: 50, y: 50 }, { x: 45, y: 60 }, { x: 55, y: 60 }];
        let seed = 42;
        const rng = () => {
            seed = (seed * 1664525 + 1013904223) % 4294967296;
            return seed / 4294967296;
        };

        for (let i = 0; i < 25; i++) {
            const pt = pickRandomTreePoint(existing, rng);
            expect(serverIsPointInsideTree(pt.x, pt.y)).toBe(true);
            existing.push(pt);
        }
    });

    it('все демо-игрушки лежат внутри допустимой кроны', () => {
        for (const ornament of getDemoTreeOrnaments()) {
            expect(serverIsPointInsideTree(ornament.x, ornament.y)).toBe(true);
        }
    });

    it('все 28 пиксельных спрайтов имеют сетку 13x15 и непустые пиксели', () => {
        expect(ORNAMENT_CATALOG.length).toBe(28);
        for (const item of ORNAMENT_CATALOG) {
            const sp = PIXEL_ORNAMENT_SPRITES[item.id];
            expect(sp).toBeDefined();
            expect(sp.width).toBe(SPRITE_W);
            expect(sp.height).toBe(SPRITE_H);
            expect(sp.rows.length).toBe(SPRITE_H);
            for (const row of sp.rows) {
                expect(row.length).toBe(SPRITE_W);
            }
            expect(spriteToRects(item.id).length).toBeGreaterThan(20);
        }
    });

    it('единая пиксельная сцена 540x270 заполняется полностью без дыр', () => {
        const scene = buildUnifiedPixelScene();
        expect(scene.basePixels.length).toBe(SCENE_W * SCENE_H);
        let filled = 0;
        for (let i = 0; i < scene.basePixels.length; i++) {
            if (scene.basePixels[i] !== 0) filled++;
        }
        expect(filled).toBe(SCENE_W * SCENE_H);
        expect(scene.treeBulbs.length).toBeGreaterThan(40);
        expect(scene.fenceBulbs.length).toBeGreaterThan(10);
        expect(scene.chimneys.length).toBe(2);
        expect(scene.lampHeads.length).toBe(2);
    });
});
