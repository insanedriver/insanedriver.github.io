# STATE

## Decisions

### AD-001
- **Decision**: Cancelar integração com Instagram e manter apenas acervo local repaginado.
- **Reason**: O perfil no Instagram contém mais conteúdos que fotos musicais e requer manutenção de tokens.
- **Trade-off**: Perdeu-se sincronização automática remota em prol de estabilidade e simplicidade estática.
- **Scope**: Galeria de fotos e scripts operacionais.
- **Date**: 2026-09-19
- **Status**: active

### AD-002
- **Decision**: Inserir 6 fotos do photoshoot 2020 no topo do acervo (foto 274 primeira) e randomizar os 6 destaques client-side entre fotos PROMO e LIVE.
- **Reason**: Destacar fotos recentes da banda mantendo o carrossel dinâmico em cada visita com imagens de alta resolução.
- **Trade-off**: Destaques variam por visita no cliente, com fallback estático das fotos de 2020 no HTML para SEO e no-JS.
- **Scope**: `photos/`, `_data/photos.json`, `_data/highlights.js`, `assets/js/photos.js`.
- **Date**: 2026-09-19
- **Status**: active

## Handoff

- **Feature**: similar-bands-playlists (`.specs/features/similar-bands-playlists/spec.md`).
- **Phase / Task**: Done. All 18 requirements verified; report in `validation.md` (PASS).
- **Branch**: `feat/similar-bands-playlists`, from `master` at `0548907`. Commits `6de1e62`, `7eabeac`, `4a8fcaf`, `910ab01`. Not pushed.
- **Verification**: 382 unit tests pass in a clean worktree; 871 of 872 browser tests pass, the failure is the flaky `tests/home/navbar-style.e2e.cjs` HOME-37.
- **Known failures / diagnostics**: in the author's working tree the untracked tool folders (`.devin/`, `.claude/`, ...) are built into pages, which fails the sitemap unit tests and `tests/seo/head.e2e.cjs`. Clean checkouts are green.
- **Next step**: push and open the pull request on the user's go-ahead. To refresh the data after the classifier changes, run `node scripts/import-seo-catalog.cjs`.
- **Uncommitted files outside feature scope**: preserve `.specs/LESSONS.md`, `.specs/lessons.json`, the tool and skill directories and `skills-lock.json`.
