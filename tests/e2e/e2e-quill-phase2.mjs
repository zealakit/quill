/**
 * Plan 06, Step 6.2 — three-browser real-UI regression suite for Phase 2.
 *
 * Serves the built React and Vanilla examples from two zero-dependency static
 * servers and drives them with the Playwright copy bundled in `ui-engine`'s
 * workspace. Each of the plan's 11 assertions runs against both examples in
 * Chromium, Firefox, and WebKit; console errors and uncaught page errors abort
 * the remaining checks for that run.
 *
 * The vanilla example has no HTML inspector, so the server appends one test
 * line (`globalThis.__quillEditor = editor;`) to its built `main.js`. That is
 * the same editor instance the example already uses; it only exposes the public
 * `getHTML()`/`getJSON()` the React example shows in its inspector. No example
 * source is modified.
 *
 * Run from the repository root:
 *   MOZ_DISABLE_CONTENT_SANDBOX=1 node tests/e2e/e2e-quill-phase2.mjs
 */

import { createServer } from "node:http";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { extname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = resolve(fileURLToPath(new URL(".", import.meta.url)));
const ROOT = resolve(HERE, "../..");
const ARTIFACTS = join(HERE, "artifacts");
const RESULTS_PATH = join(HERE, "results-phase2.json");
const PLAYWRIGHT_PACKAGE =
  process.env["PLAYWRIGHT_PACKAGE"] ??
  "/Users/huynguyen/Workplace/starup-projects/ui-engine/node_modules/.pnpm/playwright@1.65.1/node_modules/playwright";
const PLAYWRIGHT_VERSION = "1.65.1";
const CONTENT = "[data-quill-content]";
const TOOLBAR = "[data-quill-toolbar]";
const BUBBLE = "[data-quill-bubble]";

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".map": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
};

const LABELS = {
  react: {
    h1: "Heading 1",
    h2: "Heading 2",
    h3: "Heading 3",
    paragraph: "Paragraph",
    alignLeft: "Align left",
    alignCenter: "Align center",
    alignRight: "Align right",
    justify: "Justify",
    increaseIndent: "Increase indent",
    decreaseIndent: "Decrease indent",
    bold: "Bold",
    italic: "Italic",
    undo: "Undo",
    strongNeedle: "React",
    strongAfter: "ReXYact",
  },
  vanilla: {
    h1: "H1",
    h2: "H2",
    h3: "H3",
    paragraph: "P",
    alignLeft: "Align left",
    alignCenter: "Align centre",
    alignRight: "Align right",
    justify: null,
    increaseIndent: "Indent",
    decreaseIndent: "Outdent",
    bold: "Bold",
    italic: "Italic",
    undo: "Undo",
    strongNeedle: "bold",
    strongAfter: "boXYld",
  },
};

/* -------------------------------------------------------------------------- */
/* Static server                                                              */
/* -------------------------------------------------------------------------- */

function startStaticServer(rootDir, { instrumentVanilla = false } = {}) {
  return new Promise((resolvePromise, reject) => {
    const server = createServer(async (request, response) => {
      try {
        const url = new URL(request.url ?? "/", "http://127.0.0.1");
        let pathname = decodeURIComponent(url.pathname);
        if (pathname === "/favicon.ico") {
          response.writeHead(204).end();
          return;
        }
        if (pathname === "/" || pathname.endsWith("/")) {
          pathname += "index.html";
        }
        const filePath = resolve(rootDir, `.${pathname}`);
        if (
          filePath !== rootDir &&
          !filePath.startsWith(`${rootDir}/`) &&
          !filePath.startsWith(`${rootDir}\\`)
        ) {
          response.writeHead(403).end("forbidden");
          return;
        }
        let body = await readFile(filePath);
        if (instrumentVanilla && filePath.endsWith("main.js")) {
          body = Buffer.concat([
            body,
            Buffer.from("\nglobalThis.__quillEditor = editor;\n"),
          ]);
        }
        response.writeHead(200, {
          "content-type":
            MIME_TYPES[extname(filePath).toLowerCase()] ??
            "application/octet-stream",
          "cache-control": "no-store",
        });
        response.end(body);
      } catch {
        response
          .writeHead(404, { "content-type": "text/plain" })
          .end("not found");
      }
    });
    server.on("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      resolvePromise({
        url: `http://127.0.0.1:${address.port}`,
        close: () =>
          new Promise((done) => {
            server.close(() => done());
          }),
      });
    });
  });
}

/* -------------------------------------------------------------------------- */
/* Page helpers                                                               */
/* -------------------------------------------------------------------------- */

