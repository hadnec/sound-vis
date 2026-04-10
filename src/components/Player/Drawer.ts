import * as d3 from 'd3';
import { IOptions } from './interface';

class Drawer {
  private buffer: AudioBuffer;
  private parent: HTMLElement;
  private svg?: d3.Selection<SVGSVGElement, unknown, null, undefined>;
  private cursorGroup?: d3.Selection<SVGGElement, unknown, null, undefined>;
  private xScale?: d3.ScaleLinear<number, number>;
  private onSeekStartCallback?: () => void;
  private onSeekingCallback?: (time: number) => void;
  private onSeekEndCallback?: (time: number) => void;
  private onSeekClickCallback?: (time: number) => void;
  private duration: number;
  private theme: 'light' | 'dark' = 'light';

  constructor(buffer: AudioBuffer, parent: HTMLElement) {
    this.buffer = buffer;
    this.parent = parent;
    this.duration = buffer.duration;
  }

  public formatTime(seconds: number, showMs: boolean = false) {
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    const formatted = `${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s}`;
    if (showMs) {
      const ms = Math.floor((seconds % 1) * 100);
      return `${formatted}.${ms < 10 ? '0' : ''}${ms}`;
    }
    return formatted;
  }

  public generateWaveform(
    audioData: number[],
    options: IOptions
  ) {
    const {
      margin = { top: 45, bottom: 20, left: 20, right: 20 },
      height = this.parent.clientHeight || 300,
      width = this.parent.clientWidth || 800,
      padding = 1,
      theme = 'light'
    } = options;

    const isDark = theme === 'dark';
    const gridColor = isDark ? '#374151' : '#e5e7eb';
    const textColor = isDark ? '#9ca3af' : '#9ca3af';
    const waveColor = isDark ? '#4ade80' : '#74c67a';

    const domain = d3.extent(audioData);

    this.xScale = d3
      .scaleLinear()
      .domain([0, this.duration])
      .range([margin.left, width - margin.right]);

    const yScale = d3
      .scaleLinear()
      .domain([0, 1])
      .range([0, height - margin.top - margin.bottom]);

    const svg = d3.create('svg');

    svg
      .style('width', '100%')
      .style('height', '100%')
      .style('display', 'block');

    // Add grid lines
    svg
      .append('g')
      .attr('stroke-width', 0.5)
      .attr('stroke', gridColor)
      .call(g =>
        g
          .append('g')
          .selectAll('line')
          .data(this.xScale!.ticks(Math.ceil(this.duration / 30)))
          .join('line')
          .attr('x1', (d: d3.NumberValue) => 0.5 + this.xScale!(d))
          .attr('x2', (d: d3.NumberValue) => 0.5 + this.xScale!(d))
          .attr('y1', 0)
          .attr('y2', height)
      )
      .call(g =>
        g
          .append('g')
          .selectAll('line')
          .data(d3.scaleLinear().domain([-1, 1]).range([margin.top, height - margin.bottom]).ticks(5))
          .join('line')
          .attr('y1', (d: number) => d)
          .attr('y2', (d: number) => d)
          .attr('x1', 0)
          .attr('x2', width)
      );

    // Draw waveform
    const g = svg
      .append('g')
      .attr('transform', `translate(0, ${height / 2})`)
      .attr('fill', waveColor);

    const band = (width - margin.left - margin.right) / audioData.length;

    g.selectAll('rect')
      .data(audioData)
      .join('rect')
      .attr('fill', waveColor)
      .attr('height', d => Math.max(1, yScale(d)))
      .attr('width', () => Math.max(1, band * padding))
      .attr('x', (_, i) => margin.left + i * band)
      .attr('y', d => -Math.max(1, yScale(d)) / 2);

    // Add time axis at the top
    svg
      .append('g')
      .attr('transform', `translate(0, ${margin.top})`)
      .call(g => g.select('.domain').remove())
      .attr('stroke-width', 0)
      .style('color', textColor)
      .style('font-size', 11)
      .style('font-weight', 400)
      .call(
        d3.axisTop(this.xScale!)
          .ticks(Math.ceil(this.duration / 30))
          .tickFormat(d => this.formatTime(d as number))
          .tickSize(0)
          .tickPadding(8)
      );

    // Add invisible rect for catching drag events on the whole area
    // Placed here so it sits on top of the waveform and grid, catching all clicks
    svg
      .append('rect')
      .attr('width', width)
      .attr('height', height)
      .attr('fill', 'transparent')
      .style('cursor', 'pointer')
      .on('click', (event) => {
        const [x] = d3.pointer(event);
        const time = this.xScale!.invert(x);
        const clampedTime = Math.max(0, Math.min(time, this.duration));
        if (this.onSeekClickCallback) {
          this.onSeekClickCallback(clampedTime);
        }
      });

    // Add cursor
    this.cursorGroup = svg.append('g')
      .attr('transform', `translate(${this.xScale(0)}, 0)`)
      .style('cursor', 'ew-resize');

    // Vertical line
    this.cursorGroup.append('line')
      .attr('x1', 0)
      .attr('x2', 0)
      .attr('y1', margin.top)
      .attr('y2', height)
      .attr('stroke', '#3b82f6') // Tailwind blue-500
      .attr('stroke-width', 2);

    // Triangle on top
    const triangleSize = 8;
    this.cursorGroup.append('polygon')
      .attr('points', `-${triangleSize},${margin.top} ${triangleSize},${margin.top} 0,${margin.top + triangleSize}`)
      .attr('fill', '#3b82f6');

    // Time badge background
    this.cursorGroup.append('rect')
      .attr('class', 'cursor-bg')
      .attr('x', -26)
      .attr('y', margin.top - 30)
      .attr('width', 52)
      .attr('height', 18)
      .attr('rx', 4)
      .attr('fill', '#3b82f6');

    // Time badge text
    this.cursorGroup.append('text')
      .attr('class', 'cursor-time')
      .attr('x', 0)
      .attr('y', margin.top - 17)
      .attr('text-anchor', 'middle')
      .attr('fill', '#ffffff')
      .style('font-size', '10px')
      .style('font-family', 'monospace')
      .style('font-weight', 'bold')
      .style('user-select', 'none')
      .text('00:00.00');

    // Drag behavior for cursor
    const drag = d3.drag<SVGGElement, unknown>()
      .on('start', () => {
        if (this.onSeekStartCallback) this.onSeekStartCallback();
      })
      .on('drag', (event) => {
        let x = event.x;
        x = Math.max(margin.left, Math.min(x, width - margin.right));
        const time = this.xScale!.invert(x);
        this.updateCursor(time);
        if (this.onSeekingCallback) this.onSeekingCallback(time);
      })
      .on('end', (event) => {
        let x = event.x;
        x = Math.max(margin.left, Math.min(x, width - margin.right));
        const time = this.xScale!.invert(x);
        if (this.onSeekEndCallback) this.onSeekEndCallback(time);
      });

    this.cursorGroup.call(drag);

    this.svg = svg;
    return svg;
  }

