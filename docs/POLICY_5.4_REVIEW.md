# Финальный текст на вычитку — ПК 5.4 и ПДн 1.3 (12.11.2026)

Собрано из диффа XML: только изменённые и новые абзацы. «−» — было, «+» — стало. Порядок — как в документе. Английский — под русским. Тексты разобраны парсером сайта (`parseXmlDoc`) без ошибок.

---

## Политика конфиденциальности 5.3 → 5.4

− Атрибут версии документа: v5.2 | 18.09.2026

+ Атрибут версии документа: v5.4 | 12.11.2026


− **RU:** Версия 5.3 | Вступает в силу: 30.10.2026

− **EN:** Version 5.3 | Effective date: 30 October 2026

+ **RU:** Версия 5.4 | Вступает в силу: 12.11.2026

+ **EN:** Version 5.4 | Effective date: 12 November 2026


− **RU:** 3.2. Технические данные и телеметрия безопасности (Android)

− **EN:** 3.2. Technical Data and Security Telemetry (Android)

+ **RU:** 3.2. Технические данные (Android)

+ **EN:** 3.2. Technical Data (Android)


− **RU:** Для обеспечения стабильности работы приложения и защиты игровой экономики («The Glitch Pit») мы собираем ограниченный набор технических сведений об устройстве:

− **EN:** To ensure application stability and protect the game economy ("The Glitch Pit"), we collect a limited set of technical device information:

+ **RU:** Приложение ProtoMap (идентификатор com.z43studios.protomap) обрабатывает минимум технических сведений — только то, без чего не работают вход, уведомления и защита от поддельных запросов:

+ **EN:** The ProtoMap app (ID com.z43studios.protomap) processes a minimum of technical data — only what sign-in, notifications and protection against forged requests cannot work without:


− **RU:** Устройство: модель смартфона и версия операционной системы Android.

− **EN:** Device: smartphone model and Android OS version.

+ **RU:** Сеть: статус подключения к интернету (разрешения ACCESS_NETWORK_STATE, ACCESS_WIFI_STATE) — только чтобы показать, что связи нет. Ваш IP-адрес видят наши серверы и технические партнёры из раздела 7, когда приложение к ним обращается.

+ **EN:** Network: internet connection status (ACCESS_NETWORK_STATE, ACCESS_WIFI_STATE permissions) — only to show that there is no connection. Your IP address is seen by our servers and by the technical partners listed in Section 7 when the app contacts them.

+ **RU:** Push-уведомления: FCM Token (Firebase Cloud Messaging) — уникальный ключ устройства для доставки уведомлений о личных сообщениях, комментариях в вашем профиле, ответах на ваши комментарии и системных событиях. Токен хранится в закрытом разделе вашего профиля в Firestore (в прежней версии приложения — в документе профиля) и автоматически удаляется при выходе из аккаунта или отзыве разрешения.

+ **EN:** Push notifications: FCM Token (Firebase Cloud Messaging) — a unique device key for delivering notifications about private messages, comments on your profile, replies to your comments and system events. The token is stored in a private section of your Firestore profile (in the previous app version — in the profile document) and automatically deleted upon logout or permission revocation.

+ **RU:** Проверка подлинности приложения: Firebase App Check с Play Integrity API подтверждает, что обращение к серверу пришло из настоящего приложения, а не из поддельной программы. Сигналы о целостности устройства собирает и оценивает Google по своим правилам; нам приходит только результат проверки.

+ **EN:** App authenticity check: Firebase App Check with the Play Integrity API confirms that a request to the server comes from the genuine app rather than from a forged program. Device integrity signals are collected and assessed by Google under its own rules; we only receive the result of the check.


− **RU:** Сеть: IP-адрес для защиты от DDoS-атак и спама, статус подключения к интернету.

− **EN:** Network: IP address for DDoS and spam protection, internet connection status.

+ **RU:** Модель устройства и версию Android приложение не собирает и не хранит. Однако они передаются в стандартных служебных заголовках запросов техническим партнёрам из раздела 7: Google — при работе с Firebase, серверам карты, аватаров и файлового хранилища — в заголовке User-Agent.

+ **EN:** The app does not collect or store your device model or Android version. However, they are sent in standard technical request headers to the partners listed in Section 7: to Google when working with Firebase, and to the map, avatar and file storage servers in the User-Agent header.


− **RU:** Push-уведомления: FCM Token (Firebase Cloud Messaging) — уникальный ключ устройства для доставки уведомлений о личных сообщениях, комментариях в вашем профиле, ответах на ваши комментарии и системных событиях. Токен сохраняется в профиле Firestore и автоматически удаляется при выходе из аккаунта или отзыве разрешения.

− **EN:** Push notifications: FCM Token (Firebase Cloud Messaging) — a unique device key for delivering notifications about private messages, comments on your profile, replies to your comments and system events. The token is stored in the Firestore profile and automatically deleted upon logout or permission revocation.

+ **RU:** Собственной телеметрии, аналитики и сбора отчётов о сбоях в приложении нет; идентификатор устройства (Android ID) не считывается.

+ **EN:** The app has no telemetry of its own, no analytics and no crash reporting; the device identifier (Android ID) is not read.

