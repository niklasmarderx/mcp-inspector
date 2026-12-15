# MCP Inspector

**The Postman for MCP servers.** Browse tools, craft arguments, run calls, and inspect responses — all in a clean dark-theme UI. No curl, no SDK boilerplate.

🌐 **[Try it live →](https://niklasmarderx.github.io/mcp-inspector)**

![MCP Inspector screenshot](docs/screenshot.png)

---

## What it does

There are 34,000+ MCP servers out there. Every developer building one ends up debugging with raw `curl` commands. MCP Inspector fixes that.

Connect to any MCP server → see all tools with descriptions → auto-generated argument skeleton → run → inspect the response. That's it.

**Features:**
- Connects to any `streamable-http` or `http-sse` MCP server
- Lists all tools with descriptions and argument schemas
- Auto-fills a JSON skeleton when you select a tool (enum defaults, required fields first)
- Shows an `EXAMPLE` block per tool with concrete sample values
- Cmd/Ctrl+Enter to run
- Clean response view — plain text or collapsible Raw JSON
- History bar with timing for every call
- Built with Angular 17 Signals — zero flicker, fully reactive

---

## Quick start

```bash
# Start your MCP server (example: toolbelt)
cd your-mcp-server && npm run dev:http

# Open the inspector
# → https://niklasmarderx.github.io/mcp-inspector
# → Enter your server URL, e.g. http://localhost:3001/mcp
# → Click Connect
```

That's it. No install needed.

---

## Run locally

```bash
git clone https://github.com/niklasmarderx/mcp-inspector.git
cd mcp-inspector
npm install
npm start
# → http://localhost:4200
```

---

## Demo

> A screen recording / GIF showing the full flow (connect → browse → run → inspect) would go here.  
> To contribute one: record with QuickTime / OBS, convert to GIF with [gifski](https://gif.ski), and open a PR adding it as `docs/demo.gif`.

---

## Built with

- [Angular 17](https://angular.dev) — Standalone components, Signals
- [@niklascoding/ngx-mcp](https://www.npmjs.com/package/@niklascoding/ngx-mcp) — Angular MCP client library
- [@modelcontextprotocol/sdk](https://www.npmjs.com/package/@modelcontextprotocol/sdk) — official MCP SDK

---

## License

MIT
