const ADDRESS = /(https?:\/\/\S+)/;

/** A to-do line with long web addresses shown as a short link to the site. */
export default function ItemText({ text }) {
  const parts = text.split(ADDRESS);
  const shown = new Set(); // the same address written twice is linked once

  return parts.map((part, index) => {
    if (index % 2 === 0) return part;
    const url = part.replace(/[.,;:)]+$/, '');
    if (shown.has(url)) return null;
    shown.add(url);
    return (
      <a key={url} href={url} target="_blank" rel="noreferrer" title={url}>
        {url.split('/')[2]}
      </a>
    );
  });
}
