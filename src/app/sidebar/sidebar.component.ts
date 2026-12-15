import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { InspectorService } from '../inspector.service';
import { McpTool, McpResource, McpPrompt } from '@niklascoding/ngx-mcp';
import { CollectionsComponent } from '../collections/collections.component';

@Component({
  selector: 'app-sidebar',
  standalone: true,
  imports: [FormsModule, CollectionsComponent],
  host: { style: 'display: flex; flex-direction: column; overflow-y: auto;' },
  template: `
    <aside class="sidebar">
      <!-- Search -->
      @if (tools().length > 3) {
        <div class="search-wrap">
          <input
            class="search-input"
            type="search"
            placeholder="Filter tools…"
            [ngModel]="searchQuery()"
            (ngModelChange)="searchQuery.set($event)"
          />
        </div>
      }

      <!-- Tools -->
      <div class="section-label">
        Tools
        @if (filteredTools().length) {
          <span class="badge badge-count">{{ filteredTools().length }}</span>
        }
      </div>
      @if (filteredTools().length) {
        <ul class="item-list">
          @for (tool of filteredTools(); track tool.name) {
            <li
              class="item"
              [class.active]="selectedTool()?.name === tool.name"
              (click)="select(tool)"
              [title]="tool.description || tool.name"
            >
              <span class="item-dot" [class.active]="selectedTool()?.name === tool.name"></span>
              <div class="item-content">
                <span class="item-name mono">{{ tool.name }}</span>
                @if (tool.description) {
                  <span class="item-desc">{{ tool.description }}</span>
                }
              </div>
            </li>
          }
        </ul>
      } @else {
        <p class="empty">{{ isConnected() ? (searchQuery() ? 'No match' : 'No tools') : 'Not connected' }}</p>
      }

      <!-- Resources -->
      <div class="section-label">
        Resources
        @if (resources().length) {
          <span class="badge badge-count">{{ resources().length }}</span>
        }
      </div>
      @if (resources().length) {
        <ul class="item-list">
          @for (res of resources(); track res.uri) {
            <li class="item">
              <span class="item-dot"></span>
              <span class="item-name mono">{{ res.name }}</span>
            </li>
          }
        </ul>
      } @else {
        <p class="empty">None</p>
      }

      <!-- Prompts -->
      <div class="section-label">
        Prompts
        @if (prompts().length) {
          <span class="badge badge-count">{{ prompts().length }}</span>
        }
      </div>
      @if (prompts().length) {
        <ul class="item-list">
          @for (prompt of prompts(); track prompt.name) {
            <li class="item">
              <span class="item-dot"></span>
              <span class="item-name mono">{{ prompt.name }}</span>
            </li>
          }
        </ul>
      } @else {
        <p class="empty">None</p>
      }

      <app-collections />
    </aside>
  `,
  styles: [`
    .sidebar {
      border-right: 1px solid var(--border);
      overflow-y: auto;
      background: var(--bg-panel);
    }
    .search-wrap { padding: 8px 10px 4px; }
    .search-input {
      width: 100%; padding: 5px 9px; font-size: 12px;
      background: var(--bg); border: 1px solid var(--border); color: var(--text);
      border-radius: var(--radius-sm); box-sizing: border-box;
    }
    .search-input:focus { border-color: var(--accent); outline: none; }
    .search-input::placeholder { color: var(--text-muted); }
    .section-label {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding-right: 12px;
    }
    .item-list {
      list-style: none;
      padding: 0 0 4px 0;
    }
    .item {
      display: flex;
      align-items: flex-start;
      gap: 8px;
      padding: 7px 12px;
      cursor: pointer;
      border-radius: 0;
      transition: background 0.1s;
    }
    .item-content {
      display: flex;
      flex-direction: column;
      gap: 1px;
      overflow: hidden;
    }
    .item-dot { margin-top: 5px; }
    .item:hover { background: var(--bg-hover); }
    .item.active { background: var(--bg-active); }
    .item-dot {
      width: 5px; height: 5px;
      border-radius: 50%;
      background: var(--border);
      flex-shrink: 0;
      transition: background 0.15s;
    }
    .item-dot.active { background: var(--accent); }
    .item.active .item-dot { background: var(--accent); }
    .item-name {
      color: var(--text);
      font-size: 12px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .item-desc {
      font-size: 11px;
      color: var(--text-muted);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      line-height: 1.3;
    }
    .item.active .item-name { color: var(--accent); }
    .empty {
      padding: 4px 12px 10px;
      color: var(--text-muted);
      font-size: 12px;
    }
  `],
})
export class SidebarComponent {
  private inspector = inject(InspectorService);
  readonly tools = this.inspector.tools;
  readonly resources = this.inspector.resources;
  readonly prompts = this.inspector.prompts;
  readonly selectedTool = this.inspector.selectedTool;
  readonly isConnected = this.inspector.isConnected;
  readonly searchQuery = signal('');

  readonly filteredTools = computed(() => {
    const q = this.searchQuery().toLowerCase().trim();
    if (!q) return this.tools();
    return this.tools().filter(
      (t) => t.name.toLowerCase().includes(q) || (t.description ?? '').toLowerCase().includes(q),
    );
  });

  select(tool: McpTool): void {
    this.inspector.selectTool(tool);
  }
}
