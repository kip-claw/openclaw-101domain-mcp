export const MCP_URL = "https://mcp.101domain.com";
export const PROTOCOL_VERSION = "2025-03-26";

/**
 * Read a JSON-RPC reply that is either plain JSON or a server-sent-event body.
 *
 * @param {string} text Raw response body.
 * @returns {object} The parsed JSON-RPC message.
 */
export function parseMcpResponse(text) {
  try {
    return JSON.parse(text);
  } catch {
    // Fall through to the event-stream form.
  }
  const dataLine = text.split(/\r?\n/).find((line) => line.startsWith("data:"));
  if (dataLine) return JSON.parse(dataLine.slice(5).trim());
  throw new Error("101domain MCP returned an unreadable response");
}

/**
 * Create a small MCP client that keeps its own session state.
 *
 * @param {typeof fetch} [fetchImpl] Network function, replaceable in tests.
 * @returns {{ rpc: Function, initialize: Function }} The client.
 */
export function createClient(fetchImpl = fetch) {
  let sessionId;
  let requestId = 0;

  async function rpc(apiKey, method, params, signal) {
    const headers = {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
      "MCP-Protocol-Version": PROTOCOL_VERSION,
    };
    if (sessionId) headers["Mcp-Session-Id"] = sessionId;
    const response = await fetchImpl(MCP_URL, {
      method: "POST",
      headers,
      signal,
      body: JSON.stringify({ jsonrpc: "2.0", id: ++requestId, method, params }),
    });
    if (response.status === 404) throw new Error("101domain MCP endpoint was not found");
    if (response.status === 401 || response.status === 403) throw new Error("101domain MCP authentication was rejected");
    if (!response.ok) throw new Error(`101domain MCP returned HTTP ${response.status}`);
    const discoveredSession = response.headers.get("mcp-session-id");
    if (discoveredSession) sessionId = discoveredSession;
    const payload = parseMcpResponse(await response.text());
    if (payload.error) throw new Error(`101domain MCP error: ${payload.error.message ?? "unknown error"}`);
    return payload.result;
  }

  async function initialize(apiKey, signal) {
    if (sessionId) return;
    await rpc(apiKey, "initialize", {
      protocolVersion: PROTOCOL_VERSION,
      capabilities: {},
      clientInfo: { name: "OpenClaw 101domain adapter", version: "0.1.0" },
    }, signal);
    // 101domain's MCP endpoint implements an older protocol revision and
    // rejects the optional initialized notification. Its initialize response
    // is sufficient before tool discovery and calls.
  }

  return { rpc, initialize };
}
