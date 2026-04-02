# Repository Guidelines

## Project Structure & Module Organization
This app is the Overwolf frontend inside a larger npm workspace. Main source lives in `src/`:

- `src/windows/desktop`, `src/windows/tracker_data_center`, and `src/windows/post_match` contain the React entrypoints for each Overwolf window.
- `src/background` contains the background controller.
- `src/api` contains shared bridge/client code.

Static HTML entry files sit at the app root and in `desktop/`, `tracker_data_center/`, and `post_match/`. Public assets and the packaged manifest live in `public/` and root-level files such as `manifest.json`. Build output goes to `dist/`; treat it as generated and do not edit it by hand.

## Build, Test, and Development Commands
- `npm run dev` runs the local Vite dev server for this app.
- `npm run build` runs TypeScript compilation and then bundles all window entrypoints with Vite.
- `npm run build -w overwolf-app` runs the same build from the workspace root.
- `npm run build` from the repository root runs the Turbo pipeline for all workspaces.

Example:

```bash
npm run dev
npm run build -w overwolf-app
```

## Coding Style & Naming Conventions
Use TypeScript and React function components as the source of truth. Prefer editing `.ts` and `.tsx` files under `src/`; do not make manual changes in generated `.js` files unless the build flow is intentionally being changed. Use 2-space indentation, semicolons, and single quotes to match the existing Vite config and TypeScript files. Name React components in `PascalCase`, helpers in `camelCase`, and keep window code grouped by feature folder.

## Testing Guidelines
There is no dedicated test runner configured in this app yet. At minimum, verify changes with `npm run build` before opening a PR. For UI changes, smoke-test the affected Overwolf window and confirm the correct entrypoint still loads. If you add tests later, place them beside the feature as `*.test.ts` or `*.test.tsx`.

## Commit & Pull Request Guidelines
Local Git history is not available in this workspace snapshot, so no repository-specific commit convention could be inferred. Use short, imperative commit messages such as `Add post-match loading state`. PRs should describe the affected window or background module, list manual verification steps, and include screenshots for UI changes. Link the related issue or task when one exists.

## Configuration Notes
This package extends the workspace TypeScript config from `../../tsconfig.base.json` and depends on the workspace package `shared-types`. Keep workspace paths and Overwolf manifest assets in sync when adding new windows or entrypoints.