+ **RU:** Прежняя версия приложения ProtoMap (идентификатор by.iposdev.protomap) до её отключения для обеспечения стабильности работы и защиты игровой экономики («The Glitch Pit») дополнительно собирает:

+ **EN:** The previous version of the ProtoMap app (ID by.iposdev.protomap), until it is shut down, additionally collects the following to ensure stability and protect the game economy ("The Glitch Pit"):

+ **RU:** Устройство: модель смартфона и версия операционной системы Android.

+ **EN:** Device: smartphone model and Android OS version.


− **RU:** Изображения и медиафайлы (Android, разрешения READ_MEDIA_IMAGES / READ_EXTERNAL_STORAGE): файлы, которые вы выбираете из галереи для отправки в чат или установки в качестве аватара. Приложение использует системный Photo Picker (PickVisualMedia) — это означает, что мы получаем доступ только к конкретному выбранному вами файлу, а не ко всей галерее.

− **EN:** Images and media files (Android, READ_MEDIA_IMAGES / READ_EXTERNAL_STORAGE permissions): files you select from the gallery to send in chat or set as an avatar. The app uses the system Photo Picker (PickVisualMedia), which means we only gain access to the specific file you selected, not your entire gallery.

+ **RU:** Изображения и медиафайлы: файлы, которые вы выбираете для отправки в чат или для аватара. Приложение использует системный выбор фото (Photo Picker) и получает доступ только к выбранному вами файлу; разрешение на чтение всей галереи не требуется (прежняя версия приложения запрашивает разрешения READ_MEDIA_IMAGES / READ_EXTERNAL_STORAGE). Чтобы сохранить изображение из чата на устройство, на Android 9 и ниже приложение запрашивает разрешение WRITE_EXTERNAL_STORAGE.

+ **EN:** Images and media files: files you select to send in a chat or to use as an avatar. The app uses the system photo picker (Photo Picker) and gets access only to the file you choose; no permission to read the whole gallery is required (the previous app version requests the READ_MEDIA_IMAGES / READ_EXTERNAL_STORAGE permissions). To save an image from a chat to the device on Android 9 and below, the app requests the WRITE_EXTERNAL_STORAGE permission.


+ **RU:** 3.4. Прочие разрешения приложения

+ **EN:** 3.4. Other App Permissions

+ **RU:** POST_NOTIFICATIONS — уведомления о личных сообщениях, ответах, упоминаниях, объявлениях и о выходе новой версии приложения. Их можно отключить в настройках системы.

+ **EN:** POST_NOTIFICATIONS — notifications about private messages, replies, mentions, announcements and new app versions. They can be turned off in the system settings.

+ **RU:** RECEIVE_BOOT_COMPLETED — после перезагрузки телефона приложение заново ставит напоминание о ежедневном бонусе. Данные при этом никуда не передаются.

+ **EN:** RECEIVE_BOOT_COMPLETED — after the phone restarts, the app reschedules the daily bonus reminder. No data is sent anywhere.

+ **RU:** VIBRATE и WAKE_LOCK — вибрация и доставка уведомлений.

+ **EN:** VIBRATE and WAKE_LOCK — vibration and notification delivery.

+ **RU:** USE_BIOMETRIC и USE_FINGERPRINT — их подключает библиотека входа Google (Credential Manager). Приложение биометрию не использует и биометрические данные не собирает.

+ **EN:** USE_BIOMETRIC and USE_FINGERPRINT — added by Google's sign-in library (Credential Manager). The app does not use biometrics and does not collect biometric data.


− **RU:** 4. ДАННЫЕ О ФИЗИЧЕСКОЙ АКТИВНОСТИ (ANDROID, ШАГОМЕР)

− **EN:** 4. PHYSICAL ACTIVITY DATA (ANDROID, STEP COUNTER)

+ **RU:** 4. ДАННЫЕ О ФИЗИЧЕСКОЙ АКТИВНОСТИ (ПРЕЖНЯЯ ВЕРСИЯ ПРИЛОЖЕНИЯ, ШАГОМЕР)

+ **EN:** 4. PHYSICAL ACTIVITY DATA (PREVIOUS APP VERSION, STEP COUNTER)


+ **RU:** Этот раздел относится только к прежней версии приложения ProtoMap (идентификатор by.iposdev.protomap) до её отключения. В приложении com.z43studios.protomap шагомера нет, данные о физической активности не собираются.

+ **EN:** This section applies only to the previous version of the ProtoMap app (ID by.iposdev.protomap) until it is shut down. The com.z43studios.protomap app has no step counter and does not collect physical activity data.


− **RU:** Это безопасный режим по умолчанию. Технически он работает следующим образом: приложение получает ваши точные GPS-координаты, затем сервер отправляет запрос к гео-провайдеру OpenStreetMap Nominatim для определения названия района или населённого пункта. В базу данных сохраняются координаты центра этого района — ваше реальное местоположение немедленно удаляется из оперативной памяти сервера и никогда не записывается на диск. Для стороннего наблюдателя вы находитесь «где-то в этом городе», но вычислить ваш адрес технически невозможно. Обратите внимание: для определения района точные координаты кратковременно передаются сервису Nominatim (см. раздел 7).

