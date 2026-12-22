<script lang="ts">
    import { createEventDispatcher } from 'svelte';
    import { t } from 'svelte-i18n';
    import PixelOrnamentIcon from './PixelOrnamentIcon.svelte';
    import PixelUiIcon from './PixelUiIcon.svelte';
    import {
        ADVENT_SCHEDULE,
        ORNAMENT_BY_ID,
        ORNAMENT_CATALOG,
        type AdventDayReward
    } from './treeGeometry';

    export let claimedDays: number[] = [];
    export let currentAdventDay = 21;
    export let caseTokens = 0;
    export let unlockedCount = 0;
    export let claimingDay: number | null = null;

    const dispatch = createEventDispatcher<{
        claimDay: number;
        openCase: void;
    }>();

    $: claimedSet = new Set(claimedDays);

    function dayState(
        day: number,
        claimed: Set<number>,
        maxDay: number
    ): 'claimed' | 'available' | 'locked' {
        if (claimed.has(day)) return 'claimed';
        if (maxDay > 0 && day <= maxDay) return 'available';
        return 'locked';
    }

    function rewardParts(entry: AdventDayReward): string[] {
        const parts: string[] = [];
        if (entry.exclusiveSkin) {
            const meta = ORNAMENT_BY_ID[entry.exclusiveSkin];
            parts.push(meta ? $t(meta.i18nKey) : entry.exclusiveSkin);
        }
        if (entry.cases) {
            parts.push($t('newyear_tree.advent.reward_cases', { values: { count: entry.cases } }));
        }
        if (entry.credits) {
            parts.push(`+${entry.credits} PC`);
        }
        if (entry.shards) {
            parts.push($t('newyear_tree.advent.reward_shards', { values: { count: entry.shards } }));
        }
        return parts;
    }
</script>