const INIT_HELPERS = () => {
  const root = () => {
    const element = document.querySelector("[data-quill-content]");
    if (element === null) {
      throw new Error("The editor content root is missing");
    }
    return element;
  };
  const block = (selector) => {
    const element = root().querySelector(selector);
    if (element === null) {
      throw new Error(`Block "${selector}" is missing`);
    }
    return element;
  };
  const textNode = (selector, needle) => {
    const element = block(selector);
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    let node = walker.nextNode();
    while (node !== null) {
      const index = node.data.indexOf(needle);
      if (index !== -1) {
        return { node, index };
      }
      node = walker.nextNode();
    }
    throw new Error(`Text "${needle}" is missing from "${selector}"`);
  };
  const apply = (range) => {
    root().focus();
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    document.dispatchEvent(new Event("selectionchange"));
  };
  window.__e2eQuill = {
    setCaret(selector, needle, offset) {
      const { node, index } = textNode(selector, needle);
      const range = document.createRange();
      range.setStart(node, index + offset);
      range.collapse(true);
      apply(range);
    },
    caretAtEnd(selector) {
      const element = block(selector);
      const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
      let last = null;
      let node = walker.nextNode();
      while (node !== null) {
        last = node;
        node = walker.nextNode();
      }
      const range = document.createRange();
      if (last === null) {
        range.selectNodeContents(element);
        range.collapse(true);
      } else {
        range.setStart(last, last.length);
        range.collapse(true);
      }
      apply(range);
    },
    select(selector, needle, start, end) {
      const { node, index } = textNode(selector, needle);
      const range = document.createRange();
      range.setStart(node, index + start);
      range.setEnd(node, index + end);
      apply(range);
    },
    selectAll(selector) {
      const range = document.createRange();
      range.selectNodeContents(block(selector));
      apply(range);
    },
    selection() {
      const selection = window.getSelection();
      const anchor = selection?.anchorNode ?? null;
      return {
        text:
          anchor === null
            ? null
            : (anchor.parentElement?.textContent ?? anchor.textContent ?? null),
        offset: selection?.anchorOffset ?? null,
        collapsed: selection?.isCollapsed ?? null,
      };
    },
    blockText(selector) {
      return block(selector).textContent ?? "";
    },
    blockCount() {
      return root().children.length;
    },
    blockSummary() {
      const children = [...root().children];
      const last = children.at(-1) ?? null;
      return {
        count: children.length,
        tags: children.map((element) => element.tagName),
        lastTag: last?.tagName ?? null,
        lastId: last?.getAttribute("data-quill-id") ?? null,
        lastText: (last?.textContent ?? "").replace(/\s+/g, " ").trim(),
      };
    },
    duplicateIds() {
      const ids = [...root().querySelectorAll("[data-quill-id]")].map(
        (element) => element.getAttribute("data-quill-id"),
      );
      const seen = new Set();
      const duplicates = new Set();
      for (const id of ids) {
        if (seen.has(id)) {
          duplicates.add(id);
        }
        seen.add(id);
      }
      return { total: ids.length, duplicates: [...duplicates] };
    },
    emptyBlockAfter(text) {
      const children = [...root().children];
      const index = children.findIndex((element) =>
        (element.textContent ?? "").includes(text),
      );
      if (index === -1) {
        return null;
      }
      const target = children[index + 1] ?? null;
      if (target === null) {
        return null;
      }
      const sentinel = target.querySelector('br[data-quill-br="true"]');
      const rect = target.getBoundingClientRect();
      return {
        tag: target.tagName,
        text: (target.textContent ?? "").replace(/\s+/g, " ").trim(),
        hasSentinel: sentinel !== null,
        height: rect.height,
      };
    },
    image() {
      const image = root().querySelector("img");
      return image === null
        ? null
        : {
            width: image.getAttribute("width"),
            height: image.getAttribute("height"),
            naturalWidth: image.naturalWidth,
            naturalHeight: image.naturalHeight,
            rectWidth: image.getBoundingClientRect().width,
            rectHeight: image.getBoundingClientRect().height,
          };
    },
    strongText() {
      return root().querySelector("p strong")?.textContent ?? null;
    },
  };
};

async function newPage(browser) {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 960 },
  });
  const page = await context.newPage();
  await page.addInitScript(INIT_HELPERS);
  return { context, page };
}

async function waitFor(page, probe, { timeout = 5000, interval = 100 } = {}) {
  const started = Date.now();
  while (Date.now() - started < timeout) {
    try {
      const value = await probe();
      if (value) {
        return value;
      }
    } catch {
      // Keep polling: the DOM may still be mounting.
    }
    await page.waitForTimeout(interval);
  }
  return false;
}

async function waitForReady(page, example) {
  await page.waitForSelector(CONTENT, { timeout: 10_000 });
  if (example === "react") {
    await page.waitForFunction(
      () => document.querySelectorAll(".inspector pre").length >= 2,
      undefined,
      { timeout: 10_000 },
    );
  } else {
    await page.waitForFunction(
      () => typeof globalThis.__quillEditor === "object",
      undefined,
      { timeout: 10_000 },
    );
  }
  await page.waitForTimeout(250);
}

async function reload(t) {
  await t.page.goto(t.url, { waitUntil: "load" });
  await waitForReady(t.page, t.example);
}

async function caret(t, selector, needle, offset) {
  await t.page.evaluate(
    ({ selector: innerSelector, needle: innerNeedle, offset: innerOffset }) => {
      window.__e2eQuill.setCaret(innerSelector, innerNeedle, innerOffset);
    },
    { selector, needle, offset },
  );
  await t.page.waitForTimeout(250);
}

async function caretAtEnd(t, selector) {
  await t.page.evaluate((innerSelector) => {
    window.__e2eQuill.caretAtEnd(innerSelector);
  }, selector);
  await t.page.waitForTimeout(250);
}

async function selectRange(t, selector, needle, start, end) {
  await t.page.evaluate(
    ({
      selector: innerSelector,
      needle: innerNeedle,
      start: innerStart,
      end: innerEnd,
    }) => {
      window.__e2eQuill.select(
        innerSelector,
        innerNeedle,
        innerStart,
        innerEnd,
      );
    },
    { selector, needle, start, end },
  );
  await t.page.waitForTimeout(250);
}

async function selectAll(t, selector) {
  await t.page.evaluate((innerSelector) => {
    window.__e2eQuill.selectAll(innerSelector);
  }, selector);
  await t.page.waitForTimeout(200);
}

async function selectionOf(page) {
  return page.evaluate(() => window.__e2eQuill.selection());
}

async function clickToolbar(t, label) {
  await t.page.locator(`${TOOLBAR} button[aria-label="${label}"]`).click();
  await t.page.waitForTimeout(250);
}

async function pressed(page, label) {
  return page.getAttribute(
    `${TOOLBAR} button[aria-label="${label}"]`,
    "aria-pressed",
  );
}

async function disabled(page, label) {
  return page.getAttribute(
    `${TOOLBAR} button[aria-label="${label}"]`,
    "aria-disabled",
  );
}

async function readHtml(t) {
  if (t.example === "react") {
    const pre = t.page.locator(".inspector pre").first();
    if ((await pre.count()) === 0) {
      return "";
    }
    return (await pre.textContent()) ?? "";
  }
  return t.page.evaluate(() => globalThis.__quillEditor?.getHTML() ?? "");
}

