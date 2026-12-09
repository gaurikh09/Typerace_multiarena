import React, { useState } from 'react';

const ROWS = ['1234567890', 'qwertyuiop', 'asdfghjkl', 'zxcvbnm'];

export default function KeyboardHeatmap({ data = {} }) {
  const [selectedKey, setSelectedKey] = useState(null);

  const entries = Object.entries(data)
    .filter(([, s]) => s?.presses >= 5)
    .map(([k, s]) => ({
      key: k,
      presses: s.presses,
      errors: s.errors,
      rate: s.presses ? (s.errors / s.presses) * 100 : 0,
    }))
    .sort((a, b) => b.rate - a.rate);

  const weakest = entries.slice(0, 3).filter((e) => e.errors > 0);
  const active = selectedKey
    ? {
        key: selectedKey,
        presses: data[selectedKey]?.presses || 0,
        errors: data[selectedKey]?.errors || 0,
        rate: data[selectedKey]?.presses
          ? (data[selectedKey].errors / data[selectedKey].presses) * 100
          : 0,
      }
    : weakest[0] || null;

  return (
    <div className="keyboard-diagnostic">
      <div className="heatmap" role="group" aria-label="Interactive keyboard error heatmap">
        {ROWS.map((row) => (
          <div key={row}>
            {[...row].map((k) => {
              const stat = data?.[k];
              const rate = stat?.presses ? stat.errors / stat.presses : 0;
              const isSelected = selectedKey === k;
              return (
                <button
                  type="button"
                  key={k}
                  className={isSelected ? 'heatmap-key selected' : 'heatmap-key'}
                  onClick={() => setSelectedKey(k)}
                  onMouseEnter={() => setSelectedKey(k)}
                  style={
                    rate > 0
                      ? {
                          background: `color-mix(in srgb, var(--error) ${Math.min(82, rate * 220 + 12)}%, var(--bg))`,
                          borderColor:
                            rate > 0.06
                              ? 'color-mix(in srgb, var(--error) 70%, var(--border))'
                              : undefined,
                        }
                      : undefined
                  }
                  title={`${k.toUpperCase()}: ${stat?.errors || 0} errors / ${stat?.presses || 0} presses`}
                >
                  {k}
                </button>
              );
            })}
          </div>
        ))}
      </div>

      <div className="heatmap-inspector">
        {active ? (
          <div className="inspector-readout">
            <kbd>{active.key.toUpperCase()}</kbd>
            <span>
              <strong>{active.rate.toFixed(1)}%</strong> error rate ({active.errors} mistakes in{' '}
              {active.presses} presses)
            </span>
          </div>
        ) : (
          <span className="muted small-text">
            Hover or click any key to inspect recorded accuracy telemetry.
          </span>
        )}

        {weakest.length > 0 && (
          <div className="weakest-chips">
            <span className="muted small-text">Focus keys:</span>
            {weakest.map((w) => (
              <button
                type="button"
                key={w.key}
                className="weak-chip"
                onClick={() => setSelectedKey(w.key)}
              >
                <kbd>{w.key.toUpperCase()}</kbd> {w.rate.toFixed(1)}%
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
