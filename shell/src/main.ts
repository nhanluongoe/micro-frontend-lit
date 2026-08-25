import './styles.css';

import { ShellApplication } from './shell-application';

const root = document.querySelector<HTMLElement>('#app');

if (!root) {
  throw new Error('Unable to find the shell root.');
}

const configuredManifestUrls: string =
  import.meta.env.VITE_MICRO_APP_MANIFEST_URLS ?? '';
const manifestUrls = configuredManifestUrls
  .split(',')
  .map((manifestUrl) => manifestUrl.trim())
  .filter(Boolean);

const application = new ShellApplication(root, manifestUrls);
void application.start();
