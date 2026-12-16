import { Component, computed, effect, inject, signal } from '@angular/core';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { JsonPipe } from '@angular/common';
import { McpToolResult } from '@niklascoding/ngx-mcp';
import { InspectorService } from '../inspector.service';

function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function syntaxHighlight(json: string): string {
  const escaped = escapeHtml(json);
  return escaped.replace(
    /(&quot;(?:\\.|[^\\&])*&quot;)\s*(:)|(&quot;(?:\\.|[^\\&])*&quot;)|(\b-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?\b)|(true|false)|(null)/g,
    (match, key, colon, str, num, bool, nil) => {
      if (key && colon) return `<span class="jk">${key}</span>${colon}`;
      if (str) return `<span class="js">${str}</span>`;
      if (num) return `<span class="jn">${num}</span>`;
      if (bool) return `<span class="jb">${bool}</span>`;
      if (nil) return `<span class="jnull">${nil}</span>`;
      return match;
    },
  );
}

function renderMarkdown(text: string): string {
  let html = escapeHtml(text);
  html = html.replace(/```[\w]*\n?([\s\S]*?)```/g, '<pre class="md-code"><code>$1</code></pre>');
  html = html.replace(/`([^`]+)`/g, '<code class="md-inline-code">$1</code>');
  html = html.replace(/^### (.+)$/gm, '<h5 class="md-h">$1</h5>');
  html = html.replace(/^## (.+)$/gm, '<h4 class="md-h">$1</h4>');
  html = html.replace(/^# (.+)$/gm, '<h3 class="md-h">$1</h3>');
  html = html.replace(/\*\*\*(.+?)\*\*\*/g, '<strong><em>$1</em></strong>');
  html = html.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  html = html.replace(/\*(.+?)\*/g, '<em>$1</em>');
  html = html.replace(/^[*\-] (.+)$/gm, '<li>$1</li>');
  html = html.replace(/(<li>[\s\S]*?<\/li>\n?)+/g, '<ul class="md-ul">$&</ul>');
  html = html.replace(/^---$/gm, '<hr class="md-hr" />');
  html = html.replace(/\n\n+/g, '</p><p class="md-p">');
  html = '<p class="md-p">' + html + '</p>';
  html = html.replace(/<p class="md-p"><\/p>/g, '');
  html = html.replace(/<p class="md-p">(<(?:h[3-5]|ul|pre|hr)[^>]*>)/g, '$1');
  html = html.replace(/(<\/(?:h[3-5]|ul|pre|hr)>)<\/p>/g, '$1');
  return html;
}

function looksLikeMarkdown(text: string): boolean {
  return /^#{1,3} |^\*\*|\* |\*\*|```/.test(text);
}

export interface DiffLine {
  kind: 'same' | 'added' | 'removed';
  text: string;
}

function computeDiff(oldLines: string[], newLines: string[]): DiffLine[] {
  // Simple LCS-based line diff
  const m = oldLines.length;
  const n = newLines.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      if (oldLines[i] === newLines[j]) {
        dp[i][j] = 1 + dp[i + 1][j + 1];
      } else {
        dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
  }
  const result: DiffLine[] = [];
  let i = 0, j = 0;
  while (i < m || j < n) {
    if (i < m && j < n && oldLines[i] === newLines[j]) {
      result.push({ kind: 'same', text: oldLines[i] });
      i++; j++;
    } else if (j < n && (i >= m || dp[i][j + 1] >= dp[i + 1][j])) {
      result.push({ kind: 'added', text: newLines[j] });
      j++;
    } else {
      result.push({ kind: 'removed', text: oldLines[i] });
      i++;
    }
  }
  return result;
}

