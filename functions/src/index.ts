// ⚠️ ПЕРВЫМ импортом и не переставлять. Задаёт регион (europe-west1) до того,
// как подмодули объявят свои функции. Подробности — в options.ts.
import './options';
import { purgeAccount } from './accountPurge';
import { clearMapCache } from './mapCache';
import { PLINKO_MIN_BET, PLINKO_MAX_BALLS, PLINKO_PRIZE_ITEM, PLINKO_PRIZE_SLOTS, plinkoMaxBet, plinkoPayout, dropBall, isPlinkoPrizeOpen, isPlinkoOpen } from './plinko';
import { isOnSale } from './shopRules';
import { betTier } from './casinoLimits';
import { econOp } from './activity/log';
import { dayKey as minskDayKey, dayStart as minskDayStart, latestBrief, makeBrief } from './activity/brief';
import { assertNotBanned, assertEmailVerified, checkGlobalRateLimit } from './guards';
import { isBlockedBy, BLOCKED_MESSAGE } from './blocklist';
import { ADVENT_COLLECTION } from './newyearTree.logic';
import { getUnlockedAdventDay } from './newyearAdvent.logic';

import { onRequest } from "firebase-functions/v2/https";
import { onCall, HttpsError } from "firebase-functions/v2/https";
import * as admin from "firebase-admin";
import fetch from "node-fetch";
import { FieldValue } from "firebase-admin/firestore";
import { v2 as cloudinary } from "cloudinary";
import * as crypto from 'crypto';
export { telegramWebhook, ageGateTimeout, eblanTimeout } from './telegram';
import vision from "@google-cloud/vision";
export { getStepperStatus, stepperClaim } from './stepper';
export { recordConsents, revokeConsent, getMyConsents } from './consents';
export { enforceRetention } from './retention';
export { getOrCreateReferralCode, claimReferral, getReferralStatus, finishReferralCampaign } from './referralFunctions';
export { onChannelCommentWritten, onChannelPostCreated, onChannelPostDeleted, onChannelDeleted } from './channelComments';
export { onChannelCommentReplyCreated, onChannelPostNotify, sendAnnouncement } from './notifications';
export { createGroupInvite, joinGroupByInvite, onGroupDeleted } from './groups';
export { onDmMessageSoftDeleted, onGroupMessageSoftDeleted } from './chatCleanup';
export { forwardMessage } from './forward';
export { purchaseGroupWallpaper } from './groupWallpaper';
export { onGroupMessageMentions } from './mentions';
export { onPollVoteWritten } from './polls';
export { onAppVersionBumped } from './appUpdates';
export { grantCredits } from './grantCredits';
export {
    activityOnUserWrite, activityOnAdminWrite, activityOnProfileComment, activityOnChatMessage,
    activityOnChannelWrite, activityOnChannelPost, activityOnChannelComment, activityOnReport,
    activityOnLocation, activityOnShopItem, activityOnNews,
} from './activity/triggers';
export { activityAlert, activityDigest } from './activity/notify';
import { notifyProfileComment, sendPushToUser } from './notifications';
import { notifyMentions } from './mentions';
import { runWith } from "firebase-functions/v1";


// ===================================================================
// 🔒 SECURITY FIX #1: Безопасная проверка Google URL
// ===================================================================
function isValidGoogleURL(url: string): boolean {
    try {
        const parsed = new URL(url);
        const hostname = parsed.hostname.toLowerCase();

        // Проверяем ТОЧНЫЙ домен (не просто substring!)
        const validDomains = [
            'googleusercontent.com',
            'lh3.googleusercontent.com',
            'lh4.googleusercontent.com',
            'lh5.googleusercontent.com',
            'lh6.googleusercontent.com'
        ];

        // Домен должен ТОЧНО совпадать или быть поддоменом *.googleusercontent.com
        return validDomains.includes(hostname) ||
               hostname.endsWith('.googleusercontent.com');

    } catch (e) {
        // Невалидный URL
        return false;
    }
}

// ===================================================================
// 🔒 SECURITY FIX #2: Функция для безопасного jitter (геокодинг)
// ===================================================================
function secureJitter(value: number, range: number): number {
    const buffer = crypto.randomBytes(4);
    const randomInt = buffer.readUInt32BE(0);
    const randomFloat = (randomInt / 0xFFFFFFFF) - 0.5; // От -0.5 до +0.5
    return value + (randomFloat * range);
}

// ===================================================================
// 🔒 SECURITY FIX #4: Исправленный getTelegramAuthCode
// ===================================================================
export const getTelegramAuthCode = onCall(async (request) => {
    if (!request.auth) throw new HttpsError('unauthenticated', 'Auth required.');
    const uid = request.auth.uid;

    // ✅ ИСПРАВЛЕНО: 128 бит энтропии вместо 24
    const code = "PM-" + crypto.randomBytes(16).toString('hex').toUpperCase();

    await db.collection('system').doc('telegram_codes').collection('active_codes').doc(code).set({
        uid: uid,
        createdAt: FieldValue.serverTimestamp(),
        expiresAt: Date.now() + 5 * 60 * 1000,
        used: false // 🔒 Флаг одноразового использования
    });

    return { code };
});

if (!admin.apps.length) {
    admin.initializeApp();
}
const db = admin.firestore();

const ALLOWED_ORIGINS = ["http://localhost:5173", "https://proto-map.vercel.app"];

const handleCors = (request: any, response: any): boolean => {
    const origin = request.headers.origin as string;
    if (ALLOWED_ORIGINS.includes(origin)) {
        response.set('Access-Control-Allow-Origin', origin);
    }
    if (request.method === 'OPTIONS') {
        response.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
        response.set('Access-Control-Allow-Headers', 'Content-Type, Authorization, x-firebase-appcheck');
        response.status(204).send('');
        return true;
    }
    return false;
};

const CASINO_CHAT_ID = "-1002885386686";
const CASINO_TOPIC_ID = 2661;

async function sendToCasinoChat(message: string) {
    const botToken = process.env.TELEGRAM_BOT_TOKEN;
    if (!botToken || !CASINO_CHAT_ID) return;

    try {
        const url = `https://api.telegram.org/bot${botToken}/sendMessage`;
        await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                chat_id: CASINO_CHAT_ID,
                message_thread_id: CASINO_TOPIC_ID,
                text: message,
                parse_mode: 'Markdown'
            })
        });
    } catch (e) {
        console.error("Ошибка отправки в Telegram:", e);
    }
}

// Пуш о сообщении в личке. Его зовут приложения после каждого сообщения, сайт
// пушей не шлёт. До 21.10.2026 функция проверяла только вход: любой вошедший
// мог отправить любому пуш с любым текстом и подписать его любым именем.
export const sendPrivateChatNotification = onCall(async (request) => {
    if (request.app == undefined) throw new HttpsError('failed-precondition', 'App Check required.');
    if (!request.auth) throw new HttpsError('unauthenticated', 'Auth required.');
    const uid = request.auth.uid;
    await assertNotBanned(request);
    // Пуш уходит на каждое сообщение — 60 в минуту хватает с запасом.
    await checkGlobalRateLimit(uid, 'dm_push', 60, 60 * 1000);

    const { recipientUid, chatId, messageText, messageType } = request.data ?? {};
    if (typeof recipientUid !== 'string' || !recipientUid || typeof chatId !== 'string' || !chatId) {
        throw new HttpsError('invalid-argument', 'Missing required fields.');
    }

    if (uid === recipientUid) return { status: 'skipped' };

    // Участники лички — два uid в её id; так же их проверяют правила Firestore.
    const participants = chatId.split('_');
    if (participants.length !== 2 || !participants.includes(uid) || !participants.includes(recipientUid)) {
        throw new HttpsError('permission-denied', 'Not a participant of this chat.');
    }

    const [sender, recipient] = await Promise.all([
        db.collection('users').doc(uid).get(),
        db.collection('users').doc(recipientUid).get(),
    ]);
    if (!recipient.exists) throw new HttpsError('not-found', 'Recipient not found.');

    let bodyText: string;
    switch (String(messageType ?? '').toUpperCase()) {
        case 'IMAGE':
            bodyText = '📷 Фото';
            break;
        case 'VOICE':
            bodyText = '🎤 Голосовое сообщение';
            break;
        case 'STICKER':
            bodyText = '😊 Стикер';
            break;
        default:
            bodyText = typeof messageText === 'string' && messageText
                ? messageText.substring(0, 100)
                : 'Новое сообщение';
    }

    // Имя отправителя — из его профиля. senderName старое приложение
    // по-прежнему присылает, но верить ему нельзя: так подписывали чужим именем.
    const senderName = String(sender.get('username') || 'ProtoMap');

    // Только data, без блока notification: уведомление строит клиент. Иначе
    // в фоне его рисует система — тап не открывает чат, а заглушённые чаты
    // и открытый сейчас чат не учитываются. title/body клиент читает из data.
    // От того, кого получатель заблокировал, пуш не уходит (sendPushToUser)
    const status = await sendPushToUser(recipientUid, {
        chatId,
        partnerUid: uid,
        type: 'private_message',
        title: senderName,
        body: bodyText,
    }, uid);
    return { status };
});

// ===================================================================
// 🔒 SECURITY FIX #5: Исправленный migrateExternalAvatar
// ===================================================================
export const migrateExternalAvatar = onCall(async (request) => {
    if (!request.auth) throw new HttpsError('unauthenticated', 'Auth required.');
    const uid = request.auth.uid;
    const { url } = request.data;

    // ✅ ИСПРАВЛЕНО: Безопасная проверка URL
    if (!url || !isValidGoogleURL(url)) {
        throw new HttpsError('invalid-argument', 'Invalid or untrusted URL');
    }

    try {
        // Очищаем URL от параметров размера Google (=s96-c)
        const cleanUrl = url.split('=')[0];

        // Загружаем в Cloudinary
        const result = await cloudinary.uploader.upload(cleanUrl, {
            folder: "protomap_avatars",
            public_id: uid,
            overwrite: true,
            format: "webp",
            // 🔒 ДОПОЛНИТЕЛЬНАЯ ЗАЩИТА:
            resource_type: 'image', // Только изображения!
            allowed_formats: ['jpg', 'jpeg', 'png', 'gif', 'webp']
        });

        // Обновляем профиль в Firestore
        await db.collection('users').doc(uid).update({ avatar_url: result.secure_url });
        await clearMapCache();

        return { status: 'success', newUrl: result.secure_url };
    } catch (e) {
        console.error("Migration failed:", e);
        return { status: 'error' };
    }
});


export const sendMessage = onCall(async (request) => {
    if (request.app == undefined) {
        throw new HttpsError('failed-precondition', 'The function must be called from an App Check verified app.');
    }
    if (!request.auth) throw new HttpsError('unauthenticated', 'Доступ запрещен.');

    const uid = request.auth.uid;
    await assertNotBanned(request);
    assertEmailVerified(request.auth);

    const { text, replyTo, lang } = request.data as any;
    const messageLang = (lang === 'en' || lang === 'ru') ? lang : 'ru';

    if (!text || typeof text !== 'string' || text.trim().length === 0) {
        throw new HttpsError('invalid-argument', 'Сообщение не может быть пустым.');
    }

    let cleanText = text;
    cleanText = cleanText.replace(/[\u0300-\u036f\u20d0-\u20ff\ufe20-\ufe2f]/g, '');
    cleanText = cleanText.replace(/[\u200B-\u200D\uFEFF\u00AD]/g, '');
    cleanText = cleanText.trim().replace(/(\r\n|\n|\r){3,}/g, '\n\n');

    if (cleanText.length === 0) throw new HttpsError('invalid-argument', 'Сообщение не содержит допустимых символов.');
    if (cleanText.length > 1000) throw new HttpsError('invalid-argument', 'Слишком длинное сообщение.');

    const sanitizedText = cleanText;
    const userRef = db.collection('users').doc(uid);
    let authorName = '';

    try {
        await db.runTransaction(async (t) => {
            const userDoc = await t.get(userRef);
            if (!userDoc.exists) throw new HttpsError('not-found', 'Профиль не найден.');
            const userData = userDoc.data()!;
            authorName = userData.username || '';

            if (userData.isBanned) throw new HttpsError('permission-denied', 'Вы заблокированы.');

            const lastMessageTime = userData.last_chat_message;
            if (lastMessageTime && Date.now() - lastMessageTime.toDate().getTime() < 3000) {
                throw new HttpsError('resource-exhausted', 'Слишком часто. Подождите пару секунд.');
            }

            const newMessage: any = {
                text: sanitizedText,
                lang: messageLang,
                author_uid: uid,
                author_username: userData.username,
                author_avatar_url: userData.avatar_url || '',
                createdAt: admin.firestore.FieldValue.serverTimestamp(),
                author_equipped_frame: userData.equipped_frame || null,
                image: false,
                voiceMessage: false
            };

            if (replyTo) {
                newMessage.replyTo = { author_username: replyTo.author_username, text: replyTo.text };
                if (replyTo.text === '[Изображение]') newMessage.replyToImage = true;
                if (replyTo.text === '[Голосовое сообщение]') newMessage.replyToVoiceMessage = true;
            }

            const chatRef = db.collection('global_chat').doc();
            t.set(chatRef, newMessage);
            t.update(userRef, { last_chat_message: admin.firestore.FieldValue.serverTimestamp() });
        });
        // Упоминания @ник в общем чате: пуш + строка уведомления (без перехода — scope global).
        // notifyMentions ловит свои ошибки и не роняет отправку.
        await notifyMentions(sanitizedText, uid, authorName, { scope: 'global' }, {});
        return { status: 'success' };
    } catch (error: any) {
        if (error instanceof HttpsError) throw error;
        throw new HttpsError('internal', 'Ошибка сервера.');
    }
});

