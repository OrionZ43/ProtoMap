<script context="module" lang="ts">
    export type PixelIconName =
        | 'star'
        | 'music_on'
        | 'music_off'
        | 'next'
        | 'tag'
        | 'users'
        | 'ornament'
        | 'dice'
        | 'lock'
        | 'close'
        | 'search'
        | 'gift'
        | 'arrow_down'
        | 'check'
        | 'coin'
        | 'shard';
</script>

<script lang="ts">
    export let name: PixelIconName;
    export let size = 16;

    interface IconGrid {
        w: number;
        h: number;
        rows: string[];
        pal: Record<string, string>;
    }

    const ICONS: Record<PixelIconName, IconGrid> = {
        star: {
            w: 9,
            h: 9,
            pal: { w: '#fffdf0', y: '#fde047', g: '#d97706' },
            rows: [
                '....y....',
                '....w....',
                '...ywy...',
                '.gywwwyg.',
                'ywwwwwwwy',
                '.gywwwyg.',
                '...ygy...',
                '...g.g...',
                '.........'
            ]
        },
        music_on: {
            w: 11,
            h: 11,
            pal: { c: '#fde047', h: '#fffbeb', d: '#b45309' },
            rows: [
                '....ccccccc',
                '....chhhhhc',
                '....c.....c',
                '....c.....c',
                '....c.....c',
                '..ccc...ccc',
                '.chhc..chhc',
                '.ccdc..ccdc',
                '..dd....dd.',
                '...........',
                '...........'
            ]
        },
        music_off: {
            w: 11,
            h: 11,
            pal: { c: '#64748b', r: '#ef4444' },
            rows: [
                'r...ccccccc',
                '.r..c.....c',
                '..r.c.....c',
                '...rc.....c',
                '....r.....c',
                '..cccr..ccc',
                '.ccc..rccc.',
                '.ccc...rcc.',
                '........r..',
                '.........r.',
                '...........'
            ]
        },
        next: {
            w: 9,
            h: 9,
            pal: { c: 'currentColor' },
            rows: [
                '.........',
                '.c.....c.',
                '.cc....c.',
                '.ccc...c.',
                '.cccc..c.',
                '.ccc...c.',
                '.cc....c.',
                '.c.....c.',
                '.........'
            ]
        },
        tag: {
            w: 11,
            h: 11,
            pal: { c: 'currentColor' },
            rows: [
                '...........',
                '.ccccc.....',
                '.c...cc....',
                '.c.c..cc...',
                '.c.....cc..',
                '..cc....cc.',
                '...cc...c..',
                '....cc.c...',
                '.....cc....',
                '...........',
                '...........'
            ]
        },
        users: {
            w: 11,
            h: 11,
            pal: { c: 'currentColor' },
            rows: [
                '...........',
                '..cc...cc..',
                '..cc...cc..',
                '...........',
                '.cccc.cccc.',
                'c....c....c',
                'c....c....c',
                'c....c....c',
                '...........',
                '...........',
                '...........'
            ]
        },
        ornament: {
            w: 11,
            h: 11,
            pal: { o: '#1f1209', g: '#fde047', r: '#ef4444', h: '#fecaca' },
            rows: [
                '....ggg....',
                '....ggg....',
                '...ooooo...',
                '..orrrrro..',
                '.orhhrrrro.',
                '.orhrrrrro.',
                '.orrrrrrro.',
                '.orrrrrrro.',
                '..orrrrro..',
                '...ooooo...',
                '...........'
            ]
        },
        dice: {
            w: 11,
            h: 11,
            pal: { c: 'currentColor' },
            rows: [
                '...........',
                '.ccccccccc.',
                '.c.......c.',
                '.c.c...c.c.',
                '.c.......c.',
                '.c...c...c.',
                '.c.......c.',
                '.c.c...c.c.',
                '.c.......c.',
                '.ccccccccc.',
                '...........'
            ]
        },
        lock: {
            w: 9,
            h: 11,
            pal: { c: '#94a3b8', d: '#475569' },
            rows: [
                '..ccccc..',
                '.c.....c.',
                '.c.....c.',
                '.c.....c.',
                'ccccccccc',
                'cdddddc.c',
                'cddcddc.c',
                'cdddddc.c',
                'cdddddc.c',
                'ccccccccc',
                '.........'
            ]
        },
        close: {
            w: 9,
            h: 9,
            pal: { c: 'currentColor' },
            rows: [
                '.........',
                '.cc...cc.',
                '..cc.cc..',
                '...ccc...',
                '....c....',
                '...ccc...',
                '..cc.cc..',
                '.cc...cc.',
                '.........'
            ]
        },
        search: {
            w: 11,
            h: 11,
            pal: { c: 'currentColor' },
            rows: [
                '...........',
                '..cccc.....',
                '.c....c....',
                '.c....c....',
                '.c....c....',
                '..cccc.....',
                '......cc...',
                '.......cc..',
                '........cc.',
                '...........',
                '...........'
            ]
        },
        gift: {
            w: 11,
            h: 11,
            pal: { o: '#160d07', r: '#dc2626', h: '#f87171', y: '#facc15', w: '#fef08a' },
            rows: [
                '..yy...yy..',
                '.ywwy.ywwy.',
                '..ooyyyoo..',
                '.orrrwrrro.',
                '.ohhhwhhho.',
                '.ooooyoooo.',
                '..orryrro..',
                '..orryrro..',
                '..orryrro..',
                '..ooooooo..',
                '...........'
            ]
        },
        arrow_down: {
            w: 9,
            h: 9,
            pal: { c: 'currentColor' },
            rows: [
                '.........',
                '...ccc...',
                '...ccc...',
                '...ccc...',
                '.ccccccc.',
                '..ccccc..',
                '...ccc...',
                '....c....',
                '.........'
            ]
        },
        check: {
            w: 11,
            h: 11,
            pal: { c: '#4ade80' },
            rows: [
                '...........',
                '.........c.',
                '........cc.',
                '.......cc..',
                '.c....cc...',
                '.cc..cc....',
                '..cccc.....',
                '...cc......',
                '...........',
                '...........',
                '...........'
            ]
        },
        coin: {
            w: 11,
            h: 11,
            pal: { o: '#451a03', d: '#b45309', y: '#facc15', w: '#fef9c3' },
            rows: [
                '...ooooo...',
                '..oyyyyyo..',
                '.oywwyyydo.',
                '.oywywyyyo.',
                '.oywyyydyo.',
                '.oywyyydyo.',
                '.oyywwydyo.',
                '.oyyyyddyo.',
                '..odddddo..',
                '...ooooo...',
                '...........'
            ]
        },
        shard: {
            w: 11,
            h: 11,
            pal: { o: '#082f49', d: '#0284c7', c: '#38bdf8', w: '#e0f2fe' },
            rows: [
                '.....o.....',
                '....owo....',
                '...owcwo...',
                '..owccddo..',
                '.owcccdddo.',
                '.owcccdddo.',
                '..occcddo..',
                '...ocddo...',
                '....odo....',
                '.....o.....',
                '...........'
            ]
        }
    };

    $: icon = ICONS[name];
</script>

<svg
    width={size}
    height={Math.round((size * icon.h) / icon.w)}
    viewBox="0 0 {icon.w} {icon.h}"
    shape-rendering="crispEdges"
    class="px-icon"
    aria-hidden="true"
>
    {#each icon.rows as row, y}
        {#each row.split('') as ch, x}
            {#if ch !== '.' && icon.pal[ch]}
                <rect x={x} y={y} width="1" height="1" fill={icon.pal[ch]} />
            {/if}
        {/each}
    {/each}
</svg>

<style>
    .px-icon {
        display: block;
        image-rendering: pixelated;
        image-rendering: crisp-edges;
        flex-shrink: 0;
    }
</style>
