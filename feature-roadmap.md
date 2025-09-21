# Roo Standalone Server Migration Plan

## Extension Architecture Assessment

- **Activation & Runtime Bootstrap** – `activate` wires telemetry, context state, command registration, diff providers, and terminal integration directly to VS Code APIs, making `ClineProvider` construction and lifecycle management dependent on the host editor.【F:src/extension.ts†L62-L327】
- **Terminal Orchestration** – `TerminalRegistry` hooks terminal start/end events, manages busy state, and instantiates VS Code terminals, highlighting logic that must be abstracted to run outside the editor.【F:src/integrations/terminal/TerminalRegistry.ts†L1-L199】
- **Webview Bridge** – `webviewMessageHandler` coordinates file IO, checkpoints, marketplace features, terminal commands, and settings updates via `vscode` primitives, demonstrating the breadth of responsibilities that need transport-agnostic handlers.【F:src/core/webview/webviewMessageHandler.ts†L1-L200】
- **State & Secrets** – `ContextProxy` centralizes global state, secrets, and migrations on top of `ExtensionContext`, suggesting a natural seam for replacing persistence with a backend service.【F:src/core/config/ContextProxy.ts†L1-L200】
- **Webview UI** – The React front-end already falls back to browser storage and console messaging when `acquireVsCodeApi` is absent, making it a strong candidate for reuse in a standalone SPA with minimal adapter work.【F:webview-ui/src/utils/vscode.ts†L1-L80】

## Target Architecture

1. **Shared Core Package**

    - Encapsulate task orchestration (`ClineProvider`, `Task`, MCP integrations) behind platform interfaces for workspace access, messaging, terminals, and storage so the logic can execute in both VS Code and a Node runtime.【F:src/extension.ts†L125-L327】【F:src/core/webview/ClineProvider.ts†L1-L120】
    - Publish the refactored core as an npm package consumed by the extension and the standalone server to guarantee feature parity.

2. **Platform Adapter Layer**

    - Define service interfaces for filesystem/workspace operations, diff production, terminal management, UI messaging, and persistence. Provide VS Code implementations that wrap existing modules (e.g., `TerminalRegistry`) and Node implementations that use `fs/promises`, `node-pty`, WebSocket transports, and a database or file-backed store.【F:src/integrations/terminal/TerminalRegistry.ts†L26-L198】【F:src/core/webview/webviewMessageHandler.ts†L1-L200】【F:src/core/config/ContextProxy.ts†L37-L188】
    - Replace direct calls in `webviewMessageHandler`, `ClineProvider`, and related modules with injections of these adapters, enabling the same domain code to run headlessly.

3. **Standalone Backend Service**

    - Scaffold an HTTP/WebSocket server (Fastify/Express or tRPC) that consumes the shared core package, exposing endpoints for task lifecycle events, file operations, checkpoints, and terminal streaming.
    - Implement multi-tenant persistence by swapping `ContextProxy`’s VS Code-backed storage for a server-side data layer while retaining encryption for secrets and remote profile sync workflows.【F:src/core/config/ContextProxy.ts†L37-L188】
    - Recreate terminal execution by adapting the terminal interface to spawn PTYs (`node-pty`) and stream output/events similar to how `TerminalRegistry` currently tracks shell executions.【F:src/integrations/terminal/TerminalRegistry.ts†L36-L124】

4. **Web Interface Evolution**

    - Lift the existing React webview into a standalone SPA, replacing `VSCodeAPIWrapper` transport calls with REST/WebSocket clients while keeping Redux/state logic intact.【F:webview-ui/src/utils/vscode.ts†L14-L80】
    - Extend the UI to visualize diffs, checkpoints, and terminals using server-delivered artifacts instead of direct VS Code APIs.

5. **Extension Compatibility**
    - Maintain the current VS Code extension by pointing it at the shared core package and VS Code-specific adapters, ensuring both distribution channels evolve together.

## Incremental Roadmap

### Phase 1 – Adapter Extraction (Weeks 1–4)

- Introduce interface boundaries for workspace, terminal, diff, messaging, and persistence concerns; wrap existing VS Code implementations without altering behavior.【F:src/extension.ts†L125-L327】【F:src/integrations/terminal/TerminalRegistry.ts†L26-L198】
- Refactor `webviewMessageHandler` and `ClineProvider` to depend on injected services, enabling unit tests that run in Node by mocking adapters.【F:src/core/webview/webviewMessageHandler.ts†L1-L200】【F:src/core/webview/ClineProvider.ts†L1-L120】

### Phase 2 – Shared Core Packaging (Weeks 5–8)

- Isolate adapter-free logic (task execution, MCP orchestration, provider settings) into a new package and add build tooling so both the extension and backend import the same modules.【F:src/core/webview/ClineProvider.ts†L1-L120】
- Expand automated tests to cover core behaviors through the adapters, ensuring compatibility before introducing the server runtime.

### Phase 3 – Backend Foundations (Weeks 9–12)

- Implement Node adapters for filesystem, persistence, and terminals (`node-pty`), plus a transport layer (WebSockets/SSE) that mirrors the event flow currently handled through `postMessage`.【F:src/integrations/terminal/TerminalRegistry.ts†L36-L198】【F:src/core/webview/webviewMessageHandler.ts†L1-L200】
- Expose REST/tRPC endpoints that map to existing webview commands (task creation, file edits, checkpoint restore) and wire them to the shared core.

### Phase 4 – Web SPA Migration (Weeks 13–16)

- Replace `VSCodeAPIWrapper` usage with HTTP/WebSocket clients, hydrate state from backend APIs, and deliver diff/terminal views via the new transport.【F:webview-ui/src/utils/vscode.ts†L14-L80】
- Add authentication, multi-user session handling, and workspace selection flows aligned with existing Roo Cloud expectations.【F:src/extension.ts†L128-L195】

### Phase 5 – Hardening & Deployment (Weeks 17–20)

- Integrate logging, metrics, and rate limiting comparable to extension telemetry, and run end-to-end tests covering both VS Code and server entry points.【F:src/extension.ts†L71-L188】
- Package the backend + SPA for containerized deployment, document migration steps for users, and keep CI validating extension and server builds from the shared core.

This plan transforms the Roo extension into a standalone server while preserving existing capabilities, ensuring both the VS Code experience and the new browser-based interface remain aligned through a shared core and adapter-driven architecture.
