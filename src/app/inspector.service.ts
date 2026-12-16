import { Injectable, computed, inject, signal } from '@angular/core';
import {
  McpTool,
  McpResource,
  McpPrompt,
  McpToolResult,
  McpServerInfo,
} from '@niklascoding/ngx-mcp';
import { InspectorClientService, WireLog } from './inspector-client.service';

export interface CallHistoryEntry {
  id: number;
  toolName: string;
  args: Record<string, unknown>;
  result: McpToolResult | null;
  error: string | null;
  durationMs: number;
  timestamp: Date;
  wire: WireLog | null;
}

export interface EnvVar {
  key: string;
  value: string;
}

export interface SavedCollection {
  id: string;
  name: string;
  toolName: string;
  args: Record<string, unknown>;
  serverUrl: string;
  savedAt: string;
}

const HISTORY_KEY = 'mcp-inspector:server-history';
const ENV_KEY = 'mcp-inspector:env-vars';
const COLL_KEY = 'mcp-inspector:collections';
const FAV_KEY = 'mcp-inspector:favorites';
const MAX_SERVER_HISTORY = 10;

function readServerHistory(): string[] {
  try { return JSON.parse(localStorage.getItem(HISTORY_KEY) ?? '[]'); }
  catch { return []; }
}

function readEnvVars(): EnvVar[] {
  try { return JSON.parse(localStorage.getItem(ENV_KEY) ?? '[]'); }
  catch { return []; }
}

function readCollections(): SavedCollection[] {
  try { return JSON.parse(localStorage.getItem(COLL_KEY) ?? '[]'); }
  catch { return []; }
}

function readFavorites(): string[] {
  try { return JSON.parse(localStorage.getItem(FAV_KEY) ?? '[]'); }
  catch { return []; }
}

export interface BatchResult {
  total: number;
  success: number;
  errors: number;
  avgMs: number;
  minMs: number;
  maxMs: number;
  durations: number[];
}

// ─── Demo Mode ───────────────────────────────────────────────

function randomUuid(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

const DEMO_TOOLS: McpTool[] = [
  {
    name: 'echo',
    description: 'Echoes back your message — perfect for testing connectivity and latency',
    inputSchema: {
      type: 'object',
      properties: {
        message: { type: 'string', description: 'The text to echo back' },
        repeat: { type: 'integer', description: 'How many times to repeat (1–5)', default: 1 },
      },
      required: ['message'],
    },
  },
  {
    name: 'get_weather',
    description: 'Get current weather conditions and forecast for any city worldwide',
    inputSchema: {
      type: 'object',
      properties: {
        city: { type: 'string', description: 'City name, e.g. "Berlin" or "New York"' },
        units: { type: 'string', enum: ['celsius', 'fahrenheit'], description: 'Temperature unit' },
      },
      required: ['city'],
    },
  },
  {
    name: 'generate_uuid',
    description: 'Generate one or more random UUID v4 identifiers',
    inputSchema: {
      type: 'object',
      properties: {
        count: { type: 'integer', description: 'Number of UUIDs to generate (1–10)', default: 1 },
      },
      required: [],
    },
  },
  {
    name: 'base64',
    description: 'Encode text to Base64 or decode Base64 back to plain text',
    inputSchema: {
      type: 'object',
      properties: {
        action: { type: 'string', enum: ['encode', 'decode'], description: 'encode or decode' },
        text: { type: 'string', description: 'The text to process' },
      },
      required: ['action', 'text'],
    },
  },
  {
    name: 'search_repos',
    description: 'Search GitHub repositories — returns name, stars, language, description',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Search query, e.g. "mcp server typescript"' },
        limit: { type: 'integer', description: 'Max results to return (1–10)', default: 5 },
      },
      required: ['query'],
    },
  },
  {
    name: 'calculate',
    description: 'Safely evaluate a mathematical expression and return the result',
    inputSchema: {
      type: 'object',
      properties: {
        expression: { type: 'string', description: 'Math expression, e.g. "2 + 2 * 10" or "sqrt(144)"' },
      },
      required: ['expression'],
    },
  },
];

