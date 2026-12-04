// Cleans text before it is published (prompt, final report, adjustment messages and reports),
// and scans published text for anything the cleaning should have removed.
// `clean` and `findLeaks` share one rule list: a leak is a match that a rule would still change.
// `findLeaks` also runs a coarse home-path backstop, so the self-scan is not only a re-run of `clean`.

export interface CleanOptions {
  /** Hostname patterns replaced with `<internal host>`, in addition to (never instead of) `INTERNAL_HOSTS`. */
  extraInternalHosts?: RegExp[];
}

/** Not part of a longer host name: a label directly after a `.` (as in `.env.local`) does not start a host. */
const HOST_START = String.raw`(?<![\w.-])`;

/** Internal hostnames never published: `btech.software` and its subdomains, and private-network names. */
export const INTERNAL_HOSTS: RegExp[] = [
  new RegExp(String.raw`${HOST_START}(?:[\w-]+\.)*btech\.software\b`),
  new RegExp(String.raw`${HOST_START}(?:[\w-]+\.)+(?:local|internal|lan|home\.arpa|ts\.net)\b(?![.(-])`),
];

type Replacer = (match: string, ...args: any[]) => string;
interface Rule {
  pattern: RegExp;
  replace: Replacer;
}

/** Not preceded by a character that would make the match the middle of a longer path or host. */
const START = String.raw`(?<![\w.~/-])`;
/** Prefixes that put a local path inside a URL: `file://` (any case) is dropped, Vite's `/@fs` is kept as `/@fs/`. */
const PATH_PREFIX = String.raw`(?:([Ff][Ii][Ll][Ee]://)|(/@fs))`;
/** A user name in a home path: stops at a separator or punctuation, and never ends with a sentence's full stop. */
const USER_NAME = String.raw`[^/\\\s"'\x60:,;()\[\]<>|]*[^/\\\s"'\x60:,;()\[\]<>|.]`;
/** The rest of a URL: an optional port, then a path that stops at whitespace and Markdown/table syntax. */
const URL_TAIL = String.raw`(?::\d+)?(?:/[^\s()\[\]<>|\x60'"]*)?`;
const SCHEME = String.raw`(?:[a-z][a-z0-9+.-]*://)?`;
/** Loopback, link-local and unique-local IPv6: `::1`, `fe80::…`, `fc…`/`fd…` with at least two colons. */
const IPV6_LOCAL = String.raw`(?:::1|(?:fe80|f[cd][0-9a-f]{0,2}):[0-9a-f:]*:[0-9a-f]*(?:%\w+)?)`;
const IPV4_LOCAL = [
  String.raw`127\.0\.0\.1`,
  String.raw`0\.0\.0\.0`,
  String.raw`10(?:\.\d{1,3}){3}`,
  String.raw`192\.168(?:\.\d{1,3}){2}`,
  String.raw`172\.(?:1[6-9]|2\d|3[01])(?:\.\d{1,3}){2}`,
  String.raw`169\.254(?:\.\d{1,3}){2}`,
  String.raw`100\.(?:6[4-9]|[7-9]\d|1[01]\d|12[0-7])(?:\.\d{1,3}){2}`,
];
const LOCAL_HOST = String.raw`(?:\[(?:${IPV6_LOCAL}|::)\]|(?<![\w:])${IPV6_LOCAL}(?![\w:])|\blocalhost\b|\b(?:${IPV4_LOCAL.join('|')})\b)`;

/** Coarse home-path patterns used only by `findLeaks`; they never match `~/` or a placeholder. */
const BACKSTOP: RegExp[] = [/\/Users\/[^\s/]+/g, /(?<!\w)\/home\/[^\s/]+/g, /\b[a-z]:\\users\\/gi];

const to = (placeholder: string): Replacer => () => placeholder;

/** Replaces a path, dropping a `file://` prefix and keeping Vite's `/@fs` as `/@fs/` so the path still reads as one. */
const pathTo =
  (placeholder: string): Replacer =>
  (_match, _fileUrl, viteFs) =>
    (viteFs ? '/@fs/' : '') + placeholder;

/** Mixes digits and both cases: hex hashes and words do not. */
const mixesClasses = (text: string) => /\d/.test(text) && /[A-Z]/.test(text) && /[a-z]/.test(text);
/**
 * Whether a path segment is written the way module and CDN paths are: split into lowercase, capital and digit
 * runs, it may start with a lowercase prefix (`macOS`, `iOS`, `webGPU`), and after that
 * - a lowercase run has at least two letters (`Bloom`, `HUDOverlay`, `CSS3DRenderer`),
 * - a lone capital follows a digit (`3D`, `2K`, `4K`) or starts a word (`Pine`); longer capital runs are acronyms,
 * - there is at most one digit run (`Grass02Diffuse`, `CSS3DRenderer`); random segments usually have several.
 * Random base64 rarely splits this way: it has lone lowercase letters and lone capitals between other classes.
 * Token by token, so it runs in linear time.
 */
