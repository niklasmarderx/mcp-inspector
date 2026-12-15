import { Component } from '@angular/core';
import { ConnectBarComponent } from './connect-bar/connect-bar.component';
import { SidebarComponent } from './sidebar/sidebar.component';
import { ToolDetailComponent } from './tool-detail/tool-detail.component';
import { HistoryBarComponent } from './history-bar/history-bar.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [ConnectBarComponent, SidebarComponent, ToolDetailComponent, HistoryBarComponent],
  template: `
    <div class="layout">
      <header class="topbar">
        <span class="logo">⬡ MCP Inspector</span>
        <app-connect-bar />
      </header>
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
    .topbar {
      display: flex;
      align-items: center;
      gap: 16px;
      padding: 0 16px;
      background: var(--bg-panel);
      border-bottom: 1px solid var(--border);
    }
    .logo {
      font-size: 15px;
      font-weight: 600;
      color: var(--accent);
      white-space: nowrap;
      letter-spacing: -0.01em;
    }
    .main {
      display: grid;
      grid-template-columns: 260px 1fr;
      overflow: hidden;
    }
  `],
})
export class AppComponent {}
