import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  mountQuillViewer,
  type VanillaViewerComponentMap,
  type VanillaViewerController,
  type VanillaViewerOptions,
} from "@zealakit/quill-viewer";
import {
  QuillViewer,
  type ViewerComponentMap,
} from "@zealakit/quill-viewer-react";
import { SAMPLES, type SamplePreset } from "./samples.js";

type RendererMode = "react" | "vanilla";

const REACT_COMPONENTS: ViewerComponentMap = {
  Callout: (props: Record<string, unknown> & { children?: ReactNode }) => (
    <div className="demo-callout">
      {typeof props.title === "string" ? <strong>{props.title}</strong> : null}
      <div>{props.children}</div>
    </div>
  ),
  Badge: (props: Record<string, unknown>) => (
    <span className="demo-badge">
      {typeof props.label === "string" ? props.label : "Badge"}
    </span>
  ),
  RestrictedWidget: (
    props: Record<string, unknown> & { children?: ReactNode },
  ) => (
    <div className="demo-restricted">
      <strong>RestrictedWidget rendered</strong>
      <div>{props.children}</div>
    </div>
  ),
};

const VANILLA_COMPONENTS: VanillaViewerComponentMap = {
  Callout: (props, children, doc) => {
    const el = doc.createElement("div");
    el.className = "demo-callout";
    if (typeof props.title === "string") {
      const strong = doc.createElement("strong");
      strong.textContent = props.title;
      el.appendChild(strong);
    }
    const body = doc.createElement("div");
    for (const child of children) body.appendChild(child);
    el.appendChild(body);
    return el;
  },
  Badge: (props, _children, doc) => {
    const span = doc.createElement("span");
    span.className = "demo-badge";
    span.textContent = typeof props.label === "string" ? props.label : "Badge";
    return span;
  },
  RestrictedWidget: (_props, children, doc) => {
    const el = doc.createElement("div");
    el.className = "demo-restricted";
    const strong = doc.createElement("strong");
    strong.textContent = "RestrictedWidget rendered";
    el.appendChild(strong);
    const body = doc.createElement("div");
    for (const child of children) body.appendChild(child);
    el.appendChild(body);
    return el;
  },
};