function isWordSegment(segment: string): boolean {
  const tokens = segment.match(/[a-z]+|[A-Z]+|\d+|[^A-Za-z0-9]/g) ?? [];
  if (tokens.filter((token) => /^\d/.test(token)).length > 1) return false;
  return tokens.every((token, i) => {
    const previous = tokens[i - 1] ?? '';
    const next = tokens[i + 1] ?? '';
    if (/^\d/.test(token)) return true;
    if (/^[a-z]/.test(token)) return i === 0 || token.length >= 2;
    if (/^[A-Z]/.test(token)) return token.length >= 2 || /^\d/.test(previous) || /^[a-z]{2}/.test(next);
    return false;
  });
}

/**
 * Whether a base64 run of 40 or more characters is a secret, decided per `/`-segment:
 * - without `/`, the whole run mixes digits and both cases, or both cases and a `+` or `=`;
 * - with `/`, any segment of 20 or more characters mixes digits and both cases, or the run mixes both cases and
 *   any segment is not word-shaped (so `three/examples/jsm/postprocessing/UnrealBloomPass` stays).
 */
const looksLikeSecret = (run: string) => {
  if (!run.includes('/')) return mixesClasses(run) || (/[A-Z]/.test(run) && /[a-z]/.test(run) && /[+=]/.test(run));
  const segments = run.split('/');
  if (segments.some((segment) => segment.length >= 20 && mixesClasses(segment))) return true;
  return /[A-Z]/.test(run) && /[a-z]/.test(run) && segments.some((segment) => !isWordSegment(segment));
};

/**
 * A value that reads like a credential and not like prose: it contains a digit or symbol, or it is at least
 * 8 characters long and not followed by another lowercase word.
 */
const looksLikeCredential = (value: string, rest: string) =>
  /[^A-Za-z]/.test(value) || (value.length >= 8 && !/^[ \t]+[a-z]/.test(rest));

/** Key names whose assigned value is a secret: `token`, `password`, `secret`, `api_key`, `private_key`, and longer names ending in them. */
const SECRET_WORD = String.raw`(?:token|password|passwd|secret|private[_-]?key|api[_-]?key)`;
const SECRET_KEY = String.raw`[\w-]*?${SECRET_WORD}(?:[_-]?key)?`;
/** A bare value: no trailing sentence punctuation; stops at whitespace, brackets and quotes. */
const BARE_VALUE = String.raw`[^\s"'\x60()\[\]<>|]*[^\s"'\x60()\[\]<>|,;.]`;
/** Markdown emphasis around a value after `:` (`Password: **S3cr3t!**`), kept around the placeholder. */
const EMPHASIS = /^([*_~]*)(.*?)([*_~]*)$/s;
const SECRET_ASSIGNMENT = new RegExp(
  String.raw`\b(${SECRET_KEY})\b(["']?[ \t]*(?:=|:(?:\*\*|__|[*_])?)[ \t]*)(?:(["'])((?:(?!\3)[^\n])*)\3|(${BARE_VALUE}))`,
  'gi',
);
const SECRET_FLAG = new RegExp(String.raw`(--[\w-]*?${SECRET_WORD}[ \t]+)(?![-$<*_~])(${BARE_VALUE})`, 'gi');

/** A plain English key (`secret:`, `Password:`) in prose needs a credential-looking value; code-style keys do not. */
const isProseKey = (key: string, separator: string) =>
  /^(?:secret|password|passwd|token)$/i.test(key) && key !== key.toUpperCase() && /^[ \t]*:/.test(separator);

/**
 * Keeps the key, its separator and quotes, and redacts the value. Leaves alone values that are not secrets:
 * numbers (`max_token: 4096`), environment references (`$KEY`), placeholders already written, and prose.
 */
const redactValue: Replacer = (match, key, separator, quote, quoted, bare, offset, input) => {
  // After `:`, Markdown emphasis wraps a bare value; after `=`, a leading `_` or `*` is part of the value.
  const [, lead, value, trail] = quote || !separator.includes(':') ? ['', '', quote ? quoted : bare, ''] : EMPHASIS.exec(bare)!;
  if (!value || /^[$<]/.test(value) || /^[\d.,]+[kmb%]?$/i.test(value)) return match;
  const rest = (input as string).slice((offset as number) + match.length);
  if (isProseKey(key, separator) && !looksLikeCredential(value, rest)) return match;
  return `${key}${separator}${quote ?? ''}${lead}<redacted>${trail}${quote ?? ''}`;
};

const redactFlag: Replacer = (match, flag, value, offset, input) =>
  looksLikeCredential(value, (input as string).slice((offset as number) + match.length)) ? `${flag}<redacted>` : match;

/** Removes a pid mention and keeps one space if it stood between two words. */
const dropPid: Replacer = (_match, before, after) => (before && after ? ' ' : '');

