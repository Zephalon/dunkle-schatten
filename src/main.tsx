import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { registerWorker } from "./ui/update";
import "./index.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

registerWorker();
