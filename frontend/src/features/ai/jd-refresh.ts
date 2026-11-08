// Latest request wins, even if a transport ignores cancellation.
export function createJdRefresh<T>(
  load: (signal: AbortSignal) => Promise<T>,
  pending: () => void,
  commit: (value: T, fill: boolean) => void,
  failed: (error: unknown) => void,
) {
  let active = true;
  let sequence = 0;
  let controller: AbortController | undefined;
  return {
    async refresh(fill = false) {
      if (!active) return;
      const request = ++sequence;
      controller?.abort();
      controller = new AbortController();
      pending();
      try {
        const value = await load(controller.signal);
        if (active && request === sequence) commit(value, fill);
      } catch (error) {
        if (active && request === sequence) failed(error);
      }
    },
    dispose() {
      active = false;
      sequence++;
      controller?.abort();
    },
  };
}
