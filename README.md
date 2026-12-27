## Setup project

Make sure to install all dependencies:

    $ npm install

    $ npm run build

## Running in the browser

    $ npm run serve

Will serve assets at `http://localhost:8080`.
Once the server is up, browse to [http://localhost:8080/www](http://localhost:8080/www).

You should use a chromium based browser to be close to the android webview which
is based on chrome.

## Local lila backend

For local debugging there is no need to use `live.chess-online.com`.
`appconfig.local.json` points the client at the local `lila-docker` backend and
uses the relative `/sdk.js`, so it works with the official Yandex dev proxy:

```bash
# local lila must be up on http://localhost:8080
APP_CONFIG=local npm run build
npx @yandex-games/sdk-dev-proxy --dev-mode -p www --port 8443
# open https://localhost:8443/
```

API and WebSocket requests go to the local lila on port `8080`; the game itself
is served on `8443` because the lila nginx already occupies `8080`. Local `lila`
and `lila-ws` allow any localhost port as an app origin. Browsers treat
`localhost` as a secure context, so the HTTPS game page can call the HTTP local
API. The dev proxy has a self-signed certificate — accept it once.

With `--dev-mode` the dev adapter is used (no signed Yandex player). The same
build also works with the real Yandex draft:

```bash
npx @yandex-games/sdk-dev-proxy -p www --app-id=218606 --port 8443
# then open the draft page with game_url=https://localhost:8443
```

In that mode the real Yandex SDK is loaded, and local lila is already configured
to validate signatures through the local passport (`login.chess-online.com`):
`oidc.signature.enabled` is on, the OIDC issuer points at
`http://host.docker.internal:8081`, and the local passport must be running
(see `login.chess-online.com/README.md`). To sign in as a real Yandex user, put
the Yandex app secret into `YANDEX_GAME_SECRET` for the passport process; the
dev adapter itself does not produce a signed player.

The local passport has `autoProvisionProviders = ['yandexGame']`, so the first
login with a valid Yandex signature creates the passport account and `user_login`
mapping if they do not exist; lila then creates the matching user.

```bash
# separate terminal; the Yandex app secret is in the developer console
cd ../login.chess-online.com
YANDEX_GAME_SECRET=<app-secret> php -S 0.0.0.0:8081 -t frontend/web tools/local-router.php
```

## Yandex Games

The Yandex build uses `appconfig.yandex.json` (tracked in this repository). It
loads the SDK from the relative `/sdk.js`, as required for an archive uploaded
to the Yandex Games console. Do not build that archive with
`appconfig.dev.json`: its absolute `https://sdk.games.s3.yandex.net/sdk.js`
path is rejected by Yandex (`SERVICE_STORAGE_URL_DETECTED`).

```bash
APP_CONFIG=yandex APP_MODE=release npm run build
```

The result is `www/`. Upload that directory as the game archive.

### Local launch

The SDK loader from `sdk.games.s3.yandex.net` only works inside the Yandex
Games iframe. Opening `npm run serve` in a normal browser therefore leaves
`YaGames` undefined and the app does not start. Use the official Yandex dev
proxy, which serves the local `www/` and a local `/sdk.js`:

```bash
APP_CONFIG=yandex npm run build
npx @yandex-games/sdk-dev-proxy --dev-mode -p www --port 8080
# open https://localhost:8080/
```

`--dev-mode` loads the Yandex SDK dev adapter. It implements the SDK contract,
but it does **not** issue a signed player: `getPlayer({ signed: true })`
returns an empty signature, so Yandex auth can only be tested in a real draft.
The dev adapter does allow checking startup, translations, Game Ready and the
anonymous game flow.

For a real draft, remove `--dev-mode` and pass the game ID from the console. The
Arena draft used by this project is `218606`:

```bash
npx @yandex-games/sdk-dev-proxy -p www --app-id=218606 --port 8080
```

The proxy opens the draft page on `yandex.ru` and proxies `/sdk.js` from the
real Yandex platform. The player is then signed by Yandex.

Notes:

* The dev proxy always uses HTTPS on `localhost` (self-signed certificate) and
  listens on port `8080` by default. If `lila-docker` is running, its nginx
  also occupies `8080`; stop it while checking the frontend
  (`docker compose stop nginx`).
* The dev proxy on `8080` matches the live backend's allowed origin
  (`https://localhost:8080`). On another port WebSocket connections to
  `live.chess-online.com` are rejected by lila-ws with a CSRF-origin error.
* Recent Chrome versions may block the public `yandex.ru` page from opening
  `https://localhost` because of Local Network Access checks. Allow local
  network access in the browser; for headless Playwright use
  `--disable-features=LocalNetworkAccessChecks,PrivateNetworkAccessRespectPreflightResults,PrivateNetworkAccessSendPreflights,BlockInsecurePrivateNetworkRequests`.
* Chrome DevTools mobile emulation can paint a cross-site iframe (the Yandex
  draft page loading `https://localhost:8443`) at `1 / DPR` scale and pin it to
  the top-left when the emulated DPR differs from the host display's DPR. The
  game itself is fine: the iframe element is 390×705 CSS px, while its document
  sees 195×353 at DPR 2 and 130×235 at DPR 3; at DPR 1 it sees 390×705. Set the
  emulated DPR to the host display's DPR (usually 1) and reload, or test on a
  real device. This is a Chromium regression, not an Arena layout issue; see
  [Chromium 590532657](https://issues.chromium.org/issues/590532657) and
  [Chromium 599011111](https://issues.chromium.org/issues/599011111).
* Yandex requires the SDK language to be used at startup, so the interface
  follows `ysdk.environment.i18n.lang`. Game Ready (`LoadingAPI.ready()`) is
  sent once, after the first screen has been rendered.