async function readJsonLength(t) {
  if (t.example === "react") {
    const pre = t.page.locator(".inspector pre").nth(1);
    if ((await pre.count()) === 0) {
      return null;
    }
    const text = (await pre.textContent()) ?? "";
    const parsed = JSON.parse(text);
    return parsed.doc.content.length;
  }
  return t.page.evaluate(
    () => globalThis.__quillEditor?.getJSON().doc.content.length ?? null,
  );
}

async function pollHtml(t, needle, timeout = 4000) {
  return waitFor(t.page, async () => (await readHtml(t)).includes(needle), {
    timeout,
  });
}

async function dragBy(page, box, deltaX, deltaY = 0) {
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + deltaX, y + deltaY, { steps: 10 });
  await page.mouse.up();
  await page.waitForTimeout(500);
}

/* -------------------------------------------------------------------------- */
/* Assertion recorder                                                         */
/* -------------------------------------------------------------------------- */

function createProbe() {
  const failures = [];
  const notes = [];
  const notRun = [];
  return {
    check(condition, message, actual) {
      if (!condition) {
        failures.push({ message, actual });
      }
      return condition;
    },
    equal(actual, expected, message) {
      return this.check(actual === expected, message, { actual, expected });
    },
    note(message, value) {
      notes.push({ message, value });
    },
    fail(message, actual) {
      failures.push({ message, actual });
    },
    skip(message) {
      notRun.push(message);
    },
    result() {
      return {
        status:
          failures.length > 0 ? "FAIL" : notRun.length > 0 ? "NOT RUN" : "PASS",
        failures,
        notes,
        notRun,
      };
    },
  };
}

/* -------------------------------------------------------------------------- */
/* The 11 checks                                                              */
/* -------------------------------------------------------------------------- */

async function checkHeadingExclusive(t, p) {
  await caret(t, "h2", "Zealakit Quill", 1);
  const h1 = await pressed(t.page, t.labels.h1);
  const h2 = await pressed(t.page, t.labels.h2);
  const h3 = await pressed(t.page, t.labels.h3);
  p.equal(h2, "true", "Heading 2 is pressed with the caret in the <h2>");
  p.equal(h1, "false", "Heading 1 is not pressed");
  p.equal(h3, "false", "Heading 3 is not pressed");
  p.note("aria-pressed", { h1, h2, h3 });
}

async function checkTypingInsideBold(t, p) {
  await caret(t, "p strong", t.labels.strongNeedle, 2);
  await t.page.keyboard.type("XY");
  await t.page.waitForTimeout(300);
  const strong = await t.page.evaluate(() => window.__e2eQuill.strongText());
  p.equal(strong, t.labels.strongAfter, "Typed XY landed inside <strong>");
  const html = await readHtml(t);
  p.check(
    html.includes(`<strong>${t.labels.strongAfter}</strong>`),
    "HTML inspector also shows XY inside <strong>",
    { expected: `<strong>${t.labels.strongAfter}</strong>` },
  );
  p.note("editor strong", strong);
}

async function checkAlignmentAndIndent(t, p) {
  await caret(t, "p", "A headless", 1);
  p.equal(
    await pressed(t.page, t.labels.alignLeft),
    "true",
    "Only Align left starts pressed",
  );
  for (const label of [
    t.labels.alignCenter,
    t.labels.alignRight,
    t.labels.justify,
  ]) {
    if (label !== null) {
      p.equal(
        await pressed(t.page, label),
        "false",
        `${label} starts unpressed`,
      );
    }
  }
  p.equal(
    await disabled(t.page, t.labels.decreaseIndent),
    "true",
    "Decrease indent starts disabled at indent 0",
  );
  await clickToolbar(t, t.labels.increaseIndent);
  p.equal(
    await disabled(t.page, t.labels.decreaseIndent),
    "false",
    "Decrease indent enables at indent 1",
  );
  p.check(
    (await pressed(t.page, t.labels.increaseIndent)) !== "true",
    "Increase indent is never aria-pressed",
  );
  p.check(
    (await pressed(t.page, t.labels.decreaseIndent)) !== "true",
    "Decrease indent is never aria-pressed",
  );
  await clickToolbar(t, t.labels.alignCenter);
  p.equal(
    await pressed(t.page, t.labels.alignCenter),
    "true",
    "Align center is pressed after clicking it",
  );
  p.equal(
    await pressed(t.page, t.labels.alignLeft),
    "false",
    "Align left is unpressed after Align center",
  );
  p.equal(
    await pressed(t.page, t.labels.alignRight),
    "false",
    "Align right is unpressed after Align center",
  );
  if (t.labels.justify !== null) {
    p.equal(
      await pressed(t.page, t.labels.justify),
      "false",
      "Justify is unpressed after Align center",
    );
  }
  p.check(
    (await pressed(t.page, t.labels.increaseIndent)) !== "true",
    "Increase indent stays unpressed after alignment",
  );
  p.check(
    (await pressed(t.page, t.labels.decreaseIndent)) !== "true",
    "Decrease indent stays unpressed after alignment",
  );
}

async function checkLiveDomMatchesHtml(t, p) {
  await caret(t, "p", "A headless", 1);
  await clickToolbar(t, t.labels.alignCenter);
  await clickToolbar(t, t.labels.increaseIndent);
  const style = await t.page.evaluate(() => {
    const element = document.querySelector("[data-quill-content] p");
    const computed = getComputedStyle(element);
    return {
      textAlign: computed.textAlign,
      indent: element.getAttribute("data-indent"),
      paddingInlineStart: Number.parseFloat(computed.paddingInlineStart),
      outer: element.outerHTML.slice(0, 220),
    };
  });
  p.equal(style.textAlign, "center", "Computed textAlign is center");
  p.equal(style.indent, "1", "The block carries data-indent=1");
  p.check(
    style.paddingInlineStart > 0,
    "Computed paddingInlineStart is > 0",
    style.paddingInlineStart,
  );
  const html = await readHtml(t);
  p.check(
    html.includes("text-align: center"),
    "Inspector HTML has text-align: center",
  );
  p.check(html.includes('data-indent="1"'), "Inspector HTML has data-indent=1");
  p.note("block", style);
}

