import { Component, ViewChild, computed, inject } from '@angular/core';
import { McpJsonSchema } from '@niklascoding/ngx-mcp';
import { InspectorService } from '../inspector.service';
import { JsonEditorComponent } from '../json-editor/json-editor.component';
import { ResponseViewerComponent } from '../response-viewer/response-viewer.component';

@Component({
  selector: 'app-tool-detail',
  standalone: true,
  imports: [JsonEditorComponent, ResponseViewerComponent],
  host: { style: 'display: flex; flex-direction: column; overflow-y: auto;' },
  template: `
    <section class="detail">
      @if (!isConnected()) {
        <div class="empty-state">
          <div class="empty-icon">⬡</div>
          <p class="empty-title">No server connected</p>
          <p class="empty-hint">Enter a server URL above and click Connect</p>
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
          }

          <div class="call-section">
            <app-json-editor #editor (runRequested)="run()" />

            <button
              class="btn-primary run-btn"
              (click)="run()"
              [disabled]="!editor.isValid() || isLoading()"
            >
              @if (isLoading()) { Running… } @else { ▶ Run Tool }
            </button>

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
    .run-btn { align-self: flex-start; padding: 8px 20px; font-size: 13px; font-weight: 500; }
  `],
})
export class ToolDetailComponent {
  @ViewChild('editor') editorRef!: JsonEditorComponent;

  private inspector = inject(InspectorService);
  readonly tool = this.inspector.selectedTool;
  readonly isConnected = this.inspector.isConnected;
  readonly isLoading = this.inspector.isLoading;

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

  constructor() {}

  isRequired(key: string): boolean {
    return this.requiredProps().includes(key);
  }

  getEnum(key: string): string[] | null {
    const prop = (this.tool()?.inputSchema.properties ?? {})[key] as any;
    return prop?.enum?.length ? prop.enum : null;
  }

  run(): void {
    const tool = this.tool();
    if (!tool || !this.editorRef) return;
    const args = this.editorRef.getParsed() ?? {};
    this.inspector.runTool(tool.name, args);
  }
}
