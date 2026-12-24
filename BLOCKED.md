# BLOCKED — what I need from Evan

- [ ] 🔴 **Send me a failed Workers Build log for `superfund` (T-L03).** Every build fails in about 20 s while CI passes on the same commit (PR #2), and I can't read the logs: wrangler's OAuth login has no Workers Builds scope, so the builds API returns 403. federal-budget has the same open blocker, so one answer probably unblocks both. Steps:
  1. In Cloudflare → Workers & Pages → `superfund` → Settings → Build, check these: **Build command** `pnpm build`, **Deploy command** `npx wrangler deploy`, **Non-production branch deploy command** left at its default, **Root directory** blank.
  2. Open Deployments → the newest failed build and paste me its last ~30 lines.
  3. If the log shows pnpm 9, add the build variable `PNPM_VERSION=11.29.1` under Settings → Build → Variables.
  4. If it fails on a preview step: both workers.dev toggles (Production and Preview) are off in Settings → Domains. Turn **Preview** on. The PRD keeps workers.dev on for preview URLs.
