/**
 * ANML Flow Navigation
 *
 * Provides utilities for navigating multi-step workflows
 * defined in ANML documents.
 */

import type { AnmlDocument, AnmlStep } from "./types.js";
import { StepStatus } from "./types.js";

/**
 * Flow navigator for multi-step ANML workflows.
 */
export class FlowNavigator {
  private document: AnmlDocument;

  constructor(document: AnmlDocument) {
    this.document = document;
  }

  /** Update the document being navigated */
  setDocument(document: AnmlDocument): void {
    this.document = document;
  }

  /** Get the current document */
  getDocument(): AnmlDocument {
    return this.document;
  }

  /** Get all steps in the flow */
  getSteps(): AnmlStep[] {
    return this.document.state?.flow?.step ?? [];
  }

  /** Get the current step */
  getCurrentStep(): AnmlStep | null {
    return getCurrentStep(this.document);
  }

  /** Get the next step after the current one */
  getNextStep(): AnmlStep | null {
    return getNextStep(this.document);
  }

  /** Get a step by ID */
  getStepById(id: string): AnmlStep | null {
    const steps = this.getSteps();
    return steps.find((s) => s.id === id) ?? null;
  }

  /** Check if the flow is complete */
  isComplete(): boolean {
    return isFlowComplete(this.document);
  }

  /** Get the progress as a fraction (0 to 1) */
  getProgress(): number {
    const steps = this.getSteps();
    if (steps.length === 0) return 0;

    const completed = steps.filter(
      (s) => s.status === StepStatus.Completed || s.status === StepStatus.Skipped,
    ).length;

    return completed / steps.length;
  }

  /** Get all completed steps */
  getCompletedSteps(): AnmlStep[] {
    return this.getSteps().filter((s) => s.status === StepStatus.Completed);
  }

  /** Get all pending steps */
  getPendingSteps(): AnmlStep[] {
    return this.getSteps().filter((s) => s.status === StepStatus.Pending);
  }

  /** Get all required steps that are not yet completed */
  getRemainingRequiredSteps(): AnmlStep[] {
    return this.getSteps().filter(
      (s) => s.required && s.status !== StepStatus.Completed,
    );
  }

  /** Check if the current step matches a given ID */
  isAtStep(stepId: string): boolean {
    const current = this.getCurrentStep();
    return current?.id === stepId;
  }
}

// ─── Standalone Functions ────────────────────────────────────────────────────

/**
 * Get the current step from a document.
 *
 * Uses the context.step reference first, then falls back to
 * finding the step with status="current".
 */
export function getCurrentStep(document: AnmlDocument): AnmlStep | null {
  const state = document.state;
  if (!state) return null;

  const steps = state.flow?.step ?? [];
  if (steps.length === 0) return null;

  // First, check context reference
  if (state.context?.step) {
    const contextStep = steps.find((s) => s.id === state.context?.step);
    if (contextStep) return contextStep;
  }

  // Fall back to status="current"
  const currentStep = steps.find((s) => s.status === StepStatus.Current);
  if (currentStep) return currentStep;

  // Fall back to first pending step
  const firstPending = steps.find((s) => s.status === StepStatus.Pending);
  return firstPending ?? null;
}

/**
 * Get the next step after the current one.
 *
 * Uses the `next` attribute if present, otherwise returns the
 * next step in document order.
 */
export function getNextStep(document: AnmlDocument): AnmlStep | null {
  const current = getCurrentStep(document);
  if (!current) return null;

  const steps = document.state?.flow?.step ?? [];

  // If current step has an explicit next reference
  if (current.next) {
    return steps.find((s) => s.id === current.next) ?? null;
  }

  // Otherwise, find the next step in order
  const currentIndex = steps.findIndex((s) => s.id === current.id);
  if (currentIndex === -1 || currentIndex >= steps.length - 1) return null;

  return steps[currentIndex + 1];
}

/**
 * Check if a flow is complete.
 *
 * A flow is complete when all required steps are completed
 * and there is no current step.
 */
export function isFlowComplete(document: AnmlDocument): boolean {
  const steps = document.state?.flow?.step ?? [];
  if (steps.length === 0) return true;

  // Check if all required steps are completed
  const requiredIncomplete = steps.filter(
    (s) => s.required && s.status !== StepStatus.Completed && s.status !== StepStatus.Skipped,
  );

  if (requiredIncomplete.length > 0) return false;

  // Check if there's no current step (all done)
  const hasCurrent = steps.some((s) => s.status === StepStatus.Current);
  const hasPending = steps.some((s) => s.status === StepStatus.Pending);

  return !hasCurrent && !hasPending;
}
