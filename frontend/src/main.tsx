import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import { App } from "./App";
import type { UserRole } from "./features/user-role";
import "./styles.css";

// Authentication is not implemented yet; this keeps the shared shell renderable.
const initialRole: UserRole = "student";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App role={initialRole} />
  </StrictMode>,
);