− **EN:** This is the safe default mode. Technically it works as follows: the app receives your exact GPS coordinates, then the server sends a request to the OpenStreetMap Nominatim geocoder to determine the name of the district or locality. The database stores only the coordinates of the district centre — your real location is immediately removed from server RAM and is never written to disk. To any outside observer, you are "somewhere in this city", but determining your address is technically impossible. Please note: to identify the district, your exact coordinates are briefly transmitted to the Nominatim service (see Section 7).

+ **RU:** Это безопасный режим по умолчанию. Технически он работает следующим образом: приложение получает ваше местоположение (приложение com.z43studios.protomap — только приблизительное, разрешение ACCESS_COARSE_LOCATION; прежняя версия приложения — точные GPS-координаты), затем сервер отправляет запрос к гео-провайдеру OpenStreetMap Nominatim для определения названия района или населённого пункта. В базу данных сохраняются координаты центра этого района — ваше реальное местоположение немедленно удаляется из оперативной памяти сервера и никогда не записывается на диск. Для стороннего наблюдателя вы находитесь «где-то в этом городе», но вычислить ваш адрес технически невозможно. Обратите внимание: для определения района полученные координаты кратковременно передаются сервису Nominatim (см. раздел 7).

+ **EN:** This is the safe default mode. Technically it works as follows: the app receives your location (the com.z43studios.protomap app — approximate only, ACCESS_COARSE_LOCATION permission; the previous app version — exact GPS coordinates), then the server sends a request to the OpenStreetMap Nominatim geocoder to determine the name of the district or locality. The database stores only the coordinates of the district centre — your real location is immediately removed from server RAM and is never written to disk. To any outside observer, you are "somewhere in this city", but determining your address is technically impossible. Please note: to identify the district, the received coordinates are briefly transmitted to the Nominatim service (see Section 7).


− **RU:** Картографическая подложка: изображение карты ваш браузер загружает напрямую с серверов OpenFreeMap (слой «Тёмная») и OpenStreetMap (слои «Стандартная», «Полночь», «Синий неон»). Эти серверы получают ваш IP-адрес и координаты показываемой области карты, как любой сайт, с которого загружаются изображения. Данные вашей учётной записи им не передаются (см. раздел 7).

− **EN:** Base map: your browser loads the map imagery directly from OpenFreeMap servers (the «Тёмная» / Dark layer) and OpenStreetMap servers (the «Стандартная», «Полночь» and «Синий неон» layers). These servers receive your IP address and the coordinates of the map area being shown, as any website you load images from does. Your account data is not passed to them (see section 7).

+ **RU:** Картографическая подложка: на сайте изображение карты браузер загружает напрямую с серверов OpenFreeMap (слой «Тёмная») и OpenStreetMap (слои «Стандартная», «Полночь», «Синий неон»); Android-приложение загружает карту напрямую с серверов OpenFreeMap. Эти серверы получают ваш IP-адрес и координаты показываемой области карты, как любой сайт, с которого загружаются изображения. Данные вашей учётной записи им не передаются (см. раздел 7).

+ **EN:** Base map: on the website your browser loads the map imagery directly from OpenFreeMap servers (the «Тёмная» / Dark layer) and OpenStreetMap servers (the «Стандартная», «Полночь» and «Синий неон» layers); the Android app loads the map directly from OpenFreeMap servers. These servers receive your IP address and the coordinates of the map area being shown, as any website you load images from does. Your account data is not passed to them (see section 7).


− **RU:** Приложение хранит на вашем устройстве зашифрованную локальную базу данных Room/SQLite. Резервное копирование через облако полностью отключено (android:allowBackup="false", правила dataExtractionRules и backupRules): ваши локальные данные не копируются в Google Drive или иные облачные хранилища Android.

− **EN:** The application stores an encrypted local Room/SQLite database on your device. Cloud backup is fully disabled (android:allowBackup="false", dataExtractionRules and backupRules): your local data is not backed up to Google Drive or any other Android cloud storage.

+ **RU:** Приложение ProtoMap (идентификатор com.z43studios.protomap) хранит данные в личной папке приложения, недоступной другим приложениям; их защищают изоляция приложений Android и шифрование самого устройства, собственного шифрования приложение не добавляет. Резервное копирование в облако и перенос на новое устройство отключены (android:allowBackup="false", правила dataExtractionRules): ваши локальные данные не копируются в Google Drive или иные облачные хранилища.

+ **EN:** The ProtoMap app (ID com.z43studios.protomap) keeps its data in the app's private folder, which other apps cannot access; the data is protected by Android app isolation and by the encryption of the device itself — the app adds no encryption of its own. Cloud backup and transfer to a new device are disabled (android:allowBackup="false", dataExtractionRules): your local data is not copied to Google Drive or any other cloud storage.


− **RU:** В локальной базе данных хранятся:

− **EN:** The local database stores:

+ **RU:** На устройстве хранятся:

+ **EN:** The device stores:


− **RU:** Кэш сообщений личных чатов, групп и каналов для работы при нестабильном соединении.

− **EN:** Cached messages from private chats, groups, and channels for use during unstable connections.

