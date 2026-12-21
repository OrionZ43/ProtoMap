import type { DocumentData } from 'firebase-admin/firestore';

/**
 * Дев-сервер: сезонные товары из каталогов (Хэллоуин, Новый год), которых ещё нет
 * в базе (или у которых ещё не прописано сезонное окно), видны на витрине локально
 * так, будто их уже записал seed-скрипт. Купить их нельзя — покупку проверяет
 * purchaseShopItem по базе. В прод-сборке import.meta.env.DEV === false, функция
 * отдаёт пустой список.
 */
export async function previewShopItems(): Promise<Map<string, DocumentData>> {
    const items = new Map<string, DocumentData>();
    if (!import.meta.env.DEV) return items;

    const [{ default: halloween }, { default: newyear }] = await Promise.all([
        import('$lib/shop/halloween.json'),
        import('$lib/shop/newyear.json')
    ]);

    for (const catalog of [halloween, newyear]) {
        for (const [id, item] of Object.entries(catalog.items)) {
            items.set(id, {
                ...item,
                style_value: id,
                available_from: catalog.available_from,
                available_until: catalog.available_until
            });
        }
    }
    return items;
}
