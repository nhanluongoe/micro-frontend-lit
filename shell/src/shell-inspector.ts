import type {
  MicroAppManifestV1,
  ShellContextV1,
} from '@micro-frontend-lit/micro-app-contract';
import type { LoadedMicroApp } from '@micro-frontend-lit/micro-app-loader';

import type {
  ActivationStage,
  ActivationStep,
  ActivationTrace,
} from './activation-trace';
import type { MicroAppRoute } from './micro-app-router';
import { createTextElement, getRequiredElement } from './util/dom-util';
import {
  formatDuration,
  formatShellContext,
  formatValue,
  getFrameworkKey,
  getHost,
} from './util/format-util';

const MAX_MESSAGES = 30;

/** Something a micro-app can ask the shell to do, if its manifest declares it. */
export interface InspectedRequest {
  capability: string;
  action: string;
}

export interface Activation {
  pathname: string;
  trace: ActivationTrace;
  route?: MicroAppRoute;
  app?: LoadedMicroApp;
  /** True when the element came from the shell's cache instead of the network. */
  reused?: boolean;
}

interface StageDescription {
  label: string;
  /** Who does the work, and so which colour the bar has. */
  worker: 'shell' | 'app';
  describe: (activation: Activation) => string;
}

const stages: Readonly<Record<ActivationStage, StageDescription>> = {
  'match-route': {
    label: 'Match the URL',
    worker: 'shell',
    describe: ({ pathname, route }) => route?.path ?? pathname,
  },
  'fetch-manifest': {
    label: 'Fetch the manifest',
    worker: 'app',
    describe: ({ route }) => (route ? getHost(route.manifestUrl) : ''),
  },
  'check-manifest': {
    label: 'Check the manifest',
    worker: 'shell',
    describe: ({ route }) => (route ? `id = ${route.appId}` : ''),
  },
  'import-module': {
    label: 'Import the module',
    worker: 'app',
    describe: ({ app }) =>
      app ? new URL(app.assets.javascript).pathname : '',
  },
  'mount-element': {
    label: 'Mount the element',
    worker: 'shell',
    describe: ({ app }) => (app ? `<${app.manifest.element}>` : ''),
  },
};
const stageOrder = Object.keys(stages) as ActivationStage[];

/** Shows how the current micro-app was loaded and what passes between it and the shell. */
export class ShellInspector {
  private readonly summary: HTMLElement;
  private readonly steps: HTMLElement;
  private readonly boundary: HTMLElement;
  private readonly inputs: HTMLElement;
  private readonly permissions: HTMLElement;
  private readonly messages: HTMLElement;
  private activation?: Activation;

  constructor(
    private readonly root: HTMLElement,
    private readonly requests: readonly InspectedRequest[],
  ) {
    const getPart = (name: string) =>
      getRequiredElement<HTMLElement>(
        root,
        `[data-part="${name}"]`,
        `Unable to find the inspector ${name}.`,
      );
    this.summary = getPart('summary');
    this.steps = getPart('steps');
    this.boundary = getPart('boundary');
    this.inputs = getPart('inputs');
    this.permissions = getPart('permissions');
    this.messages = getPart('messages');
  }

  showActivation(activation: Activation): void {
    this.activation = activation;
    this.root.dataset.framework = activation.app
      ? getFrameworkKey(activation.app.manifest)
      : 'other';
    this.renderTrace(activation);

    // There is no boundary to describe until something is mounted.
    this.boundary.hidden = !activation.app;
  }

  /** Redraws the trace, unless the user has already moved on to another app. */
  refreshTrace(trace: ActivationTrace): void {
    if (this.activation?.trace === trace) {
      this.renderTrace(this.activation);
    }
  }

  showBoundary(
    manifest: MicroAppManifestV1,
    shellContext: ShellContextV1,
    appData: unknown,
  ): void {
    this.inputs.replaceChildren(
      createTextElement('dt', 'shellContext'),
      createTextElement('dd', formatShellContext(shellContext)),
      createTextElement('dt', 'appData'),
      createTextElement(
        'dd',
        appData === undefined ? 'nothing for this route' : formatValue(appData),
      ),
    );
    this.permissions.replaceChildren(
      ...this.requests.map(({ capability, action }) => {
        const isAllowed = manifest.capabilities.requests.includes(capability);
        const item = document.createElement('li');
        item.className = 'permission';
        item.classList.toggle('permission--allowed', isAllowed);
        item.append(
          createTextElement('span', action),
          createTextElement('strong', isAllowed ? 'Allowed' : 'Refused'),
        );
        return item;
      }),
    );
  }