export const deleteComment = onCall(async (request) => {
    if (request.app == undefined) {
        throw new HttpsError('failed-precondition', 'The function must be called from an App Check verified app.');
    }
    if (!request.auth) throw new HttpsError('unauthenticated', 'Необходима авторизация.');

    const uid = request.auth.uid;
    await assertNotBanned(request);

    const { profileUid, commentId } = request.data;

    try {
        const commentRef = db.collection('users').doc(profileUid).collection('comments').doc(commentId);
        const commentDoc = await commentRef.get();

        if (!commentDoc.exists) throw new HttpsError('not-found', 'Комментарий не найден.');

        const commentData = commentDoc.data()!;
        if (commentData.author_uid !== uid && profileUid !== uid) {
            throw new HttpsError('permission-denied', 'Нет прав на удаление.');
        }

        await commentRef.delete();
        return { status: 'success', message: 'Комментарий удален.' };
    } catch (error: any) {
        if (error instanceof HttpsError) throw error;
        throw new HttpsError('internal', 'Ошибка сервера.');
    }
});

export const addComment = onCall(async (request) => {
    if (request.app == undefined) throw new HttpsError('failed-precondition', 'App Check required.');
    if (!request.auth) throw new HttpsError('unauthenticated', 'Auth required.');

    const uid = request.auth.uid;
    await assertNotBanned(request); // ✅ [ЭТАП 1] Исправлен баг: передаём request, а не uid
    assertEmailVerified(request.auth);

    const { profileUid, text, parentId, replyToCommentId } = request.data;

    if (!profileUid || !text || typeof text !== 'string' || !text.trim()) {
        throw new HttpsError('invalid-argument', 'Пустое сообщение.');
    }
    if (text.length > 1000) throw new HttpsError('invalid-argument', 'Слишком длинно.');

    // Каждый комментарий — ещё и пуш владельцу профиля: без лимита спам
    // в комментариях становится спамом уведомлениями.
    await checkGlobalRateLimit(uid, 'comment', 5, 60 * 1000);

    // Владелец профиля внёс автора в чёрный список — комментировать нельзя
    if (await isBlockedBy(String(profileUid), uid)) {
        throw new HttpsError('failed-precondition', BLOCKED_MESSAGE, { reason: 'blocked' });
    }

    const authorRef = db.collection('users').doc(uid);
    const profileRef = db.collection('users').doc(profileUid);

    try {
        const authorDoc = await authorRef.get();
        if (!authorDoc.exists) throw new HttpsError('not-found', 'User not found.');
        const authorData = authorDoc.data()!;

        const commentData: any = {
            text: text.trim(),
            author_uid: uid,
            author_username: authorData.username,
            author_avatar_url: authorData.avatar_url || '',
            author_equipped_frame: authorData.equipped_frame || null,
            createdAt: FieldValue.serverTimestamp(),
            likes: []
        };

        if (parentId) {
            commentData.parentId = parentId;
        }

        const commentRef = await profileRef.collection('comments').add(commentData);

        // Пуш владельцу профиля и тому, кому ответили. Ошибки внутри
        // глотаются — комментарий уже сохранён.
        await notifyProfileComment({
            profileUid,
            commentId: commentRef.id,
            authorUid: uid,
            authorName: String(authorData.username || ''),
            text: commentData.text,
            parentId: typeof parentId === 'string' ? parentId : null,
            replyToCommentId: typeof replyToCommentId === 'string' ? replyToCommentId : null,
        });

        return { status: 'success', message: 'Сигнал отправлен!' };
    } catch (error: any) {
        if (error instanceof HttpsError) throw error;
        throw new HttpsError('internal', error.message);
    }
});

export const toggleCommentLike = onCall(async (request) => {
    if (request.app == undefined) throw new HttpsError('failed-precondition', 'App Check required.');
    if (!request.auth) throw new HttpsError('unauthenticated', 'Auth required.');

    const uid = request.auth.uid;
    await assertNotBanned(request);

    const { profileUid, commentId } = request.data;
    const commentRef = db.collection('users').doc(profileUid).collection('comments').doc(commentId);

    try {
        await db.runTransaction(async (t) => {
            const doc = await t.get(commentRef);
            if (!doc.exists) throw new HttpsError('not-found', 'Comment not found');

            const data = doc.data()!;
            const likes = data.likes || [];

            if (likes.includes(uid)) {
                t.update(commentRef, { likes: FieldValue.arrayRemove(uid) });
            } else {
                t.update(commentRef, { likes: FieldValue.arrayUnion(uid) });
            }
        });
        return { status: 'success' };
    } catch (e: any) {
        throw new HttpsError('internal', 'Like error');
    }
});

// Правила ника — одни на checkUsername, changeUsername и onUserCreated:
// латиница, цифры и _, от 4 до 20 символов, без подстрок, под которыми можно
// выдать себя за администрацию. До 21.10.2026 checkUsername проверял только
// длину и запретные слова, и с сайта регистрировались ники, которые потом
// нельзя было сменить ни на что похожее.
const USERNAME_PATTERN = /^[a-zA-Z0-9_]{4,20}$/;
const RESERVED_USERNAME_WORDS = ['admin', 'moderator', 'system', 'root', 'support', 'protomap', 'owner', 'dev', 'bot'];

function isReservedUsername(name: string): boolean {
    const lower = name.toLowerCase();
    return RESERVED_USERNAME_WORDS.some(word => lower.includes(word));
}

export const checkUsername = onRequest({ cors: false }, async (request, response) => {
    if (handleCors(request, response)) return;
    if (request.method !== "POST") {
        response.status(405).send("Method Not Allowed");
        return;
    }

    const username = request.body?.data?.username;
    if (!username || typeof username !== "string" || username.length < 4) {
        response.status(400).json({ error: { message: "Имя слишком короткое" } });
        return;
    }

    if (!USERNAME_PATTERN.test(username)) {
        response.status(200).json({ data: { isAvailable: false, message: "Только латиница, цифры и _, до 20 символов." } });
        return;
    }

    if (isReservedUsername(username)) {
         response.status(200).json({ data: { isAvailable: false, message: "Имя зарезервировано." } });
         return;
    }

    try {
        const snapshot = await db.collection("users").where("username", "==", username).limit(1).get();
        response.status(200).json({ data: { isAvailable: snapshot.empty } });
    } catch (error) {
        response.status(500).json({ error: { message: "Internal server error" } });
    }
});

// Тип предмета — из магазина (shop_items.type: frame | background), у предметов
// вне магазина — по приставке id. До 21.10.2026 слот не проверялся, и фон
// можно было надеть как рамку.
async function shopItemType(id: string): Promise<string | null> {
    const type = (await db.collection('shop_items').doc(id).get()).get('type');
    if (typeof type === 'string') return type;
    if (id.startsWith('frame_')) return 'frame';
    if (id.startsWith('bg_')) return 'background';
    return null;
}

export const updateEquippedItems = onCall({ cors: ALLOWED_ORIGINS }, async (request) => {
    if (request.app == undefined) {
        throw new HttpsError('failed-precondition', 'The function must be called from an App Check verified app.');
    }
    if (!request.auth) throw new HttpsError('unauthenticated', 'Auth required.');

    const uid = request.auth.uid;
    await assertNotBanned(request);
    assertEmailVerified(request.auth);

    const { equipped_frame, equipped_bg } = request.data;
    const userRef = db.collection('users').doc(uid);

    try {
        const userDoc = await userRef.get();
        if (!userDoc.exists) throw new HttpsError('not-found', 'User not found.');
        const userData = userDoc.data() as any;

        const updates: any = {};

        if (equipped_frame !== undefined) {
            if (equipped_frame !== null && !userData.owned_items?.includes(equipped_frame)) {
                throw new HttpsError('permission-denied', 'Нет прав на эту рамку.');
            }
            if (equipped_frame !== null && (await shopItemType(equipped_frame)) !== 'frame') {
                throw new HttpsError('invalid-argument', 'Это не рамка.', { reason: 'wrong_slot' });
            }
            updates.equipped_frame = equipped_frame;
        }

        if (equipped_bg !== undefined) {
            if (equipped_bg !== null && !userData.owned_items?.includes(equipped_bg)) {
                throw new HttpsError('permission-denied', 'Нет прав на этот фон.');
            }
            if (equipped_bg !== null && (await shopItemType(equipped_bg)) !== 'background') {
                throw new HttpsError('invalid-argument', 'Это не фон.', { reason: 'wrong_slot' });
            }
            updates.equipped_bg = equipped_bg;
        }

        if (Object.keys(updates).length > 0) {
            await userRef.update(updates);
            await clearMapCache();
        }

        return { data: { status: 'success', message: 'Стиль обновлен!' } };
    } catch (error: any) {
        if (error.code) throw error;
        throw new HttpsError('internal', 'Error saving items.');
    }
});

export const purchaseShopItem = onCall({ cors: ALLOWED_ORIGINS }, async (request) => {
    if (request.app == undefined) {
        throw new HttpsError('failed-precondition', 'The function must be called from an App Check verified app.');
    }
    if (!request.auth) throw new HttpsError('unauthenticated', 'Auth required.');

    const uid = request.auth.uid;
    await assertNotBanned(request);
    assertEmailVerified(request.auth);

    const { itemId } = request.data;
    if (typeof itemId !== 'string' || !itemId) throw new HttpsError('invalid-argument', 'Invalid item.');
    const userRef = db.collection('users').doc(uid);
    const itemRef = db.collection('shop_items').doc(itemId);

    try {
        await db.runTransaction(async (t) => {
            const userDoc = await t.get(userRef);
            const itemDoc = await t.get(itemRef);

            if (!userDoc.exists || !itemDoc.exists) throw new HttpsError('not-found', 'Data not found.');

            const userData = userDoc.data() as any;
            const itemData = itemDoc.data() as any;
            const price = itemData.price || 999999;

            // Скрытые, призовые и сезонные вне окна — не продаются, даже при прямом вызове.
            if (!isOnSale(itemId, itemData, Date.now())) throw new HttpsError('failed-precondition', 'Этот предмет сейчас не продаётся.');
            if (userData.owned_items?.includes(itemId)) throw new HttpsError('already-exists', 'Уже куплено.');
            const credits = Number(userData.casino_credits ?? 0);
            if (!Number.isFinite(credits) || credits < price) throw new HttpsError('failed-precondition', 'Недостаточно средств.', { reason: 'insufficient_funds' });

            t.update(userRef, {
                casino_credits: credits - price,
                owned_items: FieldValue.arrayUnion(itemId),
                econ_op: econOp('purchase', itemId)
            });
        });
        return { data: { status: 'success', message: 'Покупка совершена!' } };
    } catch (error: any) {
        if (error.code) throw error;
        throw new HttpsError('internal', 'Transaction failed.');
    }
});

function getRewardValue(day: number): number {
    if (day === 30) return 1000;
    if (day % 5 === 0) return 250;
    return 50 + (Math.floor((day - 1) / 5) * 10);
}

export const getDailyBonus = onCall(async (request) => {
    if (request.app == undefined) {
        throw new HttpsError('failed-precondition', 'The function must be called from an App Check verified app.');
    }
    if (!request.auth) throw new HttpsError('unauthenticated', 'Auth required.');

    const uid = request.auth.uid;
    await assertNotBanned(request);
    assertEmailVerified(request.auth);

    const userRef = db.collection('users').doc(uid);
    const adventRef = db.collection(ADVENT_COLLECTION).doc(uid);

    try {
        const result = await db.runTransaction(async (t) => {
            const now = new Date();
            const isNewYearEvent = getUnlockedAdventDay(now) > 0;
            const [userDoc, adventDoc] = await Promise.all([
                t.get(userRef),
                isNewYearEvent ? t.get(adventRef) : Promise.resolve(null)
            ]);
            if (!userDoc.exists) throw new HttpsError('not-found', 'User not found.');

            const data = userDoc.data() as any;
            const lastBonus = data.last_daily_bonus ? data.last_daily_bonus.toDate() : null;
            let currentStreak = data.daily_streak || 0;

            if (currentStreak >= 30) {
                currentStreak = 0;
            }

            if (lastBonus) {
                const diff = now.getTime() - lastBonus.getTime();

                if (diff < 20 * 60 * 60 * 1000) {
                    const hoursLeft = Math.ceil((20 * 60 * 60 * 1000 - diff) / 3600000);
                    throw new HttpsError('resource-exhausted', `Бонус доступен через ${hoursLeft} ч.`);
                }

                if (diff > 48 * 60 * 60 * 1000) {
                    currentStreak = 0;
                }
            }

            const dayToClaim = currentStreak + 1;
            const bonusAmount = getRewardValue(dayToClaim);
            let rewardMessage = `День ${dayToClaim}: получено ${bonusAmount} PC.`;
            let specialReward = null;

            if (dayToClaim === 30) {
                if (!data.owned_items?.includes('frame_ludoman')) {
                    specialReward = 'frame_ludoman';
                    t.update(userRef, {
                        owned_items: FieldValue.arrayUnion('frame_ludoman')
                    });
                    rewardMessage = "🎉 ЦИКЛ ЗАВЕРШЕН! ВЫ ПОЛУЧИЛИ РАМКУ И 1000 PC!";
                } else {
                    rewardMessage = "🎉 ЦИКЛ ЗАВЕРШЕН! МАКСИМАЛЬНАЯ НАГРАДА!";
                }
            }

            const newBalance = (data.casino_credits ?? 100) + bonusAmount;

            t.update(userRef, {
                casino_credits: newBalance,
                last_daily_bonus: FieldValue.serverTimestamp(),
                daily_streak: dayToClaim,
                econ_op: econOp('daily_bonus', dayToClaim)
            });

            // В новогодний ивент (21 дек — 7 янв) ежедневный бонус дополнительно даёт +1 прокрутку игрушки на ёлку!
            let newyearSpinGranted = false;
            if (isNewYearEvent) {
                const ad = adventDoc && adventDoc.exists ? (adventDoc.data() || {}) : {};
                const starterGranted = ad.starter_granted === true;
                const storedTokens = typeof ad.case_tokens === 'number' && Number.isFinite(ad.case_tokens)
                    ? Math.max(0, Math.floor(ad.case_tokens))
                    : 0;
                const baseTokens = starterGranted ? storedTokens : storedTokens + 1;
                t.set(adventRef, {
                    starter_granted: true,
                    case_tokens: baseTokens + 1,
                    updatedAt: FieldValue.serverTimestamp()
                }, { merge: true });
                newyearSpinGranted = true;
                rewardMessage += ' + 1 прокрутка игрушки для ёлки!';
            }

            return {
                status: 'success',
                message: rewardMessage,
                new_balance: newBalance,
                streak: dayToClaim,
                special_reward: specialReward,
                newyear_spin_granted: newyearSpinGranted
            };
        });

        return { data: result };
    } catch (error: any) {
        if (error instanceof HttpsError) throw error;
        if (error.code === 'resource-exhausted') throw error;
        throw new HttpsError('internal', 'Bonus error.');
    }
});

