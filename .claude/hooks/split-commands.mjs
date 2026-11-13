// Splits a command line the way a shell splits it, for `find-hook-bypass.mjs`: quotes removed,
// simple commands separated at `;`, `&&`, `||`, `|`, `&`, new lines and parentheses, the commands
// inside `$(...)` and backticks read too, and here-document bodies skipped, because they are data.
// It knows the Bash and PowerShell that Claude Code runs, not every construct of every shell.

/**
 * Splits a command line into simple commands, each a list of words with their quotes removed. A
 * word is an assignment when it starts with an unquoted `NAME=`, as in `HUSKY=0 git commit`.
 *
 * @param {string} source The command line.
 * @param {'bash' | 'powershell'} shell Which quoting rules apply.
 * @returns {{ text: string, assignment: boolean }[][]}
 */
export function splitCommands(source, shell) {
  const commands = [];
  readCommands(source, 0, shell, commands, false);
  return commands;
}

/**
 * Reads `source` from `start` to its end, or, with `inSubstitution`, to the `)` that closes a
 * `$(`. Adds each simple command it finds to `commands`, and returns where it stopped.
 */
function readCommands(source, start, shell, commands, inSubstitution) {
  const powershell = shell === 'powershell';
  // Bash escapes with a backslash, PowerShell with a backtick. In PowerShell, `\` is a plain
  // character, as in `C:\path`, and backticks are not command substitution.
  const escape = powershell ? '`' : '\\';
  const pendingHeredocs = [];
  let words = [];
  let word;
  let depth = 0;
  let at = start;

  const append = (text, quoted) => {
    word ??= { text: '', assignment: false, quoted: false };
    if (text === '=' && !quoted && !word.quoted && /^[A-Za-z_]\w*$/.test(word.text)) {
      word.assignment = true;
    }
    word.text += text;
    word.quoted ||= quoted;
  };
  const endWord = () => {
    if (word !== undefined) words.push({ text: word.text, assignment: word.assignment });
    word = undefined;
  };
  const endCommand = () => {
    endWord();
    if (words.length > 0) commands.push(words);
    words = [];
  };
  const endOfLine = (from) => {
    const newline = source.indexOf('\n', from);
    return newline === -1 ? source.length : newline;
  };

  /** Commands inside `$(...)` or backticks, which the shell runs even inside double quotes. */
  const readSubstitution = (from) => {
    if (source[from] === '`') {
      const [inner, end] = readBackticks(source, from + 1);
      readCommands(inner, 0, shell, commands, false);
      return end;
    }
    return readCommands(source, from + 2, shell, commands, true);
  };

  /**
   * Here-document bodies start on the next line, and the shell runs no command in them. A body
   * whose delimiter never comes is read as commands: it may not be a here-document at all, as in
   * `$((1 << 2))`, and reading too much only refuses more.
   */
  const skipHeredocs = (from) => {
    let next = from;
    for (const { delimiter, stripTabs, quoted } of pendingHeredocs.splice(0)) {
      const bodyStart = next;
      let closed = false;
      while (next < source.length && !closed) {
        const lineEnd = endOfLine(next);
        let line = source.slice(next, lineEnd).replace(/\r$/, '');
        if (stripTabs) line = line.replace(/^\t+/, '');
        next = Math.min(lineEnd + 1, source.length);
        closed = line === delimiter;
      }
      if (!closed) return bodyStart;
      // With an unquoted delimiter, `$(...)` and backticks in the body still run.
      if (!quoted) readSubstitutionsIn(source.slice(bodyStart, next), shell, commands);
    }
    return next;
  };

  const readHeredocStart = (from) => {
    let next = from;
    const stripTabs = source[next] === '-';
    if (stripTabs) next += 1;
    while (source[next] === ' ' || source[next] === '\t') next += 1;
    let delimiter = '';
    let quoted = false;
    while (next < source.length && !' \t\r\n;&|<>()'.includes(source[next])) {
      const char = source[next];
      if (char === "'" || char === '"') {
        const close = source.indexOf(char, next + 1);
        const end = close === -1 ? source.length : close;
        delimiter += source.slice(next + 1, end);
        quoted = true;
        next = end + 1;
      } else if (char === '\\') {
        delimiter += source[next + 1] ?? '';
        quoted = true;
        next += 2;
      } else {
        delimiter += char;
        next += 1;
      }
    }
    pendingHeredocs.push({ delimiter, stripTabs, quoted });
    return next;
  };

  const readSingleQuoted = (from) => {
    let next = from;
    let text = '';
    while (next < source.length) {
      if (source[next] !== "'") {
        text += source[next];
        next += 1;
      } else if (powershell && source[next + 1] === "'") {
        // In PowerShell, two single quotes inside single quotes are one quote.
        text += "'";
        next += 2;
      } else {
        next += 1;
        break;
      }
    }
    append(text, true);
    return next;
  };

  const readDoubleQuoted = (from) => {
    let next = from;
    append('', true);
    while (next < source.length) {
      const char = source[next];
      if (char === '"') {
        // In PowerShell, `""` inside double quotes is one quote.
        if (!powershell || source[next + 1] !== '"') return next + 1;
        append('"', true);
        next += 2;
      } else if (char === escape) {
        const escaped = source[next + 1] ?? '';
        // Inside double quotes, Bash only escapes `$`, a backtick, `"`, `\` and a new line. Any
        // other backslash stays, as in `"C:\Program Files"`.
        if (powershell || '$`"\\'.includes(escaped)) append(escaped, true);
        else if (escaped !== '\n') append(char + escaped, true);
        next += 2;
      } else if ((char === '$' && source[next + 1] === '(') || (!powershell && char === '`')) {
        next = readSubstitution(next);
        append('$(...)', true);
      } else {
        append(char, true);
        next += 1;
      }
    }
    return next;
  };

  /** `$'...'`, Bash's quoting with backslash escapes. Escapes are kept as the escaped letter. */
  const readAnsiC = (from) => {
    let next = from;
    let text = '';
    while (next < source.length && source[next] !== "'") {
      if (source[next] === '\\') {
        text += source[next + 1] ?? '';
        next += 2;
      } else {
        text += source[next];
        next += 1;
      }
    }
    append(text, true);
    return next + 1;
  };

  /** PowerShell here-strings: `@'` or `@"` at the end of a line, closed by `'@` or `"@`. */
  const readHereString = (from, quote) => {
    const close = source.indexOf(`\n${quote}@`, from);
    const body = source.slice(from, close === -1 ? source.length : close);
    if (quote === '"') readSubstitutionsIn(body, shell, commands);
    append(body, true);
    return close === -1 ? source.length : close + 3;
  };

  while (at < source.length) {
    const char = source[at];
    const next = source[at + 1];

    if (char === ')' && inSubstitution && depth === 0) {
      endCommand();
      return at + 1;
    }
    if (char === ' ' || char === '\t' || char === '\r') {
      endWord();
      at += 1;
    } else if (char === '\n') {
      endCommand();
      at = skipHeredocs(at + 1);
    } else if (char === '#' && word === undefined) {
      at = endOfLine(at);
    } else if (powershell && char === '<' && next === '#') {
      const close = source.indexOf('#>', at + 2);
      at = close === -1 ? source.length : close + 2;
    } else if (char === escape) {
      // A line continuation joins two lines; any other escaped character is literal.
      if (next !== '\n') append(next ?? '', true);
      at += 2;
    } else if (char === "'") {
      at = readSingleQuoted(at + 1);
    } else if (char === '"') {
      at = readDoubleQuoted(at + 1);
    } else if ((char === '$' && next === '(') || (!powershell && char === '`')) {
      at = readSubstitution(at);
      append('$(...)', true);
    } else if (!powershell && char === '$' && next === "'") {
      at = readAnsiC(at + 2);
    } else if (
      powershell &&
      char === '@' &&
      (next === "'" || next === '"') &&
      /^\r?\n/.test(source.slice(at + 2, at + 4))
    ) {
      at = readHereString(at + 2, next);
    } else if (char === ';' || char === '|' || (char === '&' && next !== '>')) {
      endCommand();
      at += 1;
    } else if (char === '(' || char === ')') {
      endCommand();
      depth = char === '(' ? depth + 1 : Math.max(0, depth - 1);
      at += 1;
    } else if (char === '<' || char === '>' || char === '&') {
      // Redirections: `>`, `>>`, `2>&1`, `&>`, `<<<`. In Bash, `<<` and `<<-` start a
      // here-document, whose body is read at the end of the line.
      endWord();
      if (!powershell && source.startsWith('<<', at) && source[at + 2] !== '<') {
        at = readHeredocStart(at + 2);
      } else {
        while (at < source.length && '<>&'.includes(source[at])) at += 1;
      }
    } else {
      append(char, false);
      at += 1;
    }
  }
  endCommand();
  return at;
}

/** Reads a backtick substitution from `start`, and returns its inner command and where it ends. */
function readBackticks(source, start) {
  let inner = '';
  let at = start;
  while (at < source.length && source[at] !== '`') {
    if (source[at] === '\\' && '`\\$'.includes(source[at + 1] ?? '')) {
      inner += source[at + 1];
      at += 2;
    } else {
      inner += source[at];
      at += 1;
    }
  }
  return [inner, at + 1];
}

/** Finds the commands inside `$(...)` and backticks in text that is otherwise data. */
function readSubstitutionsIn(text, shell, commands) {
  for (let at = 0; at < text.length; at += 1) {
    if (text[at] === '\\') {
      at += 1;
    } else if (text[at] === '$' && text[at + 1] === '(') {
      at = readCommands(text, at + 2, shell, commands, true) - 1;
    } else if (text[at] === '`' && shell !== 'powershell') {
      const [inner, end] = readBackticks(text, at + 1);
      readCommands(inner, 0, shell, commands, false);
      at = end - 1;
    }
  }
}
