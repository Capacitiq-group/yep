/**
 * Shared account-management constants (Workstream 3). Kept in a plain
 * module — not in the server-only account service — so client forms
 * and server validation agree on the exact confirmation phrase.
 */

/** The exact phrase the user must type to confirm account deletion. */
export const ACCOUNT_DELETE_CONFIRMATION = "delete my account";
