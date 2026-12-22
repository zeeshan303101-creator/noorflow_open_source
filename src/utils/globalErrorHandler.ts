type ErrorHandlerFn = (error: unknown, isFatal?: boolean) => void;

interface ErrorUtilsLike {
  getGlobalHandler?: () => ErrorHandlerFn;
  setGlobalHandler?: (fn: ErrorHandlerFn) => void;
}

let installed = false;

/**
 * Installs a single global JS exception boundary on ErrorUtils so unexpected
 * async/bridge faults are logged cleanly and forwarded safely in dev mode.
 */
export function installGlobalErrorHandler(): void {
  if (installed) return;
  installed = true;

  try {
    const g = globalThis as unknown as { ErrorUtils?: ErrorUtilsLike };
    const eu = g?.ErrorUtils;
    if (!eu || typeof eu.setGlobalHandler !== 'function') return;

    const prevHandler =
      typeof eu.getGlobalHandler === 'function' ? eu.getGlobalHandler() : undefined;

    eu.setGlobalHandler((error: unknown, isFatal?: boolean) => {
      try {
        const msg = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
        if (__DEV__) {
          console.error('[NoorFlow GlobalError]', { isFatal: Boolean(isFatal), msg });
          prevHandler?.(error, isFatal);
          return;
        }
        console.warn('[NoorFlow GlobalError]', { isFatal: Boolean(isFatal), msg });
        if (isFatal && prevHandler) {
          prevHandler(error, isFatal);
        }
      } catch {
        // Never allow handler errors to cascade
      }
    });
  } catch {
    // Ignore environments without ErrorUtils
  }
}