+ **RU:** офлайн-копия данных сервиса (до 100 МБ): сообщения открытых чатов и тем, профили, группы, каналы, каталог магазина — чтобы приложение работало при нестабильной связи;

+ **EN:** an offline copy of service data (up to 100 MB): messages of open chats and topics, profiles, groups, channels and the shop catalogue — so that the app works on an unstable connection;


− **RU:** Кэш медиафайлов (изображения, стикеры) для ускорения загрузки.

− **EN:** Media cache (images, stickers) to speed up loading.

+ **RU:** кэш изображений (аватары, фото из чатов, стикеры), фрагменты карты и фоновое видео экрана входа;

+ **EN:** an image cache (avatars, chat photos, stickers), map fragments and the sign-in screen background video;


− **RU:** Локальные настройки приложения и выбранный язык (AppLocalesMetadataHolderService).

− **EN:** Local application settings and selected language (AppLocalesMetadataHolderService).

+ **RU:** настройки оформления и уведомлений, язык приложения, черновики неотправленных сообщений, время напоминания о бонусе, баланс и время последнего бонуса для виджета;

+ **EN:** appearance and notification settings, the app language, drafts of unsent messages, the bonus reminder time, and the balance and last bonus time for the widget;


− **RU:** Зашифрованные технические журналы безопасности (LogCryptoManager). Журналы доступны только через инструменты администратора с использованием аппаратного ключа и не передаются на сервер автоматически.

− **EN:** Encrypted security technical logs (LogCryptoManager). Logs are accessible only via administrator tools using a hardware key and are not automatically transmitted to the server.

+ **RU:** служебные данные входа: сессия, ключи доставки уведомлений и проверки подлинности приложения.

+ **EN:** technical sign-in data: the session and the keys for notification delivery and app authenticity checks.


+ **RU:** При выходе из аккаунта и при его удалении приложение удаляет с устройства офлайн-копию данных сервиса, кэш изображений, временные файлы голосовых сообщений, черновики, данные виджета и сессию. Общие ресурсы оформления, не содержащие персональных данных (фрагменты карты, фоновое видео экрана входа), сохраняются.

+ **EN:** When you sign out or delete your account, the app removes from the device the offline copy of service data, the image cache, temporary voice message files, drafts, widget data and the session. Shared design resources containing no personal data (map fragments, the sign-in screen background video) are kept.

+ **RU:** Прежняя версия приложения (идентификатор by.iposdev.protomap) до её отключения хранит на устройстве зашифрованную локальную базу данных Room/SQLite с кэшем сообщений, медиафайлов и настроек, а также зашифрованные технические журналы безопасности (LogCryptoManager), которые доступны только через инструменты администратора с использованием аппаратного ключа и не передаются на сервер автоматически. Резервное копирование в облако в ней также отключено.

+ **EN:** The previous app version (ID by.iposdev.protomap), until it is shut down, keeps an encrypted local Room/SQLite database on the device with cached messages, media and settings, as well as encrypted technical security logs (LogCryptoManager), which are accessible only via administrator tools using a hardware key and are not sent to the server automatically. Cloud backup is disabled in it as well.


− **RU:** Часть технических партнёров находится в Соединённых Штатах Америки: Vercel Inc. (хостинг веб-версии), Cloudflare, Inc. (защита от автоматизированных запросов; через её сеть доставляется картографическая подложка OpenFreeMap), Fastly, Inc. (доставка картографических тайлов OpenStreetMap), Cloudinary (хранение и оптимизация аватаров), Google Cloud Vision (автоматическая проверка изображений). В США также размещено файловое хранилище Firebase Storage: в нём хранятся медиафайлы из личных чатов, групп и каналов (изображения, голосовые сообщения), аватары групп и каналов, изображения к новостям и наборы стикеров. Кроме того, доступ к инфраструктуре Firebase может осуществляться контролирующей компанией группы Google, зарегистрированной в США. Соединённые Штаты Америки не включены в перечень государств, на территории которых обеспечивается надлежащий уровень защиты прав субъектов персональных данных.

− **EN:** Some technical partners are located in the United States: Vercel Inc. (web hosting), Cloudflare, Inc. (bot protection; the OpenFreeMap base map is delivered through its network), Fastly, Inc. (delivery of OpenStreetMap map tiles), Cloudinary (avatar storage and optimisation), Google Cloud Vision (automated image screening). The Firebase Storage file storage is also located in the United States: it holds media files from private chats, groups and channels (images, voice messages), group and channel avatars, news images and sticker packs. In addition, Firebase infrastructure may be accessed by the controlling company of the Google group, registered in the United States. The United States is not included in the list of states providing an adequate level of protection of data subjects’ rights.

+ **RU:** Часть технических партнёров находится в Соединённых Штатах Америки: Vercel Inc. (хостинг веб-версии), Cloudflare, Inc. (защита от автоматизированных запросов; через её сеть доставляется картографическая подложка OpenFreeMap), Fastly, Inc. (доставка картографических тайлов OpenStreetMap), Cloudinary (хранение и оптимизация аватаров), Google Cloud Vision (автоматическая проверка изображений), Google Gemini API (краткая сводка активности для администратора, см. раздел 7.3). В США также размещено файловое хранилище Firebase Storage: в нём хранятся медиафайлы из личных чатов, групп и каналов (изображения, голосовые сообщения), аватары групп и каналов, изображения к новостям и наборы стикеров. Кроме того, доступ к инфраструктуре Firebase может осуществляться контролирующей компанией группы Google, зарегистрированной в США. Соединённые Штаты Америки не включены в перечень государств, на территории которых обеспечивается надлежащий уровень защиты прав субъектов персональных данных.

