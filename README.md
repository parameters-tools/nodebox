# NODEBOX

**A zero-dependency, Neo-Swiss box-node architecture studio with native Model Context Protocol (MCP) support.**

Build multi-port system diagrams, simulate live data flows, write step-by-step walkthroughs, and let AI agents construct architectures directly on your browser canvas in real time.

> **Live Web Edition (No MCP):** [https://nodebox-web.vercel.app](https://nodebox-web.vercel.app)

---

## Features

- **Multi-Port I/O (`0–6`):** Configure input and output ports per node with custom labels (`TEXT`, `CHUNKS`, `TOP-K`, etc.) and wire exact ports (`fromPort → toPort`).
- **Curve & 90° Step Routing:** Toggle between smooth cubic Bézier curves and orthogonal schematic lines, with editable wire labels.
- **Live Flow Simulation (`▶ RUN FLOW`):** Computes topological waves from `INPUT` nodes to `OUTPUT` nodes and animates active nodes and wires.
- **System Walkthrough Window (`WALKTHROUGH`):** Step-by-step architecture explanations (`◀` / `▶`) that highlight linked node IDs on the canvas—editable manually or by an MCP agent.
- **Group Frames (`+ FRAME`):** Resizable dashed 1px Swiss container boxes that move contained nodes together.
- **20+ Built-In Templates:**
  - *System Design:* URL Shortener, Distributed Rate Limiter, Real-Time Chat, L7 Load Balancer + Read Replicas, Notification Fanout
  - *AI & ML:* Hybrid RAG Pipeline, Multi-Agent Swarm, QLoRA Fine-Tune, Transformer Block, Forward + Backprop
  - *CS Fundamentals:* URL to Browser Paint, TCP + TLS Handshake, B-Tree vs Seq Scan, OS Process Scheduler, Consistent Hashing, OAuth2 Zero-Trust
  - *Backend & IoT:* Rust Queue API, Event Stream / CQRS, CI/CD Deploy, Edge IoT Telemetry
- **Productivity & Export:** 28px Snap-to-Grid, Auto Layout, Multi-Select (`Shift+Click` or marquee drag), Duplicate (`⌘D` / `Ctrl+D`), Undo (`⌘Z` / `Ctrl+Z`), Zoom (`50%–160%`), Light/Dark theme, and **SVG / JSON** export.

---

## Requirements

- **Node.js `18+`** (zero external `npm` dependencies required; uses built-in `node:http`, `node:fs`, `node:readline`).

---

## Quick Start

### 1. Clone the Repository

```bash
git clone https://github.com/parameters-tools/nodebox.git
cd nodebox
```

### 2. Run Locally (with MCP + Live SSE Bridge)

```bash
node mcp-server.mjs
```

Then open:
- **Studio:** `http://127.0.0.1:3131`
- **Landing Page:** `http://127.0.0.1:3131/landing.html`

> Set `NODEBOX_PORT=4000 node mcp-server.mjs` if port `3131` is already in use.

---

## Connect to an AI Agent (MCP Setup)

NODEBOX exposes a `stdio` **MCP (Model Context Protocol)** server alongside an HTTP + Server-Sent Events (`SSE`) bridge on `127.0.0.1:3131`. When an agent calls any tool, connected browser tabs update live (`MCP: LIVE`).

### Antigravity (`~/.gemini/config/mcp_config.json`)

```json
{
  "mcpServers": {
    "nodebox": {
      "command": "/usr/bin/node",
      "args": ["/path/to/nodebox/mcp-server.mjs"]
    }
  }
}
```

### Claude Desktop / Cursor

Add the same `mcpServers.nodebox` block to your `claude_desktop_config.json` or `.cursor/mcp.json`, restart the client, and open `http://127.0.0.1:3131` in your browser.

---

## Available MCP Tools

| Tool | Description |
| :--- | :--- |
| `get_graph` | Read the current nodes, edges, frames, and walkthrough |
| `clear_graph` | Clear all nodes, edges, frames, and walkthrough steps |
| `add_node` | Create a box node (`title`, `type`, `note`, `inputs`, `outputs`, `x`, `y`) |
| `update_node` | Update a node's `title`, `type`, `note`, or coordinates |
| `delete_node` | Delete a node and its connected wires |
| `connect_nodes` | Wire `from:fromPort` → `to:toPort` with an optional `label` |
| `add_frame` | Add a dashed group container frame (`title`, `x`, `y`, `w`, `h`) |
| `auto_layout` | Arrange connected nodes left-to-right in clean columns |
| `run_flow` | Start or stop the live flow animation (`"start"` / `"stop"`) |
| `set_wire_style` | Switch routing between `"curve"` and `"step"` |
| `set_walkthrough` | Write step-by-step explanations (`title`, `steps[]`) and open the Walkthrough window |
| `clear_walkthrough` | Clear all steps from the Walkthrough window |

### Example Agent Prompt

> *"Use the `nodebox` MCP tools to clear the canvas and design a scalable **E-Commerce Checkout** system with API Gateway, Auth, Order Service, Kafka, Payment Worker, PostgreSQL, and Email Notifier. Group the core services in a frame, run `auto_layout`, write a 5-step walkthrough with `set_walkthrough`, and start `run_flow`."*

---

## Keyboard Shortcuts

| Shortcut | Action |
| :--- | :--- |
| `⌘Z` / `Ctrl+Z` | Undo last action (30-step history) |
| `⌘D` / `Ctrl+D` | Duplicate selected node |
| `Shift + Click` | Multi-select nodes |
| `Del` / `Backspace` | Delete selected node, frame, or wire |
| `Ctrl/Cmd + Wheel` | Zoom canvas (`50%–160%`) |
| `Esc` | Exit Connect mode |

---

## Project Structure

```text
nodebox/
├── index.html       # Studio canvas & Inspector UI
├── styles.css       # Neo-Swiss 1px hairline studio styles
├── app.js           # Graph state, multi-port wiring, flow sim, & SSE client
├── landing.html     # Dynamic product landing page
├── landing.css      # Landing page styles
└── mcp-server.mjs   # Zero-dependency MCP stdio server + HTTP/SSE bridge
```
