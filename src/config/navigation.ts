/**
 * Navigation model. Populated when product navigation ships
 * (feature stages). Intentionally empty at the foundations stage so no
 * decorative or dead links are rendered.
 */
export interface NavItem {
  label: string;
  href: string;
}

export const primaryNav: NavItem[] = [];
