import { Injectable, signal } from '@angular/core';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { SSEClientTransport } from '@modelcontextprotocol/sdk/client/sse.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { Transport, TransportSendOptions } from '@modelcontextprotocol/sdk/shared/transport.js';
import { JSONRPCMessage, MessageExtraInfo, RequestId } from '@modelcontextprotocol/sdk/types.js';
import { McpPrompt, McpResource, McpServerInfo, McpTool, McpToolResult } from '@niklascoding/ngx-mcp';
import { Observable, from } from 'rxjs';

export interface WireLog {
  request: unknown;
  response: unknown;
}

class LoggingTransport implements Transport {
  onclose?: () => void;
  onerror?: (error: Error) => void;
  onmessage?: <T extends JSONRPCMessage>(message: T, extra?: MessageExtraInfo) => void;
  private readonly pending = new Map<RequestId, JSONRPCMessage>();

  constructor(private readonly transport: Transport, private readonly onWire: (wire: WireLog) => void) {}

  get sessionId(): string | undefined { return this.transport.sessionId; }

  setProtocolVersion(version: string): void { this.transport.setProtocolVersion?.(version); }

  start(): Promise<void> {
    this.transport.onclose = () => this.onclose?.();
    this.transport.onerror = (error) => this.onerror?.(error);
    this.transport.onmessage = (message, extra) => {
      if ('id' in message && message.id !== undefined && !('method' in message)) {
        const request = this.pending.get(message.id);
        if (request) {
          this.pending.delete(message.id);
          this.onWire({ request, response: message });
        }
      }
      this.onmessage?.(message, extra);
    };
    return this.transport.start();
  }

  async send(message: JSONRPCMessage, options?: TransportSendOptions): Promise<void> {
    if ('method' in message && message.method === 'tools/call' && 'id' in message) {
      this.pending.set(message.id, message);
    }
    try {
      await this.transport.send(message, options);
    } catch (error) {
      if ('id' in message && message.id !== undefined) this.pending.delete(message.id);
      throw error;
    }
  }

  close(): Promise<void> {
    this.pending.clear();
    return this.transport.close();
  }
}

@Injectable({ providedIn: 'root' })
export class InspectorClientService {
  readonly connectionState = signal<'disconnected' | 'connecting' | 'connected' | 'error'>('disconnected');
  readonly connectionError = signal<string | null>(null);
  readonly wire = signal<WireLog | null>(null);
  private client: Client | null = null;
  private generation = 0;

  get serverInfo(): McpServerInfo | null {
    const info = this.client?.getServerVersion();
    return info ? { name: info.name, version: info.version } : null;
  }

  connectTo(url: string, kind: 'streamable-http' | 'http-sse'): Observable<void> {
    this.disconnect();
    const generation = this.generation;
    this.connectionState.set('connecting');
    this.connectionError.set(null);
    return from(this.open(url, kind, generation));
  }

  private async open(url: string, kind: 'streamable-http' | 'http-sse', generation: number): Promise<void> {
    let client: Client | null = null;
    try {
      const endpoint = new URL(url);
      const transport = kind === 'streamable-http'
        ? new StreamableHTTPClientTransport(endpoint)
        : new SSEClientTransport(endpoint);
      const logging = new LoggingTransport(transport, (wire) => {
        if (generation === this.generation) this.wire.set(wire);
      });
      client = new Client({ name: 'mcp-inspector', version: '1.0.0' }, { capabilities: {} });
      this.client = client;
      client.onclose = () => {
        if (generation === this.generation && this.client === client) {
          this.client = null;
          this.connectionState.set('disconnected');
        }
      };
      await client.connect(logging);
      if (generation !== this.generation) {
        await client.close();
        throw new Error('Connection cancelled');
      }
      this.connectionState.set('connected');
    } catch (error) {
      if (generation === this.generation) {
        this.client = null;
        this.connectionState.set('error');
        this.connectionError.set(error instanceof Error ? error.message : String(error));
      }
      await client?.close().catch(() => {});
      throw error;
    }
  }

  disconnect(): void {
    this.generation++;
    const client = this.client;
    this.client = null;
    this.wire.set(null);
    this.connectionState.set('disconnected');
    if (client) void client.close().catch(() => {});
  }

  private connectedClient(): Client {
    if (!this.client || this.connectionState() !== 'connected') throw new Error('Server is not connected');
    return this.client;
  }

  listTools(): Observable<McpTool[]> {
    return from(this.connectedClient().listTools().then((result) => result.tools as McpTool[]));
  }

  listResources(): Observable<McpResource[]> {
    return from(this.connectedClient().listResources().then((result) => result.resources as McpResource[]));
  }

  listPrompts(): Observable<McpPrompt[]> {
    return from(this.connectedClient().listPrompts().then((result) => result.prompts as McpPrompt[]));
  }

  callTool(name: string, args: Record<string, unknown>): Observable<McpToolResult> {
    return from(this.connectedClient().callTool({ name, arguments: args }).then((result) => result as McpToolResult));
  }
}
