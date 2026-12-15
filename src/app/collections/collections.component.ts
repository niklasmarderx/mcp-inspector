import { Component, computed, inject, signal } from '@angular/core';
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
    </div>
  `,
  styles: [`
    .coll-wrap { border-top: 1px solid var(--border); }
    .coll-header { display: flex; align-items: center; justify-content: space-between; padding-right: 12px; }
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
  `],
})
export class CollectionsComponent {
  private inspector = inject(InspectorService);
  readonly collections = this.inspector.collections;

  load(c: SavedCollection): void {
    this.inspector.loadCollection(c);
  }

  remove(id: string): void {
    this.inspector.deleteCollection(id);
  }
}