export const startCrashGame = onCall(async (request) => {
    if (request.app == undefined) throw new HttpsError('failed-precondition', 'App Check required.');
    if (!request.auth) throw new HttpsError('unauthenticated', 'Auth required.');

    const uid = request.auth.uid;
    await assertNotBanned(request);
    assertEmailVerified(request.auth);

    // ✅ НОВОЕ: Глобальный лимит (50 игр в час)
    await checkGlobalRateLimit(uid, 'crash', 50, 60 * 60 * 1000);

    let { bet } = request.data;
    bet = Math.floor(Number(bet));
    const MAX_BET = 1000;

    // typeof NaN === 'number', а NaN не меньше и не больше нуля — старая проверка
    // пропускала ставку "abc" дальше в транзакцию.
    if (!Number.isFinite(bet) || bet <= 0) throw new HttpsError('invalid-argument', 'Invalid bet.');
    if (bet > MAX_BET) throw new HttpsError('invalid-argument', `Max bet is ${MAX_BET}.`);

    const userRef = db.collection('users').doc(uid);
    const bankRef = db.collection('system').doc('casino_stats');
    const gameId = db.collection('crash_games').doc().id;

    const rtdb = admin.app().database("https://protomap-1e1db-default-rtdb.europe-west1.firebasedatabase.app");
    const gameRtdbRef = rtdb.ref(`crash_games/${gameId}`);

    try {
        let crashPoint = 1.00;

        const riskRoll = crypto.randomInt(0, 100);
        if (riskRoll < 6) {
            crashPoint = 1.00;
        } else {
            const buffer = crypto.randomBytes(4);
            const randomInt = buffer.readUInt32BE(0);
            const randomFloat = randomInt / 0xFFFFFFFF;
            crashPoint = Math.floor((0.94 / (1 - randomFloat)) * 100) / 100;
        }

        await db.runTransaction(async (t) => {
            const userDoc = await t.get(userRef);
            const bankDoc = await t.get(bankRef);

            if (!userDoc.exists) throw new HttpsError('not-found', 'User not found.');
            const userData = userDoc.data()!;

            let bankBalance = bankDoc.exists ? (bankDoc.data()?.bank_balance || 0) : 0;
            const safeBankLimit = bankBalance * 0.9;

            let maxAffordableMult = 1.0;
            if (bet > 0) {
                maxAffordableMult = safeBankLimit / bet;
            }

            if (crashPoint > maxAffordableMult) {
                console.log(`[CRASH] Capping multiplier for ${uid}. Org: ${crashPoint}, Capped: ${maxAffordableMult}`);
                crashPoint = Math.floor(maxAffordableMult * 100) / 100;

                if (crashPoint < 1.01) crashPoint = 1.00;
            }

            if (crashPoint > 50) crashPoint = 50;

            const lastPlayed = userData.last_crash_game ? userData.last_crash_game.toDate().getTime() : 0;
            if (Date.now() - lastPlayed < 5000) {
                 throw new HttpsError('resource-exhausted', 'Cooldown.');
            }
            if ((userData.casino_credits || 0) < bet) {
                throw new Error("No money");
            }

            t.update(userRef, {
                casino_credits: FieldValue.increment(-bet),
                last_crash_game: FieldValue.serverTimestamp(),
                econ_op: econOp('crash_bet', bet)
            });

            t.set(bankRef, { bank_balance: bankBalance + bet }, { merge: true });

            t.set(db.collection('crash_games').doc(gameId), {
                uid, bet, crashPoint,
                status: 'active',
                createdAt: FieldValue.serverTimestamp(),
                expireAt: admin.firestore.Timestamp.fromMillis(Date.now() + 3600000)
            });
        });

        // Серверное время старта (из createdAt — его же использует cashOut, так
        // что точка отсчёта у кривой клиента, awaitCrashGame и выплаты одна).
        // serverTimestamp резолвится на коммите, поэтому читаем документ после.
        const startedSnap = await db.collection('crash_games').doc(gameId).get();
        const startedAt = startedSnap.get('createdAt')?.toMillis?.() ?? Date.now();

        await gameRtdbRef.set({
            m: 1.00,
            s: 'run',
            uid: uid
        });

        runGameLoopRTDB(gameId, crashPoint);

        const easterEgg = Buffer.from("Hello Kuraga! Rate limited and verified. Good luck! 🚀").toString('base64');

        return {
            data: {
                gameId,
                startedAt,
                debug_token: easterEgg
            }
        };

    } catch (e: any) {
        if (e.message === "No money") {
             throw new HttpsError('failed-precondition', 'Недостаточно средств.', { reason: 'insufficient_funds' });
        }
        if (e.code === 'resource-exhausted') {
            throw e;
        }
        console.error("Internal Game Error", e);
        throw new HttpsError('internal', e.message);
    }
});

// Скорость роста множителя: m(t) = e^(CRASH_SPEED · t), t в секундах.
// Та же константа SPEED_CONST стоит в клиенте (casino/crash/+page.svelte).
const CRASH_SPEED = 0.08;

async function runGameLoopRTDB(gameId: string, crashPoint: number) {
    const rtdb = admin.app().database("https://protomap-1e1db-default-rtdb.europe-west1.firebasedatabase.app");
    const gameRef = rtdb.ref(`crash_games/${gameId}`);

    const fsGameRef = db.collection('crash_games').doc(gameId);

    // Игрок забрал выигрыш — cashOutCrashGame ставит s: 'done'. Дальше цикл не
    // пишет ни множитель, ни «bang». До 21.10.2026 он продолжал расти в RTDB и
    // ставил в Firestore status: 'crashed' поверх 'cashed_out'.
    let cashedOut = false;
    const stateRef = gameRef.child('s');
    const onState = stateRef.on('value', (snap) => {
        if (snap.val() === 'done') cashedOut = true;
    });

    const startTime = Date.now();
    let current = 1.00;

    const interval = setInterval(async () => {
        if (cashedOut) {
            clearInterval(interval);
            stateRef.off('value', onState);
            setTimeout(() => gameRef.remove(), 5000);
            return;
        }
        const t = (Date.now() - startTime) / 1000;
        current = Math.exp(CRASH_SPEED * t);
        if (current >= crashPoint) {
            clearInterval(interval);
            stateRef.off('value', onState);

            // В транзакциях: выход мог случиться в ту же долю секунды
            await gameRef.transaction((cur) =>
                cur?.s === 'done' ? undefined : { ...(cur ?? {}), m: crashPoint, s: 'bang' });
            await db.runTransaction(async (tx) => {
                const game = await tx.get(fsGameRef);
                if (game.get('status') === 'active') {
                    tx.update(fsGameRef, { status: 'crashed', finalMultiplier: crashPoint });
                }
            });

            setTimeout(() => gameRef.remove(), 5000);
        } else {
            gameRef.update({ m: parseFloat(current.toFixed(2)) });
        }
    }, 200);
}

export const cashOutCrashGame = onCall(async (request) => {
    if (request.app == undefined) throw new HttpsError('failed-precondition', 'App Check.');
    if (!request.auth) throw new HttpsError('unauthenticated', 'Auth.');
    const uid = request.auth.uid;
    await assertNotBanned(request);
    assertEmailVerified(request.auth);

    const { gameId, multiplier } = request.data ?? {};
    if (typeof gameId !== 'string' || gameId.length === 0) {
        throw new HttpsError('invalid-argument', 'Invalid game.');
    }
    // Множитель клиента — только верхняя граница: больше, чем игрок видел на
    // экране, он не получит. Сколько игра на самом деле успела вырасти, считает
    // сервер по своему времени. Раньше клиентское число сверялось лишь с точкой
    // краша, а неудачная попытка игру не закрывала — точку можно было нащупать
    // повторными вызовами и забрать максимум сразу после старта.
    const claimed = Number(multiplier);
    if (!Number.isFinite(claimed) || claimed < 1) {
        throw new HttpsError('invalid-argument', 'Invalid multiplier.');
    }

    const gameRef = db.collection('crash_games').doc(gameId);
    const userRef = db.collection('users').doc(uid);
    const bankRef = db.collection('system').doc('casino_stats');
    const rtdbRef = admin.app().database("https://protomap-1e1db-default-rtdb.europe-west1.firebasedatabase.app").ref(`crash_games/${gameId}`);

    try {
        const result = await db.runTransaction(async (t) => {
            const gameDoc = await t.get(gameRef);
            const bankDoc = await t.get(bankRef);

            if (!gameDoc.exists) throw new Error('Game expired');
            const data = gameDoc.data()!;

            if (data.uid !== uid) throw new HttpsError('permission-denied', 'Not your game.');
            if (data.status !== 'active') throw new Error('Too late');

            const startedAt = data.createdAt?.toMillis?.();
            if (!startedAt) throw new Error('Game expired');
            const elapsed = Math.max(0, (Date.now() - startedAt) / 1000);
            const serverMult = Math.floor(Math.exp(CRASH_SPEED * elapsed) * 100) / 100;

            // Фоновый цикл может отстать (после ответа функции Cloud Run урезает
            // CPU), поэтому момент краша проверяем сами, а не только по статусу.
            if (serverMult >= data.crashPoint) throw new Error('Too late');

            const cashOutAt = Math.min(claimed, serverMult);
            const winAmount = Math.floor(data.bet * cashOutAt);

            t.update(userRef, {
                casino_credits: FieldValue.increment(winAmount),
                econ_op: econOp('crash_cashout', `x${cashOutAt}`)
            });

            t.update(gameRef, { status: 'cashed_out', winAmount, cashOutAt });

            const currentBank = bankDoc.exists ? (bankDoc.data()?.bank_balance || 0) : 0;
            t.set(bankRef, { bank_balance: currentBank - winAmount }, { merge: true });

            return { winAmount, cashOutAt };
        });
        await rtdbRef.update({ s: 'done', m: result.cashOutAt });

        return { data: result };
    } catch (e: any) {
        if (e instanceof HttpsError) throw e;
        throw new HttpsError('internal', e.message);
    }
});

// Точный сигнал о крахе. Фоновый цикл (runGameLoopRTDB) запускается ПОСЛЕ ответа
// startCrashGame, а Cloud Run после ответа урезает CPU — поэтому «bang» в RTDB
// приходит с опозданием в секунды, и клиент успевает «перелететь» (на экране
// 1.60 при крахе на 1.20). Здесь запрос держится открытым и спит до момента
// краха по серверным часам: пока он открыт, CPU есть, и просыпается он вовремя.
// Пишет тот же «bang», что и цикл (идемпотентно), и отвечает клиенту. Деньги это
// не трогает — их по-прежнему решает cashOutCrashGame по своему времени.
// maxInstances: 1 — бетонный потолок расходов: даже при накрутке больше одной
// машины не поднимется, а клиент при недоступности функции живёт на RTDB.
export const awaitCrashGame = onCall(
    { timeoutSeconds: 90, maxInstances: 1 },
    async (request) => {
        if (request.app == undefined) throw new HttpsError('failed-precondition', 'App Check required.');
        if (!request.auth) throw new HttpsError('unauthenticated', 'Auth required.');

        const uid = request.auth.uid;
        await assertNotBanned(request);
        assertEmailVerified(request.auth);

        const { gameId } = request.data ?? {};
        if (typeof gameId !== 'string' || gameId.length === 0) {
            throw new HttpsError('invalid-argument', 'Invalid game.');
        }

        const fsGameRef = db.collection('crash_games').doc(gameId);
        const snap = await fsGameRef.get();
        if (!snap.exists) throw new HttpsError('not-found', 'Game not found.');

        const data = snap.data()!;
        // Ждать чужую игру нельзя — и приватность, и защита от холостых «снов».
        if (data.uid !== uid) throw new HttpsError('permission-denied', 'Not your game.');

        // Игра уже закрыта — спать не о чем. Отвечаем сразу: она уже закончилась,
        // так что точку краха раскрыть уже не рано.
        if (data.status !== 'active') {
            if (data.status === 'crashed') {
                return { data: { outcome: 'crashed', crashPoint: data.crashPoint } };
            }
            return { data: { outcome: 'ended' } };
        }

        const startedAt = data.createdAt?.toMillis?.();
        if (!startedAt) throw new HttpsError('not-found', 'Game expired.');

        // Момент краха по серверным часам: m(t) = e^(CRASH_SPEED·t), крах при
        // m = crashPoint ⇒ t = ln(crashPoint)/CRASH_SPEED. crashPoint ≤ 50
        // (потолок при старте), поэтому сон ≤ ~49 с; min(…, 60000) — страховка.
        const crashAt = startedAt + (Math.log(data.crashPoint) / CRASH_SPEED) * 1000;
        if (crashAt - Date.now() > 0) {
            // Защита от усиления (сто await на одну ставку) — считаем только
            // реальные «сны». Лимит выше темпа игр (50/час), честного не трогает.
            await checkGlobalRateLimit(uid, 'crash_await', 60, 60 * 60 * 1000);
            const waitMs = crashAt - Date.now();
            if (waitMs > 0) await new Promise((resolve) => setTimeout(resolve, Math.min(waitMs, 60000)));
        }

        // Проснулись в момент краха. Те же идемпотентные записи, что и цикл: в
        // RTDB — «bang» (не затирая 'done' при выходе и не воскрешая уже удалённую
        // ноду), в Firestore — status crashed, только если игра ещё active.
        const rtdb = admin.app().database('https://protomap-1e1db-default-rtdb.europe-west1.firebasedatabase.app');
        await rtdb.ref(`crash_games/${gameId}`).transaction((cur) =>
            (cur == null || cur.s === 'done') ? undefined : { ...cur, m: data.crashPoint, s: 'bang' });

        let cashedOut = false;
        await db.runTransaction(async (tx) => {
            const g = await tx.get(fsGameRef);
            const status = g.get('status');
            if (status === 'active') {
                tx.update(fsGameRef, { status: 'crashed', finalMultiplier: data.crashPoint });
            } else if (status === 'cashed_out') {
                cashedOut = true;
            }
        });

        return cashedOut
            ? { data: { outcome: 'ended' } }
            : { data: { outcome: 'crashed', crashPoint: data.crashPoint, crashedAt: crashAt } };
    }
);

