# Contributing to ByteLoom

Thank you for helping grow **ByteLoom** — our local-first, zero-upload visual file processing studio!

## Core Principles

1. **100% Local Execution:** Every processing node must execute strictly inside the browser (Web APIs, WebCrypto, Canvas, or client-side WASM/JS). Never introduce remote file-processing APIs or telemetry.
2. **Real Behavior, Zero Stubs:** Every node must handle real binary/text `FileArtifact` payloads gracefully and pass through unsupported file types with clear warnings instead of crashing.
3. **Bilingual Parity (LTR + RTL):** Every node label, short description, and parameter control must ship with both English (`en`) and Arabic (`ar`) copy.

## Adding a New Processing Node (3 Steps)

1. **Register the node** in `src/engine/registry.ts`:
   - Add the unique `NodeTypeId` in `src/engine/types.ts`.
   - Define its category, `lucide-react` icon name, bilingual labels, default config, and parameter controls in `NODE_DEFINITIONS`.
2. **Implement the processor** under `src/engine/processors/`:
   - Write an async function accepting `(inputs: FileArtifact[], config)` and returning `{ artifacts, warnings, summary }`.
   - Wire it into `executeNode` inside `src/engine/runner.ts`.
3. **Add a unit test** in `src/engine/__tests__/engine.test.ts` and verify:
   ```bash
   npm test
   npm run build
   ```

## Local Development

```bash
npm install
npm run dev
```

Pull requests, new recipe templates, and bug reports are always welcome.