async function checkHeadingTogglesStable(t, p) {
  await caret(t, "h2", "Zealakit Quill", 1);
  const before = await t.page.evaluate(() => window.__e2eQuill.blockSummary());
  const beforeJson = await readJsonLength(t);
  for (const label of [t.labels.h1, t.labels.paragraph, t.labels.h2]) {
    await clickToolbar(t, label);
  }
  await t.page.waitForTimeout(300);
  const after = await t.page.evaluate(() => window.__e2eQuill.blockSummary());
  const ids = await t.page.evaluate(() => window.__e2eQuill.duplicateIds());
  const afterJson = await readJsonLength(t);
  p.equal(after.count, before.count, "Block count is unchanged");
  p.equal(
    afterJson,
    after.count,
    "Block count equals getJSON().doc.content.length",
  );
  p.check(
    ids.duplicates.length === 0,
    "No duplicate data-quill-id attributes",
    ids,
  );
  p.equal(after.lastTag, before.lastTag, "Last block tag is unchanged");
  p.equal(after.lastId, before.lastId, "Last block id is unchanged");
  p.equal(after.lastText, before.lastText, "Last block text is unchanged");
  p.equal(
    await t.page.evaluate(
      () => document.querySelector("[data-quill-content] h2") !== null,
    ),
    true,
    "The block is a heading again after H2 -> H1 -> P -> H2",
  );
  p.note("blocks", { before, after, beforeJson, afterJson, ids });
}

async function checkEnterFromHeading(t, p) {
  await caretAtEnd(t, "h2");
  const headingText = await t.page.evaluate(() =>
    (document.querySelector("[data-quill-content] h2")?.textContent ?? "")
      .replace(/\s+/g, " ")
      .trim(),
  );
  await t.page.keyboard.press("Enter");
  await t.page.waitForTimeout(250);
  await t.page.keyboard.type("Next");
  await t.page.waitForTimeout(300);
  const first = await t.page.evaluate(() => {
    const root = document.querySelector("[data-quill-content]");
    const children = [...root.children];
    return {
      count: children.length,
      blocks: children.map((element) => ({
        tag: element.tagName,
        text: (element.textContent ?? "").replace(/\s+/g, " ").trim(),
      })),
    };
  });
  const nextBlock = first.blocks.find((block) => block.text.includes("Next"));
  p.check(
    nextBlock !== undefined && nextBlock.tag === "P",
    "Enter at the end of the heading creates a <p>, and Next lands there",
    first.blocks,
  );
  p.check(
    first.blocks[0]?.tag === "H2" && first.blocks[0]?.text === headingText,
    "The original heading text is unchanged",
    { expected: headingText, actual: first.blocks[0] },
  );
  await t.page.keyboard.press("Enter");
  await t.page.waitForTimeout(300);
  const second = await t.page.evaluate(() =>
    window.__e2eQuill.emptyBlockAfter("Next"),
  );
  p.check(second !== null, "A second Enter creates another block");
  if (second !== null) {
    p.equal(second.tag, "P", "The empty block is a <p>");
    p.check(
      second.hasSentinel,
      'The empty <p> contains <br data-quill-br="true">',
      second,
    );
    p.check(second.height > 10, "The empty <p> has height > 10", second.height);
  }
  p.note("blocks after Enter", first.blocks);
  p.note(
    "heading outerHTML after Enter",
    await t.page.evaluate(
      () =>
        document.querySelector("[data-quill-content] h2")?.outerHTML ?? null,
    ),
  );
}

async function checkBackspaceDeleteStability(t, p) {
  await selectAll(t, "p");
  await t.page.keyboard.press("Backspace");
  await t.page.waitForTimeout(300);
  p.equal(
    (await t.page.evaluate(() => window.__e2eQuill.blockText("p"))).trim(),
    "",
    "The paragraph is empty after deleting its selection",
  );
  await t.page.keyboard.type("hello world");
  await t.page.waitForTimeout(300);
  p.equal(
    await t.page.evaluate(() => window.__e2eQuill.blockText("p")),
    "hello world",
    "Typing hello world keeps its order",
  );
  for (let index = 0; index < 5; index += 1) {
    await t.page.keyboard.press("Backspace");
    await t.page.waitForTimeout(30);
  }
  await t.page.keyboard.type("quill");
  await t.page.waitForTimeout(300);
  const backspaceText = await t.page.evaluate(() =>
    window.__e2eQuill.blockText("p"),
  );
  p.equal(backspaceText, "hello quill", "Backspace path yields hello quill");
  const backspaceSelection = await selectionOf(t.page);
  p.equal(
    backspaceSelection.offset,
    "hello quill".length,
    "The caret stays at the end after Backspace + typing",
  );

  await selectAll(t, "p");
  await t.page.keyboard.press("Backspace");
  await t.page.waitForTimeout(200);
  await t.page.keyboard.type("hello world");
  await t.page.waitForTimeout(300);
  await caret(t, "p", "world", 0);
  for (let index = 0; index < 5; index += 1) {
    await t.page.keyboard.press("Delete");
    await t.page.waitForTimeout(30);
  }
  await t.page.keyboard.type("quill");
  await t.page.waitForTimeout(300);
  const deleteText = await t.page.evaluate(() =>
    window.__e2eQuill.blockText("p"),
  );
  p.equal(deleteText, "hello quill", "Delete path yields hello quill");
  const deleteSelection = await selectionOf(t.page);
  p.equal(
    deleteSelection.offset,
    "hello quill".length,
    "The caret stays at the end after Delete + typing",
  );
}

