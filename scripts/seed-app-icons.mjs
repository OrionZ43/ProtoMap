// scripts/seed-app-icons.mjs
//
// Иконки приложения (type: "app_icon") в shop_items: 8 товаров.
//
// Приложение переключает лаунчер-иконку по id товара (AppIcon.of(item.id)) и по
// owned_items; purchaseShopItem кладёт в owned_items именно itemId. Поле style_value
// у этих товаров приложение не читает — заполняем его id лишь для единообразия.
// На сайте значок приложения не применить, поэтому витрина и инвентарь прячут
// type === 'app_icon' (src/routes/casino/shop|inventory/+page.server.ts). Обычный
// значок товаром не заводится: он есть у всех.
//
// Цены назначает Орион — впиши их в PRICES ниже (в PC). Пока хоть одна цена не
// задана, скрипт НИЧЕГО не пишет, даже с --apply: иначе можно создать бесплатный
// товар. Сухой прогон при этом покажет, что будет записано.
//
// Запуск из корня проекта (нужен .env с PRIVATE_FIREBASE_SERVICE_ACCOUNT_KEY):
//   node scripts/seed-app-icons.mjs            # сухой прогон, ничего не пишет
//   node scripts/seed-app-icons.mjs --apply    # запись в прод (после заполнения цен)
//
// Идемпотентно: set(merge) обновляет поля товара, купленное у игроков не трогает.
import { readFileSync } from 'node:fs';
import { initializeApp, cert } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

// --- ЦЕНЫ (PC). Впиши перед --apply. null = не задана → запись отменяется. ---
const PRICES = {
	appicon_sunset: 1500,
	appicon_neon: 1500,
	appicon_glitch: 2500,
	appicon_cosmos: 2500,
	appicon_gold: 5000,
	appicon_holo: 4000,
	appicon_circuit: 2000,
	appicon_ember: 2000
};

// Названия совпадают с подписями внутри приложения (строки appicon_*).
// Описания черновые (от Android-сессии) — можно править здесь.
const ITEMS = {
	appicon_sunset: { name: 'Закат', name_en: 'Sunset', description: 'Солнце садится за логотип', description_en: 'The sun sets behind the logo' },
	appicon_neon: { name: 'Неон', name_en: 'Neon', description: 'Логотип светится в темноте', description_en: 'The logo glows in the dark' },
	appicon_glitch: { name: 'Глитч', name_en: 'Glitch', description: 'Сигнал поехал, так и задумано', description_en: 'A broken signal, on purpose' },
	appicon_cosmos: { name: 'Космос', name_en: 'Cosmos', description: 'Логотип среди звёзд и туманностей', description_en: 'The logo among stars and nebulae' },
	appicon_gold: { name: 'Золото', name_en: 'Gold', description: 'Блестит даже на чёрном экране', description_en: 'Shines even on a black screen' },
	appicon_holo: { name: 'Голограмма', name_en: 'Hologram', description: 'Переливается, как наклейка', description_en: 'Shimmers like a sticker' },
	appicon_circuit: { name: 'Плата', name_en: 'Circuit', description: 'Логотип на дорожках платы', description_en: 'The logo wired into a circuit board' },
	appicon_ember: { name: 'Угли', name_en: 'Embers', description: 'Логотип тлеет, искры летят вверх', description_en: 'The logo smoulders, sparks fly up' }
};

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

const missing = Object.entries(PRICES)
	.filter(([, p]) => typeof p !== 'number' || !(p > 0))
	.map(([id]) => id);

console.log(apply ? 'Запись в прод\n' : 'Сухой прогон (без --apply ничего не пишется)\n');

const batch = db.batch();
for (const [id, item] of Object.entries(ITEMS)) {
	const ref = db.collection('shop_items').doc(id);
	const snap = await ref.get();
	const price = PRICES[id];
	const doc = {
		...item,
		type: 'app_icon',
		price: price ?? 0,
		style_value: id,
		is_hidden: false
	};
	const state = snap.exists ? 'обновить' : 'создать';
	const priceStr = typeof price === 'number' && price > 0 ? `${price} PC` : 'ЦЕНА?';
	console.log(`${state.padEnd(9)} ${id.padEnd(18)} ${priceStr.padStart(8)}  ${item.name} / ${item.name_en}`);
	batch.set(ref, doc, { merge: true });
}

if (missing.length) {
	console.log(`\nНе заданы цены (впиши в PRICES): ${missing.join(', ')}`);
	console.log('Запись отменена — сначала проставь цены.');
	process.exit(apply ? 1 : 0);
}

if (apply) {
	await batch.commit();
	console.log('\nЗаписано.');
} else {
	console.log('\nЦены на месте. Для записи — тот же запуск с --apply.');
}
