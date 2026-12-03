import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./styles.css";
import { App } from "./app.js";

const target = document.getElementById("root");
if (target !== null) {
  createRoot(target).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}
