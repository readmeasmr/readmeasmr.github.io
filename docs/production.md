# Production

Use Node 20 or newer and Python 3. No dependency install is needed. Run `npm test` and `npm run preview` to check the site at http://127.0.0.1:8288/. The player is static. All release metadata lives in [show.json](../show.json). Raw recordings belong in the ignored recordings directory.

GitHub Actions publishes dist on pushes to main. Run `npm run build` then `npm run verify-live` after deployment. Until an episode is added the site intentionally has no RSS link.
