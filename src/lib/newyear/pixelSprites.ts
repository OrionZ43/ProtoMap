/**
 * 12 ручных пиксель-арт спрайтов ёлочных игрушек (сетка 13x15 логических пикселей).
 * Используются и на самой ёлке (в единой пиксельной сетке со сценой), и в панели выбора.
 */

import type { TreeOrnamentSkin } from './treeGeometry';

export const SPRITE_W = 13;
export const SPRITE_H = 15;

export interface PixelSprite {
    width: number;
    height: number;
    palette: Record<string, string>;
    rows: readonly string[];
}

const CAP_PALETTE = {
    o: '#0b101a', // тёмный контур
    g: '#b36b18', // тёмное золото
    y: '#ffd95c', // светлое золото
    w: '#ffffff'  // яркий блик
};

export const PIXEL_ORNAMENT_SPRITES: Record<TreeOrnamentSkin, PixelSprite> = {
    ball_ruby: {
        width: 13,
        height: 15,
        palette: {
            ...CAP_PALETTE,
            d: '#690d26',
            m: '#b8183f',
            b: '#f0385d',
            h: '#ff8da1'
        },
        rows: [
            '.....oyo.....',
            '.....o.o.....',
            '....ogygo....',
            '...oodbboo...',
            '..odmbbbhbo..',
            '.odmbwhbbbmo.',
            '.odmbbbhbbmo.',
            '.odmbbybbbmo.',
            '.odmbywybbmo.',
            '.odmbbybbbmo.',
            '.odmmbbbbmdo.',
            '..odmmmbmdo..',
            '...oodddoo...',
            '.....ooo.....',
            '.............'
        ]
    },
    ball_gold: {
        width: 13,
        height: 15,
        palette: {
            ...CAP_PALETTE,
            d: '#7a3f0c',
            m: '#c97616',
            b: '#f7b731',
            h: '#fff099'
        },
        rows: [
            '.....oyo.....',
            '.....o.o.....',
            '....ogygo....',
            '...oodbboo...',
            '..odmbbbhbo..',
            '.odmbwhbbbmo.',
            '.odmbbbhbbmo.',
            '.odwwwwwwwmo.',
            '.odmbbwbbbmo.',
            '.odwwwwwwwmo.',
            '.odmmbbbbmdo.',
            '..odmmmbmdo..',
            '...oodddoo...',
            '.....ooo.....',
            '.............'
        ]
    },
    ball_cyan: {
        width: 13,
        height: 15,
        palette: {
            ...CAP_PALETTE,
            d: '#0d4770',
            m: '#157eb3',
            b: '#33d2f2',
            h: '#b5f6ff'
        },
        rows: [
            '.....oyo.....',
            '.....o.o.....',
            '....ogygo....',
            '...oodbboo...',
            '..odmbbbhbo..',
            '.odmbwhbbbmo.',
            '.odmbhbbhbmo.',
            '.odmhbhbhbmo.',
            '.odmbhbhbbmo.',
            '.odmbbhbbbmo.',
            '.odmmbbbbmdo.',
            '..odmmmbmdo..',
            '...oodddoo...',
            '.....ooo.....',
            '.............'
        ]
    },
    ball_emerald: {
        width: 13,
        height: 15,
        palette: {
            ...CAP_PALETTE,
            d: '#0b4531',
            m: '#147a50',
            b: '#28bd75',
            h: '#94f5bd',
            r: '#ff3b5c'
        },
        rows: [
            '.....oyo.....',
            '.....o.o.....',
            '....ogygo....',
            '...oodbboo...',
            '..odmbbbhbo..',
            '.odmbwhbbbmo.',
            '.odmbbbhbbmo.',
            '.odmbbhbbbmo.',
            '.odmbyrybbmo.',
            '.odmyyyyyymo.',
            '.odmmbbbbmdo.',
            '..odmmmbmdo..',
            '...oodddoo...',
            '.....ooo.....',
            '.............'
        ]
    },
    ball_violet: {
        width: 13,
        height: 15,
        palette: {
            ...CAP_PALETTE,
            d: '#3d156e',
            m: '#6e28b8',
            b: '#a855f7',
            h: '#e9ccff'
        },
        rows: [
            '.....oyo.....',
            '.....o.o.....',
            '....ogygo....',
            '...oodbboo...',
            '..odmbbbhbo..',
            '.odmbwhbbbmo.',
            '.odmbbbybbmo.',
            '.odmybbbbbmo.',
            '.odmbbbbhwmo.',
            '.odmbbwbbbmo.',
            '.odmmbbbbmdo.',
            '..odmmmbmdo..',
            '...oodddoo...',
            '.....ooo.....',
            '.............'
        ]
    },
    star_crystal: {
        width: 13,
        height: 15,
        palette: {
            ...CAP_PALETTE,
            d: '#1b6fa8',
            b: '#5cd6ff',
            h: '#d4f7ff'
        },
        rows: [
            '.....oyo.....',
            '.....o.o.....',
            '.....oho.....',
            '....ohwho....',
            '..o.ohbho.o..',
            '.ohohwbwho.o.',
            'ohwhbwwbhbho.',
            '.ohbwwwwbdho.',
            '..oobwwbdoo..',
            '.o.ohbbdo.o..',
            '..o.obdo.o...',
            '....obdo.....',
            '.....oo......',
            '.............',
            '.............'
        ]
    },
    bell_gold: {
        width: 13,
        height: 15,
        palette: {
            ...CAP_PALETTE,
            d: '#6e3609',
            m: '#c47514',
            b: '#f7c137',
            h: '#fff2a6',
            r: '#e82e52',
            p: '#ff8da1'
        },
        rows: [
            '.....oyo.....',
            '...ooprpoo...',
            '..orprorpro..',
            '...oorrroo...',
            '....ohbbo....',
            '...ohbbbmo...',
            '...ohbbbmo...',
            '..ohbbbbmmo..',
            '..ohbbbbmmo..',
            '.ohbbbbbbmmo.',
            '.ohhhhhbbmmo.',
            '.oodddddddoo.',
            '....ooyoo....',
            '.....ooo.....',
            '.............'
        ]
    },
    candy_cane: {
        width: 13,
        height: 15,
        palette: {
            ...CAP_PALETTE,
            r: '#e82e52',
            p: '#ff8da1',
            c: '#f0f4f8',
            s: '#b6c5d6',
            e: '#28bd75'
        },
        rows: [
            '.....oyo.....',
            '....ooooo....',
            '...orpwcso...',
            '..orpoocpro..',
            '..ocso.orpo..',
            '...oo..ocso..',
            '.....eeorpo..',
            '......eocso..',
            '.......orpo..',
            '.......orpo..',
            '.......ocso..',
            '.......orpo..',
            '.......ocso..',
            '........oo...',
            '.............'
        ]
    },
    snowflake_ice: {
        width: 13,
        height: 15,
        palette: {
            ...CAP_PALETTE,
            d: '#2886bd',
            b: '#7ce2ff',
            h: '#e6fbff'
        },
        rows: [
            '.....oyo.....',
            '.....oho.....',
            '...o.hbh.o...',
            '..obh.b.hbo..',
            '...hbhbhbh...',
            '.oh.bbwbb.ho.',
            'ohbhbwwwbhbho',
            '.oh.bbwbb.ho.',
            '...hbhbhbh...',
            '..obh.b.hbo..',
            '...o.hbh.o...',
            '.....oho.....',
            '......o......',
            '.............',
            '.............'
        ]
    },
    lantern_warm: {
        width: 13,
        height: 15,
        palette: {
            ...CAP_PALETTE,
            k: '#1c2636',
            s: '#4f627d',
            a: '#f59e0b',
            l: '#ffe57a',
            f: '#fffbeb',
            n: '#d7eefc'
        },
        rows: [
            '.....oyo.....',
            '....onkno....',
            '...onnnkko...',
            '..okkkkkkko..',
            '..okalllako..',
            '..okalflako..',
            '..okafwfako..',
            '..okalflako..',
            '..okalllako..',
            '..okaaafako..',
            '..okkkkkkko..',
            '...ossssso...',
            '....ooooo....',
            '.............',
            '.............'
        ]
    },
    advent_comet: {
        width: 13,
        height: 15,
        palette: {
            ...CAP_PALETTE,
            c: '#38bdf8',
            l: '#a8ebff',
            a: '#f59e0b'
        },
        rows: [
            '.....oyo.....',
            '........o....',
            '.......oyo...',
            '.....ooywyo..',
            '....ocywwyyo.',
            '...oclwwyyo..',
            '..ocllwyyo...',
            '.ocllcoyao...',
            '.occc.o.o....',
            'oclo.........',
            'oco..l.......',
            '.o...........',
            '.............',
            '.............',
            '.............'
        ]
    },
    advent_aurora_orb: {
        width: 13,
        height: 15,
        palette: {
            ...CAP_PALETTE,
            d: '#1c184d',
            v: '#8b46e8',
            c: '#22d3ee',
            e: '#34d399',
            h: '#d9fff2'
        },
        rows: [
            '.....oyo.....',
            '.....o.o.....',
            '....ogygo....',
            '...oodeeoo...',
            '..odeeehceo..',
            '.odewceecvdo.',
            '.odcceeecvdo.',
            '.odcccevvvdo.',
            '.odvcccecvdo.',
            '.odvvcccevdo.',
            '.odddvvccddo.',
            '..odddvvddo..',
            '...oodddoo...',
            '.....ooo.....',
            '.............'
        ]
    },
    gingerbread: {
        width: 13,
        height: 15,
        palette: {
            ...CAP_PALETTE,
            d: '#753912',
            m: '#b86228',
            b: '#de8745',
            r: '#ef4444',
            e: '#22c55e'
        },
        rows: [
            '.....oyo.....',
            '....ooooo....',
            '...obbbmbo...',
            '...obwbmwo...',
            '...obbbmbo...',
            '.oooodmdoooo.',
            'owbbbmrbmbbwo',
            '.ooobbmbbboo.',
            '...obbebmo...',
            '...obbbmbo...',
            '..obbbobmbo..',
            '..owwo.owwo..',
            '..oddo.oddo..',
            '...oo...oo...',
            '.............'
        ]
    },
    mitten_red: {
        width: 13,
        height: 15,
        palette: {
            ...CAP_PALETTE,
            d: '#7f1428',
            m: '#c81e3f',
            b: '#f43f5e',
            c: '#e2ecf7',
            s: '#94b0cf'
        },
        rows: [
            '.....oyo.....',
            '...ooooooo...',
            '..ocwwwwwco..',
            '..osccccsso..',
            '...obbbmbo...',
            '..obbbwbmbo..',
            '.ooobwbbmbo..',
            'obboobbbmbo..',
            'obmbbbbbmbo..',
            '.oobbbwbmbo..',
            '..obbbbbmdo..',
            '..ommmmmmdo..',
            '...odddddo...',
            '....ooooo....',
            '.............'
        ]
    },
    snowman_mini: {
        width: 13,
        height: 15,
        palette: {
            ...CAP_PALETTE,
            k: '#1e293b',
            r: '#ef4444',
            n: '#f97316',
            s: '#9dc2e6',
            c: '#e6f4ff'
        },
        rows: [
            '....okoko....',
            '....okoko....',
            '....ororo....',
            '...okkkkko...',
            '...occcsco...',
            '...ococono...',
            '...occcsco...',
            '...orrrrro...',
            '..occcrrcso..',
            '.occcocccrso.',
            '.occcccccsso.',
            '.occcocccsso.',
            '..ossssssso..',
            '...ooooooo...',
            '.............'
        ]
    },
    visor_proto: {
        width: 13,
        height: 15,
        palette: {
            ...CAP_PALETTE,
            r: '#e11d48',
            p: '#fb7185',
            k: '#0f172a',
            s: '#334155',
            c: '#22d3ee',
            h: '#a5f3fc'
        },
        rows: [
            '......oo.....',
            '.....orrwo...',
            '....orproo...',
            '...owwwwwwo..',
            '..oossssssoo.',
            '.oskkkkkkkko.',
            '.okkhkkkhkko.',
            '.okckckckcko.',
            '.okkkkkkkkko.',
            '.okkckkkckko.',
            '.oskkccckkso.',
            '..oskkkkkso..',
            '...ooyyyoo...',
            '.....ooo.....',
            '.............'
        ]
    },
    advent_crown_2027: {
        width: 13,
        height: 15,
        palette: {
            ...CAP_PALETTE,
            d: '#854d0e',
            m: '#d97706',
            b: '#facc15',
            h: '#fef9c3',
            r: '#ef4444',
            c: '#22d3ee',
            e: '#22c55e'
        },
        rows: [
            '......w......',
            '.....oyo.....',
            '.o...oho...o.',
            'oyo.oyhyo.oyo',
            'obooobhbooojo'.replace('j', 'b'),
            'obbobhhbbobbo',
            'obbbhbbbhbbbo',
            'obbrbbcbbeмbo'.replace('м', 'm'),
            'obbbbhhbbbbmo',
            'ombbbbbbbbmdo',
            '.oodddddddoo.',
            '.oohyyyyydoo.',
            '..ooooooooo..',
            '.............',
            '.............'
        ]
    },
    pine_cone: {
        width: 13,
        height: 15,
        palette: {
            ...CAP_PALETTE,
            d: '#3d2010',
            m: '#6e3a1d',
            b: '#9c5a2d',
            s: '#dceeff',
            e: '#1f7a46'
        },
        rows: [
            '.....oyo.....',
            '...eeo.oee...',
            '..eeooooeee..',
            '...oosbsoo...',
            '..osbbdbbso..',
            '.odmbdbdbmdo.',
            '.obdbmbbdbmo.',
            '.odmbdbdbmdo.',
            '.obdbmbbdbmo.',
            '..odmbdbmdo..',
            '..obdbmbdmo..',
            '...odmbmdo...',
            '....odddo....',
            '.....ooo.....',
            '.............'
        ]
    },
    tangerine: {
        width: 13,
        height: 15,
        palette: {
            ...CAP_PALETTE,
            d: '#9a3412',
            m: '#ea580c',
            b: '#fb923c',
            h: '#fed7aa',
            e: '#16a34a',
            l: '#4ade80'
        },
        rows: [
            '.....oyo.....',
            '.....o.oee...',
            '....oeelleo..',
            '...ooodooo...',
            '..odmbbbhbo..',
            '.odmbwhbbbmo.',
            '.odmbbbbbbmo.',
            '.odmbbbhbbmo.',
            '.odmbbbbbbmo.',
            '.odmmbbbbmdo.',
            '..odmmmmmdo..',
            '...oodddoo...',
            '.....ooo.....',
            '.............',
            '.............'
        ]
    },
    sock_festive: {
        width: 13,
        height: 15,
        palette: {
            ...CAP_PALETTE,
            d: '#7f1428',
            m: '#dc2626',
            b: '#f87171',
            c: '#f1f5f9',
            s: '#94b0cf'
        },
        rows: [
            '.....oyo.....',
            '....oooooo...',
            '...ocwwwwco..',
            '...osccccso..',
            '....obbmbo...',
            '....obbmbo...',
            '....obbmbo...',
            '...oobbmbo...',
            '..obbbbmbo...',
            '.obbbbbbmdo..',
            '.ocmbbbbmdo..',
            '.occmbbmdoo..',
            '..ooodddoo...',
            '.....ooo.....',
            '.............'
        ]
    },
    gift_mini: {
        width: 13,
        height: 15,
        palette: {
            ...CAP_PALETTE,
            d: '#7f1d1d',
            m: '#dc2626',
            b: '#f87171'
        },
        rows: [
            '.....oyo.....',
            '...ooyyyoo...',
            '..oywyyywyo..',
            '.ooodyyydooo.',
            '.obbbwywbbbo.',
            '.oooodydoooo.',
            '..ombwywbmo..',
            '..ombwywbmo..',
            '..oyyyyyyyo..',
            '..ombwywbmo..',
            '..omdwywdmo..',
            '..oodddydoo..',
            '...ooooooo...',
            '.............',
            '.............'
        ]
    },
    candle_warm: {
        width: 13,
        height: 15,
        palette: {
            ...CAP_PALETTE,
            a: '#f59e0b',
            c: '#fef3c7',
            s: '#d6c39c',
            r: '#ef4444',
            e: '#16a34a'
        },
        rows: [
            '......o......',
            '.....oyo.....',
            '....oywyo....',
            '....oayao....',
            '.....ooo.....',
            '....occso....',
            '....occso....',
            '....occso....',
            '....occso....',
            '...eoccsoe...',
            '..eeorcroee..',
            '..oooyyyooo..',
            '...ogggggo...',
            '....ooooo....',
            '.............'
        ]
    },
    acorn_gold: {
        width: 13,
        height: 15,
        palette: {
            ...CAP_PALETTE,
            k: '#451a03',
            t: '#78350f',
            d: '#92400e',
            m: '#d97706',
            b: '#facc15',
            h: '#fef9c3'
        },
        rows: [
            '.....oyo.....',
            '.....oko.....',
            '...ooktkoo...',
            '..oktktktko..',
            '.oktktktktko.',
            '.ooooooooooo.',
            '..odmbhbbmo..',
            '..odmwhbbmo..',
            '..odmbbbbmo..',
            '...odmbmdo...',
            '...odmbmdo...',
            '....odddo....',
            '.....odo.....',
            '......o......',
            '.............'
        ]
    },
    snow_globe: {
        width: 13,
        height: 15,
        palette: {
            ...CAP_PALETTE,
            k: '#1e293b',
            n: '#0f294a',
            c: '#7dd3fc',
            e: '#22c55e',
            s: '#e0f2fe',
            t: '#78350f'
        },
        rows: [
            '.....oyo.....',
            '...oocccoo...',
            '..ocwnnnnco..',
            '.ocwnnwnnnco.',
            '.ocnnnenncno.',
            '.ocnneeennno.',
            '.ocneeeewnno.',
            '.ocnneeennno.',
            '.ocssstsssco.',
            '..ossssssso..',
            '..ooooooooo..',
            '..oyyyyyyyo..',
            '..otttttdto..'.replace('d', 't'),
            '...ooooooo...',
            '.............'
        ]
    },
    cup_cocoa: {
        width: 13,
        height: 15,
        palette: {
            ...CAP_PALETTE,
            d: '#7f1428',
            m: '#dc2626',
            b: '#f87171',
            k: '#451a03',
            c: '#f8fafc',
            s: '#cbd5e1'
        },
        rows: [
            '....s...s....',
            '...s...s.....',
            '....s...s....',
            '..oooooooo...',
            '.okwkwkwkko..',
            '.ooooooooooo.',
            '.obbbbbbmdoo.',
            '.obwwbbbmoko.',
            '.obbbwbbmoko.',
            '.obbbbbbmdoo.',
            '.ommmmmmmdo..',
            '..oodddddoo..',
            '...ooooooo...',
            '.............',
            '.............'
        ]
    },
    reindeer_plush: {
        width: 13,
        height: 15,
        palette: {
            ...CAP_PALETTE,
            a: '#92400e',
            d: '#5c2e12',
            m: '#a15628',
            b: '#d6894b',
            c: '#f3d2a8',
            r: '#ef4444'
        },
        rows: [
            '.o.o.oyo.o.o.',
            '.oao..o..oao.',
            '..oaoooooao..',
            '..obbbbbbbo..',
            '.oobbbbbmboo.',
            '..obobbbobo..',
            '..obbcccbmo..',
            '..obbcrcbmo..',
            '...obcccmdo..',
            '...orrrrro...',
            '..obbcccbmo..',
            '..ombcccbdo..',
            '...oodddoo...',
            '....ooooo....',
            '.............'
        ]
    },
    ram_festive: {
        width: 13,
        height: 15,
        palette: {
            ...CAP_PALETTE,
            d: '#064e3b',
            m: '#059669',
            b: '#34d399',
            k: '#0f172a',
            r: '#ef4444',
            p: '#fca5a5'
        },
        rows: [
            '.....oyo.....',
            '...oorrroo...',
            '..orprorpro..',
            '...oorrroo...',
            '.ooooooooooo.',
            '.obmrbmrbmbo.',
            '.omkrmkrmkmo.',
            '.omkrmkrmkmo.',
            '.obmrbmrbmbo.',
            '.oddrdddrddo.',
            '.oyyoyyyoyyo.',
            '..ooooooooo..',
            '.............',
            '.............',
            '.............'
        ]
    },
    fox_plush: {
        width: 13,
        height: 15,
        palette: {
            ...CAP_PALETTE,
            d: '#9a3412',
            m: '#ea580c',
            b: '#fb923c',
            c: '#f8fafc',
            s: '#cbd5e1',
            r: '#22d3ee'
        },
        rows: [
            '.oo..oyo..oo.',
            '.obo..o..obo.',
            '.obbooooobbo.',
            '.obbbbbbbbbo.',
            '.obobbbbbobo.',
            '.ocbbbbbbbco.',
            '.occcoboccco.',
            '..occcsccco..',
            '...orrrrro...',
            '..obccrccbo..',
            '..omcccccdo..',
            '...ossssso...',
            '....ooooo....',
            '.............',
            '.............'
        ]
    }
};

/**
 * Превращает пиксельный спрайт в компактный crisp-SVG data URI (или массив <rect>),
 * чтобы идеально рендериться в кнопках выбора и на карточке без замыливания.
 */
export function spriteToRects(
    skin: TreeOrnamentSkin
): Array<{ x: number; y: number; fill: string }> {
    const sprite = PIXEL_ORNAMENT_SPRITES[skin] ?? PIXEL_ORNAMENT_SPRITES.ball_ruby;
    const rects: Array<{ x: number; y: number; fill: string }> = [];
    for (let y = 0; y < sprite.rows.length; y++) {
        const row = sprite.rows[y];
        for (let x = 0; x < row.length; x++) {
            const ch = row[x];
            if (ch === '.') continue;
            const fill = sprite.palette[ch];
            if (fill) rects.push({ x, y, fill });
        }
    }
    return rects;
}
