// Turns a Gmail message into plain text, keeping the addresses behind its links.
const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', nbsp: ' ', '#39': "'" };

function decode(data) {
  const binary = atob(data.replace(/-/g, '+').replace(/_/g, '/'));
  return new TextDecoder().decode(Uint8Array.from(binary, (char) => char.charCodeAt(0)));
}

function findPart(part, type) {
  if (part.mimeType === type && part.body?.data) return decode(part.body.data);
  for (const child of part.parts ?? []) {
    const found = findPart(child, type);
    if (found) return found;
  }
  return '';
}

export function htmlToText(html) {
  return html
    .replace(/<(style|script|head)[\s\S]*?<\/\1>/gi, '')
    .replace(/<a\s[^>]*href="(https?:[^"]+)"[^>]*>([\s\S]*?)<\/a>/gi, '$2 $1 ')
    .replace(/<(?:br|\/p|\/div|\/li|\/tr|\/h\d)[^>]*>/gi, '\n')
    .replace(/<li[^>]*>/gi, '- ')
    .replace(/<[^>]+>/g, '')
    .replace(/&(amp|lt|gt|quot|nbsp|#39);/g, (_, name) => ENTITIES[name]);
}

export function bodyText(payload) {
  const plain = findPart(payload, 'text/plain');
  const rich = htmlToText(findPart(payload, 'text/html'));
  // Some senders cut the plain copy short, leaving out the date or the joining link.
  const size = (value) => value.replace(/https?:\S+|\s+/g, '').length;
  const text = size(rich) > size(plain) * 1.3 ? rich : plain || rich;
  return text
    .replace(/https?:\/\/\S{300,}/g, '') // tracking links
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s*\n+/g, '\n\n')
    .trim()
    .slice(0, 18000);
}
