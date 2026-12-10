# Campus.exe

- Keep strict TypeScript and separate React from Matter simulation.
- Author levels in the content studio or public/content/levels and register them in src/content/registry.json. Follow CONTENT_GUIDE.md and keep published IDs stable.
- AI profiles live in src/actors/roster.ts and voice IDs in src/audio/catalog.json.
- Follow ART_GUIDE.md for new visuals and record asset provenance there.
- Run npm test, npm run build and npm run test:e2e after gameplay changes.

- Follow LIVE_CONTENT.md for optional pack releases, stable IDs, and the live service. Run npm run test:live after a build for API changes.
- Follow RELEASE.md for release gates. Keep the built preview immutable during browser regression runs.