@Component({
  selector: 'app-response-viewer',
  standalone: true,
  imports: [JsonPipe],
  template: `
    <div class="response-wrap">
      <div class="response-header">
        <span class="response-label">Response</span>
        <div class="response-meta">
          @if (formattedTimestamp()) {
            <span class="ts-badge" title="Completed at">{{ formattedTimestamp() }}</span>
          }
          @if (responseSize()) {
            <span class="size-badge">{{ responseSize() }}</span>
          }
          @if (duration() !== null) {
            <span class="duration-badge" [class.error]="hasError()">{{ duration() }}ms</span>
          }
          @if (hasDiff()) {
            <button class="btn-ghost btn-sm" [class.active]="showDiff()" (click)="showDiff.set(!showDiff())" title="Compare with previous run">
              {{ showDiff() ? 'Hide diff' : 'Diff' }}
            </button>
          }
          @if (result() && !hasError()) {
            <button class="btn-ghost btn-sm" (click)="copy()" title="Copy JSON">
              {{ copied() ? 'Copied!' : 'Copy' }}
            </button>
            <button class="btn-ghost btn-sm" (click)="download()" title="Save as JSON file">↓ Save</button>
          }
        </div>
      </div>

      @if (isLoading()) {
        <div class="loading">
          <span class="spinner"></span>
          <span>Running…</span>
        </div>
      } @else if (showDiff() && hasDiff()) {
        <div class="response-box diff-box">
          <div class="diff-legend">
            <span class="diff-added-chip">+ added</span>
            <span class="diff-removed-chip">- removed</span>
          </div>
          <pre class="mono response-pre diff-pre">@for (line of diffLines(); track $index) {
            <span [class]="'diff-line diff-' + line.kind">{{ line.kind === 'added' ? '+ ' : line.kind === 'removed' ? '- ' : '  ' }}{{ line.text }}</span>
          }</pre>
        </div>
      } @else if (error()) {
        <div class="response-box error-box">
          <div class="error-header">
            <span class="error-tag">Error</span>
            @if (parsedError(); as pe) {
              @if (pe.code) { <span class="error-code">{{ pe.code }}</span> }
            }
          </div>
          <pre class="mono response-pre error-msg">{{ friendlyError() }}</pre>
        </div>
      } @else if (result()) {
        <div class="response-box">
          @for (content of result()!.content; track $index) {
            @if (content.type === 'text') {
              @if (isJsonText(content.text)) {
                <pre class="mono response-pre" [innerHTML]="highlightedText(content.text)"></pre>
              } @else if (!showRaw() && looksLikeMarkdown(content.text)) {
                <div class="md-toggle-row">
                  <button class="btn-ghost btn-xs" (click)="showRaw.set(true)">Raw</button>
                </div>
                <div class="md-body" [innerHTML]="renderedMarkdown(content.text)"></div>
              } @else {
                @if (looksLikeMarkdown(content.text)) {
                  <div class="md-toggle-row">
                    <button class="btn-ghost btn-xs" (click)="showRaw.set(false)">Markdown</button>
                  </div>
                }
                <pre class="mono response-pre">{{ content.text }}</pre>
              }
            } @else if (content.type === 'image') {
              <img [src]="'data:' + content.mimeType + ';base64,' + content.data" class="response-image" alt="result" />
            } @else {
              <pre class="mono response-pre">{{ content | json }}</pre>
            }
          }
          <details class="raw-details">
            <summary>Raw JSON</summary>
            <pre class="mono response-pre raw" [innerHTML]="highlightedRaw()"></pre>
          </details>
        </div>
      } @else {
        <div class="response-empty">Run a tool to see the response</div>
      }

      <!-- Wire log -->
      @if (wire()) {
        <details class="wire-details">
          <summary class="wire-summary">
            <span class="wire-label">{{ isDemoMode() ? 'Demo JSON-RPC Log' : 'JSON-RPC Wire Log' }}</span>
            <span class="wire-hint">request / response</span>
          </summary>
          <div class="wire-panels">
            <div class="wire-panel">
              <div class="wire-panel-header">Request</div>
              <pre class="mono wire-pre" [innerHTML]="highlightedWireReq()"></pre>
            </div>
            <div class="wire-panel">
              <div class="wire-panel-header">Response</div>
              <pre class="mono wire-pre" [innerHTML]="highlightedWireRes()"></pre>
            </div>
          </div>
        </details>
      }
    </div>
  `,
  styles: [`
    .response-wrap { display: flex; flex-direction: column; gap: 6px; }
    .response-header { display: flex; justify-content: space-between; align-items: center; }
    .response-label { font-size: 11px; font-weight: 600; color: var(--text-muted); letter-spacing: 0.06em; text-transform: uppercase; }
    .response-meta { display: flex; align-items: center; gap: 6px; }
    .duration-badge {
      font-size: 11px; font-family: var(--mono); padding: 1px 7px; border-radius: 10px;
      background: rgba(74,222,128,0.1); color: var(--success);
    }
    .duration-badge.error { background: rgba(248,113,113,0.1); color: var(--error); }
    .size-badge {
      font-size: 11px; font-family: var(--mono); padding: 1px 7px; border-radius: 10px;
      background: rgba(124,106,247,0.1); color: var(--accent);
    }
    .ts-badge {
      font-size: 10px; font-family: var(--mono); color: var(--text-muted);
      padding: 1px 5px;
    }
    .btn-sm { padding: 2px 8px; font-size: 11px; }
    .btn-ghost.active { color: var(--accent); border-color: var(--accent); }
    .loading {
      display: flex; align-items: center; gap: 8px; padding: 20px;
      color: var(--text-muted); font-size: 13px;
    }
    .spinner {
      width: 14px; height: 14px; border: 2px solid var(--border);
      border-top-color: var(--accent); border-radius: 50%;
      animation: spin 0.7s linear infinite;
    }
    @keyframes spin { to { transform: rotate(360deg); } }
    .response-box {
      background: var(--bg); border: 1px solid var(--border); border-radius: var(--radius);
      padding: 12px; overflow: auto; max-height: 400px;
    }
    .error-box { border-color: rgba(248,113,113,0.3); background: rgba(248,113,113,0.04); }
    .error-header { display: flex; align-items: center; gap: 8px; margin-bottom: 8px; }
    .error-tag {
      font-size: 10px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase;
      color: var(--error); background: rgba(248,113,113,0.1);
      padding: 1px 7px; border-radius: 10px; border: 1px solid rgba(248,113,113,0.2);
    }
    .error-code { font-size: 11px; font-family: var(--mono); color: var(--text-muted); }
    .error-msg { color: var(--error); white-space: pre-wrap; }
    .response-pre {
      white-space: pre-wrap; word-break: break-word; font-size: 12px;
      line-height: 1.65; color: var(--text); margin: 0;
    }
    .response-image { max-width: 100%; border-radius: var(--radius-sm); }
    .raw-details { margin-top: 10px; border-top: 1px solid var(--border); padding-top: 8px; }
    .raw-details summary { font-size: 11px; color: var(--text-muted); cursor: pointer; }
    .raw { color: var(--text-muted); margin-top: 6px; }
    .response-empty { padding: 20px; color: var(--text-muted); font-size: 13px; text-align: center; }
    :host ::ng-deep .jk { color: #c9b8ff; }
    :host ::ng-deep .js { color: #a3e8b0; }
    :host ::ng-deep .jn { color: #f8b878; }
    :host ::ng-deep .jb { color: #7ec8e3; }
    :host ::ng-deep .jnull { color: #f87171; }
    .btn-xs { padding: 1px 7px; font-size: 10px; }
    .md-toggle-row { display: flex; justify-content: flex-end; margin-bottom: 4px; }
    .md-body { font-size: 13px; line-height: 1.65; color: var(--text); }
    :host ::ng-deep .md-h { color: var(--text); font-weight: 600; margin: 10px 0 4px; }
    :host ::ng-deep h3.md-h { font-size: 15px; }
    :host ::ng-deep h4.md-h { font-size: 13px; }
    :host ::ng-deep h5.md-h { font-size: 12px; }
    :host ::ng-deep .md-p { margin: 0 0 8px; }
    :host ::ng-deep .md-ul { padding-left: 18px; margin: 4px 0 8px; }
    :host ::ng-deep .md-ul li { margin-bottom: 2px; }
    :host ::ng-deep .md-code { background: rgba(255,255,255,0.05); border: 1px solid var(--border); border-radius: var(--radius-sm); padding: 10px 12px; font-size: 11px; overflow-x: auto; margin: 6px 0; white-space: pre; }
    :host ::ng-deep .md-inline-code { background: rgba(124,106,247,0.12); color: var(--accent); padding: 1px 5px; border-radius: 3px; font-family: var(--mono); font-size: 11px; }
    :host ::ng-deep .md-hr { border: none; border-top: 1px solid var(--border); margin: 10px 0; }
    .diff-box { border-color: var(--border); }
    .diff-legend { display: flex; gap: 10px; margin-bottom: 8px; }
    .diff-added-chip { font-size: 10px; padding: 1px 7px; border-radius: 10px; background: rgba(74,222,128,0.12); color: var(--success); font-family: var(--mono); }
    .diff-removed-chip { font-size: 10px; padding: 1px 7px; border-radius: 10px; background: rgba(248,113,113,0.12); color: var(--error); font-family: var(--mono); }
    .diff-pre { display: block; }
    :host ::ng-deep .diff-line { display: block; }
    :host ::ng-deep .diff-added { color: var(--success); background: rgba(74,222,128,0.07); border-left: 2px solid var(--success); padding-left: 4px; }
    :host ::ng-deep .diff-removed { color: var(--error); background: rgba(248,113,113,0.07); border-left: 2px solid var(--error); padding-left: 4px; }
    :host ::ng-deep .diff-same { color: var(--text-muted); padding-left: 6px; }
    .wire-details {
      border: 1px solid var(--border); border-radius: var(--radius); background: var(--bg-panel);
    }
    .wire-summary {
      display: flex; align-items: center; gap: 8px; padding: 7px 12px;
      cursor: pointer; list-style: none; user-select: none;
    }
    .wire-summary::-webkit-details-marker { display: none; }
    .wire-label { font-size: 11px; font-weight: 600; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.06em; }
    .wire-hint { font-size: 11px; color: var(--border); }
    .wire-panels { display: grid; grid-template-columns: 1fr 1fr; gap: 1px; border-top: 1px solid var(--border); }
    .wire-panel { overflow: auto; padding: 8px 10px; max-height: 260px; }
    .wire-panel-header { font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: var(--accent); margin-bottom: 6px; }
    .wire-pre { font-size: 11px; line-height: 1.55; color: var(--text-muted); margin: 0; white-space: pre-wrap; word-break: break-word; }
  `],
})
export class ResponseViewerComponent {
  private inspector = inject(InspectorService);
  private sanitizer = inject(DomSanitizer);