const FAKE_REPO_NAMES = [
  ['anthropics/mcp', 14200, 'TypeScript', 'Model Context Protocol SDK'],
  ['modelcontextprotocol/servers', 9800, 'TypeScript', 'Reference MCP server implementations'],
  ['niklasmarderx/toolbelt', 847, 'TypeScript', 'General-purpose MCP server with 15+ tools'],
  ['punkpeye/fastmcp', 3200, 'TypeScript', 'Build MCP servers in seconds'],
  ['wong2/chat-mcp', 2100, 'TypeScript', 'Chat with any MCP server via Claude'],
  ['mcp-get/mcp-get', 1600, 'JavaScript', 'Package manager for MCP servers'],
  ['mark3labs/mcp-go', 2400, 'Go', 'Go SDK for building MCP servers'],
  ['modelcontextprotocol/python-sdk', 5600, 'Python', 'Official Python SDK for MCP'],
  ['jlowin/fastmcp', 4100, 'Python', 'The fast, Pythonic way to build MCP servers'],
  ['microsoft/markitdown', 3700, 'Python', 'Convert files to Markdown for use with LLMs'],
];

// Safe math expression evaluator — avoids Function()/eval
const MATH_FNS: Record<string, (x: number) => number> = {
  sqrt: Math.sqrt, abs: Math.abs, floor: Math.floor,
  ceil: Math.ceil, round: Math.round, log: Math.log, sin: Math.sin, cos: Math.cos,
};

function safeCalc(input: string): number {
  const tokens: string[] = [];
  let i = 0;
  while (i < input.length) {
    const ch = input[i];
    if (/\s/.test(ch)) { i++; continue; }
    if (/[+\-*/()^,]/.test(ch)) { tokens.push(ch); i++; continue; }
    if (/[0-9.]/.test(ch)) {
      let n = '';
      while (i < input.length && /[0-9.]/.test(input[i])) n += input[i++];
      tokens.push(n);
      continue;
    }
    if (/[a-zA-Z]/.test(ch)) {
      let w = '';
      while (i < input.length && /[a-zA-Z_]/.test(input[i])) w += input[i++];
      tokens.push(w.toLowerCase());
      continue;
    }
    throw new Error(`unexpected character: ${ch}`);
  }

  let pos = 0;
  const peek = () => tokens[pos] ?? '';
  const consume = () => tokens[pos++] ?? '';

  function parsePrimary(): number {
    const t = consume();
    if (t === '(') {
      const v = parseAdd();
      if (consume() !== ')') throw new Error('expected )');
      return v;
    }
    if (t === '-') return -parsePrimary();
    if (t === 'pi') return Math.PI;
    if (t === 'e') return Math.E;
    if (MATH_FNS[t]) {
      if (consume() !== '(') throw new Error(`expected ( after ${t}`);
      const arg = parseAdd();
      if (consume() !== ')') throw new Error(`expected ) after ${t} arg`);
      return MATH_FNS[t](arg);
    }
    if (t === 'pow') {
      if (consume() !== '(') throw new Error('expected ( after pow');
      const base = parseAdd();
      if (consume() !== ',') throw new Error('expected , in pow');
      const exp = parseAdd();
      if (consume() !== ')') throw new Error('expected ) after pow args');
      return Math.pow(base, exp);
    }
    const n = Number(t);
    if (isNaN(n)) throw new Error(`unexpected token: ${t}`);
    return n;
  }

  function parseMul(): number {
    let v = parsePrimary();
    while (peek() === '*' || peek() === '/') {
      const op = consume();
      v = op === '*' ? v * parsePrimary() : v / parsePrimary();
    }
    return v;
  }

  function parseAdd(): number {
    let v = parseMul();
    while (peek() === '+' || peek() === '-') {
      const op = consume();
      v = op === '+' ? v + parseMul() : v - parseMul();
    }
    return v;
  }

  const result = parseAdd();
  if (pos < tokens.length) throw new Error(`unexpected: ${tokens[pos]}`);
  return result;
}

