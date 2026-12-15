import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { InspectorService } from '../inspector.service';

@Component({
  selector: 'app-connect-bar',
  standalone: true,
  imports: [FormsModule],
  host: { style: 'display: flex; flex: 1; min-width: 0;' },
  template: `
    <div class="connect-bar">
      <div class="url-row">
        <input
          class="url-input"
          type="text"
          [ngModel]="url()"
          (ngModelChange)="url.set($event)"
          placeholder="http://localhost:3001/mcp"
          (keydown.enter)="onConnect()"
          [disabled]="isConnecting()"
        />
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
    .connect-bar {
      display: flex;
      align-items: center;
      gap: 10px;
      flex: 1;
    }
    .url-row {
      display: flex;
      align-items: center;
      gap: 6px;
      flex: 1;
    }
    .url-input {
      flex: 1;
      padding: 6px 10px;
      height: 32px;
      font-family: var(--mono);
      font-size: 12px;
      min-width: 220px;
      background: #2a2a2e;
      border: 1px solid #4a4a55;
      color: #e2e2e8;
      border-radius: 4px;
    }
    .url-input:focus { border-color: #7c6af7; outline: none; }
    .transport-select {
      padding: 5px 8px;
      height: 32px;
      font-size: 12px;
      cursor: pointer;
      background: #2a2a2e;
      border: 1px solid #4a4a55;
      color: #a0a0aa;
      border-radius: 4px;
    }
    .connect-btn {
      height: 32px;
      white-space: nowrap;
      min-width: 90px;
    }
    .server-info {
      display: flex;
      align-items: center;
      gap: 6px;
      white-space: nowrap;
      padding: 0 8px;
      border-left: 1px solid var(--border);
    }
    .server-name { color: var(--text); }
    .server-version { color: var(--text-muted); font-size: 11px; }
    .conn-error {
      color: var(--error);
      font-size: 12px;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      max-width: 300px;
    }
  `],
})
export class ConnectBarComponent {
  private inspector = inject(InspectorService);

  readonly url = signal('http://localhost:3001/mcp');
  readonly transport = signal<'streamable-http' | 'http-sse'>('streamable-http');
  readonly isConnected = this.inspector.isConnected;
  readonly isConnecting = this.inspector.isConnecting;
  readonly serverInfo = this.inspector.serverInfo;
  readonly connectionError = this.inspector.connectionError;

  onConnect(): void {
    if (this.isConnected()) {
      this.inspector.disconnect();
    } else {
      this.inspector.connect(this.url(), this.transport());
    }
  }
}