+ **EN:** Some technical partners are located in the United States: Vercel Inc. (web hosting), Cloudflare, Inc. (bot protection; the OpenFreeMap base map is delivered through its network), Fastly, Inc. (delivery of OpenStreetMap map tiles), Cloudinary (avatar storage and optimisation), Google Cloud Vision (automated image screening), Google Gemini API (a short activity summary for the administrator, see Section 7.3). The Firebase Storage file storage is also located in the United States: it holds media files from private chats, groups and channels (images, voice messages), group and channel avatars, news images and sticker packs. In addition, Firebase infrastructure may be accessed by the controlling company of the Google group, registered in the United States. The United States is not included in the list of states providing an adequate level of protection of data subjects’ rights.


− **RU:** Основной провайдер: база данных (Firestore), авторизация (Identity Platform), серверная логика (Cloud Functions), база данных реального времени (Realtime Database), хранение медиафайлов (Storage) и push-уведомления (FCM). Firestore — регион europe-central2 (Польша); Cloud Functions и Realtime Database — регион europe-west1 (Бельгия); Storage — регион us-central1 (США). Политика: policies.google.com/privacy

− **EN:** Primary provider: database (Firestore), authentication (Identity Platform), server logic (Cloud Functions), Realtime Database, media storage (Storage), and push notifications (FCM). Firestore — europe-central2 region (Poland); Cloud Functions and Realtime Database — europe-west1 region (Belgium); Storage — us-central1 region (United States). Policy: policies.google.com/privacy

+ **RU:** Основной провайдер: база данных (Firestore), авторизация (Identity Platform), серверная логика (Cloud Functions), база данных реального времени (Realtime Database), хранение медиафайлов (Storage), push-уведомления (FCM) и проверка подлинности обращений (App Check: reCAPTCHA Enterprise на сайте, Play Integrity API в приложении). Firestore — регион europe-central2 (Польша); Cloud Functions и Realtime Database — регион europe-west1 (Бельгия); Storage — регион us-central1 (США). Политика: policies.google.com/privacy

+ **EN:** Primary provider: database (Firestore), authentication (Identity Platform), server logic (Cloud Functions), Realtime Database, media storage (Storage), push notifications (FCM) and request authenticity checks (App Check: reCAPTCHA Enterprise on the website, Play Integrity API in the app). Firestore — europe-central2 region (Poland); Cloud Functions and Realtime Database — europe-west1 region (Belgium); Storage — us-central1 region (United States). Policy: policies.google.com/privacy


− **RU:** Хранение и оптимизация аватаров пользователей. Аватары, загружаемые через веб-версию, сохраняются здесь. Государство без надлежащего уровня защиты. Политика: cloudinary.com/privacy

− **EN:** Storage and optimisation of user avatars. Avatars uploaded via the web version are stored here. A state without an adequate level of protection. Policy: cloudinary.com/privacy

+ **RU:** Хранение и оптимизация аватаров пользователей. Здесь сохраняются аватары, загружаемые на сайте и в Android-приложении. Государство без надлежащего уровня защиты. Политика: cloudinary.com/privacy

+ **EN:** Storage and optimisation of user avatars. Avatars uploaded on the website and in the Android app are stored here. A state without an adequate level of protection. Policy: cloudinary.com/privacy


− **RU:** Автоматическая проверка загружаемых аватаров (только веб-версия) на наличие NSFW и CSAM-контента через SafeSearch API. Изображение передаётся на анализ и немедленно удаляется из памяти Google после получения результата. Постоянное хранение изображений на серверах Google Cloud Vision не производится. Государство без надлежащего уровня защиты.

− **EN:** Automatic screening of uploaded avatars (web version only) for NSFW and CSAM content via the SafeSearch API. The image is sent for analysis and immediately deleted from Google's memory once the result is returned. Images are not permanently stored on Google Cloud Vision servers. A state without an adequate level of protection.

+ **RU:** Автоматическая проверка загружаемых аватаров (на сайте и в Android-приложении) на наличие NSFW и CSAM-контента через SafeSearch API. Изображение передаётся на анализ и немедленно удаляется из памяти Google после получения результата. Постоянное хранение изображений на серверах Google Cloud Vision не производится. Государство без надлежащего уровня защиты.

+ **EN:** Automatic screening of uploaded avatars (on the website and in the Android app) for NSFW and CSAM content via the SafeSearch API. The image is sent for analysis and immediately deleted from Google's memory once the result is returned. Images are not permanently stored on Google Cloud Vision servers. A state without an adequate level of protection.


− **RU:** Векторная картографическая подложка и шрифты подписей для слоя карты «Тёмная». Браузер загружает их напрямую; сервер получает IP-адрес и координаты показываемой области карты, данные учётной записи не передаются. Государство без надлежащего уровня защиты. Политика: openfreemap.org/privacy

