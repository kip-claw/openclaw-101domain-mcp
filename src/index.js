import { Type } from "typebox";
import { defineToolPlugin } from "openclaw/plugin-sdk/tool-plugin";
import { resolveRequiredConfiguredSecretRefInputString } from "openclaw/plugin-sdk/secret-input-runtime";
import { createClient } from "./client.js";

const client = createClient();
const { rpc, initialize } = client;

async function configuredApiKey(config, context) {
  const apiKey = typeof config.apiKey === "string" ? config.apiKey : await resolveRequiredConfiguredSecretRefInputString({
    config: context.api.config,
    env: process.env,
    value: config.apiKey,
    path: 'plugins.entries["101domain-mcp-adapter"].config.apiKey'
  });
  if (!apiKey) throw new Error("101domain API key is not configured");
  return apiKey;
}

export default defineToolPlugin({
  id: "101domain-mcp-adapter",
  name: "101domain MCP Adapter",
  description: "Use the official 101domain MCP service through a protected API key.",
  configSchema: Type.Object({
    apiKey: Type.Union([Type.String(), Type.Object({ source: Type.String(), provider: Type.String(), id: Type.String() }, { additionalProperties: false })])
  }),
  tools: (tool) => [
    tool({
      name: "101domain_mcp_catalog",
      label: "101domain MCP Catalog",
      description: "List the official 101domain MCP tools available to this account.",
      parameters: Type.Object({}),
      async execute(_, config, context) {
        const apiKey = await configuredApiKey(config, context);
        await initialize(apiKey, context.signal);
        return await rpc(apiKey, "tools/list", {}, context.signal);
      }
    }),
    tool({
      name: "101domain_mcp_call",
      label: "101domain MCP Call",
      description: "Call an official 101domain MCP tool. Use state-changing operations only when the user has explicitly requested them.",
      parameters: Type.Object({
        name: Type.String({ description: "Exact 101domain MCP tool name." }),
        arguments: Type.Optional(Type.Object({}, { additionalProperties: true, description: "Arguments accepted by that tool." }))
      }),
      async execute({ name, arguments: args = {} }, config, context) {
        const apiKey = await configuredApiKey(config, context);
        await initialize(apiKey, context.signal);
        return await rpc(apiKey, "tools/call", { name, arguments: args }, context.signal);
      }
    })
  ]
});
