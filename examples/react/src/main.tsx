import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./styles.css";
import { App } from "./app.js";

const container = document.getElementById("root");
if (container === null) {
  throw new Error("The example root element is missing");
}
createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