async function checkCollapsedBoldToggle(t, p) {
  await caret(t, "p", "A headless", 1);
  const before = await selectionOf(t.page);
  await clickToolbar(t, t.labels.bold);
  p.equal(
    await pressed(t.page, t.labels.bold),
    "true",
    "Bold reads aria-pressed=true immediately",
  );
  const after = await selectionOf(t.page);
  p.equal(after.offset, before.offset, "Clicking Bold does not move the caret");
  p.equal(after.text, before.text, "Clicking Bold keeps the same text node");
  await t.page.keyboard.type("abc");
  await t.page.waitForTimeout(300);
  const strong = await t.page.evaluate(() => window.__e2eQuill.strongText());
  p.equal(strong, "abc", "Typing abc produces a <strong>abc</strong> run");
  p.check(
    await pollHtml(t, "<strong>abc</strong>"),
    "HTML inspector contains <strong>abc</strong>",
  );
  await caret(t, "blockquote p", "Every", 1);
  p.equal(
    await pressed(t.page, t.labels.bold),
    "false",
    "Moving to another block resets Bold to false",
  );
}

async function checkBubble(t, p) {
  await selectRange(t, "p", "headless", 0, "headless".length);
  const visible = await waitFor(
    t.page,
    async () =>
      (await t.page.locator(`${BUBBLE}[data-open]`).count()) > 0 &&
      (await t.page.locator(BUBBLE).isVisible()),
    { timeout: 4000 },
  );
  p.check(visible, "Selecting a range opens the floating bubble");
  if (!visible) {
    return;
  }
  const bubbleItalic = t.page.locator(
    `${BUBBLE} button[aria-label="${t.labels.italic}"]`,
  );
  p.check(
    (await bubbleItalic.count()) > 0,
    "The bubble exposes an Italic button",
  );
  await bubbleItalic.first().click();
  await t.page.waitForTimeout(400);
  const em = await t.page.evaluate(() =>
    [...document.querySelectorAll("[data-quill-content] p em")].map(
      (element) => element.textContent,
    ),
  );
  p.check(
    em.includes("headless"),
    "Clicking Italic in the bubble wraps the range in <em>",
    em,
  );
  p.check(
    await pollHtml(t, "<em>headless</em>"),
    "HTML inspector contains <em>headless</em>",
  );
  await t.page.locator(`${CONTENT} h2`).click();
  await t.page.waitForTimeout(500);
  const openAfter = await t.page.locator(`${BUBBLE}[data-open]`).count();
  const hiddenAfter = await t.page
    .locator(BUBBLE)
    .evaluate((element) => element.hidden);
  p.equal(openAfter, 0, "Collapsing the selection removes data-open");
  p.equal(hiddenAfter, true, "Collapsing the selection hides the bubble");
}

async function checkImageResize(t, p) {
  await t.page.locator(`${CONTENT} img`).click();
  await t.page.waitForTimeout(600);
  const firstClick =
    (await t.page.locator("[data-quill-image-resize]").count()) > 0;
  p.check(firstClick, "Clicking the sample image shows the resize overlay");
  let overlay = firstClick;
  if (!overlay) {
    p.note(
      "first click on the image did not show handles; retried after focusing the editor",
      true,
    );
    await t.page.evaluate(() => {
      document.querySelector("[data-quill-content]").focus();
    });
    await t.page.locator(`${CONTENT} img`).click();
    await t.page.waitForTimeout(600);
    overlay = (await t.page.locator("[data-quill-image-resize]").count()) > 0;
    p.check(overlay, "Handles appear after focus-then-click on the image");
  }
  if (!overlay) {
    p.skip("Image resize drag could not run: no overlay");
    p.skip("Image resize keyboard could not run: no overlay");
    return;
  }
  const beforeHtml = await readHtml(t);
  p.check(
    !beforeHtml.includes("data-quill-image-resize"),
    "Inspector HTML has no resize-overlay markup",
  );
  const before = await t.page.evaluate(() => window.__e2eQuill.image());
  const handle = t.page.locator('[data-quill-image-resize-handle="se"]');
  const box = await handle.boundingBox();
  if (box === null) {
    p.skip("Image resize drag could not run: SE handle has no box");
  } else {
    await dragBy(t.page, box, 40, 0);
    let after = await t.page.evaluate(() => window.__e2eQuill.image());
    if (Number(after?.width) === Number(before?.width)) {
      // WebKit occasionally drops the first synthetic pointer sequence; one
      // clean retry distinguishes a flaky event from a broken drag.
      await dragBy(t.page, box, 40, 0);
      after = await t.page.evaluate(() => window.__e2eQuill.image());
    }
    const afterHtml = await readHtml(t);
    p.equal(
      Number(after?.width),
      Number(before?.width) + 40,
      "Dragging the SE handle right by 40 updates the width attribute",
    );
    p.check(
      afterHtml.includes(`width="${after?.width}"`),
      "Inspector HTML reflects the new width",
      { width: after?.width },
    );
    p.check(
      afterHtml !== beforeHtml,
      "Inspector HTML changed after the image drag",
    );
    await clickToolbar(t, t.labels.undo);
    const undone = await t.page.evaluate(() => window.__e2eQuill.image());
    p.equal(
      Number(undone?.width),
      Number(before?.width),
      "One Undo restores the original image width",
    );
    p.check(
      (await readHtml(t)) === beforeHtml,
      "One Undo restores the original HTML",
    );
  }
  let keyboardHandle = t.page.locator('[data-quill-image-resize-handle="se"]');
  if ((await keyboardHandle.count()) === 0) {
    // Undo may clear the node selection in some engines; re-select the image
    // before testing the keyboard path.
    await t.page.evaluate(() => {
      document.querySelector("[data-quill-content]").focus();
    });
    await t.page.locator(`${CONTENT} img`).click();
    await t.page.waitForTimeout(600);
    keyboardHandle = t.page.locator('[data-quill-image-resize-handle="se"]');
  }
  if ((await keyboardHandle.count()) === 0) {
    p.skip("Image resize keyboard could not run: SE handle is gone");
  } else {
    const current = await t.page.evaluate(() => window.__e2eQuill.image());
    await keyboardHandle.focus();
    await t.page.keyboard.press("ArrowRight");
    await t.page.waitForTimeout(400);
    const afterKey = await t.page.evaluate(() => window.__e2eQuill.image());
    p.equal(
      Number(afterKey?.width),
      Number(current?.width) + 10,
      "ArrowRight on the SE handle grows the image by 10px",
    );
    p.check(
      (await readHtml(t)).includes(`width="${afterKey?.width}"`),
      "Inspector HTML reflects the keyboard resize",
    );
  }
}

