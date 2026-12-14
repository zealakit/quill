import { useEffect, useMemo, useRef, useState } from "react";
import type { ChangeEvent, ReactElement } from "react";
import type { ContextualPopupMode } from "@zealakit/quill";
import {
  Quill,
  QuillContent,
  QuillToolbar,
  QuillToolbarButton,
  QuillToolbarGroup,
  QuillToolbarSeparator,
} from "@zealakit/quill-react";
import { createOneNoteEditor } from "./editor-config.js";
import {
  createBlankPage,
  extractPageSnippet,
  formatPageTimestamp,
  loadWorkspaceSnapshot,
  saveWorkspaceSnapshot,
} from "./workspace-store.js";
import type { NotePage, WorkspaceSnapshot } from "./workspace-store.js";

const editor = createOneNoteEditor({
  popupMode: "contextmenu",
});

const initialSnapshot = loadWorkspaceSnapshot(editor.schema);
const initialPage =
  initialSnapshot.pages.find((p) => p.id === initialSnapshot.activePageId) ??
  initialSnapshot.pages[0];

if (initialPage !== undefined) {
  if (initialPage.docJson !== null) {
    editor.setContent(initialPage.docJson);
  } else {
    editor.setContent(initialPage.initialHtml);
  }
  editor.commands.run("history.clear");
}

