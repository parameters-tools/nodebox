#!/usr/bin/env node
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.NODEBOX_PORT || 3131);

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml"
};

let graph = {
  nextNum: 1,
  nodes: [],
  edges: [],
  frames: [],
  walkthrough: { title: "SYSTEM WALKTHROUGH", steps: [] }
};

const sseClients = new Set();

function broadcast(event, data) {
  const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const res of sseClients) {
    res.write(payload);
  }
}

function syncToBrowsers() {
  broadcast("graph_sync", graph);
}

// --- HTTP + SSE BRIDGE SERVER ---
const server = http.createServer((req, res) => {
  const url = new URL(req.url || "/", `http://localhost:${PORT}`);

  if (req.method === "GET" && url.pathname === "/events") {
    res.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive"
    });
    res.write(`event: connected\ndata: ${JSON.stringify({ port: PORT })}\n\n`);
    if (graph.nodes.length > 0 || graph.frames.length > 0) {
      res.write(`event: graph_sync\ndata: ${JSON.stringify(graph)}\n\n`);
    }
    sseClients.add(res);
    req.on("close", () => sseClients.delete(res));
    return;
  }

  if (req.method === "POST" && url.pathname === "/state") {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
      if (body.length > 1_000_000) req.destroy();
    });
    req.on("end", () => {
      try {
        const parsed = JSON.parse(body);
        if (Array.isArray(parsed.nodes) && Array.isArray(parsed.edges)) {
          graph = {
            nextNum: Number(parsed.nextNum) || parsed.nodes.length + 1,
            nodes: parsed.nodes,
            edges: parsed.edges,
            frames: Array.isArray(parsed.frames) ? parsed.frames : [],
            walkthrough:
              parsed.walkthrough && Array.isArray(parsed.walkthrough.steps)
                ? parsed.walkthrough
                : { title: "SYSTEM WALKTHROUGH", steps: [] }
          };
        }
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ ok: true }));
      } catch {
        res.writeHead(400);
        res.end("Invalid JSON");
      }
    });
    return;
  }

  if (req.method === "GET" && url.pathname === "/health") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ ok: true, clients: sseClients.size, nodes: graph.nodes.length }));
    return;
  }

  // Static file serving for NODEBOX UI
  const relPath = url.pathname === "/" ? "index.html" : url.pathname.replace(/^\/+/, "");
  const safePath = path.normalize(relPath).replace(/^(\.\.[/\\])+/, "");
  const fullPath = path.join(__dirname, safePath);
  if (!fullPath.startsWith(__dirname)) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }

  fs.readFile(fullPath, (err, data) => {
    if (err) {
      res.writeHead(404);
      res.end("Not found");
      return;
    }
    const ext = path.extname(fullPath);
    res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream" });
    res.end(data);
  });
});

server.on("error", (err) => {
  process.stderr.write(`[nodebox-mcp] HTTP bridge warning (${err.code}): ${err.message}\n`);
});

server.listen(PORT, "127.0.0.1", () => {
  process.stderr.write(`[nodebox-mcp] UI + SSE bridge listening at http://127.0.0.1:${PORT}\n`);
});