− **EN:** Vector base map and label fonts for the «Тёмная» (Dark) map layer. The browser loads them directly; the server receives the IP address and the coordinates of the map area being shown, no account data is passed. A state without an adequate level of protection. Policy: openfreemap.org/privacy

+ **RU:** Векторная картографическая подложка и шрифты подписей — для слоя карты «Тёмная» на сайте и для карты в Android-приложении. Браузер и приложение загружают их напрямую; сервер получает IP-адрес и координаты показываемой области карты, данные учётной записи не передаются. Государство без надлежащего уровня защиты. Политика: openfreemap.org/privacy

+ **EN:** Vector base map and label fonts — for the «Тёмная» (Dark) map layer on the website and for the map in the Android app. The browser and the app load them directly; the server receives the IP address and the coordinates of the map area being shown, no account data is passed. A state without an adequate level of protection. Policy: openfreemap.org/privacy


− **RU:** Картинки аватаров по умолчанию для пользователей без своего аватара. Браузер запрашивает картинку по имени пользователя; сервис получает имя пользователя и IP-адрес. Государство с надлежащим уровнем защиты. Политика: dicebear.com/legal/privacy-policy

− **EN:** Default avatar images for users without their own avatar. The browser requests the image by username; the service receives the username and the IP address. A state with an adequate level of protection. Policy: dicebear.com/legal/privacy-policy

+ **RU:** Картинки аватаров по умолчанию для пользователей без своего аватара. Браузер или приложение запрашивает картинку по имени пользователя; сервис получает имя пользователя и IP-адрес. Государство с надлежащим уровнем защиты. Политика: dicebear.com/legal/privacy-policy

+ **EN:** Default avatar images for users without their own avatar. The browser or the app requests the image by username; the service receives the username and the IP address. A state with an adequate level of protection. Policy: dicebear.com/legal/privacy-policy

+ **Заголовок:** Google (Gemini API) — США

+ **RU:** Составление краткой сводки активности для администратора. Передаются только сведения из журнала действий: количество действий, суммы ProtoCoins и названия товаров; пользователи обозначены условными кодами (U1, U2…), ники, идентификаторы и тексты сообщений не передаются. Государство без надлежащего уровня защиты. Политика: policies.google.com/privacy

+ **EN:** Preparing a short activity summary for the administrator. Only data from the action log is sent: action counts, ProtoCoins amounts and item names; users are denoted by placeholder codes (U1, U2…), and no usernames, identifiers or message texts are sent. A state without an adequate level of protection. Policy: policies.google.com/privacy


− **RU:** Упрощённый порядок: через раздел «Настройки — Безопасность» в Сервисе либо письмом на адрес электронной почты, указанный в разделе «Контакты». Формальный порядок, предусмотренный статьёй 14 Закона № 99-З: заявление в письменной форме на адрес Оператора либо в виде электронного документа, подписанного электронной цифровой подписью. Заявление должно содержать вашу фамилию, собственное имя, отчество, адрес места жительства, дату рождения, изложение сути требования и личную либо электронную цифровую подпись. Ответ направляется в форме, соответствующей форме подачи заявления.

− **EN:** Simplified route: via Settings — Security in the Service, or by e-mail to the address in the Contacts section. Formal route under Article 14 of Law No. 99-Z: a written application sent to the Operator's address, or an electronic document signed with a qualified electronic signature. The application must state your full name, place of residence, date of birth, the substance of your request, and your handwritten or electronic signature. The reply is sent in the form corresponding to the form of the application.

+ **RU:** Упрощённый порядок: через раздел «Настройки — Безопасность» в Сервисе, письмом на адрес электронной почты, указанный в разделе «Контакты», либо сообщением в Telegram @Orion_Z43. Формальный порядок, предусмотренный статьёй 14 Закона № 99-З: заявление в письменной форме на адрес Оператора либо в виде электронного документа, подписанного электронной цифровой подписью. Заявление должно содержать вашу фамилию, собственное имя, отчество, адрес места жительства, дату рождения, изложение сути требования и личную либо электронную цифровую подпись. Ответ направляется в форме, соответствующей форме подачи заявления.

+ **EN:** Simplified route: via Settings — Security in the Service, by e-mail to the address in the Contacts section, or by a Telegram message to @Orion_Z43. Formal route under Article 14 of Law No. 99-Z: a written application sent to the Operator's address, or an electronic document signed with a qualified electronic signature. The application must state your full name, place of residence, date of birth, the substance of your request, and your handwritten or electronic signature. The reply is sent in the form corresponding to the form of the application.


− **RU:** Вы можете запросить полное удаление учётной записи, нажав кнопку «Удалить аккаунт» в разделе «Настройки — Безопасность». Это действие необратимо. При удалении: email, токены авторизации, баланс ProtoCoins, инвентарь и игровые достижения удаляются безвозвратно; ваша метка на карте удаляется немедленно; файл аватара удаляется из облачного хранилища.

− **EN:** You can request complete deletion of your account by pressing "Delete Account" in Settings — Security. This action is irreversible. Upon deletion: your email, authorisation tokens, ProtoCoins balance, inventory and achievements are permanently erased; your map marker is removed immediately; and your avatar file is deleted from cloud storage.

