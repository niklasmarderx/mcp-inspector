import { Component, computed, inject, signal, effect } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { McpJsonSchema } from '@niklascoding/ngx-mcp';
import { InspectorService } from '../inspector.service';
import { ResponseViewerComponent } from '../response-viewer/response-viewer.component';

@Component({
  selector: 'app-json-editor',
  standalone: true,
  imports: [FormsModule],
  template: `
    <div class="editor-wrap">
      <div class="editor-toolbar">
        <span class="editor-label">Arguments</span>
        <div class="editor-actions">
          <button class="btn-ghost btn-sm" (click)="format()" title="Format JSON">&#123;&#125;</button>
          <button class="btn-ghost btn-sm" (click)="reset()" title="Reset to schema defaults">Reset</button>
        </div>
      </div>
      <textarea
        class="json-textarea mono"
        [class.valid]="isValid()"
        [class.invalid]="!isValid() && value().length > 0"
        [ngModel]="value()"
        (ngModelChange)="value.set($event)"
        spellcheck="false"
        rows="8"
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
      align-items: center;
    }
    .editor-label { font-size: 11px; font-weight: 600; color: var(--text-muted); letter-spacing: 0.06em; text-transform: uppercase; }
    .editor-actions { display: flex; gap: 4px; }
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
    }
    .json-textarea.valid { border-color: rgba(74,222,128,0.4); }
    .json-textarea.invalid { border-color: var(--error); }
    .json-error { color: var(--error); font-size: 11px; font-family: var(--mono); }
  `],
})
export class JsonEditorComponent {
  readonly value = signal('{}');
  readonly schema = signal<McpJsonSchema | null>(null);

  readonly isValid = computed(() => {
    try { JSON.parse(this.value()); return true; } catch { return false; }
  });

  readonly parseError = computed(() => {
    try { JSON.parse(this.value()); return null; }
    catch (e) { return e instanceof Error ? e.message : 'Invalid JSON'; }
  });

  getParsed(): Record<string, unknown> | null {
    try { return JSON.parse(this.value()); } catch { return null; }
  }

  setSchema(schema: McpJsonSchema): void {
    this.schema.set(schema);
    this.value.set(this.generateSkeleton(schema));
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
    const obj: Record<string, unknown> = {};
    for (const [key, prop] of Object.entries(schema.properties ?? {})) {
      if (prop.type === 'number' || prop.type === 'integer') obj[key] = 0;
      else if (prop.type === 'boolean') obj[key] = false;
      else if (prop.type === 'array') obj[key] = [];
      else if (prop.type === 'object') obj[key] = {};
      else obj[key] = '';
    }
    return JSON.stringify(obj, null, 2);
  }
}
