import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { InspectorService } from '../inspector.service';
import { McpTool } from '@niklascoding/ngx-mcp';
import { CollectionsComponent } from '../collections/collections.component';

interface ToolGroup {
  prefix: string;
  label: string;
  tools: McpTool[];
  collapsed: boolean;
}

function buildGroups(tools: McpTool[]): ToolGroup[] {
  const prefixMap = new Map<string, McpTool[]>();
  for (const t of tools) {
    const sep = t.name.indexOf('_');
    const prefix = sep > 0 ? t.name.slice(0, sep) : '';
    const list = prefixMap.get(prefix) ?? [];
    list.push(t);
    prefixMap.set(prefix, list);
  }
  const groups: ToolGroup[] = [];
  let ungrouped: McpTool[] = [];
  for (const [prefix, list] of prefixMap) {
    if (prefix && list.length >= 2) {
      groups.push({ prefix, label: prefix, tools: list, collapsed: false });
    } else {
      ungrouped = ungrouped.concat(list);
    }
  }
  groups.sort((a, b) => a.label.localeCompare(b.label));
  if (ungrouped.length) {
    groups.unshift({ prefix: '', label: '', tools: ungrouped, collapsed: false });
  }
  return groups;
}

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

      <!-- Tools header -->
      <div class="section-label">
        Tools
        @if (filteredTools().length) {
          <span class="badge badge-count">{{ filteredTools().length }}</span>
        }
      </div>

      <!-- Pinned / Favorites -->
      @if (favTools().length && !searchQuery()) {
        <div class="pin-label">
          <span>Pinned</span>
        </div>
        <ul class="item-list">
          @for (tool of favTools(); track tool.name) {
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
              <button class="fav-btn active" (click)="toggleFav(tool.name, $event)" title="Unpin">★</button>
            </li>
          }
        </ul>
        <div class="pin-sep"></div>
      }

      @if (filteredTools().length) {
        <!-- Grouped view -->
        @if (!searchQuery() && showGroups()) {
          @for (group of toolGroups(); track group.prefix) {
            @if (group.label) {
              <button class="group-header" (click)="toggleGroup(group.prefix)">
                <span class="group-arrow">{{ group.collapsed ? '▶' : '▼' }}</span>
                <span class="group-label mono">{{ group.label }}</span>
                <span class="badge badge-count">{{ group.tools.length }}</span>
              </button>
            }
            @if (!group.collapsed) {
              <ul class="item-list" [class.indent]="!!group.label">
                @for (tool of group.tools; track tool.name) {
                  <li
                    class="item"
                    [class.active]="selectedTool()?.name === tool.name"
                    (click)="select(tool)"
                    [title]="tool.description || tool.name"
                  >
                    <span class="item-dot" [class.active]="selectedTool()?.name === tool.name"></span>
                    <div class="item-content">
                      <span class="item-name mono">{{ group.label ? tool.name.slice(group.label.length + 1) : tool.name }}</span>
                      @if (tool.description) {
                        <span class="item-desc">{{ tool.description }}</span>
                      }
                    </div>
                    <button class="fav-btn" [class.active]="isFav(tool.name)" (click)="toggleFav(tool.name, $event)" [title]="isFav(tool.name) ? 'Unpin' : 'Pin to top'">
                      {{ isFav(tool.name) ? '★' : '☆' }}
                    </button>
                  </li>
                }
              </ul>
            }
          }
        } @else {
          <!-- Flat view -->
          <ul class="item-list">
            @for (tool of mainTools(); track tool.name) {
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
                <button class="fav-btn" [class.active]="isFav(tool.name)" (click)="toggleFav(tool.name, $event)" [title]="isFav(tool.name) ? 'Unpin' : 'Pin to top'">
                  {{ isFav(tool.name) ? '★' : '☆' }}
                </button>
              </li>
            }
          </ul>
        }
      } @else if (!favTools().length || searchQuery()) {
        <p class="empty">{{ isConnected() ? (searchQuery() ? 'No match' : 'No tools') : 'Not connected' }}</p>
      }

      <!-- Resources -->
      <div class="section-label">
        Resources
        @if (resources().length) { <span class="badge badge-count">{{ resources().length }}</span> }
      </div>
      @if (resources().length) {
        <ul class="item-list">
          @for (res of resources(); track res.uri) {
            <li class="item"><span class="item-dot"></span><span class="item-name mono">{{ res.name }}</span></li>
          }
        </ul>
      } @else { <p class="empty">None</p> }

      <!-- Prompts -->
      <div class="section-label">
        Prompts
        @if (prompts().length) { <span class="badge badge-count">{{ prompts().length }}</span> }
      </div>
      @if (prompts().length) {
        <ul class="item-list">
          @for (prompt of prompts(); track prompt.name) {
            <li class="item"><span class="item-dot"></span><span class="item-name mono">{{ prompt.name }}</span></li>
          }
        </ul>
      } @else { <p class="empty">None</p> }

      <app-collections />
    </aside>
  `,
  styles: [`
    .sidebar { border-right: 1px solid var(--border); overflow-y: auto; background: var(--bg-panel); }
    .search-wrap { padding: 8px 10px 4px; }
    .search-input {
      width: 100%; padding: 5px 9px; font-size: 12px;
      background: var(--bg); border: 1px solid var(--border); color: var(--text);
      border-radius: var(--radius-sm); box-sizing: border-box;
    }
    .search-input:focus { border-color: var(--accent); outline: none; }
    .search-input::placeholder { color: var(--text-muted); }
    .section-label { display: flex; align-items: center; justify-content: space-between; padding-right: 12px; }
    .pin-label {
      padding: 2px 12px 2px; font-size: 10px; font-weight: 700; letter-spacing: 0.08em;
      text-transform: uppercase; color: var(--accent); opacity: 0.7;
    }
    .pin-sep { border-top: 1px solid var(--border); margin: 4px 12px 4px; }
    .group-header {
      display: flex; align-items: center; gap: 7px; width: 100%;
      padding: 5px 12px; font-size: 11px; font-weight: 600; letter-spacing: 0.04em;
      text-transform: uppercase; color: var(--text-muted); background: transparent;
      border: none; cursor: pointer; text-align: left; transition: background 0.1s;
    }
    .group-header:hover { background: var(--bg-hover); color: var(--text); }
    .group-arrow { font-size: 9px; color: var(--text-muted); }
    .group-label { flex: 1; }
    .item-list { list-style: none; padding: 0 0 4px 0; }
    .item-list.indent .item { padding-left: 22px; }
    .item {
      display: flex; align-items: flex-start; gap: 8px; padding: 7px 8px 7px 12px;
      cursor: pointer; transition: background 0.1s;
    }
    .item-content { display: flex; flex-direction: column; gap: 1px; overflow: hidden; flex: 1; }
    .item-dot { margin-top: 5px; }
    .item:hover { background: var(--bg-hover); }
    .item.active { background: var(--bg-active); }
    .item-dot { width: 5px; height: 5px; border-radius: 50%; background: var(--border); flex-shrink: 0; transition: background 0.15s; }
    .item-dot.active, .item.active .item-dot { background: var(--accent); }
    .item-name { color: var(--text); font-size: 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .item-desc { font-size: 11px; color: var(--text-muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; line-height: 1.3; }
    .item.active .item-name { color: var(--accent); }
    .fav-btn {
      flex-shrink: 0; background: none; border: none; padding: 1px 4px;
      font-size: 12px; color: var(--text-muted); cursor: pointer; opacity: 0;
      transition: opacity 0.15s, color 0.15s; line-height: 1;
    }
    .item:hover .fav-btn { opacity: 1; }
    .fav-btn.active { opacity: 1; color: #f8b878; }
    .fav-btn:hover { color: #f8b878 !important; }
    .empty { padding: 4px 12px 10px; color: var(--text-muted); font-size: 12px; }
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
  private collapsedGroups = signal<Set<string>>(new Set());

  readonly filteredTools = computed(() => {
    const q = this.searchQuery().toLowerCase().trim();
    if (!q) return this.tools();
    return this.tools().filter(
      (t) => t.name.toLowerCase().includes(q) || (t.description ?? '').toLowerCase().includes(q),
    );
  });

  readonly favTools = computed(() => {
    const favs = this.inspector.favorites();
    return this.tools().filter((t) => favs.includes(t.name));
  });

  // Non-favorite tools for the main list (when not searching, favs are shown separately at top)
  readonly mainTools = computed(() => {
    const q = this.searchQuery().toLowerCase().trim();
    if (q) return this.filteredTools(); // when searching, show all matches
    const favs = this.inspector.favorites();
    return this.tools().filter((t) => !favs.includes(t.name));
  });

  readonly toolGroups = computed(() => {
    const groups = buildGroups(this.mainTools());
    const collapsed = this.collapsedGroups();
    return groups.map((g) => ({ ...g, collapsed: collapsed.has(g.prefix) }));
  });

  readonly showGroups = computed(() => {
    const groups = buildGroups(this.mainTools());
    return groups.some((g) => g.label !== '');
  });

  isFav(name: string): boolean {
    return this.inspector.favorites().includes(name);
  }

  toggleFav(name: string, e: MouseEvent): void {
    e.stopPropagation();
    this.inspector.toggleFavorite(name);
  }

  toggleGroup(prefix: string): void {
    const set = new Set(this.collapsedGroups());
    if (set.has(prefix)) set.delete(prefix); else set.add(prefix);
    this.collapsedGroups.set(set);
  }

  select(tool: McpTool): void {
    this.inspector.selectTool(tool);
  }
}
