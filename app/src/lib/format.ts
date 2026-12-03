export const formatPrice = (value: number) =>
  new Intl.NumberFormat("da-DK", { style: "currency", currency: "DKK", maximumFractionDigits: 2 }).format(value);

export const formatDate = (value: string) =>
  new Date(`${value}T00:00:00`).toLocaleDateString("da-DK", { day: "numeric", month: "long", year: "numeric" });
