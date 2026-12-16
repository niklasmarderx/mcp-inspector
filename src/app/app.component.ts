import { Component, computed, inject, signal, effect } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ConnectBarComponent } from './connect-bar/connect-bar.component';
import { SidebarComponent } from './sidebar/sidebar.component';
import { ToolDetailComponent } from './tool-detail/tool-detail.component';
import { HistoryBarComponent } from './history-bar/history-bar.component';
import { EnvPanelComponent } from './env-panel/env-panel.component';
import { ExportModalComponent } from './export-modal/export-modal.component';
import { InspectorService } from './inspector.service';

const SHORTCUTS = [
  { key: 'j / ↓', desc: 'Next tool in sidebar' },
  { key: 'k / ↑', desc: 'Previous tool in sidebar' },
  { key: '/', desc: 'Focus tool search' },
  { key: 'Cmd+K', desc: 'Open command palette' },
  { key: 'Cmd+E', desc: 'Export tool schemas' },
  { key: 'Cmd+Enter', desc: 'Run selected tool' },
  { key: 'Escape', desc: 'Close overlay' },
  { key: '?', desc: 'Show / hide shortcuts' },
];

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [ConnectBarComponent, SidebarComponent, ToolDetailComponent, HistoryBarComponent, EnvPanelComponent, FormsModule, ExportModalComponent],
  template: `
    <div class="layout" [class.has-env]="showEnv()">
      <header class="topbar">
        <span class="logo">⬡ MCP Inspector</span>
        <app-connect-bar />
        <button
          class="btn-ghost env-toggle"
          (click)="showEnv.set(!showEnv())"
          [class.active]="showEnv()"
          title="Environment variables"
        >
          <span class="env-icon">&#123;&#125;</span> Env
          @if (envCount() > 0) {
            <span class="env-badge">{{ envCount() }}</span>
          }
        </button>
        @if (toolCount() > 0) {
          <button class="btn-ghost export-btn" (click)="showExport.set(true)" title="Export tool schemas (Cmd+E)">
            ↑ Export
          </button>
        }
        <button class="btn-ghost theme-toggle" (click)="toggleTheme()"
          [title]="isDark() ? 'Switch to light theme' : 'Switch to dark theme'">
          {{ isDark() ? '☀' : '🌙' }}
        </button>
        <button class="btn-ghost shortcuts-btn" (click)="showShortcuts.set(!showShortcuts())" title="Keyboard shortcuts (?)">
          ?
        </button>
      </header>

      @if (showEnv()) { <app-env-panel /> }

      <div class="main">
        <app-sidebar />
        <app-tool-detail />
      </div>
      <app-history-bar />
    </div>

    <!-- Export Modal -->
    @if (showExport()) {
      <app-export-modal (close)="showExport.set(false)" />
    }

    <!-- Shortcuts overlay -->
    @if (showShortcuts()) {
      <div class="overlay-backdrop" (click)="showShortcuts.set(false)">
        <div class="shortcuts-panel" (click)="$event.stopPropagation()">
          <div class="shortcuts-header">
            <span class="shortcuts-title">Keyboard Shortcuts</span>
            <button class="btn-ghost btn-sm" (click)="showShortcuts.set(false)">✕</button>
          </div>
          <table class="shortcuts-table">
            @for (s of shortcuts; track s.key) {
              <tr>
                <td><kbd class="kbd mono">{{ s.key }}</kbd></td>
                <td class="shortcut-desc">{{ s.desc }}</td>
              </tr>
            }
          </table>
        </div>
      </div>
    }

    <!-- Command palette -->
    @if (showPalette()) {
      <div class="overlay-backdrop" (click)="closePalette()">
        <div class="palette-panel" (click)="$event.stopPropagation()">
          <div class="palette-search-row">
            <span class="palette-icon">⌘</span>
            <input
              #paletteInput
              class="palette-input"
              type="text"
              placeholder="Search tools…"
              [ngModel]="paletteQuery()"
              (ngModelChange)="onQueryChange($event)"
              (keydown)="onPaletteKey($event)"
              autocomplete="off"
            />
            @if (paletteQuery()) {
              <button class="palette-clear btn-ghost" (click)="paletteQuery.set('')">✕</button>
            }
          </div>
          <div class="palette-results">
            @if (paletteTools().length === 0) {
              <div class="palette-empty">No tools match "{{ paletteQuery() }}"</div>
            }
            @for (tool of paletteTools(); track tool.name; let i = $index) {
              <button
                class="palette-item"
                [class.active]="i === paletteIndex()"
                (click)="selectPaletteTool(tool)"
                (mouseenter)="paletteIndex.set(i)"
              >
                <span class="palette-tool-name mono">{{ tool.name }}</span>
                @if (tool.description) {
                  <span class="palette-tool-desc">{{ tool.description }}</span>
                }
              </button>
            }
          </div>
          @if (paletteTools().length > 0) {
            <div class="palette-footer">
              <span>↑↓ navigate</span>
              <span>↵ select</span>
              <span>Esc close</span>
            </div>
          }
        </div>
      </div>
    }
  `,
  styles: [`
    .layout {
      display: grid; grid-template-rows: 54px 1fr 42px; height: 100vh; overflow: hidden;
    }
    .layout.has-env { grid-template-rows: 54px auto 1fr 42px; }
    .topbar {
      display: flex; align-items: center; gap: 10px; padding: 0 16px;
      background: var(--bg-panel); border-bottom: 1px solid var(--border);
    }
    .logo { font-size: 15px; font-weight: 600; color: var(--accent); white-space: nowrap; letter-spacing: -0.01em; }
    .env-toggle {
      flex-shrink: 0; display: flex; align-items: center; gap: 5px;
      height: 30px; padding: 0 10px; font-size: 12px; white-space: nowrap;
    }
    .env-toggle.active { border-color: var(--accent); color: var(--accent); }
    .env-icon { font-size: 13px; font-family: var(--mono); letter-spacing: -0.1em; }
    .env-badge {
      background: var(--accent); color: #fff; font-size: 10px; font-weight: 700;
      padding: 1px 5px; border-radius: 8px; min-width: 16px; text-align: center;
    }
    .theme-toggle, .shortcuts-btn { flex-shrink: 0; height: 30px; padding: 0 10px; font-size: 14px; }
    .export-btn { flex-shrink: 0; height: 30px; padding: 0 10px; font-size: 12px; }
    .main { display: grid; grid-template-columns: 260px 1fr; overflow: hidden; }

    /* Overlays */
    .overlay-backdrop {
      position: fixed; inset: 0; background: rgba(0,0,0,0.6);
      display: flex; align-items: center; justify-content: center; z-index: 1000;
      animation: fadeIn 0.1s ease;
    }
    @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }

    /* Shortcuts */
    .shortcuts-panel {
      background: var(--bg-panel); border: 1px solid var(--border); border-radius: var(--radius);
      padding: 20px; min-width: 320px; box-shadow: 0 20px 60px rgba(0,0,0,0.5);
      animation: slideUp 0.15s ease;
    }
    @keyframes slideUp { from { transform: translateY(12px); opacity: 0; } to { transform: none; opacity: 1; } }
    .shortcuts-header {
      display: flex; align-items: center; justify-content: space-between; margin-bottom: 16px;
    }
    .shortcuts-title { font-size: 14px; font-weight: 600; color: var(--text); }
    .shortcuts-table { width: 100%; border-collapse: collapse; }
    .shortcuts-table tr { border-bottom: 1px solid var(--border); }
    .shortcuts-table tr:last-child { border-bottom: none; }
    .shortcuts-table td { padding: 8px 4px; vertical-align: middle; }
    .kbd {
      display: inline-block; padding: 2px 7px; background: var(--bg);
      border: 1px solid var(--border); border-radius: var(--radius-sm);
      font-size: 11px; color: var(--accent); white-space: nowrap;
    }
    .shortcut-desc { font-size: 13px; color: var(--text-muted); padding-left: 16px; }

    /* Command Palette */
    .palette-panel {
      background: var(--bg-panel); border: 1px solid var(--border); border-radius: var(--radius);
      width: min(560px, 90vw); box-shadow: 0 24px 72px rgba(0,0,0,0.6);
      animation: slideUp 0.15s ease; overflow: hidden;
    }
    .palette-search-row {
      display: flex; align-items: center; gap: 10px; padding: 12px 16px;
      border-bottom: 1px solid var(--border);
    }
    .palette-icon { font-size: 16px; color: var(--accent); flex-shrink: 0; }
    .palette-input {
      flex: 1; background: transparent; border: none; outline: none;
      font-size: 15px; color: var(--text); font-family: var(--mono);
    }
    .palette-input::placeholder { color: var(--text-muted); }
    .palette-clear { padding: 2px 6px; font-size: 12px; }
    .palette-results { max-height: 380px; overflow-y: auto; }
    .palette-item {
      display: flex; flex-direction: column; gap: 2px;
      width: 100%; padding: 10px 16px; text-align: left; cursor: pointer;
      background: transparent; border: none; border-bottom: 1px solid rgba(255,255,255,0.03);
      transition: background 0.1s;
    }
    .palette-item:last-child { border-bottom: none; }
    .palette-item:hover, .palette-item.active { background: rgba(124,106,247,0.1); }
    .palette-tool-name { font-size: 13px; font-weight: 500; color: var(--text); }
    .palette-tool-desc { font-size: 11px; color: var(--text-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .palette-empty { padding: 24px 16px; font-size: 13px; color: var(--text-muted); text-align: center; }
    .palette-footer {
      display: flex; gap: 16px; padding: 8px 16px;
      border-top: 1px solid var(--border); font-size: 11px; color: var(--text-muted);
    }
  `],
})
export class AppComponent {
  private inspector = inject(InspectorService);
  readonly showEnv = signal(false);
  readonly showShortcuts = signal(false);
  readonly showPalette = signal(false);
  readonly showExport = signal(false);
  readonly paletteQuery = signal('');
  readonly paletteIndex = signal(0);
  readonly envCount = computed(() => this.inspector.envVars().length);
  readonly toolCount = computed(() => this.inspector.tools().length);
  readonly isDark = signal(true);
  readonly shortcuts = SHORTCUTS;

