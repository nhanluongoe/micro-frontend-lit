import type { MicroAppLoadStage } from '@micro-frontend-lit/micro-app-loader';

export type ActivationStage =
  | 'match-route'
  | MicroAppLoadStage
  | 'mount-element';

export interface ActivationStep {
  readonly stage: ActivationStage;
  readonly startedAt: number;
  endedAt?: number;
  failed?: boolean;
}

/** Times the steps between a URL change and a mounted micro-app. */
export class ActivationTrace {
  private readonly recordedSteps: ActivationStep[] = [];

  get steps(): readonly ActivationStep[] {
    return this.recordedSteps;
  }

  /** Starts a step, and ends the one before it. */
  begin(stage: ActivationStage): void {
    this.end();
    this.recordedSteps.push({ stage, startedAt: performance.now() });
  }

  end(): void {
    const step = this.recordedSteps.at(-1);

    if (step && step.endedAt === undefined) {
      step.endedAt = performance.now();
    }
  }

  /** Marks the last step as the one that failed. */
  fail(): void {
    this.end();
    const step = this.recordedSteps.at(-1);

    if (step) {
      step.failed = true;
    }
  }
}
