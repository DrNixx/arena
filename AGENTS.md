# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Что это за проект

Форк [lichobile](https://github.com/lichess-org/lichobile) 8.x (мобильное приложение lichess на Capacitor),
переделанный в **браузерное приложение для Yandex.Games**. Ветка разработки — `yandex`, базовая ветка форка —
`chess-online` (не `master`).

Бэкенд — собственный форк lila на `https://live.chess-online.com` с OIDC-авторизацией на стороннем сервере.
Клиент **не имеет** формы логина/пароля (`src/ui/signupModal.ts` удалён на ветке `yandex`): единственный источник
идентичности — Yandex Games SDK, подпись игрока прокидывается на бэк.

Capacitor остаётся как API-слой (`@capacitor/app`, `toast`, `dialog`, `clipboard`, ...) и работает через
web-фоллбеки в браузере; нативных сборок в этом воркфлоу нет. `src/network/` — собственная web-реализация
`@capacitor/network`, `src/push.stub.ts` — заглушка вместо push.

## Команды

```bash
npm install
npm run build                 # inject-conf -> tsc -> stylus -> rollup -> www/
npm run watch                 # инкрементальная пересборка
npm run serve                 # http-server на :8080, открывать http://localhost:8080/www
npm start                     # watch + serve одновременно
npm run clean                 # чистит build/ и артефакты в www/
npm test                      # jest, 7 сьютов / 56 тестов, проходят
npm run lint                  # eslint, проходит чисто
npx tsc --noEmit              # быстрая проверка типов (проходит чисто)
```

Один сьют: `npx jest src/__tests__/http.ts`, один тест: `npx jest -t 'GET query params are url encoded'`.

Сборка параметризуется переменными окружения (см. `scripts/inject-conf.js`):

```bash
APP_CONFIG=yandex APP_MODE=release npm run build
```

* `APP_CONFIG` (по умолчанию `dev`) выбирает `appconfig.<key>.json` → подставляется в `src/index.mustache`
  → генерирует `www/index.html`. В git лежат `appconfig.dev.json`, `appconfig.local.json` (локальная lila)
  и `appconfig.yandex.json`, остальные (`prod`, `draft`) в `.gitignore` — локальные.
  `yandex` отслеживается, потому что содержит обязательный для архива Яндекс Игр относительный путь SDK
  `/sdk.js`. Сборка для Яндекс Игр: `APP_CONFIG=yandex APP_MODE=release npm run build`; на выходе `www/`.
* `APP_MODE` = `dev` | `release`; `release` включает strip + terser в `rollup.config.js`.

### Локальный запуск в среде Яндекс Игр

Для отладки с локальной lila (без live-бэкенда) используется отдельный
`appconfig.local.json`: он смотрит на `http://localhost:8080` / `ws://localhost:8080`
и использует относительный `/sdk.js`. Сборка запускается через официальный
Yandex dev-прокси на `8443` (порт `8080` занят локальной lila):

```bash
APP_CONFIG=local npm run build
npx @yandex-games/sdk-dev-proxy --dev-mode -p www --port 8443
# открыть https://localhost:8443/
```

Локальные `lila` и `lila-ws` разрешают любой порт localhost, поэтому HTTPS-страница
на `8443` может обращаться к HTTP API на `8080` (localhost считается доверенной зоной).
`--dev-mode` подключает Yandex SDK dev adapter и не выдаёт подписанного игрока; тот же
`local`-билд можно открыть в настоящем черновике `218606` с
`game_url=https://localhost:8443` — тогда загрузится реальный Yandex SDK.
Локальная lila уже смотрит в локальный passport (`login.chess-online.com`):
`oidc.signature.enabled=true`, issuer `http://host.docker.internal:8081`.
Для реального Yandex-входа passport должен быть запущен, а
`YANDEX_GAME_SECRET` — совпадать с секретом приложения из Консоли; dev adapter
подписанного игрока не выдаёт.

В локальном passport включён `autoProvisionProviders = ['yandexGame']`: при
первом валидном Yandex-входе passport создаёт пользователя и `user_login`, после
чего lila создаёт пользователя в `user4`.

```bash
cd ../login.chess-online.com
YANDEX_GAME_SECRET=<app-secret> php -S 0.0.0.0:8081 -t frontend/web tools/local-router.php
```

Обычный `npm run serve` не запускает приложение: официальный загрузчик SDK с `sdk.games.s3.yandex.net`
работает только внутри iframe Яндекса и вне его не создаёт `YaGames`. Для локальной проверки используйте
официальный dev-прокси, который отдаёт `www/` и локальный `/sdk.js`:

```bash
APP_CONFIG=yandex npm run build
npx @yandex-games/sdk-dev-proxy --dev-mode -p www --port 8080
# открыть https://localhost:8080/
```

`--dev-mode` подключает Yandex SDK dev adapter: он реализует контракт SDK, но не выдаёт подписанного игрока
(`getPlayer({ signed: true })` вернёт пустую подпись). Вход через Яндекс можно проверить только в настоящем
черновике: тот же прокси без `--dev-mode` и с `--app-id=218606` (ID черновика Arena). Подробнее — в
`README.md`.

Порт `8080` важен при проверке против live-бэкенда: его allowlist знает
`https://localhost:8080`, но не произвольный порт. Локальные `lila`/`lila-ws` после
правок принимают любой порт localhost. Для запуска Yandex-прокси на `8080` при
поднятом `lila-docker` его nginx нужно остановить (`docker compose stop nginx`).

### Линтер

Конфиг — flat (`eslint.config.js`, CommonJS); `.eslintrc.json` и `.eslintignore` удалены, ESLint 9 их не читает.

Набор правил намеренно минимальный и ровно тот же, что был до миграции: `quotes` (одинарные, `avoidEscape`),
`eqeqeq: smart`, `semi` off. Пресеты (`eslint:recommended`, `@typescript-eslint/recommended`) **не подключены** —
это следующий осознанный шаг, он даст заметный поток замечаний.

Два следствия, о которых стоит знать:

* Скрипт `eslint src/` без `--ext` под старым конфигом проверял **только `.js`** — три вендорных файла
  из 357. Во flat config расширения перечислены явно (`files: src/**/*.{js,ts,tsx}`), так что охват вырос
  с трёх файлов до всего `src/`.
* `reportUnusedDisableDirectives` выключен. Существующие `eslint-disable` гасят правила из неподключённых
  пресетов (сплошной disable на вендорных `src/dts/*.d.ts`, `prefer-const` в `socket/index.ts`), поэтому
  числятся неиспользованными, а `--fix` их удаляет. Когда пресеты появятся, директивы понадобятся обратно.

### Настройка тестов (о чём легко споткнуться)

* `tsconfig.test.json` переопределяет `module` на `commonjs`. С унаследованным из `tsconfig.json`
  `esnext` ts-jest оставляет динамические `import()` нативными, они проходят мимо трансформа jest
  и падают на первом же ESM-пакете (цепочка `network/index.ts` → `NetworkWeb` → `xhr` → `session`).
* `lodash-es` — ESM-only, а node_modules jest не трансформирует. В `moduleNameMapper` он подменён
  на CJS-сборку `lodash`, которая держится в той же версии (`4.17.21`) и стоит только в devDependencies.
  `date-fns` подмены не требует: у неё есть `require`-экспорт.
* Тесты `src/__tests__/http.ts` обязаны быть асинхронными: `http.request` читает `sessionId` через
  `await storage.get()`, поэтому `fetch` вызывается не синхронно (см. хелпер `callAndFlush`).

### Windows

`npm start` и `npm run watch` написаны в POSIX-синтаксисе (`concurrently 'npm:watch'`) — запускай их
через Git Bash, а не через PowerShell/cmd. `npm test`, `npm run build` и `npm run lint` работают везде.

## Архитектура

### Конвейер сборки

`src/*.ts(x)` → `tsc --outDir build/` → `rollup` (два бандла: `build/main.js` → `www/main.js` с code-splitting
и `build/socketWorker/index.js` → `www/socketWorker.js` как IIFE). Stylus `src/styl/index.styl` →
`www/css/compiled/app.css`. Содержимое `www/*.js`, `www/index.html`, `www/css/compiled` — артефакты, в `.gitignore`.

Алиас `~/*` → `src/*` (tsconfig `paths` + `@rollup/plugin-alias`, в jest — через `moduleNameMapper`).

### Рантайм

* **Mithril только как hyperscript** (`h`). Никакого `m.route`, `m.request`, `m.redraw`. Перерисовка — свой
  механизм `src/utils/redraw` + `signals.redraw` (дебаунс внутри animation frame). JSX-вью существуют по
  историческим причинам; новые писать на `h`.
* **Роутер** — `rlite` поверх querystring: путь живёт в `?=/game/xxxx` (`router.run(qs.slice(2))` в
  `src/router.ts`). Это важно для Yandex.Games, где приложение отдаётся из iframe.
* **WebSocket** живёт в Web Worker (`src/socketWorker/`), приложение общается с ним сообщениями через
  `src/socket/index.ts` (`tellWorker`/`askWorker`). `StrongSocket` сам делает ping/pong, ack, reconnect
  и версионирование сообщений.
* **Конфиг** — `window.lichess`, инжектится в `www/index.html` из mustache-шаблона, читается `src/config.ts`.
  `apiVersion: 5` → заголовок `Accept: application/vnd.lichess.v5+json`.
* **CSP задан в `src/index.mustache`**: `connect-src` содержит `{{{apiEndPoint}}}`/`{{{socketEndPoint}}}`,
  `script-src` разрешает `https://*.yandex.net` (SDK и его чанки) и `https://yastatic.net` (полифиллы SDK).
  При смене хоста бэкенда правь шаблон, иначе всё молча отвалится.
* **Stockfish** копируется из `stockfish/` в `www/` на шаге `postbuild`.

## Авторизация и сессии (главное отличие форка)

### Цепочка инициализации

`src/main.ts` жёстко завязана на Yandex SDK, и порядок в ней значим:

```
YaGames.init() -> setSdk(ysdk) + setUnauthorizedHandler -> initNetwork -> settingsInit
                -> appInit -> routes/deepLinks -> theme -> i18n -> processWindowLocation
                -> session.establish()
```

`src/sdk.ts` — синглтон (`setSdk`/`getSdk`); `getSdk()` бросает внятную ошибку, если его позвали
до того, как разрешился `YaGames.init()`. Скрипт SDK подключается синхронно в `<head>`
по `{{{sdkUrl}}}`: `dev` тянет `https://sdk.games.s3.yandex.net/sdk.js`, `yandex` и `local` — относительный
`/sdk.js` (для архива Яндекс Игр и локального dev-прокси), `prod`/`draft` тоже ожидают `/sdk.js` рядом с `index.html`
(в репозитории его нет — файл кладётся платформой при деплое, `www/*.js` в `.gitignore`).

`src/storage.ts` — тоже поверх SDK (`ysdk.getStorage()`, `SafeStorage` ≈ localStorage). Поэтому **всё
хранилище асинхронное** (`settings`, `session`, `sessionId`) и недоступно до инициализации SDK. Старый
`asyncStorage.ts` из lichobile удалён, остался один `storage`.

### Вход

`src/session.ts`:

* `initPlayer()` — кэширует `ysdk.getPlayer()` (обычный `Player`, есть `isAuthorized()`).
* `loginInternal()` — берёт `ysdk.getPlayer({ signed: true })`, что возвращает **только** `{ signature }`
  (см. `@types/ysdk`), и делает `POST /auth/signature` с телом
  `{"provider": "yandex-game", "signature": "<platform assertion>"}`. Формат assertion клиент не разбирает,
  его проверяет бэкенд (см. «Контракт `POST /auth/signature`»).
  Подпись намеренно **не передаётся в query-строке**: у неё долгий TTL, привязать к ней nonce нельзя
  (`getPlayer` не принимает `requestPayload`, в отличие от `payments.purchase` с его `developerPayload`),
  то есть это фактически бессрочный предъявительский credential, и в URL он оседал бы в access-логах и `Referer`.
  Отдельный маршрут нужен потому, что `POST /login` в lila уже занят формой логин/пароль
  (`controllers.Auth.authenticate`).
* `establish()` — **единственная** точка установления сессии на старте. Параллельные вызовы
  дедуплицируются общим промисом, поэтому её зовут оба места (`main.ts` в конце цепочки и `app.ts`
  из `onOnline()`) без всякой гонки. Порядок внутри:
  1. сверить `player.getUniqueID()` с сохранённым `yandexPlayerId`; не совпало — сбросить сессию
     через `onLogout()`, иначе после смены аккаунта Yandex уцелевший `sessionId` покажет чужой профиль;
  2. если сохранённый id есть — дешёвый путь `rememberLogin()` (`GET /account/info`), лимит
     `getPlayer` не тратится. Ошибка со `status === 0` означает «нет сети» — отдаём офлайн-копию;
  3. иначе, если игрок авторизован в Yandex, — `loginInternal()`.
  Анонимный игрок Yandex остаётся анонимом: это штатный режим, играть можно без входа.
* `recoverFromUnauthorized()` — молчаливый перелогин, зарегистрирован в `http.ts` из `main.ts`.
  Тоже дедуплицирован: пачка параллельных 401 иначе сожгла бы лимит `getPlayer`.
* `login()` (интерактивный, `throttle` 1 с) — если игрок не авторизован, открывает `ysdk.auth.openAuthDialog()`,
  переинициализирует игрока (`initPlayer(true)`) и вызывает `loginInternal()`. Возвращает `boolean`,
  а не бросает исключение при отказе от диалога.
* UI-обёртка — `src/ui/login.ts` (`loginManager.login`), дёргается из `menuView.tsx`, `challengeView.tsx`,
  `ui/training/menu.ts`. После успеха: `signals.afterLogin`, `socket.reconnectCurrent()`,
  `challengesApi.refresh()`, `session.refresh()`.

### Как сессия ездит на бэк

Два разных канала для одного и того же `sessionId` — менять нужно синхронно:

1. **HTTP** (`src/http.ts`): на каждый запрос читается `sessionId` из storage и добавляется как
   **нестандартный заголовок с именем `sessionId`** (`SESSION_ID_KEY`), плюс всегда `credentials: 'include'`
   (то есть куки бэкенда тоже работают). CORS на бэкенде должен разрешать этот заголовок.
   Заголовок можно точечно снять, передав значение-сентинел `'__delete'` в `opts.headers` — так делают
   запросы к внешним сервисам lichess (`ui/analyse/explorer/explorerXhr.ts`, `ui/shared/round/roundXhr.ts`).
2. **WebSocket** (`src/socket/index.ts`, `setupConnection`): тот же `sessionId` кладётся в **query-параметры**
   URL сокета и выставляет `opts.options.isAuth`. Заголовки в WS недоступны, поэтому канал другой.
   `reconnectCurrent()` пересоздаёт соединение, чтобы подхватить свежий `sessionId`; он подписан на
   `signals.afterLogout`.

`sessionId` приходит **только** в ответе на `/auth/signature` (поле `Session.sessionId`, помечено
«sent on login/signup only») и складывается в storage; сам объект сессии дублируется под ключом `session`
для оффлайна (`restoreStoredSession()`), а идентификатор игрока Yandex — под `yandexPlayerId`.
Все три ключа чистит `onLogout()`.

### Платформенные вызовы Яндекса

`src/platform.ts`:

* `getPlatformLanguage()` читает `ysdk.environment.i18n.lang`; `i18n.init()` использует его в первую
  очередь и только без результата откатывается к `Device.getLanguageCode()`. Автоопределение языка через
  SDK — обязательное требование модерации, поэтому происходит на старте и до загрузки переводов.
* `markGameReady()` вызывает `ysdk.features.LoadingAPI.ready()` ровно один раз — после первого успешного
  рендера маршрута (`router.onRouteMatch`). Вызывать его раньше (до появления UI) нельзя: платформа
  считает игру готовой и убирает свой загрузочный экран.

### Восстановление при 401

`http.ts` держит хук `setUnauthorizedHandler()` — инъекция, а не импорт `session.ts`, чтобы не заводить
цикл (обратный импорт уже есть). `main.ts` регистрирует туда `session.recoverFromUnauthorized` сразу
после `setSdk`. При 401 запрос повторяется ровно один раз, и только если хук доложил об успехе.

Два ограничения, оба намеренные:

* **Повторяются только GET.** Повтор POST продублировал бы ход, вызов или создание игры. После
  неудачного POST сессия всё равно восстановится и следующий запрос пройдёт — пользователь теряет
  одно действие, а не получает два.
* **`noAuthRecovery: true`** стоит на самих запросах логина (`rememberLogin`, `loginInternal`).
  Без этого восстановление ушло бы в рекурсию и заклинило на собственном дедуплицирующем промисе.

### Обновление и выход

* `refresh()` / `backgroundRefresh()` / `rememberLogin()` — все три идут в `GET /account/info`.
  `refresh()` для анонимного игрока сразу выходит: без сессии запрос всё равно вернул бы 401.
  Ветка `401` в `refresh()` (сброс сессии, `signals.afterLogout`, тост) осталась последним рубежом —
  до неё дело доходит, только когда автоматическое восстановление не помогло.
* `logout()` — `POST /logout`, затем `onLogout()` (чистит `session`, `sessionId`, `yandexPlayerId`) и
  `signals.afterLogout` → реконнект сокета.
* `app.ts` перезапрашивает `session.refresh()` при возврате приложения в foreground (`appStateChange`).

### Контракт `POST /auth/signature` (реализован на бэкенде)

Эндпоинт `POST <lila-base-url>/auth/signature` предназначен для мобильного/игрового клиента:
`application/json`, CSRF-токен не требуется. Тело — `{"provider":"yandex-game","signature":"<platform assertion>"}`,
ограничение тела 16 KiB, поля `signature` — 8 KiB.

Серверная сторона реализована в бэкенде `line`:

1. `provider` проходит allowlist `oidc.signature.providers`.
2. До обмена с IdP действует rate limit по IP, после успешного resolve — по `userId`.
3. Assertion обменивается по RFC 8693 на `token_endpoint`; полученный ID token валидируется по JWKS.
   Assertion и ID token не логируются и не сохраняются в БД.
4. `sub` из ID token становится `UserId`; используется общий `UserProvisioning` и те же проверки
   `enabled`/`foreverClosed`/`identity_status`, что и при остальных входах.
5. При успехе возвращается мобильный `Session` с `sessionId` и cookie; в документе `security`
   сохраняется provider (например `yandex-game`).

`sessionId` из ответа клиент читает в `loginInternal` и кладёт в storage. Ответ, не проходящий
`isSession()` (нет поля `id`), трактуется клиентом как ipban.

### Известные шероховатости (учитывать при правках)

* `handleXhrError` в `src/utils/index.ts` содержит захардкоженные строки («Chess-Online Arena is unreachable»)
  вне i18n.
* `Session` всё ещё несёт legacy-поля lichess: `confirmEmail()`, `SignupData`/`EmailConfirm`, `setKidMode()` —
  логина по паролю нет, но типы и вызовы остались.
* `appconfig.yandex.json` отслеживается и указывает на бэкенд проекта с относительным `/sdk.js`. Для
  размещения на своём домене (не архивом в Консоли) понадобится отдельный локальный конфиг с абсолютным
  `https://sdk.games.s3.yandex.net/sdk.js` либо проксирование `/sdk.js` на своём домене.
* У `getPlayer` лимит **20 вызовов за 5 минут**. `loginInternal()` запрашивает подпись при каждом входе,
  а гонка на старте плюс реконнекты сокета могут этот лимит подъедать.

## UI-решения (память проекта)

Раздел фиксирует принятые решения по мобильному интерфейсу. Основной сценарий — 390×844 и 320×640,
тёмная и светлая темы. При изменении этих мест обновлять раздел.

* Нижняя навигация — `src/ui/shared/BottomNav.ts`: «Игра», «Задачи», «Турниры», «Профиль» (гостю — «Войти»).
  Показывается на `layout.free` и в задачах (`layout.board` для `/training`), скрыта в партиях и анализе;
  учитывает `safe-area`. Тач-зоны — от 44 px.
* Главная: hero «Играть» с последним контролем (`settings.gameSetup.human.pool()`, по умолчанию `5+0`),
  6 быстрых плиток (`1+0` … `30+0`), ссылки «Своя игра» и «По переписке». Старые вкладки убраны.
* «Решить задачу» — первая в блоке действий, с золотой иконкой и рамкой; «Задачи» — второй пункт
  нижней навигации. Это осознанное решение пользователя — не менять без явной просьбы.
* Фон главной — слон из `www/images/arena-bishop.svg`: `opacity 0.35` в тёмной теме и `0.26` в светлой,
  без scrim; плитки полупрозрачные, 3D-кнопки `.buttonMetal` сохранены. Не менять прозрачность
  и подложки без явной просьбы.
* Шапка: у кнопки игр справа остаётся иконка-доска, при отсутствии активных партий добавляется золотой «+».
  Есть доступные подписи (`aria-label`) у меню, игр, друзей, кнопки «Назад» и закладки.
* Боковое меню: крестик закрытия, «Смотреть игры» перенесено в группу «Сообщество»,
  навигационные иконки переведены на Font Awesome; шахматные глифы остаются кастомными.
* Пустые состояния: переписка, трансляции (`/tv`), загрузка движка (`/ai`), карточка турнира до старта.
  TV различает таймаут пустого потока и ошибку.
* i18n: добавлены ключи `playNow`, `noCorrespondenceGames`, `noLiveGames`, `me`,
  `tournamentsLive`/`tournamentsUpcoming`/`tournamentsCompleted`, `back`. Русские переводы — в
  `translation/dest/ru-RU/mobile-misc.yaml` и `www/i18n/ru-RU.js`, fallback — в `src/i18n.ts`.
  Русская подпись языка — «Язык» (переопределение mobile-misc, а не lila-перевод).
* Типографика: UI — `--font-ui` (Noto Sans), цифры и таймеры — `--font-numeric` (Roboto) с `tabular-nums`;
  кнопки наследуют UI-шрифт. Доступность: pinch-zoom разрешён, `<html lang>` обновляется при смене языка,
  добавлены focus-ring’и для `:focus-visible` и aria-подписи у ключевых иконок.
* Новые файлы, которые нельзя потерять: `src/ui/shared/BottomNav.ts`, `www/images/arena-bishop.svg`.
* Название в шапке главной и в шапке экрана вызова берётся из i18n-ключа `appTitle`:
  `ru-RU` — «Шахматы | Арена», `en-GB`/`en-US` и fallback — `Chess | Arena`, `es-ES` — «Ajedrez | Arena».
  Если меняете название карточки, обновляйте этот ключ, `translation/source/mobile-misc.yaml`,
  `ru-RU`/`en-US`/`es-ES` и сгенерированные `www/i18n/*.js`.

## Соглашения

Из `CONTRIBUTING.md` и `.kilocode/rules/arena-yandex.md`:

* Только TypeScript, `strict`, `noUnusedLocals`/`noUnusedParameters` включены.
* Вью — hyperscript `h`, не JSX.
* Перерисовка — `~/utils/redraw`.
* Комментарии писать по-русски; эталонная локаль — `ru` (`translation/`, `www/i18n/`).
* Стили — Stylus, всё подключается через `src/styl/index.styl`.
* Форматирование в `src/session.ts`, `src/http.ts`, `src/storage.ts` отличается от остального кода
  (4 пробела, точки с запятой) — это следы рефакторинга ветки `yandex`, а не общий стиль. Кавычки там
  уже приведены к одинарным автофиксом линтера.
