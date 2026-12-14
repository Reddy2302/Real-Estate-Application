import type { Page } from "@playwright/test";

export function attachConsoleErrorListener(page: Page): string[] {
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push(`PAGEERROR: ${err.message}`));
  page.on("console", (msg) => {
    if (msg.type() === "error") {
      errors.push(`CONSOLE_ERROR: ${msg.text()}`);
    }
  });
  return errors;
}
