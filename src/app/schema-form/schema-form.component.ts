import { Component, OnInit, computed, effect, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

export interface SchemaField {
  key: string;
  type: string;
  description: string;
  enum: string[] | null;
  required: boolean;
  default: unknown;
  multiline: boolean;
  minimum?: number;
  maximum?: number;
}

function parseFields(schema: any): SchemaField[] {
  if (!schema?.properties) return [];
  const required: string[] = schema.required ?? [];
  return Object.entries(schema.properties).map(([key, raw]: [string, any]) => {
    const desc: string = raw.description ?? '';
    const multiline = desc.toLowerCase().includes('multiline') ||
      desc.toLowerCase().includes('content') ||
      desc.toLowerCase().includes('body') ||
      (raw.type === 'string' && (raw.format === 'textarea' || (desc.length > 60)));
    return {
      key,
      type: raw.type ?? 'string',
      description: desc,
      enum: raw.enum?.length ? raw.enum.map(String) : null,
      required: required.includes(key),
      default: raw.default,
      minimum: raw.minimum,
      maximum: raw.maximum,
      multiline: multiline && !raw.enum,
    };
  });
}

function defaultValue(field: SchemaField): unknown {
  if (field.default !== undefined) return field.default;
  if (field.enum) return field.enum[0];
  if (field.type === 'boolean') return false;
  if (field.type === 'number' || field.type === 'integer') return '';
  if (field.type === 'array') return '';
  return '';
}

@Component({
  selector: 'app-schema-form',
  standalone: true,
  imports: [FormsModule],
  template: `
    <div class="schema-form">
      @for (field of fields(); track field.key) {
        <div class="form-field">
          <label class="form-label">
            <span class="form-key mono">{{ field.key }}</span>
            <span class="form-tags">
              <span class="form-type-chip">{{ field.type }}</span>
              @if (field.required) { <span class="req-chip">required</span> }
            </span>
          </label>
          @if (field.description) {
            <p class="form-desc">{{ field.description }}</p>
          }
          @if (field.enum) {
            <select class="form-select" [ngModel]="getVal(field.key)" (ngModelChange)="set(field.key, $event)">
              @if (!field.required) { <option value="">— optional —</option> }
              @for (opt of field.enum; track opt) {
                <option [value]="opt">{{ opt }}</option>
              }
            </select>
          } @else if (field.type === 'boolean') {
            <label class="form-checkbox-row">
              <input type="checkbox" class="form-checkbox"
                [ngModel]="getVal(field.key)"
                (ngModelChange)="set(field.key, $event)" />
              <span class="checkbox-label">{{ field.key }}</span>
            </label>
          } @else if (field.type === 'number' || field.type === 'integer') {
            <input class="form-input" type="number"
              [min]="field.minimum ?? null"
              [max]="field.maximum ?? null"
              [ngModel]="getVal(field.key)"
              (ngModelChange)="set(field.key, $event === '' ? '' : +$event)"
              [placeholder]="field.description" />
          } @else if (field.multiline) {
            <textarea class="form-textarea" rows="4"
              [ngModel]="getVal(field.key)"
              (ngModelChange)="set(field.key, $event)"
              [placeholder]="field.description || field.key"></textarea>
          } @else {
            <input class="form-input" type="text"
              [ngModel]="getVal(field.key)"
              (ngModelChange)="set(field.key, $event)"
              [placeholder]="field.description || field.key" />
          }
        </div>
      }
      @if (fields().length === 0) {
        <div class="no-args">No arguments — just click Run</div>
      }
    </div>
  `,
  styles: [`
    .schema-form { display: flex; flex-direction: column; gap: 12px; }
    .form-field { display: flex; flex-direction: column; gap: 4px; }
    .form-label { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
    .form-key { font-size: 12px; font-weight: 600; color: var(--text); }
    .form-tags { display: flex; gap: 4px; align-items: center; }
    .form-type-chip {
      font-size: 10px; padding: 1px 6px; border-radius: 4px;
      background: rgba(255,255,255,0.05); color: var(--text-muted); border: 1px solid var(--border);
    }
    .req-chip {
      font-size: 10px; padding: 1px 6px; border-radius: 4px;
      background: rgba(248,113,113,0.1); color: var(--error); border: 1px solid rgba(248,113,113,0.2);
    }
    .form-desc { font-size: 11px; color: var(--text-muted); margin: 0; line-height: 1.4; }
    .form-input, .form-select, .form-textarea {
      padding: 7px 10px; font-size: 12px; font-family: var(--mono);
      background: var(--bg); border: 1px solid var(--border); color: var(--text);
      border-radius: var(--radius-sm); width: 100%; box-sizing: border-box;
      transition: border-color 0.15s;
    }
    .form-input:focus, .form-select:focus, .form-textarea:focus {
      border-color: var(--accent); outline: none; box-shadow: 0 0 0 2px rgba(124,106,247,0.15);
    }
    .form-textarea { resize: vertical; min-height: 80px; line-height: 1.5; }
    .form-select { cursor: pointer; }
    .form-checkbox-row { display: flex; align-items: center; gap: 8px; cursor: pointer; }
    .form-checkbox { width: 15px; height: 15px; cursor: pointer; accent-color: var(--accent); }
    .checkbox-label { font-size: 13px; color: var(--text); }
    .no-args { font-size: 13px; color: var(--text-muted); padding: 8px 0; font-style: italic; }
  `],
})
export class SchemaFormComponent {
  readonly schema = input.required<any>();
  readonly argsChange = output<Record<string, unknown>>();

  readonly fields = computed(() => parseFields(this.schema()));
  private vals = signal<Record<string, unknown>>({});

  constructor() {
    effect(() => {
      const fields = this.fields();
      const defaults: Record<string, unknown> = {};
      for (const f of fields) defaults[f.key] = defaultValue(f);
      this.vals.set(defaults);
      this.argsChange.emit(defaults);
    }, { allowSignalWrites: true });
  }

  getVal(key: string): unknown {
    return this.vals()[key] ?? '';
  }

  set(key: string, value: unknown): void {
    this.vals.update((v) => ({ ...v, [key]: value }));
    this.argsChange.emit(this.getArgs());
  }

  getArgs(): Record<string, unknown> {
    const fields = this.fields();
    const vals = this.vals();
    const result: Record<string, unknown> = {};
    for (const f of fields) {
      const v = vals[f.key];
      if (v === '' || v === null || v === undefined) continue;
      if (f.type === 'array') {
        try { result[f.key] = JSON.parse(String(v)); }
        catch { result[f.key] = String(v).split(',').map((s) => s.trim()).filter(Boolean); }
      } else {
        result[f.key] = v;
      }
    }
    return result;
  }
}
