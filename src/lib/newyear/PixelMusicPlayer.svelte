<script lang="ts">
    import { onDestroy, onMount } from 'svelte';
    import { browser } from '$app/environment';
    import { get } from 'svelte/store';
    import { settingsStore } from '$lib/stores/settingsStore';
    import PixelUiIcon from './PixelUiIcon.svelte';

    interface HolidayTrack {
        id: string;
        title: string;
        author: string;
        src: string;
    }

    const TRACKS: HolidayTrack[] = [
        {
            id: 'bells',
            title: 'Winter Bells',
            author: 'Tarush Singhal (CC0)',
            src: '/newyear/music/winter-chimes.mp3'
        },
        {
            id: 'village',
            title: 'Snowy Village',
            author: 'Emma_MA (CC0)',
            src: '/newyear/music/snowy-village.mp3'
        },
        {
            id: 'starlight',
            title: 'Starlight Box',
            author: 'Pro Sensory (CC0)',
            src: '/newyear/music/starlight-box.mp3'
        }
    ];

    const VOLUME_STEPS = [0.2, 0.4, 0.65, 0.9];

    let audioEl: HTMLAudioElement | null = null;
    let isPlaying = false;
    let userPaused = false;
    let trackIndex = 0;
    let volumeStep = 1;
    let wasPlayingBeforeHide = false;
    let cleanupGestureUnlock: (() => void) | null = null;

    $: currentTrack = TRACKS[trackIndex];
    $: volume = VOLUME_STEPS[volumeStep];

    function ensureAudio(): HTMLAudioElement | null {
        if (!browser) return null;
        if (!audioEl) {
            audioEl = new Audio(currentTrack.src);
            audioEl.loop = true;
            audioEl.volume = volume;
        }
        return audioEl;
    }

    function syncVolume() {
        if (audioEl) audioEl.volume = volume;
    }

    function detachGestureUnlock() {
        if (cleanupGestureUnlock) {
            cleanupGestureUnlock();
            cleanupGestureUnlock = null;
        }
    }

    async function tryAutoStart() {
        if (!browser || userPaused || !get(settingsStore).audioEnabled || document.hidden) return;
        const el = ensureAudio();
        if (!el) return;
        el.volume = volume;
        try {
            await el.play();
            isPlaying = true;
            detachGestureUnlock();
        } catch {
            // Если браузер заблокировал автоплей при прямом открытии URL —
            // мягко включаем Winter Bells при первом клике/тапе/клавише на странице
            isPlaying = false;
            if (!cleanupGestureUnlock) {
                const unlock = () => {
                    detachGestureUnlock();
                    void tryAutoStart();
                };
                window.addEventListener('pointerdown', unlock, { capture: true, once: true });
                window.addEventListener('keydown', unlock, { capture: true, once: true });
                cleanupGestureUnlock = () => {
                    window.removeEventListener('pointerdown', unlock, { capture: true });
                    window.removeEventListener('keydown', unlock, { capture: true });
                };
            }
        }
    }

    async function togglePlay() {
        if (!browser) return;
        const el = ensureAudio();
        if (!el) return;

        if (isPlaying) {
            userPaused = true;
            detachGestureUnlock();
            el.pause();
            isPlaying = false;
            return;
        }

        userPaused = false;
        detachGestureUnlock();
        try {
            el.volume = volume;
            await el.play();
            isPlaying = true;
        } catch {
            isPlaying = false;
        }
    }

    async function nextTrack() {
        trackIndex = (trackIndex + 1) % TRACKS.length;
        const next = TRACKS[trackIndex];
        if (!browser) return;

        userPaused = false;
        detachGestureUnlock();

        if (!audioEl) {
            audioEl = new Audio(next.src);
            audioEl.loop = true;
            audioEl.volume = volume;
        } else {
            audioEl.pause();
            audioEl.src = next.src;
            audioEl.currentTime = 0;
            audioEl.load();
        }

        try {
            audioEl.volume = volume;
            await audioEl.play();
            isPlaying = true;
        } catch {
            isPlaying = false;
        }
    }

    function setVolumeStep(idx: number) {
        volumeStep = idx;
        const nextVol = VOLUME_STEPS[idx] ?? 0.4;
        if (audioEl) {
            audioEl.volume = nextVol;
        }
    }

    function handleVisibilityChange() {
        if (!audioEl) return;
        if (document.hidden) {
            wasPlayingBeforeHide = isPlaying;
            if (isPlaying) {
                audioEl.pause();
                isPlaying = false;
            }
        } else if (wasPlayingBeforeHide && !userPaused && get(settingsStore).audioEnabled) {
            audioEl
                .play()
                .then(() => {
                    isPlaying = true;
                })
                .catch(() => {
                    isPlaying = false;
                });
        }
    }

    onMount(() => {
        document.addEventListener('visibilitychange', handleVisibilityChange);

        const unsubSettings = settingsStore.subscribe((st) => {
            if (!st.audioEnabled) {
                detachGestureUnlock();
                if (audioEl && isPlaying) {
                    audioEl.pause();
                    isPlaying = false;
                }
            } else if (!userPaused && !isPlaying) {
                void tryAutoStart();
            }
        });

        // По умолчанию Winter Bells включена, если в настройках звук не отключён
        if (get(settingsStore).audioEnabled) {
            void tryAutoStart();
        }

        return () => {
            unsubSettings();
            detachGestureUnlock();
            document.removeEventListener('visibilitychange', handleVisibilityChange);
        };
    });

    onDestroy(() => {
        detachGestureUnlock();
        if (audioEl) {
            audioEl.pause();
            audioEl.src = '';
            audioEl = null;
        }
    });
