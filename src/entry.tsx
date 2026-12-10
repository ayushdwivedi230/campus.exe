import { createRoot } from "react-dom/client";
import "./style.css";

const query = new URLSearchParams(location.search);
if (query.has("front") || query.has("library") || query.size === 0) {
  void import("./ui/field-guide").then(({ FieldGuide }) => {
    createRoot(document.getElementById("root")!).render(
      <FieldGuide
        page={
          query.has("library") ? "campaigns" : (query.get("front") ?? "home")
        }
      />,
    );
  });
} else {
  void import("./main");
}
if (import.meta.env.PROD && "serviceWorker" in navigator)
  void navigator.serviceWorker.register("./sw.js").catch(() => {});