async function checkTableResize(t, p) {
  await t.page
    .locator(`${CONTENT} table th`)
    .filter({ hasText: "Feature" })
    .first()
    .click();
  await t.page.waitForTimeout(600);
  const separators = t.page.locator(
    '[role="separator"][data-quill-col-resize]',
  );
  const count = await separators.count();
  p.check(count >= 2, "Column separators appear for the table", { count });
  if (count === 0) {
    p.skip("Table pointer resize could not run: no separators");
    p.skip("Table keyboard resize could not run: no separators");
    return;
  }
  const before = await t.page.evaluate(() => {
    const table = document.querySelector("[data-quill-content] table");
    const separator = document.querySelector(
      '[role="separator"][data-quill-col-resize]',
    );
    return {
      value: Number(separator?.getAttribute("aria-valuenow")),
      styleWidth: table?.rows[0]?.cells[0]?.style.width ?? "",
      html: "",
    };
  });
  const beforeHtml = await readHtml(t);
  p.check(
    !beforeHtml.includes("data-quill-col-resize"),
    "Inspector HTML has no column-separator markup",
  );
  const box = await separators.first().boundingBox();
  if (box === null) {
    p.skip("Table pointer resize could not run: separator has no box");
  } else {
    await dragBy(t.page, box, 30, 0);
    const after = await t.page.evaluate(() => {
      const table = document.querySelector("[data-quill-content] table");
      return {
        styleWidth: table?.rows[0]?.cells[0]?.style.width ?? "",
        now: Number(
          document
            .querySelector('[role="separator"][data-quill-col-resize]')
            ?.getAttribute("aria-valuenow"),
        ),
      };
    });
    const afterHtml = await readHtml(t);
    const expected = before.value + 30;
    p.check(
      Number.parseFloat(after.styleWidth) === expected,
      "Pointer drag updates the column width style",
      { before: before.value, after, expected },
    );
    p.check(
      afterHtml.includes(`width: ${expected}px`),
      "Inspector HTML reflects the pointer column width",
      { expected: `width: ${expected}px` },
    );
    p.check(
      afterHtml !== beforeHtml,
      "Inspector HTML changed after the column drag",
    );
  }
  const separator = separators.first();
  if ((await separator.count()) === 0) {
    p.skip("Table keyboard resize could not run: separator is gone");
    return;
  }
  const current = await t.page.evaluate(() => {
    const table = document.querySelector("[data-quill-content] table");
    return {
      styleWidth: table?.rows[0]?.cells[0]?.style.width ?? "",
      now: Number(
        document
          .querySelector('[role="separator"][data-quill-col-resize]')
          ?.getAttribute("aria-valuenow"),
      ),
    };
  });
  await separator.focus();
  await t.page.keyboard.press("ArrowRight");
  await t.page.waitForTimeout(500);
  const afterKey = await t.page.evaluate(() => {
    const table = document.querySelector("[data-quill-content] table");
    return {
      styleWidth: table?.rows[0]?.cells[0]?.style.width ?? "",
      now: Number(
        document
          .querySelector('[role="separator"][data-quill-col-resize]')
          ?.getAttribute("aria-valuenow"),
      ),
    };
  });
  const expected = current.now + 16;
  p.check(
    Number.parseFloat(afterKey.styleWidth) === expected,
    "ArrowRight grows the focused column by 16px",
    { before: current, after: afterKey, expected },
  );
  p.check(
    (await readHtml(t)).includes(`width: ${expected}px`),
    "Inspector HTML reflects the keyboard column width",
  );
}

async function checkImeBold(t, p) {
  await caret(t, "p strong", t.labels.strongNeedle, 2);
  await t.page.evaluate((word) => {
    const root = document.querySelector("[data-quill-content]");
    const strong = root.querySelector("p strong");
    root.dispatchEvent(
      new CompositionEvent("compositionstart", { bubbles: true, data: "" }),
    );
    const text = strong.firstChild;
    const offset = 2;
    text.data = text.data.slice(0, offset) + word + text.data.slice(offset);
    const range = document.createRange();
    range.setStart(text, offset + word.length);
    range.collapse(true);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    root.dispatchEvent(
      new CompositionEvent("compositionend", { bubbles: true, data: word }),
    );
  }, "Tiếng Việt");
  await t.page.waitForTimeout(600);
  const info = await t.page.evaluate(() => {
    const strong = document.querySelector("[data-quill-content] p strong");
    return {
      text: strong?.textContent ?? null,
      composing:
        document
          .querySelector("[data-quill-content]")
          ?.getAttribute("data-composing") ?? null,
    };
  });
  p.check(
    info.text !== null && info.text.includes("Tiếng Việt"),
    "The composed Vietnamese word sits inside <strong>",
    info,
  );
  p.check(info.composing === null, "The composing marker is cleared");
  const html = await readHtml(t);
  p.check(
    /<strong>[^<]*Tiếng Việt[^<]*<\/strong>/.test(html),
    "HTML inspector keeps the <strong> mark around the composed word",
  );
}

