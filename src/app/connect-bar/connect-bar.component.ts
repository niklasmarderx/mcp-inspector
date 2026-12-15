import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { InspectorService } from '../inspector.service';

const DEMO_SERVERS = [
  { label: 'toolbelt', url: 'http://localhost:3001/mcp' },
  { label: 'Spring Boot MCP', url: 'http://localhost:8080/mcp' },
  { label: 'localhost:4000', url: 'http://localhost:4000/mcp' },
];

@Component({
  selector: 'app-connect-bar',
  standalone: true,
  imports: [FormsModule],
  host: { style: 'display: flex; flex: 1; min-width: 0;' },
  template: `
    <div class="connect-bar">
      <div class="url-row">
        <div class="url-wrap">
          <input
            class="url-input"
            type="text"
            [ngModel]="url()"
            (ngModelChange)="url.set($event)"
            placeholder="http://localhost:3001/mcp"
            (keydown.enter)="onConnect()"
            (focus)="showDropdown.set(true)"
            [disabled]="isConnecting()"
          />
          <button
            class="url-arrow btn-ghost"
            (click)="showDropdown.set(!showDropdown())"
            title="Recent & presets"
          >▾</button>

          @if (showDropdown()) {
            <div class="url-dropdown" (click)="$event.stopPropagation()">
              @if (serverHistory().length) {
                <div class="dropdown-section">Recent</div>
                @for (h of serverHistory(); track h) {
                  <button class="dropdown-item mono" (click)="pickUrl(h)">{{ h }}</button>
                }
                <div class="dropdown-sep"></div>
              }
              <div class="dropdown-section">Quick connect</div>
              @for (s of demoServers; track s.url) {
                <button class="dropdown-item" (click)="pickUrl(s.url)">
                  <span>{{ s.label }}</span>
                  <span class="dropdown-url mono">{{ s.url }}</span>
                </button>
              }
            </div>
          }
        </div>

        <select
          class="transport-select"
          [ngModel]="transport()"
          (ngModelChange)="transport.set($event)"
          [disabled]="isConnecting()"
        >
          <option value="streamable-http">Streamable HTTP</option>
          <option value="http-sse">SSE</option>
        </select>

        <button
          class="btn-primary connect-btn"
          (click)="onConnect()"
          [disabled]="isConnecting() || !url()"
        >
          @if (isConnecting()) { Connecting… }
          @else if (isConnected()) { Disconnect }
          @else { Connect }
        </button>

        <!-- Ping indicator -->
        @if (isConnected()) {
          <button class="ping-btn btn-ghost" (click)="doPing()" [disabled]="isPinging()" title="Measure server latency">
            <span class="ping-dot" [class]="pingClass()"></span>
            @if (isPinging()) { … }
            @else if (pingMs() !== null) { {{ pingMs() }}ms }
            @else { Ping }
          </button>
        }

        <!-- Share button -->
        @if (isConnected()) {
          <button class="btn-ghost share-btn" (click)="share()" [title]="shareLabel()">
            @if (sharedCopied()) { ✓ Copied } @else { 🔗 Share }
          </button>
        }
      </div>

      @if (serverInfo()) {
        <div class="server-info">
          <span class="status-dot connected"></span>
          <span class="server-name mono">{{ serverInfo()!.name }}</span>
          <span class="server-version">v{{ serverInfo()!.version }}</span>
        </div>
      }
      @if (connectionError()) {
        <div class="conn-error">{{ connectionError() }}</div>
      }
    </div>
  `,
  styles: [`
    .connect-bar { display: flex; align-items: center; gap: 10px; flex: 1; }
    .url-row { display: flex; align-items: center; gap: 6px; flex: 1; }
    .url-wrap { position: relative; flex: 1; display: flex; min-width: 220px; }
    .url-input {
      flex: 1; padding: 6px 32px 6px 10px; height: 32px;
      font-family: var(--mono); font-size: 12px;
      background: #2a2a2e; border: 1px solid #4a4a55; color: #e2e2e8; border-radius: 4px 0 0 4px;
    }
    .url-input:focus { border-color: #7c6af7; outline: none; }
    .url-arrow {
      height: 32px; width: 28px; border: 1px solid #4a4a55; border-left: none;
      border-radius: 0 4px 4px 0; background: #2a2a2e; color: var(--text-muted);
      font-size: 14px; cursor: pointer; flex-shrink: 0;
      display: flex; align-items: center; justify-content: center;
    }
    .url-arrow:hover { background: #333; color: var(--text); }
    .url-dropdown {
      position: absolute; top: calc(100% + 4px); left: 0; right: 0;
      background: #2a2a2e; border: 1px solid var(--border); border-radius: var(--radius);
      z-index: 100; box-shadow: 0 8px 24px rgba(0,0,0,0.4); overflow: hidden; min-width: 320px;
    }
    .dropdown-section {
      font-size: 10px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase;
      color: var(--text-muted); padding: 8px 12px 4px;
    }
    .dropdown-sep { border-top: 1px solid var(--border); margin: 6px 0; }
    .dropdown-item {
      display: flex; align-items: center; justify-content: space-between;
      width: 100%; padding: 7px 12px; font-size: 12px; color: var(--text);
      background: transparent; text-align: left; gap: 8px; transition: background 0.1s;
    }
    .dropdown-item:hover { background: var(--bg-hover); }
    .dropdown-url { color: var(--text-muted); font-size: 11px; }
    .transport-select {
      padding: 5px 8px; height: 32px; font-size: 12px; cursor: pointer;
      background: #2a2a2e; border: 1px solid #4a4a55; color: #a0a0aa; border-radius: 4px;
    }
    .connect-btn { height: 32px; white-space: nowrap; min-width: 90px; }
    .share-btn { height: 32px; padding: 0 10px; font-size: 12px; white-space: nowrap; }
    .ping-btn {
      height: 32px; padding: 0 10px; font-size: 11px; white-space: nowrap;
      display: flex; align-items: center; gap: 5px; font-family: var(--mono);
    }
    .ping-dot {
      width: 7px; height: 7px; border-radius: 50%; background: var(--text-muted);
      flex-shrink: 0; transition: background 0.3s;
    }
    .ping-dot.good { background: var(--success); box-shadow: 0 0 5px rgba(74,222,128,0.5); }
    .ping-dot.ok { background: #f8b878; box-shadow: 0 0 5px rgba(248,184,120,0.4); }
    .ping-dot.slow { background: var(--error); box-shadow: 0 0 5px rgba(248,113,113,0.4); }
    .ping-dot.pinging { animation: pulse 0.8s ease-in-out infinite; }
    @keyframes pulse { 0%,100% { opacity: 1; } 50% { opacity: 0.3; } }
    .server-info {
      display: flex; align-items: center; gap: 6px; white-space: nowrap;
      padding: 0 8px; border-left: 1px solid var(--border);
    }
    .server-name { color: var(--text); }
    .server-version { color: var(--text-muted); font-size: 11px; }
    .conn-error { color: var(--error); font-size: 12px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 300px; }
  `],
})
export class ConnectBarComponent {
  private inspector = inject(InspectorService);

