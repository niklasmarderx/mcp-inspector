import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { InspectorService, EnvVar } from '../inspector.service';

@Component({
  selector: 'app-env-panel',
  standalone: true,
  imports: [FormsModule],
  template: `
    <div class="env-panel">
      <div class="env-header">
        <span class="env-title">Environment Variables</span>
        <span class="env-hint">Use <code class="mono">{{ lbrace }}varName{{ rbrace }}</code> in the JSON editor — values are substituted before each run</span>
        <button class="btn-ghost btn-sm" (click)="add()">+ Add</button>
      </div>

      @if (!vars().length) {
        <p class="env-empty">No variables defined. Click <strong>+ Add</strong> to create one.</p>
      } @else {
        <div class="env-rows">
          @for (v of vars(); track i; let i = $index) {
            <div class="env-row">
              <input
                class="env-key mono"
                type="text"
                [ngModel]="v.key"
                (ngModelChange)="updateKey(i, $event)"
                placeholder="TOKEN"
              />
              <span class="env-eq">=</span>
              <input
                class="env-val mono"
                type="text"
                [ngModel]="v.value"
                (ngModelChange)="updateValue(i, $event)"
                placeholder="value"
              />
              <button class="env-delete" (click)="remove(i)" title="Remove">×</button>
            </div>
          }
        </div>
      }
    </div>
  `,
  styles: [`
    .env-panel {
      padding: 8px 16px 10px;
      background: var(--bg-panel);
      border-bottom: 1px solid var(--border);
    }
    .env-header { display: flex; align-items: center; gap: 10px; margin-bottom: 6px; flex-wrap: wrap; }
    .env-title { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: var(--text-muted); white-space: nowrap; }
    .env-hint { font-size: 11px; color: var(--text-muted); flex: 1; }
    .env-hint code { background: rgba(124,106,247,0.12); color: var(--accent); padding: 1px 5px; border-radius: 3px; font-size: 11px; }
    .btn-sm { padding: 2px 8px; font-size: 11px; white-space: nowrap; }
    .env-empty { font-size: 11px; color: var(--text-muted); padding: 2px 0 2px; }
    .env-empty strong { color: var(--text-label); }
    .env-rows { display: flex; flex-direction: column; gap: 4px; }
    .env-row { display: flex; align-items: center; gap: 6px; }
    .env-key {
      width: 140px; padding: 4px 8px; font-size: 12px; height: 28px;
      background: var(--bg); border: 1px solid var(--border); color: var(--accent);
      border-radius: var(--radius-sm);
    }
    .env-val {
      flex: 1; padding: 4px 8px; font-size: 12px; height: 28px;
      background: var(--bg); border: 1px solid var(--border); color: var(--text);
      border-radius: var(--radius-sm);
    }
    .env-key:focus, .env-val:focus { border-color: var(--accent); outline: none; }
    .env-eq { color: var(--text-muted); font-size: 13px; }
    .env-delete {
      border: none; padding: 2px 7px; font-size: 14px; color: var(--text-muted);
      background: transparent; border-radius: var(--radius-sm); flex-shrink: 0;
      cursor: pointer;
    }
    .env-delete:hover { color: var(--error); background: rgba(248,113,113,0.1); }
  `],
})
export class EnvPanelComponent {
  private inspector = inject(InspectorService);
  readonly vars = this.inspector.envVars;
  readonly lbrace = '{{';
  readonly rbrace = '}}';

  add(): void {
    this.inspector.setEnvVars([...this.vars(), { key: '', value: '' }]);
  }

  remove(index: number): void {
    this.inspector.setEnvVars(this.vars().filter((_, i) => i !== index));
  }

  updateKey(index: number, key: string): void {
    const updated = this.vars().map((v, i) => i === index ? { ...v, key } : v);
    this.inspector.setEnvVars(updated);
  }

  updateValue(index: number, value: string): void {
    const updated = this.vars().map((v, i) => i === index ? { ...v, value } : v);
    this.inspector.setEnvVars(updated);
  }
}