  readonly paletteTools = computed(() => {
    const q = this.paletteQuery().toLowerCase();
    const tools = this.inspector.tools();
    if (!q) return tools;
    return tools.filter((t) =>
      t.name.toLowerCase().includes(q) ||
      (t.description ?? '').toLowerCase().includes(q),
    );
  });

  constructor() {
    const saved = localStorage.getItem('mcp-inspector:theme');
    if (saved === 'light') { this.isDark.set(false); }
    effect(() => {
      document.documentElement.setAttribute('data-theme', this.isDark() ? 'dark' : 'light');
    });
    effect(() => {
      const tool = this.inspector.selectedTool();
      const info = this.inspector.serverInfo();
      if (tool && info) {
        document.title = `${tool.name} — ${info.name} | MCP Inspector`;
      } else if (info) {
        document.title = `${info.name} | MCP Inspector`;
      } else {
        document.title = 'MCP Inspector';
      }
    });
    document.addEventListener('keydown', (e) => this.handleKey(e));
  }

  toggleTheme(): void {
    const next = !this.isDark();
    this.isDark.set(next);
    try { localStorage.setItem('mcp-inspector:theme', next ? 'dark' : 'light'); } catch {}
  }

  closePalette(): void {
    this.showPalette.set(false);
    this.paletteQuery.set('');
    this.paletteIndex.set(0);
  }

