# BLOCKED — what I need from Evan

- [ ] 🔴 **Merge the deploy-build fix PR (`fix/deploy-build`), then tell me.** Workers Builds failed because nothing ran `pnpm build` before `npx wrangler deploy` (your pasted log: "assets.directory … does not exist: /opt/buildhome/repo/dist"). `wrangler.jsonc` now runs the build itself (D-013), so the dashboard's build command no longer matters. Once it merges, I'll check that the `main` build passes and that superfund.evanappel.me serves the new deployment, then clear this item.