function runDemoTool(name: string, args: Record<string, unknown>): McpToolResult {
  switch (name) {
    case 'echo': {
      const repeat = Math.min(5, Math.max(1, Number(args['repeat'] ?? 1)));
      const lines = Array.from({ length: repeat }, () => args['message']);
      return {
        content: [{
          type: 'text',
          text: JSON.stringify({
            echo: repeat === 1 ? args['message'] : lines,
            timestamp: new Date().toISOString(),
            server: 'MCP Inspector Demo',
          }, null, 2),
        }],
      };
    }
    case 'get_weather': {
      const city = String(args['city'] ?? 'Berlin');
      const isFahrenheit = args['units'] === 'fahrenheit';
      const tempC = Math.round(5 + Math.random() * 25);
      const temp = isFahrenheit ? Math.round(tempC * 9 / 5 + 32) : tempC;
      const conditions = ['sunny', 'partly cloudy', 'cloudy', 'light rain', 'overcast'];
      return {
        content: [{
          type: 'text',
          text: JSON.stringify({
            city,
            temperature: `${temp}°${isFahrenheit ? 'F' : 'C'}`,
            condition: conditions[Math.floor(Math.random() * conditions.length)],
            humidity: `${Math.round(40 + Math.random() * 50)}%`,
            windSpeed: `${Math.round(5 + Math.random() * 30)} km/h`,
            uvIndex: Math.round(1 + Math.random() * 7),
            forecast: ['Tomorrow: similar conditions', 'Thursday: rain likely', 'Weekend: clearing up'],
            source: 'Demo Server (simulated data)',
          }, null, 2),
        }],
      };
    }
    case 'generate_uuid': {
      const count = Math.min(10, Math.max(1, Number(args['count'] ?? 1)));
      const uuids = Array.from({ length: count }, () => randomUuid());
      return {
        content: [{ type: 'text', text: count === 1 ? uuids[0] : JSON.stringify(uuids, null, 2) }],
      };
    }
    case 'base64': {
      const text = String(args['text'] ?? '');
      if (args['action'] === 'decode') {
        try {
          return { content: [{ type: 'text', text: atob(text) }] };
        } catch {
          return { content: [{ type: 'text', text: 'Error: invalid Base64 input' }] };
        }
      }
      return { content: [{ type: 'text', text: btoa(unescape(encodeURIComponent(text))) }] };
    }
    case 'search_repos': {
      const query = String(args['query'] ?? '').toLowerCase();
      const limit = Math.min(10, Math.max(1, Number(args['limit'] ?? 5)));
      const results = FAKE_REPO_NAMES
        .filter(([name, , , desc]) =>
          String(name).toLowerCase().includes(query) ||
          String(desc).toLowerCase().includes(query) ||
          query.length < 3
        )
        .slice(0, limit)
        .map(([name, stars, lang, desc]) => ({
          name, stars, language: lang, description: desc,
          url: `https://github.com/${name}`,
        }));
      return { content: [{ type: 'text', text: JSON.stringify(results, null, 2) }] };
    }
    case 'calculate': {
      const expr = String(args['expression'] ?? '');
      try {
        const result = safeCalc(expr);
        return { content: [{ type: 'text', text: `${expr} = ${result}` }] };
      } catch (err: unknown) {
        return { content: [{ type: 'text', text: `Error: could not evaluate "${expr}"` }] };
      }
    }
    default:
      return { content: [{ type: 'text', text: `Tool "${name}" not found in demo server` }] };
  }
}

// ─── Service ─────────────────────────────────────────────────

@Injectable({ providedIn: 'root' })
export class InspectorService {
  private mcp = inject(InspectorClientService);
  private historyCounter = 0;
  private initialSelectionApplied = false;

  private readonly _params = new URLSearchParams(window.location.search);
  readonly initialUrl = this._params.get('url') ?? '';
  readonly initialTool = this._params.get('tool') ?? '';
  readonly initialArgs: Record<string, unknown> = (() => {
    try { return JSON.parse(this._params.get('args') ?? 'null') ?? {}; }
    catch { return {}; }
  })();
  readonly shouldAutoConnect = !!this.initialUrl;

  readonly connectionState = this.mcp.connectionState;
  readonly connectionError = this.mcp.connectionError;
  readonly isDemoMode = signal(false);
  readonly isConnected = computed(() => this.isDemoMode() || this.mcp.connectionState() === 'connected');
  readonly isConnecting = computed(() => !this.isDemoMode() && this.mcp.connectionState() === 'connecting');

  readonly serverUrl = signal(this.initialUrl || 'http://localhost:3001/mcp');
  readonly transport = signal<'streamable-http' | 'http-sse'>('streamable-http');
  readonly serverInfo = signal<McpServerInfo | null>(null);

  readonly tools = signal<McpTool[]>([]);
  readonly resources = signal<McpResource[]>([]);
  readonly prompts = signal<McpPrompt[]>([]);
  readonly selectedTool = signal<McpTool | null>(null);
  readonly selectedArgs = signal<Record<string, unknown> | null>(null);

