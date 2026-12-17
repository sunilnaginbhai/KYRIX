// Frame objects as they arrive, including when a token splits a quoted escape.
// Providers can return an array, newline-delimited JSON or adjacent objects.
export class RecordStream {
  private current = "";
  private depth = 0;
  private quoted = false;
  private escaped = false;

  *read(chunk: string): Generator<unknown> {
    for (const char of chunk) {
      if (!this.depth && char !== "{") continue;
      this.current += char;
      if (this.quoted) {
        if (this.escaped) this.escaped = false;
        else if (char === "\\") this.escaped = true;
        else if (char === '"') this.quoted = false;
      } else if (char === '"') this.quoted = true;
      else if (char === "{") this.depth++;
      else if (char === "}" && --this.depth === 0) {
        const item = JSON.parse(this.current);
        this.current = "";
        yield item;
      }
    }
  }

  finish() {
    if (this.depth) throw Error("Incomplete generated record");
  }
}
