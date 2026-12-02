/**
 * `captureConsole()` — capture (and silence) console output AND core's logger output as
 * readable lines. Core's loggers are captured at the logging engine (a page-wide sink every
 * copy of core honours), so a component's TYPE loggers — whose console methods are bound when
 * they're created — and the per-element instance loggers are seen too, whenever the capture
 * starts. Runner-agnostic (no vitest import); restored by `cleanup()`.
 */

import { getLogSink, setLogSink, type LogSink, type LogSource } from '../logging/log-core.js';
import { registerRestore } from './registry.js';

/** A captured level: a logger level (`trace` … `error`) or a console method (`log`, `debug`, …). */
export type ConsoleLevel = 'trace' | 'debug' | 'log' | 'info' | 'warn' | 'error';

const ALL_LEVELS: readonly ConsoleLevel[] = ['trace', 'debug', 'log', 'info', 'warn', 'error'];

/** One captured line. */
export interface ConsoleRecord {
  /** The logger method (`debug` stays `debug`, though it prints through `console.log`) or the console method. */
  level: ConsoleLevel;
  /** The raw arguments, `%c` directives and CSS included. */
  args: readonly unknown[];
  /** The core logger's name (`'GRID:DATA'`, `'CORE:ELEMENT'`); `undefined` for a direct `console.*` call. */
  logger: string | undefined;
  /** An instance logger's label (`'#my-id'`, `''` when it has none); `undefined` for a type logger / console call. */
  instance: string | undefined;
  /** The readable line — see {@link ConsoleCapture.lines}. */
  text: string;
}

/** Which records {@link ConsoleCapture.lines} returns: one level, or a filter. */
export type ConsoleFilter =
  | ConsoleLevel
  | {
      level?: ConsoleLevel | readonly ConsoleLevel[];
      /** A logger name (`'GRID:DATA'`) or a namespace (`'GRID'` = every `GRID:*` logger). */
      logger?: string;
      /** `true` — instance loggers only; `false` — everything else. */
      isInstance?: boolean;
    };

/** A capture started by {@link captureConsole}. */
export interface ConsoleCapture {
  /** Every captured line, in order. */
  readonly records: readonly ConsoleRecord[];
  /**
   * The captured lines as text: the `%c` label with its CSS arguments dropped, then the message
   * (the first argument after them; an `Error` as its message) — `'[NS:INIT] #id message'`.
   * Detail arguments after the message are left out (they're on `records[i].args`).
   */
  lines(filter?: ConsoleFilter): string[];
  /** Stop capturing now (otherwise `cleanup()` does). Idempotent. */
  restore(): void;
}

const textOf = (value: unknown): string => (value instanceof Error ? value.message : String(value));

/** `['%c[NS:INIT]%c #x', css, css, 'msg', detail]` → `'[NS:INIT] #x msg'`; `['plain', x]` → `'plain'`. */
function lineOf(args: readonly unknown[]): string {
  const [first, ...rest] = args;
  if (typeof first !== 'string' || !first.includes('%c')) return args.length ? textOf(first) : '';
  const cssCount = first.split('%c').length - 1;
  const message = rest[cssCount];
  const label = first.replace(/%c/g, '');
  return message === undefined ? label : `${label} ${textOf(message)}`;
}

function matches(record: ConsoleRecord, filter: ConsoleFilter | undefined): boolean {
  if (filter === undefined) return true;
  if (typeof filter === 'string') return record.level === filter;
  if (filter.level !== undefined) {
    const levels = typeof filter.level === 'string' ? [filter.level] : filter.level;
    if (!levels.includes(record.level)) return false;
  }
  if (filter.logger !== undefined) {
    const name = record.logger ?? '';
    if (name !== filter.logger && !name.startsWith(`${filter.logger}:`)) return false;
  }
  if (filter.isInstance !== undefined && (record.instance !== undefined) !== filter.isInstance) return false;
  return true;
}

type ConsoleMethodName = 'trace' | 'debug' | 'log' | 'info' | 'warn' | 'error';

/**
 * Capture (and silence) `levels` (default: all) until `restore()` / `cleanup()`: direct
 * `console.*` calls and every core logger line (type loggers, instance loggers, core's own),
 * whether the logger was created before or after the capture started. Levels not captured
 * print as usual. A nested capture takes over until it is restored.
 *
 * ```ts
 * const log = captureConsole(['warn']);
 * el.setAttribute('mode', 'nope');
 * expect(log.lines({ logger: 'GRID' })).toEqual(['[GRID:INIT] #g rejected mode …']);
 * ```
 */
export function captureConsole(levels: readonly ConsoleLevel[] = ALL_LEVELS): ConsoleCapture {
  const records: ConsoleRecord[] = [];
  const levelSet: ReadonlySet<string> = new Set(levels);
  const push = (level: ConsoleLevel, args: readonly unknown[], source: LogSource): void => {
    records.push({ level, args, logger: source.logger, instance: source.instance, text: lineOf(args) });
  };

  // Direct console calls — replaced FIRST, so the loggers re-bound below bind the replacements for
  // levels the sink doesn't take (a `debug` line prints through `console.log`).
  const target = console as unknown as Record<ConsoleMethodName, (...args: unknown[]) => void>;
  const replaced = new Map<ConsoleMethodName, { original: (...args: unknown[]) => void; replacement: (...args: unknown[]) => void }>();
  for (const method of levels) {
    const replacement = (...args: unknown[]): void => push(method, args, {});
    replaced.set(method, { original: target[method], replacement });
    target[method] = replacement;
  }

  // Core's loggers: the engine sink (the previous one — a nested capture's outer — comes back on restore).
  const previousSink = getLogSink();
  const sink: LogSink = { levels: levelSet, emit: (level, args, source) => push(level as ConsoleLevel, args, source) };
  setLogSink(sink);

  let isRestored = false;
  const restore = (): void => {
    if (isRestored) return;
    isRestored = true;
    // Only what is still ours — a spy installed over the capture meanwhile stays.
    for (const [method, { original, replacement }] of replaced) if (target[method] === replacement) target[method] = original;
    if (getLogSink() === sink) setLogSink(previousSink);
    unregister();
  };
  const unregister = registerRestore(restore);

  return {
    records,
    lines: (filter) => records.filter((r) => matches(r, filter)).map((r) => r.text),
    restore,
  };
}