  readonly url = signal(this.inspector.serverUrl());
  readonly transport = signal<'streamable-http' | 'http-sse'>('streamable-http');
  readonly isConnected = this.inspector.isConnected;
  readonly isConnecting = this.inspector.isConnecting;
  readonly serverInfo = this.inspector.serverInfo;
  readonly connectionError = this.inspector.connectionError;
  readonly serverHistory = this.inspector.serverHistory;
  readonly showDropdown = signal(false);
  readonly sharedCopied = signal(false);
  readonly demoServers = DEMO_SERVERS;
  readonly pingMs = this.inspector.pingMs;
  readonly isPinging = this.inspector.isPinging;

  readonly pingClass = computed(() => {
    const ms = this.pingMs();
    if (this.isPinging()) return 'pinging';
    if (ms === null) return '';
    if (ms < 100) return 'good';
    if (ms < 300) return 'ok';
    return 'slow';
  });

  readonly shareLabel = computed(() => {
    const tool = this.inspector.selectedTool();
    return tool ? `Share link to ${tool.name}` : 'Copy share link';
  });

  constructor() {
    if (this.inspector.shouldAutoConnect) {
      setTimeout(() => this.onConnect(), 100);
    }
    document.addEventListener('click', () => this.showDropdown.set(false));
  }

  pickUrl(url: string): void {
    this.url.set(url);
    this.showDropdown.set(false);
  }

  onConnect(): void {
    if (this.isConnected()) {
      this.inspector.disconnect();
    } else {
      this.inspector.connect(this.url(), this.transport());
      // auto-ping after short delay to let connection settle
      setTimeout(() => {
        if (this.isConnected()) this.inspector.ping();
      }, 1500);
    }
  }

  doPing(): void {
    this.inspector.ping();
  }

  share(): void {
    const tool = this.inspector.selectedTool();
    const shareUrl = this.inspector.getShareUrl(tool?.name);
    navigator.clipboard.writeText(shareUrl).then(() => {
      this.sharedCopied.set(true);
      setTimeout(() => this.sharedCopied.set(false), 2000);
    });
  }
}
