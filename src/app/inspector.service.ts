import { Injectable, computed, inject, signal } from '@angular/core';
import {
  McpClientService,
  McpConnectionState,
  McpTool,
  McpResource,
  McpPrompt,
  McpToolResult,
  McpServerInfo,
} from '@niklascoding/ngx-mcp';

export interface CallHistoryEntry {
  id: number;
  toolName: string;
  args: Record<string, unknown>;
  result: McpToolResult | null;
  error: string | null;
  durationMs: number;
  timestamp: Date;
  wire: WireLog;
}

export interface WireLog {
  request: unknown;
  response: unknown;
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

@Injectable({ providedIn: 'root' })
export class InspectorService {
  private mcp = inject(McpClientService);
  private historyCounter = 0;

  private readonly _params = new URLSearchParams(window.location.search);
  readonly initialUrl = this._params.get('url') ?? '';
  readonly initialTool = this._params.get('tool') ?? '';
  readonly shouldAutoConnect = !!this.initialUrl;

  readonly connectionState = this.mcp.connectionState;
  readonly connectionError = this.mcp.connectionError;
  readonly isConnected = computed(() => this.mcp.connectionState() === 'connected');
  readonly isConnecting = computed(() => this.mcp.connectionState() === 'connecting');

  readonly serverUrl = signal(this.initialUrl || 'http://localhost:3001/mcp');
  readonly transport = signal<'streamable-http' | 'http-sse'>('streamable-http');
  readonly serverInfo = signal<McpServerInfo | null>(null);

  readonly tools = signal<McpTool[]>([]);
  readonly resources = signal<McpResource[]>([]);
  readonly prompts = signal<McpPrompt[]>([]);
  readonly selectedTool = signal<McpTool | null>(null);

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
  readonly pingMs = signal<number | null>(null);
  readonly isPinging = signal(false);

  connect(url: string, transport: 'streamable-http' | 'http-sse'): void {
    this.serverUrl.set(url);
    this.transport.set(transport);
    this.tools.set([]);
    this.resources.set([]);
    this.prompts.set([]);
    this.selectedTool.set(null);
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
      error: () => {},
    });
  }

  disconnect(): void {
    this.mcp.disconnect();
    this.tools.set([]);
    this.resources.set([]);
    this.prompts.set([]);
    this.selectedTool.set(null);
    this.serverInfo.set(null);
    this.pingMs.set(null);
    this.updateUrlParams('', '');
  }

  ping(): void {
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
    this.lastResponse.set(null);
    this.lastError.set(null);
    this.lastDuration.set(null);
    this.lastWire.set(null);
    this.updateUrlParams(this.serverUrl(), tool.name);
  }

  runTool(name: string, args: Record<string, unknown>): void {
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

    this.mcp.callTool(name, args).subscribe({
      next: (result) => {
        const duration = Date.now() - start;
        const wireResponse = { jsonrpc: '2.0', id: wireRequest.id, result };
        const wire: WireLog = { request: wireRequest, response: wireResponse };
        this.lastResponse.set(result);
        this.lastDuration.set(duration);
        this.lastTimestamp.set(new Date());
        this.lastWire.set(wire);
        this.addHistory(name, args, result, null, duration, wire);
      },
      error: (e: Error) => {
        const duration = Date.now() - start;
        const wireResponse = { jsonrpc: '2.0', id: wireRequest.id, error: { code: -32000, message: e.message } };
        const wire: WireLog = { request: wireRequest, response: wireResponse };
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

  loadCollection(entry: SavedCollection): void {
    const tool = this.tools().find((t) => t.name === entry.toolName);
    if (tool) this.selectTool(tool);
  }

  private loadAll(): void {
    this.mcp.listTools().subscribe({
      next: (t) => {
        this.tools.set(t);
        if (this.initialTool) {
          const match = t.find((tool) => tool.name === this.initialTool);
          if (match) this.selectTool(match);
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

  private updateUrlParams(url: string, toolName: string): void {
    const params = new URLSearchParams();
    if (url) params.set('url', url);
    if (toolName) params.set('tool', toolName);
    history.replaceState(null, '', params.toString() ? '?' + params.toString() : location.pathname);
  }

  private addHistory(
    toolName: string, args: Record<string, unknown>,
    result: McpToolResult | null, error: string | null,
    durationMs: number, wire: WireLog,
  ): void {
    const entry: CallHistoryEntry = {
      id: ++this.historyCounter, toolName, args, result, error, durationMs,
      timestamp: new Date(), wire,
    };
    this.history.update((h) => [entry, ...h].slice(0, 20));
  }
}