  readonly isLoading = signal(false);
  readonly lastResponse = signal<McpToolResult | null>(null);
  readonly previousResponse = signal<McpToolResult | null>(null);
  readonly lastError = signal<string | null>(null);
  readonly lastDuration = signal<number | null>(null);
  readonly lastTimestamp = signal<Date | null>(null);
  readonly lastWire = signal<WireLog | null>(null);

  readonly history = signal<CallHistoryEntry[]>([]);
  readonly serverHistory = signal<string[]>(readServerHistory());
  readonly envVars = signal<EnvVar[]>(readEnvVars());
  readonly collections = signal<SavedCollection[]>(readCollections());
  readonly favorites = signal<string[]>(readFavorites());
  readonly pingMs = signal<number | null>(null);
  readonly isPinging = signal(false);
  readonly isBatchRunning = signal(false);
  readonly batchProgress = signal(0);
  readonly batchTotal = signal(0);
  readonly batchResult = signal<BatchResult | null>(null);

  connectDemo(): void {
    this.mcp.disconnect();
    this.tools.set(DEMO_TOOLS);
    this.resources.set([]);
    this.prompts.set([]);
    this.selectedTool.set(null);
    this.selectedArgs.set(null);
    this.lastResponse.set(null);
    this.lastError.set(null);
    this.lastWire.set(null);
    this.serverInfo.set({ name: 'Demo Server', version: '1.0' } as McpServerInfo);
    this.isDemoMode.set(true);
    this.pingMs.set(Math.round(10 + Math.random() * 30));
    this.serverUrl.set('demo://localhost');
  }

  connect(url: string, transport: 'streamable-http' | 'http-sse'): void {
    this.isDemoMode.set(false);
    this.serverUrl.set(url);
    this.transport.set(transport);
    this.tools.set([]);
    this.resources.set([]);
    this.prompts.set([]);
    this.selectedTool.set(null);
    this.selectedArgs.set(null);
    this.lastResponse.set(null);
    this.lastError.set(null);
    this.lastWire.set(null);
    this.serverInfo.set(null);

    this.mcp.connectTo(url, transport).subscribe({
      next: () => {
        this.serverInfo.set(this.mcp.serverInfo);
        this.saveServerHistory(url);
        this.updateUrlParams(url, '');
        this.loadAll();
      },
      error: (e: Error) => {
        const msg = e?.message ?? 'Connection failed';
        const hint = msg.toLowerCase().includes('cors') || msg.toLowerCase().includes('failed to fetch') || msg.toLowerCase().includes('network')
          ? `${msg} — Tip: add Access-Control-Allow-Origin: * to your server headers (Express: app.use(cors()))`
          : msg;
        this.lastError.set(hint);
      },
    });
  }

  disconnect(): void {
    if (this.isDemoMode()) {
      this.isDemoMode.set(false);
    } else {
      this.mcp.disconnect();
    }
    this.tools.set([]);
    this.resources.set([]);
    this.prompts.set([]);
    this.selectedTool.set(null);
    this.selectedArgs.set(null);
    this.serverInfo.set(null);
    this.pingMs.set(null);
    this.updateUrlParams('', '');
  }

  ping(): void {
    if (this.isDemoMode()) {
      this.isPinging.set(true);
      setTimeout(() => {
        this.pingMs.set(Math.round(10 + Math.random() * 30));
        this.isPinging.set(false);
      }, 100 + Math.random() * 100);
      return;
    }
    if (this.isPinging()) return;
    this.isPinging.set(true);
    const start = Date.now();
    this.mcp.listTools().subscribe({
      next: () => {
        this.pingMs.set(Date.now() - start);
        this.isPinging.set(false);
      },
      error: () => {
        this.pingMs.set(null);
        this.isPinging.set(false);
      },
    });
  }

  selectTool(tool: McpTool): void {
    this.selectedTool.set(tool);
    this.selectedArgs.set(null);
    this.lastResponse.set(null);
    this.lastError.set(null);
    this.lastDuration.set(null);
    this.lastWire.set(null);
    if (!this.isDemoMode()) this.updateUrlParams(this.serverUrl(), tool.name);
  }