// --- MCP TOOLS DEFINITION ---
const TOOLS = [
  {
    name: "get_graph",
    description: "Get the current NODEBOX graph (nodes, edges, and frames).",
    inputSchema: { type: "object", properties: {} }
  },
  {
    name: "clear_graph",
    description: "Clear all nodes, edges, and frames from the NODEBOX canvas.",
    inputSchema: { type: "object", properties: {} }
  },
  {
    name: "add_node",
    description: "Add a new box node to the NODEBOX canvas.",
    inputSchema: {
      type: "object",
      properties: {
        title: { type: "string", description: "Node title (e.g. 'API Gateway')" },
        type: { type: "string", enum: ["INPUT", "PROCESS", "MODEL", "OUTPUT"], default: "PROCESS" },
        note: { type: "string", description: "Short subtitle/note" },
        inputs: { type: "array", items: { type: "string" }, description: "Input port labels" },
        outputs: { type: "array", items: { type: "string" }, description: "Output port labels" },
        x: { type: "number", description: "Optional X coordinate" },
        y: { type: "number", description: "Optional Y coordinate" }
      },
      required: ["title"]
    }
  },
  {
    name: "update_node",
    description: "Update an existing node's title, type, note, or coordinates.",
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "string", description: "Node ID (e.g. N-01)" },
        title: { type: "string" },
        type: { type: "string", enum: ["INPUT", "PROCESS", "MODEL", "OUTPUT"] },
        note: { type: "string" },
        x: { type: "number" },
        y: { type: "number" }
      },
      required: ["id"]
    }
  },
  {
    name: "delete_node",
    description: "Delete a node and its connected edges by node ID.",
    inputSchema: {
      type: "object",
      properties: { id: { type: "string" } },
      required: ["id"]
    }
  },
  {
    name: "connect_nodes",
    description: "Connect an output port of one node to an input port of another node.",
    inputSchema: {
      type: "object",
      properties: {
        from: { type: "string", description: "Source node ID (e.g. N-01)" },
        fromPort: { type: "string", description: "Source port ID (default 'out-0')" },
        to: { type: "string", description: "Target node ID (e.g. N-02)" },
        toPort: { type: "string", description: "Target port ID (default 'in-0')" },
        label: { type: "string", description: "Optional short wire label (e.g. 'JSON', 'gRPC')" }
      },
      required: ["from", "to"]
    }
  },
  {
    name: "add_frame",
    description: "Add a dashed group container frame around a region of nodes.",
    inputSchema: {
      type: "object",
      properties: {
        title: { type: "string" },
        x: { type: "number", default: 56 },
        y: { type: "number", default: 56 },
        w: { type: "number", default: 420 },
        h: { type: "number", default: 280 }
      },
      required: ["title"]
    }
  },
  {
    name: "auto_layout",
    description: "Automatically arrange connected nodes left-to-right in clean columns.",
    inputSchema: { type: "object", properties: {} }
  },
  {
    name: "run_flow",
    description: "Start or stop the live signal flow animation in the browser.",
    inputSchema: {
      type: "object",
      properties: {
        action: { type: "string", enum: ["start", "stop"], default: "start" }
      }
    }
  },
  {
    name: "set_wire_style",
    description: "Switch wire routing style between 'curve' and 'step' (orthogonal).",
    inputSchema: {
      type: "object",
      properties: {
        style: { type: "string", enum: ["curve", "step"] }
      },
      required: ["style"]
    }
  },
  {
    name: "set_walkthrough",
    description: "Write a step-by-step explanation of how the system works in the NODEBOX Walkthrough window and open it.",
    inputSchema: {
      type: "object",
      properties: {
        title: { type: "string", description: "Walkthrough heading (e.g. 'CHECKOUT FLOW')" },
        steps: {
          type: "array",
          description: "Ordered list of system steps",
          items: {
            type: "object",
            properties: {
              title: { type: "string", description: "Step title (e.g. '1. Client Request')" },
              detail: { type: "string", description: "Detailed explanation of this stage" },
              nodeIds: { type: "array", items: { type: "string" }, description: "Node IDs highlighted by this step (e.g. ['N-01', 'N-02'])" }
            },
            required: ["title", "detail"]
          }
        }
      },
      required: ["steps"]
    }
  },
  {
    name: "clear_walkthrough",
    description: "Clear all steps from the NODEBOX Walkthrough window.",
    inputSchema: { type: "object", properties: {} }
  }
];

