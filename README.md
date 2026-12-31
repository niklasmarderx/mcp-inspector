# MCP Inspector

**The Postman for MCP Servers.** Browse tools, run them live, inspect responses — no install required.

[![Angular](https://img.shields.io/badge/Angular-17-red?logo=angular)](https://angular.io)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![GitHub Stars](https://img.shields.io/github/stars/niklasmarderx/mcp-inspector?style=social)](https://github.com/niklasmarderx/mcp-inspector)
[![GitHub Pages](https://img.shields.io/badge/Deploy-GitHub%20Pages-222?logo=github)](https://niklasmarderx.github.io/mcp-inspector/)
[![ngx-mcp](https://img.shields.io/npm/v/@niklascoding/ngx-mcp?label=ngx-mcp&color=7c6af7)](https://www.npmjs.com/package/@niklascoding/ngx-mcp)

> ⭐ If this saves you time debugging MCP servers, a star helps others find it.

---

![Demo: connect to a server and run your first tool](https://raw.githubusercontent.com/niklasmarderx/mcp-inspector/main/src/assets/demo-connect-and-run.gif)

---

## What it does

There are **34,000+ MCP servers** on [glama.ai](https://glama.ai/mcp/servers) alone. The official [`@modelcontextprotocol/inspector`](https://github.com/modelcontextprotocol/inspector) is great but runs locally via `npx` with a proxy process; this MCP Inspector runs as a hosted web app with nothing to install. It gives you a full GUI: connect to any server, browse every tool with its schema, fill in arguments with an auto-generated form or raw JSON, run it and see the formatted response in milliseconds.

It runs entirely in your browser — no backend, no install, no config. Bookmark it and you're done.

> **New to MCP?** The [Model Context Protocol](https://modelcontextprotocol.io) is an open standard that lets AI assistants (Claude, Cursor, Continue, …) call tools on external servers — think "plugins for LLMs."

---

## Features

### Connect & Inspect

- **One-click connect** to any MCP server via streamable-HTTP or SSE transport
- **Auto-discovery** — tools, resources and prompts are loaded on connect
- **Server presets** — common local dev servers (`:3001`, `:8080/mcp`) and curated public demos, one click away
- **Shareable URLs** — `?url=...&tool=...&args=...` deep links let you share exact test cases including pre-filled arguments
- **Ping indicator** — live latency dot in the toolbar (green < 100ms, yellow < 300ms, red ≥ 300ms)

### Browse & Search

- **Tool sidebar** with fuzzy filter
- **Auto-grouping** — tools with a common prefix (`github_repos`, `github_issues`) collapse into a named group
- **Pinned favorites** — star any tool to pin it to the top of the sidebar across sessions
- **Keyboard navigation** — `j`/`k` to move, `/` to search, `Cmd+K` command palette

### Call Tools

- **Smart form** — required/optional fields rendered from the JSON Schema automatically (text, number, boolean, enum select, textarea)
- **JSON editor** with format button and live validation
- **Form/JSON toggle** — switch between form and raw JSON mid-call
- **Environment variables** — define `{{MY_VAR}}` once and use it in the JSON editor
- **Copy as cURL** — one-click reproduction of any call outside the inspector
- **Save to collections** — bookmark calls by name and replay them from the sidebar

![Advanced: wire log inspector and response diff](https://raw.githubusercontent.com/niklasmarderx/mcp-inspector/main/src/assets/demo-wire-and-diff.gif)

### Inspect Responses

- **Pretty JSON** with syntax highlighting and copy button
- **Response diff** — colored line-by-line diff between current and previous response
- **Wire log** — actual JSON-RPC tool request and response messages for protocol-level debugging; demo messages are simulated
- **Markdown rendering** — responses that look like Markdown are rendered automatically
- **Download** — save any response as a `.json` file
- **Latency + timestamp** badge on every response
- **Response size** badge (B / KB / MB)

### Advanced

- **Batch runner** — run a tool N times in sequence, get avg/min/max latency stats and a sparkline chart
- **Collections import/export** — download all saved calls as JSON, import them on another machine or share with teammates
- **Schema export** — export all tool schemas as OpenAI function-calling JSON, Anthropic tools JSON, raw MCP, or Markdown docs (`Cmd+E`)
- **Command palette** (`Cmd+K`) — fuzzy-search all tools, select with keyboard
- **Call history** — last 20 calls with one-click replay
- **Dark/light theme** — persisted to localStorage
- **PWA installable** — add to home screen on desktop or mobile; the UI is available offline after its first online visit and cache initialization

---

## Quick start

No install. Open in your browser:

**[niklasmarderx.github.io/mcp-inspector](https://niklasmarderx.github.io/mcp-inspector/)**

Or try the **Demo Mode** (no server needed) — click "Try Demo ↗" on the landing screen.

### Connect your server

1. Enter your server URL, e.g. `http://localhost:3001/mcp`
2. Choose transport: **streamable-HTTP** (default) or **SSE**
3. Click **Connect** — tools appear in the sidebar

Supported transports match the [MCP specification](https://spec.modelcontextprotocol.io/specification/basic/transports/).

The server must allow the Inspector's origin through CORS. For streamable HTTP, its CORS configuration must also allow the methods and headers used by MCP and expose the `Mcp-Session-Id` response header when sessions are used. The browser's network console can help diagnose connection errors. Local `stdio` servers require an HTTP bridge.

The connection form does not currently configure authentication headers or OAuth. Use an endpoint that is accessible from the browser and supports your authentication setup. Environment variables and saved calls are stored in browser local storage. URLs containing arguments can be saved in browser history and should not contain secrets.

---

## Run locally

```bash
git clone https://github.com/niklasmarderx/mcp-inspector
cd mcp-inspector
npm install
ng serve --port 4201
# → http://localhost:4201
```

**Build:**

```bash
ng build
```

**Deploy to GitHub Pages:**

```bash
npm run deploy
```

---

## VS alternatives

| | MCP Inspector | Claude Desktop | mcp-cli | curl |
|---|---|---|---|---|
| GUI | ✅ | ✅ | ❌ | ❌ |
| Browser-based, no install | ✅ | ❌ | ❌ | ✅ |
| Connect to any server | ✅ | config only | ✅ | ✅ |
| Auto-generated form UI | ✅ | ❌ | ❌ | ❌ |
| Response diff | ✅ | ❌ | ❌ | ❌ |
| Wire log (raw JSON-RPC) | ✅ | ❌ | partial | ✅ |
| Schema export | ✅ | ❌ | ❌ | ❌ |
| Batch runner | ✅ | ❌ | ❌ | partial |
| Shareable URLs | ✅ | ❌ | ❌ | ❌ |

---

## Tech stack

- **[Angular 17](https://angular.io)** — standalone components, Signals, `@for` / `@if` control flow
- **[@niklascoding/ngx-mcp](https://www.npmjs.com/package/@niklascoding/ngx-mcp)** — shared MCP types for Angular
- **[@modelcontextprotocol/sdk](https://github.com/modelcontextprotocol/typescript-sdk)** — MCP client and transports, with captured JSON-RPC messages
- Zero third-party UI frameworks — custom CSS with CSS variables

---

## Keyboard shortcuts

| Key | Action |
|-----|--------|
| `j` / `↓` | Next tool |
| `k` / `↑` | Previous tool |
| `/` | Focus search |
| `Cmd+K` | Command palette |
| `Cmd+E` | Export schemas |
| `Cmd+Enter` | Run current tool |
| `?` | Show shortcuts |
| `Esc` | Close overlay |

---

## Contributing

Pull requests are welcome. For large changes, open an issue first to discuss.

```bash
# Build check
ng build --configuration production
```

---

## License

MIT © [Niklas Marderx](https://github.com/niklasmarderx)

---

*Uses shared types from [@niklascoding/ngx-mcp](https://www.npmjs.com/package/@niklascoding/ngx-mcp), an Angular library for building MCP clients.*
