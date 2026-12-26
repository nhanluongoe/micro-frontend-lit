import type { LoadedMicroApp } from '@micro-frontend-lit/micro-app-loader';

import type {
  ActivationStage,
  ActivationStep,
  ActivationTrace,
} from './activation-trace';
import type { MicroAppRoute } from '../micro-app-router';
import type { RequestHandler } from '../request-handlers';
import { createTextElement, getElement } from '../util/dom-util';
import {
  formatDuration,
  formatShellContext,
  formatValue,
  getFrameworkKey,
  getHost,
} from '../util/format-util';

const MAX_MESSAGES = 30;

/** One visit to a URL, and what came of it. */
export interface Activation {
  pathname: string;
  trace: ActivationTrace;
  route?: MicroAppRoute;
  app?: LoadedMicroApp;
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
      app ? new URL(app.entryUrl).pathname : '',
  },
  'mount-element': {
    label: 'Mount the element',
    worker: 'shell',
    describe: ({ app }) => (app ? `<${app.manifest.element}>` : ''),
  },
};
const stageOrder = Object.keys(stages) as ActivationStage[];

const markup = `
  <p class="inspector-intro">
    Everything blue is the shell. The coloured frame holds a separate
    app, built on its own and served from its own address.
  </p>

  <section aria-labelledby="trace-title">
    <h2 id="trace-title">How it got here</h2>
    <p class="inspector-note" data-part="summary"></p>
    <ol class="steps" data-part="steps"></ol>
    <p class="steps-key">
      <span data-worker="shell">Done by the shell</span>
      <span data-worker="app">Waiting for the app's server</span>
    </p>
  </section>

  <section aria-labelledby="messages-title">
    <h2 id="messages-title">Messages</h2>
    <p class="inspector-note">
      Apps never call each other. They send events to the shell, and it
      answers by setting properties.
    </p>
    <ol class="messages" data-part="messages"></ol>
  </section>

  <section aria-labelledby="boundary-title" data-part="boundary">
    <h2 id="boundary-title">What this app gets</h2>
    <dl class="inputs" data-part="inputs"></dl>
    <h3>What it may ask for</h3>
    <ul class="permissions" data-part="permissions"></ul>
  </section>
`;

/** Shows how the current micro-app was loaded and what passes between it and the shell. */
export class ShellInspector {
  private readonly summary: HTMLElement;
  private readonly steps: HTMLElement;
  private readonly boundary: HTMLElement;
  private readonly inputs: HTMLElement;
  private readonly permissions: HTMLElement;
  private readonly messages: HTMLElement;

  constructor(
    private readonly root: HTMLElement,
    private readonly requestHandlers: Readonly<Record<string, RequestHandler>>,
  ) {
    root.innerHTML = markup;
    this.summary = getElement(root, '[data-part="summary"]');
    this.steps = getElement(root, '[data-part="steps"]');
    this.boundary = getElement(root, '[data-part="boundary"]');
    this.inputs = getElement(root, '[data-part="inputs"]');
    this.permissions = getElement(root, '[data-part="permissions"]');
    this.messages = getElement(root, '[data-part="messages"]');
  }

  showActivation(activation: Activation): void {
    const { trace, app } = activation;
    const recorded = new Map(trace.steps.map((step) => [step.stage, step]));
    const start = trace.steps[0]?.startedAt ?? 0;
    const end = trace.steps.reduce(
      (latest, step) => Math.max(latest, step.endedAt ?? step.startedAt),
      start,
    );
    const total = end - start;
    // An app that is shown without being fetched was kept from an earlier visit.
    const isReused = app !== undefined && !recorded.has('fetch-manifest');

    this.root.dataset.framework = app ? getFrameworkKey(app.manifest) : 'other';
    this.summary.textContent = describeTrace(activation, total, isReused);
    this.steps.replaceChildren(
      ...stageOrder.map((stage) =>
        createStepRow(
          stage,
          activation,
          { start, total },
          recorded.get(stage),
          isReused,
        ),
      ),
    );

    // There is no boundary to describe until something is mounted.
    this.boundary.hidden = !app;

    if (app) {
      this.permissions.replaceChildren(
        ...Object.entries(this.requestHandlers).map(([type, { action }]) =>
          createPermission(action, app.manifest.requests.includes(type)),
        ),
      );
    }
  }

  /** Shows the properties the shell set on an element. */
  showSuppliedData({ manifest, element }: LoadedMicroApp): void {
    const values = [['shellContext', formatShellContext(element.shellContext)]];

    if (element.appData !== undefined) {
      values.push(['appData', formatValue(element.appData)]);
    }

    this.addMessage(`shell → ${manifest.id}`, values);
    this.inputs.replaceChildren(
      ...values.flatMap(([property, value]) => [
        createTextElement('dt', property),
        createTextElement('dd', value),
      ]),
    );
  }

  /** Shows a request as it arrives. Call the result to say how it was answered. */
  showRequest(
    appId: string,
    type: string,
    detail: unknown,
  ): (refusal?: string) => void {
    const item = this.addMessage(`${appId} → shell`, [
      [type, detail === null ? '' : formatValue(detail)],
    ]);

    return (refusal) => {
      item.classList.toggle('message--rejected', refusal !== undefined);
      item.append(
        createTextElement(
          'p',
          refusal === undefined ? 'Accepted' : `Refused: ${refusal}`,
          'message-outcome',
        ),
      );
    };
  }

  private addMessage(
    direction: string,
    contents: readonly (readonly string[])[],
  ): HTMLElement {
    const item = document.createElement('li');
    item.className = 'message';
    item.append(
      createTextElement('p', direction, 'message-direction'),
      ...contents.flatMap(([subject, value]) => [
        createTextElement('p', subject, 'message-subject'),
        createTextElement('p', value, 'message-value'),
      ]),
    );
    this.messages.prepend(item);

    while (this.messages.childElementCount > MAX_MESSAGES) {
      this.messages.lastElementChild?.remove();
    }

    return item;
  }
}

function describeTrace(
  { trace, app }: Activation,
  total: number,
  isReused: boolean,
): string {
  if (trace.steps.at(-1)?.failed) {
    return `Stopped after ${formatDuration(total)}.`;
  }

  if (!app) {
    return 'In progress…';
  }

  return isReused
    ? `${formatDuration(total)}. The shell kept this app's element from an earlier visit, so nothing was fetched.`
    : `${formatDuration(total)} from URL to element. This was the first visit, so its code had to be fetched.`;
}

function createStepRow(
  stage: ActivationStage,
  activation: Activation,
  { start, total }: { start: number; total: number },
  step: ActivationStep | undefined,
  isReused: boolean,
): HTMLElement {
  const { label, worker, describe } = stages[stage];
  const row = document.createElement('li');
  row.className = 'step';
  row.dataset.worker = worker;

  const track = document.createElement('span');
  track.className = 'step-track';
  let outcome = isReused ? 'Kept' : '';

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

function createPermission(action: string, isAllowed: boolean): HTMLElement {
  const item = document.createElement('li');
  item.className = 'permission';
  item.classList.toggle('permission--allowed', isAllowed);
  item.append(
    createTextElement('span', action),
    createTextElement('strong', isAllowed ? 'Allowed' : 'Refused'),
  );
  return item;
}
