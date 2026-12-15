import { describe, expect, it } from "vitest";
import entry from "./index.js";
import { getToolPluginMetadata } from "openclaw/plugin-sdk/tool-plugin";

describe("101domain-mcp-adapter", () => {
  it("declares its two tools", () => {
    expect(getToolPluginMetadata(entry)?.tools.map((tool) => tool.name)).toEqual(["101domain_mcp_catalog", "101domain_mcp_call"]);
  });
});
