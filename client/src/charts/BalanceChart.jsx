import { useEffect, useRef, useState } from 'react';
import { compactMoney, fullDate, money, shortDate, signedMoney } from '../format.js';
import { Chart, theme } from './setup.js';

const fade = (ctx, area, color, strength) => {
  const gradient = ctx.createLinearGradient(0, area.top, 0, area.bottom);
  gradient.addColorStop(0, `${color}${strength}`);
  gradient.addColorStop(1, `${color}00`);
  return gradient;
};

/** Draws the highlighted stretch between the two handles, with the change above it. */
const selectionPlugin = {
  id: 'selection',
  afterDatasetsDraw(chart) {
    const { ctx, chartArea: area } = chart;
    const points = chart.getDatasetMeta(0).data;
    const { start, end, label } = chart.$selection;
    if (!points[start] || !points[end]) return;
    const [a, b] = [points[start], points[end]];

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(a.x, area.bottom);
    for (let i = start; i <= end; i++) ctx.lineTo(points[i].x, points[i].y);
    ctx.lineTo(b.x, area.bottom);
    ctx.fillStyle = fade(ctx, area, theme.accent, '99');
    ctx.fill();

    ctx.strokeStyle = `${theme.accent}80`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (const p of [a, b]) { ctx.moveTo(p.x, area.top - 6); ctx.lineTo(p.x, area.bottom); }
    ctx.stroke();

    ctx.fillStyle = theme.text;
    for (const p of [a, b]) { ctx.beginPath(); ctx.arc(p.x, p.y, 7, 0, Math.PI * 2); ctx.fill(); }

    ctx.font = `600 15px ${Chart.defaults.font.family}`;
    ctx.fillStyle = theme.accent;
    ctx.textAlign = 'center';
    const half = ctx.measureText(label).width / 2;
    const x = Math.min(Math.max((a.x + b.x) / 2, area.left + half), area.right - half);
    ctx.fillText(label, x, area.top - 16);
    ctx.restore();
  },
};

/** Total balance over time. Drag either handle, or use the arrow keys, to measure any stretch. */
export function BalanceChart({ series, currency }) {
  const canvas = useRef(null);
  const chart = useRef(null);
  const last = series.length - 1;
  const [range, setRange] = useState(() => [Math.round(last * 0.45), Math.round(last * 0.75)]);
  // A new time range can be shorter than the old one.
  const [start, end] = range[1] <= last ? range : [Math.round(last * 0.45), last];
  const change = series[end].balance - series[start].balance;
  const label = `${change < 0 ? '▼' : '▲'} ${signedMoney(change, currency)}`;

  const move = (which, index) =>
    setRange(which === 0 ? [Math.min(Math.max(index, 0), end - 1), end] : [start, Math.max(Math.min(index, last), start + 1)]);

  useEffect(() => {
    const instance = new Chart(canvas.current, {
      type: 'line',
      data: {
        labels: series.map((d) => d.day),
        datasets: [{
          data: series.map((d) => d.balance),
          borderColor: theme.purple, borderWidth: 2, borderJoinStyle: 'round',
          pointRadius: 0, pointHoverRadius: 5, pointHoverBackgroundColor: theme.purple,
          fill: 'start',
          backgroundColor: ({ chart: c }) => (c.chartArea ? fade(c.ctx, c.chartArea, theme.purple, '47') : 'transparent'),
        }],
      },
      options: {
        layout: { padding: { top: 40, right: 8, left: 0 } },
        interaction: { mode: 'index', intersect: false },
        scales: {
          x: {
            grid: { display: false }, border: { color: theme.line, dash: [4, 4] },
            ticks: { maxTicksLimit: 6, maxRotation: 0, callback: (_, i) => shortDate(series[i].day) },
          },
          y: {
            grid: { color: theme.line }, border: { display: false },
            ticks: { maxTicksLimit: 5, callback: (value) => compactMoney(value, currency) },
          },
        },
        plugins: {
          tooltip: {
            displayColors: false,
            callbacks: { title: ([item]) => fullDate(series[item.dataIndex].day), label: (item) => money(item.raw, currency) },
          },
        },
      },
      plugins: [{ id: 'selectionState', beforeInit: (c) => { c.$selection = { start: 0, end: 0, label: '' }; } }, selectionPlugin],
    });
    chart.current = instance;
    return () => instance.destroy();
  }, [series, currency]);

  useEffect(() => {
    chart.current.$selection = { start, end, label };
    chart.current.draw();
  }, [start, end, label, series, currency]);

  // Dragging: grab whichever handle is within reach of the pointer.
  const dragging = useRef(null);
  const pointerX = (event) => event.nativeEvent.offsetX;
  const onPointerDown = (event) => {
    const points = chart.current.getDatasetMeta(0).data;
    const distances = [start, end].map((i) => Math.abs(points[i].x - pointerX(event)));
    const nearest = distances[0] <= distances[1] ? 0 : 1;
    if (distances[nearest] > 26) return;
    dragging.current = nearest;
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const onPointerMove = (event) => {
    if (dragging.current === null) return;
    move(dragging.current, Math.round(chart.current.scales.x.getValueForPixel(pointerX(event))));
  };
  const stop = () => { dragging.current = null; };

  return (
    <div className="balance-chart">
      <div className="balance-plot">
        <canvas ref={canvas} role="img"
          aria-label={`Line chart of your total balance, from ${money(series[0].balance, currency)} on ${fullDate(series[0].day)} to ${money(series[last].balance, currency)} on ${fullDate(series[last].day)}.`}
          onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={stop} onPointerCancel={stop} />
      </div>
      <div className="range-controls">
        {[['Start', start, 0], ['End', end, 1]].map(([name, index, which]) => (
          <label key={name}>
            <span>{name}</span>
            <input type="range" min={0} max={last} value={index} aria-valuetext={fullDate(series[index].day)}
              onChange={(e) => move(which, Number(e.target.value))} />
            <span className="range-date">{shortDate(series[index].day)}</span>
          </label>
        ))}
      </div>
    </div>
  );
}
