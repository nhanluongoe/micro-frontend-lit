import './styles.css';

import { createMicroAppRoutes } from './micro-app-routes';
import { ShellApplication } from './shell-application';
import { getRequiredElement } from './util/dom-util';

const root = getRequiredElement<HTMLElement>(
  document,
  '#app',
  'Unable to find the shell root.',
);

const routes = createMicroAppRoutes(import.meta.env);
const application = new ShellApplication(root, routes, {
  defaultPath: '/products',
});
void application.start();
