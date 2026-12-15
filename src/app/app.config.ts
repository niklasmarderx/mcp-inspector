import { ApplicationConfig, provideZoneChangeDetection } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { provideMcpClient } from '@niklascoding/ngx-mcp';

export const appConfig: ApplicationConfig = {
  providers: [
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideHttpClient(),
    provideMcpClient({
      serverUrl: 'http://localhost:3001',
      transport: 'streamable-http',
      autoConnect: false,
    }),
  ],
};
