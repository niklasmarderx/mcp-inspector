import { Component, ViewChild, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { McpJsonSchema } from '@niklascoding/ngx-mcp';
import { InspectorService } from '../inspector.service';
import { JsonEditorComponent } from '../json-editor/json-editor.component';
import { ResponseViewerComponent } from '../response-viewer/response-viewer.component';

@Component({
  selector: 'app-tool-detail',
  standalone: true,
  imports: [JsonEditorComponent, ResponseViewerComponent, FormsModule],
  host: { style: 'display: flex; flex-direction: column; overflow-y: auto;' },
  template: `
    <section class="detail">
      @if (!isConnected()) {
        <div class="empty-state">
          <div class="empty-icon">⬡</div>
          <p class="empty-title">No server connected</p>
          <p class="empty-hint">Enter a URL above and click Connect — or</p>
          <button class="demo-cta" (click)="tryDemo()">Try Demo ↗</button>
          <p class="empty-hint" style="margin-top:4px;font-size:11px;">6 built-in tools, no server needed</p>
        </div>
      } @else if (!tool()) {
        <div class="empty-state">
          <div class="empty-icon">◈</div>
          <p class="empty-title">Select a tool</p>
          <p class="empty-hint">Pick a tool from the sidebar to inspect and run it</p>
        </div>
      } @else {
        <div class="tool-pane">
          <div class="tool-header">
            <h2 class="tool-name mono">{{ tool()!.name }}</h2>
            <div class="tool-badges">
              @for (prop of requiredProps(); track prop) {
                <span class="badge badge-required">{{ prop }}</span>
              }
              @for (prop of optionalProps(); track prop) {
                <span class="badge badge-optional">{{ prop }}</span>
              }
            </div>
          </div>

          @if (tool()!.description) {
            <p class="tool-desc">{{ tool()!.description }}</p>
          }

          <!-- Schema properties -->
          @if (hasProperties()) {
            <div class="schema-grid">
              @for (entry of propertyEntries(); track entry.key) {
                <div class="schema-row">
                  <div class="prop-left">
                    <span class="prop-name mono">{{ entry.key }}</span>
                    <div class="prop-tags">
                      <span class="badge badge-type">{{ entry.schema.type ?? 'any' }}</span>
                      @if (isRequired(entry.key)) {
                        <span class="badge badge-required">required</span>
                      } @else {
                        <span class="badge badge-optional">optional</span>
                      }
                    </div>
                  </div>
                  <div class="prop-right">
                    @if (entry.schema.description) {
                      <span class="prop-desc">{{ entry.schema.description }}</span>
                    }
                    @if (getEnum(entry.key); as enums) {
                      <div class="enum-row">
                        @for (v of enums; track v) {
                          <span class="enum-chip mono">{{ v }}</span>
                        }
                      </div>
                    }
                  </div>
                </div>
              }
            </div>

            <div class="example-block">
              <span class="example-label">Example</span>
              <pre class="example-json mono">{{ exampleJson() }}</pre>
              <button class="btn-ghost example-load-btn" (click)="loadExample()">Load</button>
            </div>
          }

          <div class="call-section">
            <app-json-editor #editor (runRequested)="run()" />

            <div class="run-row">
              <button
                class="btn-primary run-btn"
                (click)="run()"
                [disabled]="!editor.isValid() || isLoading()"
              >
                @if (isLoading()) { Running… } @else { ▶ Run Tool }
              </button>

              <button
                class="btn-ghost curl-btn"
                (click)="copyCurl()"
                [title]="'Copy as cURL command'"
              >
                @if (curlCopied()) { ✓ Copied } @else { Copy cURL }
              </button>

              @if (!savingName()) {
                <button class="btn-ghost save-btn" (click)="startSave()" title="Save to collections">
                  ☆ Save
                </button>
              } @else {
                <input
                  class="save-name-input mono"
                  type="text"
                  [ngModel]="saveName()"
                  (ngModelChange)="saveName.set($event)"
                  [placeholder]="tool()!.name"
                  (keydown.enter)="confirmSave()"
                  (keydown.escape)="cancelSave()"
                  #saveInput
                />
                <button class="btn-primary save-confirm-btn" (click)="confirmSave()">Save</button>
                <button class="btn-ghost" (click)="cancelSave()">✕</button>
              }
            </div>

            <app-response-viewer #viewer />
          </div>
        </div>
      }
    </section>
  `,
  styles: [`
    .detail {
      overflow-y: auto;
      padding: 20px;
      display: flex;
      flex-direction: column;
    }
    .empty-state {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      height: 100%;
      gap: 8px;
      color: var(--text-muted);
    }
    .empty-icon { font-size: 32px; color: var(--border); margin-bottom: 4px; }
    .empty-title { font-size: 15px; color: var(--text-muted); font-weight: 500; }
    .empty-hint { font-size: 13px; }
    .demo-cta {
      margin-top: 4px; padding: 8px 20px; font-size: 13px; font-weight: 500; cursor: pointer;
      background: rgba(124,106,247,0.15); border: 1px solid rgba(124,106,247,0.4);
      color: var(--accent); border-radius: var(--radius); transition: background 0.15s;
    }
    .demo-cta:hover { background: rgba(124,106,247,0.25); }
    .tool-pane { display: flex; flex-direction: column; gap: 16px; }
    .tool-header { display: flex; align-items: flex-start; gap: 12px; flex-wrap: wrap; }
    .tool-name { font-size: 16px; font-weight: 600; color: var(--text); }
    .tool-badges { display: flex; gap: 4px; flex-wrap: wrap; align-items: center; }
    .tool-desc { color: var(--text-muted); font-size: 13px; line-height: 1.6; max-width: 600px; }
    .schema-grid {
      display: flex;
      flex-direction: column;
      gap: 8px;
      background: var(--bg-panel);
      border: 1px solid var(--border);
      border-radius: var(--radius);
      padding: 10px 14px;
    }
    .schema-row {
      display: flex;
      align-items: flex-start;
      gap: 12px;
    }
    .prop-left {
      display: flex;
      flex-direction: column;
      gap: 4px;
      min-width: 130px;
    }
    .prop-tags { display: flex; gap: 4px; flex-wrap: wrap; }
    .prop-right {
      display: flex;
      flex-direction: column;
      gap: 4px;
      flex: 1;
      padding-top: 2px;
    }
    .prop-name { font-size: 12px; font-weight: 600; color: var(--text); }
    .prop-desc { font-size: 12px; color: var(--text-muted); line-height: 1.4; }
    .enum-row { display: flex; gap: 4px; flex-wrap: wrap; }
    .enum-chip {
      font-size: 10px;
      padding: 1px 6px;
      border-radius: 4px;
      background: rgba(124,106,247,0.1);
      color: var(--accent);
      border: 1px solid rgba(124,106,247,0.2);
    }
    .call-section { display: flex; flex-direction: column; gap: 10px; }
    .run-row { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
    .run-btn { padding: 8px 20px; font-size: 13px; font-weight: 500; }
    .curl-btn { padding: 6px 12px; font-size: 12px; }
    .save-btn { padding: 6px 12px; font-size: 12px; }
    .save-name-input {
      padding: 5px 9px; height: 32px; font-size: 12px; border-radius: var(--radius-sm);
      background: var(--bg); border: 1px solid var(--border); color: var(--text); min-width: 160px;
    }
    .save-name-input:focus { border-color: var(--accent); outline: none; }
    .save-confirm-btn { padding: 5px 12px; height: 32px; font-size: 12px; }
    .example-block {
      display: flex;
      align-items: flex-start;
      gap: 10px;
      background: var(--bg-panel);
      border: 1px solid var(--border);
      border-left: 3px solid var(--accent);
      border-radius: var(--radius);
      padding: 8px 12px;
    }
    .example-label {
      font-size: 10px;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: var(--accent);
      padding-top: 2px;
      white-space: nowrap;
      min-width: 48px;
    }
    .example-json {
      flex: 1;
      font-size: 11px;
      color: var(--text-muted);
      margin: 0;
      white-space: pre-wrap;
      word-break: break-all;
      line-height: 1.5;
    }
    .example-load-btn {
      font-size: 11px;
      padding: 2px 8px;
      border: 1px solid var(--border);
      border-radius: var(--radius);
      cursor: pointer;
      white-space: nowrap;
      color: var(--text-muted);
      background: transparent;
    }
    .example-load-btn:hover { color: var(--text); border-color: var(--accent); }
  `],
})
export class ToolDetailComponent {
  @ViewChild('editor') editorRef!: JsonEditorComponent;

  private inspector = inject(InspectorService);
  readonly tool = this.inspector.selectedTool;
  readonly isConnected = this.inspector.isConnected;
  readonly isLoading = this.inspector.isLoading;
  readonly curlCopied = signal(false);
  readonly savingName = signal(false);
  readonly saveName = signal('');

  tryDemo(): void {
    this.inspector.connectDemo();
  }

  readonly requiredProps = computed(() => this.tool()?.inputSchema.required ?? []);
  readonly optionalProps = computed(() => {
    const all = Object.keys(this.tool()?.inputSchema.properties ?? {});
    const req = this.requiredProps();
    return all.filter((p) => !req.includes(p));
  });
  readonly hasProperties = computed(() =>
    Object.keys(this.tool()?.inputSchema.properties ?? {}).length > 0,
  );
  readonly propertyEntries = computed(() =>
    Object.entries(this.tool()?.inputSchema.properties ?? {}).map(([key, schema]) => ({
      key,
      schema: schema as McpJsonSchema,
    })),
  );
  readonly exampleJson = computed(() => {
    const props = this.tool()?.inputSchema.properties ?? {};
    const obj: Record<string, unknown> = {};
    for (const [key, raw] of Object.entries(props)) {
      const prop = raw as any;
      obj[key] = this.exampleValue(prop);
    }
    return Object.keys(obj).length ? JSON.stringify(obj, null, 2) : '{}';
  });

  constructor() {}

  isRequired(key: string): boolean {
    return this.requiredProps().includes(key);
  }

  getEnum(key: string): string[] | null {
    const prop = (this.tool()?.inputSchema.properties ?? {})[key] as any;
    return prop?.enum?.length ? prop.enum : null;
  }

  loadExample(): void {
    this.editorRef?.setValue(this.exampleJson());
  }

  private exampleValue(prop: any): unknown {
    if (prop.description) {
      const m = prop.description.match(/e\.g\.?,?\s*"([^"]+)"/i)
              ?? prop.description.match(/e\.g\.?,?\s+(https?:\/\/\S+)/i);
      if (m) return m[1];
    }
    if (prop.enum?.length) return prop.enum[0];
    if (prop.default !== undefined) return prop.default;
    if (prop.type === 'boolean') return false;
    if (prop.type === 'number' || prop.type === 'integer') return 0;
    if (prop.type === 'array') return [];
    if (prop.type === 'object') return {};
    return '';
  }

  run(): void {
    const tool = this.tool();
    if (!tool || !this.editorRef) return;
    const args = this.editorRef.getParsed() ?? {};
    this.inspector.runTool(tool.name, args);
  }

  copyCurl(): void {
    const tool = this.tool();
    if (!tool || !this.editorRef) return;
    const args = this.editorRef.getParsed() ?? {};
    const curl = this.inspector.generateCurl(tool.name, args);
    navigator.clipboard.writeText(curl).then(() => {
      this.curlCopied.set(true);
      setTimeout(() => this.curlCopied.set(false), 2000);
    });
  }

  startSave(): void {
    this.saveName.set('');
    this.savingName.set(true);
  }

  cancelSave(): void {
    this.savingName.set(false);
  }

  confirmSave(): void {
    const tool = this.tool();
    if (!tool || !this.editorRef) return;
    const args = this.editorRef.getParsed() ?? {};
    this.inspector.saveCollection(this.saveName(), tool.name, args);
    this.savingName.set(false);
  }
}
