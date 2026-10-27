import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { EntradaAppComponent } from './app/features/autenticacao/entrada-app';

bootstrapApplication(EntradaAppComponent, appConfig).catch((err) => console.error(err));
