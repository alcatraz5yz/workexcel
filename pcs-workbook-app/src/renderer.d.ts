export {};

declare global {
  interface Window {
    workbookApi?: {
      initWorkbook: (payload: unknown) => Promise<unknown>;
      openWorkbook: () => Promise<unknown>;
      saveWorkbook: (payload: unknown) => Promise<unknown>;
      saveWorkbookAs: (payload: unknown) => Promise<unknown>;
      releaseLock: () => Promise<unknown>;
    };
  }
}