const CHECKS = [
  {
    id: "1-heading-exclusive",
    title: "Mutually exclusive H1/H2/H3 aria-pressed in the <h2>",
    run: checkHeadingExclusive,
  },
  {
    id: "2-typing-inside-bold",
    title: "Typing XY inside the bold run stays bold in DOM and HTML",
    run: checkTypingInsideBold,
  },
  {
    id: "3-alignment-and-indent",
    title: "Alignment is exclusive, indent buttons are never pressed",
    run: checkAlignmentAndIndent,
  },
  {
    id: "4-live-dom-matches-html",
    title: "Live DOM (align center, indent 1) matches the inspector HTML",
    run: checkLiveDomMatchesHtml,
  },
  {
    id: "5-heading-toggles",
    title: "H2 -> H1 -> P -> H2 keeps blocks, ids, and getJSON length",
    run: checkHeadingTogglesStable,
  },
  {
    id: "6-enter-from-heading",
    title: "Enter at the heading end starts a <p> with a sentinel <br>",
    run: checkEnterFromHeading,
  },
  {
    id: "7-backspace-delete",
    title: "Backspace/Delete caret stability yields hello quill",
    run: checkBackspaceDeleteStability,
  },
  {
    id: "8-collapsed-bold",
    title: "Collapsed-caret Bold keeps the caret, types <strong>abc</strong>",
    run: checkCollapsedBoldToggle,
  },
  {
    id: "9-bubble",
    title: "QuillBubble opens on selection, applies Italic, hides on collapse",
    run: checkBubble,
  },
  {
    id: "10-image-and-table-resize",
    title: "Image resize and table column resize (pointer and keyboard)",
    run: async (t, p) => {
      await checkImageResize(t, p);
      await reload(t);
      await checkTableResize(t, p);
    },
  },
  {
    id: "11-ime-bold",
    title: "Vietnamese IME composition keeps the bold mark",
    run: checkImeBold,
  },
];

/* -------------------------------------------------------------------------- */
/* Diagnostics (reported, not counted in the 11)                              */
/* -------------------------------------------------------------------------- */

async function runDiagnostics(t, browserName, diagnostics) {
  await reload(t);
  const table = await t.page.evaluate(() => {
    const element = document.querySelector("[data-quill-content] table");
    return element === null
      ? null
      : {
          rows: element.rows.length,
          hasThead: element.querySelector("thead") !== null,
          hasTbody: element.querySelector("tbody") !== null,
        };
  });
  diagnostics.push({
    id: "table-initial-upcast",
    browser: browserName,
    example: t.example,
    // The live reconciler appends rows directly under <table>; only the
    // serialized HTML carries <thead>/<tbody>. The real regression to catch is
    // pretty-printed whitespace inventing ghost rows.
    status: table !== null && table.rows === 3 ? "PASS" : "FAIL",
    expected: { rows: 3 },
    actual: table,
  });

  const image = await t.page.evaluate(() => window.__e2eQuill.image());
  diagnostics.push({
    id: "sample-image-intrinsic",
    browser: browserName,
    example: t.example,
    status:
      image !== null && image.naturalWidth > 0 && image.naturalHeight > 0
        ? "PASS"
        : "FAIL",
    expected: { naturalWidth: 160, naturalHeight: 90 },
    actual: image,
  });
}

/* -------------------------------------------------------------------------- */
/* Runner                                                                     */
/* -------------------------------------------------------------------------- */

function fmt(value) {
  return JSON.stringify(value);
}

async function screenshot(page, browserName, example, id) {
  try {
    await mkdir(ARTIFACTS, { recursive: true });
    const file = join(ARTIFACTS, `${browserName}-${example}-${id}.png`);
    await page.screenshot({ path: file });
    return file.slice(ROOT.length + 1);
  } catch {
    return null;
  }
}

async function runCheck(t, definition, browserName, pageErrors) {
  const record = {
    id: definition.id,
    title: definition.title,
    status: "FAIL",
    failures: [],
    notes: [],
    notRun: [],
    consoleErrors: [],
    screenshot: null,
    error: null,
  };
  const errorsBefore = pageErrors.length;
  try {
    await t.page.goto(t.url, { waitUntil: "load" });
    await waitForReady(t.page, t.example);
    const probe = createProbe();
    await definition.run(t, probe, t.diagnostics, browserName);
    await t.page.waitForTimeout(150);
    Object.assign(record, probe.result());
  } catch (error) {
    record.status = "FAIL";
    record.error = String(error?.stack ?? error);
  }
  if (pageErrors.length > errorsBefore) {
    record.consoleErrors = pageErrors.slice(errorsBefore);
    record.status = "FAIL";
    record.screenshot = await screenshot(
      t.page,
      browserName,
      t.example,
      definition.id,
    );
  } else if (record.status === "FAIL") {
    record.screenshot = await screenshot(
      t.page,
      browserName,
      t.example,
      definition.id,
    );
  }
  return record;
}

async function runBrowser(browserName, launcher, urls, results) {
  let browser;
  try {
    browser = await launcher.launch();
  } catch (error) {
    for (const example of ["react", "vanilla"]) {
      results.runs.push({
        browser: browserName,
        example,
        url: urls[example],
        checks: CHECKS.map((definition) => ({
          id: definition.id,
          title: definition.title,
          status: "NOT RUN",
          failures: [],
          notes: [],
          notRun: [
            `Browser failed to launch: ${String(error?.message ?? error)}`,
          ],
          consoleErrors: [],
          screenshot: null,
        })),
        errors: [],
      });
    }
    return;
  }
  try {
    for (const example of ["react", "vanilla"]) {
      const { context, page } = await newPage(browser);
      const pageErrors = [];
      page.on("console", (message) => {
        if (message.type() === "error") {
          pageErrors.push(`console: ${message.text()}`);
        }
      });
      page.on("pageerror", (error) => {
        pageErrors.push(`pageerror: ${String(error?.message ?? error)}`);
      });
      const t = {
        page,
        example,
        url: urls[example],
        labels: LABELS[example],
        diagnostics: results.diagnostics,
      };
      const run = {
        browser: browserName,
        example,
        url: urls[example],
        checks: [],
        errors: [],
      };
      let aborted = null;
      for (const definition of CHECKS) {
        if (aborted !== null) {
          run.checks.push({
            id: definition.id,
            title: definition.title,
            status: "NOT RUN",
            failures: [],
            notes: [],
            notRun: [`Aborted after console/page error: ${aborted}`],
            consoleErrors: [],
            screenshot: null,
          });
          continue;
        }
        const record = await runCheck(t, definition, browserName, pageErrors);
        run.checks.push(record);
        if (record.consoleErrors.length > 0) {
          aborted = record.consoleErrors.join(" | ");
        }
      }
      if (aborted === null) {
        try {
          await page.goto(t.url, { waitUntil: "load" });
          await waitForReady(page, example);
          await checkImeBoldDiagnosticBridge(
            t,
            browserName,
            results.diagnostics,
          );
          await runDiagnostics(t, browserName, results.diagnostics);
        } catch (error) {
          results.diagnostics.push({
            id: "diagnostics",
            browser: browserName,
            example,
            status: "NOT RUN",
            expected: "initial-content invariants",
            actual: String(error?.message ?? error),
          });
        }
      }
      run.errors = pageErrors;
      results.runs.push(run);
      await context.close();
    }
  } finally {
    await browser.close();
  }
}

