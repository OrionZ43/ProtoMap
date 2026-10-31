import { describe, it, expect } from 'vitest';
import { previewFor, QUICK_EMOJI } from './chatFormat';

describe('QUICK_EMOJI (набор реакций)', () => {
	it('расширен и без дублей', () => {
		expect(QUICK_EMOJI.length).toBeGreaterThanOrEqual(12);
		expect(new Set(QUICK_EMOJI).size).toBe(QUICK_EMOJI.length);
		expect(QUICK_EMOJI.every((e) => typeof e === 'string' && e.length > 0)).toBe(true);
	});
});

describe('previewFor (канон превью — его реплицирует forwardPreview в функциях)', () => {
	it('медиа и стикер', () => {
		expect(previewFor('IMAGE', '')).toBe('📷 Изображение');
		expect(previewFor('image', '')).toBe('📷 Изображение');
		expect(previewFor('VOICE', '')).toBe('🎙 Голосовое');
		expect(previewFor('STICKER', '')).toBe('🌟 Стикер');
	});
	it('текст и маскировка спойлера', () => {
		expect(previewFor('TEXT', 'привет')).toBe('привет');
		expect(previewFor('TEXT', 'тут ||секрет|| да')).toBe('тут ░░░ да');
	});
});
