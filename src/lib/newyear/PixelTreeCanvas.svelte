<script lang="ts">
    import { createEventDispatcher, onMount } from 'svelte';
    import { t } from 'svelte-i18n';
    import PixelOrnamentIcon from './PixelOrnamentIcon.svelte';
    import PixelUiIcon from './PixelUiIcon.svelte';
    import { portal } from './portal';
    import { PIXEL_ORNAMENT_SPRITES, SPRITE_H, SPRITE_W } from './pixelSprites';
    import {
        buildUnifiedPixelScene,
        ornPctToSceneGrid,
        SCENE_H,
        SCENE_W,
        sceneGridToOrnPct,
        type UnifiedPixelSceneData
    } from './pixelUnifiedScene';
    import {
        clampPointToTree,
        ORNAMENT_BY_ID,
        RARITY_STYLE,
        type TreeOrnament,
        type TreeOrnamentSkin
    } from './treeGeometry';

    export let ornaments: TreeOrnament[] = [];
    export let selectedUid: string | null = null;
    export let myUid: string | null = null;
    export let isAdmin = false;
    export let isLoggedIn = false;
    export let showLabels = false;
    export let placingMode = false;
    export let draftX = 50;
    export let draftY = 48;
    export let draftSkin: TreeOrnamentSkin = 'ball_ruby';

    const dispatch = createEventDispatcher<{
        select: TreeOrnament | null;
        pickPoint: { x: number; y: number };
        editMine: void;
        removeOrnament: TreeOrnament;
        reportOrnament: TreeOrnament;
    }>();

    let viewportEl: HTMLDivElement | null = null;
    let canvasEl: HTMLCanvasElement | null = null;
    let sceneData: UnifiedPixelSceneData | null = null;
    let baseImgData: ImageData | null = null;
    let hoveredUid: string | null = null;
    let animTick = 0;

    // Точные размеры фрейма сцены (сохраняет 1:1 квадратные пиксели без искажений на любом экране!)
    let frameW = 1440;
    let frameH = 720;
    let isCompactViewport = false;

    $: selectedOrnament = selectedUid
        ? ornaments.find((o) => o.uid === selectedUid) ?? null
        : null;

    function updateFrameSize() {
        if (!viewportEl) return;
        const cw = viewportEl.clientWidth || 1440;
        const ch = viewportEl.clientHeight || 820;
        isCompactViewport = window.innerWidth <= 780;

        if (cw < 760) {
            // На мобильных фокусируем камеру строго на ёлке + подарках (212px ширины кроны с полями),
            // сохраняя квадратные пиксели и оставляя всю ёлку от звезды до подарков полностью видимой
            const scale = Math.min(cw / 206, ch / SCENE_H);
            frameW = Math.round(SCENE_W * scale);
            frameH = Math.round(SCENE_H * scale);
        } else {
            // На десктопе заполняем всё окно от края до края, сохраняя соотношение 2:1 (540x270)
            const scale = Math.max(ch / SCENE_H, cw / SCENE_W);
            frameW = Math.round(SCENE_W * scale);
            frameH = Math.round(SCENE_H * scale);
        }
    }

    function drawSprite(
        ctx: CanvasRenderingContext2D,
        skin: TreeOrnamentSkin,
        centerX: number,
        hookY: number,
        highlightColor: string | null = null
    ) {
        const sp = PIXEL_ORNAMENT_SPRITES[skin] ?? PIXEL_ORNAMENT_SPRITES.ball_ruby;
        const ox = Math.round(centerX - sp.width / 2);
        const oy = Math.round(hookY - 4);

        if (highlightColor) {
            ctx.fillStyle = highlightColor;
            ctx.fillRect(ox - 1, oy - 1, sp.width + 2, 1);
            ctx.fillRect(ox - 1, oy + sp.height, sp.width + 2, 1);
            ctx.fillRect(ox - 1, oy, 1, sp.height);
            ctx.fillRect(ox + sp.width, oy, 1, sp.height);
        }

        for (let ry = 0; ry < sp.rows.length; ry++) {
            const row = sp.rows[ry];
            for (let rx = 0; rx < row.length; rx++) {
                const ch = row[rx];
                if (ch === '.') continue;
                const fill = sp.palette[ch];
                if (fill) {
                    ctx.fillStyle = fill;
                    ctx.fillRect(ox + rx, oy + ry, 1, 1);
                }
            }
        }
    }

    function renderFrame(dtSec = 0) {
        if (!canvasEl || !sceneData || !baseImgData) return;
        const ctx = canvasEl.getContext('2d');
        if (!ctx) return;

        ctx.putImageData(baseImgData, 0, 0);

        const frame = Math.floor(animTick);
        const phase4 = frame % 4;

        // 1. Северное сияние в верхней части неба (пиксельные вертикальные ленты)
        for (let x = 18; x < SCENE_W - 40; x += 2) {
            const wave =
                Math.sin(x * 0.022 + animTick * 0.14) * 11 +
                Math.cos(x * 0.012 - animTick * 0.09) * 6;
            const bandY = Math.round(30 + wave);
            const strength = Math.sin((x / SCENE_W) * Math.PI);
            if (strength < 0.22) continue;

            const h = Math.round(9 + strength * 12);
            for (let dy = 0; dy < h; dy++) {
                if (((x >> 1) + dy + (frame >> 1)) % 2 !== 0) continue;
                const y = bandY + dy;
                // Не залезаем поверх кроны главной ёлки
                if (Math.abs(x - 270) < Math.max(0, (y - 24) * 0.48) && y > 24) continue;
                const tFrac = dy / h;
                ctx.fillStyle =
                    tFrac < 0.35
                        ? 'rgba(139, 92, 246, 0.24)'
                        : tFrac < 0.78
                            ? 'rgba(45, 212, 191, 0.28)'
                            : 'rgba(110, 231, 183, 0.34)';
                ctx.fillRect(x, y, 1, 1);
            }
        }

        // 2. Мерцающие звёзды
        for (const st of sceneData.stars) {
            const cycle = (frame + st.phase) % 12;
            if (cycle === 0) continue;
            ctx.fillStyle = st.color;
            ctx.fillRect(st.x, st.y, 1, 1);
            if (st.cross && cycle >= 4 && cycle <= 7) {
                ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
                ctx.fillRect(st.x - 1, st.y, 1, 1);
                ctx.fillRect(st.x + 1, st.y, 1, 1);
                ctx.fillRect(st.x, st.y - 1, 1, 1);
                ctx.fillRect(st.x, st.y + 1, 1, 1);
            }
        }

        // 3. Редкие праздничные пиксельные фейерверки в небе
        const dirs = [
            [1, 0], [-1, 0], [0, 1], [0, -1],
            [0.72, 0.72], [-0.72, 0.72], [0.72, -0.72], [-0.72, -0.72]
        ];
        for (const fw of sceneData.fireworks) {
            const age = (frame + fw.offset) % fw.cycleLen;
            if (age >= 10) continue;
            if (age === 0) {
                ctx.fillStyle = '#ffffff';
                ctx.fillRect(fw.cx, fw.cy, 2, 2);
            } else {
                const r = age * 1.9;
                const drop = age > 4 ? (age - 4) * 0.9 : 0;
                for (let i = 0; i < dirs.length; i++) {
                    const [dx, dy] = dirs[i];
                    const sx = Math.round(fw.cx + dx * r);
                    const sy = Math.round(fw.cy + dy * r + drop);
                    if (age <= 4) {
                        ctx.fillStyle = i % 2 === 0 ? fw.highlight : fw.color;
                        ctx.fillRect(sx, sy, 1, 1);
                    } else if (age <= 8 && (i + age) % 2 === 0) {
                        ctx.fillStyle = fw.color;
                        ctx.fillRect(sx, sy, 1, 1);
                    } else if (age === 9 && i % 3 === 0) {
                        ctx.fillStyle = fw.color;
                        ctx.fillRect(sx, sy, 1, 1);
                    }
                }
            }
        }

        // 4. Поднимающийся дым из труб домиков
        for (let ci = 0; ci < sceneData.chimneys.length; ci++) {
            const ch = sceneData.chimneys[ci];
            for (let p = 0; p < 5; p++) {
                const life = ((frame + p * 4 + ci * 3) % 20) / 20;
                const sx = Math.round(ch.x + Math.sin(life * 5 + ci) * 2.5 + life * 6);
                const sy = Math.round(ch.y - life * 22);
                const size = life < 0.45 ? 2 : 3;
                ctx.fillStyle =
                    life < 0.35
                        ? 'rgba(203, 223, 240, 0.72)'
                        : life < 0.72
                            ? 'rgba(148, 179, 209, 0.44)'
                            : 'rgba(110, 142, 178, 0.22)';
                ctx.fillRect(sx, sy, size, size - 1);
            }
        }

        // 5. Тёплое мерцание окон, фонарей и шарфика снеговика
        if (phase4 === 1 || phase4 === 3) {
            ctx.fillStyle = 'rgba(255, 251, 210, 0.35)';
            for (const w of sceneData.cabinWindows) {
                ctx.fillRect(w.x + 1, w.y + 1, 1, 1);
                ctx.fillRect(w.x + 5, w.y + 5, 1, 1);
            }
        }
        for (const lamp of sceneData.lampHeads) {
            ctx.fillStyle = phase4 % 2 === 0 ? '#ffffff' : '#fef08a';
            ctx.fillRect(lamp.x, lamp.y, 1, 2);
        }
        const tip = sceneData.snowmanScarfTip;
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(tip.x, tip.y + (phase4 % 2), 3, 1);
        ctx.fillStyle = '#f87171';
        ctx.fillRect(tip.x + 3, tip.y + (phase4 % 2) + 1, 2, 1);

        // 6. Фоновые снежинки (за гирляндами и игрушками)
        for (const fl of sceneData.snowflakes) {
            if (dtSec > 0) {
                fl.y = (fl.y + fl.speed * dtSec) % SCENE_H;
                fl.x = (fl.x + fl.drift * dtSec + SCENE_W) % SCENE_W;
            }
            if (!fl.foreground) {
                ctx.fillStyle = fl.bright ? '#eff8ff' : '#85afd8';
                ctx.fillRect(Math.round(fl.x), Math.round(fl.y), 1, 1);
            }
        }

        // 7. Мигающие гирлянды на заборе и на главной ёлке
        const drawBulbs = (list: UnifiedPixelSceneData['treeBulbs']) => {
            for (const b of list) {
                const bright = (b.group + phase4) % 2 === 0;
                if (bright) {
                    ctx.fillStyle = b.glow;
                    ctx.fillRect(b.x - 1, b.y, 3, 1);
                    ctx.fillRect(b.x, b.y - 1, 1, 3);
                    ctx.fillStyle = '#ffffff';
                    ctx.fillRect(b.x, b.y, 1, 1);
                } else {
                    ctx.fillStyle = b.glow;
                    ctx.fillRect(b.x, b.y, 1, 1);
                }
            }
        };
        drawBulbs(sceneData.fenceBulbs);
        drawBulbs(sceneData.treeBulbs);

        // 8. Искры звезды и пламя напольного фонарика
        ctx.fillStyle = '#fffdf0';
        for (const sp of sceneData.starSparkles) {
            if ((sp.group + phase4) % 3 === 0) ctx.fillRect(sp.x, sp.y, 1, 1);
        }
        const lf = sceneData.snowLanternFlame;
        ctx.fillStyle = phase4 % 2 === 0 ? '#ffffff' : '#fef08a';
        ctx.fillRect(lf.x, lf.y - (phase4 % 2), 1, 2);

        // 9. Все игрушки сообщества СТРОГО в той же единой пиксельной сетке 540x270!
        for (const orn of ornaments) {
            if (placingMode && orn.uid === myUid) continue;
            const { gx, gy } = ornPctToSceneGrid(orn.x, orn.y);
            const isSel = selectedUid === orn.uid;
            const isHov = hoveredUid === orn.uid;
            const isMine = myUid === orn.uid;
            const hi = isSel ? '#facc15' : isHov ? '#ffffff' : isMine ? '#38bdf8' : null;
            drawSprite(ctx, orn.skin, gx, gy, hi);
        }

        // 10. Превью размещаемой игрушки (мигающий пиксельный прицел)
        if (placingMode) {
            const { gx, gy } = ornPctToSceneGrid(draftX, draftY);
            const blink = phase4 % 2 === 0 ? '#facc15' : '#38bdf8';
            drawSprite(ctx, draftSkin, gx, gy, blink);
        }

        // 11. Снежинки переднего плана
        for (const fl of sceneData.snowflakes) {
            if (fl.foreground) {
                ctx.fillStyle = '#ffffff';
                ctx.fillRect(Math.round(fl.x), Math.round(fl.y), 1, 1);
            }
        }
    }

    $: if (canvasEl && sceneData && baseImgData) {
        void ornaments;
        void selectedUid;
        void hoveredUid;
        void placingMode;
        void draftX;
        void draftY;
        void draftSkin;
        renderFrame(0);
    }

    onMount(() => {
        if (!canvasEl) return;
        const ctx = canvasEl.getContext('2d');
        if (!ctx) return;

        updateFrameSize();
        const ro = new ResizeObserver(() => updateFrameSize());
        if (viewportEl) ro.observe(viewportEl);

        sceneData = buildUnifiedPixelScene();
        baseImgData = ctx.createImageData(SCENE_W, SCENE_H);
        new Uint32Array(baseImgData.data.buffer).set(sceneData.basePixels);
        renderFrame(0);

        const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
        if (reducedMotion) {
            return () => ro.disconnect();
        }

        let rafId = 0;
        let lastTime = performance.now();
        let acc = 0;
        const step = (now: number) => {
            const dt = Math.min(0.2, (now - lastTime) / 1000);
            lastTime = now;
            acc += dt;
            if (acc >= 0.14) {
                animTick += acc * 1.4;
                renderFrame(acc);
                acc = 0;
            }
            rafId = requestAnimationFrame(step);
        };
        rafId = requestAnimationFrame(step);
        return () => {
            cancelAnimationFrame(rafId);
            ro.disconnect();
        };
    });

    function findNearestOrnament(px: number, py: number, maxDist: number): TreeOrnament | null {
        let best: TreeOrnament | null = null;
        let bestDistSq = maxDist * maxDist;
        for (const orn of ornaments) {
            if (placingMode && orn.uid === myUid) continue;
            const { gx, gy } = ornPctToSceneGrid(orn.x, orn.y);
            // Центр спрайта игрушки немного ниже точки крючка (gy - 4 + SPRITE_H / 2 ≈ gy + 3.5)
            const cy = gy + 3.5;
            const dx = px - gx;
            const dy = py - cy;
            const d2 = dx * dx + dy * dy;
            if (d2 <= bestDistSq) {
                bestDistSq = d2;
                best = orn;
            }
        }
        return best;
    }

    function handleCanvasClick(event: MouseEvent) {
        if (!canvasEl) return;
        const rect = canvasEl.getBoundingClientRect();
        const px = ((event.clientX - rect.left) / rect.width) * SCENE_W;
        const py = ((event.clientY - rect.top) / rect.height) * SCENE_H;

        if (placingMode) {
            const pct = sceneGridToOrnPct(px, py);
            dispatch('pickPoint', clampPointToTree(pct.x, pct.y));
            return;
        }

        // Щедрый радиус тапа по ближайшей игрушке (особенно важно на сенсорных экранах,
        // где палец может лечь на пару пикселей мимо 13x15 спрайта!)
        const hitRadius = isCompactViewport ? 16 : 11;
        const nearest = findNearestOrnament(px, py, hitRadius);
        if (nearest) {
            dispatch('select', selectedUid === nearest.uid ? null : nearest);
            return;
        }

        if (selectedUid) {
            dispatch('select', null);
        }
    }

    function handleOrnamentClick(event: MouseEvent, ornament: TreeOrnament) {
        if (placingMode) return;
        event.stopPropagation();
        dispatch('select', selectedUid === ornament.uid ? null : ornament);
    }

    function handleOrnamentPointerEnter(event: PointerEvent, uid: string) {
        if (event.pointerType === 'mouse') {
            hoveredUid = uid;
        }
    }

    function handleOrnamentPointerLeave(event: PointerEvent, uid: string) {
        if (event.pointerType === 'mouse' && hoveredUid === uid) {
            hoveredUid = null;
        }
    }

    function getAvatar(ornament: TreeOrnament): string {
        if (ornament.avatar_url) return ornament.avatar_url;
        const letter = (ornament.username?.[0] || 'P').toUpperCase();
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80"><rect width="80" height="80" fill="#13223b"/><text x="40" y="52" text-anchor="middle" fill="#facc15" font-family="monospace" font-size="38" font-weight="700">${letter}</text></svg>`;
        return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
    }

    function formatDate(iso: string | null): string {
        if (!iso) return '';
        const d = new Date(iso);
        if (Number.isNaN(d.getTime())) return '';
        return d.toLocaleDateString('ru-RU', {
            day: 'numeric',
            month: 'short',
            hour: '2-digit',
            minute: '2-digit'
        });
    }

    function hitboxStyle(pctX: number, pctY: number): string {
        const { gx, gy } = ornPctToSceneGrid(pctX, pctY);
        const leftPct = (gx / SCENE_W) * 100;
        const topPct = (gy / SCENE_H) * 100;
        const wPct = ((SPRITE_W + 2) / SCENE_W) * 100;
        const hPct = ((SPRITE_H + 2) / SCENE_H) * 100;
        return `left: ${leftPct}%; top: ${topPct}%; width: ${wPct}%; height: ${hPct}%;`;
    }

    $: selectedGrid = selectedOrnament ? ornPctToSceneGrid(selectedOrnament.x, selectedOrnament.y) : null;
    $: popLeftPct = selectedGrid ? (selectedGrid.gx / SCENE_W) * 100 : 50;
    $: popTopPct = selectedGrid ? Math.max(24, Math.min(72, (selectedGrid.gy / SCENE_H) * 100)) : 50;
    $: popSide = popLeftPct >= 50 ? 'right' : 'left';
    $: selectedMeta = selectedOrnament ? ORNAMENT_BY_ID[selectedOrnament.skin] : null;
    $: selectedRarity = selectedMeta ? RARITY_STYLE[selectedMeta.rarity] : RARITY_STYLE.common;
