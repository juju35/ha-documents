// ---------------------------------------------------------------------------
// Registration
// ---------------------------------------------------------------------------
import { pickerDefine } from "./card-picker.js";
import { DOCUMENTS_CARD_VERSION } from "./core.js";
import { DocumentsCard } from "./full-card.js";
import { DocumentsMiniCard } from "./mini-card.js";
import { DocumentsCardEditor, DocumentsMiniCardEditor } from "./visual-editors.js";

export const define = (name, cls) => {
  if (!customElements.get(name)) pickerDefine(name, cls);
};
define("documents-card", DocumentsCard);
define("documents-mini-card", DocumentsMiniCard);
define("documents-card-editor", DocumentsCardEditor);
define("documents-mini-card-editor", DocumentsMiniCardEditor);

window.customCards = window.customCards || [];
for (const card of [
  {
    type: "documents-card",
    name: "Documents Card",
    description: "The documents to sort in Paperless-ngx with their first page, the deadlines to come and a search in all of them, under an illustrated study.",
  },
  {
    type: "documents-mini-card",
    name: "Documents Mini Card",
    description: "The first document to sort or the next deadline, with a detail button to the full card.",
  },
]) {
  if (!window.customCards.some((c) => c.type === card.type))
    window.customCards.push({ ...card, preview: true, documentationURL: "https://github.com/juju35/ha-documents" });
}

console.info(
  `%c DOCUMENTS-CARD %c v${DOCUMENTS_CARD_VERSION} `,
  "color: white; background: #1e6fb8; font-weight: 700;",
  "color: #1e6fb8; background: white; font-weight: 700;",
);
