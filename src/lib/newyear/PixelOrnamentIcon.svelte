<script lang="ts">
    import { spriteToRects, SPRITE_H, SPRITE_W } from './pixelSprites';
    import type { TreeOrnamentSkin } from './treeGeometry';

    export let skin: TreeOrnamentSkin = 'ball_ruby';
    export let size = 34;

    $: rects = spriteToRects(skin);
</script>

<svg
    width={size}
    height={Math.round((size * SPRITE_H) / SPRITE_W)}
    viewBox="0 0 {SPRITE_W} {SPRITE_H}"
    shape-rendering="crispEdges"
    class="pixel-orn-icon"
    aria-hidden="true"
>
    {#each rects as r}
        <rect x={r.x} y={r.y} width="1" height="1" fill={r.fill} />
    {/each}
</svg>

<style>
    .pixel-orn-icon {
        display: block;
        image-rendering: pixelated;
        image-rendering: crisp-edges;
        flex-shrink: 0;
    }
</style>
