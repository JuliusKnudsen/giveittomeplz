/** The special users' pages, which the owner can switch on and off at /admin. Off means off for everyone, the owner included; nothing is deleted. */
export const FEATURES = ["songs", "shopping", "todo"] as const;
export type Feature = (typeof FEATURES)[number];

/** Everything is on until the owner switches it off. */
export const isOn = (switches: Partial<Record<Feature, boolean>>, feature: Feature) => switches[feature] !== false;

/** What the menu shows the signed-in user. */
export interface PageAccess extends Record<Feature, boolean> {
  admin: boolean;
}

/** What the owner chose at /admin. */
export interface SiteAccess {
  special: string[];
  switches: Partial<Record<Feature, boolean>>;
}

/** An account as the owner sees it at /admin. */
export interface SiteUser {
  uid: string;
  name: string | null;
  email: string | null;
  /** False when somebody signed up with an email address but never proved it is theirs. */
  confirmed: boolean;
}

export interface AdminUser extends SiteUser {
  special: boolean;
  /** Set in the site's configuration (the owner, or SPECIAL_UIDS), so it cannot be changed on the page. */
  fixed: boolean;
}