  runTool(name: string, args: Record<string, unknown>): void {
    if (this.isLoading() || this.isBatchRunning()) return;
    if (!this.isDemoMode()) this.updateUrlParams(this.serverUrl(), name, args);
    if (this.isDemoMode()) {
      this.runDemoTool(name, args);
      return;
    }

    const start = Date.now();
    this.isLoading.set(true);
    this.lastError.set(null);
    this.previousResponse.set(this.lastResponse());
    this.lastResponse.set(null);
    this.lastWire.set(null);

    this.mcp.wire.set(null);
    this.mcp.callTool(name, args).subscribe({
      next: (result) => {
        const duration = Date.now() - start;
        const wire = this.mcp.wire();
        this.lastResponse.set(result);
        this.lastDuration.set(duration);
        this.lastTimestamp.set(new Date());
        this.lastWire.set(wire);
        this.addHistory(name, args, result, null, duration, wire);
      },
      error: (e: Error) => {
        const duration = Date.now() - start;
        const wire = this.mcp.wire();
        this.lastError.set(e.message);
        this.lastDuration.set(duration);
        this.lastTimestamp.set(new Date());
        this.lastWire.set(wire);
        this.addHistory(name, args, null, e.message, duration, wire);
        this.isLoading.set(false);
      },
      complete: () => this.isLoading.set(false),
    });
  }

  private runDemoTool(name: string, args: Record<string, unknown>): void {
    const start = Date.now();
    this.isLoading.set(true);
    this.lastError.set(null);
    this.previousResponse.set(this.lastResponse());
    this.lastResponse.set(null);
    this.lastWire.set(null);

    const wireRequest = {
      jsonrpc: '2.0', id: this.historyCounter + 1,
      method: 'tools/call',
      params: { name, arguments: args },
    };

    const delay = 20 + Math.random() * 60;
    setTimeout(() => {
      const duration = Date.now() - start;
      const result = runDemoTool(name, args);
      const wire: WireLog = {
        request: wireRequest,
        response: { jsonrpc: '2.0', id: wireRequest.id, result },
      };
      this.lastResponse.set(result);
      this.lastDuration.set(duration);
      this.lastTimestamp.set(new Date());
      this.lastWire.set(wire);
      this.addHistory(name, args, result, null, duration, wire);
      this.isLoading.set(false);
    }, delay);
  }

  replayHistoryEntry(entry: CallHistoryEntry): void {
    const tool = this.tools().find((t) => t.name === entry.toolName);
    if (tool) this.selectTool(tool);
    this.runTool(entry.toolName, entry.args);
  }

  generateCurl(toolName: string, args: Record<string, unknown>): string {
    const url = this.serverUrl();
    const body = JSON.stringify({
      jsonrpc: '2.0', id: 1,
      method: 'tools/call',
      params: { name: toolName, arguments: args },
    }, null, 2);
    return `curl -X POST '${url}' \\\n  -H 'Content-Type: application/json' \\\n  -H 'Accept: application/json, text/event-stream' \\\n  -d '${body.replace(/'/g, "'\\''")}'`;
  }

  getShareUrl(toolName?: string): string {
    const params = new URLSearchParams({ url: this.serverUrl() });
    if (toolName) params.set('tool', toolName);
    const current = new URLSearchParams(location.search);
    if (current.get('url') === this.serverUrl() && current.get('tool') === toolName) {
      const args = current.get('args');
      if (args) params.set('args', args);
    }
    return location.origin + location.pathname + '?' + params.toString();
  }

  resolveEnvVars(json: string): string {
    const vars = this.envVars();
    if (!vars.length) return json;
    return vars.reduce((s, v) => s.replaceAll(`{{${v.key}}}`, v.value), json);
  }

  setEnvVars(vars: EnvVar[]): void {
    this.envVars.set(vars);
    try { localStorage.setItem(ENV_KEY, JSON.stringify(vars)); } catch {}
  }

  saveCollection(name: string, toolName: string, args: Record<string, unknown>): void {
    const entry: SavedCollection = {
      id: Date.now().toString(),
      name: name.trim() || toolName,
      toolName,
      args,
      serverUrl: this.serverUrl(),
      savedAt: new Date().toISOString(),
    };
    const updated = [entry, ...this.collections()].slice(0, 50);
    this.collections.set(updated);
    try { localStorage.setItem(COLL_KEY, JSON.stringify(updated)); } catch {}
  }

  deleteCollection(id: string): void {
    const updated = this.collections().filter((c) => c.id !== id);
    this.collections.set(updated);
    try { localStorage.setItem(COLL_KEY, JSON.stringify(updated)); } catch {}
  }

