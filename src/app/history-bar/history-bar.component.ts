import { Component, inject } from '@angular/core';
import { CallHistoryEntry, InspectorService } from '../inspector.service';

@Component({
  selector: 'app-history-bar',
  standalone: true,
  host: { style: 'display: flex; align-items: center; overflow: hidden;' },
  template: `
    <div class="history-bar">
      <span class="history-label">History</span>
      <div class="history-scroll">
        @if (!history().length) {
          <span class="history-empty">No calls yet</span>
        }
        @for (entry of history(); track entry.id) {
          <button
            class="history-entry"
            [class.error]="entry.error"
            (click)="replay(entry)"
            [title]="entry.toolName + ' — ' + entry.durationMs + 'ms'"
          >
            <span class="entry-name mono">{{ entry.toolName }}</span>
            <span class="entry-duration">{{ entry.durationMs }}ms</span>
          </button>
        }
      </div>
      @if (history().length) {
        <button class="btn-ghost clear-btn" (click)="clear()">Clear</button>
      }
    </div>
  `,
  styles: [`
    .history-bar {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 0 12px;
      background: var(--bg-panel);
      border-top: 1px solid var(--border);
      overflow: hidden;
    }
    .history-label {
      font-size: 11px;
      font-weight: 600;
      color: var(--text-muted);
      text-transform: uppercase;
      letter-spacing: 0.06em;
      white-space: nowrap;
      flex-shrink: 0;
    }
    .history-scroll {
      display: flex;
      align-items: center;
      gap: 4px;
      overflow-x: auto;
      flex: 1;
      scrollbar-width: none;
    }
    .history-scroll::-webkit-scrollbar { display: none; }
    .history-empty { font-size: 12px; color: var(--text-muted); padding: 0 4px; }
    .history-entry {
      display: flex;
      align-items: center;
      gap: 5px;
      padding: 3px 8px;
      background: var(--bg-hover);
      border-radius: 12px;
      white-space: nowrap;
      flex-shrink: 0;
      transition: background 0.1s;
    }
    .history-entry:hover { background: var(--bg-active); }
    .history-entry.error { background: rgba(248,113,113,0.1); }
    .history-entry.error:hover { background: rgba(248,113,113,0.2); }
    .entry-name { font-size: 11px; color: var(--text); }
    .entry-duration { font-size: 10px; color: var(--text-muted); }
    .clear-btn { font-size: 11px; padding: 2px 8px; flex-shrink: 0; }
  `],
})
export class HistoryBarComponent {
  private inspector = inject(InspectorService);
  readonly history = this.inspector.history;

  replay(entry: CallHistoryEntry): void {
    this.inspector.replayHistoryEntry(entry);
  }

  clear(): void {
    this.inspector.history.set([]);
  }
}
