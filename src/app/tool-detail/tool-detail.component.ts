import { Component, ViewChild, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { InspectorService } from '../inspector.service';
import { JsonEditorComponent } from '../json-editor/json-editor.component';
import { ResponseViewerComponent } from '../response-viewer/response-viewer.component';
import { SchemaFormComponent } from '../schema-form/schema-form.component';

@Component({
  selector: 'app-tool-detail',
  standalone: true,
  imports: [JsonEditorComponent, ResponseViewerComponent, FormsModule, SchemaFormComponent],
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

          <!-- Input mode toggle -->
          @if (hasProperties()) {
            <div class="input-toggle">
              <button class="toggle-btn" [class.active]="useForm()" (click)="useForm.set(true)">Form</button>
              <button class="toggle-btn" [class.active]="!useForm()" (click)="useForm.set(false)">JSON</button>
            </div>
          }

          <div class="call-section">
            @if (useForm() && hasProperties()) {
              <app-schema-form
                [schema]="tool()!.inputSchema"
                (argsChange)="formArgs.set($event)"
              />
            } @else {
              <app-json-editor #editor (runRequested)="run()" />
              @if (!hasProperties()) {
                <div class="no-args-hint">This tool takes no arguments</div>
              }
            }

            <!-- Run row -->
            <div class="run-row">
              <button
                class="btn-primary run-btn"
                (click)="run()"
                [disabled]="(!useForm() && !canRunJson()) || isLoading()"
              >
                @if (isLoading()) { Running… } @else { ▶ Run Tool }
              </button>

              <button class="btn-ghost curl-btn" (click)="copyCurl()" title="Copy as cURL command">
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
                />
                <button class="btn-primary save-confirm-btn" (click)="confirmSave()">Save</button>
                <button class="btn-ghost" (click)="cancelSave()">✕</button>
              }

              <button
                class="btn-ghost batch-toggle-btn"
                [class.active]="showBatch()"
                (click)="toggleBatch()"
                title="Batch runner — run tool N times"
              >⇄ Batch</button>
            </div>

            <!-- Batch runner panel -->
            @if (showBatch()) {
              <div class="batch-panel">
                <div class="batch-controls">
                  <label class="batch-label">
                    Runs
                    <input
                      class="batch-n-input mono"
                      type="number"
                      min="1" max="100"
                      [ngModel]="batchN()"
                      (ngModelChange)="batchN.set(+$event)"
                    />
                  </label>
                  <button
                    class="btn-primary batch-run-btn"
                    (click)="runBatch()"
                    [disabled]="isBatchRunning()"
                  >
                    @if (isBatchRunning()) { Running {{ batchProgress() }}/{{ batchTotal() }}… } @else { ▶ Run Batch }
                  </button>
                </div>

                @if (isBatchRunning()) {
                  <div class="batch-progress-wrap">
                    <div class="batch-progress-bar">
                      <div class="batch-progress-fill" [style.width.%]="batchPct()"></div>
                    </div>
                    <span class="batch-pct">{{ batchPct() }}%</span>
                  </div>
                }

                @if (batchResult(); as r) {
                  <div class="batch-results">
                    <div class="batch-stat">
                      <span class="batch-stat-label">Total</span>
                      <span class="batch-stat-value">{{ r.total }}</span>
                    </div>
                    <div class="batch-stat">
                      <span class="batch-stat-label success">Success</span>
                      <span class="batch-stat-value success">{{ r.success }}</span>
                    </div>
                    @if (r.errors > 0) {
                      <div class="batch-stat">
                        <span class="batch-stat-label error">Errors</span>
                        <span class="batch-stat-value error">{{ r.errors }}</span>
                      </div>
                    }
                    <div class="batch-stat">
                      <span class="batch-stat-label">Avg</span>
                      <span class="batch-stat-value">{{ r.avgMs }}ms</span>
                    </div>
                    <div class="batch-stat">
                      <span class="batch-stat-label">Min</span>
                      <span class="batch-stat-value">{{ r.minMs }}ms</span>
                    </div>
                    <div class="batch-stat">
                      <span class="batch-stat-label">Max</span>
                      <span class="batch-stat-value">{{ r.maxMs }}ms</span>
                    </div>
                  </div>
                  <!-- Mini latency chart -->
                  @if (r.durations.length > 2) {
                    <div class="batch-chart" [title]="'Latency per run'">
                      @for (d of r.durations; track $index) {
                        <div
                          class="batch-bar"
                          [style.height.%]="barHeight(d, r.minMs, r.maxMs)"
                          [title]="d + 'ms'"
                        ></div>
                      }
                    </div>
                  }
                }
              </div>
            }

            <app-response-viewer #viewer />
          </div>
        </div>
      }
    </section>
  `,
  styles: [`
    .detail { overflow-y: auto; padding: 20px; display: flex; flex-direction: column; }
    .empty-state {
      display: flex; flex-direction: column; align-items: center; justify-content: center;
      height: 100%; gap: 8px; color: var(--text-muted);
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
    .call-section { display: flex; flex-direction: column; gap: 10px; }
    .input-toggle {
      display: flex; gap: 2px; padding: 2px; background: var(--bg); border: 1px solid var(--border);
      border-radius: var(--radius-sm); width: fit-content;
    }
    .toggle-btn {
      padding: 4px 14px; font-size: 12px; border-radius: calc(var(--radius-sm) - 1px);
      background: transparent; color: var(--text-muted); cursor: pointer; border: none;
      transition: all 0.15s;
    }
    .toggle-btn.active { background: var(--accent); color: #fff; }
    .toggle-btn:hover:not(.active) { color: var(--text); }
    .no-args-hint { font-size: 12px; color: var(--text-muted); padding: 6px 0; font-style: italic; }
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
    .batch-toggle-btn { padding: 6px 12px; font-size: 12px; }
    .batch-toggle-btn.active { border-color: var(--accent); color: var(--accent); }

    /* Batch panel */
    .batch-panel {
      background: var(--bg); border: 1px solid var(--border); border-radius: var(--radius-sm);
      padding: 14px 16px; display: flex; flex-direction: column; gap: 12px;
    }
    .batch-controls { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
    .batch-label { display: flex; align-items: center; gap: 8px; font-size: 12px; color: var(--text-muted); }
    .batch-n-input {
      width: 72px; padding: 4px 8px; font-size: 12px; background: var(--bg-panel);
      border: 1px solid var(--border); color: var(--text); border-radius: var(--radius-sm);
      text-align: center;
    }
    .batch-n-input:focus { border-color: var(--accent); outline: none; }
    .batch-run-btn { padding: 6px 16px; font-size: 12px; }
    .batch-progress-wrap { display: flex; align-items: center; gap: 10px; }
    .batch-progress-bar {
      flex: 1; height: 6px; background: var(--border); border-radius: 999px; overflow: hidden;
    }
    .batch-progress-fill {
      height: 100%; background: var(--accent); border-radius: 999px;
      transition: width 0.1s linear;
    }
    .batch-pct { font-size: 11px; color: var(--text-muted); font-family: var(--mono); min-width: 32px; }
    .batch-results { display: flex; gap: 16px; flex-wrap: wrap; }
    .batch-stat { display: flex; flex-direction: column; align-items: center; gap: 2px; }
    .batch-stat-label { font-size: 10px; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.05em; }
    .batch-stat-label.success { color: var(--success); }
    .batch-stat-label.error { color: var(--error); }
    .batch-stat-value { font-size: 16px; font-weight: 600; color: var(--text); font-family: var(--mono); }
    .batch-stat-value.success { color: var(--success); }
    .batch-stat-value.error { color: var(--error); }
    .batch-chart {
      display: flex; align-items: flex-end; gap: 2px; height: 40px; padding-top: 4px;
      border-top: 1px solid var(--border);
    }
    .batch-bar {
      flex: 1; min-height: 2px; max-height: 100%; background: var(--accent);
      border-radius: 1px; opacity: 0.7; transition: opacity 0.1s;
    }
    .batch-bar:hover { opacity: 1; }
  `],
})
export class ToolDetailComponent {
  @ViewChild('editor') editorRef?: JsonEditorComponent;

  private inspector = inject(InspectorService);
  readonly tool = this.inspector.selectedTool;
  readonly isConnected = this.inspector.isConnected;
  readonly isLoading = this.inspector.isLoading;
  readonly isBatchRunning = this.inspector.isBatchRunning;
  readonly batchProgress = this.inspector.batchProgress;
  readonly batchTotal = this.inspector.batchTotal;
  readonly batchResult = this.inspector.batchResult;

  readonly curlCopied = signal(false);
  readonly savingName = signal(false);
  readonly saveName = signal('');
  readonly useForm = signal(true);
  readonly formArgs = signal<Record<string, unknown>>({});
  readonly showBatch = signal(false);
  readonly batchN = signal(10);

  readonly batchPct = computed(() => {
    const total = this.batchTotal();
    if (!total) return 0;
    return Math.round((this.batchProgress() / total) * 100);
  });

  toggleBatch(): void {
    this.showBatch.set(!this.showBatch());
  }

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

  constructor() {}

  isRequired(key: string): boolean {
    return this.requiredProps().includes(key);
  }

  canRunJson(): boolean {
    return this.editorRef?.isValid() ?? true;
  }

  private getArgs(): Record<string, unknown> {
    if (this.useForm() && this.hasProperties()) return this.formArgs();
    return this.editorRef?.getParsed() ?? {};
  }

  run(): void {
    const tool = this.tool();
    if (!tool) return;
    this.inspector.runTool(tool.name, this.getArgs());
  }

  runBatch(): void {
    const tool = this.tool();
    if (!tool) return;
    this.inspector.runToolBatch(tool.name, this.getArgs(), this.batchN());
  }

  barHeight(d: number, min: number, max: number): number {
    if (max === min) return 50;
    return 15 + Math.round(((d - min) / (max - min)) * 85);
  }

  copyCurl(): void {
    const tool = this.tool();
    if (!tool) return;
    const curl = this.inspector.generateCurl(tool.name, this.getArgs());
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
    if (!tool) return;
    this.inspector.saveCollection(this.saveName(), tool.name, this.getArgs());
    this.savingName.set(false);
  }
}
