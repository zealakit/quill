import { validateDocumentJSON } from "@zealakit/quill";
import type { DocumentJSON, QuillNode, Schema } from "@zealakit/quill";

export type NoteTheme = "dark" | "light";

export type NotePage = {
  readonly id: string;
  readonly sectionId: string;
  readonly title: string;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly initialHtml: string;
  readonly docJson: DocumentJSON | null;
};

export type NoteSection = {
  readonly id: string;
  readonly name: string;
  readonly accent: string;
};

export type WorkspaceSnapshot = {
  readonly theme: NoteTheme;
  readonly activeSectionId: string;
  readonly activePageId: string;
  readonly sections: readonly NoteSection[];
  readonly pages: readonly NotePage[];
};

const STORAGE_KEY = "zealakit:quill-onenote-workspace:v1";

export function formatPageTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  return date.toLocaleString("en-US", {
    weekday: "long",
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function collectPlainText(node: QuillNode, out: string[]): void {
  if (node.type === "text" && node.text !== undefined) {
    out.push(node.text);
    return;
  }
  for (const child of node.content) {
    collectPlainText(child, out);
  }
}

export function extractPageSnippet(page: NotePage): string {
  if (page.docJson !== null) {
    const out: string[] = [];
    for (const child of page.docJson.doc.content) {
      collectPlainText(child, out);
    }
    const text = out.join(" ").replace(/\s+/g, " ").trim();
    return text.length > 0 ? text.slice(0, 72) : "Empty note";
  }
  const stripped = page.initialHtml
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return stripped.length > 0 ? stripped.slice(0, 72) : "Empty note";
}

export function createSeedWorkspace(): WorkspaceSnapshot {
  const now = "2026-12-04T09:00:00.000Z";
  const earlier = "2026-12-03T16:30:00.000Z";
  return {
    theme: "dark",
    activeSectionId: "sec-product",
    activePageId: "page-kickoff",
    sections: [
      { id: "sec-inbox", name: "Quick Notes", accent: "#a855f7" },
      { id: "sec-product", name: "Product Spec", accent: "#3b82f6" },
      { id: "sec-sprint", name: "Sprint Tasks", accent: "#10b981" },
    ],
    pages: [
      {
        id: "page-welcome",
        sectionId: "sec-inbox",
        title: "Welcome to Quill Notes",
        createdAt: earlier,
        updatedAt: earlier,
        initialHtml:
          "<p>Type <strong>/</strong> anywhere on a blank line to insert headings, task lists, or data grids.</p><p>Select text or right-click embeds to use the contextual popup menu.</p>",
        docJson: null,
      },
      {
        id: "page-kickoff",
        sectionId: "sec-product",
        title: "Q4 Architecture Review",
        createdAt: earlier,
        updatedAt: now,
        initialHtml:
          '<h2>Release Checklist</h2><ul data-quill-task-list="true"><li data-quill-task-item="true" data-checked="true"><p>Unify contextual popup &amp; right-click contextmenu modes</p></li><li data-quill-task-item="true" data-checked="false"><p>Verify slash command filtering against registered plugins</p></li></ul><p>Right-click any selection, image layout, or grid cell to open contextual actions.</p>',
        docJson: null,
      },
      {
        id: "page-grid",
        sectionId: "sec-sprint",
        title: "Release Readiness Matrix",
        createdAt: earlier,
        updatedAt: earlier,
        initialHtml: (() => {
          const payload = JSON.stringify({
            gridId: "grid-1",
            columns: [
              { id: "c1", header: "Package", width: 180 },
              { id: "c2", header: "Owner", width: 120 },
              { id: "c3", header: "Status", width: 120 },
            ],
            rows: [
              {
                id: "r1",
                cells: { c1: "plugin-task-list", c2: "Core", c3: "Ready" },
              },
              {
                id: "r2",
                cells: { c1: "plugin-slash-menu", c2: "UI", c3: "Ready" },
              },
            ],
          })
            .replaceAll("&", "&amp;")
            .replaceAll('"', "&quot;");
          return `<p>Track package milestones below:</p><div data-quill-embed="datagrid" data-grid-id="grid-1" data-grid-payload="${payload}"></div>`;
        })(),
        docJson: null,
      },
    ],
  };
}

export function createBlankPage(
  sectionId: string,
  index: number,
  now = new Date().toISOString(),
): NotePage {
  return {
    id: `page-${Date.now().toString(36)}-${index}`,
    sectionId,
    title: "New page",
    createdAt: now,
    updatedAt: now,
    initialHtml: "<p></p>",
    docJson: null,
  };
}

function isNoteSection(value: unknown): value is NoteSection {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate["id"] === "string" &&
    candidate["id"].length > 0 &&
    typeof candidate["name"] === "string" &&
    typeof candidate["accent"] === "string"
  );
}

function isNotePage(value: unknown): value is NotePage {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate["id"] === "string" &&
    candidate["id"].length > 0 &&
    typeof candidate["sectionId"] === "string" &&
    candidate["sectionId"].length > 0 &&
    typeof candidate["title"] === "string" &&
    typeof candidate["createdAt"] === "string" &&
    typeof candidate["updatedAt"] === "string" &&
    typeof candidate["initialHtml"] === "string" &&
    (candidate["docJson"] === null ||
      (typeof candidate["docJson"] === "object" &&
        candidate["docJson"] !== null))
  );
}

export function loadWorkspaceSnapshot(schema?: Schema): WorkspaceSnapshot {
  const seed = createSeedWorkspace();
  if (
    typeof window === "undefined" ||
    typeof window.localStorage === "undefined"
  ) {
    return seed;
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === null) {
      return seed;
    }
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) {
      return seed;
    }
    const snapshot = parsed as Partial<WorkspaceSnapshot>;
    if (
      !Array.isArray(snapshot.sections) ||
      !Array.isArray(snapshot.pages) ||
      snapshot.sections.length === 0 ||
      snapshot.pages.length === 0 ||
      !snapshot.sections.every(isNoteSection) ||
      !snapshot.pages.every(isNotePage)
    ) {
      return seed;
    }
    const validatedPages = snapshot.pages.map((page) => {
      if (page.docJson !== null && schema !== undefined) {
        try {
          validateDocumentJSON(page.docJson, { schema });
        } catch {
          return { ...page, docJson: null };
        }
      }
      return page;
    });
    return {
      theme: snapshot.theme === "light" ? "light" : "dark",
      activeSectionId:
        typeof snapshot.activeSectionId === "string"
          ? snapshot.activeSectionId
          : seed.activeSectionId,
      activePageId:
        typeof snapshot.activePageId === "string"
          ? snapshot.activePageId
          : seed.activePageId,
      sections: snapshot.sections,
      pages: validatedPages,
    };
  } catch {
    return seed;
  }
}

export function saveWorkspaceSnapshot(snapshot: WorkspaceSnapshot): void {
  if (
    typeof window === "undefined" ||
    typeof window.localStorage === "undefined"
  ) {
    return;
  }
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
  } catch {
    // Ignore storage quota errors cleanly in demo mode.
  }
}