export function App(): ReactElement {
  const [workspace, setWorkspace] =
    useState<WorkspaceSnapshot>(initialSnapshot);
  const [query, setQuery] = useState("");
  const [popupMode, setPopupMode] = useState<ContextualPopupMode>(() => {
    const mode = editor.getPopupMode();
    return mode === "bubble" ? "bubble" : "contextmenu";
  });
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const suppressSyncRef = useRef(false);
  const activePageIdRef = useRef(workspace.activePageId);

  useEffect(() => {
    activePageIdRef.current = workspace.activePageId;
  }, [workspace.activePageId]);

  useEffect(() => {
    document.documentElement.dataset["theme"] = workspace.theme;
    saveWorkspaceSnapshot(workspace);
  }, [workspace]);

  // Persist current editor JSON into the active page snapshot whenever content changes.
  useEffect(() => {
    return editor.subscribe((state, prev) => {
      if (suppressSyncRef.current || state.doc === prev.doc) {
        return;
      }
      const docJson = editor.getJSON();
      const now = new Date().toISOString();
      const targetId = activePageIdRef.current;
      setWorkspace((curr) => ({
        ...curr,
        pages: curr.pages.map((page) =>
          page.id === targetId ? { ...page, docJson, updatedAt: now } : page,
        ),
      }));
    });
  }, []);

  const sectionPages = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return workspace.pages.filter((page) => {
      if (page.sectionId !== workspace.activeSectionId) {
        return false;
      }
      if (normalized === "") {
        return true;
      }
      return (
        page.title.toLowerCase().includes(normalized) ||
        extractPageSnippet(page).toLowerCase().includes(normalized)
      );
    });
  }, [workspace.pages, workspace.activeSectionId, query]);

  const activePage: NotePage | undefined = useMemo(
    () =>
      workspace.pages.find((page) => page.id === workspace.activePageId) ??
      sectionPages[0],
    [workspace.pages, workspace.activePageId, sectionPages],
  );

  const loadPageIntoEditor = (page: NotePage): void => {
    suppressSyncRef.current = true;
    try {
      if (page.docJson !== null) {
        editor.setContent(page.docJson);
      } else {
        editor.setContent(page.initialHtml);
      }
      editor.commands.run("history.clear");
    } finally {
      suppressSyncRef.current = false;
    }
  };

  const commitActivePage = (snapshot: WorkspaceSnapshot): WorkspaceSnapshot => {
    const currentJson = editor.getJSON();
    return {
      ...snapshot,
      pages: snapshot.pages.map((page) =>
        page.id === snapshot.activePageId
          ? { ...page, docJson: currentJson }
          : page,
      ),
    };
  };

  const handleSelectSection = (sectionId: string): void => {
    if (sectionId === workspace.activeSectionId) {
      return;
    }
    const committed = commitActivePage(workspace);
    const firstPage = committed.pages.find((p) => p.sectionId === sectionId);
    if (firstPage === undefined) {
      const blank = createBlankPage(sectionId, committed.pages.length + 1);
      const next: WorkspaceSnapshot = {
        ...committed,
        activeSectionId: sectionId,
        activePageId: blank.id,
        pages: [...committed.pages, blank],
      };
      setWorkspace(next);
      loadPageIntoEditor(blank);
      return;
    }
    setWorkspace({
      ...committed,
      activeSectionId: sectionId,
      activePageId: firstPage.id,
    });
    loadPageIntoEditor(firstPage);
  };

  const handleSelectPage = (page: NotePage): void => {
    if (page.id === workspace.activePageId) {
      return;
    }
    const committed = commitActivePage(workspace);
    setWorkspace({
      ...committed,
      activePageId: page.id,
    });
    loadPageIntoEditor(page);
  };

  const handleAddPage = (): void => {
    const committed = commitActivePage(workspace);
    const blank = createBlankPage(
      committed.activeSectionId,
      committed.pages.length + 1,
    );
    setWorkspace({
      ...committed,
      activePageId: blank.id,
      pages: [blank, ...committed.pages],
    });
    loadPageIntoEditor(blank);
  };

  const handleDeletePage = (pageId: string): void => {
    const remainingInSection = workspace.pages.filter(
      (p) => p.sectionId === workspace.activeSectionId && p.id !== pageId,
    );
    const otherPages = workspace.pages.filter((p) => p.id !== pageId);
    if (remainingInSection.length === 0) {
      const blank = createBlankPage(
        workspace.activeSectionId,
        workspace.pages.length + 1,
      );
      setWorkspace((curr) => ({
        ...curr,
        activePageId: blank.id,
        pages: [blank, ...otherPages],
      }));
      loadPageIntoEditor(blank);
      return;
    }
    const fallback = remainingInSection[0];
    if (fallback === undefined) {
      return;
    }
    const nextActiveId =
      pageId === workspace.activePageId ? fallback.id : workspace.activePageId;
    const nextActivePage =
      otherPages.find((p) => p.id === nextActiveId) ?? fallback;
    setWorkspace((curr) => ({
      ...curr,
      activePageId: nextActivePage.id,
      pages: otherPages,
    }));
    if (pageId === workspace.activePageId) {
      loadPageIntoEditor(nextActivePage);
    }
  };

  const handleTitleChange = (event: ChangeEvent<HTMLInputElement>): void => {
    if (activePage === undefined) {
      return;
    }
    const nextTitle = event.target.value;
    const now = new Date().toISOString();
    setWorkspace((curr) => ({
      ...curr,
      pages: curr.pages.map((page) =>
        page.id === activePage.id
          ? { ...page, title: nextTitle, updatedAt: now }
          : page,
      ),
    }));
  };

  const handleToggleTheme = (): void => {
    setWorkspace((curr) => ({
      ...curr,
      theme: curr.theme === "dark" ? "light" : "dark",
    }));
  };

  const handlePopupModeChange = (nextMode: ContextualPopupMode): void => {
    editor.setPopupMode(nextMode);
    setPopupMode(nextMode);
  };

  const handleImagePicked = (event: ChangeEvent<HTMLInputElement>): void => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (file === undefined) {
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        editor.commands.run("image.insert", {
          src: reader.result,
          alt: file.name,
          layout: "break",
        });
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="onenote-shell" data-theme={workspace.theme}>
      <aside className="sections-rail" aria-label="Notebooks and sections">
        <div className="rail-header">
          <div className="notebook-badge">Q</div>
          <div>
            <div className="notebook-title">Quill Notebook</div>
            <div className="notebook-subtitle">Opt-in Headless Notes</div>
          </div>
        </div>

        <nav className="sections-list" aria-label="Sections">
          {workspace.sections.map((section) => {
            const count = workspace.pages.filter(
              (p) => p.sectionId === section.id,
            ).length;
            const active = section.id === workspace.activeSectionId;
            return (
              <button
                key={section.id}
                type="button"
                className="section-item"
                data-active={active ? "true" : undefined}
                onClick={() => handleSelectSection(section.id)}
              >
                <span
                  className="section-dot"
                  style={{ backgroundColor: section.accent }}
                />
                <span className="section-name">{section.name}</span>
                <span className="section-count">{count}</span>
              </button>
            );
          })}
        </nav>

        <div className="rail-footer">
          <button
            type="button"
            className="rail-action-btn"
            onClick={handleToggleTheme}
          >
            {workspace.theme === "dark" ? "Light theme" : "Dark theme"}
          </button>
        </div>
      </aside>

      <section className="pages-pane" aria-label="Pages">
        <div className="pages-header">
          <input
            type="search"
            className="pages-search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Filter pages..."
            aria-label="Filter pages"
          />
          <button
            type="button"
            className="add-page-btn"
            onClick={handleAddPage}
          >
            + Add page
          </button>
        </div>

        <ul className="pages-list">
          {sectionPages.map((page) => {
            const active = activePage?.id === page.id;
            return (
              <li
                key={page.id}
                className="page-card"
                data-active={active ? "true" : undefined}
              >
                <button
                  type="button"
                  className="page-card-select"
                  onClick={() => handleSelectPage(page)}
                >
                  <span className="page-card-title">
                    {page.title.trim() === "" ? "Untitled page" : page.title}
                  </span>
                  <span className="page-card-snippet">
                    {extractPageSnippet(page)}
                  </span>
                </button>
                <button
                  type="button"
                  className="page-card-delete"
                  aria-label={`Delete ${page.title}`}
                  onClick={() => handleDeletePage(page.id)}
                  title="Delete page"
                >
                  ×
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      <main className="canvas-pane" aria-label="Page canvas">
        <Quill instance={editor}>
          <header className="canvas-topbar">
            <QuillToolbar aria-label="Note quick actions">
              <QuillToolbarGroup aria-label="Insert and format">
                <QuillToolbarButton
                  command="taskList.toggle"
                  label="Task list"
                  icon="task-list"
                />
                <QuillToolbarButton
                  command="list.toggleBullet"
                  label="Bullet list"
                  icon="bullet-list"
                />
                <QuillToolbarButton
                  command="datagrid.insert"
                  label="Data grid"
                  icon="table"
                />
                <button
                  type="button"
                  className="quill-toolbar-button"
                  onClick={() => fileInputRef.current?.click()}
                  title="Insert image"
                >
                  Image
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  hidden
                  onChange={handleImagePicked}
                />
              </QuillToolbarGroup>
              <QuillToolbarSeparator />
              <QuillToolbarGroup aria-label="History">
                <QuillToolbarButton
                  command="history.undo"
                  label="Undo"
                  icon="undo"
                />
                <QuillToolbarButton
                  command="history.redo"
                  label="Redo"
                  icon="redo"
                />
              </QuillToolbarGroup>
              <QuillToolbarSeparator />
              <QuillToolbarGroup aria-label="Contextual popup mode">
                <button
                  type="button"
                  className="quill-toolbar-button"
                  aria-pressed={popupMode === "contextmenu"}
                  data-active={popupMode === "contextmenu" ? "true" : undefined}
                  onClick={() => handlePopupModeChange("contextmenu")}
                >
                  Right-click menu
                </button>
                <button
                  type="button"
                  className="quill-toolbar-button"
                  aria-pressed={popupMode === "bubble"}
                  data-active={popupMode === "bubble" ? "true" : undefined}
                  onClick={() => handlePopupModeChange("bubble")}
                >
                  Bubble popup
                </button>
              </QuillToolbarGroup>
            </QuillToolbar>
          </header>

          <div className="canvas-scroll">
            <div className="canvas-sheet">
              <div className="page-meta">
                <input
                  type="text"
                  className="page-title-input"
                  value={activePage?.title ?? ""}
                  onChange={handleTitleChange}
                  placeholder="New page"
                  aria-label="Page title"
                />
                {activePage !== undefined ? (
                  <time
                    className="page-timestamp"
                    dateTime={activePage.updatedAt}
                  >
                    {formatPageTimestamp(activePage.updatedAt)}
                  </time>
                ) : null}
              </div>

              <QuillContent placeholder="Press / to insert blocks" />
            </div>
          </div>
        </Quill>
      </main>
    </div>
  );
}
