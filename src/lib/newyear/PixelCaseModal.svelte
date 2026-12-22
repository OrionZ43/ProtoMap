<script lang="ts">
    import { createEventDispatcher, onDestroy } from 'svelte';
    import { fade, scale } from 'svelte/transition';
    import { t } from 'svelte-i18n';
    import PixelOrnamentIcon from './PixelOrnamentIcon.svelte';
    import PixelUiIcon from './PixelUiIcon.svelte';
    import { portal } from './portal';
    import { playDropWin, playRouletteTick } from './pixelSfx';
    import {
        CASE_ORNAMENT_SKINS,
        ORNAMENT_BY_ID,
        ORNAMENT_CATALOG,
        RARITY_STYLE,
        type CaseOrnamentSkin,
        type OrnamentRarity,
        type TreeOrnamentSkin
    } from './treeGeometry';

    export let open = false;
    export let caseTokens = 0;
    export let isRolling = false;
    export let onRequestRoll: () => Promise<{
        skin: TreeOrnamentSkin;
        rarity: OrnamentRarity;
        isDuplicate: boolean;
        duplicateCredits: number;
    } | null>;

    const dispatch = createEventDispatcher<{
        close: void;
        hangWon: TreeOrnamentSkin;
    }>();

    const SLOT_W = 92;
    const SLOT_GAP = 8;
    const STEP_PX = SLOT_W + SLOT_GAP; // ровно 100px на карточку!
    const TOTAL_SLOTS = 48;
    const WIN_INDEX = 36;
    const SPIN_MS = 3800;

    let phase: 'idle' | 'spinning' | 'won' = 'idle';
    let tape: TreeOrnamentSkin[] = buildPreviewTape();
    let trackOffset = 2 * STEP_PX + SLOT_W / 2; // в режиме покоя красиво центрируем 3-ю карточку
    let needleKick = false;
    let wonResult: {
        skin: TreeOrnamentSkin;
        rarity: OrnamentRarity;
        isDuplicate: boolean;
        duplicateCredits: number;
    } | null = null;

    let rafId = 0;
    let kickTimer: ReturnType<typeof setTimeout> | null = null;

    const CASE_POOL_META = ORNAMENT_CATALOG.filter((m) => !m.adventOnly);

    function buildPreviewTape(): TreeOrnamentSkin[] {
        const list: TreeOrnamentSkin[] = [];
        for (let i = 0; i < TOTAL_SLOTS; i++) {
            list.push(CASE_ORNAMENT_SKINS[i % CASE_ORNAMENT_SKINS.length]);
        }
        return list;
    }

    function randomCaseSkin(): CaseOrnamentSkin {
        const r = Math.random();
        const rarity: Exclude<OrnamentRarity, 'advent'> =
            r < 0.52 ? 'common' : r < 0.82 ? 'rare' : r < 0.96 ? 'epic' : 'legendary';
        const pool = CASE_ORNAMENT_SKINS.filter((s) => ORNAMENT_BY_ID[s]?.rarity === rarity);
        return pool[Math.floor(Math.random() * pool.length)] ?? 'ball_ruby';
    }

    function triggerNeedleKick() {
        needleKick = true;
        if (kickTimer) clearTimeout(kickTimer);
        kickTimer = setTimeout(() => {
            needleKick = false;
        }, 70);
    }

    async function startSpin() {
        if (phase === 'spinning' || isRolling || caseTokens <= 0) return;

        const res = await onRequestRoll();
        if (!res) return;

        wonResult = res;
        const nextTape: TreeOrnamentSkin[] = [];
        for (let i = 0; i < TOTAL_SLOTS; i++) {
            nextTape.push(i === WIN_INDEX ? res.skin : randomCaseSkin());
        }
        tape = nextTape;

        // Точный центр победной карточки WIN_INDEX:
        // left: 50% + translate3d(-offset, 0, 0) ставит координату `offset` внутри ленты ровно под стрелку!
        const startOffset = SLOT_W / 2;
        const jitter = Math.round((Math.random() - 0.5) * 46); // живой разброс в пределах победной карточки
        const targetOffset = WIN_INDEX * STEP_PX + SLOT_W / 2 + jitter;

        phase = 'spinning';
        trackOffset = startOffset;

        let lastSlotIdx = Math.floor(startOffset / STEP_PX);
        const tStart = performance.now();

        const tickAnim = (now: number) => {
            const elapsed = now - tStart;
            const u = Math.min(1, elapsed / SPIN_MS);
            // Плавное замедление (easeOutQuart) — как у настоящего барабана удачи
            const eased = 1 - Math.pow(1 - u, 4);
            const cur = startOffset + (targetOffset - startOffset) * eased;
            trackOffset = cur;

            const curSlotIdx = Math.floor(cur / STEP_PX);
            if (curSlotIdx !== lastSlotIdx) {
                lastSlotIdx = curSlotIdx;
                playRouletteTick(u);
                triggerNeedleKick();
            }

            if (u < 1) {
                rafId = requestAnimationFrame(tickAnim);
            } else {
                trackOffset = targetOffset;
                phase = 'won';
                playDropWin(res.rarity);
            }
        };

        if (rafId) cancelAnimationFrame(rafId);
        rafId = requestAnimationFrame(tickAnim);
    }

    function handleClose() {
        if (phase === 'spinning') return;
        if (rafId) cancelAnimationFrame(rafId);
        phase = 'idle';
        wonResult = null;
        dispatch('close');
    }

    function handleHangWon() {
        if (!wonResult) return;
        const skin = wonResult.skin;
        phase = 'idle';
        wonResult = null;
        dispatch('hangWon', skin);
    }

    onDestroy(() => {
        if (rafId) cancelAnimationFrame(rafId);
        if (kickTimer) clearTimeout(kickTimer);
    });

    $: wonMeta = wonResult ? ORNAMENT_BY_ID[wonResult.skin] : null;
    $: wonStyle = wonResult ? RARITY_STYLE[wonResult.rarity] : RARITY_STYLE.common;
