import { defineArea } from "./define";

/** Todo lists: only the words that differ from shopping lists (see components/shopping/words.ts). */
export const todo = defineArea({
  da: {
    "title": "Todo list",
    "intro": "Dine lister er private, indtil du deler dem.",
    "notFound": "Siden findes ikke.",
    "namePlaceholder": "Fx Huset",
    "kind.item": "Opgave",
    "addItem": "Tilføj en opgave",
    "addTo": "Tilføj en opgave i {category}",
    "empty": "Der er ikke noget at huske lige nu.",
    "archive": "Færdige ({count})",
    "removeCategoryHint": "Sletter du kategorien, bliver opgaverne på listen uden kategori.",
    "clearBody": "{count} færdige opgaver slettes for alle og kan ikke hentes tilbage.",
  },
  en: {
    "title": "Todo list",
    "intro": "Your lists are private until you share them.",
    "notFound": "This page doesn't exist.",
    "namePlaceholder": "E.g. The house",
    "kind.item": "Task",
    "addItem": "Add a task",
    "addTo": "Add a task to {category}",
    "empty": "There is nothing to remember right now.",
    "archive": "Done ({count})",
    "removeCategoryHint": "If you delete the category, its tasks stay on the list without a category.",
    "clearBody": "{count} finished tasks are deleted for everyone and cannot be recovered.",
  },
});
