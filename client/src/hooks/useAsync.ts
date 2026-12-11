import { useEffect, useState } from "react";

export type AsyncState<T> =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; data: T };

function depsEqual(a: readonly unknown[], b: readonly unknown[]): boolean {
  return a.length === b.length && a.every((value, index) => Object.is(value, b[index]));
}

export function useAsync<T>(
  load: (signal: AbortSignal) => Promise<T>,
  deps: readonly unknown[],
): AsyncState<T> {
  const [settled, setSettled] = useState<{
    deps: readonly unknown[];
    state: Exclude<AsyncState<T>, { status: "loading" }>;
  } | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    load(controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) {
          setSettled({ deps, state: { status: "ready", data } });
        }
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        const message = error instanceof Error ? error.message : "Something went wrong";
        setSettled({ deps, state: { status: "error", message } });
      });

    return () => controller.abort();
    // The caller controls the dependency list, so the lint rule is disabled for this hook only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  if (!settled || !depsEqual(settled.deps, deps)) {
    return { status: "loading" };
  }

  return settled.state;
}