  onQueryChange(q: string): void {
    this.paletteQuery.set(q);
    this.paletteIndex.set(0);
  }

  selectPaletteTool(tool: any): void {
    this.inspector.selectTool(tool);
    this.closePalette();
  }

  onPaletteKey(e: KeyboardEvent): void {
    const tools = this.paletteTools();
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      this.paletteIndex.update((i) => Math.min(tools.length - 1, i + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      this.paletteIndex.update((i) => Math.max(0, i - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const t = tools[this.paletteIndex()];
      if (t) this.selectPaletteTool(t);
    } else if (e.key === 'Escape') {
      this.closePalette();
    }
  }

  private handleKey(e: KeyboardEvent): void {
    const target = e.target as HTMLElement;
    const isInput = target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT';

    // Cmd+K — open palette (works everywhere)
    if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
      e.preventDefault();
      if (this.showPalette()) {
        this.closePalette();
      } else {
        this.showPalette.set(true);
        this.paletteQuery.set('');
        this.paletteIndex.set(0);
        setTimeout(() => (document.querySelector('.palette-input') as HTMLInputElement | null)?.focus(), 50);
      }
      return;
    }

    // Cmd+E — open export
    if ((e.metaKey || e.ctrlKey) && e.key === 'e') {
      if (this.toolCount() > 0) {
        e.preventDefault();
        this.showExport.update((v) => !v);
      }
      return;
    }

    if (e.key === 'Escape') {
      if (this.showPalette()) { this.closePalette(); return; }
      if (this.showExport()) { this.showExport.set(false); return; }
      this.showShortcuts.set(false);
      return;
    }
    if (e.key === '?' && !isInput && !this.showPalette()) {
      e.preventDefault();
      this.showShortcuts.update((v) => !v);
      return;
    }
    if (isInput || this.showPalette()) return;

    if (e.key === '/') {
      e.preventDefault();
      (document.querySelector('.search-input') as HTMLElement | null)?.focus();
      return;
    }
    if (e.key === 'j' || e.key === 'ArrowDown') {
      e.preventDefault();
      this.navigateTools(1);
    }
    if (e.key === 'k' || e.key === 'ArrowUp') {
      e.preventDefault();
      this.navigateTools(-1);
    }
  }

  private navigateTools(dir: 1 | -1): void {
    const tools = this.inspector.tools();
    if (!tools.length) return;
    const current = this.inspector.selectedTool();
    const idx = current ? tools.findIndex((t) => t.name === current.name) : -1;
    const next = Math.max(0, Math.min(tools.length - 1, idx + dir));
    this.inspector.selectTool(tools[next]);
  }
}