</script>

{#if open}
    <!-- svelte-ignore a11y-click-events-have-key-events a11y-no-static-element-interactions -->
    <div class="case-backdrop" use:portal transition:fade={{ duration: 150 }} on:click={handleClose}>
        <div
            class="workshop-cabinet"
            transition:scale={{ duration: 170, start: 0.94 }}
            on:click|stopPropagation
        >
            <!-- Праздничная мигающая гирлянда по верху шкатулки -->
            <div class="fairy-strip" aria-hidden="true">
                {#each Array(16) as _, i}
                    <span class="fairy-bulb b-{i % 4}"></span>
                {/each}
            </div>

            <!-- Деревянная крышка шкатулки с названием и крестиком -->
            <div class="cabinet-head">
                <div class="cabinet-title-row">
                    <PixelUiIcon name="gift" size={22} />
                    <h2>{$t('newyear_tree.case.title')}</h2>
                </div>
                {#if phase !== 'spinning'}
                    <button
                        type="button"
                        class="cabinet-close"
                        aria-label={$t('modal.close')}
                        on:click={handleClose}
                    >
                        <PixelUiIcon name="close" size={12} />
                    </button>
                {/if}
            </div>

            <div class="cabinet-body">
                <!-- Окно барабана игрушек с красной бархатной подсветкой и подпрыгивающей стрелкой -->
                <div class="roulette-frame">
                    <div class="roulette-window">
                        <div class="edge-fade left" aria-hidden="true"></div>
                        <div class="edge-fade right" aria-hidden="true"></div>
                        <div class="center-beam" aria-hidden="true"></div>
                        <div class="pointer top" class:kick={needleKick} aria-hidden="true"></div>
                        <div class="pointer bottom" class:kick={needleKick} aria-hidden="true"></div>

                        <div
                            class="roulette-track"
                            style="transform: translate3d({-trackOffset}px, 0, 0);"
                        >
                            {#each tape as skin, i (i)}
                                {@const meta = ORNAMENT_BY_ID[skin]}
                                {@const rStyle = RARITY_STYLE[meta?.rarity ?? 'common']}
                                <div
                                    class="roulette-card"
                                    class:winner={phase === 'won' && i === WIN_INDEX}
                                    style="--r-col: {rStyle.border}; --r-bg: {rStyle.bg};"
                                >
                                    <div class="card-sprite-wrap">
                                        <PixelOrnamentIcon {skin} size={42} />
                                    </div>
                                    <span class="card-title">{$t(meta?.i18nKey ?? 'newyear_tree.skins.ball_ruby')}</span>
                                    <span class="card-stripe" style="background: {rStyle.border};"></span>
                                </div>
                            {/each}
                        </div>
                    </div>
                </div>

                {#if phase === 'won' && wonResult && wonMeta}
                    <!-- Торжественное открытие выпавшей игрушки -->
                    <div
                        class="reveal-panel"
                        style="--r-col: {wonStyle.border}; --r-bg: {wonStyle.bg};"
                    >
                        <div class="reveal-showcase">
                            <span class="spark s1" aria-hidden="true"></span>
                            <span class="spark s2" aria-hidden="true"></span>
                            <span class="spark s3" aria-hidden="true"></span>
                            <span class="spark s4" aria-hidden="true"></span>
                            <PixelOrnamentIcon skin={wonResult.skin} size={58} />
                        </div>

                        <div class="reveal-text">
                            <span class="reveal-rarity" style="color: {wonStyle.color}; border-color: {wonStyle.border};">
                                {$t(wonStyle.i18nKey)}
                            </span>
                            <div class="reveal-name">{$t(wonMeta.i18nKey)}</div>
                            {#if wonResult.isDuplicate && wonResult.duplicateCredits > 0}
                                <div class="reveal-dup">
                                    {$t('newyear_tree.case.duplicate_bonus', {
                                        values: { credits: wonResult.duplicateCredits }
                                    })}
                                </div>
                            {/if}
                        </div>
                    </div>

                    <div class="cabinet-actions">
                        <button type="button" class="cab-btn gold big" on:click={handleHangWon}>
                            <PixelUiIcon name="ornament" size={18} />
                            <span>{$t('newyear_tree.case.btn_hang_won')}</span>
                        </button>

                        {#if caseTokens > 0}
                            <button type="button" class="cab-btn wood" on:click={startSpin}>
                                <PixelUiIcon name="gift" size={16} />
                                <span>{$t('newyear_tree.case.btn_open_more', { values: { count: caseTokens } })}</span>
                            </button>
                        {/if}
                    </div>
                {:else}
                    <div class="cabinet-actions">
                        <button
                            type="button"
                            class="cab-btn gold big"
                            disabled={phase === 'spinning' || isRolling || caseTokens <= 0}
                            on:click={startSpin}
                        >
                            <PixelUiIcon name="gift" size={20} />
                            <span>
                                {#if phase === 'spinning' || isRolling}
                                    {$t('newyear_tree.case.spinning')}
                                {:else if caseTokens > 0}
                                    {$t('newyear_tree.case.btn_open', { values: { count: caseTokens } })}
                                {:else}
                                    {$t('newyear_tree.case.no_cases')}
                                {/if}
                            </span>
                        </button>
                    </div>

                    <!-- Компактная витрина всех 25 игрушек внутри коробки + шансы -->
                    <div class="contents-section">
                        <div class="odds-strip">
                            <span style="color: {RARITY_STYLE.common.color}">52% {$t('newyear_tree.rarity.common')}</span>
                            <span style="color: {RARITY_STYLE.rare.color}">30% {$t('newyear_tree.rarity.rare')}</span>
                            <span style="color: {RARITY_STYLE.epic.color}">14% {$t('newyear_tree.rarity.epic')}</span>
                            <span style="color: {RARITY_STYLE.legendary.color}">4% {$t('newyear_tree.rarity.legendary')}</span>
                        </div>

                        <div class="mini-pool-grid">
                            {#each CASE_POOL_META as item (item.id)}
                                {@const rs = RARITY_STYLE[item.rarity]}
                                <div
                                    class="mini-drop"
                                    style="border-color: {rs.border}; background: {rs.bg};"
                                    title="{$t(item.i18nKey)} ({$t(rs.i18nKey)})"
                                >
                                    <PixelOrnamentIcon skin={item.id} size={22} />
                                </div>
                            {/each}
                        </div>

                        <div class="earn-hint">
                            {$t('newyear_tree.case.earn_hint')}
                        </div>
                    </div>
                {/if}
            </div>
        </div>
    </div>
{/if}

<style>
    .case-backdrop {
        position: fixed;
        inset: 0;
        z-index: 1210;
        background: rgba(5, 7, 14, 0.84);
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 12px;
        font-family: 'PixCyrillic', monospace;
        box-sizing: border-box;
    }

    /* Уютная 16-bit деревянная новогодняя шкатулка с золотой окантовкой */
    .workshop-cabinet {
        position: relative;
        width: min(690px, 100%);
        max-height: calc(100dvh - 24px);
        overflow-y: auto;
        -webkit-overflow-scrolling: touch;
        background: #23141c;
        border: 4px solid #6b3b22;
        box-shadow:
            inset 0 0 0 2px #965734,
            0 0 0 3px #12080c,
            0 12px 0 rgba(0, 0, 0, 0.7);
        color: #fdf2e9;
    }

    .fairy-strip {
        display: flex;
        justify-content: space-around;
        padding: 4px 14px 2px;
        background: #3a1f15;
        border-bottom: 2px solid #1c0d09;
    }

    .fairy-bulb {
        width: 6px;
        height: 6px;
        display: block;
        box-shadow: 0 2px 0 rgba(0, 0, 0, 0.5);
    }
    .fairy-bulb.b-0 { background: #facc15; animation: bulbBlink 1.2s steps(2) infinite 0s; }
    .fairy-bulb.b-1 { background: #ef4444; animation: bulbBlink 1.2s steps(2) infinite 0.3s; }
    .fairy-bulb.b-2 { background: #38bdf8; animation: bulbBlink 1.2s steps(2) infinite 0.6s; }
    .fairy-bulb.b-3 { background: #4ade80; animation: bulbBlink 1.2s steps(2) infinite 0.9s; }

    @keyframes bulbBlink {
        0% { opacity: 1; filter: brightness(1.3); }
        50% { opacity: 0.45; filter: brightness(0.7); }
    }

    .cabinet-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 10px 16px;
        background: #4e2a1b;
        border-bottom: 3px solid #26120b;
        box-shadow: inset 0 2px 0 #7a452d;
    }

    .cabinet-title-row {
        display: flex;
        align-items: center;
        gap: 10px;
    }
    .cabinet-title-row h2 {
        margin: 0;
        font-size: 24px;
        color: #fef08a !important;
        text-shadow: 2px 2px 0 #26120b !important;
        letter-spacing: 0.03em;
    }

    .cabinet-close {
        width: 28px;
        height: 28px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        background: #6e3722;
        border: 2px solid #a15a3a;
        color: #fef2e2;
        cursor: pointer;
    }
    .cabinet-close:hover {
        background: #991b1b;
        border-color: #f87171;
    }

    .cabinet-body {
        padding: 16px;
        background: radial-gradient(circle at 50% 25%, #341a29 0%, #1c1018 78%);
    }

    /* Рамка барабана рулетки */
    .roulette-frame {
        padding: 6px;
        background: #4a2819;
        border: 3px solid #eab308;
        box-shadow:
            inset 0 0 0 2px #26120b,
            0 4px 0 rgba(0, 0, 0, 0.55);
        margin-bottom: 16px;
    }

    .roulette-window {
        position: relative;
        height: 124px;
        overflow: hidden;
        background: #120b14;
        box-shadow: inset 0 4px 0 #09050a;
    }

    .edge-fade {
        position: absolute;
        top: 0;
        bottom: 0;
        width: 58px;
        z-index: 4;
        pointer-events: none;
    }
    .edge-fade.left {
        left: 0;
        background: linear-gradient(90deg, #120b14 0%, rgba(18, 11, 20, 0) 100%);
    }
    .edge-fade.right {
        right: 0;
        background: linear-gradient(270deg, #120b14 0%, rgba(18, 11, 20, 0) 100%);
    }

    .center-beam {
        position: absolute;
        left: 50%;
        top: 0;
        bottom: 0;
        width: 2px;
        transform: translateX(-50%);
        background: rgba(250, 204, 21, 0.7);
        z-index: 5;
        pointer-events: none;
    }

    .pointer {
        position: absolute;
        left: 50%;
        width: 16px;
        height: 10px;
        transform: translateX(-50%);
        background: #facc15;
        z-index: 6;
        pointer-events: none;
        transition: transform 0.05s;
    }
    .pointer.top {
        top: 0;
        clip-path: polygon(0 0, 100% 0, 50% 100%);
    }
    .pointer.top.kick {
        transform: translateX(-50%) translateY(3px);
    }
    .pointer.bottom {
        bottom: 0;
        clip-path: polygon(50% 0, 100% 100%, 0 100%);
    }
    .pointer.bottom.kick {
        transform: translateX(-50%) translateY(-3px);
    }

    /* ВАЖНО: left: 50% + translate3d(-offset, 0, 0) ставит координату offset ленты ТОЧНО по центру окна! */
    .roulette-track {
        position: absolute;
        left: 50%;
        top: 10px;
        display: flex;
        align-items: center;
        gap: 8px;
        will-change: transform;
    }

    .roulette-card {
        position: relative;
        width: 92px;
        height: 104px;
        flex-shrink: 0;
        background: var(--r-bg);
        border: 2px solid var(--r-col);
        box-shadow: inset 0 2px 0 rgba(255, 255, 255, 0.14);
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 5px;
        padding: 6px 4px 10px;
        box-sizing: border-box;
    }

    .roulette-card.winner {
        box-shadow:
            0 0 0 2px #fef08a,
            inset 0 0 18px rgba(250, 204, 21, 0.45);
    }

    .card-sprite-wrap {
        height: 52px;
        display: flex;
        align-items: center;
        justify-content: center;
    }

    .card-title {
        font-size: 12px;
        line-height: 1.05;
        color: #f8fafc;
        text-align: center;
        max-width: 100%;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        padding: 0 3px;
    }

    .card-stripe {
        position: absolute;
        left: 0;
        right: 0;
        bottom: 0;
        height: 5px;
    }

    /* Панель выпавшей игрушки с искрами */
    .reveal-panel {
        display: flex;
        align-items: center;
        gap: 16px;
        padding: 14px 16px;
        background: var(--r-bg);
        border: 3px solid var(--r-col);
        box-shadow:
            inset 0 0 0 2px rgba(255, 255, 255, 0.1),
            0 4px 0 rgba(0, 0, 0, 0.5);
        margin-bottom: 16px;
    }

    .reveal-showcase {
        position: relative;
        width: 82px;
        height: 86px;
        background: #120b14;
        border: 2px solid var(--r-col);
        display: flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
    }

    .spark {
        position: absolute;
        width: 4px;
        height: 4px;
        background: #fef08a;
        animation: sparkPop 0.9s steps(2) infinite;
    }
    .spark.s1 { top: 6px; left: 8px; }
    .spark.s2 { top: 8px; right: 8px; animation-delay: 0.22s; }
    .spark.s3 { bottom: 8px; left: 10px; animation-delay: 0.44s; }
    .spark.s4 { bottom: 6px; right: 9px; animation-delay: 0.66s; }

    @keyframes sparkPop {
        0% { opacity: 1; transform: scale(1); }
        50% { opacity: 0.25; transform: scale(0.5); }
    }

    .reveal-text {
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        gap: 5px;
    }

    .reveal-rarity {
        padding: 1px 7px;
        border: 1px solid;
        background: rgba(0, 0, 0, 0.4);
        font-size: 14px;
        text-transform: uppercase;
        letter-spacing: 0.04em;
    }

    .reveal-name {
        font-size: 26px;
        color: #ffffff;
        text-shadow: 2px 2px 0 #09050a;
        line-height: 1.05;
    }

    .reveal-dup {
        font-size: 15px;
        color: #fde047;
    }

    .cabinet-actions {
        display: flex;
        flex-wrap: wrap;
        justify-content: center;
        gap: 10px;
    }

    .cab-btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 9px;
        padding: 9px 18px;
        background: #4e2a1b;
        border: 2px solid #9c5e3a;
        box-shadow:
            inset 0 2px 0 #78452c,
            inset 0 -3px 0 #26120b,
            0 0 0 2px #12080c,
            0 4px 0 rgba(0, 0, 0, 0.5);
        color: #fef3c7;
        font-family: 'PixCyrillic', monospace;
        font-size: 18px;
        cursor: pointer;
    }
    .cab-btn:hover:not(:disabled) {
        background: #663824;
        color: #ffffff;
    }
    .cab-btn:disabled {
        opacity: 0.55;
        cursor: not-allowed;
    }
    .cab-btn.gold {
        background: #d99708;
        border-color: #fde047;
        box-shadow:
            inset 0 2px 0 #fef08a,
            inset 0 -3px 0 #854d0e,
            0 0 0 2px #12080c,
            0 4px 0 rgba(0, 0, 0, 0.55);
        color: #1c1003;
    }
    .cab-btn.gold:hover:not(:disabled) {
        background: #eab308;
    }
    .cab-btn.big {
        padding: 11px 24px;
        font-size: 21px;
    }
    .cab-btn:active:not(:disabled) {
        transform: translateY(2px);
    }

    /* Витрина содержимого шкатулки */
    .contents-section {
        margin-top: 16px;
        padding-top: 12px;
        border-top: 2px dashed #4e2a1b;
    }

    .odds-strip {
        display: flex;
        flex-wrap: wrap;
        justify-content: center;
        gap: 6px 16px;
        font-size: 14px;
        margin-bottom: 10px;
    }

    .mini-pool-grid {
        display: grid;
        grid-template-columns: repeat(13, minmax(0, 1fr));
        gap: 4px;
        margin-bottom: 10px;
    }
    @media (max-width: 600px) {
        .mini-pool-grid {
            grid-template-columns: repeat(7, minmax(0, 1fr));
        }
    }

    .mini-drop {
        aspect-ratio: 1 / 1;
        border: 2px solid;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 2px;
    }

    .earn-hint {
        text-align: center;
        font-size: 14px;
        color: #d6b8a8;
    }

    @media (max-width: 560px) {
        .cabinet-head {
            padding: 8px 12px;
        }
        .cabinet-title-row h2 {
            font-size: 19px;
        }
        .cabinet-body {
            padding: 12px;
        }
        .roulette-frame {
            margin-bottom: 12px;
        }
        .reveal-panel {
            padding: 10px 12px;
            gap: 12px;
        }
        .reveal-showcase {
            width: 68px;
            height: 72px;
        }
        .reveal-name {
            font-size: 20px;
        }
        .cab-btn.big {
            width: 100%;
            padding: 10px 16px;
            font-size: 18px;
        }
        .contents-section {
            margin-top: 12px;
            padding-top: 10px;
        }
        .odds-strip {
            gap: 4px 10px;
            font-size: 13px;
        }
        .mini-pool-grid {
            grid-template-columns: repeat(8, minmax(0, 1fr));
        }
    }
</style>
