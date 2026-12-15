import { Component, computed, inject, signal, effect } from '@angular/core';
import { ConnectBarComponent } from './connect-bar/connect-bar.component';
import { SidebarComponent } from './sidebar/sidebar.component';
import { ToolDetailComponent } from './tool-detail/tool-detail.component';
import { HistoryBarComponent } from './history-bar/history-bar.component';
import { EnvPanelComponent } from './env-panel/env-panel.component';
import { InspectorService } from './inspector.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [ConnectBarComponent, SidebarComponent, ToolDetailComponent, HistoryBarComponent, EnvPanelComponent],
  template: `
    <div class="layout" [class.has-env]="showEnv()">
      <header class="topbar">
        <span class="logo">⬡ MCP Inspector</span>
        <app-connect-bar />
        <button
          class="btn-ghost env-toggle"
          (click)="showEnv.set(!showEnv())"
          [class.active]="showEnv()"
          title="Environment variables — use {{'{{'}}varName{{'}}'}} in JSON editor"
        >
          <span class="env-icon">&#123;&#125;</span> Env
          @if (envCount() > 0) {
            <span class="env-badge">{{ envCount() }}</span>
          }
        </button>
        <button
          class="btn-ghost theme-toggle"
          (click)="toggleTheme()"
          [title]="isDark() ? 'Switch to light theme' : 'Switch to dark theme'"
        >
          {{ isDark() ? '☀' : '🌙' }}
        </button>
      </header>

      @if (showEnv()) {
        <app-env-panel />
      }

      <div class="main">
        <app-sidebar />
        <app-tool-detail />
      </div>
      <app-history-bar />
    </div>
  `,
  styles: [`
    .layout {
      display: grid;
      grid-template-rows: 54px 1fr 42px;
      height: 100vh;
      overflow: hidden;
    }
    .layout.has-env {
      grid-template-rows: 54px auto 1fr 42px;
    }
    .topbar {
      display: flex; align-items: center; gap: 16px; padding: 0 16px;
      background: var(--bg-panel); border-bottom: 1px solid var(--border);
    }
    .logo {
      font-size: 15px; font-weight: 600; color: var(--accent);
      white-space: nowrap; letter-spacing: -0.01em;
    }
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
    .theme-toggle { flex-shrink: 0; height: 30px; padding: 0 10px; font-size: 14px; }
    .main {
      display: grid; grid-template-columns: 260px 1fr; overflow: hidden;
    }
  `],
})
export class AppComponent {
  private inspector = inject(InspectorService);
  readonly showEnv = signal(false);
  readonly envCount = computed(() => this.inspector.envVars().length);
  readonly isDark = signal(true);

  constructor() {
    const saved = localStorage.getItem('mcp-inspector:theme');
    if (saved === 'light') { this.isDark.set(false); document.documentElement.setAttribute('data-theme', 'light'); }
    effect(() => {
      document.documentElement.setAttribute('data-theme', this.isDark() ? 'dark' : 'light');
    });
  }

  toggleTheme(): void {
    const next = !this.isDark();
    this.isDark.set(next);
    try { localStorage.setItem('mcp-inspector:theme', next ? 'dark' : 'light'); } catch {}
  }
}
