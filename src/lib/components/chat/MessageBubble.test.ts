// Рендер цитат (replyTo) и пометки «изменено» (edited_at) в пузыре сообщения.
// Эти данные уже пишет мобильное приложение; сайт до этого их не показывал —
// ответы из приложения выглядели обычными сообщениями. Тест фиксирует рендер.
import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent } from '@testing-library/svelte';
import { addMessages, init } from 'svelte-i18n';
import ru from '$lib/i18n/locales/ru.json';
import MessageBubble from './MessageBubble.svelte';

// Без словаря $t бросает при рендере — как на сайте
addMessages('ru', ru);
init({ fallbackLocale: 'ru', initialLocale: 'ru' });

vi.mock('$app/environment', () => ({ browser: true, dev: false }));
vi.mock('$app/navigation', () => ({ goto: vi.fn(), beforeNavigate: vi.fn() }));
vi.mock('$lib/firebase', () => ({ db: {}, auth: {}, rtdb: {}, functions: {}, appCheck: null, storage: {} }));
vi.mock('firebase/firestore', () => ({
	collection: vi.fn(() => ({})),
	doc: vi.fn(() => ({})),
	onSnapshot: vi.fn(() => () => {}),
	getDoc: vi.fn(() => Promise.resolve({ exists: () => false })),
	query: vi.fn(() => ({})),
	where: vi.fn(() => ({})),
	orderBy: vi.fn(() => ({})),
	limit: vi.fn(() => ({}))
}));

type Over = Record<string, unknown>;
const mk = (o: Over) => ({
	id: o.id ?? 'x',
	text: (o.text as string) ?? '',
	author_uid: o.own ? 'me' : 'them',
	author_username: o.own ? 'Me' : 'Them',
	createdAt: new Date('2026-11-01T01:01:00'),
	is_deleted: (o.is_deleted as boolean) ?? false,
	type: (o.type as string) ?? 'TEXT',
	media_url: null,
	sticker_pack_id: null,
	sticker_id: null,
	reactions: {},
	replyTo: (o.replyTo as never) ?? null,
	read_by: {},
	edited_at: (o.edited_at as Date | null) ?? null
});

function mount(msg: Over, extra: Record<string, unknown> = {}) {
	return render(MessageBubble, {
		props: { msg: mk(msg) as never, isOwn: Boolean(msg.own), myUid: 'me', packs: [], ...extra }
	});
}

describe('MessageBubble — цитаты и пометка «изменено»', () => {
	it('кликабельная цитата при наличии message_id зовёт onQuoteClick с id оригинала', async () => {
		const onQuoteClick = vi.fn();
		const { container } = mount(
			{ id: 'a3', text: 'ответ', replyTo: { author_username: 'ты', text: 'оригинал', message_id: 'a2' } },
			{ onQuoteClick }
		);
		const q = container.querySelector('button.quote');
		expect(q).toBeTruthy();
		expect(container.querySelector('.quote-author')?.textContent).toContain('ты');
		expect(container.querySelector('.quote-text')?.textContent).toContain('оригинал');
		await fireEvent.click(q as Element);
		expect(onQuoteClick).toHaveBeenCalledWith('a2');
	});

	it('старая цитата без message_id рендерится, но не кликабельна', () => {
		const { container } = mount({
			id: 'a4',
			text: 'ага',
			replyTo: { author_username: 'Them', text: 'привет' }
		});
		expect(container.querySelector('button.quote')).toBeNull();
		expect(container.querySelector('.quote.quote-static')).toBeTruthy();
	});

	it('показывает «изменено» при edited_at у текстового сообщения', () => {
		const { container } = mount({ id: 'a5', text: 'правка', own: true, edited_at: new Date() });
		expect(container.querySelector('.edited-mark')).toBeTruthy();
	});

	it('без edited_at пометки нет', () => {
		const { container } = mount({ id: 'a6', text: 'обычное' });
		expect(container.querySelector('.edited-mark')).toBeNull();
	});

	it('удалённое: плашка есть, цитаты нет даже при заполненном replyTo', () => {
		const { container } = mount({
			id: 'a7',
			is_deleted: true,
			replyTo: { author_username: 'x', text: 'y', message_id: 'z' }
		});
		expect(container.querySelector('.deleted')).toBeTruthy();
		expect(container.querySelector('.quote')).toBeNull();
		expect(container.querySelector('.edited-mark')).toBeNull();
	});
});
