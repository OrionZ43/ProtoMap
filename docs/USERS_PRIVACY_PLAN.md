# План: закрыть служебные поля `users/{uid}` (легал, п.3)

Черновик для ревью. **Это план, не реализация.** Правку `firestore.rules`, перенос данных и
выкат делаю только после прямого OK Ориона и после того, как приложение подстроит чтение.
Бэкфилл-миграция — опасное действие с БД (бэкап + отдельное подтверждение).

Учтён разбор Android-сессии (01.11.2026): он нашёл дыру в первой версии плана (см. §2) и дал
карту читателей приложения (§4). Решения Ориона: баланс/инвентарь остаются публичными.

## 1. Проблема

`match /users/{userId}` → `allow get: if true`: любой читает весь документ. Firestore читает
документ **целиком — полями фильтровать нельзя.** Значит каждое служебное/ПДн-поле на нём
публично: push-токен, Telegram-идентичность, причины бана, согласия, античит, поведенческие
метки. Это п.3 разбора (99-З, ст. 4). Профиль (ник, аватар, описание) публичен намеренно.

## 2. Решение — НЕ в нынешний `/private` (там дыра)

`firestore.rules:160` сейчас: `match /private/{docId} { allow read, write: if isOwner(userId) }`
— владелец пишет туда ЧТО УГОДНО. Если просто перенести `is2FAEnabled`, `banReason`,
`last_daily_bonus`, `birthday_bonus_claimed` и т.п. в `/private`, вернётся ровно то, что закрыли
20.10: снять себе 2FA, стереть запись о бане, снова взять бонус, обойти антиспам-паузы. Перенос
ещё и выводит поля из-под `serverOwnedUserFields()`.

**Правильно (предложение Android, принято):**
- **`private/server`** — только сервер пишет: `allow read: if isOwner(userId); allow write: if false;`
  Admin SDK пишет в обход правил. Сюда — все СЕРВЕРНЫЕ чувствительные поля.
- **`private/data`** — остаётся записываемым владельцем: туда клиент пишет `fcmToken`
  (он уже там, `data/push/PushTokens.kt`; у сервера есть запасное чтение
  `functions/src/notifications.ts:79`). По Android-сессии на 12.11.2026 новое приложение
  пишет сюда **ровно три поля**, все через `set` с `merge`: `fcmToken`, `mutedChats`,
  `pinnedChats` (массивы ключей: chatId лички, `group:{id}`, `channel:{id}`); `private/server`
  только читает. Значит, запись можно сузить:
  `allow write: if isOwner(userId) && request.resource.data.keys().hasOnly(['fcmToken', 'mutedChats', 'pinnedChats'])`
  — тогда сюда нельзя положить ничего, во что сервер мог бы поверить.
- **Убрать подстановочный `match /private/{docId}`** — правила складываются через ИЛИ, и пока
  wildcard есть, `write: if false` на `private/server` не работает (wildcard-allow перекрывает).
  Вместо него — явные `match /private/data` и `match /private/server`.
- **Правила-тесты:** владелец не может create/update/delete `private/server`; владелец не может
  писать документы с другими id под `/private`; чужой не читает `/private`; сервер не берёт
  служебные значения из `private/data`.

## 3. Переход — через маркер `migrated`, не пофайловый фолбэк

Пофайловый фолбэк опасен: снятый бан/выключенная 2FA «воскреснут» из устаревшей копии, если
удалить поле только в одном месте. Доверять документу целиком тоже нельзя: `private/server`
может появиться раньше бэкфилла (первая же серверная запись `last_daily_bonus` создаст его), и
тогда пропадёт `telegram_id`.

**Маркер (предложение Android, принято):** бэкфилл и создание аккаунта ставят в `private/server`
поле `migrated: true`. Читатель верит `private/server` ТОЛЬКО при `migrated === true` (строго
логическое значение), иначе читает всё с основного документа. **Двойная запись** (сервер пишет и в
`private/server`, и на основной документ) работает, пока жив старый клиент.

**⚠️ Окно подделки (нашла Android-сессия).** Пока жив нынешний wildcard `match /private/{docId}`
(owner-writable), клиент может ЗАРАНЕЕ создать `private/server` с `migrated: true` и фальшивыми
значениями (своё `is2FAEnabled:false`, без бана, своя отметка бонуса). После смены правил этот
документ останется, и читатель с маркером ему поверит. Поэтому:
- правила (закрывают запись в `private/server`) применяются ДО бэкфилла и ДО того, как читатели
  начинают верить маркеру;
- перед бэкфиллом посчитать уже существующие `private/server` на проде — их быть не должно (кроме
  кратких следов тестов Android на `TestTest`); любой найденный разобрать;
- бэкфилл пишет `private/server` ЦЕЛИКОМ (`set` без `merge`) значениями с основного документа и
  НЕ пропускает документы, где маркер уже стоит (перезатирает подделку);
- тест: заранее созданный клиентом `private/server` с фальшивым `migrated:true` после бэкфилла
  содержит только серверные значения.

## 4. Кто читает (карта)

**Веб-сервер (Admin SDK — путь просто меняем на `private/server`):** `hooks.server.ts:57`
(`consents_privacy_version`), `api/auth/+server.ts:17` (`is2FAEnabled`),
`banned/+page.server.ts:18-19` (`banReason`, `bannedUntil`),
`settings/security/+page.server.ts:20-22` (`telegram_id`, `is2FAEnabled`).

