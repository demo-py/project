class GraphVisualizer {
  constructor() {
    this.canvas = document.getElementById("graph-canvas");
    if (!this.canvas) {
        console.error("Canvas element #graph-canvas not found!");
        return;
    }
    this.ctx = this.canvas.getContext("2d");

    this.graph = { vertices: [], edges: [] };
    this.positions = {};
    this.nodeRadius = 30;
    this.isDirected = true;
    this.draggingNode = null;
    this.draggingEdge = null;
    this.dragOffset = { x: 0, y: 0 };
    this.isPointerDown = false;
    this.currentAlgorithm = "ford-fulkerson";
    this.isRunning = false;
    this.isPaused = false;
    this.animationSpeed = 1000;
    this.steps = [];
    this.currentStep = 0;
    this.showResidual = false;

    this.initCanvas();
    this.bindEvents();
    this.bindDragEvents();

    this.log("System initialized and ready");
    
    // Tự động load dữ liệu từ input nếu có sẵn khi tải trang
    this.loadGraphFromInputs();
    
    this.isDirected = true;
    this.algorithmsForceDirected = ["ford-fulkerson"];

    this.algorithmsForceUndirected = [
      "kruskal",
      "prim",
      "fleury",
      "hierholzer",
    ];

    this.algoIntroText = {
      bfs: `<b>BFS – Breadth First Search</b><br>Duyệt theo chiều rộng, dùng queue.`,
      dfs: `<b>DFS – Depth First Search</b><br>Duyệt theo chiều sâu, dùng stack/đệ quy.`,
      dijkstra: `<b>Dijkstra – Shortest Path Algorithm</b><br>
             Tìm đường đi ngắn nhất từ một đỉnh nguồn đến tất cả các đỉnh khác 
             trong đồ thị có trọng số không âm. Dùng ưu tiên (Priority Queue) 
             để luôn chọn đỉnh có khoảng cách nhỏ nhất chưa duyệt.`,
      kruskal: `<b>Kruskal – Minimum Spanning Tree (MST)</b><br>
Xây dựng cây khung nhỏ nhất bằng cách chọn các cạnh có trọng số nhỏ nhất theo thứ tự tăng dần,
đảm bảo không tạo chu trình.`,

      prim: `<b>Prim – Minimum Spanning Tree (MST)</b><br>
Bắt đầu từ một đỉnh bất kỳ, mỗi bước chọn cạnh có trọng số nhỏ nhất nối tập đỉnh đã chọn
với một đỉnh chưa được chọn.`,

      "ford-fulkerson": `<b>Ford–Fulkerson – Maximum Flow</b><br>
Tìm luồng cực đại bằng cách liên tục tìm đường tăng (augmenting path) trong mạng dư
và tăng luồng cho đến khi không còn đường tăng.`,

      fleury: `<b>Fleury – Euler Path</b><br>
Tìm đường đi Euler bằng cách lần lượt chọn cạnh không phải là cầu (bridge) nếu có thể,
đảm bảo không làm đồ thị bị tách rời.`,

      hierholzer: `<b>Hierholzer – Euler Circuit</b><br>
Tìm chu trình Euler bằng cách xây dựng các chu trình con và ghép chúng lại
thành một chu trình Euler hoàn chỉnh.`,
    };
  }

  // --- CẬP NHẬT: QUẢN LÝ HIỂN THỊ INPUT CHO TỪNG THUẬT TOÁN ---
  updateUIForAlgorithm() {
    const dirToggle = document.getElementById("directed-toggle");
    
    // Các hộp input trong HTML
    const startBox = document.getElementById("start-box");      // Start Node (BFS, DFS, Dijkstra, Prim)
    const targetBox = document.getElementById("target-box");    // End/Sink Node (BFS, DFS, Ford-Fulkerson)
    const flowBox = document.getElementById("flow-specific");   // Source Node (Ford-Fulkerson)

    // 1. Quản lý hiển thị ô "Đỉnh Bắt Đầu"
    if (startBox) {
      const needStart = ["bfs", "dfs", "dijkstra", "prim"];
      startBox.style.display = needStart.includes(this.currentAlgorithm) ? "block" : "none";
    }

    // 2. Quản lý hiển thị ô "Đỉnh Đích" (Target/Sink)
    if (targetBox) {
      // Các thuật toán cần điểm đích (Ford-Fulkerson bắt buộc, BFS/DFS tùy chọn)
      const needEnd = ["bfs", "dfs", "ford-fulkerson"];
      targetBox.style.display = needEnd.includes(this.currentAlgorithm) ? "block" : "none";
      
      // Đổi placeholder cho phù hợp ngữ cảnh
      const input = targetBox.querySelector("input");
      if (input) {
          if (this.currentAlgorithm === "ford-fulkerson") {
              input.placeholder = "Nhập đỉnh thu (Sink)...";
          } else {
              input.placeholder = "Nhập đỉnh đích (Tùy chọn)...";
          }
      }
    }

    // 3. Quản lý hiển thị ô "Nguồn" (Source) riêng cho Max Flow
    if (flowBox) {
      flowBox.style.display = (this.currentAlgorithm === "ford-fulkerson") ? "block" : "none";
    }

    // 4. Xử lý Toggle Có hướng / Vô hướng
    if (dirToggle) {
        if (this.algorithmsForceDirected.includes(this.currentAlgorithm)) {
          dirToggle.checked = true;
          dirToggle.disabled = true;
          this.isDirected = true;
        } else if (this.algorithmsForceUndirected.includes(this.currentAlgorithm)) {
          dirToggle.checked = false;
          dirToggle.disabled = true;
          this.isDirected = false;
        } else {
          dirToggle.disabled = false;
          // Giữ nguyên trạng thái do người dùng chọn
          this.isDirected = dirToggle.checked;
        }
    }
  }
  
  updateAlgorithmIntro() {
    const introDiv = document.getElementById("algo-intro");
    if (!introDiv) return;

    if (this.algoIntroText[this.currentAlgorithm]) {
      introDiv.innerHTML = this.algoIntroText[this.currentAlgorithm];
    } else {
      introDiv.innerHTML = "<p>Chưa có mô tả cho thuật toán này.</p>";
    }
  }

  reconstructPath(predecessors, start, target) {
    const path = [];
    let current = target;

    if (!predecessors[current] && current !== start) return [];

    while (current !== null) {
      path.push(current);
      if (current === start) break;
      current = predecessors[current];
    }

    if (current !== start) return [];

    return path.reverse();
  }

  initCanvas() {
    if (!this.canvas) return;
    const rect = this.canvas.getBoundingClientRect();
    let width = rect.width || 900;
    let height = rect.height || 600;
    if (width === 0) width = Math.min(window.innerWidth * 0.6, 1200);
    if (height === 0) height = Math.min(window.innerHeight * 0.6, 800);
    this.canvas.width = width;
    this.canvas.height = height;
  }

  renderResultUniversal(data, type, algorithmName, summaryMsg) {
    const resultBox = document.getElementById("result-display");
    if (!resultBox) return;

    let html = `
        <h3 class="result-header">${algorithmName}</h3>
        <div class="result-summary">${summaryMsg || ""}</div>
    `;

    if (type === "SEQUENCE") {
        html += `<div class="sequence-flow">`;
        data.forEach((node, index) => {
            if (index > 0) {
                html += `<span class="flow-arrow">→</span>`;
            }
            html += `<span class="node-chip">${node}</span>`;
        });
        html += `</div>`;
    }

    else if (type === "EDGE_LIST") {
        html += `<div class="compact-list">`;
        data.forEach(item => {
            const statusClass = item.status === 'selected' ? 'selected' : 'rejected';
            const icon = item.status === 'selected' ? '✓' : '✗';
            
            html += `
                <div class="list-item ${statusClass}">
                    <span class="edge-info">
                        ${item.u} — ${item.v}
                    </span>
                    <div>
                        <span class="weight-badge">${item.w}</span>
                        <span style="margin-left:8px; font-weight:bold; color:${item.status === 'selected' ? '#00ff99' : '#ff4444'}">${icon}</span>
                    </div>
                </div>
            `;
        });
        html += `</div>`;
        
        // Thêm tổng kết cuối
        if (data.length > 0) {
            // Tính tổng trọng số các cạnh được chọn
            const total = data
                .filter(i => i.status === 'selected')
                .reduce((acc, curr) => acc + (parseFloat(curr.w) || 0), 0);
            
            // Chỉ hiện tổng nếu không phải dạng flow (có dấu /)
            if (!data[0].w.toString().includes('/')) {
                html += `
                    <div style="margin-top: 10px; padding: 8px; text-align: right; border-top: 1px solid #444;">
                        <span style="color:#ccc">Tổng trọng số:</span> 
                        <strong style="color:#ffaa00; font-size: 1.2em;">${total}</strong>
                    </div>
                `;
            }
        }
    }
    
    resultBox.innerHTML = html;
  }

  loadTrafficFlowData() {
    const trafficEdges = `TPThuDuc-BinhThanh-8000
TPThuDuc-GoVap-5000
BinhThanh-Quan1-4000
BinhThanh-PhuNhuan-3000
GoVap-PhuNhuan-4000
GoVap-TanBinh-4000
PhuNhuan-Quan1-3000
PhuNhuan-Quan3-3000
TanBinh-Quan3-3500
TanBinh-Quan10-3000
Quan3-Quan1-5000
Quan10-Quan1-3000
Quan2-Quan1-12000
Quan2-BinhThanh-10000
Quan2-Quan9-8000
Quan9-TPThuDuc-9000`;

    const verticesSet = new Set();
    const edgesList = trafficEdges.split('\n');
    edgesList.forEach(line => {
        const parts = line.split('-');
        if(parts.length >= 2) {
            verticesSet.add(parts[0].trim());
            verticesSet.add(parts[1].trim());
        }
    });
    
    const vInput = document.getElementById("vertices-input");
    const eInput = document.getElementById("edges-input");
    const dirToggle = document.getElementById("directed-toggle");
    
    const sInput = document.getElementById("source-input");
    const tInput = document.getElementById("sink-input");

    if(vInput) vInput.value = Array.from(verticesSet).join(", ");
    if(eInput) eInput.value = trafficEdges;

    if(sInput) sInput.value = "TPThuDuc";
    if(tInput) tInput.value = "Quan1";
    
    if(dirToggle) {
        dirToggle.checked = true;
        this.isDirected = true;
    }

    this.loadGraphFromInputs();
    this.log("Đã tải dữ liệu Lưu lượng giao thông (Max Flow Data).");
    
    this.steps = [];
    this.renderResultUniversal([], "SEQUENCE", "Sẵn sàng", "Hãy bấm 'Chạy Thuật Toán' để tính Luồng cực đại từ TP.Thủ Đức về Quận 1.");
  }

  loadHCMData() {
    const hcmEdges = `TPThuDuc-BinhThanh-7
BinhThanh-Quan1-4
BinhThanh-PhuNhuan-3
PhuNhuan-GoVap-5
GoVap-Quan12-5
PhuNhuan-TanBinh-3
Quan1-Quan3-1
Quan1-Quan4-2
Quan4-Quan7-3
Quan3-Quan10-3
Quan10-Quan11-2
Quan11-Quan5-2
Quan5-Quan8-5
Quan5-Quan6-3
Quan6-BinhTan-3
TanBinh-TanPhu-3
TanPhu-BinhTan-3
TanBinh-Quan10-3
Quan2-Quan1-3
Quan2-BinhThanh-4
Quan2-Quan9-5
Quan9-TPThuDuc-4`;

    const verticesSet = new Set();
    const edgesList = hcmEdges.split('\n');
    edgesList.forEach(line => {
        const parts = line.split('-');
        if(parts.length >= 2) {
            verticesSet.add(parts[0]);
            verticesSet.add(parts[1]);
        }
    });
    
    const vInput = document.getElementById("vertices-input");
    const eInput = document.getElementById("edges-input");
    const dirToggle = document.getElementById("directed-toggle");
    const startInput = document.getElementById("start-node-input");

    if(vInput) vInput.value = Array.from(verticesSet).join(", ");
    if(eInput) eInput.value = hcmEdges;

    if(startInput) {
        startInput.value = "Quan1"; 
    }
    
    if(dirToggle) {
        dirToggle.checked = false;
        this.isDirected = false;
    }

    this.loadGraphFromInputs();
    this.log("Đã tải bản đồ TP.HCM .");
  }

  bindEvents() {
    document.querySelectorAll(".algo-btn").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        document.querySelectorAll(".algo-btn").forEach((b) => b.classList.remove("active"));

        e.currentTarget.classList.add("active");
        this.currentAlgorithm = e.currentTarget.dataset.algo;

        if (this.currentAlgorithm === "ford-fulkerson") { 
            this.loadTrafficFlowData();
            this.log("Đã chuyển sang chế độ Max Flow: Dữ liệu Lưu lượng xe được nạp tự động.");
        } else {
            this.loadHCMData();
            this.log(`Đã chuyển sang chế độ ${e.currentTarget.textContent.trim()}: Dữ liệu Khoảng cách (km) được nạp tự động.`);
        }

        this.updateUIForAlgorithm();
        this.updateAlgorithmIntro();
      });
    });

    const dirToggle = document.getElementById("directed-toggle");
    if (dirToggle) {
      dirToggle.addEventListener("change", (e) => {
        this.isDirected = e.target.checked;
        this.drawGraph();
        this.log(`Đồ thị hiện tại: ${this.isDirected ? "Có hướng" : "Vô hướng"}`);
      });
    }

    const runBtn = document.getElementById("run-btn");
    if (runBtn) runBtn.addEventListener("click", () => this.runAlgorithm());

    const clearBtn = document.getElementById("clear-btn");
    if (clearBtn) clearBtn.addEventListener("click", () => this.clearGraph());

    const bipartiteBtn = document.getElementById("check-bipartite-btn");
    if (bipartiteBtn) bipartiteBtn.addEventListener("click", () => this.isBipartite());

    const loadBtn = document.getElementById("load-hcm-btn");
    if (loadBtn) {
      loadBtn.addEventListener("click", () => {
        if (this.currentAlgorithm === "ford-fulkerson") {
            this.loadTrafficFlowData(); 
        } else {
            this.loadHCMData(); 
        }
      });
    }

    const saveBtn = document.getElementById("save-btn");
    if (saveBtn)
      saveBtn.addEventListener("click", () => {
        const data = { vertices: this.graph.vertices, edges: this.graph.edges };
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "graph.json";
        a.click();
        URL.revokeObjectURL(url);
      });

    const autoBtn = document.getElementById("auto-play-btn");
    if (autoBtn) autoBtn.addEventListener("click", () => this.autoPlay());

    const pauseBtn = document.getElementById("pause-btn");
    if (pauseBtn) pauseBtn.addEventListener("click", () => this.pause());

    const nextBtn = document.getElementById("next-step-btn");
    if (nextBtn) nextBtn.addEventListener("click", () => this.nextStep());

    const resetBtn = document.getElementById("reset-btn");
    if (resetBtn) resetBtn.addEventListener("click", () => this.reset());

    const speedSlider = document.getElementById("speed-slider");
    if (speedSlider)
      speedSlider.addEventListener("input", (e) => {
        const speed = parseFloat(e.target.value) || 1;
        this.animationSpeed = 1000 / speed;
        const valElem = document.getElementById("speed-value");
        if (valElem) valElem.textContent = `${speed.toFixed(1)}x`;
      });

    const showResidual = document.getElementById("show-residual");
    if (showResidual)
      showResidual.addEventListener("change", (e) => {
        this.showResidual = e.target.checked;
        this.drawGraph();
      });

    window.addEventListener("resize", () => {
      this.initCanvas();
      this.calculatePositions();
      this.drawGraph();
    });

    const inputs = ["vertices-input", "edges-input", "source-input", "sink-input"];
    inputs.forEach(id => {
        const el = document.getElementById(id);
        if (el) el.addEventListener("change", () => this.loadGraphFromInputs());
    });
  }

  bindDragEvents() {
    this.canvas.addEventListener("pointerdown", (e) => this.onPointerDown(e));
    window.addEventListener("pointermove", (e) => this.onPointerMove(e));
    window.addEventListener("pointerup", (e) => this.onPointerUp(e));

    this.canvas.addEventListener("pointermove", (e) => {
      const pos = this.getMousePos(e);
      const hoverNode = this.hitTestNode(pos.x, pos.y);
      const hoverEdge = !hoverNode && this.isOnEdge(pos.x, pos.y);
      if (this.isPointerDown) return;
      if (hoverNode) this.canvas.style.cursor = "grab";
      else if (hoverEdge) this.canvas.style.cursor = "pointer";
      else this.canvas.style.cursor = "default";
    });
  }

  getMousePos(e) {
    const rect = this.canvas.getBoundingClientRect();
    const scaleX = this.canvas.width / rect.width || 1;
    const scaleY = this.canvas.height / rect.height || 1;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  }

  hitTestNode(x, y) {
    for (const v of this.graph.vertices) {
      const p = this.positions[v];
      if (!p) continue;
      const dx = x - p.x;
      const dy = y - p.y;
      if (dx * dx + dy * dy <= this.nodeRadius * this.nodeRadius) return v;
    }
    return null;
  }

  isOnEdge(x, y) {
    for (let edge of this.graph.edges) {
      const p1 = this.positions[edge.from];
      const p2 = this.positions[edge.to];
      if (!p1 || !p2) continue;
      const dist = this.pointToSegmentDistance(x, y, p1, p2);
      if (dist < 8) return edge;
    }
    return null;
  }

  pointToSegmentDistance(px, py, p1, p2) {
    const A = px - p1.x;
    const B = py - p1.y;
    const C = p2.x - p1.x;
    const D = p2.y - p1.y;
    const dot = A * C + B * D;
    const lenSq = C * C + D * D || 1;
    let t = Math.max(0, Math.min(1, dot / lenSq));
    const x = p1.x + t * C;
    const y = p1.y + t * D;
    return Math.hypot(px - x, py - y);
  }

  onPointerDown(e) {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const pos = this.getMousePos(e);
    const node = this.hitTestNode(pos.x, pos.y);
    this.isPointerDown = true;

    if (node) {
      this.draggingNode = node;
      const p = this.positions[node];
      this.dragOffset.x = pos.x - p.x;
      this.dragOffset.y = pos.y - p.y;
      try {
        if (this.canvas.setPointerCapture)
          this.canvas.setPointerCapture(e.pointerId);
      } catch {}
      this.canvas.style.cursor = "grabbing";
      this.log(`Bắt đầu kéo đỉnh ${node}`);
      return;
    }

    const edge = this.isOnEdge(pos.x, pos.y);
    if (edge) {
      const pFrom = this.positions[edge.from];
      const pTo = this.positions[edge.to];
      const endpoint =
        Math.hypot(pos.x - pFrom.x, pos.y - pFrom.y) <
        Math.hypot(pos.x - pTo.x, pos.y - pTo.y)
          ? "from"
          : "to";
      this.draggingEdge = { edge, endpoint };
      const p = this.positions[edge[endpoint]];
      this.dragOffset.x = pos.x - p.x;
      this.dragOffset.y = pos.y - p.y;
      try {
        if (this.canvas.setPointerCapture)
          this.canvas.setPointerCapture(e.pointerId);
      } catch {}
      this.canvas.style.cursor = "grabbing";
      this.log(
        `Bắt đầu kéo đầu mút '${endpoint}' của cạnh ${edge.from} → ${edge.to}`
      );
      return;
    }
  }

  onPointerMove(e) {
    if (!this.isPointerDown) return;
    const pos = this.getMousePos(e);
    const pad = this.nodeRadius + 10;

    if (this.draggingNode) {
      const id = this.draggingNode;
      this.positions[id].x = Math.max(
        pad,
        Math.min(this.canvas.width - pad, pos.x - this.dragOffset.x)
      );
      this.positions[id].y = Math.max(
        pad,
        Math.min(this.canvas.height - pad, pos.y - this.dragOffset.y)
      );
      this.drawGraph();
      return;
    }

    if (this.draggingEdge) {
      const { edge, endpoint } = this.draggingEdge;
      const id = edge[endpoint];
      this.positions[id].x = Math.max(
        pad,
        Math.min(this.canvas.width - pad, pos.x - this.dragOffset.x)
      );
      this.positions[id].y = Math.max(
        pad,
        Math.min(this.canvas.height - pad, pos.y - this.dragOffset.y)
      );
      this.drawGraph();
      return;
    }
  }

  onPointerUp(e) {
    if (this.draggingNode) this.log(`Kết thúc kéo đỉnh ${this.draggingNode}`);
    if (this.draggingEdge)
      this.log(
        `Kết thúc kéo đầu mút '${this.draggingEdge.endpoint}' của cạnh ${this.draggingEdge.edge.from} → ${this.draggingEdge.edge.to}`
      );
    this.isPointerDown = false;
    this.draggingNode = null;
    this.draggingEdge = null;
    this.canvas.style.cursor = "default";
    try {
      if (this.canvas.releasePointerCapture)
        this.canvas.releasePointerCapture(e.pointerId);
    } catch {}
  }

  calculatePositions() {
    if (!this.canvas) return; // Bảo vệ
    const width = this.canvas.width;
    const height = this.canvas.height;
    const centerX = width / 2;
    const centerY = height / 2;
    const radius = Math.min(width, height) * 0.35;
    const n = this.graph.vertices.length;
    if (n === 0) return;

    this.graph.vertices.forEach((vertex, i) => {
      const angle = (2 * Math.PI * i) / n - Math.PI / 2;
      const defaultX = centerX + radius * Math.cos(angle);
      const defaultY = centerY + radius * Math.sin(angle);
      if (!this.positions[vertex])
        this.positions[vertex] = { x: defaultX, y: defaultY };
      else {
        this.positions[vertex].x = Math.max(
          this.nodeRadius + 10,
          Math.min(
            this.canvas.width - (this.nodeRadius + 10),
            this.positions[vertex].x
          )
        );
        this.positions[vertex].y = Math.max(
          this.nodeRadius + 10,
          Math.min(
            this.canvas.height - (this.nodeRadius + 10),
            this.positions[vertex].y
          )
        );
      }
    });

    for (const key of Object.keys(this.positions)) {
      if (!this.graph.vertices.includes(key)) delete this.positions[key];
    }
  }

  drawGraph(
    highlightedNodes = [],
    highlightedEdges = [],
    nodeColors = {},
    edgeColors = {}
  ) {
    if (!this.ctx) return;
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    this.graph.edges.forEach((edge, idx) => {
      const fromPos = this.positions[edge.from];
      const toPos = this.positions[edge.to];
      if (!fromPos || !toPos) return;
      const isHighlighted = highlightedEdges.includes(idx);
      const customColor = edgeColors[idx];
      this.drawEdge(
        fromPos.x,
        fromPos.y,
        toPos.x,
        toPos.y,
        edge,
        isHighlighted,
        customColor
      );
    });

    this.graph.vertices.forEach((vertex) => {
      const pos = this.positions[vertex];
      if (!pos) return;
      const isHighlighted = highlightedNodes.includes(vertex);
      const customColor = nodeColors[vertex];
      this.drawNode(pos.x, pos.y, vertex, isHighlighted, customColor);
    });
  }

  drawNode(x, y, label, highlighted = false, customColor = null) {
    const radius = this.nodeRadius;
    this.ctx.save();

    if (highlighted) {
      this.ctx.shadowBlur = 20;
      this.ctx.shadowColor = "#ffaa00";
    }
    const gradient = this.ctx.createRadialGradient(x, y, 0, x, y, radius);
    if (customColor) {
      gradient.addColorStop(0, customColor);
      gradient.addColorStop(1, this.adjustColor(customColor, -30));
    } else if (highlighted) {
      gradient.addColorStop(0, "#ffaa00");
      gradient.addColorStop(1, "#ff6600");
    } else {
      gradient.addColorStop(0, "rgba(0, 242, 255, 0.3)");
      gradient.addColorStop(1, "rgba(0, 242, 255, 0.8)");
    }

    this.ctx.fillStyle = gradient;
    this.ctx.beginPath();
    this.ctx.arc(x, y, radius, 0, 2 * Math.PI);
    this.ctx.fill();

    this.ctx.strokeStyle = highlighted ? "#ffaa00" : "#00f2ff";
    this.ctx.lineWidth = highlighted ? 3 : 2;
    this.ctx.stroke();
    this.ctx.shadowBlur = 0;

    this.ctx.fillStyle = "#ffffff";
    this.ctx.font = "bold 16px Arial";
    this.ctx.textAlign = "center";
    this.ctx.textBaseline = "middle";
    this.ctx.fillText(label, x, y);

    this.ctx.restore();
  }

  drawEdge(x1, y1, x2, y2, edge, highlighted = false, customColor = null) {
    const angle = Math.atan2(y2 - y1, x2 - x1);
    const nodeRadius = this.nodeRadius;
    const startX = x1 + nodeRadius * Math.cos(angle);
    const startY = y1 + nodeRadius * Math.sin(angle);
    const endX = x2 - nodeRadius * Math.cos(angle);
    const endY = y2 - nodeRadius * Math.sin(angle);

    this.ctx.save();
    if (highlighted) this.ctx.shadowBlur = 15;

    this.ctx.strokeStyle =
      customColor || (highlighted ? "#ffaa00" : "rgba(0, 242, 255, 0.6)");
    this.ctx.lineWidth = highlighted ? 3 : 2;
    this.ctx.beginPath();
    this.ctx.moveTo(startX, startY);
    this.ctx.lineTo(endX, endY);
    this.ctx.stroke();
    if (this.isDirected) {
      const headlen = 15;
      const arrowAngle = Math.PI / 6;
      this.ctx.beginPath();
      this.ctx.moveTo(endX, endY);
      this.ctx.lineTo(
        endX - headlen * Math.cos(angle - arrowAngle),
        endY - headlen * Math.sin(angle - arrowAngle)
      );
      this.ctx.moveTo(endX, endY);
      this.ctx.lineTo(
        endX - headlen * Math.cos(angle + arrowAngle),
        endY - headlen * Math.sin(angle + arrowAngle)
      );
      this.ctx.stroke();
    }
    this.ctx.shadowBlur = 0;
    const midX = (startX + endX) / 2;
    const midY = (startY + endY) / 2;
    const offsetX = -20 * Math.sin(angle);
    const offsetY = 20 * Math.cos(angle);
    this.ctx.fillStyle = "rgba(0,0,0,0.7)";
    this.ctx.fillRect(midX + offsetX - 25, midY + offsetY - 12, 50, 24);
    this.ctx.strokeStyle = customColor || "#00f2ff";
    this.ctx.lineWidth = 1;
    this.ctx.strokeRect(midX + offsetX - 25, midY + offsetY - 12, 50, 24);
    this.ctx.fillStyle = customColor || "#00ff99";
    this.ctx.font = "bold 12px monospace";
    this.ctx.textAlign = "center";
    this.ctx.textBaseline = "middle";

    let label;
    if (this.showResidual && this.currentAlgorithm === "ford-fulkerson")
      label = `${edge.capacity - (edge.flow || 0)}`;
    else if (this.currentAlgorithm === "ford-fulkerson")
      label = `${edge.flow || 0}/${edge.capacity}`;
    else label = `${edge.capacity}`;

    this.ctx.fillText(label, midX + offsetX, midY + offsetY);
    this.ctx.restore();
  }

  adjustColor(color, amount) {
    try {
      const num = parseInt(color.replace("#", ""), 16);
      const r = Math.max(0, Math.min(255, (num >> 16) + amount));
      const g = Math.max(0, Math.min(255, ((num >> 8) & 0x00ff) + amount));
      const b = Math.max(0, Math.min(255, (num & 0x0000ff) + amount));
      return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, "0")}`;
    } catch {
      return "#333333";
    }
  }

  loadGraphFromInputs() {
    try {
      const verticesText =
        document.getElementById("vertices-input")?.value || "";
      const vertices = verticesText
        .split(",")
        .map((v) => v.trim())
        .filter((v) => v);

      const edgesText = document.getElementById("edges-input")?.value || "";

      const invalidEdges = [];

      const edges = edgesText
        .split("\n")
        .map((line) => line.trim())
        .filter((line) => line)
        .map((line) => {
          const match = line.match(/^(\w+)\s*-\s*(\w+)(?:\s*-\s*(-?\d+))?$/);

          if (!match) {
            invalidEdges.push(line);
            return null;
          }

          const [, from, to, w] = match;

          return {
            from,
            to,
            capacity: w !== undefined ? Number(w) : 1,
            flow: 0,
          };
        })
        .filter(Boolean);

      this.graph.vertices = vertices;
      this.graph.edges = edges;
      this.calculatePositions();
      this.drawGraph();

      if (invalidEdges.length > 0) {
        this.log(`Cạnh không hợp lệ: ${invalidEdges.join(", ")}`);
      } else {
        this.log("Graph loaded from input fields");
      }
    } catch (err) {
      console.error(err);
      this.log("Failed to parse graph input");
    }

    this.updateMatrixDisplay();
    this.updateEdgeListDisplay();
    this.updateAdjListDisplay();
  }

  clearGraph() {
    this.graph = { vertices: [], edges: [] };
    this.positions = {};
    this.steps = [];
    this.currentStep = 0;
    this.drawGraph();
    this.log("Graph cleared");
    this.updateMatrixDisplay();
  }

  reset() {
    this.currentStep = 0;
    this.isRunning = false;
    this.isPaused = false;
    this.drawGraph();
    this.log("Reset algorithm playback");
  }

  runAlgorithm() {
    this.steps = [];
    this.currentStep = 0;

    const startInput = document.getElementById("start-node-input");
    const endInput = document.getElementById("sink-input"); 

    let startNode = startInput ? startInput.value.trim() : "";
    let endNode = endInput ? endInput.value.trim() : "";

    if (!startNode || !this.graph.vertices.includes(startNode)) {
        if (startNode !== "") this.log(`Đỉnh bắt đầu '${startNode}' không tồn tại. Chọn mặc định.`);
        startNode = this.graph.vertices[0];
        if(startInput) startInput.value = startNode;
    }

    if (endNode && !this.graph.vertices.includes(endNode)) {
        this.log(`Đỉnh đích '${endNode}' không tồn tại. Sẽ duyệt toàn bộ đồ thị.`);
        endNode = ""; 
    }

    this.log(`Chạy ${this.currentAlgorithm.toUpperCase()} từ ${startNode} ${endNode ? "đến " + endNode : "(Duyệt toàn bộ)"}`);

    switch (this.currentAlgorithm) {
      case "bfs":
        this.runBFS(startNode, endNode);
        break;

      case "dfs":
        this.runDFS(startNode, endNode);
        break;

      case "dijkstra":
        this.runDijkstra(startNode); 
        break;

      case "prim":
        this.runPrim(startNode);
        break;

      case "kruskal":
        this.runKruskal();
        break;

      case "ford-fulkerson":
        this.runFord_Fulkerson();
        break;

      case "fleury":
        this.runFleury();
        break;

      case "hierholzer":
        this.runHierholzer();
        break;

      default:
        this.log("Thuật toán chưa được hỗ trợ.");
        return;
    }
    this.autoPlay();
  }

  runBFS(startNode, endNode) {
    const vertices = this.graph.vertices;
    if (!vertices.length) return;

    const visited = {};
    const queue = [startNode];
    const predecessors = {}; // Lưu vết: predecessors[con] = cha
    const traversalOrder = []; // Thứ tự duyệt
    
    visited[startNode] = true;
    predecessors[startNode] = null;

    this.steps = []; 
    this.currentStep = 0; 

    this.steps.push({ type: "highlight-node", node: startNode, msg: `Bắt đầu BFS tại ${startNode}` });

    let found = false;

    while (queue.length) {
      const u = queue.shift();
      traversalOrder.push(u);

      // Nếu tìm thấy đích -> Dừng
      if (endNode && u === endNode) {
          found = true;
          this.steps.push({ type: "highlight-node", node: u, msg: `Đã tìm thấy đích ${u}!` });
          break; 
      }

      const neighbors = this.graph.edges
        .filter((e) =>
          this.isDirected ? e.from === u : e.from === u || e.to === u
        )
        .map((e) => (e.from === u ? e.to : e.from));

      neighbors.sort(); // Duyệt theo thứ tự alphabet để nhất quán

      for (let v of neighbors) {
        if (!visited[v]) {
          visited[v] = true;
          predecessors[v] = u; // Lưu vết
          queue.push(v);
          
          // Animation duyệt cạnh
          const edgeIdx = this.graph.edges.findIndex(
            (e) => (e.from === u && e.to === v) || (!this.isDirected && e.from === v && e.to === u)
          );
          if (edgeIdx >= 0) this.steps.push({ type: "highlight-edge", edgeIdx });
          
          this.steps.push({ type: "highlight-node", node: v });
        }
      }
    }

    // Hiển thị kết quả duyệt
    this.renderResultUniversal(traversalOrder, "SEQUENCE", "BFS Traversal", "Thứ tự các đỉnh đã duyệt:");

    // Nếu có EndNode và tìm thấy, hiển thị đường đi
    if (endNode) {
        if (found) {
            const path = this.reconstructPath(predecessors, startNode, endNode);
            this.steps.push({
                type: "flow-update",
                msg: `Đường đi BFS: ${path.join(" → ")}`,
                highlightNodes: path
            });
            // Hiển thị thêm bảng lộ trình cụ thể
            this.log(`Đường đi BFS: ${path.join(" -> ")}`);
        } else {
            this.steps.push({ type: "flow-update", msg: `Không tìm thấy đường từ ${startNode} đến ${endNode}` });
        }
    } else {
        this.steps.push({
            type: "flow-update",
            msg: "Đã duyệt xong toàn bộ vùng liên thông.",
            highlightNodes: traversalOrder
        });
    }
  }

  runDFS(startNode, endNode) {
    const vertices = this.graph.vertices;
    if (!vertices.length) return;

    const visited = {};
    const stack = [startNode];
    const predecessors = {}; 
    const traversalOrder = [];

    predecessors[startNode] = null;

    this.steps = [];
    this.currentStep = 0;

    let found = false;

    while (stack.length) {
      const u = stack.pop();
      
      if (visited[u]) continue;
      
      visited[u] = true;
      traversalOrder.push(u);
      this.steps.push({ type: "highlight-node", node: u });

      // Nếu tìm thấy đích
      if (endNode && u === endNode) {
          found = true;
          this.steps.push({ type: "highlight-node", node: u, msg: `Đã tìm thấy đích ${u}!` });
          break;
      }

      const neighbors = this.graph.edges
        .filter((e) =>
          this.isDirected ? e.from === u : e.from === u || e.to === u
        )
        .map((e) => (e.from === u ? e.to : e.from))
        .reverse(); // Reverse để khi push vào stack thì đỉnh nhỏ hơn sẽ được pop ra trước (nếu muốn thứ tự alphabet)

      for (let v of neighbors) {
        if (!visited[v]) {
          stack.push(v);
          // Lưu ý: Trong DFS dùng Stack, predecessor gán ở đây là tạm thời.
          // Một đỉnh có thể được push nhiều lần, nhưng lần pop đầu tiên mới là đường đi thực tế.
          // Tuy nhiên với logic visited check ở trên, cách gán này vẫn ổn cho việc truy vết đơn giản.
          if (!predecessors[v]) predecessors[v] = u; 
          
          const edgeIdx = this.graph.edges.findIndex(
            (e) => (e.from === u && e.to === v) || (!this.isDirected && e.from === v && e.to === u)
          );
          if (edgeIdx >= 0) this.steps.push({ type: "highlight-edge", edgeIdx });
        }
      }
    }

    this.renderResultUniversal(traversalOrder, "SEQUENCE", "DFS Traversal", "Thứ tự các đỉnh đã duyệt:");

    if (endNode) {
        if (found) {
            const path = this.reconstructPath(predecessors, startNode, endNode);
            this.steps.push({
                type: "flow-update",
                msg: `Đường đi tìm thấy theo DFS: ${path.join(" → ")}`,
                highlightNodes: path
            });
            this.log(`Đương đi DFS: ${path.join(" -> ")}`);
        } else {
            this.steps.push({ type: "flow-update", msg: `Không tìm thấy đường từ ${startNode} đến ${endNode}` });
        }
    } else {
        this.steps.push({
            type: "flow-update",
            msg: "Đã duyệt xong theo chiều sâu.",
            highlightNodes: traversalOrder
        });
    }
  }

  runPrim(startNode) {
    if (!this.graph.vertices.length) return;

    this.isDirected = false;
    this.steps = [];
    this.currentStep = 0;

    const vertices = this.graph.vertices;
    const edges = this.graph.edges;
    const visited = {};
    const mstResultList = [];
    let totalMSTWeight = 0;

    let start = startNode;
    if (!start) {
        const inputElem = document.getElementById("start-node-input");
        if (inputElem) {
            start = inputElem.value.trim();
        }
    }

    if (!vertices.includes(start)) {
        if (start) {
            this.log(`Cảnh báo: Đỉnh "${start}" không tồn tại. Đang dùng đỉnh mặc định.`);
        }
        start = vertices[0];
    }

    visited[start] = true;
    this.log(`Bắt đầu thuật toán từ đỉnh: ${start}`);

    this.steps.push({
      type: "highlight-node",
      node: start,
    });

    while (mstResultList.length < vertices.length - 1) {
      let minEdge = null;
      let minIdx = -1;

      edges.forEach((e, idx) => {
        const u = e.from;
        const v = e.to;
        const w = e.capacity;

        const uVisited = visited[u];
        const vVisited = visited[v];

        if ((uVisited && !vVisited) || (vVisited && !uVisited)) {
          if (!minEdge || w < minEdge.capacity) {
            minEdge = e;
            minIdx = idx;
          }
        }
      });

      if (!minEdge) {
        this.log("Đồ thị không liên thông → không có MST đầy đủ.");
        break;
      }

      const nextNode = visited[minEdge.from] ? minEdge.to : minEdge.from;
      const fromNode = visited[minEdge.from] ? minEdge.from : minEdge.to;

      visited[nextNode] = true;
      mstResultList.push({
        u: fromNode,
        v: nextNode,
        w: minEdge.capacity
      });
      totalMSTWeight += minEdge.capacity;

      this.steps.push({
        type: "highlight-edge",
        edgeIdx: minIdx,
      });

      this.steps.push({
        type: "highlight-node",
        node: nextNode,
      });

      this.log(
        `Chọn cạnh ${fromNode} – ${nextNode} (w=${minEdge.capacity})`
      );
    }

    this.log(`Đã tìm thấy MST. Tổng trọng số: ${totalMSTWeight}`);

    const displayData = mstResultList.map(item => ({
        u: item.u,
        v: item.v,
        w: item.w,
        status: 'selected'
    }));

    this.renderResultUniversal(
        displayData, 
        "EDGE_LIST", 
        "Prim Algorithm (MST)", 
        `Bắt đầu từ đỉnh: ${start}`
    );

    const mstEdgeIndices = this.steps
        .filter(s => s.type === "highlight-edge")
        .map(s => s.edgeIdx);

    this.steps.push({
        type: "flow-update",
        msg: `Tổng trọng số = ${totalMSTWeight}.`,
        highlightNodes: Object.keys(visited),
        highlightEdges: mstEdgeIndices
    });
  }

  runKruskal() {
    if (!this.graph.vertices.length) return;

    this.isDirected = false;
    this.steps = [];
    this.currentStep = 0;

    let edges = this.graph.edges.map((e, idx) => ({
      ...e,
      originalIdx: idx
    }));
    edges.sort((a, b) => a.capacity - b.capacity);

    const parent = {};
    this.graph.vertices.forEach((v) => (parent[v] = v));

    const find = (i) => {
      if (parent[i] !== i) parent[i] = find(parent[i]);
      return parent[i];
    };

    const union = (i, j) => {
      const rootI = find(i);
      const rootJ = find(j);
      if (rootI !== rootJ) {
        parent[rootI] = rootJ;
        return true;
      }
      return false;
    };

    const tableData = [];
    let mstWeight = 0;
    const mstEdgeIndices = [];

    this.log("Bắt đầu sắp xếp cạnh và duyệt tuần tự...");

    for (const e of edges) {
      const u = e.from;
      const v = e.to;
      const w = e.capacity;

      const isSelected = union(u, v);
      
      let isChosen = false;

      if (isSelected) {
        isChosen = true;
        mstWeight += w;
        mstEdgeIndices.push(e.originalIdx);

        this.steps.push({
          type: "highlight-edge",
          edgeIdx: e.originalIdx,
          msg: `Chọn cạnh (${u}, ${v}) - Trọng số ${w}`
        });
        this.steps.push({ type: "highlight-node", node: u });
        this.steps.push({ type: "highlight-node", node: v });

      } else {
        isChosen = false;
        this.log(`Bỏ qua cạnh (${u}, ${v}) vì tạo chu trình.`);
      }

      tableData.push({ u, v, w, isChosen });
    }

    this.log(`Tổng trọng số MST: ${mstWeight}`);

    this.steps.push({
        type: "flow-update",
        msg: `Cây khung nhỏ nhất (MST) có tổng trọng số = ${mstWeight}`,
        highlightEdges: mstEdgeIndices,
        highlightNodes: this.graph.vertices
    });

    const displayData = tableData.map(item => ({
        u: item.u,
        v: item.v,
        w: item.w,
        status: item.isChosen ? 'selected' : 'rejected'
    }));

    this.renderResultUniversal(
        displayData, 
        "EDGE_LIST", 
        "Kruskal Algorithm", 
        "Duyệt các cạnh theo thứ tự trọng số tăng dần"
    );
  }

  checkEulerExistence() {
    const vertices = this.graph.vertices;
    const edges = this.graph.edges;

    if (vertices.length === 0) return { valid: false, msg: "Đồ thị trống" };

    let nodeDegrees = {};
    vertices.forEach(v => nodeDegrees[v] = 0);
    edges.forEach(e => { nodeDegrees[e.from]++; nodeDegrees[e.to]++; });

    const startNodeCheck = vertices.find(v => nodeDegrees[v] > 0);
    
    if (!startNodeCheck) return { valid: false, msg: "Đồ thị không có cạnh." };

    // BFS kiểm tra xem tất cả các cạnh có thuộc cùng 1 vùng liên thông không
    const adj = {};
    vertices.forEach(v => adj[v] = []);
    edges.forEach(e => {
        adj[e.from].push(e.to);
        adj[e.to].push(e.from); // Coi như vô hướng để check liên thông
    });

    const visited = new Set();
    const queue = [startNodeCheck];
    visited.add(startNodeCheck);
    while(queue.length) {
        const u = queue.shift();
        for(const v of adj[u]) {
            if(!visited.has(v)) {
                visited.add(v);
                queue.push(v);
            }
        }
    }

    // Nếu có đỉnh bậc > 0 mà không được thăm -> đồ thị không liên thông
    for(const v of vertices) {
        if(nodeDegrees[v] > 0 && !visited.has(v)) {
            return { valid: false, msg: "Đồ thị không liên thông." };
        }
    }

    if (!this.isDirected) {
        const oddVertices = vertices.filter(v => nodeDegrees[v] % 2 !== 0);

        if (oddVertices.length === 0) {
            return { valid: true, type: "CIRCUIT", startNode: vertices[0], msg: "Đồ thị có chu trình Euler." };
        } else if (oddVertices.length === 2) {
            return { valid: true, type: "PATH", startNode: oddVertices[0], msg: `Đồ thị có đường đi Euler. Bắt buộc bắt đầu từ ${oddVertices[0]}.` };
        } else {
            return { valid: false, msg: `Không thỏa mãn: Có ${oddVertices.length} đỉnh bậc lẻ (Chỉ chấp nhận 0 hoặc 2).` };
        }
    } else {
        const inDeg = {};
        const outDeg = {};
        vertices.forEach(v => { inDeg[v] = 0; outDeg[v] = 0; });
        edges.forEach(e => { outDeg[e.from]++; inDeg[e.to]++; });

        let startNodes = [];
        let endNodes = [];
        let unbalanced = 0;

        for (const v of vertices) {
            if (outDeg[v] === inDeg[v]) continue;
            if (outDeg[v] - inDeg[v] === 1) startNodes.push(v);
            else if (inDeg[v] - outDeg[v] === 1) endNodes.push(v);
            else unbalanced++;
        }

        if (unbalanced === 0 && startNodes.length === 0 && endNodes.length === 0) {
            const validStart = vertices.find(v => outDeg[v] > 0) || vertices[0];
            return { valid: true, type: "CIRCUIT", startNode: validStart, msg: "Đồ thị có chu trình Euler (Có hướng)." };
        } else if (unbalanced === 0 && startNodes.length === 1 && endNodes.length === 1) {
            return { valid: true, type: "PATH", startNode: startNodes[0], msg: `Đồ thị có đường đi Euler. Bắt đầu từ ${startNodes[0]}.` };
        } else {
            return { valid: false, msg: "Không thỏa mãn cân bằng vào/ra của Euler có hướng." };
        }
    }
  }

  renderEulerResultTable(path, algorithmName, msg) {
    const resultBox = document.getElementById("result-display");
    if (!resultBox) return;

    let html = `
        <div style="font-family: Arial, sans-serif;">
            <h3 style="color: #00f2ff; margin-bottom: 5px; text-align: center;">${algorithmName.toUpperCase()}</h3>
            <p style="color: #ccc; font-size: 0.9em; text-align: center; margin-bottom: 10px;">${msg}</p>
            
            <table style="width: 100%; border-collapse: collapse; color: #fff; border: 1px solid #444;">
                <thead>
                    <tr style="background-color: rgba(0, 242, 255, 0.2);">
                        <th style="padding: 8px; border: 1px solid #555; text-align: center;">Bước</th>
                        <th style="padding: 8px; border: 1px solid #555; text-align: center;">Đỉnh trong lộ trình</th>
                    </tr>
                </thead>
                <tbody>
    `;

    path.forEach((node, index) => {
        let color = "#fff";
        let fontWeight = "normal";
        if (index === 0) { color = "#00f2ff"; fontWeight = "bold"; } // Start
        if (index === path.length - 1) { color = "#ffaa00"; fontWeight = "bold"; } // End

        html += `
            <tr>
                <td style="padding: 6px; border: 1px solid #555; text-align: center; color: #888;">${index + 1}</td>
                <td style="padding: 6px; border: 1px solid #555; text-align: center; color: ${color}; font-weight: ${fontWeight}; font-size: 1.1em;">
                    ${node}
                </td>
            </tr>
        `;
    });

    html += `
                </tbody>
            </table>
            <div style="margin-top: 10px; padding: 10px; background: rgba(0,0,0,0.3); border: 1px dashed #555;">
                <strong style="color: #ff00de;">Lộ trình đầy đủ:</strong><br/>
                <span style="color: #fff; word-wrap: break-word;">${path.join(" → ")}</span>
            </div>
        </div>
    `;
    resultBox.innerHTML = html;
  }

  runFleury() {
    // Kiểm tra điều kiện Euler
    const check = this.checkEulerExistence();
    
    if (!check.valid) {
        this.log(`Dừng: ${check.msg}`);
        this.renderResultUniversal([], "SEQUENCE", "Fleury Algorithm", `Lỗi: ${check.msg}`);
        return;
    }

    this.steps = [];
    this.currentStep = 0;

    let availableEdges = [...this.graph.edges];
    
    let currentPath = [check.startNode];
    let u = check.startNode;
    
    this.log(`Bắt đầu Fleury (${check.type}) từ đỉnh: ${u}`);
    this.steps.push({ type: "highlight-node", node: u, msg: `Bắt đầu tại ${u}` });

    while (availableEdges.length > 0) {
        // Tìm các cạnh kề với u
        const neighbors = availableEdges.filter(e => 
            this.isDirected ? e.from === u : (e.from === u || e.to === u)
        );

        if (neighbors.length === 0) break; 

        let chosenEdge = null;

        if (neighbors.length === 1) {
            // Chỉ có 1 đường, bắt buộc phải đi
            chosenEdge = neighbors[0];
        } else {
            // Có nhiều đường, ưu tiên chọn cạnh KHÔNG PHẢI CẦU (Bridge)
            // for (let edge of neighbors) {
            //     const v = (edge.from === u) ? edge.to : edge.from;
                
            //     // Kiểm tra xem nếu xóa cạnh này thì đồ thị có bị ngắt đôi không
            //     if (!this.isBridge(u, v, availableEdges)) {
            //         chosenEdge = edge;
            //         break; 
            //     }
            // }
            
            // FIXME: Logic isBridge đang gây chậm hoặc sai với đồ thị lớn
            // Tạm thời chọn cạnh đầu tiên để test
            chosenEdge = neighbors[0];
        }

        const v = (chosenEdge.from === u) ? chosenEdge.to : chosenEdge.from;

        const edgeIdx = this.graph.edges.indexOf(chosenEdge);
        this.steps.push({ type: "highlight-edge", edgeIdx: edgeIdx });
        this.steps.push({ type: "highlight-node", node: v, msg: `Đi từ ${u} → ${v}` });

        currentPath.push(v);
        availableEdges = availableEdges.filter(e => e !== chosenEdge); 
        u = v; 
    }

    this.log(`Hoàn thành Fleury. Lộ trình gồm: ${currentPath.length} đỉnh.`);

    this.steps.push({
        type: "flow-update",
        msg: "Đã tìm thấy đường đi/chu trình Euler hoàn chỉnh.",
        highlightNodes: currentPath
    });

    const title = `Fleury Algorithm (${check.type === 'CIRCUIT' ? 'Chu trình' : 'Đường đi'})`;
    
    this.renderResultUniversal(
        currentPath, 
        "SEQUENCE", 
        title, 
        check.msg 
    );
  }

  isBridge(u, v, edges) {
    const countBefore = this.countReachable(u, edges);

    const edgesAfter = edges.filter(e => 
        !((e.from === u && e.to === v) || (!this.isDirected && e.from === v && e.to === u))
    );

    const countAfter = this.countReachable(u, edgesAfter);

    return countAfter < countBefore;
  }

  countReachable(start, edges) {
      const visited = new Set();
      const queue = [start];
      visited.add(start);
      while(queue.length){
          const curr = queue.shift();
          const neighbors = edges
            .filter(e => this.isDirected ? e.from === curr : (e.from === curr || e.to === curr))
            .map(e => e.from === curr ? e.to : e.from);
          
          for(const n of neighbors){
              if(!visited.has(n)){
                  visited.add(n);
                  queue.push(n);
              }
          }
      }
      return visited.size;
  }

  runHierholzer() {
    //Kiểm tra điều kiện Euler
    const check = this.checkEulerExistence();
    
    if (!check.valid) {
        this.log(`Dừng: ${check.msg}`);
        this.renderResultUniversal([], "SEQUENCE", "Hierholzer Algorithm", `Lỗi: ${check.msg}`);
        return;
    }

    this.steps = [];
    this.currentStep = 0;

    const adj = {}; 
    this.graph.vertices.forEach(v => adj[v] = []);

    let edgeCounter = 0;
    this.graph.edges.forEach((e, idx) => {
        const edgeId = edgeCounter++;
        adj[e.from].push({ to: e.to, originalIdx: idx, uniqueId: edgeId });
        if (!this.isDirected) {
            adj[e.to].push({ to: e.from, originalIdx: idx, uniqueId: edgeId });
        }
    });

    const stack = [check.startNode];
    const circuit = [];

    this.log(`Bắt đầu Hierholzer từ đỉnh: ${check.startNode}`);
    this.steps.push({ type: "highlight-node", node: check.startNode, msg: "Khởi tạo Stack" });

    // Vòng lặp chính Hierholzer
    while (stack.length > 0) {
        const u = stack[stack.length - 1];
        
        if (adj[u].length > 0) {
            // Còn cạnh để đi -> Đi tiếp
            const nextEdge = adj[u].shift(); // Lấy và xóa cạnh khỏi danh sách kề
            const v = nextEdge.to;

            // Nếu vô hướng, xóa chiều ngược lại
            if (!this.isDirected) {
                const reverseIdx = adj[v].findIndex(item => item.uniqueId === nextEdge.uniqueId);
                if (reverseIdx !== -1) {
                    adj[v].splice(reverseIdx, 1);
                }
            }

            stack.push(v);

            this.steps.push({ type: "highlight-edge", edgeIdx: nextEdge.originalIdx });
            this.steps.push({ type: "highlight-node", node: v, msg: `Đi tiếp: ${u} → ${v}` });

        } else {
            const finishedNode = stack.pop();
            circuit.push(finishedNode);
            
            this.steps.push({ 
                type: "highlight-node", 
                node: finishedNode, 
                msg: `Hết đường tại ${finishedNode}. Thêm vào mạch kết quả.` 
            });
        }
    }

    const finalPath = circuit.reverse();

    this.log(`Hoàn thành Hierholzer.`);

    this.steps.push({
        type: "flow-update",
        msg: "Đã tìm thấy đường đi/chu trình Euler hoàn chỉnh.",
        highlightNodes: finalPath
    });

    const title = `Hierholzer Algorithm (${check.type === 'CIRCUIT' ? 'Chu trình' : 'Đường đi'})`;
    
    this.renderResultUniversal(
        finalPath, 
        "SEQUENCE", 
        title, 
        check.msg
    );
  }

  runDijkstra(startNode) {
    const hasNegativeWeight = this.graph.edges.some(e => e.capacity < 0);
    if (hasNegativeWeight) {
      this.log("Đồ thị có cạnh trọng số âm. Dijkstra không áp dụng được.");
      alert("Phát hiện cạnh có trọng số âm! Vui lòng sửa lại trọng số >= 0.");
      return;
    }

    const graph = {};
    this.graph.vertices.forEach((v) => (graph[v] = []));

    this.graph.edges.forEach((e) => {
      graph[e.from].push([e.to, e.capacity]);
      if (!this.isDirected) {
        graph[e.to].push([e.from, e.capacity]);
      }
    });

    const nodes = Object.keys(graph);
    const INF = Infinity;

    const distances = {};
    const predecessors = {};

    nodes.forEach((node) => {
      distances[node] = INF;
      predecessors[node] = null;
    });
    
    distances[startNode] = 0;
    const pq = new MinPriorityQueue();
    pq.enqueue(startNode, 0);

    this.steps = [];
    this.currentStep = 0;

    this.steps.push({
      type: "dijkstra-step",
      step: `🏁 Khởi tạo: Khoảng cách tại <span style="color:red">${startNode}</span> = 0.`,
      distances: { ...distances },
      highlightNodes: [startNode],
      highlightEdges: [],
    });

    while (!pq.isEmpty()) {
      const { element: currentNode, priority: currentDistance } = pq.dequeue();

      if (currentDistance > distances[currentNode]) continue;

      this.steps.push({
        type: "dijkstra-step",
        step: `Xét đỉnh: ${currentNode} (d=${currentDistance}).`,
        distances: { ...distances },
        highlightNodes: [currentNode],
        highlightEdges: [],
      });

      for (const [neighbor, weight] of graph[currentNode]) {
        const distance = currentDistance + weight;

        const edgeIdx = this.graph.edges.findIndex(
          (e) =>
            (e.from === currentNode && e.to === neighbor) ||
            (!this.isDirected && e.from === neighbor && e.to === currentNode)
        );

        // RELAXATION (Cập nhật nhãn)
        if (distance < distances[neighbor]) {
          this.steps.push({
            type: "dijkstra-step",
            step: `Cập nhật: ${currentNode}→${neighbor}. Khoảng cách mới (${distance})).`,
            distances: { ...distances },
            highlightNodes: [currentNode, neighbor],
            highlightEdges: [edgeIdx],
          });

          distances[neighbor] = distance;
          predecessors[neighbor] = currentNode;
          pq.enqueue(neighbor, distance);
        }
      }
      
      // Đánh dấu đỉnh đã xét xong
      this.steps.push({
        type: "dijkstra-step",
        step: `Đã chốt đỉnh ${currentNode}.`,
        distances: { ...distances },
        highlightNodes: [currentNode],
        highlightEdges: [],
      });
    }

    this.steps.push({
      type: "dijkstra-step",
      step: "Thuật toán hoàn tất.",
      distances: { ...distances },
      highlightNodes: [],
      highlightEdges: [],
    });

    this.distancesResult = distances;
    this.predecessorsResult = predecessors;
    
    let resultHTML = `<strong>Đường đi ngắn nhất từ <span style="color: #ff0000; font-size: 1.2em;">${startNode}</span>:</strong><br/><div style="text-align:left; font-size: 0.95em; margin-top: 5px;">`;

    this.graph.vertices.forEach(target => {
        if (target === startNode) return; 
        const dist = distances[target];
        
        const targetLabel = `<b style="color: #ff0000; font-size: 1.1em;">${target}</b>`;

        if (dist === INF) {
            resultHTML += `- Đến ${targetLabel}: Không thể tới (∞)<br/>`;
        } else {
            const path = this.reconstructPath(predecessors, startNode, target);
            resultHTML += `- Đến ${targetLabel}: <b>${dist} km</b> <br/>&nbsp;&nbsp; ↳ Lộ trình: ${path.join(" → ")}<br/>`;
        }
    });
    resultHTML += "</div>";

    const resultBox = document.getElementById("result-display");
    if(resultBox) {
        resultBox.innerHTML = resultHTML;
    }

    this.log(`Đã tìm đường đi ngắn nhất từ ${startNode} đến tất cả các vị trí còn lại.`);
  }

  bfsResidual(s, t) {
    const parent = {};
    const queue = [s];
    const visited = { [s]: true };

    while (queue.length > 0) {
      const u = queue.shift();
      if (u === t) break;

      this.graph.edges.forEach((edge, idx) => {
        // Cạnh thuận
        if (edge.from === u && !visited[edge.to]) {
          const residual = edge.capacity - (edge.flow || 0);
          if (residual > 0) {
            visited[edge.to] = true;
            parent[edge.to] = { from: u, edgeIdx: idx, dir: 1 };
            queue.push(edge.to);
          }
        }

        // Cạnh nghịch
        if (edge.to === u && !visited[edge.from]) {
          const backFlow = edge.flow || 0;
          if (backFlow > 0) {
            visited[edge.from] = true;
            parent[edge.from] = { from: u, edgeIdx: idx, dir: -1 };
            queue.push(edge.from);
          }
        }
      });
    }

    if (!visited[t]) return null;

    let curr = t;
    let minDelta = Infinity;
    const path = [];

    while (curr !== s) {
      const p = parent[curr];
      const edge = this.graph.edges[p.edgeIdx];
      const available =
        p.dir === 1 ? edge.capacity - (edge.flow || 0) : edge.flow || 0;

      minDelta = Math.min(minDelta, available);
      path.push(p);
      curr = p.from;
    }

    return { path: path.reverse(), minDelta };
  }

  runFord_Fulkerson() {
    if (!this.graph.vertices || this.graph.vertices.length < 2) {
      this.log("Đồ thị không hợp lệ (cần ít nhất 2 đỉnh).");
      return;
    }

    // Lấy source (s) và sink (t)
    const sInput = document.getElementById("source-input");
    const tInput = document.getElementById("sink-input");

    let s = sInput?.value?.trim() || this.graph.vertices[0];
    let t = tInput?.value?.trim() || this.graph.vertices[this.graph.vertices.length - 1];

    if (!this.graph.vertices.includes(s)) s = this.graph.vertices[0];
    if (!this.graph.vertices.includes(t)) t = this.graph.vertices[this.graph.vertices.length - 1];

    if (s === t) {
      this.log("Lỗi: Nguồn (Source) và Đích (Sink) phải khác nhau.");
      this.renderResultUniversal([], "SEQUENCE", "Ford-Fulkerson Error", "Nguồn và Đích trùng nhau!");
      return;
    }

    this.log(`Bắt đầu Ford–Fulkerson (Edmonds–Karp) từ ${s} → ${t}`);

    // Khởi tạo luồng = 0
    this.graph.edges.forEach((e) => (e.flow = 0));
    this.steps = [];
    this.currentStep = 0;

    let maxFlow = 0;

    this.steps.push({
      type: "flow-update",
      msg: `Khởi tạo: Luồng = 0. Tìm đường tăng từ ${s} đến ${t}...`,
      highlightNodes: [s, t],
    });

    while (true) {
      const result = this.bfsResidual(s, t);
      if (!result) break;

      const { path, minDelta } = result;
      maxFlow += minDelta;

      const edgeIndices = path.map((p) => p.edgeIdx);

      this.steps.push({
        type: "highlight-path",
        msg: `Tìm thấy đường tăng, khả năng thông qua Δ = ${minDelta}`,
        highlightEdges: edgeIndices,
      });

      // Cập nhật luồng
      path.forEach((p) => {
        const edge = this.graph.edges[p.edgeIdx];
        if (p.dir === 1) {
          edge.flow += minDelta; // cạnh thuận
        } else {
          edge.flow -= minDelta; // cạnh nghịch
        }
      });

      this.steps.push({
        type: "flow-update",
        msg: `Cập nhật luồng trên mạng. Tổng luồng hiện tại = ${maxFlow}`,
        highlightEdges: edgeIndices,
      });
    }

    this.log(`Luồng cực đại (Max Flow) = ${maxFlow}`);

    this.steps.push({
      type: "flow-update",
      msg: `Luồng cực đại = ${maxFlow}`,
      highlightNodes: [s, t],
    });
    
    const flowEdges = this.graph.edges
        .filter(e => e.flow > 0)
        .map(e => ({
            u: e.from,
            v: e.to,
            w: `${e.flow} / ${e.capacity}`, 
            status: 'selected'
        }));

    if (flowEdges.length === 0 && maxFlow === 0) {
        this.renderResultUniversal(
            [], 
            "SEQUENCE", 
            "Ford-Fulkerson Max Flow", 
            `Không tìm thấy đường đi từ ${s} đến ${t}. Max Flow = 0`
        );
    } else {
        this.renderResultUniversal(
            flowEdges, 
            "EDGE_LIST", 
            "Ford-Fulkerson Result", 
            `Luồng cực đại từ <b style="color:#00f2ff">${s}</b> đến <b style="color:#ffaa00">${t}</b>: <span style="font-size:1.5em; color:#00ff99; font-weight:bold">${maxFlow}</span>`
        );
    }
  }

  autoPlay() {
    if (this.currentStep >= this.steps.length) {
      this.log("Algorithm playback finished");
      return;
    }

    this.isRunning = true;
    this.isPaused = false;

    const step = this.steps[this.currentStep];

    if (step.msg) this.log(step.msg);
    if (step.step) this.log(step.step);

    if (step.type === "highlight-node") {
      this.drawGraph([step.node]);
    } else if (step.type === "highlight-edge") {
      this.drawGraph([], [step.edgeIdx]);
    } else if (step.type === "highlight-path") {
      this.drawGraph([], step.highlightEdges || []);
    } else if (step.type === "flow-update") {
      this.drawGraph(step.highlightNodes || [], step.highlightEdges || []);
    } else if (step.type === "dijkstra-step") {
      this.drawGraph(step.highlightNodes || [], step.highlightEdges || []);
    }

    this.currentStep++;

    if (!this.isPaused) {
      setTimeout(() => this.autoPlay(), this.animationSpeed);
    }
  }

  pause() {
    this.isPaused = true;
    this.log("Paused algorithm playback");
  }

  nextStep() {
    if (this.currentStep >= this.steps.length) {
      this.log("Algorithm playback finished");
      return;
    }

    this.isPaused = true;
    const step = this.steps[this.currentStep];

    if (step.type === "highlight-node") {
      this.drawGraph([step.node]);
    } else if (step.type === "highlight-edge") {
      this.drawGraph([], [step.edgeIdx]);
    } else if (step.type === "highlight-path") {
      this.drawGraph([], step.highlightEdges || []);
    } else if (step.type === "flow-update" || step.type === "dijkstra-step") {
      this.drawGraph(step.highlightNodes || [], step.highlightEdges || []);
    }

    this.currentStep++;
  }

  dotProduct(u, v) {
    if (!u || !v || u.length !== v.length) return null;
    return u.reduce((sum, val, idx) => sum + val * v[idx], 0);
  }

  log(msg) {
    console.log(`[GraphVisualizer] ${msg}`);
    const logContainer = document.getElementById("log-display");
    if (!logContainer) return;
    const p = document.createElement("p");
    p.className = "log-entry";
    p.textContent = msg;
    logContainer.appendChild(p);
    logContainer.scrollTop = logContainer.scrollHeight;
  }

  updateMatrixDisplay() {
    const container = document.getElementById("matrix-display");
    if (!container) return;
    const vertices = this.graph.vertices;
    const edges = this.graph.edges;

    if (!vertices.length) {
      container.innerHTML = "<p style='color:#777; font-style:italic'>Chưa có dữ liệu.</p>";
      return;
    }

    let html = "<table class='matrix-table'>";
    html += "<tr><th style='background:transparent; border:none'></th>" + 
            vertices.map((v) => `<th>${v}</th>`).join("") + 
            "</tr>";

    vertices.forEach((u) => {
      html += "<tr>";
      html += `<th>${u}</th>`;
      vertices.forEach((v) => {
        const edge = edges.find((e) => 
            (e.from === u && e.to === v) || 
            (!this.isDirected && e.from === v && e.to === u)
        );
        
        let val = edge ? edge.capacity : 0;
        let cellStyle = val !== 0 ? "color:#00ff99; font-weight:bold" : "color:#444";
        
        html += `<td style="${cellStyle}">${val}</td>`;
      });
      html += "</tr>";
    });

    html += "</table>";
    container.innerHTML = html;
  }

  isBipartite() {
    const vertices = this.graph.vertices;
    const edges = this.graph.edges;
    if (!vertices.length) return false;

    const color = {}; 
    const queue = [];

    for (const start of vertices) {
      if (color[start] !== undefined) continue;
      color[start] = 0;
      queue.push(start);

      while (queue.length) {
        const u = queue.shift();
        const neighbors = edges
          .filter((e) =>
            this.isDirected ? e.from === u : e.from === u || e.to === u
          )
          .map((e) => (e.from === u ? e.to : e.from));

        for (const v of neighbors) {
          if (color[v] === undefined) {
            color[v] = 1 - color[u];
            queue.push(v);
          } else if (color[v] === color[u]) {
            this.log(
              `Đồ thị không phải đồ thị 2 phía (vấn đề tại ${u} và ${v})`
            );
            return false;
          }
        }
      }
    }

    this.log("Đồ thị là đồ thị 2 phía");
    return true;
  }

  updateEdgeListDisplay() {
    const box = document.getElementById("edgelist-display");
    if (!box) return;

    if (!this.graph.edges.length) {
      box.innerHTML = "<p style='color:#777; font-style:italic'>Chưa có dữ liệu cạnh.</p>";
      return;
    }

    let html = '<div class="rep-flow">';
    this.graph.edges.forEach((e) => {
      // Format: A → B (w)
      const arrow = this.isDirected ? "→" : "—";
      html += `
        <div class="rep-chip">
            <span style="color:#00f2ff">${e.from}</span> 
            <span style="color:#ff00de; font-weight:bold; margin:0 2px">${arrow}</span> 
            <span style="color:#00f2ff">${e.to}</span>
            <span class="rep-weight">(${e.capacity})</span>
        </div>`;
    });
    html += "</div>";

    box.innerHTML = html;
  }

  updateAdjListDisplay() {
    const box = document.getElementById("adjlist-display");
    if (!box) return;

    if (!this.graph.vertices.length) {
      box.innerHTML = "<p style='color:#777; font-style:italic'>Chưa có dữ liệu đỉnh.</p>";
      return;
    }

    const adj = this.edgeListToAdjList(this.graph.vertices, this.graph.edges);

    let html = '<div style="display:flex; flex-direction:column; gap:8px;">';
    for (const u in adj) {
      // Nếu đỉnh cô lập (không có kề), hiện chữ (Trống)
      const neighborsHtml = adj[u].length > 0 
        ? adj[u].map(n => `
            <span class="rep-chip" style="font-size:0.8em; padding:2px 6px;">
                ${n.node} <span class="rep-weight">${n.weight}</span>
            </span>
          `).join("")
        : "<span style='color:#555; font-size:0.8em; font-style:italic'>(Trống)</span>";

      html += `
        <div style="display:flex; align-items:center; flex-wrap:wrap; gap:5px; border-bottom:1px dashed #333; padding-bottom:4px;">
            <strong style="color:#00ff99; min-width:40px;">${u}:</strong>
            <div style="display:flex; flex-wrap:wrap; gap:4px;">
                ${neighborsHtml}
            </div>
        </div>`;
    }
    html += "</div>";

    box.innerHTML = html;
  }
  
  edgeListToAdjList(nodes, edges) {
    const adj = {};
    nodes.forEach((n) => (adj[n] = []));

    edges.forEach((e) => {
      adj[e.from].push({ node: e.to, weight: e.capacity });
      if (!this.isDirected) {
        adj[e.to].push({ node: e.from, weight: e.capacity });
      }
    });

    return adj;
  }
  adjListToEdgeList(adj) {
    const edges = [];
    for (const u in adj) {
      adj[u].forEach((nei) => {
        edges.push({ from: u, to: nei.node, capacity: nei.weight });
      });
    }
    return edges;
  }
  edgeListToAdjMatrix(nodes, edges) {
    const n = nodes.length;
    const INF = Infinity;
    const matrix = Array.from({ length: n }, () => Array(n).fill(INF));

    nodes.forEach((v, i) => (matrix[i][i] = 0));

    edges.forEach((e) => {
      const i = nodes.indexOf(e.from);
      const j = nodes.indexOf(e.to);
      matrix[i][j] = e.capacity;

      if (!this.isDirected) matrix[j][i] = e.capacity;
    });

    return matrix;
  }
  adjMatrixToEdgeList(nodes, matrix) {
    const edges = [];
    const INF = Infinity;

    for (let i = 0; i < nodes.length; i++) {
      for (let j = 0; j < nodes.length; j++) {
        if (matrix[i][j] !== INF && i !== j) {
          edges.push({
            from: nodes[i],
            to: nodes[j],
            capacity: matrix[i][j],
          });
        }
      }
    }
    return edges;
  }
  adjListToAdjMatrix(nodes, adj) {
    const INF = Infinity;
    const n = nodes.length;
    const matrix = Array.from({ length: n }, () => Array(n).fill(INF));

    nodes.forEach((v, i) => (matrix[i][i] = 0));

    for (let u in adj) {
      const i = nodes.indexOf(u);
      adj[u].forEach((nei) => {
        const j = nodes.indexOf(nei.node);
        matrix[i][j] = nei.weight;
      });
    }

    return matrix;
  }
  adjMatrixToAdjList(nodes, matrix) {
    const adj = {};
    const INF = Infinity;

    nodes.forEach((n) => (adj[n] = []));

    for (let i = 0; i < nodes.length; i++) {
      for (let j = 0; j < nodes.length; j++) {
        if (matrix[i][j] !== INF && i !== j) {
          adj[nodes[i]].push({
            node: nodes[j],
            weight: matrix[i][j],
          });
        }
      }
    }
    return adj;
  }
}

class MinPriorityQueue {
  constructor() {
    this.data = [];
  }
  enqueue(element, priority) {
    this.data.push({ element, priority });
    this.data.sort((a, b) => a.priority - b.priority);
  }
  dequeue() {
    return this.data.shift();
  }
  isEmpty() {
    return this.data.length === 0;
  }
}

window.addEventListener("DOMContentLoaded", () => {
  const visualizer = new GraphVisualizer();
  visualizer.graph = { vertices: [], edges: [] };
  visualizer.positions = {};
  visualizer.drawGraph();
  visualizer.updateUIForAlgorithm();
  visualizer.updateAlgorithmIntro();
  
  // --- Nút chuyển đổi biểu diễn ---
  document
    .getElementById("show-edgelist-btn")
    ?.addEventListener("click", () => {
      document.getElementById("edgelist-display").style.display = "block";
      document.getElementById("adjlist-display").style.display = "none";
      document.getElementById("matrix-display").style.display = "none";
      visualizer.updateEdgeListDisplay();
    });

  document.getElementById("show-adjlist-btn")?.addEventListener("click", () => {
    document.getElementById("edgelist-display").style.display = "none";
    document.getElementById("adjlist-display").style.display = "block";
    document.getElementById("matrix-display").style.display = "none";
    visualizer.updateAdjListDisplay();
  });

  document.getElementById("show-matrix-btn")?.addEventListener("click", () => {
    document.getElementById("edgelist-display").style.display = "none";
    document.getElementById("adjlist-display").style.display = "none";
    document.getElementById("matrix-display").style.display = "block";
    visualizer.updateMatrixDisplay();
  });
  document
    .getElementById("check-bipartite-btn")
    ?.addEventListener("click", () => {
      visualizer.isBipartite();
    });
});