# Nippur cloud staging 0.9.64.0
Synthetic only. Project jkjhsfycvbudzyniyhuu. Do not connect the school database, Android demo or production branch.
- Run `node build.test.mjs` and `node build-approved.mjs /new/output/path`.
- Static deployment: use the committed public/ directory as root with framework Other and no build. Host only these six output files, not SQL or sources.
- Auth: in the isolated project disable public signups; create four confirmed synthetic accounts matching seed-synthetic.sql with unique private passwords. Do not send emails to example.com. Run seed only after checking the project reference.
- Test: manager sees school A; deputy may record attendance; teacher only reads assigned section and updates its subject grades; manager B cannot access A. On two signed-in devices save synthetic grade, refresh on device B; stale revision must fail and reloading must clear unsaved draft. Sign out on both devices. Never use real student data.
