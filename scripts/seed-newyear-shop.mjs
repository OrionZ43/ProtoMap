// scripts/seed-newyear-shop.mjs
//
// Новогодняя косметика в shop_items: пять рамок (две новые + три обновлённые) и три фона.
//
// Продаются только в окно available_from — available_until (15 декабря — 15 января по Минску,
// синхронно с сезоном 'newyear' в src/lib/seasonal/seasons.ts). Окно проверяют purchaseShopItem
// (functions/src/shopRules.ts) и витрина магазина: после 14 января товары сами пропадают из
// продажи, а у купивших остаются.
//
// Запуск:
//   node scripts/seed-newyear-shop.mjs            # сухой прогон, показать изменения
//   node scripts/seed-newyear-shop.mjs --apply    # записать в прод
import { readFileSync } from 'node:fs';
import { initializeApp, cert } from 'firebase-admin/app';
import { getFirestore, Timestamp } from 'firebase-admin/firestore';

const CATALOG = JSON.parse(readFileSync(new URL('../src/lib/shop/newyear.json', import.meta.url), 'utf8'));
const FROM = new Date(CATALOG.available_from);
const UNTIL = new Date(CATALOG.available_until);
const ITEMS = CATALOG.items;

const apply = process.argv.includes('--apply');

function readServiceAccount() {
	let raw;
	try {
		raw = readFileSync('.env', 'utf8');
	} catch {
		throw new Error('Не найден .env в текущей папке. Запускать из корня проекта.');
	}

	const line = raw
		.split(/\r?\n/)
		.find((l) => l.startsWith('PRIVATE_FIREBASE_SERVICE_ACCOUNT_KEY='));
	if (!line) throw new Error('В .env нет PRIVATE_FIREBASE_SERVICE_ACCOUNT_KEY');

	let value = line.slice('PRIVATE_FIREBASE_SERVICE_ACCOUNT_KEY='.length).trim();
	if (
		(value.startsWith("'") && value.endsWith("'")) ||
		(value.startsWith('"') && value.endsWith('"'))
	) {
		value = value.slice(1, -1);
	}
	return JSON.parse(value);
}

const db = getFirestore(initializeApp({ credential: cert(readServiceAccount()) }));
const fmt = (d) => d.toISOString().replace('.000Z', 'Z');

console.log(`Окно: ${fmt(FROM)} — ${fmt(UNTIL)}${apply ? '' : '   (сухой прогон, без --apply ничего не пишется)'}\n`);

const batch = db.batch();
for (const [id, item] of Object.entries(ITEMS)) {
	const ref = db.collection('shop_items').doc(id);
	const snap = await ref.get();
	const doc = {
		...item,
		is_hidden: item.is_hidden ?? false,
		style_value: id,
		available_from: Timestamp.fromDate(FROM),
		available_until: Timestamp.fromDate(UNTIL)
	};
	const state = snap.exists ? 'обновить' : 'создать';
	console.log(`${state.padEnd(9)} ${id.padEnd(22)} ${String(item.price).padStart(5)} PC  ${doc.is_hidden ? 'скрыт' : 'продаётся'}  ${item.name}`);
	batch.set(ref, doc, { merge: true });
}

// Скрываем архивную рамку «First Year Party» (1 год ProtoMap) из витрины, оставляя у владельцев
const annivRef = db.collection('shop_items').doc('frame_anniversary');
const annivSnap = await annivRef.get();
if (annivSnap.exists) {
	console.log(`${'скрыть'.padEnd(9)} ${'frame_anniversary'.padEnd(22)}     —     скрыт     First Year Party (архив)`);
	batch.set(annivRef, { is_hidden: true }, { merge: true });
}

if (apply) {
	await batch.commit();
	console.log('\nЗаписано.');
} else {
	console.log('\nДля записи — тот же запуск с --apply.');
}