  public clearData() {
    const rawData = this.buffer.getChannelData(0);
    const samples = (this.parent.clientWidth || 800) * 2; // High resolution
    const blockSize = Math.max(1, Math.floor(rawData.length / samples));
    const filteredData = [];
    for (let i = 0; i < samples; i += 1) {
      const blockStart = blockSize * i;
      let sum = 0;
      for (let j = 0; j < blockSize; j += 1) {
        sum += Math.abs(rawData[blockStart + j]);
      }
      filteredData.push(sum / blockSize);
    }
    const multiplier = Math.max(...filteredData) ** -1;
    return filteredData.map(n => n * multiplier);
  }

  public init(theme: 'light' | 'dark' = 'light') {
    this.theme = theme;
    const audioData = this.clearData();
    const node = this.generateWaveform(audioData, { theme });
    this.parent.innerHTML = ''; // Clear previous
    this.parent.appendChild(node.node() as Element);
  }

  public updateCursor(time: number) {
    if (this.cursorGroup && this.xScale) {
      const x = this.xScale(time);
      this.cursorGroup.attr('transform', `translate(${x}, 0)`);
      this.cursorGroup.select('.cursor-time').text(this.formatTime(time, true));
    }
  }

  public onSeekStart(callback: () => void) {
    this.onSeekStartCallback = callback;
  }

  public onSeeking(callback: (time: number) => void) {
    this.onSeekingCallback = callback;
  }

  public onSeekEnd(callback: (time: number) => void) {
    this.onSeekEndCallback = callback;
  }

  public onSeekClick(callback: (time: number) => void) {
    this.onSeekClickCallback = callback;
  }
}

export default Drawer;
