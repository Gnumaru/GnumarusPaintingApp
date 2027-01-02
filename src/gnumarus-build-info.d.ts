/**
 * Commit information baked into the build by `vite.config.ts`
 * (`git rev-parse HEAD` and `git rev-list --count HEAD` at build time,
 * `"unknown"` when git is unavailable). Read them through `typeof` so
 * non-vite bundles without the defines keep working.
 */
declare const __GNUMARUS_BUILD_SHA__: string;
declare const __GNUMARUS_BUILD_COMMIT_NUMBER__: string;
