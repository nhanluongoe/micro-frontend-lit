import './styles.css';

import { createMicroAppRoutes } from './micro-app-routes';
import { ShellApplication } from './shell-application';
import { getElement } from './util/dom-util';

const shell = new ShellApplication(
  getElement(document, '#app'),
  createMicroAppRoutes(import.meta.env),
  '/products',
);
void shell.start();
