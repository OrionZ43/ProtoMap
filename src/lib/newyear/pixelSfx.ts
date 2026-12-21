/**
 * Лёгкий 16-bit синтезатор звуковых эффектов на Web Audio API для новогоднего ивента.
 * Ноль внешних файлов, мгновенный отклик, уважает глобальную настройку звука сайта.
 */

import { browser } from '$app/environment';
import { get } from 'svelte/store';
import { settingsStore } from '$lib/stores/settingsStore';
import type { OrnamentRarity } from './treeGeometry';

let ctx: AudioContext | null = null;

function getCtx(): AudioContext | null {
    if (!browser) return null;
    if (!get(settingsStore).audioEnabled) return null;
    const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!ctx) {
        ctx = new AudioCtx();
    }
    if (ctx.state === 'suspended') {
        void ctx.resume();
    }
    return ctx;
}

function playTone(
    ac: AudioContext,
    freq: number,
    startOffset: number,
    duration: number,
    type: OscillatorType,
    peakGain: number,
    freqEnd?: number
) {
    const t0 = ac.currentTime + startOffset;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (freqEnd) {
        osc.frequency.exponentialRampToValueAtTime(freqEnd, t0 + duration);
    }
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(peakGain, t0 + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
}

/** Чёткий механический пиксельный «тик» при прохождении карточки через стрелку рулетки. */
export function playRouletteTick(progress = 0.5) {
    const ac = getCtx();
    if (!ac) return;
    // Чем ближе к остановке, тем чуть ниже и весомее щелчок (эффект колеса удачи)
    const baseFreq = 920 - progress * 240;
    playTone(ac, baseFreq, 0, 0.045, 'triangle', 0.16, baseFreq * 0.55);
    playTone(ac, baseFreq * 1.5, 0, 0.024, 'square', 0.05);
}

/** Праздничный перезвон выпадения игрушки (разный для каждой редкости!). */
export function playDropWin(rarity: OrnamentRarity) {
    const ac = getCtx();
    if (!ac) return;

    if (rarity === 'legendary') {
        // Героические золотые фанфары + искрящийся колокольчик
        const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98];
        notes.forEach((f, i) => {
            playTone(ac, f, i * 0.075, 0.38, 'triangle', 0.16);
            playTone(ac, f * 2, i * 0.075 + 0.015, 0.24, 'sine', 0.08);
        });
        playTone(ac, 261.63, 0.22, 0.65, 'triangle', 0.12);
    } else if (rarity === 'epic') {
        // Магический 5-нотный хрустальный перезвон
        const notes = [587.33, 739.99, 880, 1174.66, 1479.98];
        notes.forEach((f, i) => {
            playTone(ac, f, i * 0.07, 0.3, 'triangle', 0.14);
            playTone(ac, f * 2, i * 0.07, 0.18, 'sine', 0.06);
        });
    } else if (rarity === 'rare') {
        // Звонкий 4-нотный зимний колокольчик
        const notes = [523.25, 659.25, 783.99, 1046.5];
        notes.forEach((f, i) => {
            playTone(ac, f, i * 0.07, 0.25, 'triangle', 0.13);
        });
    } else {
        // Уютный 3-нотный тёплый динь-дон
        const notes = [523.25, 659.25, 783.99];
        notes.forEach((f, i) => {
            playTone(ac, f, i * 0.075, 0.22, 'triangle', 0.12);
        });
    }
}

/** Звук открытия подарка в подземном календаре. */
export function playAdventOpen() {
    const ac = getCtx();
    if (!ac) return;
    const notes = [659.25, 783.99, 987.77, 1318.51];
    notes.forEach((f, i) => {
        playTone(ac, f, i * 0.065, 0.28, 'triangle', 0.14);
        playTone(ac, f * 2, i * 0.065, 0.16, 'sine', 0.05);
    });
}

/** Мягкий перезвон, когда повесили игрушку на ветку ёлки. */
export function playOrnamentHang() {
    const ac = getCtx();
    if (!ac) return;
    playTone(ac, 698.46, 0, 0.14, 'triangle', 0.12, 880);
    playTone(ac, 1046.5, 0.08, 0.26, 'sine', 0.11);
}
