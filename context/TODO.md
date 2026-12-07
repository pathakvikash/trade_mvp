# TODO (open items and known gaps, refreshed 2026-12-07)

Priority: P0 blocks hosting, P1 should do soon, P2 nice to have. Remove an item when done (and add a `DECISIONS.md` line if it changed a design).

## P0: before the first public deploy

Done 2026-11-20: `TRUST_PROXY`, always-on console logging (`LOG_TO_FILES`), `GET /api/health`, production `HOST` default, production config checks. On the host set `TRUST_PROXY=1`, point the health check at `/api/health`.


- [ ] Backend is live on Render (see `../HANDOFF.md`). Whether its region is Binance-blocked is not verified here: check `GET /api/market/providers` and the `X-Data-Source` of `/api/market/futures/overview` on the live host.
- [ ] Confirm the host's deploy mode can be **stop-then-start with 1 instance** (Render/Railway/Fly knobs not verified yet).
- [ ] Decide whether to delete the dev-only code (`dev-hint` route, Login card, CLI AI provider); it is inert outside `NODE_ENV=development` and demo seeding is now refused in production.
- [ ] Atlas network access policy (static egress IP vs `0.0.0.0/0` with strong creds), backups.
- [ ] Production `frontend/.env.production` value (`REACT_APP_API_URL`) or set it in Vercel; make sure CORS_ORIGINS and Google origins match.

## P1: correctness and quality

- [x] (2026-11-21) Wire `confirmClose`, `defaultLeverage`, `defaultOrderType` (stored in `User.preferences`, UI hidden in Settings) into `frontend/src/components/trade/*` once that directory is free to edit, then expose them in `frontend/src/pages/settings/PreferencesSection.jsx`.
- [ ] Count-then-insert caps (20 positions, 20 futures orders, 20 spot orders, 20 alerts) can overshoot by a few under parallel requests (`// ponytail:` markers). Fix with an atomic counter if abuse matters.
- [ ] `FuturesOp` journal has no TTL (done/rolled_back rows accumulate). Add a TTL index on terminal ops once recovery windows are settled.
- [ ] Push events for liquidation / TP / SL / limit fills (currently 3 s polling; toasts lag).
- [ ] `docs/phase2-leverage.md` is stale in places (`rev`, `OP_FAILED`, `BAD_SIZE`, marker sweep): update the doc or mark it historical.
- [ ] Brief cache in `routes/aiRoutes.js` is unbounded by symbol count (valid symbols only); cap if abused.

- [ ] Gate/MEXC/Bitget provider modules and the gateway chains are covered by tests, but their live shapes were checked by hand only; re-verify a provider when it starts returning empty (see `GET /api/market/providers`).
- [ ] Keepalive (`.github/workflows/keepalive.yml`) pings the Render URL every 5 min: GitHub cron can lag 5-15 min and pauses after 60 days of repo inactivity; switch to cron-job.org or a paid always-on instance if sleeps still pause the engines.

- [ ] Bots are off in production (`BOTS_ENABLED` unset): the Render free tier sleeps and bars would be missed. Needs an always-on instance (and the keepalive caveat above) before enabling; then verify `missed` rows stay rare.
- [ ] Order-flow collector samples REST depth, not the depth WebSocket (coverage about +-0.05% on BTC, nothing backfilled, memory only, 5 symbols at once). Upgrade path is the `@depth` stream if the host allows it.
- [ ] Server does not enforce Binance `tickSize`/`stepSize`/`minNotional` (only round8 size and the $5 minimum); the order forms use them from `/api/market/futures/symbols` (`source: exchangeInfo`, else derived from price). Enforce server-side only if paper orders should reject off-grid sizes. `TradeLink` has no `known` list: only the top-40 overview is at hand, which would hide valid coins (Trade itself shows a not-available notice for unlisted `?symbol=`).
- [ ] Verify on a real phone: touch pinch/pan on the canvas charts, landscape, notch safe areas (mobile Trade layout and `useZoomPan` are only tested in jsdom).
- [ ] News: publisher terms for hotlinked images and snippets need a manual check (`newsPolicy.js` in the working tree adds per-source switches; not verified in depth).
- [ ] Market socket policy (`components/MarketSocket.jsx`, `lib/socket.js` `disconnectMarketSocket`) was uncommitted at snapshot; confirm it landed on `main`.
- [ ] README screenshots section is still a TODO list (`docs/screenshots/` missing).
- [ ] Orrery: manifest, SSO and MCP endpoints must stay 200/200/405 (`../HANDOFF.md`); no automated live check besides the keepalive ping of the manifest.

## P2: product and platform

- [ ] **Stock trading is not implemented**: view-only Yahoo quotes exist (`/stocks`, Derivatives "Real markets"), but there is no INR ledger, no NSE session/holiday handling and no fills for stocks, indices, commodities or currencies. Needs its own engine and ledger (do not reuse the USD one), a price source that is allowed to fill (Yahoo is unofficial and delayed), and a BSE fallback for symbols or sessions NSE data lacks.
- [ ] Local models cannot be used from a hosted backend (it cannot reach a user's localhost LM Studio); a real fix needs a browser-side or tunnelled path, not `ALLOW_LOCAL_LLM`.
- [ ] Strategy backtest is in-sample, one position, fixed size; walk-forward or out-of-sample splitting would make results less misleading.
- [ ] Account features: email verification, password reset, refresh tokens/httpOnly cookie session (JWT is in `localStorage`), 2FA.
- [ ] Funding simulation, cross margin, reduce-only limit exits, trailing stops.
- [ ] Redis-backed rate limiter and a leader lock so more than one backend instance can run; move engines to a worker.
- [ ] Leaderboard / competitions, trade export, per-user equity history chart.
- [ ] Migrate off Create React App (Vite), replace placeholder `public/index.html` title/description and the marketing copy on `/`.
- [ ] Remove dead code: `CompanyDash.jsx`, `components/company/*`, `components/CompanyViewModel.js`, `CompDash.css`; decide on `components/LiquidationHeatmap.js` vs `components/liquidation/*`.
- [ ] Screenshots for the README (`docs/screenshots/`), a Dockerfile/compose for local Mongo + backend, CI workflow running both test suites and `CI=true npm run build`.
- [ ] Admin tooling (the `role: admin` field is currently unused).
