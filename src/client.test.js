import { describe, expect, it } from "vitest";
import { createClient, parseMcpResponse, MCP_URL } from "./client.js";

function reply(body, { status = 200, session } = {}) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: { get: (name) => (name.toLowerCase() === "mcp-session-id" ? session ?? null : null) },
    text: async () => (typeof body === "string" ? body : JSON.stringify(body)),
  };
}

describe("parseMcpResponse", () => {
  it("reads plain JSON and event-stream bodies", () => {
    expect(parseMcpResponse('{"result":1}')).toEqual({ result: 1 });
    expect(parseMcpResponse('event: message\ndata: {"result":2}\n\n')).toEqual({ result: 2 });
  });
  it("rejects bodies it cannot read", () => {
    expect(() => parseMcpResponse("<html>nope</html>")).toThrow(/unreadable/);
  });
});

describe("createClient", () => {
  it("sends a bearer key and JSON-RPC body, and returns the result", async () => {
    const calls = [];
    const client = createClient(async (url, init) => { calls.push({ url, init }); return reply({ result: { ok: true } }); });
    await expect(client.rpc("key-1", "tools/list", {})).resolves.toEqual({ ok: true });
    expect(calls[0].url).toBe(MCP_URL);
    expect(calls[0].init.headers.Authorization).toBe("Bearer key-1");
    expect(JSON.parse(calls[0].init.body)).toMatchObject({ jsonrpc: "2.0", id: 1, method: "tools/list" });
  });
  it("increments request ids and reuses the session id the server hands out", async () => {
    const calls = [];
    const client = createClient(async (url, init) => { calls.push(init); return reply({ result: {} }, { session: "s-9" }); });
    await client.rpc("k", "a", {});
    await client.rpc("k", "b", {});
    expect(calls[0].headers["Mcp-Session-Id"]).toBeUndefined();
    expect(calls[1].headers["Mcp-Session-Id"]).toBe("s-9");
    expect(JSON.parse(calls[1].body).id).toBe(2);
  });
  it("initializes once per session", async () => {
    let n = 0;
    const client = createClient(async () => { n += 1; return reply({ result: {} }, { session: "s-1" }); });
    await client.initialize("k");
    await client.initialize("k");
    expect(n).toBe(1);
  });
  it("turns HTTP failures and JSON-RPC errors into plain messages", async () => {
    const make = (r) => createClient(async () => r);
    await expect(make(reply("", { status: 404 })).rpc("k", "m", {})).rejects.toThrow(/not found/);
    await expect(make(reply("", { status: 401 })).rpc("k", "m", {})).rejects.toThrow(/authentication was rejected/);
    await expect(make(reply("", { status: 500 })).rpc("k", "m", {})).rejects.toThrow(/HTTP 500/);
    await expect(make(reply({ error: { message: "bad tool" } })).rpc("k", "m", {})).rejects.toThrow(/bad tool/);
  });
  it("never puts the API key in an error message", async () => {
    const client = createClient(async () => reply("", { status: 500 }));
    let message = "";
    try {
      await client.rpc("SECRET-KEY", "m", {});
    } catch (error) {
      message = error.message;
    }
    expect(message).not.toBe("");
    expect(message).not.toContain("SECRET-KEY");
  });
});