  /** Records a property the shell set on one or more elements. */
  logDelivery(appIds: readonly string[], property: string, value: string): void {
    this.addMessage(`shell → ${appIds.join(', ')}`, property, value);
  }

  /** Records a request as it arrives. Call the result to say how it was answered. */
  logRequest(
    appId: string,
    type: string,
    detail: unknown,
  ): (rejection?: string) => void {
    const item = this.addMessage(`${appId} → shell`, type, formatValue(detail));

    return (rejection) => {
      const isRejected = rejection !== undefined;
      item.classList.toggle('message--rejected', isRejected);
      item.append(
        createTextElement(
          'p',
          isRejected ? `Refused: ${rejection}` : 'Accepted',
          'message-outcome',
        ),
      );
    };
  }

  private addMessage(
    direction: string,
    subject: string,
    value: string,
  ): HTMLElement {
    const item = document.createElement('li');
    item.className = 'message';
    item.append(
      createTextElement('p', direction, 'message-direction'),
      createTextElement('p', subject, 'message-subject'),
      createTextElement('p', value, 'message-value'),
    );
    this.messages.prepend(item);

    while (this.messages.childElementCount > MAX_MESSAGES) {
      this.messages.lastElementChild?.remove();
    }

    return item;
  }

  private renderTrace(activation: Activation): void {
    const { trace, reused = false } = activation;
    const recorded = new Map(trace.steps.map((step) => [step.stage, step]));
    const start = trace.steps[0]?.startedAt ?? 0;
    const end = trace.steps.reduce(
      (latest, step) => Math.max(latest, step.endedAt ?? step.startedAt),
      start,
    );
    const total = end - start;

    this.summary.textContent = describeTrace(activation, total);
    this.steps.replaceChildren(
      ...stageOrder.map((stage) =>
        createStepRow(
          stage,
          activation,
          { start, total },
          recorded.get(stage),
          reused,
        ),
      ),
    );
  }
}

function describeTrace(
  { trace, app, reused }: Activation,
  total: number,
): string {
  if (trace.steps.at(-1)?.failed) {
    return `Stopped after ${formatDuration(total)}.`;
  }

  if (!app) {
    return 'In progress…';
  }

  return reused
    ? `${formatDuration(total)}. The shell kept this app's element from an earlier visit, so nothing was fetched.`
    : `${formatDuration(total)} from URL to element. This was the first visit, so its code had to be fetched.`;
}

function createStepRow(
  stage: ActivationStage,
  activation: Activation,
  { start, total }: { start: number; total: number },
  step: ActivationStep | undefined,
  reused: boolean,
): HTMLElement {
  const { label, worker, describe } = stages[stage];
  const row = document.createElement('li');
  row.className = 'step';
  row.dataset.worker = worker;

  const track = document.createElement('span');
  track.className = 'step-track';
  let outcome = reused ? 'Kept' : '';

  if (step) {
    const duration = (step.endedAt ?? step.startedAt) - step.startedAt;
    const bar = document.createElement('span');
    bar.className = 'step-bar';

    if (total > 0) {
      const toShare = (time: number) => `${(time / total) * 100}%`;
      bar.style.setProperty('--start', toShare(step.startedAt - start));
      bar.style.width = toShare(duration);
    }

    track.append(bar);
    outcome = step.endedAt === undefined ? 'Running' : formatDuration(duration);

    if (step.failed) {
      row.classList.add('step--failed');
      outcome = 'Failed';
    }
  } else {
    row.classList.add('step--skipped');
  }

  const name = createTextElement('span', label, 'step-name');
  const detail = describe(activation);

  if (detail) {
    name.append(createTextElement('code', detail));
  }

  row.append(name, track, createTextElement('span', outcome, 'step-outcome'));
  return row;
}