function rulesFor(internalHosts: RegExp[]): Rule[] {
  const hosts = internalHosts.map((host) => host.source).join('|');
  return [
    // Home directories, then temp and working paths (paths run before hosts). `/Users/` is unambiguous, so it
    // needs no lookbehind; the others may sit after a `file://` or `/@fs` prefix.
    { pattern: new RegExp(`${PATH_PREFIX}?/Users/${USER_NAME}`, 'g'), replace: pathTo('~') },
    { pattern: new RegExp(`(?:${PATH_PREFIX}|${START})/home/${USER_NAME}`, 'g'), replace: pathTo('~') },
    { pattern: new RegExp(String.raw`\b[a-z]:\\Users\\${USER_NAME}`, 'gi'), replace: to('~') },
    { pattern: new RegExp(`(?:${PATH_PREFIX}|${START})(?:/private)?/tmp/debug/`, 'g'), replace: pathTo('') },
    { pattern: new RegExp(`(?:${PATH_PREFIX}|${START})(?:/private)?/tmp/`, 'g'), replace: pathTo('…/') },
    // E-mail addresses run before hosts, so `name@x.btech.software` loses its name too.
    { pattern: /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, replace: to('<email>') },
    // Local servers and internal hosts, with their scheme, port and path. Host names are case-insensitive.
    { pattern: new RegExp(`${SCHEME}${LOCAL_HOST}${URL_TAIL}`, 'gi'), replace: to('<local server>') },
    { pattern: new RegExp(`${SCHEME}(?:${hosts})${URL_TAIL}`, 'gi'), replace: to('<internal host>') },
    // Process ids: `(pid 96184)` with its leading space, a pid inside a parenthesised list, or a bare `pid 58300`.
    { pattern: /\s*\(\s*pid[\s:=#]*\d+\s*\)/gi, replace: to('') },
    { pattern: /(?<=\()\s*pid[\s:=#]*\d+\s*[,;]\s*|[,;]\s*pid[\s:=#]*\d+(?=\s*\))/gi, replace: to('') },
    { pattern: /(\s?)\bpid[\s:=#]*\d+\b(\s?)/gi, replace: dropPid },
    // Anything shaped like a secret.
    // `Bearer`/`Basic` credentials; a token of only lowercase letters after the first is prose ("Basic lighting").
    {
      pattern: /\b(?:Bearer|Basic)\s+([A-Za-z0-9._~+/=-]{8,})/g,
      replace: (match, token) => (/[^a-z]/.test(token.slice(1)) ? '<redacted>' : match),
    },
    { pattern: /\b(?:sk|pk|rk)-(?=[A-Za-z0-9_-]*\d)[A-Za-z0-9_-]{20,}/g, replace: to('<redacted>') },
    { pattern: /\bgh[pousr]_[A-Za-z0-9]{30,}\b|\bAKIA[0-9A-Z]{16}\b/g, replace: to('<redacted>') },
    { pattern: /\beyJ[\w-]{8,}\.[\w-]{8,}\.[\w-]+/g, replace: to('<redacted>') },
    {
      pattern: /(?<![A-Za-z0-9+/])[A-Za-z0-9+/]{40,}={0,2}/g,
      replace: (run) => (looksLikeSecret(run) ? '<redacted>' : run),
    },
    // Assignments such as `LANGFUSE_SECRET_KEY=…` or `password: "…"`, and flags such as `--token …`, keep their key.
    { pattern: SECRET_ASSIGNMENT, replace: redactValue },
    { pattern: SECRET_FLAG, replace: redactFlag },
    // Harness image markers such as `[Image #1, 1568x980]`.
    { pattern: /\[Image #\d+(?:,\s*\d+x\d+)?\]/g, replace: to('[image]') },
  ];
}

const DEFAULT_RULES = rulesFor(INTERNAL_HOSTS);
const rules = (opts?: CleanOptions) =>
  opts?.extraInternalHosts?.length ? rulesFor([...INTERNAL_HOSTS, ...opts.extraInternalHosts]) : DEFAULT_RULES;

/** Applies every rule in order and returns the publishable text. */
export function clean(text: string, opts?: CleanOptions): string {
  return rules(opts).reduce((out, rule) => out.replace(rule.pattern, rule.replace), text);
}

/**
 * The matches any rule would still change, plus any backstop home-path match, in rule order and without
 * duplicates; empty means the text is safe to publish.
 */
export function findLeaks(text: string, opts?: CleanOptions): string[] {
  const leaks = new Set<string>();
  for (const rule of rules(opts)) {
    for (const match of text.matchAll(rule.pattern)) {
      const [whole, ...groups] = match;
      if (rule.replace(whole, ...groups, match.index, text) !== whole) leaks.add(whole.trim());
    }
  }
  for (const pattern of BACKSTOP) for (const [whole] of text.matchAll(pattern)) leaks.add(whole);
  return [...leaks];
}
