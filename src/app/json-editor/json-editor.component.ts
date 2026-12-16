import { Component, EventEmitter, Output, computed, effect, inject, input, signal } from '@angular/core';
import { McpJsonSchema } from '@niklascoding/ngx-mcp';
import { InspectorService } from '../inspector.service';

@Component({
  selector: 'app-json-editor',
  standalone: true,
  imports: [],
  template: `
    <div class="editor-wrap">
      <div class="editor-toolbar">
        <span class="editor-label">Arguments</span>
        <div class="editor-actions">
          @if (enumHints().length > 0) {
            <span class="hints-label">
              @for (hint of enumHints(); track hint.key) {
                <span class="hint-chip">{{ hint.key }}: {{ hint.values.join(' | ') }}</span>
              }
            </span>
          }
          <button class="btn-ghost btn-sm" (click)="format()" title="Format JSON">&#123;&#125;</button>
          <button class="btn-ghost btn-sm" (click)="reset()" title="Reset to schema defaults">Reset</button>
        </div>
      </div>
      <textarea
        class="json-textarea mono"
        [class.valid]="isValid() && value() !== '{}'"
        [class.invalid]="!isValid() && value().length > 0"
        [class.no-args]="hasNoArgs()"
        [value]="value()"
        (input)="value.set(getEventValue($event))"
        (keydown)="onKeydown($event)"
        spellcheck="false"
        rows="8"
        [placeholder]="hasNoArgs() ? 'No arguments required — press ▶ Run Tool to execute' : ''"
      ></textarea>
      @if (!isValid() && value().length > 0) {
        <span class="json-error">{{ parseError() }}</span>
      }
    </div>
  `,
  styles: [`
    .editor-wrap { display: flex; flex-direction: column; gap: 4px; }
    .editor-toolbar {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 8px;
      flex-wrap: wrap;
    }
    .editor-label { font-size: 11px; font-weight: 600; color: var(--text-muted); letter-spacing: 0.06em; text-transform: uppercase; padding-top: 2px; }
    .editor-actions { display: flex; align-items: center; gap: 4px; flex-wrap: wrap; }
    .hints-label { display: flex; gap: 4px; flex-wrap: wrap; align-items: center; }
    .hint-chip {
      font-size: 10px;
      font-family: var(--mono);
      padding: 1px 6px;
      border-radius: 10px;
      background: rgba(124,106,247,0.12);
      color: var(--accent);
      white-space: nowrap;
      border: 1px solid rgba(124,106,247,0.2);
    }
    .btn-sm { padding: 2px 8px; font-size: 11px; }
    .json-textarea {
      width: 100%;
      padding: 10px;
      resize: vertical;
      min-height: 120px;
      line-height: 1.6;
      font-size: 12px;
      border-radius: var(--radius-sm);
      transition: border-color 0.15s;
      box-sizing: border-box;
    }
    .json-textarea.no-args { min-height: 60px; resize: none; }
    .json-textarea::-webkit-input-placeholder { color: var(--text-muted); font-size: 11px; font-style: italic; }
    .json-textarea.valid { border-color: rgba(74,222,128,0.4); }
    .json-textarea.invalid { border-color: var(--error); }
    .json-error { color: var(--error); font-size: 11px; font-family: var(--mono); }
  `],
})
export class JsonEditorComponent {
  @Output() runRequested = new EventEmitter<void>();
  private inspector = inject(InspectorService);

  readonly value = signal('{}');
  readonly initialArgs = input<Record<string, unknown> | null>(null);
  readonly schema = signal<McpJsonSchema | null>(null);

  readonly isValid = computed(() => {
    try {
      JSON.parse(this.inspector.resolveEnvVars(this.value()));
      return true;
    } catch { return false; }
  });

  readonly parseError = computed(() => {
    try { JSON.parse(this.value()); return null; }
    catch (e) { return e instanceof Error ? e.message : 'Invalid JSON'; }
  });

  readonly enumHints = computed(() => {
    const schema = this.schema();
    if (!schema?.properties) return [];
    return Object.entries(schema.properties)
      .filter(([, prop]) => (prop as any).enum)
      .map(([key, prop]) => ({ key, values: (prop as any).enum as string[] }));
  });

  constructor() {
    effect(() => {
      const tool = this.inspector.selectedTool();
      const initialArgs = this.initialArgs();
      if (tool) {
        const s = tool.inputSchema as McpJsonSchema;
        this.schema.set(s);
        this.value.set(initialArgs ? JSON.stringify(initialArgs, null, 2) : this.generateSkeleton(s));
      } else {
        this.schema.set(null);
        this.value.set('{}');
      }
    }, { allowSignalWrites: true });
  }

  readonly hasNoArgs = computed(() => {
    const s = this.schema();
    return !s || Object.keys(s.properties ?? {}).length === 0;
  });

  getParsed(): Record<string, unknown> | null {
    try {
      const resolved = this.inspector.resolveEnvVars(this.value());
      return JSON.parse(resolved);
    } catch { return null; }
  }

  setValue(json: string): void {
    this.value.set(json);
  }

  getEventValue(e: Event): string {
    return (e.target as HTMLTextAreaElement).value;
  }

  onKeydown(e: KeyboardEvent): void {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      this.runRequested.emit();
    }
  }

  format(): void {
    try {
      this.value.set(JSON.stringify(JSON.parse(this.value()), null, 2));
    } catch {}
  }

  reset(): void {
    const s = this.schema();
    if (s) this.value.set(this.generateSkeleton(s));
    else this.value.set('{}');
  }

  private generateSkeleton(schema: McpJsonSchema): string {
    const props = schema.properties ?? {};
    const required = schema.required ?? [];
    const obj: Record<string, unknown> = {};

    // Required fields first, then optional
    for (const key of required) {
      if (props[key]) obj[key] = this.defaultValue(props[key] as any);
    }
    for (const key of Object.keys(props)) {
      if (!required.includes(key)) obj[key] = this.defaultValue(props[key] as any);
    }

    if (Object.keys(obj).length === 0) return '{}';
    return JSON.stringify(obj, null, 2);
  }

  private defaultValue(prop: any): unknown {
    if (prop.enum && prop.enum.length > 0) return prop.enum[0];
    if (prop.default !== undefined) return prop.default;
    if (prop.type === 'number' || prop.type === 'integer') return 0;
    if (prop.type === 'boolean') return false;
    if (prop.type === 'array') return [];
    if (prop.type === 'object') return {};
    return '';
  }
}
