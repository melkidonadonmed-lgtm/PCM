import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import { AiAssistantUiProvider } from "./contexts/AiAssistantUiContext.tsx";
import "./index.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <AiAssistantUiProvider>
      <App />
    </AiAssistantUiProvider>
  </StrictMode>,
);