**⚠️ Особый случай — `api/verify-chat/+server.ts:142`:** делает `where('telegram_id','==',tgId)`
— ЗАПРОС по коллекции `users`. По полю в подколлекции `private/server` так не запросишь. Перенос
`telegram_id` это сломает. Нужен отдельный индекс `telegram_index/{tgId} → uid` (пишет сервер)
или держать `telegram_id` на основном документе дублем. Решить до переноса `telegram_id`.

**Веб-клиент (читает СВОЙ документ вживую):** `src/lib/stores.ts` userStore — `is2FAEnabled`
(:104), **`last_daily_bonus` (:133)**; `casino/+page.svelte:46` — `last_daily_bonus`;
`settings/security` — `telegram_id`, `is2FAEnabled`. После переноса userStore должен ещё
подписаться на свой `private/server` и склеивать. **Поправка к первой версии плана:**
`last_daily_bonus` клиентам НУЖЕН (отсчёт бонуса) — он не «только серверный».

**Новое приложение (всё со СВОЕГО документа; Android добавит чтение с откатом, как подтвержу
имя `private/server` + маркер):** `telegram_id/telegram_username/is2FAEnabled`
(`SecurityRepository.kt:27-33`); `banReason/banCategory/bannedUntil/is2FAEnabled/consents_*`
(`UserProfileRepository.kt:63-70`, баны — `SessionState.kt:84-89`); `last_daily_bonus`
(`CasinoRepository.kt:171`); токен — `private/data` (`PushTokens.kt`). Чужие документы — только
`isBanned` (остаётся публичным).

**Старое приложение (`by.iposdev.protomap`) — чистая комната, списка нет и не будет.** Вывод без
кода: ЗАПИСЬ — `serverOwnedUserFields()` уже запрещает клиенту писать почти весь список, значит
старое приложение этого и не пишет; вне запрета только `fcmToken` (есть фолбэк) и
`lastBackupSignature`; остальное покажет журнал записей Firestore (`docs/CHANGELOG_CLAUDE.md`,
20.10). ЧТЕНИЕ — считаем, что читает любое СВОЁ поле; по экранам (2FA, привязка Telegram, причина
бана) эти поля должны ОСТАВАТЬСЯ на основном документе с двойной записью, пока старое приложение
живо.

## 5. Классификация полей

**Остаются публичными (основной документ):** `username`, `avatar_url`, `about_me`, `status`,
`socials`, `social_link`, `equipped_frame/bg/badge`, `role`, `createdAt`, `isBanned`, и по решению
Ориона — `casino_credits`, `glitch_shards`, `daily_streak`, `owned_items`.

**В `private/server` (сервер пишет, владелец читает):** `fcmToken` остаётся в `private/data`;
`telegram_id`, `telegram_username`, `telegram_chat_verified`, `telegram_chat_verified_at`,
`is2FAEnabled`, `banReason`, `banCategory`, `bannedAt`, `bannedUntil`, `consents_privacy_version`,
`consents_tos_version`, `consents_updated_at`, `activity_data_consent`,
`activity_leaderboard_consent`, `econ_op`, `stepperAnomalyFlag`, `_created_by`, `migratedAt`,
`migratedFrom`, `last_username_change`, `username_chosen_at`, `birthday_bonus_claimed`,
`referralBonusClaimed`, `last_daily_bonus` (клиент читает → двойная запись), `last_game_played`,
`last_crash_game`, `last_bonus_game`, `last_chat_message`, `last_avatar_upload`,
`last_location_update`, `lastBackupSignature`.

`email` на документе не хранится — N/A.

## 6. Что когда закроется (сказать Ориону прямо)

- **Чисто серверные, не нужные экранам старого приложения** (`econ_op`, `_created_by`,
  `migrated*`, метки пауз антиспама): можно перенести раньше — но сверить чёрным ящиком (старое
  приложение на телефоне Ориона, тестовый аккаунт, смотрим поведение), т.к. правит прод.
- **`telegram_id`, причины бана, `is2FAEnabled`, `last_daily_bonus`**: нужны экранам клиентов —
  **полностью уйдут с публичного документа только ПОСЛЕ вывода старого приложения.** До тех пор
  двойная запись оставляет их читаемыми. Это ограничение, Орион должен его знать.
- **`telegram_id` отдельно:** до переноса сделать индекс `telegram_index/{tgId}→uid` для
  `verify-chat` (иначе запрос сломается).

## 7. Порядок выката (важен — обратный оставляет окно подделки)

1. **Правила:** `private/server` (`write:false`) + `private/data` (owner-write) + убрать wildcard
   + правила-тесты. С этого момента клиент НЕ может писать `private/server`.
2. **Подсчёт:** существующих `private/server` на проде быть не должно — посчитать, разобрать любой
   найденный (кроме кратких следов тестов Android на `TestTest`).
3. **Индекс** `telegram_index/{tgId}→uid` для `verify-chat`.
4. **Бэкфилл** (опасное действие с БД — бэкап + прямое подтверждение Ориона): `set` без `merge`
   из значений основного документа, НЕ пропуская документы с маркером; ставит `migrated:true`.
   Здесь же включается двойная запись в коде сервера.
5. **Только ПОСЛЕ бэкфилла** читатели (сервер и клиенты) начинают верить `migrated===true`. Чтение
   приложения с откатом Android уже делает — оно безопасно и раньше: до бэкфилла легитимного
   маркера нет.
6. **После вывода старого приложения** — убрать двойную запись/фолбэк, вычистить публичные копии,
   финальный запрет на эти поля в основном документе.

Выкат — в общей большой обнове. См. `.claude/rules/economy.md`, `known-issues.md` п.3, память
`deploy-held-big-update`.
