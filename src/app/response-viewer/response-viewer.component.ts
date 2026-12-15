import { Component, computed, inject, signal } from '@angular/core';
import { McpToolResult } from '@niklascoding/ngx-mcp';
import { InspectorService } from '../inspector.service';

@Component({
  selector: 'app-response-viewer',
  standalone: true,
  template: `
    <div class="response-wrap">
      <div class="response-header">
        <span class="response-label">Response</span>
        <div class="response-meta">
          @if (duration() !== null) {
            <span class="duration-badge" [class.error]="hasError()">{{ duration() }}ms</span>
          }
          @if (result()) {
            <button class="btn-ghost btn-sm" (click)="copy()" title="Copy JSON">
              {{ copied() ? 'Copied!' : 'Copy' }}
            </button>
          }
        </div>
      </div>

      @if (isLoading()) {
        <div class="loading">
          <span class="spinner"></span>
          <span>Running…</span>
        </div>
      } @else if (error()) {
        <div class="response-box error-box">
          <span class="error-label">Error</span>
          <pre class="mono response-pre">{{ error() }}</pre>
        </div>
      } @else if (result()) {
        <div class="response-box">
          @for (content of result()!.content; track $index) {
            @if (content.type === 'text') {
              <pre class="mono response-pre">{{ tryFormat(content.text) }}</pre>
            }
          }
          <details class="raw-details">
            <summary>Raw JSON</summary>
            <pre class="mono response-pre raw">{{ rawJson() }}</pre>
          </details>
        </div>
      } @else {
        <div class="response-empty">Run a tool to see the response</div>
      }
    </div>
  `,
  styles: [`
    .response-wrap { display: flex; flex-direction: column; gap: 6px; }
    .response-header { display: flex; justify-content: space-between; align-items: center; }
    .response-label { font-size: 11px; font-weight: 600; color: var(--text-muted); letter-spacing: 0.06em; text-transform: uppercase; }
    .response-meta { display: flex; align-items: center; gap: 6px; }
    .duration-badge {
      font-size: 11px;
      font-family: var(--mono);
      padding: 1px 7px;
      border-radius: 10px;
      background: rgba(74,222,128,0.1);
      color: var(--success);
    }
    .duration-badge.error { background: rgba(248,113,113,0.1); color: var(--error); }
    .btn-sm { padding: 2px 8px; font-size: 11px; }
    .loading {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 20px;
      color: var(--text-muted);
      font-size: 13px;
    }
    .spinner {
      width: 14px; height: 14px;
      border: 2px solid var(--border);
      border-top-color: var(--accent);
      border-radius: 50%;
      animation: spin 0.7s linear infinite;
    }
    @keyframes spin { to { transform: rotate(360deg); } }
    .response-box {
      background: var(--bg);
      border: 1px solid var(--border);
      border-radius: var(--radius);
      padding: 12px;
      overflow: auto;
      max-height: 320px;
    }
    .error-box { border-color: rgba(248,113,113,0.3); background: rgba(248,113,113,0.05); }
    .error-label { display: block; font-size: 11px; color: var(--error); margin-bottom: 6px; font-weight: 600; }
    .response-pre {
      white-space: pre-wrap;
      word-break: break-word;
      font-size: 12px;
      line-height: 1.65;
      color: var(--text);
      margin: 0;
    }
    .raw-details { margin-top: 10px; border-top: 1px solid var(--border); padding-top: 8px; }
    .raw-details summary { font-size: 11px; color: var(--text-muted); cursor: pointer; }
    .raw { color: var(--text-muted); margin-top: 6px; }
    .response-empty { padding: 20px; color: var(--text-muted); font-size: 13px; text-align: center; }
  `],
})
export class ResponseViewerComponent {
  private inspector = inject(InspectorService);

  readonly result = this.inspector.lastResponse;
  readonly error = this.inspector.lastError;
  readonly duration = this.inspector.lastDuration;
  readonly isLoading = this.inspector.isLoading;
  readonly copied = signal(false);

  readonly hasError = computed(() => !!this.error());
  readonly rawJson = computed(() =>
    this.result() ? JSON.stringify(this.result(), null, 2) : '',
  );

  copy(): void {
    navigator.clipboard.writeText(this.rawJson()).then(() => {
      this.copied.set(true);
      setTimeout(() => this.copied.set(false), 1500);
    });
  }

  tryFormat(text: string): string {
    try { return JSON.stringify(JSON.parse(text), null, 2); }
    catch { return text; }
  }
}
