import { Component, computed, inject, output, signal } from '@angular/core';
import { McpTool } from '@niklascoding/ngx-mcp';
import { InspectorService } from '../inspector.service';

type ExportFormat = 'openai' | 'anthropic' | 'mcp' | 'markdown';

function toOpenAI(tools: McpTool[]): unknown {
  return tools.map((t) => ({
    type: 'function',
    function: {
      name: t.name,
      description: t.description ?? '',
      parameters: t.inputSchema,
    },
  }));
}

function toAnthropic(tools: McpTool[]): unknown {
  return tools.map((t) => ({
    name: t.name,
    description: t.description ?? '',
    input_schema: t.inputSchema,
  }));
}

function toMcpRaw(tools: McpTool[]): unknown {
  return tools.map((t) => ({
    name: t.name,
    description: t.description,
    inputSchema: t.inputSchema,
  }));
}

function toMarkdown(tools: McpTool[]): string {
  return tools.map((t) => {
    const props = t.inputSchema?.properties ?? {};
    const required = t.inputSchema?.required ?? [];
    const rows = Object.entries(props)
      .map(([k, v]: [string, any]) =>
        `| \`${k}\` | ${v.type ?? 'any'} | ${required.includes(k) ? '✓' : '—'} | ${v.description ?? ''} |`,
      )
      .join('\n');
    const table = rows
      ? `\n| Parameter | Type | Required | Description |\n|-----------|------|----------|-------------|\n${rows}`
      : '\n_No parameters._';
    return `### \`${t.name}\`\n\n${t.description ?? ''}\n${table}`;
  }).join('\n\n---\n\n');
}

@Component({
  selector: 'app-export-modal',
  standalone: true,
  template: `
    <div class="overlay" (click)="onOverlayClick($event)">
      <div class="modal">
        <div class="modal-header">
          <h3 class="modal-title">Export Schema</h3>
          <div class="tool-count">{{ tools().length }} tool{{ tools().length !== 1 ? 's' : '' }}</div>
          <button class="close-btn" (click)="close.emit()">×</button>
        </div>

        <div class="format-tabs">
          @for (f of formats; track f.id) {
            <button
              class="tab"
              [class.active]="activeFormat() === f.id"
              (click)="activeFormat.set(f.id)"
            >{{ f.label }}</button>
          }
        </div>

        <div class="format-desc">{{ activeDesc() }}</div>

        <div class="code-wrap">
          <pre class="code-block">{{ activeContent() }}</pre>
        </div>

        <div class="modal-footer">
          <button class="btn-ghost" (click)="copy()">
            @if (copied()) { ✓ Copied } @else { Copy }
          </button>
          <button class="btn-primary" (click)="download()">
            ↓ Download
          </button>
          <button class="btn-ghost ml-auto" (click)="close.emit()">Close</button>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .overlay {
      position: fixed; inset: 0; background: rgba(0,0,0,0.6); z-index: 200;
      display: flex; align-items: center; justify-content: center; padding: 20px;
    }
    .modal {
      background: var(--bg-panel); border: 1px solid var(--border); border-radius: var(--radius);
      width: 100%; max-width: 680px; max-height: 80vh; display: flex; flex-direction: column;
      box-shadow: 0 20px 60px rgba(0,0,0,0.5);
    }
    .modal-header {
      display: flex; align-items: center; gap: 10px; padding: 16px 20px;
      border-bottom: 1px solid var(--border);
    }
    .modal-title { font-size: 15px; font-weight: 600; color: var(--text); flex: 1; }
    .tool-count { font-size: 11px; color: var(--text-muted); padding: 2px 8px; background: var(--bg); border: 1px solid var(--border); border-radius: 999px; }
    .close-btn {
      background: none; border: none; font-size: 18px; color: var(--text-muted);
      cursor: pointer; padding: 0 4px; line-height: 1;
    }
    .close-btn:hover { color: var(--text); }
    .format-tabs {
      display: flex; gap: 2px; padding: 10px 20px 0; border-bottom: 1px solid var(--border);
    }
    .tab {
      padding: 6px 14px; font-size: 12px; font-weight: 500; border: none; background: none;
      color: var(--text-muted); cursor: pointer; border-bottom: 2px solid transparent;
      margin-bottom: -1px; transition: all 0.15s;
    }
    .tab.active { color: var(--accent); border-bottom-color: var(--accent); }
    .tab:hover:not(.active) { color: var(--text); }
    .format-desc { padding: 8px 20px 0; font-size: 11px; color: var(--text-muted); font-style: italic; }
    .code-wrap { flex: 1; overflow: auto; padding: 10px 20px; }
    .code-block {
      font-family: var(--mono); font-size: 11px; line-height: 1.6; color: var(--text);
      background: var(--bg); border: 1px solid var(--border); border-radius: var(--radius-sm);
      padding: 14px; margin: 0; overflow-x: auto; white-space: pre-wrap; word-break: break-all;
      max-height: 340px; overflow-y: auto;
    }
    .modal-footer {
      display: flex; align-items: center; gap: 8px; padding: 12px 20px;
      border-top: 1px solid var(--border);
    }
    .ml-auto { margin-left: auto; }
  `],
})
export class ExportModalComponent {
  close = output<void>();

  private inspector = inject(InspectorService);
  readonly tools = this.inspector.tools;
  readonly activeFormat = signal<ExportFormat>('openai');
  readonly copied = signal(false);

  readonly formats = [
    { id: 'openai' as ExportFormat, label: 'OpenAI', desc: 'function_calling format — works with gpt-4o, gpt-4-turbo and all OpenAI chat models' },
    { id: 'anthropic' as ExportFormat, label: 'Anthropic', desc: 'tools format — works with all Claude models via Messages API' },
    { id: 'mcp' as ExportFormat, label: 'MCP Raw', desc: 'Raw MCP schema — JSON array of tool definitions as returned by the server' },
    { id: 'markdown' as ExportFormat, label: 'Markdown', desc: 'Human-readable docs — paste into READMEs, Notion, Confluence or API references' },
  ];

  readonly activeDesc = computed(() =>
    this.formats.find((f) => f.id === this.activeFormat())?.desc ?? '',
  );

  readonly activeContent = computed(() => {
    const tools = this.tools();
    switch (this.activeFormat()) {
      case 'openai': return JSON.stringify(toOpenAI(tools), null, 2);
      case 'anthropic': return JSON.stringify(toAnthropic(tools), null, 2);
      case 'mcp': return JSON.stringify(toMcpRaw(tools), null, 2);
      case 'markdown': return toMarkdown(tools);
    }
  });

  copy(): void {
    navigator.clipboard.writeText(this.activeContent()).then(() => {
      this.copied.set(true);
      setTimeout(() => this.copied.set(false), 2000);
    });
  }

  download(): void {
    const fmt = this.activeFormat();
    const isJson = fmt !== 'markdown';
    const content = this.activeContent();
    const blob = new Blob([content], { type: isJson ? 'application/json' : 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mcp-tools-${fmt}.${isJson ? 'json' : 'md'}`;
    a.click();
    URL.revokeObjectURL(url);
  }

  onOverlayClick(e: MouseEvent): void {
    if ((e.target as HTMLElement).classList.contains('overlay')) this.close.emit();
  }
}
