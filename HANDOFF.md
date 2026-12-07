# Handoff / status (Paperline, trade_mvp)

Last updated: 2026-12-07. Keep this short; details live in `README.md` and `context/`.

## Live
- Frontend: https://trade-mvp.vercel.app (Vercel, deploys from `main`).
- Backend: https://cryptozen-api.onrender.com (Render free tier, deploys from `main`, sleeps when idle; GitHub Actions keepalive ping).
- Orrery: manifest at `/.well-known/orrery-app.json` (frontend and backend), SSO at `/sso`, MCP at `/api/orrery/mcp` (POST; GET returns 405). Checked 200/200/405 on 2026-12-07. Do not break these.
- `BOTS_ENABLED` is off in production on purpose (free tier sleeps, bars would be missed).

## State of `main`
- Latest work: mobile Trade layout and nav drawer, Trade page per-panel store selectors (no full-page re-render per socket message), shared/in-view polling, Coinglass-style Liquidation tools (order book heatmap, liquidation map by leverage tier, max pain field, CVD, large orders), paper-trading bots with accept-hash approval and kill switch, AI structured answers, prompt templates, model picker.
- Tests at last push: backend 1240, frontend 115 suites / 671. `CI=true npm run build` clean.

## Branches
- `real-data-feeds` (local only, last commit 2026-11-20): its one commit is already in `main` as an equivalent patch (`git cherry main real-data-feeds` shows `-`). Superseded; kept, not merged, not deleted.
- `feat/orrery-*`, `feat/liq-panel-toggles-gestures`: merged via PRs #4/#5.

## Open / next
- Verify on a real phone: touch pinch/pan, landscape, notch safe areas.
- `context/ARCHITECTURE.md` does not yet describe bots and the order-flow collector.
- README screenshots section is a TODO list.
- News: Mint, Economic Times, Decrypt and Business Standard terms still need a human read (Mint/ET were unreadable by our tools; Decrypt/BS read via excerpts only). Policy is already at its strictest for them; see `context/news-terms.md`.
- Public pages still open the market socket because the header shows live prices.

## Working rules
- Read `CLAUDE.md` first. Money rules in `context/DOMAIN.md`.
- Merge and deploy reviewed, tested work; verify live after each push.
- Never commit secrets; never delete anything on GitHub.