export const synthesizeArtifact = onCall(async (request) => {
    if (request.app == undefined) throw new HttpsError('failed-precondition', 'App Check required.');
    if (!request.auth) throw new HttpsError('unauthenticated', 'Auth required.');

    const uid = request.auth.uid;
    await assertNotBanned(request);
    assertEmailVerified(request.auth);

    const userRef = db.collection('users').doc(uid);
    const BASE_VALUE = 100;

    try {
        const result = await db.runTransaction(async (t) => {
            const userDoc = await t.get(userRef);
            if (!userDoc.exists) throw new HttpsError('not-found', 'User not found.');

            const userData = userDoc.data()!;
            if (userData.isBanned) throw new HttpsError('permission-denied', 'Banned.');

            const currentShards = userData.glitch_shards || 0;

            if (currentShards < 10) {
                throw new HttpsError('failed-precondition', 'Нужно 10 осколков для синтеза.');
            }

            const runePool = [
                { id: 'toast',        weight: 25, type: 'flat', val: 150 },
                { id: 'rubber_duck',  weight: 25, type: 'flat', val: 200 },
                { id: 'ram_stick',    weight: 20, type: 'flat', val: 300 },
                { id: 'energy_drink', weight: 15, type: 'mult', val: 2 },
                { id: 'gpu_fan',      weight: 10, type: 'mult', val: 3 },
                { id: 'rtx_card',     weight: 5,  type: 'mult', val: 4 },
                { id: 'source_code',  weight: 3,  type: 'mult', val: 5 },
                { id: 'banhammer',    weight: 3,  type: 'flat', val: 666 },
                { id: 'bug',          weight: 8,  type: 'flat', val: -100 },
                { id: '404_error',    weight: 6,  type: 'flat', val: -200 },
                { id: 'spaghetti',    weight: 5,  type: 'bad',  val: 0.5 },
                { id: 'blue_screen',  weight: 4,  type: 'bad',  val: 0.5 },
                { id: 'ransomware',   weight: 2,  type: 'bad',  val: 0.3 },
                { id: 'orion_tear',   weight: 0.5, type: 'super', val: 10 },
                { id: 'admin_key',    weight: 0.1, type: 'super', val: 20 }
            ];

            // ✅ ИСПРАВЛЕНО: Криптографически безопасный выбор
            const getRandomRune = () => {
                const totalWeight = runePool.reduce((sum, item) => sum + item.weight, 0);

                const buffer = crypto.randomBytes(4);
                const randomInt = buffer.readUInt32BE(0);
                let random = (randomInt / 0xFFFFFFFF) * totalWeight;

                for (const rune of runePool) {
                    if (random < rune.weight) return rune;
                    random -= rune.weight;
                }
                return runePool[0];
            };

            const runes = [getRandomRune(), getRandomRune(), getRandomRune()];

            let totalWin = BASE_VALUE;

            runes.forEach(r => { if (r.type === 'mult') totalWin += (BASE_VALUE * (r.val - 1)); });
            runes.forEach(r => { if (r.type === 'flat') totalWin += r.val; });
            runes.forEach(r => {
                if (r.type === 'bad') totalWin = Math.floor(totalWin * r.val);
                if (r.type === 'super') totalWin = Math.floor(totalWin * r.val);
            });

            if (totalWin < 50) totalWin = 50;

            const newBalance = (userData.casino_credits || 0) + totalWin;

            t.update(userRef, {
                glitch_shards: 0,
                casino_credits: newBalance,
                last_bonus_game: FieldValue.serverTimestamp(),
                econ_op: econOp('synthesize')
            });

            return {
                runes: runes.map(r => r.id),
                totalWin: totalWin,
                newBalance: newBalance
            };
        });

        return { data: result };

    } catch (e: any) {
        throw e instanceof HttpsError ? e : new HttpsError('internal', e.message);
    }
});

interface UserData {
    username?: string;
    casino_credits?: number;
    glitch_shards?: number;
    isBanned?: boolean;
    last_game_played?: admin.firestore.Timestamp;
}

interface CasinoStats {
    bank_balance: number;
}

// ===================================================================
// 🎰 УЛУЧШЕННАЯ СИСТЕМА АРТЕФАКТОВ
// ===================================================================
export const playSlotMachine = onCall(
    { secrets: ["TELEGRAM_BOT_TOKEN"] },
    async (request) => {
        if (request.app == undefined) throw new HttpsError('failed-precondition', 'App Check required.');
        if (!request.auth) throw new HttpsError('unauthenticated', 'Auth required.');

        const uid = request.auth.uid;
        await assertNotBanned(request);
        assertEmailVerified(request.auth);

        // Глобальный лимит (100 игр в час)
        await checkGlobalRateLimit(uid, 'slots', 100, 60 * 60 * 1000);

        let { bet } = request.data;
        bet = Math.floor(Number(bet));
        const MAX_BET = 1000;
        const MIN_BET = 10;

        // NaN проходил старую проверку typeof и попадал в баланс и в банк.
        if (!Number.isFinite(bet) || bet <= 0) throw new HttpsError('invalid-argument', 'Invalid bet.');
        if (bet < MIN_BET) {
            throw new HttpsError('invalid-argument', `⛔ ERROR_CODE: MORO_DETECTED.\nСистема не принимает микро-ставки.\nМинимум: ${MIN_BET} PC.`);
        }

        if (bet > MAX_BET) throw new HttpsError('invalid-argument', `Max bet is ${MAX_BET}.`);

        const userRef = db.collection('users').doc(uid);
        const bankRef = db.collection('system').doc('casino_stats');

        try {
            const result = await db.runTransaction(async (t) => {
                const userDoc = await t.get(userRef);
                const bankDoc = await t.get(bankRef);

                if (!userDoc.exists) throw new HttpsError('not-found', 'User not found.');

                const data = userDoc.data() as UserData;
                const username = data.username || "Unknown";
                const credits = data.casino_credits ?? 100;
                let currentShards = data.glitch_shards || 0;
                const MAX_SHARDS = 10;

                const lastPlayed = data.last_game_played ? data.last_game_played.toDate().getTime() : 0;
                const now = Date.now();
                if (now - lastPlayed < 3000) {
                    throw new HttpsError('resource-exhausted', 'Слишком быстро.');
                }

                let bankBalance = bankDoc.exists ? (bankDoc.data() as CasinoStats)?.bank_balance || 0 : 0;

                if (credits < bet) throw new HttpsError('failed-precondition', 'Недостаточно средств.', { reason: 'insufficient_funds' });

                // ===================================================================
                // 🎲 ГЕНЕРАЦИЯ РЕЗУЛЬТАТА
                // ===================================================================
                const roll = crypto.randomInt(0, 100000);
                let resultType = 'LOSS';

                if (roll < 100) resultType = 'JACKPOT';           // 0.1%
                else if (roll < 1100) resultType = 'GLITCH';      // 1%
                else if (roll < 2600) resultType = 'HEART';       // 1.5%
                else if (roll < 8100) resultType = 'RAM';         // 5.5%
                else if (roll < 27600) resultType = 'PAW';        // 19.5%
                else resultType = 'LOSS';                         // 72.4%

                let winMultiplier = 0;

                if (resultType === 'JACKPOT') winMultiplier = 100;
                else if (resultType === 'HEART') winMultiplier = 10;
                else if (resultType === 'RAM') winMultiplier = 5;
                else if (resultType === 'PAW') winMultiplier = 2;

                let potentialWin = Math.floor(bet * winMultiplier);
                const safeBankLimit = bankBalance * 0.9;

                // ===================================================================
                // 🏦 ЗАЩИТА БАНКА (downgrade wins если банк низкий)
                // ===================================================================
                if (potentialWin > 0 && potentialWin > safeBankLimit) {
                    console.log(`[BANK] Downgrade ${uid}: ${potentialWin} > ${safeBankLimit}`);

                    if (resultType === 'JACKPOT') {
                         resultType = 'HEART'; winMultiplier = 10; potentialWin = Math.floor(bet * 10);
                    }
                    if (potentialWin > safeBankLimit && winMultiplier > 5) {
                        resultType = 'RAM'; winMultiplier = 5; potentialWin = Math.floor(bet * 5);
                    }
                    if (potentialWin > safeBankLimit && winMultiplier > 2) {
                        resultType = 'PAW'; winMultiplier = 2; potentialWin = Math.floor(bet * 2);
                    }
                    if (potentialWin > safeBankLimit) {
                        resultType = 'LOSS'; winMultiplier = 0; potentialWin = 0;
                    }
                }

                let finalReels: string[] = [];
                let shardsToAdd = 0;
                let txNotification: string | null = null;

                const safeSymbols = ['paw', 'ram', 'heart', 'protomap_logo'];

                // ===================================================================
                // 🎨 ФОРМИРОВАНИЕ БАРАБАНОВ
                // ===================================================================
                switch (resultType) {
                    case 'JACKPOT':
                        finalReels = ['protomap_logo', 'protomap_logo', 'protomap_logo'];
                        txNotification = `🚨 *JACKPOT ALERT!* 🚨\n\nИгрок *${username}* сорвал куш!\nВыигрыш: *${potentialWin} PC* 💎`;
                        break;

                    case 'GLITCH':
                        finalReels = ['glitch-6', 'glitch-6', 'glitch-6'];
                        shardsToAdd = 10; // Полный набор сразу!
                        break;

                    case 'HEART':
                        finalReels = ['heart', 'heart', 'heart'];
                        break;

                    case 'RAM':
                        finalReels = ['ram', 'ram', 'ram'];
                        break;

                    case 'PAW':
                        finalReels = ['paw', 'paw', 'paw'];
                        break;

                    case 'LOSS':
                        // ===================================================================
                        // 🔮 НОВАЯ СИСТЕМА ВЫПАДЕНИЯ ОСКОЛКОВ
                        // ===================================================================

                        // 🏦 РАСЧЁТ МОДИФИКАТОРА БАНКА
                        // Чем меньше денег в банке, тем меньше шанс на осколки
                        const BANK_THRESHOLD_HIGH = 50000;  // Полный шанс
                        const BANK_THRESHOLD_LOW = 10000;   // Минимальный шанс

                        let bankModifier = 1.0;
                        if (bankBalance < BANK_THRESHOLD_LOW) {
                            bankModifier = 0.3; // -70% шанса
                        } else if (bankBalance < BANK_THRESHOLD_HIGH) {
                            // Линейная интерполяция между 0.3 и 1.0
                            bankModifier = 0.3 + (0.7 * (bankBalance - BANK_THRESHOLD_LOW) / (BANK_THRESHOLD_HIGH - BANK_THRESHOLD_LOW));
                        }

                        // 📉 БАЗОВЫЙ ШАНС: 5% (вместо 12%)
                        const BASE_SHARD_CHANCE = 5.0;
                        const finalShardChance = BASE_SHARD_CHANCE * bankModifier;

                        const shardRoll = crypto.randomInt(0, 10000); // 0-9999
                        const shardThreshold = Math.floor(finalShardChance * 100); // 5% = 500

                        console.log(`[SHARDS] Bank: ${bankBalance}, Modifier: ${bankModifier.toFixed(2)}, Chance: ${finalShardChance.toFixed(2)}%`);

                        if (shardRoll < shardThreshold) {
                            // 🎁 ВЫПАЛ ОСКОЛОК!
                            shardsToAdd = 1; // Всегда только 1 осколок (не 2!)

                            // Создаём барабаны с 1 осколком
                            finalReels = [
                                safeSymbols[crypto.randomInt(0, 4)],
                                safeSymbols[crypto.randomInt(0, 4)],
                                safeSymbols[crypto.randomInt(0, 4)]
                            ];

                            // Ставим осколок на случайную позицию
                            const glitchPosition = crypto.randomInt(0, 3);
                            finalReels[glitchPosition] = 'glitch-6';

                            console.log(`[SHARDS] ✨ Shard dropped for ${uid}! (1/10)`);

                        } else {
                            // ❌ НЕ ВЫПАЛ - обычный проигрыш

                            // 30% шанс на "near miss" (почти выигрыш)
                            const nearMissRoll = crypto.randomInt(0, 100);
                            if (nearMissRoll < 30) {
                                const teaseSym = safeSymbols[crypto.randomInt(0, 4)];
                                const trashSym = safeSymbols.filter(s => s !== teaseSym)[crypto.randomInt(0, 3)];

                                finalReels = [teaseSym, teaseSym, trashSym]
                                    .map(v => ({ v, s: crypto.randomInt(0, 1000000) }))
                                    .sort((a, b) => a.s - b.s)
                                    .map(({ v }) => v);
                            } else {
                                // Полностью случайные символы
                                do {
                                    finalReels = [
                                        safeSymbols[crypto.randomInt(0, 4)],
                                        safeSymbols[crypto.randomInt(0, 4)],
                                        safeSymbols[crypto.randomInt(0, 4)]
                                    ];
                                } while (finalReels[0] === finalReels[1] && finalReels[1] === finalReels[2]);
                            }
                        }
                        break;
                }

                // ===================================================================
                // 💰 ОБНОВЛЕНИЕ БАЛАНСОВ
                // ===================================================================
                const finalCalc = credits - bet + potentialWin;
                let newBankBalance = bankBalance + bet - potentialWin;
                if (newBankBalance < 0) newBankBalance = 0;

                let newShards = currentShards + shardsToAdd;
                if (newShards > MAX_SHARDS) newShards = MAX_SHARDS;

                t.update(userRef, {
                    casino_credits: finalCalc,
                    last_game_played: admin.firestore.FieldValue.serverTimestamp(),
                    glitch_shards: newShards,
                    econ_op: econOp('slots', bet)
                });

                t.set(bankRef, { bank_balance: newBankBalance }, { merge: true });

                console.log(`[SLOTS] ${uid} | Bet:${bet} | Win:${potentialWin} | Shards:+${shardsToAdd} (${newShards}/10) | Bank:${newBankBalance}`);

                return {
                    reels: finalReels,
                    winAmount: potentialWin,
                    newBalance: finalCalc,
                    shards: newShards,
                    shardsAdded: shardsToAdd,
                    notification: txNotification
                };
            });

            if ((result as any).notification) {
                sendToCasinoChat((result as any).notification).catch(console.error);
            }
            delete (result as any).notification;

            return { data: result };

        } catch (error: any) {
            console.error("[SLOTS ERROR]:", error);
            if (error.code) throw error;
            throw new HttpsError('internal', 'Game error.');
        }
    }
);