</script>

<div class="px-radio" class:playing={isPlaying} title="{currentTrack.title} — {currentTrack.author}">
    <button
        type="button"
        class="radio-play-btn"
        on:click={togglePlay}
        aria-label={isPlaying ? 'Пауза' : 'Включить новогоднюю музыку'}
    >
        <PixelUiIcon name={isPlaying ? 'music_on' : 'music_off'} size={15} />
        <span class="radio-label">{currentTrack.title}</span>
        {#if isPlaying}
            <span class="px-eq" aria-hidden="true">
                <i class="eq-b1"></i>
                <i class="eq-b2"></i>
                <i class="eq-b3"></i>
            </span>
        {/if}
    </button>

    <button
        type="button"
        class="radio-next-btn"
        on:click={nextTrack}
        title="Следующая мелодия (CC0)"
        aria-label="Следующая мелодия"
    >
        <PixelUiIcon name="next" size={12} />
    </button>

    <div class="radio-vol" role="group" aria-label="Громкость">
        {#each VOLUME_STEPS as _, i}
            <button
                type="button"
                class="vol-bar"
                class:filled={i <= volumeStep}
                style="height: {5 + i * 3}px;"
                aria-label="Громкость {(i + 1) * 25}%"
                on:click={() => setVolumeStep(i)}
            ></button>
        {/each}
    </div>
</div>

<style>
    .px-radio {
        display: inline-flex;
        align-items: center;
        gap: 2px;
        background: #0e192d;
        border: 2px solid #2b4470;
        box-shadow:
            inset 0 2px 0 #1c3154,
            inset 0 -2px 0 #070d18,
            0 0 0 2px #050912,
            0 4px 0 rgba(0, 0, 0, 0.45);
        padding: 2px 4px;
    }

    .px-radio.playing {
        border-color: #eab308;
        box-shadow:
            inset 0 2px 0 #3a2d10,
            inset 0 -2px 0 #070d18,
            0 0 0 2px #050912,
            0 4px 0 rgba(0, 0, 0, 0.45);
    }

    .radio-play-btn {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        background: transparent;
        border: none;
        padding: 3px 6px;
        color: #cbd5e1;
        font-family: 'PixCyrillic', monospace;
        font-size: 16px;
        line-height: 1;
        cursor: pointer;
        white-space: nowrap;
    }

    .px-radio.playing .radio-play-btn {
        color: #fef08a;
    }

    .radio-play-btn:hover {
        color: #ffffff;
    }

    .radio-next-btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 24px;
        height: 24px;
        background: #172844;
        border: none;
        border-left: 2px solid #070d18;
        color: #94a3b8;
        cursor: pointer;
        padding: 0;
    }

    .radio-next-btn:hover {
        background: #233c66;
        color: #fef08a;
    }

    .radio-vol {
        display: inline-flex;
        align-items: flex-end;
        gap: 2px;
        padding: 0 5px 1px;
        height: 16px;
        border-left: 2px solid #070d18;
    }

    .vol-bar {
        width: 4px;
        background: #243757;
        border: none;
        padding: 0;
        cursor: pointer;
    }

    .vol-bar.filled {
        background: #38bdf8;
    }

    .px-radio.playing .vol-bar.filled {
        background: #facc15;
    }

    .vol-bar:hover {
        background: #ffffff;
    }

    .px-eq {
        display: inline-flex;
        align-items: flex-end;
        gap: 2px;
        height: 10px;
    }

    .px-eq i {
        display: block;
        width: 2px;
        background: #4ade80;
    }

    .eq-b1 { animation: eqStep 0.55s steps(3) infinite; }
    .eq-b2 { animation: eqStep 0.42s steps(3) infinite 0.14s; }
    .eq-b3 { animation: eqStep 0.65s steps(3) infinite 0.25s; }

    @keyframes eqStep {
        0% { height: 3px; }
        50% { height: 10px; }
        100% { height: 5px; }
    }

    @media (max-width: 560px) {
        .radio-vol {
            display: none;
        }
        .radio-play-btn {
            font-size: 14px;
            padding: 2px 5px;
            gap: 5px;
        }
        .radio-next-btn {
            width: 22px;
            height: 22px;
        }
    }
</style>
