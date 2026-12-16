// Tidies what was pasted before anything reads it.

const TIME_LINE = /^(?:[\w, ]{0,16})?\d{1,2}:\d{2}\s?[AP]M\b|\(\d+ (?:minute|hour|day)s? ago\)/i;
const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/;

/** A command or a stray sentence is not a mail. */
export function looksLikeMail(text) {
  return (text.match(/\b[a-z]{2,}\b/gi)?.length ?? 0) >= 12;
}

/**
 * Text copied from Gmail starts with the sender's name, the time and a long "to ..." list.
 * Takes the sender from there and drops those lines, so they are not read as the message.
 */
export function readHeader(raw) {
  const lines = raw.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  const address =
    (raw.match(new RegExp(`<(${EMAIL.source})>`)) ??
      raw.match(new RegExp(`^\\s*(?:from|e-?mail)\\s*:.*?(${EMAIL.source})`, 'im')))?.[1].toLowerCase() ?? '';

  const time = lines.findIndex((line) => TIME_LINE.test(line));
  // A mail that already starts with its subject has no copied header above a time.
  if (time < 1 || time > 5 || lines.slice(0, time).some((line) => /^subject:/i.test(line))) return { text: raw.trim(), from: '', address };

  const from = lines[time - 1].replace(/<.*$/, '').replace(/\s+via\s+.*$/i, '').trim();
  const rest = lines.slice(time + 1);
  if (/^to\s/i.test(rest[0] ?? '')) rest.shift();
  return { text: rest.join('\n'), from, address };
}
