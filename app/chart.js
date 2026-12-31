// Draws odds or units over time as steps, `lines` being [{ name, points: [[time, value or null]] }].
// Odds have a logarithmic scale, as from 1.50 to 3.00 is as much as from 3.00 to 6.00, and the chosen format.
// Pointing at the chart shows the values then. A new `key` draws the lines from the start.
function chart(target, key, lines, { start = 0, end, isOdds }) {
  const el = $(target), from = Math.max(start, Math.min(...lines.flatMap(line => line.points.map(([t]) => t))));
  const drawn = lines.map(({ name, points }, i) => {
    const before = points.findLast(([t]) => t < from);   // still the price when the period starts
    const colour = `line${i && i === lines.length - 1 ? 2 : i}`;   // of style.css: the first, the middle and the last
    return { name, colour, points: [...(before ? [[from, before[1]]] : []), ...points.filter(([t]) => t >= from && t <= end)] };
  });
  const values = drawn.flatMap(line => line.points.map(([, v]) => v)).filter(v => v != null);
  if (!values.length) {
    el.onpointermove = el.onpointerleave = null;
    return show(target, '<p class="empty">No prices for these choices.</p>');
  }

  const width = el.clientWidth || 420, height = 190, left = isOdds ? 48 : 40, right = width - 26, top = 8, bottom = height - 22;
  const [scale, back] = isOdds ? [Math.log, Math.exp] : [v => v, v => v];
  const lowest = scale(Math.min(...values)), highest = scale(Math.max(...values));
  const room = (highest - lowest) * 0.06 || (isOdds ? 0.03 : 1), low = lowest - room, high = highest + room;
  const x = t => left + (t - from) / (end - from || 1) * (right - left);
  const y = v => bottom - (scale(v) - low) / (high - low) * (bottom - top);

  const grid = [0, 1, 2, 3].map(i => {
    const v = back(low + (high - low) * i / 3), t = from + (end - from) * i / 3;
    return `<path d="M${left} ${y(v)}H${right}"/>
      <text x="${left - 6}" y="${y(v) + 4}" text-anchor="end">${isOdds ? oddsText(v) : num(v, 0)}</text>
      <text x="${x(t)}" y="${height - 4}" text-anchor="${['start', 'middle', 'middle', 'end'][i]}">${
        end - from > 2 * DAY ? shortDate(t) : clock(t)}</text>`;
  });
  const paths = drawn.map(({ points, colour }) => {
    let d = '', open = false;
    for (const [t, v] of points) {
      if (v != null) d += open ? `H${x(t)}V${y(v)}` : `M${x(t)} ${y(v)}`;
      else if (open) d += `H${x(t)}`;
      open = v != null;
    }
    return `<path class="line ${colour}" d="${d}${open ? `H${x(end)}` : ''}"/>`;
  });
  show(target, `<figcaption></figcaption>
    <svg data-id="${key}" viewBox="0 0 ${width} ${height}" role="img" aria-label="Chart over time">${[...grid, ...paths].join('')}</svg>
    <i class="cursor"></i>`);

  // Pointing moves the cursor and changes the values, the drawing stays as it is
  const text = isOdds ? oddsText : num;
  const point = time => {
    el.at = time;
    const at = Math.min(Math.max(time ?? end, from), end);
    el.querySelector('.cursor').style = time == null ? 'display: none' : `transform: translateX(${x(at)}px)`;
    el.querySelector('figcaption').innerHTML = `<small>${when(at)}</small>` + drawn.map(({ name, colour, points }) =>
      `<span class="${colour}">${name} ${text(points.findLast(([t]) => t <= at)?.[1])}</span>`).join('');
  };
  point(el.at);
  el.onpointermove = event => {
    const across = (event.clientX - el.getBoundingClientRect().left - left) / (right - left);
    point(from + across * (end - from));
  };
  el.onpointerleave = () => point(null);
}
