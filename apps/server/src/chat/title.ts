const TITLE_MAX_LENGTH = 60;

/** A chat is titled after its first message, on one line and cut to fit the sidebar. */
export function titleFrom(text: string): string {
  const oneLine = text.replace(/\s+/g, ' ').trim();
  return oneLine.length <= TITLE_MAX_LENGTH ? oneLine : oneLine.slice(0, TITLE_MAX_LENGTH - 1).trimEnd() + '…';
}