// ===================================================================
// 🔒 SECURITY FIX #8: Исправленный playCoinFlip
// ===================================================================
export const playCoinFlip = onCall(async (request) => {
    if (request.app == undefined) throw new HttpsError('failed-precondition', 'App Check required.');
    if (!request.auth) throw new HttpsError('unauthenticated', 'Auth required.');

    const uid = request.auth.uid;
    await assertNotBanned(request);
    assertEmailVerified(request.auth);

    // ✅ НОВОЕ: Глобальный лимит (200 флипов в час)
    await checkGlobalRateLimit(uid, 'coinflip', 200, 60 * 60 * 1000);

    let { bet } = request.data;
    const { choice } = request.data;
    bet = Math.floor(Number(bet));

    // NaN проходил старую проверку typeof: баланс игрока и общий банк
    // становились NaN, а банк потом читался как 0 — и монетка проигрывала всем.
    if (!Number.isFinite(bet) || bet <= 0) throw new HttpsError('invalid-argument', 'Invalid bet.');

    // Минимум — как у слотов и у кнопки «−» на сайте. До 21.10.2026 сервер
    // принимал и ставку в 1 PC. Потолок — доля банка, проверка в транзакции.
    const MIN_BET = 10;
    if (bet < MIN_BET) throw new HttpsError('invalid-argument', `Минимальная ставка — ${MIN_BET} PC.`);
    if (choice !== 'heads' && choice !== 'tails') throw new HttpsError('invalid-argument', 'Invalid choice.');

    const userRef = db.collection('users').doc(uid);
    const bankRef = db.collection('system').doc('casino_stats');

    try {
        const result = await db.runTransaction(async (t) => {
            const userDoc = await t.get(userRef);
            const bankDoc = await t.get(bankRef);

            if (!userDoc.exists) throw new HttpsError('not-found', 'User not found.');

            const data = userDoc.data() as any;
            const credits = data.casino_credits ?? 100;
            let bankBalance = bankDoc.exists ? (bankDoc.data()?.bank_balance || 0) : 0;

            if (credits < bet) throw new HttpsError('failed-precondition', 'Недостаточно средств.', { reason: 'insufficient_funds' });

            const WIN_MULTIPLIER = 1.95;
            const potentialWin = Math.floor(bet * WIN_MULTIPLIER);

            // Потолок ставки — доля банка, как у Плинко: один бросок забирает не
            // больше 5 % банка (чистый выигрыш — 0,95 ставки). Считается по тому
            // банку, из которого и заплатим. До 21.10.2026 потолка не было, а
            // ставка, которую банк не покрывал, молча проигрывала.
            // Точный потолок выдал бы банк (банк ≈ 19 × потолок), поэтому он
            // округляется вниз до ступени — по ней виден только диапазон банка.
            const maxBet = betTier(Math.floor((bankBalance * 0.05) / 0.95));
            if (maxBet < MIN_BET) {
                throw new HttpsError('failed-precondition', 'Банк казино почти пуст — монетка откроется, когда он пополнится.', { reason: 'bank_limit' });
            }
            if (bet > maxBet) {
                throw new HttpsError('invalid-argument', `Сейчас ставка до ${maxBet} PC.`, { reason: 'bet_too_high', maxBet });
            }

            // ✅ ИСПРАВЛЕНО: crypto.randomInt вместо Math.random()
            const outcome = crypto.randomInt(0, 2) === 0 ? 'heads' : 'tails';

            const hasWon = choice === outcome;
            let finalBalance = credits - bet;
            let newBankBalance = bankBalance + bet;

            if (hasWon) {
                finalBalance += potentialWin;
                newBankBalance -= potentialWin;
            }

            t.update(userRef, { casino_credits: finalBalance, econ_op: econOp('coinflip', bet) });
            t.set(bankRef, { bank_balance: newBankBalance }, { merge: true });

            return {
                outcome,
                hasWon,
                newBalance: finalBalance,
                creditsChange: hasWon ? (potentialWin - bet) : -bet
            };
        });
        return { data: result };
    } catch (error: any) {
        if (error.code) throw error;
        throw new HttpsError('internal', 'Game error.');
    }
});

// ===================================================================
// 🎯 ПЛИНКО: путь шарика решает сервер, ставка — доля общего банка
// ===================================================================
export const playPlinko = onCall(async (request) => {
    if (request.app == undefined) throw new HttpsError('failed-precondition', 'App Check required.');
    if (!request.auth) throw new HttpsError('unauthenticated', 'Auth required.');

    const uid = request.auth.uid;
    await assertNotBanned(request);
    assertEmailVerified(request.auth);

    if (process.env.FUNCTIONS_EMULATOR !== 'true' && !isPlinkoOpen(Date.now())) {
        throw new HttpsError('failed-precondition', 'Плинко откроется 20 октября.');
    }

    // Бросок — до 10 шариков; 30 бросков в минуту хватает, чтобы играть без пауз.
    await checkGlobalRateLimit(uid, 'plinko', 30, 60 * 1000);

    const bet = Math.floor(Number(request.data?.bet));
    const balls = Math.floor(Number(request.data?.balls ?? 1));
    if (!Number.isFinite(bet) || bet < PLINKO_MIN_BET) {
        throw new HttpsError('invalid-argument', `Минимальная ставка — ${PLINKO_MIN_BET} PC за шарик.`);
    }
    if (!Number.isFinite(balls) || balls < 1 || balls > PLINKO_MAX_BALLS) {
        throw new HttpsError('invalid-argument', `За бросок — от 1 до ${PLINKO_MAX_BALLS} шариков.`);
    }

    const userRef = db.collection('users').doc(uid);
    const bankRef = db.collection('system').doc('casino_stats');

    try {
        const result = await db.runTransaction(async (t) => {
            const userDoc = await t.get(userRef);
            const bankDoc = await t.get(bankRef);
            if (!userDoc.exists) throw new HttpsError('not-found', 'User not found.');

            const credits = userDoc.data()?.casino_credits ?? 100;
            const bank = bankDoc.exists ? (bankDoc.data()?.bank_balance || 0) : 0;

            // Лимит считается от банка внутри транзакции — по тому банку, из которого и заплатим.
            // Сам банк игроку не отдаём: ни в ответе, ни в тексте ошибки.
            const maxBet = plinkoMaxBet(bank);
            if (maxBet < PLINKO_MIN_BET) {
                throw new HttpsError('failed-precondition', 'Банк казино почти пуст — Плинко откроется, когда он пополнится.', { reason: 'bank_limit' });
            }
            if (bet > maxBet) {
                throw new HttpsError('invalid-argument', `Сейчас ставка до ${maxBet} PC за шарик.`, { reason: 'bet_too_high', maxBet });
            }

            const stake = bet * balls;
            // NaN в балансе проходит любое сравнение «<» как false и утёк бы в банк.
            if (!Number.isFinite(credits) || credits < stake) {
                throw new HttpsError('failed-precondition', 'Недостаточно средств.', { reason: 'insufficient_funds' });
            }

            const drops = Array.from({ length: balls }, () => {
                const { path, slot } = dropBall(() => crypto.randomInt(0, 2));
                return { path, slot, payout: plinkoPayout(bet, slot) };
            });
            const win = drops.reduce((sum, drop) => sum + drop.payout, 0);
            const newBalance = credits - stake + win;
            const newBank = bank + stake - win;

            // Приз ивента: первый шарик в крайней лунке приносит рамку, если её ещё нет
            // и открыто окно призового документа. Документ читается, только когда шарик
            // туда попал, — все чтения транзакции идут до записей.
            let prizeIndex = -1;
            const owned: string[] = userDoc.data()?.owned_items || [];
            const hit = drops.findIndex((drop) => PLINKO_PRIZE_SLOTS.includes(drop.slot));
            if (hit >= 0 && !owned.includes(PLINKO_PRIZE_ITEM)) {
                const prizeDoc = await t.get(db.collection('shop_items').doc(PLINKO_PRIZE_ITEM));
                if (isPlinkoPrizeOpen(prizeDoc.data(), owned, Date.now())) prizeIndex = hit;
            }

            t.update(userRef, {
                casino_credits: newBalance,
                econ_op: econOp('plinko', `${balls}x${bet}`),
                ...(prizeIndex >= 0 ? { owned_items: FieldValue.arrayUnion(PLINKO_PRIZE_ITEM) } : {})
            });
            t.set(bankRef, { bank_balance: newBank }, { merge: true });

            console.log(`[PLINKO] ${uid} | ${balls}x${bet} | Win:${win} | Bank:${newBank}${prizeIndex >= 0 ? ' | Prize' : ''}`);
            return {
                drops: drops.map((drop, i) => ({ ...drop, prize: i === prizeIndex })),
                stake,
                win,
                newBalance,
                maxBet: plinkoMaxBet(newBank),
                prize: prizeIndex >= 0 ? PLINKO_PRIZE_ITEM : null
            };
        });
        return { data: result };
    } catch (error: any) {
        if (error instanceof HttpsError) throw error;
        console.error('[PLINKO ERROR]:', error);
        throw new HttpsError('internal', 'Game error.');
    }
});

// Состояние Плинко перед игрой: лимит ставки за шарик и разыгрывается ли приз.
// Сайт считает это сам на сервере (casino/plinko/+page.server.ts), а приложению
// банк закрыт правилами — поэтому функция. Сумму банка не отдаёт.
export const getPlinkoState = onCall(async (request) => {
    if (request.app == undefined) throw new HttpsError('failed-precondition', 'App Check required.');
    if (!request.auth) throw new HttpsError('unauthenticated', 'Auth required.');

    const uid = request.auth.uid;
    await assertNotBanned(request);
    assertEmailVerified(request.auth);

    const [bankDoc, prizeDoc, userDoc] = await Promise.all([
        db.collection('system').doc('casino_stats').get(),
        db.collection('shop_items').doc(PLINKO_PRIZE_ITEM).get(),
        db.collection('users').doc(uid).get(),
    ]);
    const bank = Number(bankDoc.data()?.bank_balance);
    const owned: string[] = userDoc.data()?.owned_items || [];
    const isEmulator = process.env.FUNCTIONS_EMULATOR === 'true';
    return {
        data: {
            open: isEmulator || isPlinkoOpen(Date.now()),
            maxBet: Number.isFinite(bank) ? plinkoMaxBet(bank) : (isEmulator ? 500 : 0),
            prizeAvailable: isPlinkoPrizeOpen(prizeDoc.data(), owned, Date.now())
        }
    };
});

export const getLeaderboard = onCall( async (request) => {
    if (request.app == undefined) {
        throw new HttpsError('failed-precondition', 'The function must be called from an App Check verified app.');
    }
    if (!request.auth) throw new HttpsError('unauthenticated', 'Auth required.');

    const HIDDEN_UIDS = [
        'MPe5KwdlsJU4pPxCEBydmMGgGTw1',
        'XT2NDfkr9wUFl3d1Eh6imTEdlxt2'
    ];

    try {
        const snapshot = await db.collection('users')
            .orderBy('casino_credits', 'desc')
            .limit(15)
            .get();

        const leaderboard = snapshot.docs
            .map(doc => {
                const data = doc.data();
                return {
                    uid: doc.id,
                    username: data.username || 'Неизвестный',
                    avatar_url: data.avatar_url || '',
                    casino_credits: data.casino_credits || 0,
                    equipped_frame: data.equipped_frame || null
                };
            })
            .filter(user => !HIDDEN_UIDS.includes(user.uid))
            .slice(0, 10);

        return { data: leaderboard };

    } catch (error) {
        console.error("Leaderboard error:", error);
        throw new HttpsError('internal', 'Не удалось загрузить списки лидеров.');
    }
});