+ **RU:** Вы можете запросить полное удаление учётной записи, нажав кнопку «Удалить аккаунт» в разделе «Настройки — Безопасность» на сайте или в настройках Android-приложения. Если доступа к аккаунту нет, напишите на почту или в Telegram из раздела «Контакты»; подробная инструкция — proto-map.vercel.app/account-deletion. Это действие необратимо. При удалении: email, токены авторизации, баланс ProtoCoins, инвентарь и игровые достижения удаляются безвозвратно; ваша метка на карте удаляется немедленно; файл аватара удаляется из облачного хранилища.

+ **EN:** You can request complete deletion of your account by pressing "Delete Account" in Settings — Security on the website or in the Android app settings. If you cannot access your account, write to the e-mail address or Telegram listed in the Contacts section; detailed instructions are at proto-map.vercel.app/account-deletion. This action is irreversible. Upon deletion: your email, authorisation tokens, ProtoCoins balance, inventory and achievements are permanently erased; your map marker is removed immediately; and your avatar file is deleted from cloud storage.


+ **RU:** Telegram: @Orion_Z43 (t.me/Orion_Z43).

+ **EN:** Telegram: @Orion_Z43 (t.me/Orion_Z43).


---

## Политика обработки ПДн 1.2 → 1.3

− Атрибут версии документа: v1.1 | 18.09.2026

+ Атрибут версии документа: v1.3 | 12.11.2026


− **RU:** Редакция 1.2 | Вступает в силу: 30.10.2026

− **EN:** Revision 1.2 | Effective date: 30 October 2026

+ **RU:** Редакция 1.3 | Вступает в силу: 12.11.2026

+ **EN:** Revision 1.3 | Effective date: 12 November 2026


− **RU:** Оператор передаёт персональные данные на территорию Соединённых Штатов Америки, которые не обеспечивают надлежащий уровень защиты прав субъектов персональных данных: Vercel Inc. — IP-адрес и технические параметры запросов для хостинга веб-версии и обезличенной аналитики производительности; Cloudflare, Inc. — IP-адрес и параметры запроса для защиты форм регистрации и входа; Cloudinary — аватары пользователей для их хранения и оптимизации; OpenFreeMap (через сеть Cloudflare, Inc.) — IP-адрес и координаты показываемой области карты при загрузке картографической подложки; OpenStreetMap Foundation (через сеть Fastly, Inc.) — IP-адрес и координаты показываемой области карты при загрузке картографических тайлов остальных слоёв; Google — медиафайлы из чатов, групп и каналов, аватары групп и каналов, изображения новостей и стикеры (хранилище Firebase Storage), аватары для автоматической проверки (Google Cloud Vision), а также данные учётных записей в объёме доступа группы компаний Google к инфраструктуре Firebase. Правовое основание — согласие субъекта персональных данных, данное после информирования о рисках (абзац второй пункта 1 статьи 9 Закона).

− **EN:** The Operator transfers personal data to the territory of the United States of America, which does not provide an adequate level of protection of data subjects’ rights: Vercel Inc. — IP address and technical request parameters, for web hosting and depersonalised performance analytics; Cloudflare, Inc. — IP address and request parameters, to protect the registration and sign-in forms; Cloudinary — user avatars, for storage and optimisation; OpenFreeMap (through the Cloudflare, Inc. network) — IP address and the coordinates of the map area being shown, when loading the base map; OpenStreetMap Foundation (through the Fastly, Inc. network) — IP address and the coordinates of the map area being shown, when loading the map tiles of the other layers; Google — media files from chats, groups and channels, group and channel avatars, news images and stickers (Firebase Storage), avatars for automated screening (Google Cloud Vision), and account data to the extent the Google group has access to Firebase infrastructure. The legal basis is the data subject’s consent given after being informed of the risks (Article 9(1), second paragraph, of the Law).

+ **RU:** Оператор передаёт персональные данные на территорию Соединённых Штатов Америки, которые не обеспечивают надлежащий уровень защиты прав субъектов персональных данных: Vercel Inc. — IP-адрес и технические параметры запросов для хостинга веб-версии и обезличенной аналитики производительности; Cloudflare, Inc. — IP-адрес и параметры запроса для защиты форм регистрации и входа; Cloudinary — аватары пользователей для их хранения и оптимизации; OpenFreeMap (через сеть Cloudflare, Inc.) — IP-адрес и координаты показываемой области карты при загрузке картографической подложки; OpenStreetMap Foundation (через сеть Fastly, Inc.) — IP-адрес и координаты показываемой области карты при загрузке картографических тайлов остальных слоёв; Google — медиафайлы из чатов, групп и каналов, аватары групп и каналов, изображения новостей и стикеры (хранилище Firebase Storage), аватары для автоматической проверки (Google Cloud Vision), а также данные учётных записей в объёме доступа группы компаний Google к инфраструктуре Firebase; Google (Gemini API) — сведения из журнала действий (количество действий, суммы ProtoCoins, названия товаров) с условными кодами вместо пользователей — для краткой сводки активности для администратора. Правовое основание — согласие субъекта персональных данных, данное после информирования о рисках (абзац второй пункта 1 статьи 9 Закона).

