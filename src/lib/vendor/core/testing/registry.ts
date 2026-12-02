/**
 * What {@link cleanup} undoes: the test's own `onCleanup()` registrations, and the stubs /
 * console captures `/testing` installed (each registers its restore here). Module-level: one
 * test file = one module instance of `/testing`.
 */

type Task = () => void;

/** The test's registrations (`onCleanup`), run first — newest first. */
const userTasks: Task[] = [];
/** Stub / capture restores, run last (after the elements are gone) — newest first. */
const restores: Task[] = [];

/**
 * Run `fn` in the next {@link cleanup} (newest registration first), before the mounted elements
 * are destroyed — e.g. `onCleanup(() => engine.destroy())` for an engine built on a host `<div>`.
 */
export function onCleanup(fn: () => void): void {
  userTasks.push(fn);
}

/** @internal A stub's / capture's restore; returns a remover for an early manual restore. */
export function registerRestore(fn: () => void): () => void {
  restores.push(fn);
  return () => {
    const at = restores.indexOf(fn);
    if (at >= 0) restores.splice(at, 1);
  };
}

/** Run and empty one list newest-first; errors are collected, every task still runs. */
function drain(tasks: Task[], errors: unknown[]): void {
  while (tasks.length) {
    const task = tasks.pop()!;
    try {
      task();
    } catch (error) {
      errors.push(error);
    }
  }
}

/** @internal The user registrations. */
export function runUserTasks(errors: unknown[]): void {
  drain(userTasks, errors);
}

/** @internal The stub / capture restores. */
export function runRestores(errors: unknown[]): void {
  drain(restores, errors);
}
