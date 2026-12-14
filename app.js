(() => {
  const STORAGE_KEY = "nodebox-graph-v2";
  const GRID_SIZE = 28;

  const DEMO_GRAPH = {
    nextNum: 5,
    nodes: [
      {
        id: "N-01",
        title: "Documents",
        type: "INPUT",
        note: "PDF / Markdown ingestion",
        x: 56,
        y: 140,
        inputs: [],
        outputs: [
          { id: "out-0", label: "TEXT" },
          { id: "out-1", label: "META" }
        ]
      },
      {
        id: "N-02",
        title: "Hybrid Chunker",
        type: "PROCESS",
        note: "512t sliding window + BM25",
        x: 336,
        y: 84,
        inputs: [
          { id: "in-0", label: "DOC" },
          { id: "in-1", label: "CFG" }
        ],
        outputs: [
          { id: "out-0", label: "CHUNKS" },
          { id: "out-1", label: "SPARSE" }
        ]
      },
      {
        id: "N-03",
        title: "Vector Store",
        type: "MODEL",
        note: "sqlite-vec / Qdrant index",
        x: 644,
        y: 140,
        inputs: [
          { id: "in-0", label: "DENSE" },
          { id: "in-1", label: "BM25" }
        ],
        outputs: [{ id: "out-0", label: "TOP-K" }]
      },
      {
        id: "N-04",
        title: "Cited Answer",
        type: "OUTPUT",
        note: "Grounded streaming response",
        x: 924,
        y: 140,
        inputs: [{ id: "in-0", label: "CTX" }],
        outputs: []
      }
    ],
    edges: [
      { id: "E-1", from: "N-01", fromPort: "out-0", to: "N-02", toPort: "in-0", label: "RAW" },
      { id: "E-2", from: "N-02", fromPort: "out-0", to: "N-03", toPort: "in-0", label: "512T" },
      { id: "E-3", from: "N-02", fromPort: "out-1", to: "N-03", toPort: "in-1", label: "LEX" },
      { id: "E-4", from: "N-03", fromPort: "out-0", to: "N-04", toPort: "in-0", label: "RRF" }
    ],
    frames: [
      { id: "F-01", title: "RETRIEVAL PIPELINE", x: 308, y: 28, w: 588, h: 308 }
    ],
    walkthrough: {
      title: "HYBRID RAG WALKTHROUGH",
      steps: [
        { title: "1. Document Ingestion", detail: "Raw PDF and Markdown files enter the pipeline with metadata extraction.", nodeIds: ["N-01"] },
        { title: "2. Hybrid Chunking", detail: "Text is split into 512-token structure-aware chunks alongside BM25 lexical tokens.", nodeIds: ["N-02"] },
        { title: "3. Dual Indexing & RRF", detail: "Dense embeddings and sparse BM25 vectors are fused via Reciprocal Rank Fusion.", nodeIds: ["N-03"] },
        { title: "4. Grounded Generation", detail: "Top-K reranked chunks ground the LLM to produce a cited answer.", nodeIds: ["N-04"] }
      ]
    }
  };

  const TEMPLATES = {
    rag: DEMO_GRAPH,
    microservice: {
      nextNum: 6,
      nodes: [
        { id: "N-01", title: "API Gateway", type: "INPUT", note: "Axum HTTP/SSE ingress", x: 56, y: 140, inputs: [], outputs: [{ id: "out-0", label: "REQ" }, { id: "out-1", label: "AUTH" }] },
        { id: "N-02", title: "Redis Queue", type: "PROCESS", note: "Bounded job stream", x: 336, y: 84, inputs: [{ id: "in-0", label: "PUSH" }], outputs: [{ id: "out-0", label: "JOB" }] },
        { id: "N-03", title: "Rate Limiter", type: "PROCESS", note: "Token bucket guard", x: 336, y: 252, inputs: [{ id: "in-0", label: "IP" }], outputs: [{ id: "out-0", label: "OK" }] },
        { id: "N-04", title: "Rust Worker", type: "MODEL", note: "Tokio async pool", x: 644, y: 140, inputs: [{ id: "in-0", label: "JOB" }, { id: "in-1", label: "PERM" }], outputs: [{ id: "out-0", label: "RES" }] },
        { id: "N-05", title: "PostgreSQL", type: "OUTPUT", note: "Committed state", x: 924, y: 140, inputs: [{ id: "in-0", label: "SQL" }], outputs: [] }
      ],
      edges: [
        { id: "E-1", from: "N-01", fromPort: "out-0", to: "N-02", toPort: "in-0", label: "POST" },
        { id: "E-2", from: "N-01", fromPort: "out-1", to: "N-03", toPort: "in-0", label: "JWT" },
        { id: "E-3", from: "N-02", fromPort: "out-0", to: "N-04", toPort: "in-0", label: "MPSC" },
        { id: "E-4", from: "N-03", fromPort: "out-0", to: "N-04", toPort: "in-1", label: "ALLOW" },
        { id: "E-5", from: "N-04", fromPort: "out-0", to: "N-05", toPort: "in-0", label: "SQLX" }
      ],
      frames: [{ id: "F-01", title: "ASYNC BACKEND", x: 308, y: 28, w: 588, h: 392 }]
    },
    cicd: {
      nextNum: 6,
      nodes: [
        { id: "N-01", title: "Git Push", type: "INPUT", note: "main branch trigger", x: 56, y: 140, inputs: [], outputs: [{ id: "out-0", label: "SHA" }] },
        { id: "N-02", title: "Cargo Test", type: "PROCESS", note: "Unit + clippy lints", x: 336, y: 84, inputs: [{ id: "in-0", label: "SRC" }], outputs: [{ id: "out-0", label: "PASS" }] },
        { id: "N-03", title: "Docker Build", type: "PROCESS", note: "Multi-stage alpine", x: 336, y: 252, inputs: [{ id: "in-0", label: "SRC" }], outputs: [{ id: "out-0", label: "IMG" }] },
        { id: "N-04", title: "Registry", type: "MODEL", note: "Signed OCI artifact", x: 644, y: 140, inputs: [{ id: "in-0", label: "TEST" }, { id: "in-1", label: "IMG" }], outputs: [{ id: "out-0", label: "TAG" }] },
        { id: "N-05", title: "K8s Rollout", type: "OUTPUT", note: "Zero-downtime deploy", x: 924, y: 140, inputs: [{ id: "in-0", label: "POD" }], outputs: [] }
      ],
      edges: [
        { id: "E-1", from: "N-01", fromPort: "out-0", to: "N-02", toPort: "in-0", label: "CI" },
        { id: "E-2", from: "N-01", fromPort: "out-0", to: "N-03", toPort: "in-0", label: "CI" },
        { id: "E-3", from: "N-02", fromPort: "out-0", to: "N-04", toPort: "in-0", label: "OK" },
        { id: "E-4", from: "N-03", fromPort: "out-0", to: "N-04", toPort: "in-1", label: "PUSH" },
        { id: "E-5", from: "N-04", fromPort: "out-0", to: "N-05", toPort: "in-0", label: "DEPLOY" }
      ],
      frames: [{ id: "F-01", title: "BUILD STAGE", x: 308, y: 28, w: 308, h: 392 }]
    },
    transformer: {
      nextNum: 6,
      nodes: [
        { id: "N-01", title: "Token Embeds", type: "INPUT", note: "Continuous / BPE", x: 56, y: 140, inputs: [], outputs: [{ id: "out-0", label: "X" }] },
        { id: "N-02", title: "RMSNorm", type: "PROCESS", note: "Pre-norm residual", x: 336, y: 140, inputs: [{ id: "in-0", label: "X" }], outputs: [{ id: "out-0", label: "NORM" }] },
        { id: "N-03", title: "RoPE + GQA", type: "MODEL", note: "Grouped-query attn", x: 616, y: 140, inputs: [{ id: "in-0", label: "QKV" }], outputs: [{ id: "out-0", label: "ATTN" }] },
        { id: "N-04", title: "SwiGLU MLP", type: "MODEL", note: "Gated feedforward", x: 896, y: 140, inputs: [{ id: "in-0", label: "H" }], outputs: [{ id: "out-0", label: "OUT" }] },
        { id: "N-05", title: "Logits", type: "OUTPUT", note: "Next-token / POA", x: 1176, y: 140, inputs: [{ id: "in-0", label: "Y" }], outputs: [] }
      ],
      edges: [
        { id: "E-1", from: "N-01", fromPort: "out-0", to: "N-02", toPort: "in-0", label: "D=128" },
        { id: "E-2", from: "N-02", fromPort: "out-0", to: "N-03", toPort: "in-0", label: "QK" },
        { id: "E-3", from: "N-03", fromPort: "out-0", to: "N-04", toPort: "in-0", label: "RES" },
        { id: "E-4", from: "N-04", fromPort: "out-0", to: "N-05", toPort: "in-0", label: "LM" }
      ],
      frames: [{ id: "F-01", title: "DECODER LAYER", x: 308, y: 84, w: 840, h: 224 }]
    },
    agent: {
      nextNum: 7,
      nodes: [
        { id: "N-01", title: "User Prompt", type: "INPUT", note: "Goal & constraints", x: 56, y: 168, inputs: [], outputs: [{ id: "out-0", label: "TASK" }] },
        { id: "N-02", title: "Orchestrator", type: "MODEL", note: "Decompose & route", x: 336, y: 168, inputs: [{ id: "in-0", label: "TASK" }], outputs: [{ id: "out-0", label: "SPEC" }, { id: "out-1", label: "CODE" }] },
        { id: "N-03", title: "Researcher", type: "PROCESS", note: "Docs & repo scan", x: 616, y: 84, inputs: [{ id: "in-0", label: "SPEC" }], outputs: [{ id: "out-0", label: "FACTS" }] },
        { id: "N-04", title: "Coder Agent", type: "PROCESS", note: "Patch & unit tests", x: 616, y: 252, inputs: [{ id: "in-0", label: "CODE" }], outputs: [{ id: "out-0", label: "DIFF" }] },
        { id: "N-05", title: "Reviewer", type: "MODEL", note: "Verify & critique", x: 896, y: 168, inputs: [{ id: "in-0", label: "FACTS" }, { id: "in-1", label: "DIFF" }], outputs: [{ id: "out-0", label: "PASS" }] },
        { id: "N-06", title: "Final Output", type: "OUTPUT", note: "Verified response", x: 1176, y: 168, inputs: [{ id: "in-0", label: "RES" }], outputs: [] }
      ],
      edges: [
        { id: "E-1", from: "N-01", fromPort: "out-0", to: "N-02", toPort: "in-0", label: "INIT" },
        { id: "E-2", from: "N-02", fromPort: "out-0", to: "N-03", toPort: "in-0", label: "SUB-1" },
        { id: "E-3", from: "N-02", fromPort: "out-1", to: "N-04", toPort: "in-0", label: "SUB-2" },
        { id: "E-4", from: "N-03", fromPort: "out-0", to: "N-05", toPort: "in-0", label: "CTX" },
        { id: "E-5", from: "N-04", fromPort: "out-0", to: "N-05", toPort: "in-1", label: "PR" },
        { id: "E-6", from: "N-05", fromPort: "out-0", to: "N-06", toPort: "in-0", label: "OK" }
      ],
      frames: [{ id: "F-01", title: "PARALLEL WORKERS", x: 588, y: 28, w: 280, h: 392 }]
    },
    mlops: {
      nextNum: 6,
      nodes: [
        { id: "N-01", title: "JSONL Dataset", type: "INPUT", note: "Instruction pairs", x: 56, y: 140, inputs: [], outputs: [{ id: "out-0", label: "ROWS" }] },
        { id: "N-02", title: "Tokenizer", type: "PROCESS", note: "ChatML packing", x: 336, y: 140, inputs: [{ id: "in-0", label: "ROWS" }], outputs: [{ id: "out-0", label: "IDS" }] },
        { id: "N-03", title: "NF4 QLoRA", type: "MODEL", note: "PEFT + TRL trainer", x: 616, y: 140, inputs: [{ id: "in-0", label: "IDS" }], outputs: [{ id: "out-0", label: "LORA" }, { id: "out-1", label: "LOSS" }] },
        { id: "N-04", title: "Evaluator", type: "PROCESS", note: "Eval loss & bench", x: 896, y: 252, inputs: [{ id: "in-0", label: "LOSS" }], outputs: [{ id: "out-0", label: "SCORE" }] },
        { id: "N-05", title: "GGUF + Modelfile", type: "OUTPUT", note: "Local Ollama deploy", x: 896, y: 84, inputs: [{ id: "in-0", label: "LORA" }], outputs: [] }
      ],
      edges: [
        { id: "E-1", from: "N-01", fromPort: "out-0", to: "N-02", toPort: "in-0", label: "SPLIT" },
        { id: "E-2", from: "N-02", fromPort: "out-0", to: "N-03", toPort: "in-0", label: "4-BIT" },
        { id: "E-3", from: "N-03", fromPort: "out-0", to: "N-05", toPort: "in-0", label: "MERGE" },
        { id: "E-4", from: "N-03", fromPort: "out-1", to: "N-04", toPort: "in-0", label: "METRICS" }
      ],
      frames: [{ id: "F-01", title: "TRAINING LOOP", x: 308, y: 84, w: 560, h: 224 }]
    },
    event: {
      nextNum: 7,
      nodes: [
        { id: "N-01", title: "Client App", type: "INPUT", note: "User actions", x: 56, y: 168, inputs: [], outputs: [{ id: "out-0", label: "CMD" }] },
        { id: "N-02", title: "Event Producer", type: "PROCESS", note: "Schema validation", x: 336, y: 168, inputs: [{ id: "in-0", label: "CMD" }], outputs: [{ id: "out-0", label: "EVT" }] },
        { id: "N-03", title: "Kafka Broker", type: "MODEL", note: "Partitioned log", x: 616, y: 168, inputs: [{ id: "in-0", label: "EVT" }], outputs: [{ id: "out-0", label: "SUB-A" }, { id: "out-1", label: "SUB-B" }] },
        { id: "N-04", title: "Analytics Sink", type: "OUTPUT", note: "ClickHouse / Lake", x: 896, y: 84, inputs: [{ id: "in-0", label: "BATCH" }], outputs: [] },
        { id: "N-05", title: "Notifier", type: "OUTPUT", note: "Webhook / Email", x: 896, y: 252, inputs: [{ id: "in-0", label: "PUSH" }], outputs: [] }
      ],
      edges: [
        { id: "E-1", from: "N-01", fromPort: "out-0", to: "N-02", toPort: "in-0", label: "HTTP" },
        { id: "E-2", from: "N-02", fromPort: "out-0", to: "N-03", toPort: "in-0", label: "AVRO" },
        { id: "E-3", from: "N-03", fromPort: "out-0", to: "N-04", toPort: "in-0", label: "STREAM" },
        { id: "E-4", from: "N-03", fromPort: "out-1", to: "N-05", toPort: "in-0", label: "ASYNC" }
      ],
      frames: []
    },
    auth: {
      nextNum: 6,
      nodes: [
        { id: "N-01", title: "Browser Client", type: "INPUT", note: "PKCE code challenge", x: 56, y: 140, inputs: [], outputs: [{ id: "out-0", label: "LOGIN" }] },
        { id: "N-02", title: "Edge WAF", type: "PROCESS", note: "TLS + rate limit", x: 336, y: 140, inputs: [{ id: "in-0", label: "HTTPS" }], outputs: [{ id: "out-0", label: "PASS" }] },
        { id: "N-03", title: "Auth Server", type: "MODEL", note: "OAuth2 + EdDSA JWT", x: 616, y: 140, inputs: [{ id: "in-0", label: "CRED" }], outputs: [{ id: "out-0", label: "JWT" }, { id: "out-1", label: "LOG" }] },
        { id: "N-04", title: "API Resource", type: "OUTPUT", note: "Stateless verify", x: 896, y: 84, inputs: [{ id: "in-0", label: "BEARER" }], outputs: [] },
        { id: "N-05", title: "Audit Store", type: "OUTPUT", note: "Immutable log", x: 896, y: 252, inputs: [{ id: "in-0", label: "EVENT" }], outputs: [] }
      ],
      edges: [
        { id: "E-1", from: "N-01", fromPort: "out-0", to: "N-02", toPort: "in-0", label: "OAuth" },
        { id: "E-2", from: "N-02", fromPort: "out-0", to: "N-03", toPort: "in-0", label: "CLEAN" },
        { id: "E-3", from: "N-03", fromPort: "out-0", to: "N-04", toPort: "in-0", label: "TOKEN" },
        { id: "E-4", from: "N-03", fromPort: "out-1", to: "N-05", toPort: "in-0", label: "AUDIT" }
      ],
      frames: [{ id: "F-01", title: "TRUST BOUNDARY", x: 308, y: 84, w: 560, h: 224 }]
    },
    iot: {
      nextNum: 6,
      nodes: [
        { id: "N-01", title: "Field Sensors", type: "INPUT", note: "Temp, lux, voltage", x: 56, y: 140, inputs: [], outputs: [{ id: "out-0", label: "RAW" }] },
        { id: "N-02", title: "MQTT Broker", type: "PROCESS", note: "QoS-1 telemetry", x: 336, y: 140, inputs: [{ id: "in-0", label: "PUB" }], outputs: [{ id: "out-0", label: "MSG" }] },
        { id: "N-03", title: "Edge Filter", type: "MODEL", note: "Anomaly + Kalman", x: 616, y: 140, inputs: [{ id: "in-0", label: "MSG" }], outputs: [{ id: "out-0", label: "TS" }, { id: "out-1", label: "WARN" }] },
        { id: "N-04", title: "TimescaleDB", type: "OUTPUT", note: "Hypertable archive", x: 896, y: 84, inputs: [{ id: "in-0", label: "ROWS" }], outputs: [] },
        { id: "N-05", title: "Alert Engine", type: "OUTPUT", note: "PagerDuty / SMS", x: 896, y: 252, inputs: [{ id: "in-0", label: "CRIT" }], outputs: [] }
      ],
      edges: [
        { id: "E-1", from: "N-01", fromPort: "out-0", to: "N-02", toPort: "in-0", label: "1HZ" },
        { id: "E-2", from: "N-02", fromPort: "out-0", to: "N-03", toPort: "in-0", label: "MQTT" },
        { id: "E-3", from: "N-03", fromPort: "out-0", to: "N-04", toPort: "in-0", label: "BATCH" },
        { id: "E-4", from: "N-03", fromPort: "out-1", to: "N-05", toPort: "in-0", label: "ALERT" }
      ],
      frames: []
    },
    urlshortener: {
      nextNum: 7,
      nodes: [
        { id: "N-01", title: "Client", type: "INPUT", note: "GET /:code / POST /shorten", x: 56, y: 168, inputs: [], outputs: [{ id: "out-0", label: "HTTP" }] },
        { id: "N-02", title: "Edge CDN", type: "PROCESS", note: "301/302 redirect cache", x: 336, y: 168, inputs: [{ id: "in-0", label: "REQ" }], outputs: [{ id: "out-0", label: "MISS" }] },
        { id: "N-03", title: "Shortener API", type: "PROCESS", note: "Base62 encode + validate", x: 616, y: 168, inputs: [{ id: "in-0", label: "API" }], outputs: [{ id: "out-0", label: "KEY" }, { id: "out-1", label: "RW" }] },
        { id: "N-04", title: "Redis Cache", type: "MODEL", note: "80/20 hot URL lookup", x: 896, y: 84, inputs: [{ id: "in-0", label: "GET" }], outputs: [{ id: "out-0", label: "HIT" }] },
        { id: "N-05", title: "ID Gen (KGS)", type: "MODEL", note: "Pre-generated 7-char keys", x: 896, y: 252, inputs: [{ id: "in-0", label: "NEXT" }], outputs: [] },
        { id: "N-06", title: "Sharded DB", type: "OUTPUT", note: "Consistent hash by key", x: 1176, y: 140, inputs: [{ id: "in-0", label: "PERSIST" }], outputs: [] }
      ],
      edges: [
        { id: "E-1", from: "N-01", fromPort: "out-0", to: "N-02", toPort: "in-0", label: "GET" },
        { id: "E-2", from: "N-02", fromPort: "out-0", to: "N-03", toPort: "in-0", label: "ORIGIN" },
        { id: "E-3", from: "N-03", fromPort: "out-0", to: "N-04", toPort: "in-0", label: "LRU" },
        { id: "E-4", from: "N-03", fromPort: "out-1", to: "N-05", toPort: "in-0", label: "ALLOC" },
        { id: "E-5", from: "N-04", fromPort: "out-0", to: "N-06", toPort: "in-0", label: "MISS" }
      ],
      frames: [{ id: "F-01", title: "CACHE & STORAGE TIER", x: 868, y: 28, w: 560, h: 364 }]
    },
    ratelimiter: {
      nextNum: 7,
      nodes: [
        { id: "N-01", title: "API Clients", type: "INPUT", note: "IP / API Key traffic", x: 56, y: 168, inputs: [], outputs: [{ id: "out-0", label: "REQ" }] },
        { id: "N-02", title: "API Gateway", type: "PROCESS", note: "Limiter middleware", x: 336, y: 168, inputs: [{ id: "in-0", label: "IN" }], outputs: [{ id: "out-0", label: "CHECK" }, { id: "out-1", label: "OK" }, { id: "out-2", label: "OVER" }] },
        { id: "N-03", title: "Redis Counter", type: "MODEL", note: "Atomic Lua sliding window", x: 616, y: 56, inputs: [{ id: "in-0", label: "INCR" }], outputs: [] },
        { id: "N-04", title: "Upstream API", type: "OUTPUT", note: "Protected backend", x: 644, y: 196, inputs: [{ id: "in-0", label: "ALLOW" }], outputs: [] },
        { id: "N-05", title: "429 Reject", type: "OUTPUT", note: "Retry-After header", x: 644, y: 336, inputs: [{ id: "in-0", label: "DROP" }], outputs: [] }
      ],
      edges: [
        { id: "E-1", from: "N-01", fromPort: "out-0", to: "N-02", toPort: "in-0", label: "HTTPS" },
        { id: "E-2", from: "N-02", fromPort: "out-0", to: "N-03", toPort: "in-0", label: "LUA" },
        { id: "E-3", from: "N-02", fromPort: "out-1", to: "N-04", toPort: "in-0", label: "200" },
        { id: "E-4", from: "N-02", fromPort: "out-2", to: "N-05", toPort: "in-0", label: "429" }
      ],
      frames: []
    },
    chat: {
      nextNum: 7,
      nodes: [
        { id: "N-01", title: "Sender Client", type: "INPUT", note: "Persistent WebSocket", x: 56, y: 168, inputs: [], outputs: [{ id: "out-0", label: "WS" }] },
        { id: "N-02", title: "WS Gateway", type: "PROCESS", note: "Stateful conn pool", x: 336, y: 168, inputs: [{ id: "in-0", label: "MSG" }], outputs: [{ id: "out-0", label: "PUB" }, { id: "out-1", label: "SAVE" }] },
        { id: "N-03", title: "Redis Pub/Sub", type: "MODEL", note: "Presence & fanout", x: 616, y: 84, inputs: [{ id: "in-0", label: "CH" }], outputs: [{ id: "out-0", label: "DELIVER" }] },
        { id: "N-04", title: "Cassandra DB", type: "OUTPUT", note: "Partitioned by chat_id", x: 616, y: 252, inputs: [{ id: "in-0", label: "WRITE" }], outputs: [] },
        { id: "N-05", title: "Recipient", type: "OUTPUT", note: "Live WS / Push notif", x: 896, y: 84, inputs: [{ id: "in-0", label: "FRAME" }], outputs: [] }
      ],
      edges: [
        { id: "E-1", from: "N-01", fromPort: "out-0", to: "N-02", toPort: "in-0", label: "JSON" },
        { id: "E-2", from: "N-02", fromPort: "out-0", to: "N-03", toPort: "in-0", label: "FANOUT" },
        { id: "E-3", from: "N-02", fromPort: "out-1", to: "N-04", toPort: "in-0", label: "ASYNC" },
        { id: "E-4", from: "N-03", fromPort: "out-0", to: "N-05", toPort: "in-0", label: "WSS" }
      ],
      frames: [{ id: "F-01", title: "REAL-TIME CORE", x: 308, y: 28, w: 560, h: 364 }]
    },
    loadbalancer: {
      nextNum: 8,
      nodes: [
        { id: "N-01", title: "DNS / Anycast", type: "INPUT", note: "Geo-routed A record", x: 56, y: 168, inputs: [], outputs: [{ id: "out-0", label: "IP" }] },
        { id: "N-02", title: "L7 Load Balancer", type: "MODEL", note: "Nginx / Envoy healthcheck", x: 336, y: 168, inputs: [{ id: "in-0", label: "TLS" }], outputs: [{ id: "out-0", label: "NODE-1" }, { id: "out-1", label: "NODE-2" }] },
        { id: "N-03", title: "App Server A", type: "PROCESS", note: "Stateless API replica", x: 616, y: 84, inputs: [{ id: "in-0", label: "HTTP" }], outputs: [{ id: "out-0", label: "SQL" }] },
        { id: "N-04", title: "App Server B", type: "PROCESS", note: "Stateless API replica", x: 616, y: 252, inputs: [{ id: "in-0", label: "HTTP" }], outputs: [{ id: "out-0", label: "SQL" }] },
        { id: "N-05", title: "Primary DB", type: "MODEL", note: "Handles all writes", x: 896, y: 168, inputs: [{ id: "in-0", label: "W-A" }, { id: "in-1", label: "W-B" }], outputs: [{ id: "out-0", label: "WAL" }] },
        { id: "N-06", title: "Read Replica", type: "OUTPUT", note: "Async WAL streaming", x: 1176, y: 168, inputs: [{ id: "in-0", label: "READ" }], outputs: [] }
      ],
      edges: [
        { id: "E-1", from: "N-01", fromPort: "out-0", to: "N-02", toPort: "in-0", label: "443" },
        { id: "E-2", from: "N-02", fromPort: "out-0", to: "N-03", toPort: "in-0", label: "RR" },
        { id: "E-3", from: "N-02", fromPort: "out-1", to: "N-04", toPort: "in-0", label: "RR" },
        { id: "E-4", from: "N-03", fromPort: "out-0", to: "N-05", toPort: "in-0", label: "WRITE" },
        { id: "E-5", from: "N-04", fromPort: "out-0", to: "N-05", toPort: "in-1", label: "WRITE" },
        { id: "E-6", from: "N-05", fromPort: "out-0", to: "N-06", toPort: "in-0", label: "REPL" }
      ],
      frames: [{ id: "F-01", title: "STATELESS POOL", x: 588, y: 28, w: 280, h: 392 }]
    },
    notification: {
      nextNum: 7,
      nodes: [
        { id: "N-01", title: "Core Services", type: "INPUT", note: "Billing, auth, alerts", x: 56, y: 168, inputs: [], outputs: [{ id: "out-0", label: "RPC" }] },
        { id: "N-02", title: "Notify Service", type: "PROCESS", note: "Template + dedup + prefs", x: 336, y: 168, inputs: [{ id: "in-0", label: "REQ" }], outputs: [{ id: "out-0", label: "BUS" }] },
        { id: "N-03", title: "Kafka Topics", type: "MODEL", note: "Priority partitioned", x: 616, y: 168, inputs: [{ id: "in-0", label: "EVT" }], outputs: [{ id: "out-0", label: "MAIL" }, { id: "out-1", label: "PUSH" }, { id: "out-2", label: "SMS" }] },
        { id: "N-04", title: "Email Worker", type: "OUTPUT", note: "SES / SendGrid", x: 924, y: 56, inputs: [{ id: "in-0", label: "SMTP" }], outputs: [] },
        { id: "N-05", title: "Push Worker", type: "OUTPUT", note: "APNs / FCM", x: 924, y: 196, inputs: [{ id: "in-0", label: "APN" }], outputs: [] },
        { id: "N-06", title: "SMS Worker", type: "OUTPUT", note: "Twilio fallback", x: 924, y: 336, inputs: [{ id: "in-0", label: "SMS" }], outputs: [] }
      ],
      edges: [
        { id: "E-1", from: "N-01", fromPort: "out-0", to: "N-02", toPort: "in-0", label: "gRPC" },
        { id: "E-2", from: "N-02", fromPort: "out-0", to: "N-03", toPort: "in-0", label: "PUB" },
        { id: "E-3", from: "N-03", fromPort: "out-0", to: "N-04", toPort: "in-0", label: "Q1" },
        { id: "E-4", from: "N-03", fromPort: "out-1", to: "N-05", toPort: "in-0", label: "Q2" },
        { id: "E-5", from: "N-03", fromPort: "out-2", to: "N-06", toPort: "in-0", label: "Q3" }
      ],
      frames: [{ id: "F-01", title: "CHANNEL WORKERS", x: 896, y: 28, w: 280, h: 448 }]
    },
    http: {
      nextNum: 7,
      nodes: [
        { id: "N-01", title: "URL Entered", type: "INPUT", note: "Browser address bar", x: 56, y: 140, inputs: [], outputs: [{ id: "out-0", label: "HOST" }] },
        { id: "N-02", title: "DNS Lookup", type: "PROCESS", note: "Cache → Recursive → Root", x: 336, y: 140, inputs: [{ id: "in-0", label: "NAME" }], outputs: [{ id: "out-0", label: "IP" }] },
        { id: "N-03", title: "TCP + TLS", type: "PROCESS", note: "Socket & cert handshake", x: 616, y: 140, inputs: [{ id: "in-0", label: "IP" }], outputs: [{ id: "out-0", label: "CONN" }] },
        { id: "N-04", title: "HTTP GET", type: "MODEL", note: "Server sends HTML/CSS/JS", x: 896, y: 140, inputs: [{ id: "in-0", label: "REQ" }], outputs: [{ id: "out-0", label: "DOM" }] },
        { id: "N-05", title: "Layout & Paint", type: "OUTPUT", note: "DOM + CSSOM → GPU pixels", x: 1176, y: 140, inputs: [{ id: "in-0", label: "TREE" }], outputs: [] }
      ],
      edges: [
        { id: "E-1", from: "N-01", fromPort: "out-0", to: "N-02", toPort: "in-0", label: "UDP 53" },
        { id: "E-2", from: "N-02", fromPort: "out-0", to: "N-03", toPort: "in-0", label: "1.2.3.4" },
        { id: "E-3", from: "N-03", fromPort: "out-0", to: "N-04", toPort: "in-0", label: "443" },
        { id: "E-4", from: "N-04", fromPort: "out-0", to: "N-05", toPort: "in-0", label: "200 OK" }
      ],
      frames: [{ id: "F-01", title: "NETWORK PHASE", x: 308, y: 84, w: 560, h: 224 }]
    },
    tcp: {
      nextNum: 6,
      nodes: [
        { id: "N-01", title: "Client SYN", type: "INPUT", note: "Seq = x, flags = SYN", x: 56, y: 140, inputs: [], outputs: [{ id: "out-0", label: "SYN" }] },
        { id: "N-02", title: "Server SYN-ACK", type: "PROCESS", note: "Seq = y, Ack = x+1", x: 336, y: 140, inputs: [{ id: "in-0", label: "SYN" }], outputs: [{ id: "out-0", label: "SYN-ACK" }] },
        { id: "N-03", title: "Client ACK", type: "PROCESS", note: "Ack = y+1 (Established)", x: 616, y: 140, inputs: [{ id: "in-0", label: "IN" }], outputs: [{ id: "out-0", label: "TLS" }] },
        { id: "N-04", title: "TLS 1.3 Key", type: "MODEL", note: "ECDHE key exchange (1-RTT)", x: 896, y: 140, inputs: [{ id: "in-0", label: "HELLO" }], outputs: [{ id: "out-0", label: "CIPHER" }] },
        { id: "N-05", title: "Encrypted Data", type: "OUTPUT", note: "AEAD stream active", x: 1176, y: 140, inputs: [{ id: "in-0", label: "TLS" }], outputs: [] }
      ],
      edges: [
        { id: "E-1", from: "N-01", fromPort: "out-0", to: "N-02", toPort: "in-0", label: "1" },
        { id: "E-2", from: "N-02", fromPort: "out-0", to: "N-03", toPort: "in-0", label: "2" },
        { id: "E-3", from: "N-03", fromPort: "out-0", to: "N-04", toPort: "in-0", label: "3" },
        { id: "E-4", from: "N-04", fromPort: "out-0", to: "N-05", toPort: "in-0", label: "AES-GCM" }
      ],
      frames: [{ id: "F-01", title: "3-WAY HANDSHAKE", x: 28, y: 84, w: 840, h: 224 }]
    },
    dbindex: {
      nextNum: 6,
      nodes: [
        { id: "N-01", title: "SQL Query", type: "INPUT", note: "SELECT * WHERE id = 42", x: 56, y: 168, inputs: [], outputs: [{ id: "out-0", label: "AST" }] },
        { id: "N-02", title: "Query Planner", type: "MODEL", note: "Cost-based optimizer", x: 336, y: 168, inputs: [{ id: "in-0", label: "SQL" }], outputs: [{ id: "out-0", label: "INDEX" }, { id: "out-1", label: "SCAN" }] },
        { id: "N-03", title: "B-Tree Index", type: "PROCESS", note: "O(log N) page traversal", x: 616, y: 84, inputs: [{ id: "in-0", label: "KEY" }], outputs: [{ id: "out-0", label: "TID" }] },
        { id: "N-04", title: "Seq Table Scan", type: "PROCESS", note: "O(N) full disk read", x: 616, y: 252, inputs: [{ id: "in-0", label: "ALL" }], outputs: [{ id: "out-0", label: "ROWS" }] },
        { id: "N-05", title: "Heap / Result", type: "OUTPUT", note: "Tuple returned to client", x: 896, y: 168, inputs: [{ id: "in-0", label: "FAST" }, { id: "in-1", label: "SLOW" }], outputs: [] }
      ],
      edges: [
        { id: "E-1", from: "N-01", fromPort: "out-0", to: "N-02", toPort: "in-0", label: "PARSE" },
        { id: "E-2", from: "N-02", fromPort: "out-0", to: "N-03", toPort: "in-0", label: "O(logN)" },
        { id: "E-3", from: "N-02", fromPort: "out-1", to: "N-04", toPort: "in-0", label: "O(N)" },
        { id: "E-4", from: "N-03", fromPort: "out-0", to: "N-05", toPort: "in-0", label: "PTR" },
        { id: "E-5", from: "N-04", fromPort: "out-0", to: "N-05", toPort: "in-1", label: "FILTER" }
      ],
      frames: []
    },
    osproc: {
      nextNum: 6,
      nodes: [
        { id: "N-01", title: "New Process", type: "INPUT", note: "fork() / execve() PCB", x: 56, y: 168, inputs: [], outputs: [{ id: "out-0", label: "ADMIT" }] },
        { id: "N-02", title: "Ready Queue", type: "PROCESS", note: "CFS / Priority runqueue", x: 336, y: 168, inputs: [{ id: "in-0", label: "ENQ" }], outputs: [{ id: "out-0", label: "SCHED" }] },
        { id: "N-03", title: "CPU Running", type: "MODEL", note: "Executing instructions", x: 616, y: 168, inputs: [{ id: "in-0", label: "DISPATCH" }], outputs: [{ id: "out-0", label: "IO" }, { id: "out-1", label: "EXIT" }] },
        { id: "N-04", title: "Blocked / Wait", type: "PROCESS", note: "Waiting on disk/socket", x: 616, y: 336, inputs: [{ id: "in-0", label: "SLEEP" }], outputs: [{ id: "out-0", label: "WAKE" }] },
        { id: "N-05", title: "Terminated", type: "OUTPUT", note: "Exit code → waitpid()", x: 896, y: 168, inputs: [{ id: "in-0", label: "REAP" }], outputs: [] }
      ],
      edges: [
        { id: "E-1", from: "N-01", fromPort: "out-0", to: "N-02", toPort: "in-0", label: "PCB" },
        { id: "E-2", from: "N-02", fromPort: "out-0", to: "N-03", toPort: "in-0", label: "CTX SW" },
        { id: "E-3", from: "N-03", fromPort: "out-0", to: "N-04", toPort: "in-0", label: "SYSCALL" },
        { id: "E-4", from: "N-04", fromPort: "out-0", to: "N-02", toPort: "in-0", label: "IRQ" },
        { id: "E-5", from: "N-03", fromPort: "out-1", to: "N-05", toPort: "in-0", label: "SIG" }
      ],
      frames: [{ id: "F-01", title: "KERNEL SCHEDULER", x: 308, y: 112, w: 560, h: 364 }]
    },
    backprop: {
      nextNum: 6,
      nodes: [
        { id: "N-01", title: "Input Tensor X", type: "INPUT", note: "Batch [B, D_in]", x: 56, y: 140, inputs: [], outputs: [{ id: "out-0", label: "X" }] },
        { id: "N-02", title: "Linear W·X + b", type: "PROCESS", note: "Affine projection", x: 336, y: 140, inputs: [{ id: "in-0", label: "X" }], outputs: [{ id: "out-0", label: "Z" }] },
        { id: "N-03", title: "Activation + Loss", type: "MODEL", note: "ReLU → Cross-Entropy", x: 616, y: 140, inputs: [{ id: "in-0", label: "Z" }], outputs: [{ id: "out-0", label: "L" }] },
        { id: "N-04", title: "Backprop ∂L/∂W", type: "MODEL", note: "Chain rule backward pass", x: 896, y: 140, inputs: [{ id: "in-0", label: "GRAD" }], outputs: [{ id: "out-0", label: "ΔW" }] },
        { id: "N-05", title: "AdamW Step", type: "OUTPUT", note: "W ← W − η·ΔW", x: 1176, y: 140, inputs: [{ id: "in-0", label: "OPT" }], outputs: [] }
      ],
      edges: [
        { id: "E-1", from: "N-01", fromPort: "out-0", to: "N-02", toPort: "in-0", label: "FWD" },
        { id: "E-2", from: "N-02", fromPort: "out-0", to: "N-03", toPort: "in-0", label: "ACT" },
        { id: "E-3", from: "N-03", fromPort: "out-0", to: "N-04", toPort: "in-0", label: "LOSS" },
        { id: "E-4", from: "N-04", fromPort: "out-0", to: "N-05", toPort: "in-0", label: "STEP" }
      ],
      frames: [{ id: "F-01", title: "FORWARD PASS", x: 28, y: 84, w: 840, h: 224 }]
    },
    consistenthash: {
      nextNum: 6,
      nodes: [
        { id: "N-01", title: "Incoming Key", type: "INPUT", note: "SHA-1 / MurmurHash3", x: 56, y: 168, inputs: [], outputs: [{ id: "out-0", label: "HASH" }] },
        { id: "N-02", title: "Hash Ring 0..2³²", type: "MODEL", note: "Virtual nodes (vnodes)", x: 336, y: 168, inputs: [{ id: "in-0", label: "POS" }], outputs: [{ id: "out-0", label: "CW-1" }, { id: "out-1", label: "CW-2" }, { id: "out-2", label: "CW-3" }] },
        { id: "N-03", title: "Shard Node A", type: "OUTPUT", note: "Keys [0°–120°]", x: 644, y: 56, inputs: [{ id: "in-0", label: "K" }], outputs: [] },
        { id: "N-04", title: "Shard Node B", type: "OUTPUT", note: "Keys [120°–240°]", x: 644, y: 196, inputs: [{ id: "in-0", label: "K" }], outputs: [] },
        { id: "N-05", title: "Shard Node C", type: "OUTPUT", note: "Keys [240°–360°]", x: 644, y: 336, inputs: [{ id: "in-0", label: "K" }], outputs: [] }
      ],
      edges: [
        { id: "E-1", from: "N-01", fromPort: "out-0", to: "N-02", toPort: "in-0", label: "MOD 2^32" },
        { id: "E-2", from: "N-02", fromPort: "out-0", to: "N-03", toPort: "in-0", label: "0°" },
        { id: "E-3", from: "N-02", fromPort: "out-1", to: "N-04", toPort: "in-0", label: "120°" },
        { id: "E-4", from: "N-02", fromPort: "out-2", to: "N-05", toPort: "in-0", label: "240°" }
      ],
      frames: [{ id: "F-01", title: "CLOCKWISE SHARDS", x: 616, y: 28, w: 280, h: 448 }]
    }
  };

  let state = loadGraph();
  const undoStack = [];
  let selectedIds = new Set(state.nodes[0] ? [state.nodes[0].id] : []);
  let selectedEdgeId = null;
  let selectedFrameId = null;
  let connectMode = false;
  let connectSource = null; // { nodeId, portId }
  let snapEnabled = true;
  let wireStyle = "curve"; // "curve" | "step"
  let zoom = 1;
  let flowTimer = null;

  // DOM REFS
  const canvasWrap = document.getElementById("canvasWrap");
  const canvasStage = document.getElementById("canvasStage");
  const framesLayer = document.getElementById("framesLayer");
  const marqueeBox = document.getElementById("marqueeBox");
  const nodesLayer = document.getElementById("nodesLayer");
  const edgesLayer = document.getElementById("edgesLayer");
  const edgeLabelsLayer = document.getElementById("edgeLabelsLayer");
  const draftEdge = document.getElementById("draftEdge");
  const mcpStatus = document.getElementById("mcpStatus");
  const statsLabel = document.getElementById("statsLabel");
  let mcpConnected = false;

  const addNodeBtn = document.getElementById("addNodeBtn");
  const addFrameBtn = document.getElementById("addFrameBtn");
  const connectModeBtn = document.getElementById("connectModeBtn");
  const snapBtn = document.getElementById("snapBtn");
  const wireStyleBtn = document.getElementById("wireStyleBtn");
  const autoLayoutBtn = document.getElementById("autoLayoutBtn");
  const runFlowBtn = document.getElementById("runFlowBtn");
  const templateSelect = document.getElementById("templateSelect");
  const undoBtn = document.getElementById("undoBtn");
  const exportSvgBtn = document.getElementById("exportSvgBtn");
  const exportBtn = document.getElementById("exportBtn");
  const importBtn = document.getElementById("importBtn");
  const importFile = document.getElementById("importFile");
  const clearBtn = document.getElementById("clearBtn");
  const walkthroughBtn = document.getElementById("walkthroughBtn");
  const walkthroughPanel = document.getElementById("walkthroughPanel");
  const walkthroughHeading = document.getElementById("walkthroughHeading");
  const walkthroughCount = document.getElementById("walkthroughCount");
  const walkthroughBody = document.getElementById("walkthroughBody");
  const wtPrevBtn = document.getElementById("wtPrevBtn");
  const wtNextBtn = document.getElementById("wtNextBtn");
  const wtAddBtn = document.getElementById("wtAddBtn");
  const wtCloseBtn = document.getElementById("wtCloseBtn");
  let activeStepIdx = -1;

  const inspectorFrame = document.getElementById("inspectorFrame");
  const frameTitleInput = document.getElementById("frameTitleInput");
  const deleteFrameBtn = document.getElementById("deleteFrameBtn");

  const zoomOutBtn = document.getElementById("zoomOutBtn");
  const zoomResetBtn = document.getElementById("zoomResetBtn");
  const zoomInBtn = document.getElementById("zoomInBtn");

  const selectedIdLabel = document.getElementById("selectedIdLabel");
  const inspectorEmpty = document.getElementById("inspectorEmpty");
  const inspectorMulti = document.getElementById("inspectorMulti");
  const multiCountLabel = document.getElementById("multiCountLabel");
  const deleteMultiBtn = document.getElementById("deleteMultiBtn");

  const inspectorEdge = document.getElementById("inspectorEdge");
  const edgeRouteLabel = document.getElementById("edgeRouteLabel");
  const edgeLabelInput = document.getElementById("edgeLabelInput");
  const deleteEdgeBtn = document.getElementById("deleteEdgeBtn");

  const inspectorForm = document.getElementById("inspectorForm");
  const propTitle = document.getElementById("propTitle");
  const propType = document.getElementById("propType");
  const propNote = document.getElementById("propNote");
  const inDecBtn = document.getElementById("inDecBtn");
  const inIncBtn = document.getElementById("inIncBtn");
  const inCountLabel = document.getElementById("inCountLabel");
  const outDecBtn = document.getElementById("outDecBtn");
  const outIncBtn = document.getElementById("outIncBtn");
  const outCountLabel = document.getElementById("outCountLabel");
  const portLabelsBox = document.getElementById("portLabelsBox");
  const connList = document.getElementById("connList");
  const propX = document.getElementById("propX");
  const propY = document.getElementById("propY");
  const duplicateNodeBtn = document.getElementById("duplicateNodeBtn");
  const deleteNodeBtn = document.getElementById("deleteNodeBtn");

  // THEME
  const root = document.documentElement;
  const themeToggle = document.getElementById("themeToggle");
  function applyTheme(t) {
    root.setAttribute("data-theme", t);
    themeToggle.textContent = t === "dark" ? "LIGHT" : "DARK";
    localStorage.setItem("nodebox-theme", t);
  }
  applyTheme(localStorage.getItem("nodebox-theme") || "light");
  themeToggle.addEventListener("click", () => {
    applyTheme(root.getAttribute("data-theme") === "dark" ? "light" : "dark");
  });

  function normalizeGraph(raw) {
    const nodes = (raw.nodes || []).map((n) => ({
      ...n,
      inputs: Array.isArray(n.inputs) ? n.inputs : [{ id: "in-0", label: "IN" }],
      outputs: Array.isArray(n.outputs) ? n.outputs : [{ id: "out-0", label: "OUT" }]
    }));
    const edges = (raw.edges || []).map((e) => ({
      ...e,
      fromPort: e.fromPort || "out-0",
      toPort: e.toPort || "in-0",
      label: e.label || ""
    }));
    const frames = Array.isArray(raw.frames) ? raw.frames : [];
    const walkthrough =
      raw.walkthrough && Array.isArray(raw.walkthrough.steps)
        ? { title: String(raw.walkthrough.title || "SYSTEM WALKTHROUGH"), steps: raw.walkthrough.steps }
        : { title: "SYSTEM WALKTHROUGH", steps: [] };
    return { nextNum: Number(raw.nextNum) || nodes.length + 1, nodes, edges, frames, walkthrough };
  }

  function loadGraph() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem("nodebox-graph-v1");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed.nodes) && Array.isArray(parsed.edges)) {
          return normalizeGraph(parsed);
        }
      }
    } catch {
      // Fallback
    }
    return structuredClone(DEMO_GRAPH);
  }

  function saveGraph(syncRemote = true) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    if (syncRemote && mcpConnected) {
      fetch("/state", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(state)
      }).catch(() => {});
    }
  }

  function pushUndo() {
    undoStack.push(structuredClone(state));
    if (undoStack.length > 30) undoStack.shift();
    updateUndoBtn();
  }

  function updateUndoBtn() {
    undoBtn.disabled = undoStack.length === 0;
    undoBtn.style.opacity = undoStack.length === 0 ? "0.45" : "1";
  }

  function undo() {
    if (undoStack.length === 0) return;
    state = undoStack.pop();
    selectedIds = new Set([...selectedIds].filter((id) => state.nodes.some((n) => n.id === id)));
    if (selectedEdgeId && !state.edges.some((e) => e.id === selectedEdgeId)) {
      selectedEdgeId = null;
    }
    saveGraph();
    updateUndoBtn();
    renderFrames();
    renderNodes();
  }

  function snapCoord(val) {
    return snapEnabled ? Math.round(val / GRID_SIZE) * GRID_SIZE : Math.round(val);
  }

  function setZoom(nextZoom) {
    zoom = Math.min(1.6, Math.max(0.5, +nextZoom.toFixed(2)));
    canvasStage.style.transform = `scale(${zoom})`;
    zoomResetBtn.textContent = `${Math.round(zoom * 100)}%`;
    zoomOutBtn.disabled = zoom <= 0.5;
    zoomInBtn.disabled = zoom >= 1.6;
  }

  function wirePath(x1, y1, x2, y2) {
    if (wireStyle === "step") {
      const midX = x1 + (x2 - x1) / 2;
      return `M ${x1} ${y1} L ${midX} ${y1} L ${midX} ${y2} L ${x2} ${y2}`;
    }
    const dx = Math.max(48, Math.abs(x2 - x1) * 0.5);
    return `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`;
  }

  function getPortCoords(nodeId, kind, portId) {
    const el = nodesLayer.querySelector(`[data-node-id="${nodeId}"]`);
    const node = state.nodes.find((n) => n.id === nodeId);
    if (!node) return { x: 0, y: 0 };
    if (el) {
      const port =
        el.querySelector(`.port-${kind}[data-port-id="${portId}"]`) ||
        el.querySelector(`.port-${kind}`);
      if (port) {
        const elRect = el.getBoundingClientRect();
        const portRect = port.getBoundingClientRect();
        return {
          x: node.x + (portRect.left - elRect.left + portRect.width / 2) / zoom,
          y: node.y + (portRect.top - elRect.top + portRect.height / 2) / zoom
        };
      }
    }
    return { x: kind === "out" ? node.x + 224 : node.x, y: node.y + 72 };
  }

  function syncCanvasSize() {
    const maxX = state.nodes.reduce((m, n) => Math.max(m, n.x + 340), 1400);
    const maxY = state.nodes.reduce((m, n) => Math.max(m, n.y + 260), 900);
    canvasStage.style.minWidth = `${maxX}px`;
    canvasStage.style.minHeight = `${maxY}px`;
    nodesLayer.style.minWidth = `${maxX}px`;
    nodesLayer.style.minHeight = `${maxY}px`;
    edgesLayer.style.minWidth = `${maxX}px`;
    edgesLayer.style.minHeight = `${maxY}px`;
  }

  function renderEdges() {
    syncCanvasSize();
    edgesLayer.querySelectorAll(".edge-path").forEach((p) => p.remove());
    edgeLabelsLayer.innerHTML = "";

    state.edges.forEach((edge) => {
      const from = getPortCoords(edge.from, "out", edge.fromPort);
      const to = getPortCoords(edge.to, "in", edge.toPort);
      const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
      path.setAttribute("class", `edge-path${edge.id === selectedEdgeId ? " is-selected" : ""}`);
      path.dataset.edgeId = edge.id;
      path.setAttribute("d", wirePath(from.x, from.y, to.x, to.y));
      path.setAttribute("marker-end", "url(#arrow)");
      path.addEventListener("click", (e) => {
        e.stopPropagation();
        selectEdge(edge.id);
      });
      edgesLayer.insertBefore(path, draftEdge);

      if (edge.label) {
        const pill = document.createElement("button");
        pill.type = "button";
        pill.className = `edge-label-pill${edge.id === selectedEdgeId ? " is-selected" : ""}`;
        pill.style.left = `${(from.x + to.x) / 2}px`;
        pill.style.top = `${(from.y + to.y) / 2}px`;
        pill.textContent = edge.label;
        pill.addEventListener("click", (e) => {
          e.stopPropagation();
          selectEdge(edge.id);
        });
        edgeLabelsLayer.appendChild(pill);
      }
    });
  }

  function updateStats() {
    const n = String(state.nodes.length).padStart(2, "0");
    const e = String(state.edges.length).padStart(2, "0");
    statsLabel.textContent = `${n} NODES · ${e} LINKS`;
  }

  function selectEdge(edgeId) {
    selectedEdgeId = edgeId;
    selectedFrameId = null;
    selectedIds.clear();
    nodesLayer.querySelectorAll(".node-box").forEach((el) => el.classList.remove("is-selected"));
    renderFrames();
    renderEdges();
    syncInspector();
  }

  function renderFrames() {
    framesLayer.innerHTML = "";
    (state.frames || []).forEach((frame) => {
      const box = document.createElement("div");
      box.className = `frame-box${frame.id === selectedFrameId ? " is-selected" : ""}`;
      box.style.left = `${frame.x}px`;
      box.style.top = `${frame.y}px`;
      box.style.width = `${frame.w}px`;
      box.style.height = `${frame.h}px`;

      box.innerHTML = `
        <div class="frame-header">
          <span class="mono-label">${escapeHtml(frame.title)}</span>
          <button class="node-del" type="button" aria-label="Delete frame">×</button>
        </div>
        <div class="frame-resize" title="Resize frame">◢</div>
      `;

      box.querySelector(".node-del").addEventListener("click", (e) => {
        e.stopPropagation();
        pushUndo();
        state.frames = state.frames.filter((f) => f.id !== frame.id);
        if (selectedFrameId === frame.id) selectedFrameId = null;
        saveGraph();
        renderFrames();
        syncInspector();
      });

      box.querySelector(".frame-header").addEventListener("pointerdown", (e) => {
        if (e.target.closest(".node-del")) return;
        e.preventDefault();
        selectedFrameId = frame.id;
        selectedEdgeId = null;
        selectedIds.clear();
        renderFrames();
        renderNodes();

        const contained = state.nodes.filter(
          (n) =>
            n.x + 112 >= frame.x &&
            n.x + 112 <= frame.x + frame.w &&
            n.y + 40 >= frame.y &&
            n.y + 40 <= frame.y + frame.h
        );
        const origF = { x: frame.x, y: frame.y };
        const origNodes = new Map(contained.map((n) => [n.id, { x: n.x, y: n.y }]));
        const startX = e.clientX;
        const startY = e.clientY;
        let moved = false;

        function onMove(ev) {
          const dx = (ev.clientX - startX) / zoom;
          const dy = (ev.clientY - startY) / zoom;
          if (!moved && (Math.abs(dx) > 2 || Math.abs(dy) > 2)) {
            pushUndo();
            moved = true;
          }
          frame.x = Math.max(14, snapCoord(origF.x + dx));
          frame.y = Math.max(14, snapCoord(origF.y + dy));
          box.style.left = `${frame.x}px`;
          box.style.top = `${frame.y}px`;
          const deltaX = frame.x - origF.x;
          const deltaY = frame.y - origF.y;
          contained.forEach((n) => {
            const o = origNodes.get(n.id);
            n.x = Math.max(14, o.x + deltaX);
            n.y = Math.max(14, o.y + deltaY);
            const nel = nodesLayer.querySelector(`[data-node-id="${n.id}"]`);
            if (nel) {
              nel.style.left = `${n.x}px`;
              nel.style.top = `${n.y}px`;
            }
          });
          renderEdges();
        }

        function onUp() {
          window.removeEventListener("pointermove", onMove);
          window.removeEventListener("pointerup", onUp);
          if (moved) saveGraph();
        }

        window.addEventListener("pointermove", onMove);
        window.addEventListener("pointerup", onUp);
      });

      box.querySelector(".frame-resize").addEventListener("pointerdown", (e) => {
        e.stopPropagation();
        e.preventDefault();
        const startX = e.clientX;
        const startY = e.clientY;
        const origW = frame.w;
        const origH = frame.h;
        let resized = false;

        function onMove(ev) {
          const dx = (ev.clientX - startX) / zoom;
          const dy = (ev.clientY - startY) / zoom;
          if (!resized && (Math.abs(dx) > 2 || Math.abs(dy) > 2)) {
            pushUndo();
            resized = true;
          }
          frame.w = Math.max(252, snapCoord(origW + dx));
          frame.h = Math.max(168, snapCoord(origH + dy));
          box.style.width = `${frame.w}px`;
          box.style.height = `${frame.h}px`;
        }

        function onUp() {
          window.removeEventListener("pointermove", onMove);
          window.removeEventListener("pointerup", onUp);
          if (resized) saveGraph();
        }

        window.addEventListener("pointermove", onMove);
        window.addEventListener("pointerup", onUp);
      });

      framesLayer.appendChild(box);
    });
  }

  function syncInspector() {
    inspectorEmpty.hidden = true;
    inspectorMulti.hidden = true;
    inspectorEdge.hidden = true;
    inspectorFrame.hidden = true;
    inspectorForm.hidden = true;

    if (selectedFrameId) {
      const frame = (state.frames || []).find((f) => f.id === selectedFrameId);
      if (frame) {
        selectedIdLabel.textContent = frame.id;
        inspectorFrame.hidden = false;
        frameTitleInput.value = frame.title;
        return;
      }
    }

    if (selectedEdgeId) {
      const edge = state.edges.find((e) => e.id === selectedEdgeId);
      if (edge) {
        selectedIdLabel.textContent = "WIRE";
        inspectorEdge.hidden = false;
        edgeRouteLabel.textContent = `${edge.from}:${edge.fromPort} → ${edge.to}:${edge.toPort}`;
        edgeLabelInput.value = edge.label || "";
        return;
      }
    }

    if (selectedIds.size > 1) {
      selectedIdLabel.textContent = `${selectedIds.size} NODES`;
      inspectorMulti.hidden = false;
      multiCountLabel.textContent = `${selectedIds.size} NODES SELECTED`;
      return;
    }

    const singleId = selectedIds.size === 1 ? [...selectedIds][0] : null;
    const node = state.nodes.find((n) => n.id === singleId);
    if (!node) {
      selectedIdLabel.textContent = "NONE";
      inspectorEmpty.hidden = false;
      return;
    }

    selectedIdLabel.textContent = node.id;
    inspectorForm.hidden = false;
    propTitle.value = node.title;
    propType.value = node.type;
    propNote.value = node.note;
    inCountLabel.textContent = String(node.inputs.length);
    outCountLabel.textContent = String(node.outputs.length);
    propX.textContent = `X: ${Math.round(node.x)}`;
    propY.textContent = `Y: ${Math.round(node.y)}`;

    // Editable port labels
    portLabelsBox.innerHTML = "";
    node.inputs.forEach((p, idx) => {
      const row = document.createElement("div");
      row.className = "port-label-row";
      row.innerHTML = `<span class="mono-label muted">IN ${idx + 1}</span><input class="port-label-input" type="text" maxlength="10" value="${escapeHtml(p.label)}" />`;
      row.querySelector("input").addEventListener("input", (e) => {
        p.label = e.target.value || `IN ${idx + 1}`;
        saveGraph();
        renderFrames();
        renderNodes();
      });
      portLabelsBox.appendChild(row);
    });
    node.outputs.forEach((p, idx) => {
      const row = document.createElement("div");
      row.className = "port-label-row";
      row.innerHTML = `<span class="mono-label muted">OUT ${idx + 1}</span><input class="port-label-input" type="text" maxlength="10" value="${escapeHtml(p.label)}" />`;
      row.querySelector("input").addEventListener("input", (e) => {
        p.label = e.target.value || `OUT ${idx + 1}`;
        saveGraph();
        renderFrames();
        renderNodes();
      });
      portLabelsBox.appendChild(row);
    });

    // Connections list
    const related = state.edges.filter((e) => e.from === node.id || e.to === node.id);
    connList.innerHTML = "";
    if (related.length === 0) {
      connList.innerHTML = `<span class="mono-label muted">NO CONNECTIONS</span>`;
    } else {
      related.forEach((edge) => {
        const isOut = edge.from === node.id;
        const otherId = isOut ? edge.to : edge.from;
        const row = document.createElement("div");
        row.className = "conn-row";
        row.innerHTML = `
          <span>${isOut ? `${edge.fromPort} → ${otherId}:${edge.toPort}` : `${otherId}:${edge.fromPort} → ${edge.toPort}`}</span>
          <button class="conn-del" type="button" aria-label="Remove connection">×</button>
        `;
        row.querySelector(".conn-del").addEventListener("click", () => {
          pushUndo();
          state.edges = state.edges.filter((e) => e.id !== edge.id);
          saveGraph();
          renderEdges();
          updateStats();
          syncInspector();
        });
        connList.appendChild(row);
      });
    }
  }

  function addEdge(fromId, fromPort, toId, toPort) {
    if (!fromId || !toId || fromId === toId) return;
    const exists = state.edges.some(
      (e) => e.from === fromId && e.fromPort === fromPort && e.to === toId && e.toPort === toPort
    );
    if (exists) return;
    pushUndo();
    state.edges.push({
      id: `E-${Date.now()}-${Math.floor(Math.random() * 100)}`,
      from: fromId,
      fromPort,
      to: toId,
      toPort,
      label: ""
    });
    saveGraph();
    renderEdges();
    updateStats();
    syncInspector();
  }

  function renderNodes() {
    nodesLayer.innerHTML = "";
    state.nodes.forEach((node) => {
      const box = document.createElement("div");
      box.className = "node-box";
      if (selectedIds.has(node.id)) box.classList.add("is-selected");
      if (connectSource?.nodeId === node.id) box.classList.add("is-connect-source");
      box.dataset.nodeId = node.id;
      box.style.left = `${node.x}px`;
      box.style.top = `${node.y}px`;

      const inRows = node.inputs
        .map(
          (p) => `
          <div class="port-row">
            <div class="port port-in${connectSource ? "" : ""}" data-port="in" data-port-id="${p.id}" title="Input: ${escapeHtml(p.label)}"></div>
            <span>${escapeHtml(p.label)}</span>
          </div>`
        )
        .join("");

      const outRows = node.outputs
        .map(
          (p) => `
          <div class="port-row">
            <span>${escapeHtml(p.label)}</span>
            <div class="port port-out${connectSource?.nodeId === node.id && connectSource?.portId === p.id ? " is-active-port" : ""}" data-port="out" data-port-id="${p.id}" title="Output: ${escapeHtml(p.label)}"></div>
          </div>`
        )
        .join("");

      box.innerHTML = `
        <div class="node-header">
          <span class="node-type-badge mono-label">
            <span class="type-dot" data-type="${node.type}"></span>
            <span>${node.id} · ${node.type}</span>
          </span>
          <button class="node-del" type="button" aria-label="Delete node ${node.id}">×</button>
        </div>
        <div class="node-body">
          <div class="node-title">${escapeHtml(node.title)}</div>
          <div class="node-note">${escapeHtml(node.note)}</div>
        </div>
        ${
          node.inputs.length || node.outputs.length
            ? `<div class="node-ports">
                <div class="port-col port-col-in">${inRows}</div>
                <div class="port-col port-col-out">${outRows}</div>
              </div>`
            : ""
        }
      `;

      // Node selection (Shift+Click for multi-select)
      box.addEventListener("pointerdown", (e) => {
        if (e.target.closest(".port") || e.target.closest(".node-del")) return;
        selectedEdgeId = null;
        if (e.shiftKey) {
          if (selectedIds.has(node.id)) selectedIds.delete(node.id);
          else selectedIds.add(node.id);
          renderNodes();
          return;
        }
        if (!selectedIds.has(node.id)) {
          selectedIds = new Set([node.id]);
          nodesLayer.querySelectorAll(".node-box").forEach((el) => {
            el.classList.toggle("is-selected", selectedIds.has(el.dataset.nodeId));
          });
          renderEdges();
          syncInspector();
        }
      });

      box.querySelector(".node-del").addEventListener("click", (e) => {
        e.stopPropagation();
        deleteNodes([node.id]);
      });

      // Drag node (and all selected nodes if part of multi-selection)
      const header = box.querySelector(".node-header");
      header.addEventListener("pointerdown", (e) => {
        if (e.target.closest(".node-del")) return;
        e.preventDefault();
        selectedEdgeId = null;
        if (!e.shiftKey && !selectedIds.has(node.id)) {
          selectedIds = new Set([node.id]);
          nodesLayer.querySelectorAll(".node-box").forEach((el) => {
            el.classList.toggle("is-selected", selectedIds.has(el.dataset.nodeId));
          });
          syncInspector();
        }

        const movingNodes = state.nodes.filter((n) => selectedIds.has(n.id));
        const origins = new Map(movingNodes.map((n) => [n.id, { x: n.x, y: n.y }]));
        const startX = e.clientX;
        const startY = e.clientY;
        let moved = false;

        function onMove(ev) {
          const dx = (ev.clientX - startX) / zoom;
          const dy = (ev.clientY - startY) / zoom;
          if (!moved && (Math.abs(dx) > 2 || Math.abs(dy) > 2)) {
            pushUndo();
            moved = true;
          }
          movingNodes.forEach((n) => {
            const orig = origins.get(n.id);
            n.x = Math.max(14, snapCoord(orig.x + dx));
            n.y = Math.max(14, snapCoord(orig.y + dy));
            const el = nodesLayer.querySelector(`[data-node-id="${n.id}"]`);
            if (el) {
              el.style.left = `${n.x}px`;
              el.style.top = `${n.y}px`;
            }
          });
          renderEdges();
          if (selectedIds.size === 1 && selectedIds.has(node.id)) {
            propX.textContent = `X: ${Math.round(node.x)}`;
            propY.textContent = `Y: ${Math.round(node.y)}`;
          }
        }

        function onUp() {
          window.removeEventListener("pointermove", onMove);
          window.removeEventListener("pointerup", onUp);
          if (moved) saveGraph();
        }

        window.addEventListener("pointermove", onMove);
        window.addEventListener("pointerup", onUp);
      });

      // Output Port: drag wire OR click in connectMode
      box.querySelectorAll(".port-out").forEach((outPort) => {
        outPort.addEventListener("pointerdown", (e) => {
          e.stopPropagation();
          e.preventDefault();
          const fromPortId = outPort.dataset.portId;

          if (connectMode) {
            connectSource = { nodeId: node.id, portId: fromPortId };
            renderNodes();
            return;
          }

          const origin = getPortCoords(node.id, "out", fromPortId);
          const stageRect = canvasStage.getBoundingClientRect();
          draftEdge.hidden = false;
          let hoveredBox = null;

          function clearHover() {
            if (hoveredBox) {
              hoveredBox.classList.remove("is-drop-target");
              hoveredBox = null;
            }
          }

          function onMove(ev) {
            const mx = (ev.clientX - stageRect.left) / zoom;
            const my = (ev.clientY - stageRect.top) / zoom;
            draftEdge.setAttribute("d", wirePath(origin.x, origin.y, mx, my));

            const el = document.elementFromPoint(ev.clientX, ev.clientY);
            const candidate = el ? el.closest(".node-box") : null;
            if (candidate && candidate.dataset.nodeId !== node.id) {
              if (hoveredBox !== candidate) {
                clearHover();
                hoveredBox = candidate;
                hoveredBox.classList.add("is-drop-target");
              }
            } else {
              clearHover();
            }
          }

          function onUp(ev) {
            window.removeEventListener("pointermove", onMove);
            window.removeEventListener("pointerup", onUp);
            draftEdge.hidden = true;
            draftEdge.setAttribute("d", "");
            clearHover();

            const target = document.elementFromPoint(ev.clientX, ev.clientY);
            const inPort = target ? target.closest(".port-in") : null;
            const targetBox = target ? target.closest(".node-box") : null;
            if (targetBox && targetBox.dataset.nodeId !== node.id) {
              const targetNode = state.nodes.find((n) => n.id === targetBox.dataset.nodeId);
              const toPortId = inPort?.dataset.portId || targetNode?.inputs[0]?.id;
              if (toPortId) {
                addEdge(node.id, fromPortId, targetBox.dataset.nodeId, toPortId);
              }
            }
          }

          window.addEventListener("pointermove", onMove);
          window.addEventListener("pointerup", onUp);
        });
      });

      // Input Port: click in connectMode
      box.querySelectorAll(".port-in").forEach((inPort) => {
        inPort.addEventListener("pointerdown", (e) => {
          if (!connectMode || !connectSource) return;
          e.stopPropagation();
          addEdge(connectSource.nodeId, connectSource.portId, node.id, inPort.dataset.portId);
          connectSource = null;
          renderNodes();
        });
      });

      nodesLayer.appendChild(box);
    });

    renderEdges();
    updateStats();
    syncInspector();
  }

  // MARQUEE SELECTION ON EMPTY CANVAS
  canvasWrap.addEventListener("pointerdown", (e) => {
    if (e.target !== canvasWrap && e.target !== canvasStage && e.target !== nodesLayer) return;
    selectedEdgeId = null;
    const stageRect = canvasStage.getBoundingClientRect();
    const startX = (e.clientX - stageRect.left) / zoom;
    const startY = (e.clientY - stageRect.top) / zoom;
    let dragging = false;

    function onMove(ev) {
      const curX = (ev.clientX - stageRect.left) / zoom;
      const curY = (ev.clientY - stageRect.top) / zoom;
      if (!dragging && (Math.abs(curX - startX) > 4 || Math.abs(curY - startY) > 4)) {
        dragging = true;
        marqueeBox.hidden = false;
      }
      if (!dragging) return;
      const left = Math.min(startX, curX);
      const top = Math.min(startY, curY);
      const width = Math.abs(curX - startX);
      const height = Math.abs(curY - startY);
      marqueeBox.style.left = `${left}px`;
      marqueeBox.style.top = `${top}px`;
      marqueeBox.style.width = `${width}px`;
      marqueeBox.style.height = `${height}px`;

      selectedIds.clear();
      state.nodes.forEach((n) => {
        const el = nodesLayer.querySelector(`[data-node-id="${n.id}"]`);
        const w = el ? el.offsetWidth : 224;
        const h = el ? el.offsetHeight : 120;
        const intersects = n.x < left + width && n.x + w > left && n.y < top + height && n.y + h > top;
        if (intersects) selectedIds.add(n.id);
      });
      nodesLayer.querySelectorAll(".node-box").forEach((el) => {
        el.classList.toggle("is-selected", selectedIds.has(el.dataset.nodeId));
      });
    }

    function onUp() {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      marqueeBox.hidden = true;
      if (!dragging && !e.shiftKey) {
        selectedIds.clear();
        nodesLayer.querySelectorAll(".node-box").forEach((el) => el.classList.remove("is-selected"));
      }
      renderEdges();
      syncInspector();
    }

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  });

  function deleteNodes(ids) {
    const idSet = new Set(ids);
    pushUndo();
    state.nodes = state.nodes.filter((n) => !idSet.has(n.id));
    state.edges = state.edges.filter((e) => !idSet.has(e.from) && !idSet.has(e.to));
    idSet.forEach((id) => selectedIds.delete(id));
    if (selectedIds.size === 0 && state.nodes[0]) selectedIds.add(state.nodes[0].id);
    if (connectSource && idSet.has(connectSource.nodeId)) connectSource = null;
    saveGraph();
    renderNodes();
  }

  function duplicateSelected() {
    if (selectedIds.size !== 1) return;
    const orig = state.nodes.find((n) => selectedIds.has(n.id));
    if (!orig) return;
    pushUndo();
    const num = state.nextNum++;
    const newId = `N-${String(num).padStart(2, "0")}`;
    state.nodes.push({
      id: newId,
      title: orig.title,
      type: orig.type,
      note: orig.note,
      x: snapCoord(orig.x + GRID_SIZE * 2),
      y: snapCoord(orig.y + GRID_SIZE * 2),
      inputs: structuredClone(orig.inputs),
      outputs: structuredClone(orig.outputs)
    });
    selectedIds = new Set([newId]);
    saveGraph();
    renderNodes();
  }

  function adjustPortCount(kind, delta) {
    if (selectedIds.size !== 1) return;
    const node = state.nodes.find((n) => selectedIds.has(n.id));
    if (!node) return;
    const list = kind === "in" ? node.inputs : node.outputs;
    const nextLen = Math.min(6, Math.max(0, list.length + delta));
    if (nextLen === list.length) return;
    pushUndo();
    if (delta > 0) {
      const idx = list.length;
      list.push({
        id: `${kind}-${idx}`,
        label: `${kind === "in" ? "IN" : "OUT"} ${idx + 1}`
      });
    } else {
      const removed = list.pop();
      state.edges = state.edges.filter((e) =>
        kind === "in"
          ? !(e.to === node.id && e.toPort === removed.id)
          : !(e.from === node.id && e.fromPort === removed.id)
      );
    }
    saveGraph();
    renderNodes();
  }

  function autoLayout() {
    if (state.nodes.length === 0) return;
    pushUndo();
    const inDeg = new Map(state.nodes.map((n) => [n.id, 0]));
    const adj = new Map(state.nodes.map((n) => [n.id, []]));
    state.edges.forEach((e) => {
      if (inDeg.has(e.to) && adj.has(e.from)) {
        inDeg.set(e.to, inDeg.get(e.to) + 1);
        adj.get(e.from).push(e.to);
      }
    });

    const level = new Map();
    const queue = [];
    inDeg.forEach((deg, id) => {
      if (deg === 0) {
        level.set(id, 0);
        queue.push(id);
      }
    });

    while (queue.length > 0) {
      const curr = queue.shift();
      const lvl = level.get(curr);
      adj.get(curr).forEach((next) => {
        level.set(next, Math.max(level.get(next) ?? 0, lvl + 1));
        inDeg.set(next, inDeg.get(next) - 1);
        if (inDeg.get(next) === 0) queue.push(next);
      });
    }
    state.nodes.forEach((n) => {
      if (!level.has(n.id)) level.set(n.id, 0);
    });

    const cols = new Map();
    state.nodes.forEach((n) => {
      const col = level.get(n.id);
      if (!cols.has(col)) cols.set(col, []);
      cols.get(col).push(n);
    });

    cols.forEach((nodesInCol, colIdx) => {
      nodesInCol.forEach((n, rowIdx) => {
        n.x = 56 + colIdx * 280;
        n.y = 84 + rowIdx * 168;
      });
    });

    saveGraph();
    renderNodes();
  }

  function exportSvg() {
    const cs = getComputedStyle(document.documentElement);
    const bg = cs.getPropertyValue("--bg").trim();
    const ink = cs.getPropertyValue("--ink").trim();
    const muted = cs.getPropertyValue("--muted").trim();
    const line = cs.getPropertyValue("--line").trim();
    const accent = cs.getPropertyValue("--accent").trim();

    const maxX = state.nodes.reduce((m, n) => Math.max(m, n.x + 280), 800);
    const maxY = state.nodes.reduce((m, n) => Math.max(m, n.y + 220), 500);

    const edgesSvg = state.edges
      .map((edge) => {
        const f = getPortCoords(edge.from, "out", edge.fromPort);
        const t = getPortCoords(edge.to, "in", edge.toPort);
        const d = wirePath(f.x, f.y, t.x, t.y);
        const lbl = edge.label
          ? `<rect x="${(f.x + t.x) / 2 - 24}" y="${(f.y + t.y) / 2 - 10}" width="48" height="18" fill="${bg}" stroke="${line}"/><text x="${(f.x + t.x) / 2}" y="${(f.y + t.y) / 2 + 3}" text-anchor="middle" font-family="monospace" font-size="10" fill="${ink}">${escapeHtml(edge.label)}</text>`
          : "";
        return `<path d="${d}" fill="none" stroke="${ink}" stroke-width="1.75" marker-end="url(#exp-arrow)"/>${lbl}`;
      })
      .join("");

    const nodesSvg = state.nodes
      .map((n) => {
        const el = nodesLayer.querySelector(`[data-node-id="${n.id}"]`);
        const w = el ? el.offsetWidth : 224;
        const h = el ? el.offsetHeight : 120;
        return `
          <g transform="translate(${n.x},${n.y})">
            <rect width="${w}" height="${h}" fill="${bg}" stroke="${ink}" stroke-width="1.2"/>
            <line x1="0" y1="28" x2="${w}" y2="28" stroke="${line}"/>
            <text x="10" y="18" font-family="monospace" font-size="10" fill="${muted}">${escapeHtml(n.id)} · ${escapeHtml(n.type)}</text>
            <text x="12" y="50" font-family="sans-serif" font-weight="600" font-size="14" fill="${ink}">${escapeHtml(n.title)}</text>
            <text x="12" y="68" font-family="sans-serif" font-size="11" fill="${muted}">${escapeHtml(n.note)}</text>
          </g>`;
      })
      .join("");

    const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${maxX}" height="${maxY}" viewBox="0 0 ${maxX} ${maxY}">
  <defs>
    <marker id="exp-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="${ink}"/>
    </marker>
  </defs>
  <rect width="100%" height="100%" fill="${bg}"/>
  <rect x="0.5" y="0.5" width="${maxX - 1}" height="${maxY - 1}" fill="none" stroke="${accent}" stroke-opacity="0.25"/>
  ${edgesSvg}
  ${nodesSvg}
</svg>`;

    const blob = new Blob([svg], { type: "image/svg+xml" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "nodebox-diagram.svg";
    a.click();
    URL.revokeObjectURL(url);
  }

  function escapeHtml(str) {
    return String(str)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");
  }

  function stopFlow() {
    if (flowTimer) {
      clearInterval(flowTimer);
      flowTimer = null;
    }
    runFlowBtn.classList.remove("is-active");
    runFlowBtn.textContent = "▶ RUN FLOW";
    nodesLayer.querySelectorAll(".node-box").forEach((el) => el.classList.remove("is-flowing"));
    edgesLayer.querySelectorAll(".edge-path").forEach((el) => el.classList.remove("is-flowing"));
  }

  function runFlow() {
    if (flowTimer) {
      stopFlow();
      return;
    }
    if (state.nodes.length === 0) return;

    // Build topological wave layers
    const inDeg = new Map(state.nodes.map((n) => [n.id, 0]));
    const adj = new Map(state.nodes.map((n) => [n.id, []]));
    state.edges.forEach((e) => {
      if (inDeg.has(e.to) && adj.has(e.from)) {
        inDeg.set(e.to, inDeg.get(e.to) + 1);
        adj.get(e.from).push(e.to);
      }
    });

    const waves = [];
    let frontier = state.nodes.filter((n) => inDeg.get(n.id) === 0).map((n) => n.id);
    if (frontier.length === 0) frontier = [state.nodes[0].id];
    const visited = new Set(frontier);

    while (frontier.length > 0) {
      waves.push(frontier);
      const next = [];
      frontier.forEach((id) => {
        (adj.get(id) || []).forEach((t) => {
          if (!visited.has(t)) {
            visited.add(t);
            next.push(t);
          }
        });
      });
      frontier = next;
    }

    runFlowBtn.classList.add("is-active");
    runFlowBtn.textContent = "■ STOP FLOW";
    let step = 0;

    function tick() {
      nodesLayer.querySelectorAll(".node-box").forEach((el) => el.classList.remove("is-flowing"));
      edgesLayer.querySelectorAll(".edge-path").forEach((el) => el.classList.remove("is-flowing"));
      const activeIds = new Set(waves[step % waves.length]);
      activeIds.forEach((id) => {
        nodesLayer.querySelector(`[data-node-id="${id}"]`)?.classList.add("is-flowing");
        state.edges
          .filter((e) => e.from === id)
          .forEach((e) => {
            edgesLayer.querySelector(`[data-edge-id="${e.id}"]`)?.classList.add("is-flowing");
          });
      });
      step += 1;
    }

    tick();
    flowTimer = setInterval(tick, 650);
  }

  // TOOLBAR LISTENERS
  addFrameBtn.addEventListener("click", () => {
    pushUndo();
    if (!Array.isArray(state.frames)) state.frames = [];
    const id = `F-${String(state.frames.length + 1).padStart(2, "0")}`;
    state.frames.push({
      id,
      title: `GROUP ${state.frames.length + 1}`,
      x: 56,
      y: 56,
      w: 392,
      h: 280
    });
    selectedFrameId = id;
    selectedEdgeId = null;
    selectedIds.clear();
    saveGraph();
    renderFrames();
    renderNodes();
  });

  runFlowBtn.addEventListener("click", runFlow);

  templateSelect.addEventListener("change", (e) => {
    const key = e.target.value;
    if (!key || !TEMPLATES[key]) return;
    stopFlow();
    pushUndo();
    state = structuredClone(TEMPLATES[key]);
    selectedEdgeId = null;
    selectedFrameId = null;
    selectedIds = new Set(state.nodes[0] ? [state.nodes[0].id] : []);
    connectSource = null;
    saveGraph();
    renderFrames();
    renderNodes();
    templateSelect.value = "";
  });

  addNodeBtn.addEventListener("click", () => {
    pushUndo();
    const num = state.nextNum++;
    const id = `N-${String(num).padStart(2, "0")}`;
    const offset = (state.nodes.length % 5) * GRID_SIZE;
    state.nodes.push({
      id,
      title: `Node ${num}`,
      type: "PROCESS",
      note: "Configure in inspector",
      x: snapCoord(112 + offset),
      y: snapCoord(252 + offset),
      inputs: [{ id: "in-0", label: "IN 1" }],
      outputs: [{ id: "out-0", label: "OUT 1" }]
    });
    selectedEdgeId = null;
    selectedIds = new Set([id]);
    saveGraph();
    renderNodes();
  });

  connectModeBtn.addEventListener("click", () => {
    connectMode = !connectMode;
    connectSource = null;
    connectModeBtn.classList.toggle("is-active", connectMode);
    connectModeBtn.setAttribute("aria-pressed", String(connectMode));
    connectModeBtn.textContent = connectMode ? "CONNECT: ON" : "CONNECT: OFF";
    renderNodes();
  });

  snapBtn.addEventListener("click", () => {
    snapEnabled = !snapEnabled;
    snapBtn.classList.toggle("is-active", snapEnabled);
    snapBtn.setAttribute("aria-pressed", String(snapEnabled));
    snapBtn.textContent = snapEnabled ? "SNAP: ON" : "SNAP: OFF";
  });

  wireStyleBtn.addEventListener("click", () => {
    wireStyle = wireStyle === "curve" ? "step" : "curve";
    wireStyleBtn.textContent = wireStyle === "curve" ? "WIRE: CURVE" : "WIRE: STEP";
    renderEdges();
  });

  autoLayoutBtn.addEventListener("click", autoLayout);
  undoBtn.addEventListener("click", undo);
  exportSvgBtn.addEventListener("click", exportSvg);

  exportBtn.addEventListener("click", () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "nodebox-graph.json";
    a.click();
    URL.revokeObjectURL(url);
  });

  importBtn.addEventListener("click", () => importFile.click());
  importFile.addEventListener("change", async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      if (Array.isArray(parsed.nodes) && Array.isArray(parsed.edges)) {
        pushUndo();
        state = normalizeGraph(parsed);
        selectedEdgeId = null;
        selectedIds = new Set(state.nodes[0] ? [state.nodes[0].id] : []);
        saveGraph();
        renderFrames();
        renderNodes();
      }
    } catch {
      // Ignore invalid JSON
    } finally {
      importFile.value = "";
    }
  });

  clearBtn.addEventListener("click", () => {
    stopFlow();
    pushUndo();
    state = { nextNum: 1, nodes: [], edges: [], frames: [] };
    selectedEdgeId = null;
    selectedFrameId = null;
    selectedIds.clear();
    connectSource = null;
    saveGraph();
    renderFrames();
    renderNodes();
  });

  // ZOOM
  zoomOutBtn.addEventListener("click", () => setZoom(zoom - 0.1));
  zoomInBtn.addEventListener("click", () => setZoom(zoom + 0.1));
  zoomResetBtn.addEventListener("click", () => setZoom(1));
  canvasWrap.addEventListener(
    "wheel",
    (e) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        setZoom(zoom + (e.deltaY < 0 ? 0.1 : -0.1));
      }
    },
    { passive: false }
  );

  // INSPECTOR LISTENERS
  [propTitle, propType, propNote].forEach((input) => {
    input.addEventListener("input", () => {
      if (selectedIds.size !== 1) return;
      const node = state.nodes.find((n) => selectedIds.has(n.id));
      if (!node) return;
      node.title = propTitle.value || "Untitled";
      node.type = propType.value;
      node.note = propNote.value;
      saveGraph();
      renderNodes();
    });
  });

  inDecBtn.addEventListener("click", () => adjustPortCount("in", -1));
  inIncBtn.addEventListener("click", () => adjustPortCount("in", 1));
  outDecBtn.addEventListener("click", () => adjustPortCount("out", -1));
  outIncBtn.addEventListener("click", () => adjustPortCount("out", 1));

  duplicateNodeBtn.addEventListener("click", duplicateSelected);
  deleteNodeBtn.addEventListener("click", () => {
    if (selectedIds.size > 0) deleteNodes([...selectedIds]);
  });
  deleteMultiBtn.addEventListener("click", () => {
    if (selectedIds.size > 0) deleteNodes([...selectedIds]);
  });

  edgeLabelInput.addEventListener("input", () => {
    const edge = state.edges.find((e) => e.id === selectedEdgeId);
    if (!edge) return;
    edge.label = edgeLabelInput.value;
    saveGraph();
    renderEdges();
  });

  deleteEdgeBtn.addEventListener("click", () => {
    if (!selectedEdgeId) return;
    pushUndo();
    state.edges = state.edges.filter((e) => e.id !== selectedEdgeId);
    selectedEdgeId = null;
    saveGraph();
    renderEdges();
    updateStats();
    syncInspector();
  });

  frameTitleInput.addEventListener("input", () => {
    const frame = (state.frames || []).find((f) => f.id === selectedFrameId);
    if (!frame) return;
    frame.title = frameTitleInput.value || "GROUP";
    saveGraph();
    renderFrames();
  });

  deleteFrameBtn.addEventListener("click", () => {
    if (!selectedFrameId) return;
    pushUndo();
    state.frames = (state.frames || []).filter((f) => f.id !== selectedFrameId);
    selectedFrameId = null;
    saveGraph();
    renderFrames();
    syncInspector();
  });

  // KEYBOARD SHORTCUTS
  document.addEventListener("keydown", (e) => {
    const activeTag = document.activeElement?.tagName;
    const isEditing = activeTag === "INPUT" || activeTag === "TEXTAREA" || activeTag === "SELECT";

    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z" && !isEditing) {
      e.preventDefault();
      undo();
      return;
    }

    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "d" && !isEditing) {
      e.preventDefault();
      duplicateSelected();
      return;
    }

    if (e.key === "Escape" && connectMode) {
      connectMode = false;
      connectSource = null;
      connectModeBtn.classList.remove("is-active");
      connectModeBtn.setAttribute("aria-pressed", "false");
      connectModeBtn.textContent = "CONNECT: OFF";
      renderNodes();
      return;
    }

    if ((e.key === "Delete" || e.key === "Backspace") && !isEditing) {
      if (selectedEdgeId) {
        e.preventDefault();
        deleteEdgeBtn.click();
      } else if (selectedFrameId) {
        e.preventDefault();
        deleteFrameBtn.click();
      } else if (selectedIds.size > 0) {
        e.preventDefault();
        deleteNodes([...selectedIds]);
      }
    }
  });

  function toggleWalkthrough(forceOpen) {
    const open = forceOpen !== undefined ? forceOpen : walkthroughPanel.hidden;
    walkthroughPanel.hidden = !open;
    walkthroughBtn.classList.toggle("is-active", open);
    walkthroughBtn.setAttribute("aria-expanded", String(open));
    if (!open) {
      activeStepIdx = -1;
      nodesLayer.querySelectorAll(".node-box").forEach((el) => el.classList.remove("is-flowing"));
    }
  }

  function highlightStep(idx) {
    const steps = state.walkthrough?.steps || [];
    if (steps.length === 0) {
      activeStepIdx = -1;
      return;
    }
    activeStepIdx = (idx + steps.length) % steps.length;
    const step = steps[activeStepIdx];
    const targetIds = new Set(Array.isArray(step.nodeIds) ? step.nodeIds : []);
    nodesLayer.querySelectorAll(".node-box").forEach((el) => {
      el.classList.toggle("is-flowing", targetIds.has(el.dataset.nodeId));
    });
    renderWalkthrough();
    const activeEl = walkthroughBody.querySelector(".wt-step.is-active");
    activeEl?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }

  function renderWalkthrough() {
    const wt = state.walkthrough || { title: "SYSTEM WALKTHROUGH", steps: [] };
    const steps = wt.steps || [];
    walkthroughHeading.textContent = wt.title || "SYSTEM WALKTHROUGH";
    walkthroughCount.textContent = `${String(steps.length).padStart(2, "0")} STEPS`;
    walkthroughBody.innerHTML = "";

    if (steps.length === 0) {
      walkthroughBody.innerHTML = `<p class="mono-label muted">NO STEPS YET. ASK THE AGENT TO WRITE A STEP-BY-STEP WALKTHROUGH OR CLICK + TO ADD ONE.</p>`;
      return;
    }

    steps.forEach((step, idx) => {
      const card = document.createElement("div");
      card.className = `wt-step${idx === activeStepIdx ? " is-active" : ""}`;
      const nodeChips = (step.nodeIds || [])
        .map((id) => `<span class="wt-node-chip">${escapeHtml(id)}</span>`)
        .join("");
      card.innerHTML = `
        <div class="wt-step-top">
          <span class="wt-step-title">${escapeHtml(step.title || `Step ${idx + 1}`)}</span>
          <button class="node-del" type="button" aria-label="Delete step">×</button>
        </div>
        <p class="wt-step-detail">${escapeHtml(step.detail || "")}</p>
        ${nodeChips ? `<div class="wt-nodes">${nodeChips}</div>` : ""}
      `;
      card.querySelector(".node-del").addEventListener("click", (e) => {
        e.stopPropagation();
        steps.splice(idx, 1);
        if (activeStepIdx >= steps.length) activeStepIdx = steps.length - 1;
        saveGraph();
        renderWalkthrough();
      });
      card.addEventListener("click", () => highlightStep(idx));
      walkthroughBody.appendChild(card);
    });
  }

  walkthroughBtn.addEventListener("click", () => toggleWalkthrough());
  wtCloseBtn.addEventListener("click", () => toggleWalkthrough(false));
  wtPrevBtn.addEventListener("click", () => highlightStep(activeStepIdx <= 0 ? 0 : activeStepIdx - 1));
  wtNextBtn.addEventListener("click", () => highlightStep(activeStepIdx + 1));
  wtAddBtn.addEventListener("click", () => {
    if (!state.walkthrough) state.walkthrough = { title: "SYSTEM WALKTHROUGH", steps: [] };
    const n = state.walkthrough.steps.length + 1;
    const nodeIds = selectedIds.size > 0 ? [...selectedIds] : [];
    state.walkthrough.steps.push({
      title: `${n}. ${nodeIds.length ? state.nodes.find((x) => x.id === nodeIds[0])?.title || "Stage" : "Stage"}`,
      detail: "Describe what happens at this stage of the system.",
      nodeIds
    });
    saveGraph();
    renderWalkthrough();
    highlightStep(n - 1);
  });

  function initMcpBridge() {
    if (typeof EventSource === "undefined" || location.protocol === "file:") return;
    const es = new EventSource("/events");
    es.addEventListener("connected", () => {
      mcpConnected = true;
      mcpStatus.textContent = "MCP: LIVE";
      mcpStatus.style.color = "var(--accent)";
      saveGraph(true);
    });
    es.addEventListener("graph_sync", (e) => {
      try {
        const next = normalizeGraph(JSON.parse(e.data));
        state = next;
        selectedEdgeId = null;
        selectedFrameId = null;
        selectedIds = new Set(state.nodes[0] ? [state.nodes[0].id] : []);
        saveGraph(false);
        renderFrames();
        renderNodes();
        renderWalkthrough();
        if (state.walkthrough?.steps?.length > 0 && e.data.includes('"walkthrough"')) {
          // Keep walkthrough updated
        }
      } catch {
        // Ignore malformed sync
      }
    });
    es.addEventListener("command", (e) => {
      try {
        const cmd = JSON.parse(e.data);
        if (cmd.type === "auto_layout") {
          autoLayout();
        } else if (cmd.type === "run_flow") {
          if (cmd.action === "stop") stopFlow();
          else if (!flowTimer) runFlow();
        } else if (cmd.type === "wire_style" && (cmd.style === "curve" || cmd.style === "step")) {
          wireStyle = cmd.style;
          wireStyleBtn.textContent = wireStyle === "curve" ? "WIRE: CURVE" : "WIRE: STEP";
          renderEdges();
        } else if (cmd.type === "open_walkthrough") {
          renderWalkthrough();
          toggleWalkthrough(true);
        }
      } catch {
        // Ignore malformed command
      }
    });
    es.onerror = () => {
      mcpConnected = false;
      mcpStatus.textContent = "MCP: LOCAL";
      mcpStatus.style.color = "";
    };
  }

  updateUndoBtn();
  renderFrames();
  renderNodes();
  renderWalkthrough();
  initMcpBridge();
  window.addEventListener("resize", renderEdges);
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(renderEdges);
  }
})();