  loadCollection(entry: SavedCollection): string | null {
    if (entry.serverUrl !== this.serverUrl()) {
      return `Connect to ${entry.serverUrl} to load this saved call`;
    }
    const tool = this.tools().find((t) => t.name === entry.toolName);
    if (!tool) {
      return `Tool ${entry.toolName} is not available on this server`;
    }
    this.selectTool(tool);
    this.selectedArgs.set({ ...entry.args });
    return null;
  }

  importCollections(collections: SavedCollection[]): void {
    this.collections.set(collections);
    try { localStorage.setItem(COLL_KEY, JSON.stringify(collections)); } catch {}
  }

  clearHistory(): void {
    this.history.set([]);
  }

  toggleFavorite(name: string): void {
    const list = this.favorites().includes(name)
      ? this.favorites().filter((n) => n !== name)
      : [...this.favorites(), name];
    this.favorites.set(list);
    try { localStorage.setItem(FAV_KEY, JSON.stringify(list)); } catch {}
  }

  runToolBatch(name: string, args: Record<string, unknown>, n: number): void {
    if (this.isLoading() || this.isBatchRunning()) return;
    this.isBatchRunning.set(true);
    this.batchProgress.set(0);
    this.batchTotal.set(n);
    this.batchResult.set(null);
    const durations: number[] = [];
    let success = 0, errors = 0;

    const runNext = (i: number): void => {
      if (i >= n) {
        if (durations.length === 0) {
          this.batchResult.set(null);
        } else {
          const avg = Math.round(durations.reduce((a, b) => a + b, 0) / durations.length);
          this.batchResult.set({
            total: n, success, errors, durations,
            avgMs: avg,
            minMs: Math.min(...durations),
            maxMs: Math.max(...durations),
          });
        }
        this.isBatchRunning.set(false);
        return;
      }
      const start = Date.now();
      if (this.isDemoMode()) {
        const delay = 20 + Math.random() * 60;
        setTimeout(() => {
          try { runDemoTool(name, args); success++; } catch { errors++; }
          durations.push(Date.now() - start);
          this.batchProgress.set(i + 1);
          runNext(i + 1);
        }, delay);
        return;
      }
      this.mcp.callTool(name, args).subscribe({
        next: () => { success++; durations.push(Date.now() - start); this.batchProgress.set(i + 1); runNext(i + 1); },
        error: () => { errors++; durations.push(Date.now() - start); this.batchProgress.set(i + 1); runNext(i + 1); },
      });
    };
    runNext(0);
  }

  private loadAll(): void {
    this.mcp.listTools().subscribe({
      next: (t) => {
        this.tools.set(t);
        if (!this.initialSelectionApplied && this.initialTool && this.serverUrl() === this.initialUrl) {
          this.initialSelectionApplied = true;
          const match = t.find((tool) => tool.name === this.initialTool);
          if (match) {
            this.selectTool(match);
            if (Object.keys(this.initialArgs).length) this.selectedArgs.set({ ...this.initialArgs });
          }
        }
      },
      error: () => {},
    });
    this.mcp.listResources().subscribe({ next: (r) => this.resources.set(r), error: () => {} });
    this.mcp.listPrompts().subscribe({ next: (p) => this.prompts.set(p), error: () => {} });
  }

  private saveServerHistory(url: string): void {
    const updated = [url, ...this.serverHistory().filter((u) => u !== url)].slice(0, MAX_SERVER_HISTORY);
    this.serverHistory.set(updated);
    try { localStorage.setItem(HISTORY_KEY, JSON.stringify(updated)); } catch {}
  }

  private updateUrlParams(url: string, toolName: string, args?: Record<string, unknown>): void {
    const params = new URLSearchParams();
    if (url) params.set('url', url);
    if (toolName) params.set('tool', toolName);
    if (args && Object.keys(args).length) params.set('args', JSON.stringify(args));
    history.replaceState(null, '', params.toString() ? '?' + params.toString() : location.pathname);
  }

  private addHistory(
    toolName: string, args: Record<string, unknown>,
    result: McpToolResult | null, error: string | null,
    durationMs: number, wire: WireLog | null,
  ): void {
    const entry: CallHistoryEntry = {
      id: ++this.historyCounter, toolName, args, result, error, durationMs,
      timestamp: new Date(), wire,
    };
    this.history.update((h) => [entry, ...h].slice(0, 20));
  }
}
