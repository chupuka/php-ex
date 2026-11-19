/** Минимальный Markdown-рендерер: raw HTML экранируется, поэтому XSS невозможен. */
function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function inline(value: string): string {
  return escapeHtml(value)
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/\*([^*]+)\*/g, "<em>$1</em>");
}

export function renderMarkdown(markdown: string): string {
  const result: string[] = [];
  let listOpen = false;

  const closeList = () => {
    if (listOpen) {
      result.push("</ul>");
      listOpen = false;
    }
  };

  for (const line of markdown.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (trimmed === "") {
      closeList();
      continue;
    }
    const heading = /^(#{1,4})\s+(.*)$/.exec(trimmed);
    if (heading) {
      closeList();
      const level = heading[1].length;
      result.push(`<h${level}>${inline(heading[2])}</h${level}>`);
      continue;
    }
    const item = /^[-*]\s+(.*)$/.exec(trimmed);
    if (item) {
      if (!listOpen) {
        result.push("<ul>");
        listOpen = true;
      }
      result.push(`<li>${inline(item[1])}</li>`);
      continue;
    }
    closeList();
    result.push(`<p>${inline(trimmed)}</p>`);
  }
  closeList();
  return result.join("\n");
}
