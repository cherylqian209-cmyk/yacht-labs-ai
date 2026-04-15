export type BuildValidationSummary = {
  hasNavigation: boolean;
  hasRequiredPageDepth: boolean;
  hasReusableComponents: boolean;
  hasInteractiveControls: boolean;
  hasStatefulFlow: boolean;
  hasLoadingEmptyErrorStates: boolean;
  hasDesignConsistencySignals: boolean;
};

export type BuildValidationEnvelope = {
  valid: boolean;
  summary: BuildValidationSummary;
  errors: string[];
};
