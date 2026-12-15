# openclaw-101domain-mcp

An [OpenClaw](https://openclaw.ai) tool plugin that connects an agent to [101domain](https://www.101domain.com)'s hosted MCP server (`https://mcp.101domain.com`, listed on their Domain API & MCP page). Your 101domain API key is held as a SecretRef, so it stays out of your config file and logs.

The plugin is a thin pass-through. It adds two tools and doesn't hard-code 101domain's own tool list, so new 101domain tools work without a plugin update.

## Install

```bash
openclaw plugins install git:kip-claw/openclaw-101domain-mcp
```

Or from a local checkout:

```bash
git clone https://github.com/kip-claw/openclaw-101domain-mcp
cd openclaw-101domain-mcp && npm install
openclaw plugins install --link .
```

## Configure

Create an API key in your 101domain account, store it in a secret provider, and reference it:

```json5
{
  plugins: {
    entries: {
      "101domain-mcp-adapter": {
        enabled: true,
        config: {
          apiKey: { source: "env", provider: "default", id: "DOMAIN101_API_KEY" },
        },
      },
    },
  },
}
```

If the agent can't see the tools after you enable the plugin, add `101domain_mcp_catalog` and `101domain_mcp_call` to that agent's `tools.alsoAllow`.

## The tools

- `101domain_mcp_catalog` lists the 101domain MCP tools your account can use. Call it first to learn the exact names and arguments.
- `101domain_mcp_call` calls one of them. It takes `name` (the exact 101domain tool name) and optional `arguments`.

**Some 101domain tools may change your account.** The call tool's description tells the agent to use those only when you explicitly ask. Review the catalog and consider an approval policy before enabling this on an unattended agent.

## How it behaves

- Each call sends `Authorization: Bearer <key>` and JSON-RPC 2.0 to `https://mcp.101domain.com`.
- It reuses the session id the server returns, and sends `initialize` once per process.
- 101domain's endpoint implements an older MCP revision and rejects the optional `initialized` notification, so the plugin skips it.
- Errors become short messages (not found, authentication rejected, HTTP status, or the server's error text). They never include the API key.

## Develop

```bash
npm install
npm test             # protocol client tests with a fake network
npm run plugin:validate
```

## License

MIT. This project is not affiliated with 101domain.
