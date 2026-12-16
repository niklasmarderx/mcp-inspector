import { Component, ElementRef, ViewChild, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { InspectorService, SavedCollection } from '../inspector.service';

@Component({
  selector: 'app-collections',
  standalone: true,
  imports: [FormsModule],
  template: `
    <div class="coll-wrap">
      <div class="section-label coll-header">
        Saved
        @if (collections().length) {
          <span class="badge badge-count">{{ collections().length }}</span>
        }
        <span class="coll-actions">
          <button class="btn-ghost icon-btn" title="Import collections" (click)="triggerImport()">↓</button>
          @if (collections().length) {
            <button class="btn-ghost icon-btn" title="Export collections" (click)="exportAll()">↑</button>
          }
        </span>
      </div>

      @if (!collections().length) {
        <p class="coll-empty">Save a tool call with the&nbsp;<strong>Save</strong> button to reuse it here.</p>
      } @else {
        <ul class="coll-list">
          @for (c of collections(); track c.id) {
            <li class="coll-item" [title]="c.toolName + ' @ ' + c.serverUrl">
              <button class="coll-load" (click)="load(c)">
                <span class="coll-name">{{ c.name }}</span>
                <span class="coll-tool mono">{{ c.toolName }}</span>
              </button>
              <button class="coll-delete btn-ghost" (click)="remove(c.id)" title="Delete">×</button>
            </li>
          }
        </ul>
      }

      <!-- Hidden file input for import -->
      <input
        #fileInput
        type="file"
        accept="application/json,.json"
        style="display:none"
        (change)="handleImport($event)"
      />

      @if (importMsg()) {
        <p class="import-msg" [class.import-err]="importErr()">{{ importMsg() }}</p>
      }
    </div>
  `,
  styles: [`
    .coll-wrap { border-top: 1px solid var(--border); }
    .coll-header {
      display: flex; align-items: center; padding-right: 4px;
    }
    .coll-header .badge-count { margin-left: 4px; flex: 1; }
    .coll-actions { display: flex; gap: 2px; margin-left: auto; }
    .icon-btn {
      padding: 2px 7px; font-size: 13px; color: var(--text-muted); background: transparent;
      border: none; border-radius: var(--radius-sm); cursor: pointer; line-height: 1;
    }
    .icon-btn:hover { color: var(--text); background: var(--bg-hover); }
    .coll-empty { font-size: 11px; color: var(--text-muted); padding: 4px 12px 10px; line-height: 1.5; }
    .coll-empty strong { color: var(--text-label); }
    .coll-list { list-style: none; padding: 0 0 6px; }
    .coll-item {
      display: flex; align-items: center; gap: 2px; padding: 0 4px 0 12px;
      transition: background 0.1s;
    }
    .coll-item:hover { background: var(--bg-hover); }
    .coll-load {
      flex: 1; display: flex; flex-direction: column; gap: 1px;
      background: none; border: none; padding: 6px 0; text-align: left; cursor: pointer;
      min-width: 0;
    }
    .coll-name { font-size: 12px; color: var(--text); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .coll-tool { font-size: 10px; color: var(--text-muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .coll-delete {
      flex-shrink: 0; border: none; padding: 2px 7px; font-size: 14px;
      color: var(--text-muted); background: transparent; border-radius: var(--radius-sm);
    }
    .coll-delete:hover { color: var(--error); background: rgba(248,113,113,0.1); }
    .import-msg { font-size: 11px; padding: 3px 12px 6px; }
    .import-msg:not(.import-err) { color: var(--success); }
    .import-err { color: var(--error); }
  `],
})
export class CollectionsComponent {
  @ViewChild('fileInput') private fileInputRef!: ElementRef<HTMLInputElement>;
  private inspector = inject(InspectorService);
  readonly collections = this.inspector.collections;
  readonly importMsg = signal('');
  readonly importErr = signal(false);

  load(c: SavedCollection): void {
    const error = this.inspector.loadCollection(c);
    this.importMsg.set(error ?? '');
    this.importErr.set(!!error);
  }

  remove(id: string): void {
    this.inspector.deleteCollection(id);
  }

  exportAll(): void {
    const data = JSON.stringify(this.collections(), null, 2);
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mcp-collections-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  triggerImport(): void {
    this.fileInputRef.nativeElement.click();
  }

  handleImport(event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const parsed = JSON.parse(e.target?.result as string);
        if (!Array.isArray(parsed)) throw new Error('Expected an array');
        const valid = parsed.filter(
          (c) => typeof c === 'object' && c !== null && 'toolName' in c && 'args' in c,
        ) as SavedCollection[];
        const existing = this.collections();
        const existingIds = new Set(existing.map((c) => c.id));
        const newOnes = valid.filter((c) => !existingIds.has(c.id));
        const merged = [...newOnes, ...existing].slice(0, 50);
        this.inspector.importCollections(merged);
        this.importMsg.set(`✓ Imported ${newOnes.length} collection${newOnes.length !== 1 ? 's' : ''}`);
        this.importErr.set(false);
      } catch (err) {
        this.importMsg.set('✗ Invalid file format');
        this.importErr.set(true);
      }
      setTimeout(() => this.importMsg.set(''), 3000);
      (event.target as HTMLInputElement).value = '';
    };
    reader.readAsText(file);
  }
}
