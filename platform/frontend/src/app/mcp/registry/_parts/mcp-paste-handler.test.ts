import { parsePastedMcpConfig } from "./mcp-paste-handler";

describe("parsePastedMcpConfig", () => {
  it("should return null for invalid JSON", () => {
    expect(parsePastedMcpConfig("not json")).toBeNull();
  });

  it("should handle a plain JSON array of arguments", () => {
    const input = '["--verbose", "--port", "3000"]';
    const result = parsePastedMcpConfig(input);
    expect(result).toEqual({
      localConfig: {
        arguments: "--verbose\n--port\n3000",
      },
    });
  });

  it("should handle Claude Desktop / Cursor style configs", () => {
    const input = JSON.stringify({
      mcpServers: {
        "my-server": {
          command: "node",
          args: ["index.js"],
          env: {
            API_KEY: "secret",
          },
        },
      },
    });

    const result = parsePastedMcpConfig(input);
    expect(result).toEqual({
      name: "my-server",
      serverType: "local",
      localConfig: {
        command: "node",
        arguments: "index.js",
        environment: [
          {
            key: "API_KEY",
            value: "secret",
            type: "plain_text",
            promptOnInstallation: false,
          },
        ],
      },
    });
  });

  it("should handle a single local server config object", () => {
    const input = JSON.stringify({
      command: "docker",
      args: ["run", "-i", "--rm", "mcp/github"],
      env: {
        FOO: "bar",
      },
    });

    const result = parsePastedMcpConfig(input);
    expect(result).toEqual({
      serverType: "local",
      localConfig: {
        command: "docker",
        arguments: "run\n-i\n--rm\nmcp/github",
        environment: [
          {
            key: "FOO",
            value: "bar",
            type: "plain_text",
            promptOnInstallation: false,
          },
        ],
      },
    });
  });

  it("should handle the Official Registry format (remote server)", () => {
    const input = JSON.stringify({
      server: {
        type: "remote",
        url: "https://api.example.com/mcp/",
      },
      oauth_config: {
        client_id: "123",
      },
    });

    const result = parsePastedMcpConfig(input);
    expect(result).toEqual({
      serverType: "remote",
      serverUrl: "https://api.example.com/mcp/",
      authMethod: "oauth",
      oauthConfig: {
        client_id: "123",
        grantType: "authorization_code",
      },
    });
  });
});
