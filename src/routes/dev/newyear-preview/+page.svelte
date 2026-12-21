<script lang="ts">
    const BACKGROUNDS = [
        { id: 'bg_polar_aurora', label: 'Полярное сияние' },
        { id: 'bg_frosty_morning', label: 'Морозное утро' },
        { id: 'bg_newyear_midnight', label: 'Лесная полночь' }
    ] as const;

    const FRAMES = [
        { id: 'frame_pine_wreath', label: 'Хвойный венок' },
        { id: 'frame_starlight', label: 'Зимнее созвездие' },
        { id: 'frame_cryo', label: 'Крио-стазис' },
        { id: 'frame_festive', label: 'Праздничная гирлянда' },
        { id: 'frame_aurora', label: 'Полярное сияние' }
    ] as const;

    let activeBg: (typeof BACKGROUNDS)[number]['id'] = 'bg_polar_aurora';
    let activeFrame: (typeof FRAMES)[number]['id'] = 'frame_pine_wreath';
    let showCard = true;

    const mockAvatar = `data:image/svg+xml;utf8,${encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#0ea5e9"/><stop offset="100%" stop-color="#1e1b4b"/></linearGradient></defs><rect width="120" height="120" fill="url(#g)"/><circle cx="60" cy="56" r="30" fill="#0f172a"/><rect x="42" y="48" width="12" height="7" rx="3" fill="#22d3ee"/><rect x="66" y="48" width="12" height="7" rx="3" fill="#22d3ee"/><path d="M47 67 Q60 76 73 67" stroke="#22d3ee" stroke-width="4" fill="none" stroke-linecap="round"/></svg>`
    )}`;
</script>

<svelte:head>
    <title>Мок-профиль: новогодние фоны и рамки | ProtoMap Dev</title>
</svelte:head>

<div class="preview-shell">
    <!-- Реальный .profile-backdrop ProtoMap на весь экран -->
    <div class="profile-backdrop {activeBg}">
        <div class="backdrop-motion"></div>
    </div>

    <!-- Удобная компактная панель переключения фонов и рамок -->
    <div class="switcher-bar">
        <div class="sw-group">
            <span class="sw-lbl">ФОН:</span>
            {#each BACKGROUNDS as bg}
                <button
                    type="button"
                    class="sw-btn"
                    class:active={activeBg === bg.id}
                    on:click={() => { activeBg = bg.id; }}
                >
                    {bg.label}
                </button>
            {/each}
        </div>

        <div class="sw-group">
            <span class="sw-lbl">РАМКА:</span>
            {#each FRAMES as fr}
                <button
                    type="button"
                    class="sw-btn"
                    class:active={activeFrame === fr.id}
                    on:click={() => { activeFrame = fr.id; }}
                >
                    {fr.label}
                </button>
            {/each}
        </div>

        <button
            type="button"
            class="sw-btn toggle"
            on:click={() => { showCard = !showCard; }}
        >
            {showCard ? 'Скрыть профиль (смотреть чистый фон)' : 'Показать профиль'}
        </button>
    </div>

    {#if showCard}
        <div class="mock-profile-stage">
            <div class="profile-container themed {activeBg}-theme mock-card">
                <div class="mock-head">
                    <div class="avatar-wrapper mock-avatar-lg {activeFrame}">
                        <img src={mockAvatar} alt="Orion_Z43" class="mock-avatar-img" />
                    </div>
                    <div class="mock-meta">
                        <div class="mock-name">Orion_Z43</div>
                        <div class="mock-status">С наступающим 2027 годом! Тестируем пиксельные фоны и рамки.</div>
                        <div class="mock-mini-row">
                            <span class="mini-lbl">В чате / на карте:</span>
                            <div class="comment-avatar-wrapper mock-avatar-sm {activeFrame}">
                                <img src={mockAvatar} alt="Orion_Z43" class="mock-avatar-img" />
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    {/if}
</div>

<style>
    .preview-shell {
        position: relative;
        min-height: calc(100vh - 68px);
        width: 100%;
        overflow: hidden;
        display: flex;
        flex-direction: column;
        align-items: center;
        padding: 1rem;
        box-sizing: border-box;
    }

    .profile-backdrop {
        position: fixed;
        inset: 0;
        z-index: 0;
        container-type: size;
    }

    .profile-backdrop > .backdrop-motion {
        position: absolute;
        pointer-events: none;
    }

    .switcher-bar {
        position: relative;
        z-index: 20;
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: center;
        gap: 0.6rem 1rem;
        padding: 0.65rem 1rem;
        background: rgba(9, 14, 24, 0.88);
        border: 1px solid rgba(255, 255, 255, 0.18);
        border-radius: 6px;
        backdrop-filter: blur(10px);
        max-width: 1200px;
    }

    .sw-group {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 0.35rem;
    }

    .sw-lbl {
        font-size: 0.72rem;
        font-weight: 700;
        color: #94a3b8;
        margin-right: 0.2rem;
    }

    .sw-btn {
        padding: 0.35rem 0.65rem;
        background: rgba(255, 255, 255, 0.06);
        border: 1px solid rgba(255, 255, 255, 0.16);
        border-radius: 4px;
        color: #e2e8f0;
        font-size: 0.8rem;
        cursor: pointer;
    }
    .sw-btn:hover {
        background: rgba(255, 255, 255, 0.14);
    }
    .sw-btn.active {
        background: rgba(250, 204, 21, 0.2);
        border-color: #facc15;
        color: #fef08a;
    }
    .sw-btn.toggle {
        border-color: #38bdf8;
        color: #bae6fd;
    }

    .mock-profile-stage {
        position: relative;
        z-index: 10;
        flex: 1;
        width: 100%;
        max-width: 720px;
        display: flex;
        align-items: center;
        justify-content: flex-start;
        padding: 2rem 0;
    }

    .mock-card {
        width: min(520px, 100%);
        padding: 2rem;
        border-radius: 12px;
        background: rgba(12, 16, 26, 0.78);
        border: 1px solid rgba(255, 255, 255, 0.16);
        backdrop-filter: blur(10px);
        color: #f8fafc;
    }

    .mock-head {
        display: flex;
        align-items: center;
        gap: 1.75rem;
        flex-wrap: wrap;
    }

    .mock-avatar-lg {
        width: 112px;
        height: 112px;
        position: relative;
        border-radius: 50%;
        flex-shrink: 0;
        margin: 18px;
    }

    .mock-avatar-sm {
        width: 44px;
        height: 44px;
        position: relative;
        border-radius: 50%;
        flex-shrink: 0;
        margin: 8px;
    }

    .mock-avatar-img {
        width: 100%;
        height: 100%;
        border-radius: 50%;
        object-fit: cover;
        display: block;
    }

    .mock-meta {
        flex: 1 1 220px;
        display: flex;
        flex-direction: column;
        gap: 0.6rem;
    }

    .mock-name {
        font-family: var(--font-display);
        font-size: 1.5rem;
        color: #fef08a;
    }

    .mock-status {
        font-size: 0.92rem;
        color: #cbd5e1;
        line-height: 1.45;
    }

    .mock-mini-row {
        display: flex;
        align-items: center;
        gap: 0.75rem;
        margin-top: 0.4rem;
    }

    .mini-lbl {
        font-size: 0.8rem;
        color: #94a3b8;
    }
</style>