  readonly result = this.inspector.lastResponse;
  readonly previousResult = this.inspector.previousResponse;
  readonly error = this.inspector.lastError;
  readonly duration = this.inspector.lastDuration;
  readonly timestamp = this.inspector.lastTimestamp;
  readonly isLoading = this.inspector.isLoading;
  readonly wire = this.inspector.lastWire;
  readonly isDemoMode = this.inspector.isDemoMode;
  readonly copied = signal(false);
  readonly showRaw = signal(false);
  readonly showDiff = signal(false);

  constructor() {
    // Reset view state when tool changes
    effect(() => {
      this.inspector.selectedTool();
      this.showDiff.set(false);
      this.showRaw.set(false);
    }, { allowSignalWrites: true });
  }

  readonly hasError = computed(() => !!this.error());

  readonly hasDiff = computed(() => !!this.result() && !!this.previousResult());

  readonly responseSize = computed(() => {
    const r = this.result();
    if (!r) return null;
    const bytes = new TextEncoder().encode(JSON.stringify(r)).length;
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  });

  readonly formattedTimestamp = computed(() => {
    const ts = this.timestamp();
    if (!ts) return null;
    return ts.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  });

  readonly diffLines = computed((): DiffLine[] => {
    const prev = this.previousResult();
    const curr = this.result();
    if (!prev || !curr) return [];
    const oldLines = JSON.stringify(prev, null, 2).split('\n');
    const newLines = JSON.stringify(curr, null, 2).split('\n');
    return computeDiff(oldLines, newLines);
  });

