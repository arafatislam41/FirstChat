# Contributing

Use Node 24 and npm. Run `npm ci`, `npx playwright install chromium --no-shell`, `npm run format` and `npm run verify`. Load dist in Developer mode. Use only synthetic fixtures in tests or screenshots. Add regression coverage for user-visible behavior and explain permission changes. Never commit chat data or local profiles.

The release workflow is manual and limited to reviewed beta tags on main. Keep stable releases gated on live testing, privacy review and verified artifacts.