// ===================================================================
// 🔒 SECURITY FIX #9: Исправленный getDistrictCenterCoords
// ===================================================================
async function getDistrictCenterCoords(lat: number, lng: number): Promise<[string, number, number] | null> {
    const userAgent = process.env.NOMINATIM_USER_AGENT || 'ProtoMap/1.0';
    try {
        const revUrl = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&accept-language=ru&zoom=18`;
        const revRes = await fetch(revUrl, { headers: { 'User-Agent': userAgent } });
        if (!revRes.ok) return null;

        const revData = await revRes.json() as any;
        if (!revData.address) return null;

        const addr = revData.address;

        const cityName = addr.city || addr.town || addr.village || addr.hamlet || addr.municipality || addr.county;
        const stateName = addr.state || addr.region || addr.province;
        const countryName = addr.country;

        const locationHierarchy = {
            microdistrict: addr.suburb || addr.neighbourhood || addr.residential,
            district: addr.city_district || addr.borough || addr.quarter,
            city: cityName,
            state: stateName,
            country: countryName
        };

        const attempts = [
            { level: 'Micro', q: locationHierarchy.microdistrict },
            { level: 'District', q: locationHierarchy.district },
            { level: 'City', q: locationHierarchy.city }
        ];

        for (const attempt of attempts) {
            if (!attempt.q) continue;

            const queryParts = [
                attempt.q,
                (attempt.level !== 'City' && attempt.q !== locationHierarchy.city) ? locationHierarchy.city : null,
                locationHierarchy.state,
                locationHierarchy.country
            ].filter(Boolean);

            const q = queryParts.join(', ');

            await new Promise(r => setTimeout(r, 1000));

            const searchUrl = `https://nominatim.openstreetmap.org/search?format=json&limit=1&accept-language=ru&q=${encodeURIComponent(q)}`;
            const searchRes = await fetch(searchUrl, { headers: { 'User-Agent': userAgent } });

            if (!searchRes.ok) continue;

            const searchData = await searchRes.json() as any[];
            if (searchData && searchData.length > 0) {
                return [attempt.q, parseFloat(searchData[0].lat), parseFloat(searchData[0].lon)];
            }
        }

        if (cityName) {
            // ✅ ИСПРАВЛЕНО: secureJitter вместо Math.random()
            const jitterLat = secureJitter(lat, 0.01);
            const jitterLng = secureJitter(lng, 0.01);
            return [cityName, jitterLat, jitterLng];
        }

        return null;
    } catch (e) {
        console.error("Geocoding Error:", e);
        return null;
    }
}

// Старое Android-приложение (by.iposdev.protomap) присылает свою точку как
// ручную (isManual), а когда его геокодер не срабатывает — точный GPS. Ручная
// точка хранится как есть и уходит на публичную карту, поэтому точки этого
// приложения сервер всегда сводит к центру района, как GPS сайта.
const OLD_ANDROID_APP_IDS = [
    '1:779680752096:android:b66e3d8413d67942c80b85', // by.iposdev.protomap
    '1:779680752096:android:bc4b65e43e4e86ddc80b85', // by.iposdev.protomap.debug
];

export const addOrUpdateLocation = onCall(async (request) => {
    if (request.app == undefined) {
        throw new HttpsError('failed-precondition', 'The function must be called from an App Check verified app.');
    }

    if (!request.auth) {
        throw new HttpsError('unauthenticated', 'Auth required.');
    }

    const uid = request.auth.uid;
    await assertNotBanned(request);

    const { lat, lng } = request.data;
    const isManual = Boolean(request.data.isManual) && !OLD_ANDROID_APP_IDS.includes(request.app.appId);

    if (!lat || !lng || typeof lat !== 'number' || typeof lng !== 'number') {
        throw new HttpsError('invalid-argument', 'Invalid coordinates.');
    }

    const userRef = db.collection("users").doc(uid);
    const userDoc = await userRef.get();

    if (!userDoc.exists) {
        throw new HttpsError('not-found', 'User profile not found.');
    }

    const userData = userDoc.data()!;
    const lastUpdate = userData.last_location_update ? userData.last_location_update.toMillis() : 0;

    if (Date.now() - lastUpdate < 10000) {
        throw new HttpsError('resource-exhausted', 'Please wait 10 seconds before updating location.');
    }

    let finalLat = lat;
    let finalLng = lng;
    let cityName = "Unknown Location";

    if (isManual) {
        const userAgent = process.env.NOMINATIM_USER_AGENT || 'ProtoMap/1.0';
        const revUrl = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&accept-language=ru&zoom=10`;

        try {
            const revRes = await fetch(revUrl, { headers: { 'User-Agent': userAgent } });
            if (revRes.ok) {
                const revData = await revRes.json() as any;
                const addr = revData.address;
                cityName = addr.city || addr.town || addr.village || addr.hamlet || addr.county || addr.state || "Custom Location";
            }
        } catch (e) {
            console.error("Manual geo lookup failed:", e);
        }
    } else {
        const place = await getDistrictCenterCoords(lat, lng);
        if (!place) {
            throw new HttpsError('internal', 'Geocoding failed. Try again.');
        }
        cityName = place[0];
        finalLat = place[1];
        finalLng = place[2];
    }

    const batch = db.batch();
    const locRef = db.collection("locations");
    const q = await locRef.where("user_id", "==", uid).limit(1).get();

    if (!q.empty) {
        batch.update(locRef.doc(q.docs[0].id), {
            latitude: finalLat,
            longitude: finalLng,
            city: cityName
        });
    } else {
        const newDoc = locRef.doc();
        batch.set(newDoc, {
            latitude: finalLat,
            longitude: finalLng,
            city: cityName,
            user_id: uid
        });
    }

    batch.update(userRef, { last_location_update: FieldValue.serverTimestamp() });

    await batch.commit();
    await clearMapCache();

    return {
        status: 'success',
        message: isManual ? 'Координаты установлены точно!' : 'Геолокация обновлена (Центр района).',
        foundCity: cityName,
        placeLat: finalLat,
        placeLng: finalLng
    };
});

export const getLocations = onRequest({ cors: false }, async (request, response) => {
    if (handleCors(request, response)) return;

    response.set('Cache-Control', 'public, max-age=300, s-maxage=600');

    const CACHE_DOC_REF = db.collection('system').doc('map_cache');
    const CACHE_DURATION_MS = 24 * 60 * 60 * 1000;

    try {
        const now = Date.now();

        const cacheSnap = await CACHE_DOC_REF.get();
        let cacheData = cacheSnap.exists ? cacheSnap.data() : null;

        if (cacheData && cacheData.updatedAt && (now - cacheData.updatedAt.toMillis() < CACHE_DURATION_MS)) {
            response.status(200).json({ data: JSON.parse(cacheData.payload) });
            return;
        }

        console.log("Cache expired or missing. Rebuilding map data...");

        const locSnap = await db.collection("locations").get();
        if (locSnap.empty) {
            response.status(200).json({ data: [] });
            return;
        }

        const userIds = [...new Set(locSnap.docs.map(d => d.data().user_id).filter(Boolean))];
        const usersMap = new Map();

        for (let i = 0; i < userIds.length; i += 30) {
            const chunk = userIds.slice(i, i + 30);
            const uSnap = await db.collection("users").where(admin.firestore.FieldPath.documentId(), "in", chunk).get();
            uSnap.forEach(doc => usersMap.set(doc.id, doc.data()));
        }

        const results = locSnap.docs.map(doc => {
            const loc = doc.data();
            const user = usersMap.get(loc.user_id);
            if (!user) return null;
            if (user.isBanned === true) return null;  // забаненных на карте не показываем
            return {
                lat: loc.latitude,
                lng: loc.longitude,
                city: loc.city,
                user: {
                    uid: loc.user_id || null,           // [ЭТАП 3] UID для ссылок на профиль
                    username: user.username || "Unknown",
                    avatar_url: user.avatar_url || null,
                    status: user.status || null,
                    equipped_frame: user.equipped_frame || null
                }
            };
        }).filter(Boolean);

        await CACHE_DOC_REF.set({
            payload: JSON.stringify(results),
            updatedAt: FieldValue.serverTimestamp()
        });

        response.status(200).json({ data: results });

    } catch (e) {
        console.error("Map Error:", e);
        response.status(500).json({ error: "Error fetching map" });
    }
});

export const deleteLocation = onCall({ cors: ALLOWED_ORIGINS }, async (request) => {
    if (request.app == undefined) {
        throw new HttpsError('failed-precondition', 'The function must be called from an App Check verified app.');
    }
    if (!request.auth) throw new HttpsError('unauthenticated', 'Auth required.');

    const uid = request.auth.uid;
    await assertNotBanned(request);

    try {
        const q = await db.collection("locations").where("user_id", "==", uid).limit(1).get();
        if (!q.empty) {
            await q.docs[0].ref.delete();
            await clearMapCache();
            return { status: 'success', message: 'Метка удалена.' };
        }
        return { status: 'success', message: 'Метка не найдена.' };
    } catch (e) {
        throw new HttpsError('internal', 'Error deleting location.');
    }
});

export const updateProfileData = onCall(async (request) => {
    if (request.app == undefined) {
        throw new HttpsError('failed-precondition', 'The function must be called from an App Check verified app.');
    }
    if (!request.auth) throw new HttpsError("unauthenticated", "Auth required.");

    const uid = request.auth.uid;
    await assertNotBanned(request);

    const data = request.data;
    const fields: any = {};

    if (typeof data.status === 'string') fields.status = data.status.trim().substring(0, 100);
    if (typeof data.about_me === 'string') fields.about_me = data.about_me.trim();

    if (typeof data.about_me === 'string') {
        fields.about_me = data.about_me.trim().substring(0, 500);
    }

    if (data.socials) {
        const ALLOWED_SOCIALS = ['telegram', 'discord', 'vk', 'twitter', 'website'];

        for (const [k, v] of Object.entries(data.socials)) {
            if (!ALLOWED_SOCIALS.includes(k)) {
                throw new HttpsError('invalid-argument', `Unknown social: ${k}`);
            }

            if (typeof v !== 'string') {
                throw new HttpsError('invalid-argument', `${k} must be string`);
            }

            const val = (v as string).trim();
            if (val) {
                fields[`socials.${k}`] = val.substring(0, 200);
            } else {
                fields[`socials.${k}`] = FieldValue.delete();
            }
        }
    }

    if (Object.keys(fields).length === 0) return { message: "Нет изменений." };

    try {
        await db.collection('users').doc(uid).update(fields);
        if (fields.status) {
            await clearMapCache();
        }
        return { message: "Профиль обновлен!" };
    } catch (e) {
        throw new HttpsError("internal", "Save error.");
    }
});


// ===================================================================
// 🔍 CLOUD VISION: SafeSearch Helper
// ===================================================================
/**
 * Клиент Cloud Vision создаётся лениво, при первом обращении.
 *
 * Раньше он создавался на верхнем уровне модуля — и это ломало деплой.
 * Конструктор `ImageAnnotatorClient` запускает поиск учётных данных и стучится
 * на metadata-сервер GCP. При сборке (`firebase deploy`) кода нет ни на какой
 * машине с этим сервером, попытки отваливаются по таймауту, и анализ исходников
 * не укладывается в отведённые 10 секунд:
 *
 *   Error: User code failed to load. Cannot determine backend specification.
 *   Timeout after 10000.
 *
 * Из-за этого часть функций (telegramWebhook, шагомер, рефералка) годами
 * оставалась в старом регионе us-central1 — деплой до них просто не доходил.
 *
 * Правило общее: в модулях Cloud Functions не создавать на верхнем уровне
 * ничего, что ходит в сеть или ищет credentials. Только внутри обработчика.
 */
let visionClientInstance: InstanceType<typeof vision.ImageAnnotatorClient> | null = null;

function getVisionClient() {
    if (!visionClientInstance) {
        visionClientInstance = new vision.ImageAnnotatorClient();
    }
    return visionClientInstance;
}

async function checkImageSafety(imageBase64: string): Promise<{
    safe: boolean;
    reason?: string;
    skipped?: boolean;
}> {
    const MONTHLY_LIMIT = 800; // Бесплатно 1000/мес, берём 800 как буфер

    const now = new Date();
    const monthKey = `${now.getFullYear()}_${now.getMonth() + 1}`; // Например: "2025_6"
    const statsRef = db.collection("system").doc("vision_stats");

    let shouldSkip = false;

    await db.runTransaction(async (t) => {
        const doc = await t.get(statsRef);
        const data = doc.data() || {};
        const currentCount = data[monthKey] || 0;

        if (currentCount >= MONTHLY_LIMIT) {
            shouldSkip = true;
            return;
        }

        t.set(statsRef, {
            [monthKey]: currentCount + 1,
            lastUpdated: FieldValue.serverTimestamp()
        }, { merge: true });
    });

    if (shouldSkip) {
        console.warn("[VISION] Monthly limit reached, skipping check. Avatar queued for manual review.");
        return { safe: true, skipped: true };
    }

    const base64Data = imageBase64.replace(/^data:image\/\w+;base64,/, "");

    try {
        const [result] = await getVisionClient().safeSearchDetection({
            image: { content: base64Data }
        });

        const safeSearch = result.safeSearchAnnotation;
        if (!safeSearch) {
            console.warn("[VISION] No safeSearch annotation returned.");
            return { safe: true };
        }

        const BLOCK_LEVELS = ["LIKELY", "VERY_LIKELY"];

        if (BLOCK_LEVELS.includes(String(safeSearch.adult || ""))) {
            return { safe: false, reason: "adult_content" };
        }
        if (BLOCK_LEVELS.includes(String(safeSearch.violence || ""))) {
            return { safe: false, reason: "violent_content" };
        }
        if (BLOCK_LEVELS.includes(String(safeSearch.racy || ""))) {
            return { safe: false, reason: "racy_content" };
        }

        return { safe: true };

    } catch (visionError: any) {
        console.error("[VISION] API error:", visionError.message);
        return { safe: true, skipped: true };
    }
}

export const uploadAvatar = onCall(
    { secrets:["CLOUDINARY_CLOUD_NAME", "CLOUDINARY_API_KEY", "CLOUDINARY_API_SECRET", "TELEGRAM_BOT_TOKEN"] },
    async (request) => {
        if (request.app == undefined) {
            throw new HttpsError("failed-precondition", "The function must be called from an App Check verified app.");
        }
        if (!request.auth) throw new HttpsError("unauthenticated", "Auth required.");

        const uid = request.auth.uid;
        await assertNotBanned(request);

        const { imageBase64 } = request.data;
        if (!imageBase64?.startsWith("data:image/")) {
            throw new HttpsError("invalid-argument", "Bad image.");
        }

        // 🔒 Rate limit: не чаще 1 раза в 10 минут
        const userRef = db.collection("users").doc(uid);
        const userDoc = await userRef.get();
        if (userDoc.exists) {
            const lastUpload = userDoc.data()?.last_avatar_upload;
            if (lastUpload && Date.now() - lastUpload.toMillis() < 10 * 60 * 1000) {
                const minutesLeft = Math.ceil((10 * 60 * 1000 - (Date.now() - lastUpload.toMillis())) / 60000);
                throw new HttpsError("resource-exhausted", `Загружать аватар можно раз в 10 минут. Подождите ещё ${minutesLeft} мин.`);
            }
        }

        // ===================================================================
        // ☁️ ШАГ 1: Загрузка в Cloudinary (СНАЧАЛА ГРУЗИМ)
        // ===================================================================
        const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
        const apiKey = process.env.CLOUDINARY_API_KEY;
        const apiSecret = process.env.CLOUDINARY_API_SECRET;

        if (!cloudName || !apiKey || !apiSecret) {
            console.error("Cloudinary credentials missing");
            throw new HttpsError("internal", "Service configuration error");
        }

        cloudinary.config({
            cloud_name: cloudName,
            api_key: apiKey,
            api_secret: apiSecret,
            secure: true,
        });

        let newAvatarUrl = "";
        try {
            const res = await cloudinary.uploader.upload(imageBase64, {
                folder: "protomap_avatars",
                public_id: uid,
                overwrite: true,
                format: "webp",
                transformation:[{ width: 256, height: 256, crop: "fill", gravity: "face" }]
            });
            newAvatarUrl = res.secure_url;

            // СРАЗУ ОБНОВЛЯЕМ ПРОФИЛЬ (Пользователь не ждет модерации)
            await userRef.update({
                avatar_url: newAvatarUrl,
                last_avatar_upload: FieldValue.serverTimestamp()
            });
            await clearMapCache();
        } catch (e) {
            throw new HttpsError("internal", "Upload failed.");
        }

        // ===================================================================
        // 🔍 ШАГ 2: Тихая проверка Cloud Vision (ПОСТ-МОДЕРАЦИЯ)
        // ===================================================================
        const safetyResult = await checkImageSafety(imageBase64);

        if (!safetyResult.safe) {
            // Пишем в логи, что аватар "на проверке", а не заблокирован
            await db.collection("moderation_flags").add({
                uid,
                reason: safetyResult.reason || "unknown",
                type: "avatar_flagged_for_review",
                url: newAvatarUrl, // Сохраняем ссылку в БД для удобства
                createdAt: FieldValue.serverTimestamp()
            });

            console.warn(`[VISION] Flagged avatar for ${uid}. Reason: ${safetyResult.reason}`);

            const botToken = process.env.TELEGRAM_BOT_TOKEN;
            const chatId = process.env.TELEGRAM_CHAT_ID;

            if (botToken && chatId) {
                const username = userDoc.data()?.username || uid;
                // ИСПРАВЛЕНИЕ #1: URL внутри MarkdownV2-ссылки НЕ экранируется —
                // только текстовая часть caption. escapeMarkdownV2 применяем только
                // к пользовательским данным, а не к служебным символам разметки.
                const adminLink = "https://proto-map.vercel.app/admin/users";

                // ИСПРАВЛЕНИЕ #2: Скобки вокруг uid экранируем через \\( в JS-строке
                // (одиночный \( в шаблоне), а НЕ через escapeMarkdownV2 — иначе будет
                // двойное экранирование \\\\( которое Telegram отклоняет с 400.
                const caption = `⚠️ *ПОДОЗРИТЕЛЬНАЯ АВАТАРКА*\n\n`
                    + `👤 Юзер: \`${escapeMarkdownV2(username)}\` \\(${escapeMarkdownV2(uid)}\\)\n`
                    + `🚨 Причина: \`${escapeMarkdownV2(safetyResult.reason || "unknown")}\`\n\n`
                    + `_Аватар уже установлен, но требует твоего взгляда\\._\n`
                    + `[Перейти в Админку](${adminLink})`;

                // 📸 ОТПРАВЛЯЕМ САМУ КАРТИНКУ (sendPhoto вместо sendMessage)
                // ИСПРАВЛЕНИЕ #3: Логируем ответ Telegram — если придёт 400/403,
                // причина будет видна в Firebase → Functions → Logs.
                // ИСПРАВЛЕНИЕ #4: chatId.trim() — защита от пробелов в secret.
                try {
                    const tgRes = await fetch(`https://api.telegram.org/bot${botToken}/sendPhoto`, {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                            chat_id: chatId.trim(),
                            photo: newAvatarUrl,
                            caption: caption,
                            parse_mode: "MarkdownV2"
                        })
                    });
                    if (!tgRes.ok) {
                        const errBody = await tgRes.text();
                        console.error(`[VISION] Telegram sendPhoto failed: HTTP ${tgRes.status}`, errBody);
                    } else {
                        console.log(`[VISION] Telegram sendPhoto OK for uid=${uid}`);
                    }
                } catch (e) {
                    console.error("[VISION] Telegram sendPhoto network error:", e);
                }
            }

            // МЫ БОЛЬШЕ НЕ ВЫКИДЫВАЕМ ОШИБКУ: throw new HttpsError(...) удален!
        } else if (safetyResult.skipped) {
            // Очередь ручной модерации при исчерпании лимитов Vision
            await db.collection("moderation_queue").add({
                uid,
                type: "avatar_pending_review",
                reason: "vision_limit_reached",
                url: newAvatarUrl,
                createdAt: FieldValue.serverTimestamp(),
                status: "pending"
            });
        }

        // Возвращаем успех пользователю в любом случае
        return { avatarUrl: newAvatarUrl };
    }
);