  readonly rawJson = computed(() =>
    this.result() ? JSON.stringify(this.result(), null, 2) : '',
  );

  readonly parsedError = computed(() => {
    const e = this.error();
    if (!e) return null;
    const match = e.match(/MCP error (-?\d+):\s*(.+)/);
    if (match) return { code: match[1], message: match[2] };
    return { code: null, message: e };
  });

  readonly friendlyError = computed(() => {
    const pe = this.parsedError();
    if (!pe) return '';
    let msg = pe.message;
    msg = msg.replace(/^\[ngx-mcp\]\s*/, '');
    const fieldMatch = msg.match(/at\s+(\w+)$/);
    if (fieldMatch) {
      const field = fieldMatch[1];
      const beforeAt = msg.slice(0, msg.lastIndexOf(' at ')).trim();
      return `Field "${field}": ${beforeAt}`;
    }
    return msg;
  });

  isJsonText(text: string): boolean {
    const t = text.trim();
    return t.startsWith('{') || t.startsWith('[');
  }

  looksLikeMarkdown(text: string): boolean {
    return looksLikeMarkdown(text);
  }

  renderedMarkdown(text: string): SafeHtml {
    return this.sanitizer.bypassSecurityTrustHtml(renderMarkdown(text));
  }

  highlightedText(text: string): SafeHtml {
    try {
      const formatted = JSON.stringify(JSON.parse(text), null, 2);
      return this.sanitizer.bypassSecurityTrustHtml(syntaxHighlight(formatted));
    } catch {
      return this.sanitizer.bypassSecurityTrustHtml(escapeHtml(text));
    }
  }

  highlightedRaw(): SafeHtml {
    return this.sanitizer.bypassSecurityTrustHtml(syntaxHighlight(this.rawJson()));
  }

  copy(): void {
    navigator.clipboard.writeText(this.rawJson()).then(() => {
      this.copied.set(true);
      setTimeout(() => this.copied.set(false), 1500);
    });
  }

  download(): void {
    const tool = this.inspector.selectedTool();
    const filename = `${tool?.name ?? 'response'}-${Date.now()}.json`;
    const blob = new Blob([this.rawJson()], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename; a.click();
    URL.revokeObjectURL(url);
  }

  highlightedWireReq(): SafeHtml {
    const w = this.wire();
    if (!w) return '';
    return this.sanitizer.bypassSecurityTrustHtml(
      syntaxHighlight(JSON.stringify(w.request, null, 2)),
    );
  }

  highlightedWireRes(): SafeHtml {
    const w = this.wire();
    if (!w) return '';
    return this.sanitizer.bypassSecurityTrustHtml(
      syntaxHighlight(JSON.stringify(w.response, null, 2)),
    );
  }
}