+ **EN:** The Operator transfers personal data to the territory of the United States of America, which does not provide an adequate level of protection of data subjects’ rights: Vercel Inc. — IP address and technical request parameters, for web hosting and depersonalised performance analytics; Cloudflare, Inc. — IP address and request parameters, to protect the registration and sign-in forms; Cloudinary — user avatars, for storage and optimisation; OpenFreeMap (through the Cloudflare, Inc. network) — IP address and the coordinates of the map area being shown, when loading the base map; OpenStreetMap Foundation (through the Fastly, Inc. network) — IP address and the coordinates of the map area being shown, when loading the map tiles of the other layers; Google — media files from chats, groups and channels, group and channel avatars, news images and stickers (Firebase Storage), avatars for automated screening (Google Cloud Vision), and account data to the extent the Google group has access to Firebase infrastructure; Google (Gemini API) — action-log data (action counts, ProtoCoins amounts, item names) with placeholder codes instead of users, for a short activity summary for the administrator. The legal basis is the data subject’s consent given after being informed of the risks (Article 9(1), second paragraph, of the Law).


− **RU:** Упрощённый порядок: раздел «Настройки — Безопасность» в Сервисе или письмо на адрес электронной почты Оператора. Формальный порядок (статья 14 Закона): заявление в письменной форме либо в виде электронного документа, подписанного электронной цифровой подписью. Заявление должно содержать фамилию, собственное имя, отчество, адрес места жительства, дату рождения, изложение сути требования и личную либо электронную цифровую подпись. Ответ направляется в форме, соответствующей форме подачи заявления.

− **EN:** Simplified procedure: the “Settings — Security” section of the Service or an e-mail to the Operator’s address. Formal procedure (Article 14 of the Law): a written application or an electronic document signed with a digital signature. The application must contain the surname, first name, patronymic, address of residence, date of birth, the substance of the request and a handwritten or digital signature. The reply is sent in the same form as the application.

+ **RU:** Упрощённый порядок: раздел «Настройки — Безопасность» в Сервисе, письмо на адрес электронной почты Оператора или сообщение в Telegram @Orion_Z43. Формальный порядок (статья 14 Закона): заявление в письменной форме либо в виде электронного документа, подписанного электронной цифровой подписью. Заявление должно содержать фамилию, собственное имя, отчество, адрес места жительства, дату рождения, изложение сути требования и личную либо электронную цифровую подпись. Ответ направляется в форме, соответствующей форме подачи заявления.

+ **EN:** Simplified procedure: the “Settings — Security” section of the Service, an e-mail to the Operator’s address, or a Telegram message to @Orion_Z43. Formal procedure (Article 14 of the Law): a written application or an electronic document signed with a digital signature. The application must contain the surname, first name, patronymic, address of residence, date of birth, the substance of the request and a handwritten or digital signature. The reply is sent in the same form as the application.


− **RU:** IP-адрес, технические журналы безопасности; сведения об устройстве Android (модель, версия ОС, уровень аппаратной защиты, признаки манипуляций); сведения о жалобах и блокировках

− **EN:** IP address, technical security logs; Android device information (model, OS version, hardware security level, signs of tampering); report and ban records

+ **RU:** IP-адрес, технические журналы безопасности; сведения об устройстве Android в прежней версии приложения (модель, версия ОС, уровень аппаратной защиты, признаки манипуляций); сведения о жалобах и блокировках

+ **EN:** IP address, technical security logs; Android device information in the previous app version (model, OS version, hardware security level, signs of tampering); report and ban records


− **RU:** Начисление ProtoCoins за физическую активность (шагомер, Android)

− **EN:** Awarding ProtoCoins for physical activity (step counter, Android)

+ **RU:** Начисление ProtoCoins за физическую активность (шагомер, прежняя версия Android-приложения)

+ **EN:** Awarding ProtoCoins for physical activity (step counter, previous Android app version)


− **RU:** Показ в рейтинге шагомера (Android)

− **EN:** Showing the user in the Step Counter leaderboard (Android)

+ **RU:** Показ в рейтинге шагомера (прежняя версия Android-приложения)

+ **EN:** Showing the user in the Step Counter leaderboard (previous Android app version)


− **RU:** Картографическая подложка и шрифты подписей для слоя карты «Тёмная»

− **EN:** Base map and label fonts for the «Тёмная» (Dark) map layer

+ **RU:** Картографическая подложка и шрифты подписей для слоя карты «Тёмная» на сайте и для карты в Android-приложении

+ **EN:** Base map and label fonts for the «Тёмная» (Dark) map layer on the website and for the map in the Android app


+ **RU:** 10

+ **EN:** 10

+ **RU:** Google (Gemini API)

+ **EN:** Google (Gemini API)

+ **RU:** США

+ **EN:** United States

+ **RU:** Краткая сводка активности для администратора: сведения из журнала действий без ников, идентификаторов и текстов сообщений, пользователи — под условными кодами

+ **EN:** Short activity summary for the administrator: action-log data without usernames, identifiers or message texts, users under placeholder codes