function callTool(name, args = {}) {
  switch (name) {
    case "get_graph":
      return { content: [{ type: "text", text: JSON.stringify(graph, null, 2) }] };

    case "clear_graph":
      graph = { nextNum: 1, nodes: [], edges: [], frames: [], walkthrough: { title: "SYSTEM WALKTHROUGH", steps: [] } };
      syncToBrowsers();
      return { content: [{ type: "text", text: "Cleared graph." }] };

    case "add_node": {
      const num = graph.nextNum++;
      const id = `N-${String(num).padStart(2, "0")}`;
      const col = (graph.nodes.length % 4) * 280;
      const row = Math.floor(graph.nodes.length / 4) * 168;
      const inLabels = Array.isArray(args.inputs) ? args.inputs : ["IN 1"];
      const outLabels = Array.isArray(args.outputs) ? args.outputs : ["OUT 1"];
      const node = {
        id,
        title: String(args.title || `Node ${num}`),
        type: ["INPUT", "PROCESS", "MODEL", "OUTPUT"].includes(args.type) ? args.type : "PROCESS",
        note: String(args.note || ""),
        x: typeof args.x === "number" ? args.x : 56 + col,
        y: typeof args.y === "number" ? args.y : 112 + row,
        inputs: inLabels.slice(0, 6).map((l, i) => ({ id: `in-${i}`, label: String(l) })),
        outputs: outLabels.slice(0, 6).map((l, i) => ({ id: `out-${i}`, label: String(l) }))
      };
      graph.nodes.push(node);
      syncToBrowsers();
      return { content: [{ type: "text", text: JSON.stringify(node, null, 2) }] };
    }

    case "update_node": {
      const node = graph.nodes.find((n) => n.id === args.id);
      if (!node) return { isError: true, content: [{ type: "text", text: `Node ${args.id} not found.` }] };
      if (args.title !== undefined) node.title = String(args.title);
      if (args.type !== undefined) node.type = args.type;
      if (args.note !== undefined) node.note = String(args.note);
      if (typeof args.x === "number") node.x = args.x;
      if (typeof args.y === "number") node.y = args.y;
      syncToBrowsers();
      return { content: [{ type: "text", text: JSON.stringify(node, null, 2) }] };
    }

    case "delete_node": {
      graph.nodes = graph.nodes.filter((n) => n.id !== args.id);
      graph.edges = graph.edges.filter((e) => e.from !== args.id && e.to !== args.id);
      syncToBrowsers();
      return { content: [{ type: "text", text: `Deleted ${args.id}` }] };
    }

    case "connect_nodes": {
      const fromNode = graph.nodes.find((n) => n.id === args.from);
      const toNode = graph.nodes.find((n) => n.id === args.to);
      if (!fromNode || !toNode) {
        return { isError: true, content: [{ type: "text", text: "Source or target node not found." }] };
      }
      const fromPort = args.fromPort || fromNode.outputs[0]?.id || "out-0";
      const toPort = args.toPort || toNode.inputs[0]?.id || "in-0";
      const edge = {
        id: `E-${Date.now()}-${Math.floor(Math.random() * 100)}`,
        from: fromNode.id,
        fromPort,
        to: toNode.id,
        toPort,
        label: String(args.label || "")
      };
      graph.edges.push(edge);
      syncToBrowsers();
      return { content: [{ type: "text", text: JSON.stringify(edge, null, 2) }] };
    }

    case "add_frame": {
      const id = `F-${String(graph.frames.length + 1).padStart(2, "0")}`;
      const frame = {
        id,
        title: String(args.title || "GROUP"),
        x: typeof args.x === "number" ? args.x : 56,
        y: typeof args.y === "number" ? args.y : 56,
        w: typeof args.w === "number" ? args.w : 420,
        h: typeof args.h === "number" ? args.h : 280
      };
      graph.frames.push(frame);
      syncToBrowsers();
      return { content: [{ type: "text", text: JSON.stringify(frame, null, 2) }] };
    }

    case "auto_layout":
      broadcast("command", { type: "auto_layout" });
      return { content: [{ type: "text", text: "Triggered auto_layout in connected browsers." }] };

    case "run_flow":
      broadcast("command", { type: "run_flow", action: args.action || "start" });
      return { content: [{ type: "text", text: `Flow animation: ${args.action || "start"}` }] };

    case "set_wire_style":
      broadcast("command", { type: "wire_style", style: args.style });
      return { content: [{ type: "text", text: `Wire style set to ${args.style}` }] };

    case "set_walkthrough": {
      const steps = Array.isArray(args.steps)
        ? args.steps.map((s, i) => ({
            title: String(s.title || `Step ${i + 1}`),
            detail: String(s.detail || ""),
            nodeIds: Array.isArray(s.nodeIds) ? s.nodeIds.map(String) : []
          }))
        : [];
      graph.walkthrough = {
        title: String(args.title || "SYSTEM WALKTHROUGH"),
        steps
      };
      syncToBrowsers();
      broadcast("command", { type: "open_walkthrough" });
      return { content: [{ type: "text", text: `Walkthrough updated with ${steps.length} steps.` }] };
    }

    case "clear_walkthrough":
      graph.walkthrough = { title: "SYSTEM WALKTHROUGH", steps: [] };
      syncToBrowsers();
      return { content: [{ type: "text", text: "Cleared walkthrough." }] };

    default:
      return { isError: true, content: [{ type: "text", text: `Unknown tool: ${name}` }] };
  }
}

// --- MCP STDIO JSON-RPC 2.0 LOOP ---
function sendRpc(msg) {
  process.stdout.write(`${JSON.stringify(msg)}\n`);
}

const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
rl.on("line", (line) => {
  if (!line.trim()) return;
  let req;
  try {
    req = JSON.parse(line);
  } catch {
    return;
  }

  const { id, method, params } = req;
  if (id === undefined) return; // Notification

  if (method === "initialize") {
    sendRpc({
      jsonrpc: "2.0",
      id,
      result: {
        protocolVersion: "2024-11-05",
        capabilities: { tools: {} },
        serverInfo: { name: "nodebox-mcp", version: "1.0.0" }
      }
    });
  } else if (method === "tools/list") {
    sendRpc({ jsonrpc: "2.0", id, result: { tools: TOOLS } });
  } else if (method === "tools/call") {
    const result = callTool(params?.name, params?.arguments);
    sendRpc({ jsonrpc: "2.0", id, result });
  } else if (method === "ping") {
    sendRpc({ jsonrpc: "2.0", id, result: {} });
  } else {
    sendRpc({
      jsonrpc: "2.0",
      id,
      error: { code: -32601, message: `Method not found: ${method}` }
    });
  }
});

rl.on("close", () => {
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 200).unref();
});
