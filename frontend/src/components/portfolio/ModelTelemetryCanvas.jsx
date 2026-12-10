import { useEffect, useState } from "react";

const LAYERS = [
  {
    id: "input",
    name: "Tokenize",
    tensor: "[B, 512]",
    detail: "Subword token IDs + attention mask",
    nodes: [40, 78, 116],
  },
  {
    id: "encoder",
    name: "DeBERTa-v3",
    tensor: "[B, 512, 768]",
    detail: "Disentangled relative attention encoder",
    nodes: [26, 60, 96, 130],
  },
  {
    id: "pool",
    name: "Pooling",
    tensor: "[B, 768]",
    detail: "Weighted sequence attention pooling",
    nodes: [42, 78, 114],
  },
  {
    id: "head",
    name: "Classifier",
    tensor: "[B, 4]",
    detail: "MCQ option logits · Kaggle 0.75644",
    nodes: [58, 98],
  },
];

const LAYER_X = [44, 144, 248, 348];

// Normalized convergence curve points (epoch 1 -> 10) for smooth SVG rendering
const LOSS_POINTS = [
  [0, 14],
  [28, 22],
  [56, 36],
  [84, 52],
  [112, 65],
  [140, 74],
  [168, 80],
  [196, 84],
  [224, 87],
  [252, 89],
];

const VAL_POINTS = [
  [0, 78],
  [28, 68],
  [56, 54],
  [84, 42],
  [112, 33],
  [140, 27],
  [168, 22],
  [196, 18],
  [224, 15],
  [252, 14],
];

function toPolyline(points) {
  return points.map(([x, y]) => `${x},${y}`).join(" ");
}

/**
 * Interactive ML forward-pass topology and convergence monitor.
 * Anchored to the DeBERTa-v3-base pipeline from Gaurav's Kaggle MCQ project.
 */
export default function ModelTelemetryCanvas({ runNonce = 1, bestScore = "0.75644" }) {
  const [activeLayer, setActiveLayer] = useState(1);
  const [sweepStep, setSweepStep] = useState(-1);

  useEffect(() => {
    const reduced =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (reduced) {
      setSweepStep(-1);
      return undefined;
    }

    let step = 0;
    setSweepStep(0);
    const id = setInterval(() => {
      step += 1;
      if (step >= LAYERS.length) {
        setSweepStep(-1);
        clearInterval(id);
      } else {
        setSweepStep(step);
      }
    }, 180);

    return () => clearInterval(id);
  }, [runNonce]);

  const currentLayer = LAYERS[activeLayer] ?? LAYERS[1];

  return (
    <div className="ml-viz" aria-label="Interactive neural pipeline visualizer">
      <div className="ml-viz-head">
        <div className="ml-viz-title-wrap">
          <span className="ml-viz-dot" aria-hidden="true" />
          <span className="ml-viz-title">Forward Pass · DeBERTa-v3-base</span>
        </div>
        <span className="ml-viz-tag">Kaggle {bestScore}</span>
      </div>

      <div className="ml-viz-graph-wrap">
        <svg
          viewBox="0 0 392 156"
          className="ml-viz-svg"
          role="img"
          aria-label="Neural network layer topology from Tokenize to Classifier"
        >
          {/* Subtle coordinate grid */}
          <defs>
            <pattern id="mlGrid" width="24" height="24" patternUnits="userSpaceOnUse">
              <path
                d="M 24 0 L 0 0 0 24"
                fill="none"
                stroke="rgba(226, 232, 240, 0.045)"
                strokeWidth="1"
              />
            </pattern>
          </defs>
          <rect width="392" height="156" fill="url(#mlGrid)" rx="4" />

          {/* Synaptic edges between adjacent layers */}
          {LAYERS.slice(0, -1).map((layer, lIdx) => {
            const nextLayer = LAYERS[lIdx + 1];
            const x1 = LAYER_X[lIdx];
            const x2 = LAYER_X[lIdx + 1];
            const isHot =
              sweepStep === lIdx ||
              sweepStep === lIdx + 1 ||
              activeLayer === lIdx ||
              activeLayer === lIdx + 1;

            return layer.nodes.flatMap((y1, n1) =>
              nextLayer.nodes.map((y2, n2) => (
                <line
                  key={`${lIdx}-${n1}-${n2}`}
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  className={`ml-edge${isHot ? " is-hot" : ""}`}
                />
              ))
            );
          })}

          {/* Layer nodes */}
          {LAYERS.map((layer, lIdx) => {
            const x = LAYER_X[lIdx];
            const isSelected = activeLayer === lIdx;
            const isSwept = sweepStep === lIdx;

            return (
              <g
                key={layer.id}
                className={`ml-layer-group${isSelected ? " is-selected" : ""}${isSwept ? " is-swept" : ""}`}
                onMouseEnter={() => setActiveLayer(lIdx)}
                onClick={() => setActiveLayer(lIdx)}
                style={{ cursor: "pointer" }}
              >
                {layer.nodes.map((y, nIdx) => (
                  <g key={nIdx}>
                    <circle cx={x} cy={y} r={isSelected || isSwept ? 8 : 6} className="ml-node-halo" />
                    <circle cx={x} cy={y} r={4} className="ml-node-core" />
                  </g>
                ))}
              </g>
            );
          })}
        </svg>
      </div>

      {/* Interactive layer selector pills for keyboard & screen-reader parity */}
      <div className="ml-layer-tabs" role="tablist" aria-label="Inspect model layers">
        {LAYERS.map((layer, idx) => (
          <button
            key={layer.id}
            type="button"
            role="tab"
            aria-selected={activeLayer === idx}
            className={`ml-layer-tab${activeLayer === idx ? " is-active" : ""}`}
            onClick={() => setActiveLayer(idx)}
          >
            {layer.name}
          </button>
        ))}
      </div>

      {/* Active layer tensor readout */}
      <div className="ml-viz-inspector">
        <div>
          <span className="ml-inspector-label">Tensor</span>
          <span className="ml-inspector-val">{currentLayer.tensor}</span>
        </div>
        <div className="ml-inspector-desc">{currentLayer.detail}</div>
      </div>

      {/* Convergence sparkline */}
      <div className="ml-curve-box">
        <div className="ml-curve-header">
          <span className="ml-curve-title">Optimization Dynamics (Illustrative)</span>
          <div className="ml-curve-legend">
            <span className="ml-legend-item ml-legend-item--loss">Train Loss</span>
            <span className="ml-legend-item ml-legend-item--val">Val Score</span>
          </div>
        </div>
        <svg viewBox="0 0 260 98" className="ml-curve-svg" aria-hidden="true">
          <line x1="0" y1="88" x2="260" y2="88" className="ml-axis-line" />
          <line x1="0" y1="48" x2="260" y2="48" className="ml-axis-line ml-axis-line--dashed" />
          <polyline
            key={`loss-${runNonce}`}
            points={toPolyline(LOSS_POINTS)}
            className="ml-curve-line ml-curve-line--loss"
          />
          <polyline
            key={`val-${runNonce}`}
            points={toPolyline(VAL_POINTS)}
            className="ml-curve-line ml-curve-line--val"
          />
          <circle cx="252" cy="14" r="3.5" className="ml-curve-peak" />
        </svg>
      </div>
    </div>
  );
}