<div class="advent-vault">
    <div class="vault-header">
        <div class="vault-title-block">
            <PixelUiIcon name="gift" size={24} />
            <h2 class="vault-title">{$t('newyear_tree.advent.title')}</h2>
            <span class="vault-dates">21 — 31 ДЕК</span>
        </div>

        <div class="vault-stats">
            <div class="stat-box">
                <PixelUiIcon name="ornament" size={16} />
                <span>{unlockedCount}/{ORNAMENT_CATALOG.length}</span>
            </div>

            <button
                type="button"
                class="vault-case-btn"
                class:has-cases={caseTokens > 0}
                on:click={() => dispatch('openCase')}
            >
                <PixelUiIcon name="gift" size={16} />
                <span>{$t('newyear_tree.advent.cases_count', { values: { count: caseTokens } })}</span>
            </button>
        </div>
    </div>

    <div class="doors-grid">
        {#each ADVENT_SCHEDULE as entry (entry.day)}
            {@const state = dayState(entry.day, claimedSet, currentAdventDay)}
            {@const isFinale = entry.day === 31}
            {@const isMilestone = Boolean(entry.exclusiveSkin)}
            <button
                type="button"
                class="advent-door state-{state}"
                class:finale={isFinale}
                class:milestone={isMilestone && !isFinale}
                disabled={state !== 'available' || claimingDay !== null}
                on:click={() => {
                    if (state === 'available') dispatch('claimDay', entry.day);
                }}
            >
                <span class="door-day">{entry.day} ДЕК</span>

                <div class="door-icon-area">
                    {#if entry.exclusiveSkin}
                        <div class="exclusive-wrap" class:silhouette={state === 'locked'}>
                            <PixelOrnamentIcon skin={entry.exclusiveSkin} size={isFinale ? 44 : 38} />
                        </div>
                    {:else if entry.cases}
                        <PixelUiIcon name="gift" size={32} />
                    {:else if entry.shards}
                        <PixelUiIcon name="shard" size={30} />
                    {:else}
                        <PixelUiIcon name="coin" size={30} />
                    {/if}
                </div>

                <div class="door-reward">
                    {#if state === 'locked' && !entry.exclusiveSkin}
                        <span class="door-locked-lbl">
                            <PixelUiIcon name="lock" size={12} />
                            <span>{$t('newyear_tree.advent.locked')}</span>
                        </span>
                    {:else}
                        {#each rewardParts(entry) as line}
                            <span class="reward-line">{line}</span>
                        {/each}
                    {/if}
                </div>

                <div class="door-footer">
                    {#if state === 'claimed'}
                        <span class="badge-claimed">
                            <PixelUiIcon name="check" size={13} />
                            <span>{$t('newyear_tree.advent.claimed')}</span>
                        </span>
                    {:else if state === 'available'}
                        <span class="badge-claim">
                            {claimingDay === entry.day ? '...' : $t('newyear_tree.advent.claim_btn')}
                        </span>
                    {:else}
                        <span class="badge-wait">
                            <PixelUiIcon name="lock" size={11} />
                            <span>{entry.day}.12</span>
                        </span>
                    {/if}
                </div>
            </button>
        {/each}
    </div>
</div>

<style>
    .advent-vault {
        position: relative;
        z-index: 2;
        width: 100%;
        max-width: 1060px;
        margin: 0 auto;
        padding: 4.5rem 1.25rem 4rem;
        font-family: 'PixCyrillic', monospace;
        color: #f1f5f9;
        box-sizing: border-box;
    }

    .vault-header {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 1rem;
        margin-bottom: 1.5rem;
        padding: 12px 16px;
        background: rgba(11, 20, 38, 0.92);
        border: 3px solid #eab308;
        box-shadow:
            inset 0 0 0 2px #1e3357,
            0 0 0 3px #050912,
            0 6px 0 rgba(0, 0, 0, 0.55);
    }

    .vault-title-block {
        display: flex;
        align-items: center;
        gap: 12px;
        flex-wrap: wrap;
    }

    .vault-title {
        margin: 0;
        font-size: clamp(22px, 3vw, 30px);
        color: #fef08a !important;
        text-shadow: 2px 2px 0 #050912 !important;
        letter-spacing: 0.03em;
        line-height: 1.05;
    }

    .vault-dates {
        padding: 3px 8px;
        background: #172947;
        border: 2px solid #3c5f96;
        color: #7dd3fc;
        font-size: 16px;
    }

    .vault-stats {
        display: flex;
        align-items: center;
        gap: 10px;
        flex-wrap: wrap;
    }

    .stat-box {
        display: inline-flex;
        align-items: center;
        gap: 7px;
        padding: 6px 12px;
        background: #081121;
        border: 2px solid #2b4470;
        color: #e2e8f0;
        font-size: 18px;
    }

    .vault-case-btn {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        padding: 7px 14px;
        background: #172947;
        border: 2px solid #3c5f96;
        box-shadow:
            inset 0 2px 0 #2d4c7c,
            inset 0 -2px 0 #0b1426,
            0 0 0 2px #050912;
        color: #cbd5e1;
        font-family: 'PixCyrillic', monospace;
        font-size: 18px;
        cursor: pointer;
    }

    .vault-case-btn.has-cases {
        background: #d99708;
        border-color: #fde047;
        box-shadow:
            inset 0 2px 0 #fef08a,
            inset 0 -2px 0 #854d0e,
            0 0 0 2px #050912;
        color: #1c1003;
    }
    .vault-case-btn.has-cases:hover {
        background: #eab308;
    }

    .doors-grid {
        display: grid;
        grid-template-columns: repeat(4, minmax(0, 1fr));
        gap: 14px;
    }

    @media (max-width: 860px) {
        .doors-grid {
            grid-template-columns: repeat(3, minmax(0, 1fr));
        }
    }
    @media (max-width: 580px) {
        .doors-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
        }
    }

    .advent-door {
        position: relative;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        min-height: 176px;
        padding: 12px 10px;
        background: rgba(13, 24, 45, 0.94);
        border: 3px solid #2b4470;
        box-shadow:
            inset 0 0 0 2px #1a2e52,
            0 0 0 2px #050912,
            0 5px 0 rgba(0, 0, 0, 0.55);
        color: inherit;
        font-family: 'PixCyrillic', monospace;
        text-align: center;
        cursor: default;
        transition: transform 0.1s;
    }

    .advent-door.finale {
        grid-column: span 2;
        border-color: #eab308;
        background: linear-gradient(180deg, rgba(44, 28, 8, 0.94), rgba(19, 25, 44, 0.95));
    }

    .advent-door.milestone {
        border-color: #34d399;
    }

    .advent-door.state-available {
        cursor: pointer;
        border-color: #facc15;
        background: linear-gradient(180deg, rgba(35, 52, 86, 0.96), rgba(14, 26, 48, 0.96));
        box-shadow:
            inset 0 0 0 2px #ca8a04,
            0 0 0 2px #050912,
            0 5px 0 rgba(0, 0, 0, 0.6);
    }
    .advent-door.state-available:hover {
        transform: translateY(-2px);
        border-color: #fef08a;
    }
    .advent-door.state-available:active {
        transform: translateY(2px);
    }

    .advent-door.state-claimed {
        border-color: #1e6049;
        background: rgba(9, 24, 28, 0.9);
        box-shadow:
            inset 0 0 0 2px #133b30,
            0 0 0 2px #050912,
            0 4px 0 rgba(0, 0, 0, 0.45);
    }

    .advent-door.state-locked {
        opacity: 0.78;
    }

    .door-day {
        font-size: 20px;
        color: #fef08a;
        text-shadow: 2px 2px 0 #050912;
        line-height: 1;
    }
    .advent-door.state-locked .door-day {
        color: #94a3b8;
    }

    .door-icon-area {
        height: 48px;
        display: flex;
        align-items: center;
        justify-content: center;
    }

    .exclusive-wrap.silhouette {
        filter: brightness(0.3) contrast(1.4) drop-shadow(0 0 2px #38bdf8);
    }

    .door-reward {
        display: flex;
        flex-direction: column;
        gap: 2px;
        min-height: 36px;
        justify-content: center;
    }

    .reward-line {
        font-size: 15px;
        line-height: 1.15;
        color: #e2e8f0;
    }

    .door-locked-lbl {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        font-size: 15px;
        color: #64748b;
    }

    .door-footer {
        width: 100%;
    }

    .badge-claim {
        display: block;
        width: 100%;
        padding: 5px 8px;
        background: #d99708;
        border: 2px solid #fde047;
        color: #1c1003;
        font-size: 16px;
        box-sizing: border-box;
    }

    .badge-claimed {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 5px;
        color: #4ade80;
        font-size: 15px;
    }

    .badge-wait {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 5px;
        color: #64748b;
        font-size: 14px;
    }

    @media (max-width: 600px) {
        .advent-vault {
            padding: 3rem 0.75rem 6.25rem;
        }
        .vault-header {
            padding: 10px 12px;
            gap: 10px;
            margin-bottom: 1rem;
        }
        .vault-title {
            font-size: 20px;
        }
        .vault-dates {
            font-size: 14px;
            padding: 2px 6px;
        }
        .stat-box,
        .vault-case-btn {
            font-size: 15px;
            padding: 5px 10px;
        }
        .doors-grid {
            gap: 10px;
        }
        .advent-door {
            min-height: 152px;
            padding: 10px 8px;
            gap: 6px;
        }
        .door-day {
            font-size: 18px;
        }
        .reward-line {
            font-size: 14px;
        }
        .badge-claim {
            font-size: 15px;
            padding: 4px 6px;
        }
    }
</style>