export function App() {
  const [preset, setPreset] = useState<SamplePreset>("markdown");
  const [source, setSource] = useState<string>(SAMPLES.markdown);
  const [renderer, setRenderer] = useState<RendererMode>("react");
  const [enableShiki, setEnableShiki] = useState(true);
  const [shikiTheme, setShikiTheme] = useState("github-dark");
  const [headingAnchors, setHeadingAnchors] = useState(true);
  const [showCopyButton, setShowCopyButton] = useState(true);
  const [restrictMdx, setRestrictMdx] = useState(true);
  const [userName, setUserName] = useState("Huy");
  const [accountPlan, setAccountPlan] = useState("Pro");

  const vanillaHostRef = useRef<HTMLDivElement | null>(null);
  const vanillaHandleRef = useRef<VanillaViewerController | null>(null);

  const allowedComponents = useMemo(
    () => (restrictMdx ? (["Callout", "Badge"] as const) : undefined),
    [restrictMdx],
  );

  const variables = useMemo(
    () => ({
      "user.name": userName,
      "account.plan": accountPlan,
    }),
    [userName, accountPlan],
  );

  const vanillaOptions = useMemo<VanillaViewerOptions>(
    () => ({
      content: source,
      format: "auto",
      components: VANILLA_COMPONENTS,
      allowedComponents: allowedComponents ?? Object.keys(VANILLA_COMPONENTS),
      variables,
      headingAnchors,
      enableShiki,
      shikiTheme,
      showCopyButton,
    }),
    [
      source,
      allowedComponents,
      variables,
      headingAnchors,
      enableShiki,
      shikiTheme,
      showCopyButton,
    ],
  );
  const handleSelectPreset = (next: SamplePreset): void => {
    setPreset(next);
    setSource(SAMPLES[next]);
  };

  useEffect(() => {
    if (renderer !== "vanilla" || vanillaHostRef.current === null) {
      return;
    }
    const handle = mountQuillViewer(vanillaHostRef.current, {
      content: "",
      format: "auto",
    });
    vanillaHandleRef.current = handle;
    return () => {
      vanillaHandleRef.current = null;
      handle.destroy();
    };
  }, [renderer]);

  useEffect(() => {
    if (renderer !== "vanilla" || vanillaHandleRef.current === null) {
      return;
    }
    vanillaHandleRef.current.update(vanillaOptions);
  }, [renderer, vanillaOptions]);

  return (
    <div className="playground">
      <header className="toolbar">
        <h1>Quill Viewer Playground</h1>

        <div className="tab-group" role="tablist" aria-label="Sample preset">
          {(["markdown", "mdx", "quill"] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              role="tab"
              aria-selected={preset === tab}
              data-active={preset === tab}
              onClick={() => handleSelectPreset(tab)}
            >
              {tab === "markdown"
                ? "Markdown"
                : tab === "mdx"
                  ? "MDX"
                  : "Quill JSON"}
            </button>
          ))}
        </div>

        <div className="tab-group" role="tablist" aria-label="Renderer">
          {(["react", "vanilla"] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              role="tab"
              aria-selected={renderer === mode}
              data-active={renderer === mode}
              onClick={() => setRenderer(mode)}
            >
              {mode === "react" ? "React Viewer" : "Vanilla DOM"}
            </button>
          ))}
        </div>

        <div className="controls">
          <label>
            <input
              type="checkbox"
              checked={enableShiki}
              onChange={(e) => setEnableShiki(e.target.checked)}
            />
            Shiki
          </label>
          <label>
            Theme
            <select
              value={shikiTheme}
              onChange={(e) => setShikiTheme(e.target.value)}
            >
              <option value="github-dark">github-dark</option>
              <option value="github-light">github-light</option>
            </select>
          </label>
          <label>
            <input
              type="checkbox"
              checked={headingAnchors}
              onChange={(e) => setHeadingAnchors(e.target.checked)}
            />
            Anchors
          </label>
          <label>
            <input
              type="checkbox"
              checked={showCopyButton}
              onChange={(e) => setShowCopyButton(e.target.checked)}
            />
            Copy btn
          </label>
          {preset === "mdx" ? (
            <label>
              <input
                type="checkbox"
                checked={restrictMdx}
                onChange={(e) => setRestrictMdx(e.target.checked)}
              />
              Restrict allowedComponents
            </label>
          ) : null}
          {preset === "quill" ? (
            <>
              <label>
                user.name
                <input
                  type="text"
                  value={userName}
                  onChange={(e) => setUserName(e.target.value)}
                />
              </label>
              <label>
                account.plan
                <input
                  type="text"
                  value={accountPlan}
                  onChange={(e) => setAccountPlan(e.target.value)}
                />
              </label>
            </>
          ) : null}
        </div>
      </header>

      <main className="split">
        <section className="pane source-pane">
          <div className="pane-header">
            <span>Input ({preset})</span>
            <span>format=&quot;auto&quot;</span>
          </div>
          <textarea
            aria-label="Viewer input source"
            value={source}
            onChange={(e) => setSource(e.target.value)}
            spellCheck={false}
          />
        </section>

        <section className="pane">
          <div className="pane-header">
            <span>
              Preview (
              {renderer === "react"
                ? "@zealakit/quill-viewer-react"
                : "@zealakit/quill-viewer"}
              )
            </span>
            <span>{enableShiki ? `Shiki (${shikiTheme})` : "Plain code"}</span>
          </div>
          <div className="preview-body" data-theme={shikiTheme}>
            {renderer === "react" ? (
              <QuillViewer
                content={source}
                format="auto"
                components={REACT_COMPONENTS}
                {...(allowedComponents !== undefined
                  ? { allowedComponents }
                  : {})}
                variables={variables}
                headingAnchors={headingAnchors}
                enableShiki={enableShiki}
                shikiTheme={shikiTheme}
                showCopyButton={showCopyButton}
              />
            ) : (
              <div ref={vanillaHostRef} />
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