function escapeMarkdownV2(text: string): string {
    const sourceText = String(text || '');
    const charsToEscape = ['_', '*', '[', ']', '(', ')', '~', '`', '>', '#', '+', '-', '=', '|', '{', '}', '.', '!'];
    let escapedText = sourceText;
    for (const char of charsToEscape) {
        escapedText = escapedText.replace(new RegExp('\\' + char, 'g'), '\\' + char);
    }
    return escapedText;
}

interface ReportData {
    type: 'comment' | 'profile' | 'tree_ornament';
    reportedContentId: string;
    profileOwnerUid: string;
    reason: string;
    reportedUsername?: string;
    reporterUsername?: string;
    reportedUserUid?: string;
    profileOwnerUsername?: string;
}

export const reportContent = onCall(
    { secrets: ["TELEGRAM_BOT_TOKEN"] },
    async (request) => {
        if (request.app == undefined) {
        throw new HttpsError('failed-precondition', 'The function must be called from an App Check verified app.');
        }
        if (!request.auth) {
            throw new HttpsError("unauthenticated", "Auth required.");
        }

        await assertNotBanned(request);

        const reporterUid = request.auth.uid;

        const {
            type,
            reportedContentId,
            profileOwnerUid,
            reason,
            reportedUsername,
            reporterUsername,
            reportedUserUid,
            profileOwnerUsername
        } = request.data as ReportData;

        if (!type || !reportedContentId || !profileOwnerUid || !reason) {
            throw new HttpsError("invalid-argument", "Missing data.");
        }

        try {
            let reportedContentText = '';

            if (type === 'comment') {
                const commentDoc = await db.collection('users')
                    .doc(profileOwnerUid)
                    .collection('comments')
                    .doc(reportedContentId)
                    .get();

                if (commentDoc.exists) {
                    reportedContentText = commentDoc.data()?.text || '';
                }
            } else if (type === 'tree_ornament') {
                const ornamentDoc = await db.collection('newyear_tree_2027')
                    .doc(reportedContentId)
                    .get();

                if (ornamentDoc.exists) {
                    const data = ornamentDoc.data() || {};
                    reportedContentText = data.wish ? String(data.wish) : `[skin: ${data.skin || 'unknown'}]`;
                }
            }

            await db.collection('reports').add({
                type,
                reportedContentId,
                profileOwnerUid,
                reporterUid,
                reason,
                reportedUsername: reportedUsername || null,
                reporterUsername: reporterUsername || null,
                profileOwnerUsername: profileOwnerUsername || null,
                reportedContentText: reportedContentText || null,
                status: 'new',
                createdAt: FieldValue.serverTimestamp()
            });

            const botToken = process.env.TELEGRAM_BOT_TOKEN;
            const chatId = process.env.TELEGRAM_CHAT_ID;

            if (botToken && chatId) {
                const BASE = "https://proto-map.vercel.app";

                // reporter — uid всегда известен из request.auth
                const reporterLink = reporterUsername
                    ? `[${escapeMarkdownV2(reporterUsername)}](${BASE}/u/${reporterUid})`
                    : `\`${reporterUid}\``;

                // reported user — uid если передан явно, для profile-репорта берём reportedContentId
                const resolvedReportedUid = reportedUserUid
                    ?? (type === 'profile' ? reportedContentId : null);
                const reportedUserLink = resolvedReportedUid
                    ? `[${escapeMarkdownV2(reportedUsername ?? resolvedReportedUid)}](${BASE}/u/${resolvedReportedUid})`
                    : reportedUsername
                        ? `[${escapeMarkdownV2(reportedUsername)}](${BASE}/u/${encodeURIComponent(reportedUsername)})`
                        : `\`UID: ${reportedContentId}\``;

                // profile owner — uid всегда передаётся в payload
                const profileLink = profileOwnerUsername
                    ? `[${escapeMarkdownV2(profileOwnerUsername)}](${BASE}/u/${profileOwnerUid})`
                    : `\`${profileOwnerUid}\``;

                let message = `🚨 *НОВЫЙ РЕПОРТ* 🚨\n\n`;
                message += `*От кого:* ${reporterLink}\n`;
                message += `*Причина:* ${escapeMarkdownV2(reason)}\n\n`;

                if (type === 'profile') {
                    message += `👉 *Жалоба на профиль:* ${reportedUserLink}`;
                } else if (type === 'tree_ornament') {
                    message += `🎄 *Жалоба на игрушку на ёлке* от ${reportedUserLink}\n`;
                    message += `📍 *Страница:* [Новогодняя ёлка](${BASE}/newyear)\n`;

                    if (reportedContentText) {
                        message += `\n*Текст пожелания:*\n\`\`\`\n${escapeMarkdownV2(reportedContentText)}\n\`\`\``;
                    } else {
                        message += `\n_(Игрушка не найдена или уже снята)_`;
                    }
                } else {
                    message += `👉 *Жалоба на комментарий пользователя* ${reportedUserLink}\n`;
                    message += `📍 *В профиле:* ${profileLink}\n`;

                    if (reportedContentText) {
                        message += `\n*Текст комментария:*\n\`\`\`\n${escapeMarkdownV2(reportedContentText)}\n\`\`\``;
                    } else {
                        message += `\n_(Текст комментария не найден или удален)_`;
                    }
                }

                await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        chat_id: chatId,
                        text: message,
                        parse_mode: 'MarkdownV2',
                        disable_web_page_preview: true
                    })
                });
            }

            return { success: true, message: "Ваша жалоба отправлена." };

        } catch (error) {
            console.error("Report error:", error);
            throw new HttpsError("internal", "Ошибка сервера при отправке жалобы.");
        }
    }
);


export const changeUsername = onCall(async (request) => {
    if (request.app == undefined) {
        throw new HttpsError('failed-precondition', 'App Check required.');
    }
    if (!request.auth) throw new HttpsError('unauthenticated', 'Auth required.');

    const uid = request.auth.uid;
    await assertNotBanned(request);
    assertEmailVerified(request.auth);

    // [ЭТАП 5] Смена никнейма теперь обновляет ТОЛЬКО документ пользователя.
    // Комментарии и чат больше не нужно трогать — они хранят author_uid
    // и никнейм подтягивается динамически при загрузке.

    const { newUsername } = request.data;

    if (!newUsername || typeof newUsername !== 'string') {
        throw new HttpsError('invalid-argument', 'Никнейм не указан.');
    }

    const trimmed = newUsername.trim();

    if (trimmed.length < 4 || trimmed.length > 20) {
        throw new HttpsError('invalid-argument', 'Никнейм должен быть от 4 до 20 символов.');
    }

    if (!/^[a-zA-Z0-9_]+$/.test(trimmed)) {
        throw new HttpsError('invalid-argument', 'Никнейм может содержать только латинские буквы, цифры и _');
    }

    if (isReservedUsername(trimmed)) {
        throw new HttpsError('invalid-argument', 'Это имя зарезервировано системой.');
    }

    const userRef = db.collection('users').doc(uid);

    try {
        await db.runTransaction(async (t) => {
            const userDoc = await t.get(userRef);
            if (!userDoc.exists) throw new HttpsError('not-found', 'Пользователь не найден.');

            const userData = userDoc.data()!;

            // Rate limit: не чаще раза в 30 дней
            const lastChange = userData.last_username_change
                ? userData.last_username_change.toDate().getTime()
                : 0;
            const daysSinceLastChange = (Date.now() - lastChange) / (1000 * 60 * 60 * 24);

            if (lastChange > 0 && daysSinceLastChange < 30) {
                const daysLeft = Math.ceil(30 - daysSinceLastChange);
                throw new HttpsError(
                    'resource-exhausted',
                    `Никнейм можно менять раз в 30 дней. Осталось: ${daysLeft} дн.`
                );
            }

            // Проверяем уникальность
            const existing = await db.collection('users')
                .where('username', '==', trimmed)
                .limit(1)
                .get();

            if (!existing.empty && existing.docs[0].id !== uid) {
                throw new HttpsError('already-exists', 'Этот никнейм уже занят.');
            }

            // ✅ Обновляем ТОЛЬКО один документ
            t.update(userRef, {
                username: trimmed,
                last_username_change: FieldValue.serverTimestamp()
            });
        });

        // Инвалидируем кэш карты (никнейм отображается на маркерах)
        await clearMapCache();

        return { status: 'success', message: `Никнейм изменён на "${trimmed}"` };

    } catch (error: any) {
        if (error instanceof HttpsError) throw error;
        throw new HttpsError('internal', 'Ошибка смены никнейма.');
    }
});

