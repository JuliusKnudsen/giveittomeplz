import type { Locale } from "./i18n/config";
import type { ShoppingEntry } from "./shopping";

export const TEMPLATE_IDS = ["empty", "categories", "weekly", "party", "home"] as const;
export type TemplateId = (typeof TEMPLATE_IDS)[number];

/** Category → items. The order follows a walk through a typical Danish supermarket. */
const TEMPLATES: Record<TemplateId, Record<Locale, Record<string, string[]>>> = {
  empty: { da: {}, en: {} },
  categories: {
    da: { "Frugt og grønt": [], "Brød": [], "Mejeri": [], "Kød og fisk": [], "Kolonial": [], "Frost": [], "Drikkevarer": [], "Husholdning": [] },
    en: { "Fruit and vegetables": [], "Bread": [], "Dairy": [], "Meat and fish": [], "Pantry": [], "Frozen": [], "Drinks": [], "Household": [] },
  },
  weekly: {
    da: {
      "Frugt og grønt": ["Bananer", "Æbler", "Agurk", "Gulerødder", "Tomater", "Kartofler", "Løg"],
      "Brød": ["Rugbrød", "Boller"],
      "Mejeri": ["Mælk", "Smør", "Æg", "Ost", "Yoghurt"],
      "Kød og fisk": ["Hakket oksekød", "Kylling", "Pålæg"],
      "Kolonial": ["Pasta", "Ris", "Havregryn", "Hakkede tomater"],
      "Husholdning": ["Toiletpapir", "Opvasketabs"],
    },
    en: {
      "Fruit and vegetables": ["Bananas", "Apples", "Cucumber", "Carrots", "Tomatoes", "Potatoes", "Onions"],
      "Bread": ["Rye bread", "Buns"],
      "Dairy": ["Milk", "Butter", "Eggs", "Cheese", "Yoghurt"],
      "Meat and fish": ["Minced beef", "Chicken", "Cold cuts"],
      "Pantry": ["Pasta", "Rice", "Oats", "Chopped tomatoes"],
      "Household": ["Toilet paper", "Dishwasher tablets"],
    },
  },
  party: {
    da: {
      "Mad": ["Kød", "Salat", "Brød", "Dressing"],
      "Drikkevarer": ["Sodavand", "Øl", "Vin", "Isterninger"],
      "Snacks og dessert": ["Chips", "Kage", "Is"],
      "Til bordet": ["Servietter", "Lys", "Engangsservice"],
    },
    en: {
      "Food": ["Meat", "Salad", "Bread", "Dressing"],
      "Drinks": ["Soft drinks", "Beer", "Wine", "Ice cubes"],
      "Snacks and dessert": ["Crisps", "Cake", "Ice cream"],
      "For the table": ["Napkins", "Candles", "Disposable tableware"],
    },
  },
  home: {
    da: {
      "Rengøring": ["Opvaskemiddel", "Vaskepulver", "Universalrengøring", "Skraldeposer"],
      "Badeværelse": ["Toiletpapir", "Håndsæbe", "Shampoo", "Tandpasta"],
      "Køkken": ["Køkkenrulle", "Bagepapir", "Fryseposer"],
    },
    en: {
      "Cleaning": ["Washing-up liquid", "Washing powder", "All-purpose cleaner", "Bin bags"],
      "Bathroom": ["Toilet paper", "Hand soap", "Shampoo", "Toothpaste"],
      "Kitchen": ["Kitchen roll", "Baking paper", "Freezer bags"],
    },
  },
};

export function templateEntries(template: TemplateId, locale: Locale, newId: () => string): ShoppingEntry[] {
  return Object.entries(TEMPLATES[template][locale]).flatMap(([name, items]) => {
    const category: ShoppingEntry = { id: newId(), kind: "category", text: name, categoryId: null, doneAt: null };
    return [category, ...items.map((text): ShoppingEntry => ({ id: newId(), kind: "item", text, categoryId: category.id, doneAt: null }))];
  });
}
