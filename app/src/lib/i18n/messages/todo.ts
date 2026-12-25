import { defineArea } from "./define";

/** The private todo list for special users. */
export const todo = defineArea({
  da: {
    "title": "Todo list",
    "intro": "Kun du kan se din liste.",
    "notFound": "Siden findes ikke.",
    "add": "Hvad skal du huske?",
    "addButton": "Tilføj",
    "addMany": "Tilføj {count}",
    "hint": "Du kan indsætte en hel liste med én ting på hver linje.",
    "tooMuch": "Tilføj højst {count} ad gangen, og højst {length} tegn i hver.",
    "empty": "Der er ikke noget at huske lige nu.",
    "done": "Færdige ({count})",
    "undo": "Fortryd",
    "undoOne": "Fortryd, og sæt tilbage på listen: {text}",
    "delete": "Slet",
    "deleteOne": "Slet helt: {text}",
  },
  en: {
    "title": "Todo list",
    "intro": "Only you can see your list.",
    "notFound": "This page doesn't exist.",
    "add": "What do you need to remember?",
    "addButton": "Add",
    "addMany": "Add {count}",
    "hint": "You can paste a whole list with one thing on each line.",
    "tooMuch": "Add at most {count} at a time, with at most {length} characters each.",
    "empty": "There is nothing to remember right now.",
    "done": "Done ({count})",
    "undo": "Undo",
    "undoOne": "Undo and put back on the list: {text}",
    "delete": "Delete",
    "deleteOne": "Delete for good: {text}",
  },
});
