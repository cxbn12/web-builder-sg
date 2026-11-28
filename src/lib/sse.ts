/**
 * Minimal Server-Sent Events helpers (we POST, so the browser's EventSource
 * cannot be used; the client reads the fetch body stream instead).
 */

/** Formats one SSE message. JSON.stringify never emits raw newlines, so one data line is enough. */
export function sseEvent(event: string, data: unknown): string {
  return `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
}

/** Incremental parser: feed it text chunks in any split; it calls onEvent per complete message. */
export function createSSEParser(onEvent: (event: string, data: unknown) => void) {
  let buffer = "";

  const dispatch = (raw: string) => {
    let event = "message";
    const dataLines: string[] = [];
    for (const line of raw.split("\n")) {
      if (line.startsWith("event:")) event = line.slice(6).trim();
      else if (line.startsWith("data:")) dataLines.push(line.slice(5).replace(/^ /, ""));
    }
    if (!dataLines.length) return;
    try {
      onEvent(event, JSON.parse(dataLines.join("\n")));
    } catch {
      // ignore malformed messages
    }
  };

  return {
    push(chunk: string) {
      buffer += chunk.replace(/\r\n/g, "\n");
      let end: number;
      while ((end = buffer.indexOf("\n\n")) !== -1) {
        dispatch(buffer.slice(0, end));
        buffer = buffer.slice(end + 2);
      }
    },
  };
}
