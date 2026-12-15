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
}

@Injectable({ providedIn: 'root' })
export class InspectorService {
  private mcp = inject(McpClientService);
  private historyCounter = 0;

  readonly connectionState = this.mcp.connectionState;
  readonly connectionError = this.mcp.connectionError;
  readonly isConnected = computed(() => this.mcp.connectionState() === 'connected');
  readonly isConnecting = computed(() => this.mcp.connectionState() === 'connecting');

  readonly serverUrl = signal('http://localhost:3001/mcp');
  readonly transport = signal<'streamable-http' | 'http-sse'>('streamable-http');
  readonly serverInfo = signal<McpServerInfo | null>(null);

  readonly tools = signal<McpTool[]>([]);
  readonly resources = signal<McpResource[]>([]);
  readonly prompts = signal<McpPrompt[]>([]);
  readonly selectedTool = signal<McpTool | null>(null);

  readonly isLoading = signal(false);
  readonly lastResponse = signal<McpToolResult | null>(null);
  readonly lastError = signal<string | null>(null);
  readonly lastDuration = signal<number | null>(null);
  readonly history = signal<CallHistoryEntry[]>([]);

  connect(url: string, transport: 'streamable-http' | 'http-sse'): void {
    this.serverUrl.set(url);
    this.transport.set(transport);
    this.tools.set([]);
    this.resources.set([]);
    this.prompts.set([]);
    this.selectedTool.set(null);
    this.lastResponse.set(null);
    this.lastError.set(null);
    this.serverInfo.set(null);

    this.mcp.connectTo(url, transport).subscribe({
      next: () => {
        this.serverInfo.set(this.mcp.serverInfo);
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
  }

  selectTool(tool: McpTool): void {
    this.selectedTool.set(tool);
    this.lastResponse.set(null);
    this.lastError.set(null);
    this.lastDuration.set(null);
  }

  runTool(name: string, args: Record<string, unknown>): void {
    const start = Date.now();
    this.isLoading.set(true);
    this.lastError.set(null);
    this.lastResponse.set(null);

    this.mcp.callTool(name, args).subscribe({
      next: (result) => {
        const duration = Date.now() - start;
        this.lastResponse.set(result);
        this.lastDuration.set(duration);
        this.addHistory(name, args, result, null, duration);
      },
      error: (e: Error) => {
        const duration = Date.now() - start;
        this.lastError.set(e.message);
        this.lastDuration.set(duration);
        this.addHistory(name, args, null, e.message, duration);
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

  private loadAll(): void {
    this.mcp.listTools().subscribe({ next: (t) => this.tools.set(t), error: () => {} });
    this.mcp.listResources().subscribe({ next: (r) => this.resources.set(r), error: () => {} });
    this.mcp.listPrompts().subscribe({ next: (p) => this.prompts.set(p), error: () => {} });
  }

  private addHistory(
    toolName: string,
    args: Record<string, unknown>,
    result: McpToolResult | null,
    error: string | null,
    durationMs: number,
  ): void {
    const entry: CallHistoryEntry = {
      id: ++this.historyCounter,
      toolName,
      args,
      result,
      error,
      durationMs,
      timestamp: new Date(),
    };
    this.history.update((h) => [entry, ...h].slice(0, 20));
  }
}
