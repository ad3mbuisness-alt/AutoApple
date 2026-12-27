export class StepError extends Error {}
export class FatalError extends Error {}
export type Outcome = { success: boolean; message?: string };