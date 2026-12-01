/**
 * Call recorders for the /test pages (rulebook testing.md → "Events"): a callback prop the spec
 * asserts was called is the devkit's `createCallRecorder` — calls land in `window.fixture.calls`,
 * in one order with every other recorded call, and the spec reads them with `getRecordedCalls`.
 *
 * Svelte glue only, no logic of the devkit's: a page's script also runs on the server, where
 * `createCallRecorder` (it touches `window`) can't run — so `recordCall` builds the recorder at
 * call time, which only ever happens in the browser (and always with the current closures).
 */
import { createCallRecorder } from '@keenmate/web-components-devkit/fixtures';

/**
 * A callback that records each call under `name` — `toArgs` turns the live arguments into what is
 * recorded (plain JSON: node refs → paths, a context → its log line) — then runs `implementation`
 * (an interceptor's veto, a transform's data) and returns its result.
 */
export function recordCall<TArgs extends unknown[], TResult = void>(
	name: string,
	toArgs: (...args: TArgs) => unknown[],
	implementation?: (...args: TArgs) => TResult
): (...args: TArgs) => TResult {
	return (...args: TArgs) =>
		createCallRecorder(name, implementation as ((...a: any[]) => any) | undefined, {
			mapArgs: toArgs as (...a: any[]) => unknown[]
		})(...args);
}
