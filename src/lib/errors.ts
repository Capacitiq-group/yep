/**
 * Shared, typed error classes used across Yep.
 *
 * Every integration boundary raises these instead of leaking raw vendor
 * errors, so callers and server logs can handle failures consistently
 * without depending on vendor-specific response shapes.
 */

/** Raised when required environment configuration is absent. */
export class EnvVarMissingError extends Error {
  readonly integration: string;
  readonly missingVars: readonly string[];

  constructor(integration: string, missingVars: readonly string[]) {
    const list = missingVars.join(", ");
    super(
      `${integration} is not configured: missing environment variable${
        missingVars.length > 1 ? "s" : ""
      } ${list}. Copy .env.example to .env.local, fill in the values, and restart the server. See README.md, "Environment variables".`
    );
    this.name = "EnvVarMissingError";
    this.integration = integration;
    this.missingVars = [...missingVars];
  }
}

/** Raised when a third-party API call fails (network, HTTP, vendor error). */
export class IntegrationError extends Error {
  readonly integration: string;
  readonly status?: number;

  constructor(integration: string, message: string, status?: number) {
    super(
      `${integration} request failed${status ? ` (HTTP ${status})` : ""}: ${message}`
    );
    this.name = "IntegrationError";
    this.integration = integration;
    this.status = status;
  }
}