</script>

<div class="unified-viewport" bind:this={viewportEl} class:placing={placingMode}>
    <div class="scene-frame" style="width: {frameW}px; height: {frameH}px;">
        <!-- svelte-ignore a11y-click-events-have-key-events a11y-no-static-element-interactions -->
        <canvas
            bind:this={canvasEl}
            width={SCENE_W}
            height={SCENE_H}
            class="pixel-canvas"
            aria-label={$t('newyear_tree.page_title')}
            on:click={handleCanvasClick}
        ></canvas>

        <!-- Точные клик-зоны и пиксельные подписи поверх игрушек -->
        <div class="hitboxes-layer" class:placing={placingMode}>
            {#each ornaments as ornament (ornament.uid)}
                {#if !(placingMode && ornament.uid === myUid)}
                    {@const isSelected = selectedUid === ornament.uid}
                    {@const isHovered = hoveredUid === ornament.uid}
                    {@const isMine = myUid === ornament.uid}
                    <button
                        type="button"
                        class="orn-hitbox"
                        class:is-selected={isSelected}
                        style={hitboxStyle(ornament.x, ornament.y)}
                        aria-label="Игрушка {ornament.username}"
                        on:click={(e) => handleOrnamentClick(e, ornament)}
                        on:pointerenter={(e) => handleOrnamentPointerEnter(e, ornament.uid)}
                        on:pointerleave={(e) => handleOrnamentPointerLeave(e, ornament.uid)}
                    >
                        {#if showLabels || isHovered || isSelected}
                            <span
                                class="orn-tag"
                                class:selected={isSelected || isHovered}
                                class:mine={isMine && !isSelected}
                            >
                                {ornament.username}
                            </span>
                        {/if}
                    </button>
                {/if}
            {/each}
        </div>

        <!-- 16-bit RPG диалоговая карточка выбранной игрушки (десктоп — рядом с веткой) -->
        {#if selectedOrnament && !placingMode && !isCompactViewport}
            <!-- svelte-ignore a11y-click-events-have-key-events a11y-no-static-element-interactions -->
            <div
                class="orn-popup side-{popSide}"
                style="--px: {popLeftPct}%; --py: {popTopPct}%;"
                on:click|stopPropagation
            >
                <span class="corner-pip tl" aria-hidden="true"></span>
                <span class="corner-pip tr" aria-hidden="true"></span>
                <span class="corner-pip bl" aria-hidden="true"></span>
                <span class="corner-pip br" aria-hidden="true"></span>

                <button
                    type="button"
                    class="orn-pop-close"
                    aria-label={$t('modal.close')}
                    on:click={() => dispatch('select', null)}
                >
                    <PixelUiIcon name="close" size={12} />
                </button>

                <div class="pop-header">
                    <a href="/u/{selectedOrnament.uid}" class="orn-pop-avatar-link">
                        <div class="avatar-wrapper orn-pop-frame {selectedOrnament.equipped_frame || ''}">
                            <img
                                src={getAvatar(selectedOrnament)}
                                alt={selectedOrnament.username}
                                class="orn-pop-avatar"
                            />
                        </div>
                    </a>
                    <div class="orn-pop-title-col">
                        <a href="/u/{selectedOrnament.uid}" class="pop-username">
                            {selectedOrnament.username}
                        </a>
                        <div class="orn-pop-skin">
                            <PixelOrnamentIcon skin={selectedOrnament.skin} size={18} />
                            <span>{$t(selectedMeta?.i18nKey ?? 'newyear_tree.skins.ball_ruby')}</span>
                        </div>
                        <div class="orn-pop-meta-row">
                            <span
                                class="rarity-tag"
                                style="color: {selectedRarity.color}; border-color: {selectedRarity.border}; background: {selectedRarity.bg};"
                            >
                                {$t(selectedRarity.i18nKey)}
                            </span>
                            {#if selectedOrnament.updatedAt}
                                <span class="orn-pop-date">{formatDate(selectedOrnament.updatedAt)}</span>
                            {/if}
                        </div>
                    </div>
                </div>

                <div class="pop-wish-box">
                    {#if selectedOrnament.wish}
                        <p class="pop-wish">{selectedOrnament.wish}</p>
                    {:else}
                        <p class="pop-wish empty">{$t('newyear_tree.no_wish')}</p>
                    {/if}
                </div>

                <div class="pop-actions">
                    <a href="/u/{selectedOrnament.uid}" class="pop-px-btn primary">
                        {$t('newyear_tree.btn_open_profile')}
                    </a>
                    {#if selectedOrnament.uid === myUid}
                        <button type="button" class="pop-px-btn" on:click={() => dispatch('editMine')}>
                            {$t('newyear_tree.btn_edit_short')}
                        </button>
                    {/if}
                </div>

                {#if (isLoggedIn && selectedOrnament.uid !== myUid) || selectedOrnament.uid === myUid || isAdmin}
                    <div class="orn-pop-mod">
                        {#if isLoggedIn && selectedOrnament.uid !== myUid}
                            <button
                                type="button"
                                class="orn-mod-link"
                                on:click={() => selectedOrnament && dispatch('reportOrnament', selectedOrnament)}
                            >
                                {$t('newyear_tree.btn_report')}
                            </button>
                        {/if}
                        {#if selectedOrnament.uid === myUid || isAdmin}
                            <button
                                type="button"
                                class="orn-mod-link danger"
                                on:click={() => selectedOrnament && dispatch('removeOrnament', selectedOrnament)}
                            >
                                {$t('newyear_tree.btn_remove')}
                            </button>
                        {/if}
                    </div>
                {/if}
            </div>
        {/if}
    </div>
</div>

<!-- На мобильных карточка игрушки порталится прямо в document.body поверх календаря и кнопки чата -->
{#if selectedOrnament && !placingMode && isCompactViewport}
    <!-- svelte-ignore a11y-click-events-have-key-events a11y-no-static-element-interactions -->
    <div class="orn-mobile-backdrop" use:portal on:click={() => dispatch('select', null)}>
        <div class="orn-popup mobile-sheet" on:click|stopPropagation>
            <span class="corner-pip tl" aria-hidden="true"></span>
            <span class="corner-pip tr" aria-hidden="true"></span>
            <span class="corner-pip bl" aria-hidden="true"></span>
            <span class="corner-pip br" aria-hidden="true"></span>

            <button
                type="button"
                class="orn-pop-close"
                aria-label={$t('modal.close')}
                on:click={() => dispatch('select', null)}
            >
                <PixelUiIcon name="close" size={12} />
            </button>

            <div class="pop-header">
                <a href="/u/{selectedOrnament.uid}" class="orn-pop-avatar-link">
                    <div class="avatar-wrapper orn-pop-frame {selectedOrnament.equipped_frame || ''}">
                        <img
                            src={getAvatar(selectedOrnament)}
                            alt={selectedOrnament.username}
                            class="orn-pop-avatar"
                        />
                    </div>
                </a>
                <div class="orn-pop-title-col">
                    <a href="/u/{selectedOrnament.uid}" class="pop-username">
                        {selectedOrnament.username}
                    </a>
                    <div class="orn-pop-skin">
                        <PixelOrnamentIcon skin={selectedOrnament.skin} size={18} />
                        <span>{$t(selectedMeta?.i18nKey ?? 'newyear_tree.skins.ball_ruby')}</span>
                    </div>
                    <div class="orn-pop-meta-row">
                        <span
                            class="rarity-tag"
                            style="color: {selectedRarity.color}; border-color: {selectedRarity.border}; background: {selectedRarity.bg};"
                        >
                            {$t(selectedRarity.i18nKey)}
                        </span>
                        {#if selectedOrnament.updatedAt}
                            <span class="orn-pop-date">{formatDate(selectedOrnament.updatedAt)}</span>
                        {/if}
                    </div>
                </div>
            </div>

            <div class="pop-wish-box">
                {#if selectedOrnament.wish}
                    <p class="pop-wish">{selectedOrnament.wish}</p>
                {:else}
                    <p class="pop-wish empty">{$t('newyear_tree.no_wish')}</p>
                {/if}
            </div>

            <div class="pop-actions">
                <a href="/u/{selectedOrnament.uid}" class="pop-px-btn primary">
                    {$t('newyear_tree.btn_open_profile')}
                </a>
                {#if selectedOrnament.uid === myUid}
                    <button type="button" class="pop-px-btn" on:click={() => dispatch('editMine')}>
                        {$t('newyear_tree.btn_edit_short')}
                    </button>
                {/if}
            </div>

            {#if (isLoggedIn && selectedOrnament.uid !== myUid) || selectedOrnament.uid === myUid || isAdmin}
                <div class="orn-pop-mod">
                    {#if isLoggedIn && selectedOrnament.uid !== myUid}
                        <button
                            type="button"
                            class="orn-mod-link"
                            on:click={() => selectedOrnament && dispatch('reportOrnament', selectedOrnament)}
                        >
                            {$t('newyear_tree.btn_report')}
                        </button>
                    {/if}
                    {#if selectedOrnament.uid === myUid || isAdmin}
                        <button
                            type="button"
                            class="orn-mod-link danger"
                            on:click={() => selectedOrnament && dispatch('removeOrnament', selectedOrnament)}
                        >
                            {$t('newyear_tree.btn_remove')}
                        </button>
                    {/if}
                </div>
            {/if}
        </div>
    </div>
{/if}

<style>
    .unified-viewport {
        position: relative;
        width: 100%;
        height: 100%;
        display: flex;
        align-items: flex-end;
        justify-content: center;
        overflow: hidden;
        background: #050a18;
        user-select: none;
        -webkit-tap-highlight-color: transparent;
    }

    .unified-viewport.placing {
        cursor: crosshair;
    }

    .scene-frame {
        position: relative;
        flex-shrink: 0;
    }

    .pixel-canvas {
        display: block;
        width: 100%;
        height: 100%;
        image-rendering: pixelated;
        image-rendering: crisp-edges;
        touch-action: manipulation;
    }

    .hitboxes-layer {
        position: absolute;
        inset: 0;
        pointer-events: none;
    }

    .orn-hitbox {
        position: absolute;
        transform: translate(-50%, -26%);
        background: transparent;
        border: none;
        padding: 0;
        cursor: pointer;
        pointer-events: auto;
        outline: none;
        touch-action: manipulation;
    }
    .orn-hitbox.is-selected {
        z-index: 4;
    }

    @media (max-width: 780px) {
        .orn-hitbox {
            min-width: 36px;
            min-height: 36px;
        }
    }

    .hitboxes-layer.placing .orn-hitbox {
        pointer-events: none;
    }

    .orn-tag {
        position: absolute;
        left: 50%;
        top: calc(100% + 1px);
        transform: translateX(-50%);
        white-space: nowrap;
        padding: 1px 6px;
        background: #091324;
        border: 2px solid #2b4470;
        box-shadow: 0 2px 0 #040811;
        color: #f1f5f9;
        font-family: 'PixCyrillic', monospace;
        font-size: 14px;
        line-height: 1.15;
        pointer-events: none;
    }

    @media (max-width: 780px) {
        .orn-tag {
            font-size: 11px;
            padding: 0 4px;
            border-width: 1px;
            box-shadow: 0 1px 0 #040811;
        }
    }

    .orn-tag.selected {
        background: #1d1a0a;
        border-color: #facc15;
        color: #fef08a;
    }

    .orn-tag.mine {
        background: #092033;
        border-color: #38bdf8;
        color: #7dd3fc;
    }

    /* 16-bit RPG диалоговое окно */
    .orn-popup {
        position: absolute;
        top: var(--py);
        width: 310px;
        z-index: 30;
        transform: translateY(-50%);
        padding: 14px;
        background: #0e1a2e;
        border: 3px solid #eab308;
        box-shadow:
            inset 0 0 0 2px #1e3357,
            0 0 0 3px #050912,
            0 8px 0 rgba(0, 0, 0, 0.55);
        font-family: 'PixCyrillic', monospace;
        color: #e2e8f0;
    }

    .orn-popup.side-right {
        left: calc(var(--px) + 3.5%);
    }
    .orn-popup.side-left {
        right: calc(100% - var(--px) + 3.5%);
    }

    .orn-mobile-backdrop {
        position: fixed;
        inset: 0;
        z-index: 1200;
        background: rgba(3, 7, 16, 0.64);
        display: flex;
        align-items: flex-end;
        justify-content: center;
        padding: 12px 12px max(16px, env(safe-area-inset-bottom));
        box-sizing: border-box;
    }

    .orn-popup.mobile-sheet {
        position: relative;
        top: auto;
        left: auto;
        right: auto;
        bottom: auto;
        transform: none;
        width: min(440px, 100%);
        max-height: calc(100dvh - 32px);
        overflow-y: auto;
        z-index: 1;
        box-sizing: border-box;
    }

    .corner-pip {
        position: absolute;
        width: 4px;
        height: 4px;
        background: #fef08a;
        pointer-events: none;
    }
    .corner-pip.tl { top: 4px; left: 4px; }
    .corner-pip.tr { top: 4px; right: 4px; }
    .corner-pip.bl { bottom: 4px; left: 4px; }
    .corner-pip.br { bottom: 4px; right: 4px; }

    .orn-pop-close {
        position: absolute;
        top: 8px;
        right: 8px;
        width: 24px;
        height: 24px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        background: #182b4a;
        border: 2px solid #35558a;
        color: #cbd5e1;
        cursor: pointer;
        padding: 0;
    }
    .orn-pop-close:hover {
        background: #991b1b;
        border-color: #f87171;
        color: #ffffff;
    }

    .pop-header {
        display: flex;
        align-items: center;
        gap: 12px;
        margin-bottom: 10px;
    }

    .orn-pop-avatar-link {
        flex-shrink: 0;
        padding: 6px;
        margin: -4px;
    }
    .orn-pop-frame {
        width: 48px;
        height: 48px;
        position: relative;
        border-radius: 50%;
    }
    .orn-pop-avatar {
        width: 100%;
        height: 100%;
        border-radius: 50%;
        object-fit: cover;
        display: block;
        background: #141c2b;
    }

    .orn-pop-title-col {
        min-width: 0;
        display: flex;
        flex-direction: column;
        gap: 3px;
        padding-right: 22px;
    }

    .pop-username {
        font-size: 20px;
        color: #fef08a;
        text-shadow: 2px 2px 0 #050912;
        text-decoration: none;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        line-height: 1.1;
    }
    .pop-username:hover {
        color: #ffffff;
    }

    .orn-pop-skin {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        font-size: 16px;
        color: #7dd3fc;
        line-height: 1.1;
    }

    .orn-pop-meta-row {
        display: flex;
        align-items: center;
        gap: 6px;
        flex-wrap: wrap;
    }

    .rarity-tag {
        padding: 1px 5px;
        border: 1px solid;
        font-size: 12px;
        line-height: 1.15;
    }

    .orn-pop-date {
        font-size: 13px;
        color: #94a3b8;
    }

    .pop-wish-box {
        background: #08101f;
        border: 2px solid #20355a;
        box-shadow: inset 0 2px 0 #040811;
        padding: 8px 10px;
        margin-bottom: 10px;
    }

    .pop-wish {
        margin: 0;
        font-size: 16px;
        line-height: 1.3;
        color: #f8fafc;
        word-break: break-word;
    }
    .pop-wish.empty {
        color: #64748b;
    }

    .pop-actions {
        display: flex;
        gap: 8px;
    }

    .pop-px-btn {
        flex: 1;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        padding: 7px 10px;
        background: #192d4e;
        border: 2px solid #3c5f96;
        box-shadow:
            inset 0 2px 0 #2d4c7c,
            inset 0 -2px 0 #0b1426,
            0 2px 0 #040811;
        color: #f1f5f9;
        font-family: 'PixCyrillic', monospace;
        font-size: 16px;
        text-decoration: none;
        cursor: pointer;
    }
    .pop-px-btn:hover {
        background: #233e6b;
        color: #ffffff;
    }
    .pop-px-btn.primary {
        background: #d99708;
        border-color: #fde047;
        box-shadow:
            inset 0 2px 0 #fef08a,
            inset 0 -2px 0 #78350f,
            0 2px 0 #040811;
        color: #1c1104;
    }
    .pop-px-btn.primary:hover {
        background: #eab308;
    }
    .pop-px-btn:active {
        transform: translateY(2px);
        box-shadow: none;
    }

    .orn-pop-mod {
        display: flex;
        justify-content: space-between;
        margin-top: 9px;
        padding-top: 7px;
        border-top: 2px dashed #1e3357;
    }
    .orn-mod-link {
        background: none;
        border: none;
        font-family: 'PixCyrillic', monospace;
        font-size: 14px;
        color: #94a3b8;
        cursor: pointer;
        padding: 0;
    }
    .orn-mod-link:hover {
        color: #fef08a;
    }
    .orn-mod-link.danger {
        color: #fb7185;
        margin-left: auto;
    }
    .orn-mod-link.danger:hover {
        color: #fca5a5;
    }
</style>
