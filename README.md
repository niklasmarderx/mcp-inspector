# ⬡ MCP Inspector

**The Postman for MCP servers.** Browse, call, and debug any [Model Context Protocol](https://modelcontextprotocol.io) server — directly in your browser, no installation required.

[![Live Demo](https://img.shields.io/badge/Live%20Demo-niklasmarderx.github.io-7c6af7?style=flat-square)](https://niklasmarderx.github.io/mcp-inspector/)
[![GitHub Stars](https://img.shields.io/github/stars/niklasmarderx/mcp-inspector?style=flat-square&color=7c6af7)](https://github.com/niklasmarderx/mcp-inspector/stargazers)
[![License: MIT](https://img.shields.io/badge/license-MIT-green?style=flat-square)](LICENSE)
[![Built with Angular](https://img.shields.io/badge/Angular-17+-dd0031?style=flat-square&logo=angular)](https://angular.dev)

---

## Try it now

**[→ niklasmarderx.github.io/mcp-inspector](https://niklasmarderx.github.io/mcp-inspector/)**

No installation. No backend. Click **Try Demo** to explore 6 built-in tools without a running server.

---

## What is this?

There are **145,000+ MCP servers** on [Glama.ai](https://glama.ai/mcp/servers) — but no good GUI to test them.  
MCP Inspector fixes that: connect to any MCP server, browse its tools, fill in arguments, run calls, and inspect responses — just like Postman, but for MCP.

```
┌──────────────────────────────────────────────────────────────────┐
│  ⬡ MCP Inspector   [ http://localhost:3001/mcp  ▾ ] [Connect]   │
│                     Demo Server v1.0  ● 24ms              [⌘K]  │
├─────────────────────────┬────────────────────────────────────────┤
│  TOOLS (6)              │  get_weather                           │
│  ─────────────────────  │  Get current weather for any city      │
│  > echo                 │                                        │
│    get_weather  ●       │  ┌────────────────────────────────┐   │
│    generate_uuid        │  │ city        [Berlin          ] │   │
│    base64               │  │ units       [celsius  ▾      ] │   │
│    search_repos         │  └────────────────────────────────┘   │
│    calculate            │  [Form] [JSON]        [▶ Run Tool]     │
│                         │  ──────────────────────────────────── │
│  RESOURCES (0)          │  Response  10:42:17  1.1 KB  31ms      │
│  PROMPTS (0)            │  { "city": "Berlin",                   │
│                         │    "temperature": "18°C",              │
│                         │    "condition": "partly cloudy" … }    │
├─────────────────────────┴────────────────────────────────────────┤
│  History: get_weather (31ms)  ·  echo (22ms)  ·  generate_uuid  │
└──────────────────────────────────────────────────────────────────┘
```

---

## Features

### Developer Experience
- **Try Demo** — 6 built-in tools work without any server (echo, weather, UUID, base64, search, calculate)
- **Form + JSON input** — auto-generated form from the tool schema, or write raw JSON — your choice
- **Command Palette** — `Cmd+K` fuzzy-searches all tools instantly
- **Schema viewer** — required/optional fields, types, enum values displayed inline
- **Example loader** — auto-generates example JSON from the input schema

### Inspection & Debugging
- **JSON-RPC Wire Log** — see the exact request/response bytes for every call
- **Response diff** — compare the previous and current response with colored `+`/`-` diff
- **Response metadata** — size badge (B/KB/MB), exact timestamp, duration
- **Copy as cURL** — instantly get a cURL command for any tool call
- **Markdown rendering** — LLM-style tool responses rendered as rich text

### Productivity
- **Collections** — save frequently-used tool calls with custom names
- **Environment variables** — `{{TOKEN}}` placeholders replaced before every call
- **Server history** — recent URLs persist across sessions with one-click reconnect
- **Ping indicator** — colored latency dot (green/orange/red) shows server health
- **Share links** — copy a URL that pre-connects to a server and selects a tool
- **Keyboard shortcuts** — `j/k` to navigate, `/` to search, `?` for help

### Visual Polish
- **Tool grouping** — `github_repos`, `github_issues` auto-collapse into a "github" group
- **Dark + light theme** — toggle with one click, persists across sessions
- **Tab title** — updates to the selected tool name for quick context switching
- **Syntax highlighting** — JSON responses with colored keys, strings, numbers

---

## Quick Start

**Connect to your server:**
1. Open [mcp-inspector](https://niklasmarderx.github.io/mcp-inspector/)
2. Enter your server URL (e.g. `http://localhost:3001/mcp`)
3. Click **Connect** → tools appear in the sidebar

**Or try the demo first:**  
Click **Try Demo** — no server needed.

**Local development:**
```bash
git clone https://github.com/niklasmarderx/mcp-inspector.git
cd mcp-inspector
npm install
ng serve
# → http://localhost:4200
```

---

## Keyboard Shortcuts

| Key | Action |
|-----|--------|
| `Cmd+K` | Open command palette |
| `j` / `↓` | Next tool |
| `k` / `↑` | Previous tool |
| `/` | Focus search |
| `Cmd+Enter` | Run tool |
| `?` | Show shortcuts |
| `Esc` | Close overlay |

---

## Compatible With

Any MCP server using **Streamable HTTP** or **HTTP-SSE** transport:

- [toolbelt](https://github.com/niklasmarderx/toolbelt) — 15+ general tools
- [Spring Boot MCP](https://docs.spring.io/spring-ai/reference/api/mcp/mcp-server-boot-starter-docs.html) — `http://localhost:8080/mcp`
- [FastMCP (Python)](https://github.com/jlowin/fastmcp) — `http://localhost:8000/mcp`
- [Cloudflare Workers MCP](https://developers.cloudflare.com/workers-ai/mcp/) — remote servers
- [145k+ servers on Glama.ai](https://glama.ai/mcp/servers)

---

## Tech Stack

- **Angular 17+** — standalone components, Signals, `@for` control flow
- **[@niklascoding/ngx-mcp](https://www.npmjs.com/package/@niklascoding/ngx-mcp)** — MCP client library
- **Zero UI dependencies** — pure CSS, no component library
- **GitHub Pages** — deployed automatically via `angular-cli-ghpages`

---

## License

MIT © [niklasmarderx](https://github.com/niklasmarderx)
