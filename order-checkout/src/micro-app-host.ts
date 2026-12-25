import { InjectionToken } from '@angular/core';

/** The custom element around the Angular component. Shell requests start here. */
export const MICRO_APP_HOST = new InjectionToken<HTMLElement>('MICRO_APP_HOST');