/**
 * Reuses the IME diagnostic that lives at the end of check 11 without running
 * the primary assertion again.
 */
async function checkImeBoldDiagnosticBridge(t, browserName, diagnostics) {
  await caret(t, "p strong", t.labels.strongNeedle, 2);
  await t.page.evaluate(() => {
    const root = document.querySelector("[data-quill-content]");
    const strong = root.querySelector("p strong");
    root.dispatchEvent(
      new CompositionEvent("compositionstart", { bubbles: true, data: "" }),
    );
    strong.textContent = "Tiếng Việt";
    const range = document.createRange();
    range.selectNodeContents(strong);
    range.collapse(false);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    root.dispatchEvent(
      new CompositionEvent("compositionend", {
        bubbles: true,
        data: "Tiếng Việt",
      }),
    );
  });
  await t.page.waitForTimeout(600);
  const replaced = await t.page.evaluate(() => {
    const strong = document.querySelector("[data-quill-content] p strong");
    return { text: strong?.textContent ?? null };
  });
  const replacedHtml = await readHtml(t);
  diagnostics.push({
    id: "ime-replace-bold-run",
    browser: browserName,
    example: t.example,
    status:
      replaced.text?.includes("Tiếng Việt") === true &&
      /<strong>[^<]*Tiếng Việt[^<]*<\/strong>/.test(replacedHtml)
        ? "PASS"
        : "FAIL",
    expected: "<strong>Tiếng Việt</strong> after replacing the whole bold run",
    actual: { text: replaced.text, html: replacedHtml.slice(0, 260) },
  });
}

function printReport(results) {
  let pass = 0;
  let fail = 0;
  let notRun = 0;
  for (const run of results.runs) {
    console.log(`\n=== ${run.browser} / ${run.example} (${run.url}) ===`);
    for (const record of run.checks) {
      if (record.status === "PASS") {
        pass += 1;
      } else if (record.status === "FAIL") {
        fail += 1;
      } else {
        notRun += 1;
      }
      console.log(`${record.status.padEnd(7)} ${record.id} — ${record.title}`);
      for (const failure of record.failures) {
        console.log(
          `        ✗ ${failure.message}${failure.actual === undefined ? "" : ` :: ${fmt(failure.actual)}`}`,
        );
      }
      if (record.error !== null) {
        console.log(`        ✗ ${record.error.split("\n")[0]}`);
      }
      for (const skip of record.notRun) {
        console.log(`        - ${skip}`);
      }
      if (record.screenshot !== null) {
        console.log(`        screenshot: ${record.screenshot}`);
      }
    }
    if (run.errors.length > 0) {
      console.log("  console/page errors:");
      for (const error of run.errors) {
        console.log(`    ! ${error}`);
      }
    }
  }
  if (results.diagnostics.length > 0) {
    console.log(
      "\n=== Diagnostics (reported, not counted in the 11 checks) ===",
    );
    for (const diagnostic of results.diagnostics) {
      if (diagnostic.id === "ime-replace-bold-run") {
        continue;
      }
      console.log(
        `${diagnostic.status.padEnd(7)} ${diagnostic.browser}/${diagnostic.example} ${diagnostic.id} — expected ${fmt(diagnostic.expected)} actual ${fmt(diagnostic.actual)}`,
      );
    }
    for (const diagnostic of results.diagnostics) {
      if (diagnostic.id !== "ime-replace-bold-run") {
        continue;
      }
      console.log(
        `${diagnostic.status.padEnd(7)} ${diagnostic.browser}/${diagnostic.example} ${diagnostic.id} — expected ${fmt(diagnostic.expected)} actual ${fmt(diagnostic.actual)}`,
      );
    }
  }
  const exitCode = fail > 0 || notRun > 0 ? 1 : 0;
  console.log(
    `\nSUMMARY: ${pass} PASS, ${fail} FAIL, ${notRun} NOT RUN of ${pass + fail + notRun} checks; exit ${exitCode}`,
  );
  results.summary = {
    pass,
    fail,
    notRun,
    total: pass + fail + notRun,
    exitCode,
  };
  return exitCode;
}

async function main() {
  const playwright = await import(
    pathToFileURL(join(PLAYWRIGHT_PACKAGE, "index.mjs")).href
  );
  const reactServer = await startStaticServer(
    join(ROOT, "examples/react/dist"),
  );
  const vanillaServer = await startStaticServer(
    join(ROOT, "examples/vanilla/dist"),
    { instrumentVanilla: true },
  );
  const urls = { react: reactServer.url, vanilla: vanillaServer.url };
  const results = {
    plan: "06-step-6.2",
    generatedAt: new Date().toISOString(),
    playwright: PLAYWRIGHT_VERSION,
    command:
      "MOZ_DISABLE_CONTENT_SANDBOX=1 node tests/e2e/e2e-quill-phase2.mjs",
    runs: [],
    diagnostics: [],
    summary: {},
  };
  const browsers = [
    ["chromium", playwright.chromium],
    ["firefox", playwright.firefox],
    ["webkit", playwright.webkit],
  ];
  try {
    for (const [name, launcher] of browsers) {
      console.log(`\n########## ${name} ##########`);
      await runBrowser(name, launcher, urls, results);
    }
  } finally {
    await reactServer.close();
    await vanillaServer.close();
  }
  const exitCode = printReport(results);
  await writeFile(
    RESULTS_PATH,
    `${JSON.stringify(results, null, 2)}\n`,
    "utf8",
  );
  console.log(`\nresults written to ${RESULTS_PATH}`);
  process.exitCode = exitCode;
}

await main();