// Первый ник — на сервере, с проверками changeUsername, но без паузы в 30 дней.
// Создаёт профиль, если его ещё нет, или один раз заменяет ник, который выдал
// страховочный триггер (user_… или имя Google), — так ник выбирает человек, а
// не гонка с триггером. Уникальность проверяется в той же транзакции, что и
// запись. Прямое создание профиля клиентом правила пока разрешают: им
// пользуются сайт и старое приложение.
export const setInitialUsername = onCall(async (request) => {
    if (request.app == undefined) throw new HttpsError('failed-precondition', 'App Check required.');
    if (!request.auth) throw new HttpsError('unauthenticated', 'Auth required.');

    const uid = request.auth.uid;
    await assertNotBanned(request);
    await checkGlobalRateLimit(uid, 'setInitialUsername', 10, 60 * 60 * 1000);

    const raw = request.data?.username;
    const username = typeof raw === 'string' ? raw.trim() : '';
    if (!USERNAME_PATTERN.test(username)) {
        throw new HttpsError('invalid-argument', 'Ник — латиница, цифры и _, от 4 до 20 символов.', { reason: 'invalid_format' });
    }
    if (isReservedUsername(username)) {
        throw new HttpsError('invalid-argument', 'Это имя зарезервировано системой.', { reason: 'reserved' });
    }

    const userRef = db.collection('users').doc(uid);
    const picture = request.auth.token.picture;
    let renamed = false;

    await db.runTransaction(async (t) => {
        const [snap, taken] = await Promise.all([
            t.get(userRef),
            t.get(db.collection('users').where('username', '==', username).limit(1)),
        ]);
        if (!taken.empty && taken.docs[0].id !== uid) {
            throw new HttpsError('already-exists', 'Этот никнейм уже занят.', { reason: 'taken' });
        }

        if (!hasUsername(snap)) {
            // Слиянием: в документе без ника уже могут быть отметки согласий
            t.set(userRef, {
                ...initialProfile(username, typeof picture === 'string' ? picture : undefined),
                _created_by: 'setInitialUsername',
                username_chosen_at: FieldValue.serverTimestamp(),
            }, { merge: true });
            return;
        }

        const d = snap.data()!;
        if (d._created_by !== 'safety_net_trigger' || d.username_chosen_at || d.last_username_change) {
            throw new HttpsError('failed-precondition', 'Ник уже выбран — сменить его можно в профиле.', { reason: 'already_set' });
        }
        t.update(userRef, { username, username_chosen_at: FieldValue.serverTimestamp() });
        renamed = true;
    });

    // Ник виден на метках карты — у нового профиля меток ещё нет
    if (renamed) await clearMapCache();
    return { status: 'ok', username };
});

// Ключи Cloudinary нужны очистке аккаунта, чтобы удалить аватар. Они лежат
// в Secret Manager и видны только функциям, которые объявили их явно.
export const deleteAccount = onCall({ secrets: ["CLOUDINARY_CLOUD_NAME", "CLOUDINARY_API_KEY", "CLOUDINARY_API_SECRET"] }, async (request) => {
    if (request.app == undefined) {
        throw new HttpsError('failed-precondition', 'The function must be called from an App Check verified app.');
    }
    if (!request.auth) throw new HttpsError('unauthenticated', 'Auth required.');
    const uid = request.auth.uid;

    // Вся очистка — в accountPurge.ts: тот же путь использует удаление по
    // сроку (три года без входа), и двух копий этой логики быть не должно.
    try {
        const report = await purgeAccount(uid, { dryRun: false });
        console.log(`[deleteAccount] ${uid}:`, JSON.stringify(report));
        return { status: 'success', message: 'Аккаунт удален.' };
    } catch (e) {
        console.error('[deleteAccount] ошибка очистки:', e);
        throw new HttpsError('internal', 'Delete error.');
    }
});

// ===================================================================
// 🎁 EVENT: Выдача приветственного бонуса (День Рождения)
// ===================================================================
export const claimBirthdayBonus = onCall(async (request) => {
    // 🔒 Базовые проверки безопасности
    if (request.app == undefined) throw new HttpsError('failed-precondition', 'App Check required.');
    if (!request.auth) throw new HttpsError('unauthenticated', 'Auth required.');

    const uid = request.auth.uid;
    await assertNotBanned(request);
    assertEmailVerified(request.auth);

    // Защита от спам-запросов (5 попыток в минуту)
    await checkGlobalRateLimit(uid, 'birthday_claim', 5, 60 * 1000);

    const { androidId } = request.data;
    if (!androidId || typeof androidId !== 'string' || androidId.length < 5) {
        throw new HttpsError('invalid-argument', 'Некорректный идентификатор устройства.');
    }

    // Хешируем Android ID для сохранения приватности устройства (не храним в открытом виде)
    const deviceHash = crypto.createHash('sha256').update(androidId).digest('hex');

    const userRef = db.collection('users').doc(uid);
    const deviceRef = db.collection('system').doc('birthday_bonus_claims').collection('devices').doc(deviceHash);

    try {
        const result = await db.runTransaction(async (t) => {
            const userDoc = await t.get(userRef);
            const deviceDoc = await t.get(deviceRef);

            if (!userDoc.exists) throw new HttpsError('not-found', 'Пользователь не найден.');

            const userData = userDoc.data()!;

            // 1. Проверка: забирал ли этот аккаунт бонус?
            if (userData.birthday_bonus_claimed) {
                throw new HttpsError('already-exists', 'Вы уже получили праздничный бонус на этот аккаунт.');
            }

            // 2. Проверка: забирали ли бонус с этого устройства?
            if (deviceDoc.exists) {
                throw new HttpsError('already-exists', 'Праздничный бонус уже был получен на этом устройстве.');
            }

            const newBalance = (userData.casino_credits || 0) + 1000;

            // Выдаем баланс и ставим флаг аккаунта
            t.update(userRef, {
                casino_credits: newBalance,
                birthday_bonus_claimed: true,
                econ_op: econOp('birthday')
            });

            // Запоминаем устройство
            t.set(deviceRef, {
                uid: uid,
                claimedAt: FieldValue.serverTimestamp()
            });

            return { newBalance };
        });

        return { data: { status: 'success', message: 'Бонус 1000 PC успешно зачислен!', newBalance: result.newBalance } };
    } catch (e: any) {
        if (e instanceof HttpsError) throw e;
        throw new HttpsError('internal', 'Ошибка сервера при выдаче бонуса.');
    }
});

// Страховка на случай, если клиент так и не создал профиль. Сайт и приложения
// создают его сами в первые секунды после регистрации, поэтому триггер сначала
// ждёт. Раньше он создавал профиль сразу и иногда успевал раньше сайта: запись
// сайта становилась правкой чужого ника, а с 20.10.2026 ник — серверное поле,
// и правила её отклоняли. Человек видел ошибку регистрации, выбранный ник
// терялся, а ником становилось начало его почты.
const SAFETY_NET_DELAY_MS = 90_000;

export const onUserCreated = runWith({ timeoutSeconds: 180 }).auth.user().onCreate(async (user) => {
    const uid = user.uid;

    // ── Шаг 1: Даём клиенту создать профиль самому ──────────────────
    await new Promise((resolve) => setTimeout(resolve, SAFETY_NET_DELAY_MS));
    const userRef = db.collection("users").doc(uid);
    if (hasUsername(await userRef.get())) {
        console.log(`[SafetyNet] Document already exists for uid=${uid}, skipping.`);
        return null;
    }

    // ── Шаг 2: Генерируем username ───────────────────────────────────
    // Имя берём из Auth заново: при регистрации по почте сайт кладёт туда
    // выбранный ник уже после создания аккаунта, у Google там имя аккаунта.
    // Начало адреса почты не берём никогда: ник публичный, и почта человека
    // оказалась бы на виду.
    // Учётной записи уже нет — значит, её удалили, пока триггер ждал. Профиль
    // ей не создаём: удалённый аккаунт вернулся бы на сайт со своим именем.
    let fresh: admin.auth.UserRecord | null = null;
    try {
        fresh = await admin.auth().getUser(uid);
    } catch (err) {
        if ((err as { code?: string }).code === "auth/user-not-found") {
            console.log(`[SafetyNet] Auth account is gone for uid=${uid}, skipping.`);
            return null;
        }
    }
    const rawName = fresh?.displayName ?? user.displayName ?? "";

    // Ник по правилам changeUsername: латиница, цифры и _, от 4 до 20 символов,
    // без запретных подстрок — иначе из имени Google «ProtoMap Admin» вышел бы
    // ник ProtoMapAdmin.
    let base = rawName
        .replace(/[^a-zA-Z0-9_]/g, "")
        .substring(0, 15);                  // место для суффикса _XXXX: 15 + 5 = 20

    if (base.length < 4 || isReservedUsername(base)) {
        base = `user_${uid.substring(0, 8)}`;
    }

    const username = await resolveUniqueUsername(base);

    const newDoc = {
        ...initialProfile(username, user.photoURL),
        // Мета: документ создан триггером, а не клиентом. По этой метке
        // setInitialUsername один раз даёт заменить выданный здесь ник.
        _created_by: "safety_net_trigger",
    };

    try {
        // В транзакции: если клиент всё-таки успел создать профиль, его не
        // трогаем. Документ без ника дополняем, не стирая того, что в нём есть.
        // admin SDK обходит Firestore Rules — нам не нужен auth-контекст клиента
        const created = await db.runTransaction(async (t) => {
            if (hasUsername(await t.get(userRef))) return false;
            t.set(userRef, newDoc, { merge: true });
            return true;
        });
        console.log(created
            ? `[SafetyNet] ✅ Profile created for uid=${uid}, username="${username}"`
            : `[SafetyNet] Client created the profile meanwhile for uid=${uid}, skipping.`);
    } catch (err) {
        // Логируем, но не бросаем — триггер не должен крашить Auth flow
        console.error(`[SafetyNet] ❌ Failed to create profile for uid=${uid}:`, err);
    }

    return null;
});

// Профиль считается созданным, когда в нём есть ник. Документ без ника бывает:
// recordConsents пишет отметки согласий слиянием и, если его позвали раньше
// создания профиля, создаёт документ из одних этих полей. Такой документ
// триггер и setInitialUsername дополняют, а не считают готовым профилем —
// иначе аккаунт навсегда остался бы без ника.
function hasUsername(snap: FirebaseFirestore.DocumentSnapshot): boolean {
    const username = snap.exists ? snap.get("username") : undefined;
    return typeof username === "string" && username.length > 0;
}

// Поля нового профиля — одни на страховочный триггер и setInitialUsername.
// Значения те же, что разрешает правило create в firestore.rules.
function initialProfile(username: string, photoURL: string | undefined) {
    return {
        username,
        avatar_url:       photoURL || "",
        about_me:         "",
        status:           "",
        social_link:      "",
        casino_credits:   100,
        glitch_shards:    0,
        daily_streak:     0,
        owned_items:      [] as string[],
        last_daily_bonus: null,
        isBanned:         false,
        createdAt:        FieldValue.serverTimestamp(),
    };
}

// ── Вспомогательная функция: уникальный username ─────────────────────
// Пробует base, затем base_XXXX (4 цифры) до 5 раз.
// Если все заняты — использует uid-prefix (всегда уникален).
async function resolveUniqueUsername(base: string): Promise<string> {
    const MAX_ATTEMPTS = 5;

    const candidates: string[] = [base];

    for (let i = 1; i < MAX_ATTEMPTS; i++) {
        const suffix = String(crypto.randomInt(1000, 10000));
        candidates.push(`${base}_${suffix}`.substring(0, 20));
    }

    for (const candidate of candidates) {
        const existing = await db
            .collection("users")
            .where("username", "==", candidate)
            .limit(1)
            .get();

        if (existing.empty) return candidate;
    }

    // Абсолютный fallback: uid-prefix — коллизия невозможна
    console.warn(`[SafetyNet] All username candidates taken for base="${base}", using uid fallback.`);
    return `u_${db.collection("users").doc().id.substring(0, 12)}`;
}
export { toggle2FA, send2FACode, verify2FACode } from './twoFactorAuth';

// ===================================================================
// Сводка дня от Gemini для главной админки (src/routes/admin/+page.svelte):
// по кнопке «Обновить» и сама, когда последней сводке больше часа. Что уходит
// в Gemini и как хранится — activity/brief.ts.
// ===================================================================
export const refreshAdminBrief = onCall({ timeoutSeconds: 120 }, async (request) => {
    if (request.app == undefined) throw new HttpsError('failed-precondition', 'App Check required.');
    if (!request.auth) throw new HttpsError('unauthenticated', 'Auth required.');
    await assertNotBanned(request);
    assertEmailVerified(request.auth);

    const uid = request.auth.uid;
    if (!(await db.collection('admins').doc(uid).get()).exists) {
        throw new HttpsError('permission-denied', 'Только для админов.');
    }

    const now = Date.now();
    // Сводку только что написали (вторая вкладка, двойной щелчок) — отдаём её, не тратя запрос к Gemini.
    const last = await latestBrief(minskDayKey(now));
    if (last && last.scope === 'today' && now - last.at < 2 * 60_000) return last;

    await checkGlobalRateLimit(uid, 'admin_brief', 10, 60 * 60 * 1000);
    const brief = await makeBrief(minskDayStart(now), now, 'today');
    if (!brief) throw new HttpsError('unavailable', 'Gemini не ответил — попробуйте позже.');
    return brief;
});

export { placeTreeOrnament, removeTreeOrnament } from './newyearTree';
export { openOrnamentCase, claimAdventDay } from './newyearAdvent';
