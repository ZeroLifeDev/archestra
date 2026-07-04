import type { McpCatalogFormValues } from "./mcp-catalog-form.types";

/**
 * Attempts to parse a JSON string from the clipboard and returns a partial
 * McpCatalogFormValues object if it matches known MCP server configuration formats.
 */
export function parsePastedMcpConfig(
  pastedText: string,
  targetField?: string,
): Partial<McpCatalogFormValues> | null {
  try {
    const rawJson = JSON.parse(pastedText);

    if (!rawJson || typeof rawJson !== "object") {
      // If it's a JSON array and pasted into arguments specifically
      if (Array.isArray(rawJson) && targetField === "localConfig.arguments") {
        return {
          localConfig: {
            arguments: rawJson.map(String).join("\n"),
          } as any,
        };
      }
      return null;
    }

    // Is it a JSON array and nothing else?
    if (Array.isArray(rawJson)) {
      if (rawJson.length > 0 && typeof rawJson[0] === "string") {
        return {
          localConfig: {
            arguments: rawJson.map(String).join("\n"),
          } as any,
        };
      }
      return null;
    }

    // Strategy 1: Claude Desktop / Cursor (wrapped in mcpServers or servers)
    const serversMap = rawJson.mcpServers || rawJson.servers;
    if (serversMap && typeof serversMap === "object") {
      const firstServerKey = Object.keys(serversMap)[0];
      if (firstServerKey) {
        const serverConfig = serversMap[firstServerKey];
        if (serverConfig && typeof serverConfig === "object") {
          return extractServerConfig(serverConfig, firstServerKey);
        }
      }
    }

    // Strategy 2: Official Registry format
    if (rawJson.server && typeof rawJson.server === "object") {
      const partial: Partial<McpCatalogFormValues> = {};
      const { type, url } = rawJson.server as any;
      if (type === "remote" && url) {
        partial.serverType = "remote";
        partial.serverUrl = url;
      }
      
      if (rawJson.user_config && typeof rawJson.user_config === "object") {
        // We can extract user config defaults as environment variables if needed
        // but for now, we leave them to be manually filled or parsed out.
      }
      
      // If there is an oauth_config
      if (rawJson.oauth_config && typeof rawJson.oauth_config === "object") {
         partial.authMethod = "oauth";
         partial.oauthConfig = {
            ...rawJson.oauth_config,
            grantType: "authorization_code", // Default for standard OAuth
         };
      }

      if (Object.keys(partial).length > 0) {
        return partial;
      }
    }

    // Strategy 3: Standard single server config object
    if ("command" in rawJson || "args" in rawJson || "env" in rawJson) {
      return extractServerConfig(rawJson, rawJson.name);
    }

    return null;
  } catch {
    // Not valid JSON
    return null;
  }
}

function extractServerConfig(
  config: any,
  fallbackName?: string,
): Partial<McpCatalogFormValues> {
  const partial: Partial<McpCatalogFormValues> = {
    serverType: "local",
    localConfig: {} as any,
  };

  if (fallbackName) {
    partial.name = fallbackName;
  }

  const localConfig: any = {};

  if (typeof config.command === "string") {
    localConfig.command = config.command;
  }

  if (Array.isArray(config.args)) {
    localConfig.arguments = config.args.map(String).join("\n");
  } else if (Array.isArray(config.arguments)) {
    localConfig.arguments = config.arguments.map(String).join("\n");
  }

  if (config.env && typeof config.env === "object") {
    const environment: any[] = [];
    for (const [key, value] of Object.entries(config.env)) {
      environment.push({
        key,
        value: typeof value === "string" ? value : String(value),
        type: "plain_text",
        promptOnInstallation: false,
      });
    }
    localConfig.environment = environment;
  }

  partial.localConfig = localConfig;
  return partial;
}
