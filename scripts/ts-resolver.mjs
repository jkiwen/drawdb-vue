/**
 * Node module resolve hook for the workspace test runner.
 *
 * The sandboxed environment cannot build the workspace packages, so the SDK
 * package would otherwise have to import a stale `dist/` bundle of
 * `@drawdb/core`. Node refuses to strip TypeScript types for files that live
 * under `node_modules`, which rules out the plain workspace symlink.
 *
 * This hook remaps the `@drawdb/core` specifier to the package source, which
 * lives outside `node_modules` and can therefore be type stripped.
 *
 * `naive-ui` is remapped to `scripts/naive-ui-mock.mjs` for the same reason
 * the UI components cannot run under jsdom: Node resolves the CommonJS entry
 * of the library, whose named exports are not visible to the ESM loader, so
 * importing a component such as `NDropdown` fails before a spec can run. The
 * specifications already mount the SDK against the mock components, so the
 * modules under test have to resolve the library to that same mock.
 */
import { resolve as resolvePath } from "node:path";
import { pathToFileURL } from "node:url";

const ROOT = resolvePath(import.meta.dirname, "..");
const CORE_SOURCE = pathToFileURL(
  resolvePath(ROOT, "packages", "core", "src", "index.ts"),
).href;
const SDK_SOURCE = pathToFileURL(
  resolvePath(ROOT, "packages", "sdk", "src", "index.ts"),
).href;
const NAIVE_UI_MOCK = pathToFileURL(
  resolvePath(ROOT, "scripts", "naive-ui-mock.mjs"),
).href;

export const hooks = {
  resolve(specifier, context, nextResolve) {
    if (specifier === "@drawdb/core") {
      return {
        url: CORE_SOURCE,
        format: "module-typescript",
        shortCircuit: true,
      };
    }

    if (specifier === "@drawdb/vue-sdk") {
      return {
        url: SDK_SOURCE,
        format: "module-typescript",
        shortCircuit: true,
      };
    }

    if (specifier === "naive-ui") {
      return {
        url: NAIVE_UI_MOCK,
        format: "module",
        shortCircuit: true,
      };
    }

    return nextResolve(specifier, context);
  },
};
