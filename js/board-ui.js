(function (global) {
  'use strict';

  const Xiangqi = (global.Xiangqi = global.Xiangqi || {});
  const { ROWS, COLS, RED, PIECE_INFO } = Xiangqi.Constants;

  const SVG_NS = 'http://www.w3.org/2000/svg';
  const CELL = 64;
  const PAD_X = 48;
  const PAD_Y = 50;
  const BOARD_W = PAD_X * 2 + CELL * (COLS - 1); // 608
  const BOARD_H = PAD_Y * 2 + CELL * (ROWS - 1); // 676

  function createSvgEl(tag, attrs = {}) {
    const el = document.createElementNS(SVG_NS, tag);
    Object.keys(attrs).forEach((k) => el.setAttribute(k, attrs[k]));
    return el;
  }

  class BoardUI {
    constructor(containerEl, options = {}) {
      this.container = containerEl;
      this.onSquareClick = options.onSquareClick || (() => {});
      this.flipped = false;
      this.selected = null;
      this.legalTargets = [];
      this.lastMove = null;
      this.hintMove = null;
      this.checkKingPos = null;

      this.buildDOM();
    }

    toDisplayCoords(r, c) {
      return this.flipped ? { dr: 9 - r, dc: 8 - c } : { dr: r, dc: c };
    }

    toBoardCoords(dr, dc) {
      return this.flipped ? { r: 9 - dr, c: 8 - dc } : { r: dr, c: dc };
    }

    coordToPercent(dr, dc) {
      return {
        xPct: ((PAD_X + dc * CELL) / BOARD_W) * 100,
        yPct: ((PAD_Y + dr * CELL) / BOARD_H) * 100
      };
    }

    coordToSvg(dr, dc) {
      return {
        x: PAD_X + dc * CELL,
        y: PAD_Y + dr * CELL
      };
    }

    buildDOM() {
      this.container.innerHTML = '';
      this.container.classList.add('board-stage');

      this.boardFrame = document.createElement('div');
      this.boardFrame.className = 'board-frame';

      // Corner brass ornaments
      ['tl', 'tr', 'bl', 'br'].forEach((pos) => {
        const corner = document.createElement('span');
        corner.className = `brass-corner ${pos}`;
        this.boardFrame.appendChild(corner);
      });

      this.surface = document.createElement('div');
      this.surface.className = 'board-surface';

      this.gridSvg = createSvgEl('svg', {
        viewBox: `0 0 ${BOARD_W} ${BOARD_H}`,
        class: 'board-grid-svg',
        'aria-hidden': 'true'
      });
      this.drawGrid(this.gridSvg);
      this.surface.appendChild(this.gridSvg);

      this.overlaySvg = createSvgEl('svg', {
        viewBox: `0 0 ${BOARD_W} ${BOARD_H}`,
        class: 'board-overlay-svg',
        'aria-hidden': 'true'
      });
      this.buildHintArrowDefs();
      this.surface.appendChild(this.overlaySvg);

      this.markersLayer = document.createElement('div');
      this.markersLayer.className = 'markers-layer';
      this.surface.appendChild(this.markersLayer);

      this.piecesLayer = document.createElement('div');
      this.piecesLayer.className = 'pieces-layer';
      this.surface.appendChild(this.piecesLayer);

      this.stampEl = document.createElement('div');
      this.stampEl.className = 'board-stamp';
      this.surface.appendChild(this.stampEl);

      // Click grid cells (90 invisible hit targets aligned on intersections)
      this.hitLayer = document.createElement('div');
      this.hitLayer.className = 'hit-layer';
      for (let dr = 0; dr < ROWS; dr++) {
        for (let dc = 0; dc < COLS; dc++) {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'board-hit-cell';
          const { xPct, yPct } = this.coordToPercent(dr, dc);
          btn.style.left = `${xPct}%`;
          btn.style.top = `${yPct}%`;
          btn.setAttribute('aria-label', `棋盘交叉点 ${dr},${dc}`);
          btn.addEventListener('click', () => {
            const { r, c } = this.toBoardCoords(dr, dc);
            this.onSquareClick(r, c);
          });
          this.hitLayer.appendChild(btn);
        }
      }
      this.surface.appendChild(this.hitLayer);

      this.boardFrame.appendChild(this.surface);
      this.container.appendChild(this.boardFrame);
    }

    buildHintArrowDefs() {
      const defs = createSvgEl('defs');
      const marker = createSvgEl('marker', {
        id: 'hint-arrowhead',
        markerWidth: '5',
        markerHeight: '5',
        refX: '3.2',
        refY: '2.5',
        orient: 'auto'
      });
      const poly = createSvgEl('polygon', {
        points: '0 0.4, 4.5 2.5, 0 4.6',
        fill: '#d48806'
      });
      marker.appendChild(poly);
      defs.appendChild(marker);
      this.overlaySvg.appendChild(defs);

      this.arrowGroup = createSvgEl('g', { class: 'hint-arrow-group' });
      this.overlaySvg.appendChild(this.arrowGroup);
    }

    drawGrid(svg) {
      const x0 = PAD_X;
      const x8 = PAD_X + 8 * CELL;
      const y0 = PAD_Y;
      const y9 = PAD_Y + 9 * CELL;
      const y4 = PAD_Y + 4 * CELL;
      const y5 = PAD_Y + 5 * CELL;

      // Double outer decorative border
      svg.appendChild(
        createSvgEl('rect', {
          x: x0 - 7,
          y: y0 - 7,
          width: x8 - x0 + 14,
          height: y9 - y0 + 14,
          fill: 'none',
          stroke: '#4e2c14',
          'stroke-width': '2.4'
        })
      );

      // 10 horizontal lines
      for (let r = 0; r < ROWS; r++) {
        const y = PAD_Y + r * CELL;
        svg.appendChild(
          createSvgEl('line', {
            x1: x0,
            y1: y,
            x2: x8,
            y2: y,
            stroke: '#4e2c14',
            'stroke-width': r === 0 || r === 9 ? '1.8' : '1.25'
          })
        );
      }

      // 9 vertical lines (edge columns 0 and 8 continuous; inner columns broken at river)
      for (let c = 0; c < COLS; c++) {
        const x = PAD_X + c * CELL;
        if (c === 0 || c === 8) {
          svg.appendChild(
            createSvgEl('line', {
              x1: x,
              y1: y0,
              x2: x,
              y2: y9,
              stroke: '#4e2c14',
              'stroke-width': '1.8'
            })
          );
        } else {
          svg.appendChild(
            createSvgEl('line', {
              x1: x,
              y1: y0,
              x2: x,
              y2: y4,
              stroke: '#4e2c14',
              'stroke-width': '1.25'
            })
          );
          svg.appendChild(
            createSvgEl('line', {
              x1: x,
              y1: y5,
              x2: x,
              y2: y9,
              stroke: '#4e2c14',
              'stroke-width': '1.25'
            })
          );
        }
      }

      // Palace diagonals (top & bottom)
      const pxL = PAD_X + 3 * CELL;
      const pxR = PAD_X + 5 * CELL;
      [
        [pxL, y0, pxR, PAD_Y + 2 * CELL],
        [pxR, y0, pxL, PAD_Y + 2 * CELL],
        [pxL, PAD_Y + 7 * CELL, pxR, y9],
        [pxR, PAD_Y + 7 * CELL, pxL, y9]
      ].forEach(([x1, y1, x2, y2]) => {
        svg.appendChild(
          createSvgEl('line', {
            x1,
            y1,
            x2,
            y2,
            stroke: '#4e2c14',
            'stroke-width': '1.2',
            'stroke-dasharray': '0'
          })
        );
      });

      // Cannon & Pawn corner crosshairs
      const starCoords = [
        [2, 1], [2, 7],
        [3, 0], [3, 2], [3, 4], [3, 6], [3, 8],
        [6, 0], [6, 2], [6, 4], [6, 6], [6, 8],
        [7, 1], [7, 7]
      ];
      starCoords.forEach(([r, c]) => this.drawStarMark(svg, r, c));

      // River calligraphy
      const riverY = (y4 + y5) / 2 + 11;
      const chu = createSvgEl('text', {
        x: PAD_X + 2 * CELL,
        y: riverY,
        'text-anchor': 'middle',
        class: 'river-text'
      });
      chu.textContent = '楚 河';
      svg.appendChild(chu);

      const han = createSvgEl('text', {
        x: PAD_X + 6 * CELL,
        y: riverY,
        'text-anchor': 'middle',
        class: 'river-text'
      });
      han.textContent = '漢 界';
      svg.appendChild(han);

      // File labels group (updated on flip)
      this.labelsGroup = createSvgEl('g', { class: 'file-labels' });
      svg.appendChild(this.labelsGroup);
      this.renderFileLabels();
    }

    drawStarMark(svg, r, c) {
      const cx = PAD_X + c * CELL;
      const cy = PAD_Y + r * CELL;
      const gap = 5;
      const len = 10;
      const drawCorner = (sx, sy) => {
        const d = `M ${cx + sx * (gap + len)} ${cy + sy * gap} L ${cx + sx * gap} ${cy + sy * gap} L ${cx + sx * gap} ${cy + sy * (gap + len)}`;
        svg.appendChild(
          createSvgEl('path', {
            d,
            fill: 'none',
            stroke: '#4e2c14',
            'stroke-width': '1.3'
          })
        );
      };
      if (c > 0) {
        drawCorner(-1, -1);
        drawCorner(-1, 1);
      }
      if (c < 8) {
        drawCorner(1, -1);
        drawCorner(1, 1);
      }
    }

    renderFileLabels() {
      if (!this.labelsGroup) return;
      this.labelsGroup.innerHTML = '';
      const redLabels = ['九', '八', '七', '六', '五', '四', '三', '二', '一'];
      const blackLabels = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

      const topLabels = this.flipped ? [...redLabels].reverse() : blackLabels;
      const bottomLabels = this.flipped ? [...blackLabels].reverse() : redLabels;

      for (let dc = 0; dc < COLS; dc++) {
        const x = PAD_X + dc * CELL;
        const topText = createSvgEl('text', {
          x,
          y: PAD_Y - 22,
          'text-anchor': 'middle',
          class: 'file-label-text'
        });
        topText.textContent = topLabels[dc];
        this.labelsGroup.appendChild(topText);

        const bottomText = createSvgEl('text', {
          x,
          y: PAD_Y + 9 * CELL + 31,
          'text-anchor': 'middle',
          class: 'file-label-text'
        });
        bottomText.textContent = bottomLabels[dc];
        this.labelsGroup.appendChild(bottomText);
      }
    }

    setFlipped(flipped) {
      this.flipped = Boolean(flipped);
      this.renderFileLabels();
    }

    setInteractionState({ selected, legalTargets, lastMove, hintMove, checkKingPos }) {
      this.selected = selected || null;
      this.legalTargets = legalTargets || [];
      this.lastMove = lastMove || null;
      this.hintMove = hintMove || null;
      this.checkKingPos = checkKingPos || null;
    }

    showStamp(text, variant = 'check') {
      if (!this.stampEl) return;
      clearTimeout(this.stampTimer);
      this.stampEl.textContent = text;
      this.stampEl.className = `board-stamp visible ${variant}`;
      this.stampTimer = setTimeout(() => {
        this.stampEl.classList.remove('visible');
      }, 1350);
    }

    render(engine) {
      // 1. Markers (last move, legal move dots/rings, check halo)
      this.markersLayer.innerHTML = '';

      if (this.lastMove) {
        [this.lastMove.from, this.lastMove.to].forEach((pt, idx) => {
          const { dr, dc } = this.toDisplayCoords(pt.r, pt.c);
          const { xPct, yPct } = this.coordToPercent(dr, dc);
          const el = document.createElement('div');
          el.className = `last-move-box ${idx === 0 ? 'from' : 'to'}`;
          el.style.left = `${xPct}%`;
          el.style.top = `${yPct}%`;
          this.markersLayer.appendChild(el);
        });
      }

      if (this.checkKingPos) {
        const { dr, dc } = this.toDisplayCoords(this.checkKingPos.r, this.checkKingPos.c);
        const { xPct, yPct } = this.coordToPercent(dr, dc);
        const pulse = document.createElement('div');
        pulse.className = 'check-halo';
        pulse.style.left = `${xPct}%`;
        pulse.style.top = `${yPct}%`;
        this.markersLayer.appendChild(pulse);
      }

      this.legalTargets.forEach((m) => {
        const { dr, dc } = this.toDisplayCoords(m.toR, m.toC);
        const { xPct, yPct } = this.coordToPercent(dr, dc);
        const targetPiece = engine.getPiece(m.toR, m.toC);
        const dot = document.createElement('div');
        dot.className = targetPiece ? 'legal-capture-ring' : 'legal-move-dot';
        dot.style.left = `${xPct}%`;
        dot.style.top = `${yPct}%`;
        this.markersLayer.appendChild(dot);
      });

      // 2. Hint arrow
      this.arrowGroup.innerHTML = '';
      if (this.hintMove) {
        const f = this.toDisplayCoords(this.hintMove.fromR, this.hintMove.fromC);
        const t = this.toDisplayCoords(this.hintMove.toR, this.hintMove.toC);
        const p1 = this.coordToSvg(f.dr, f.dc);
        const p2 = this.coordToSvg(t.dr, t.dc);
        const dx = p2.x - p1.x;
        const dy = p2.y - p1.y;
        const len = Math.hypot(dx, dy) || 1;
        const shorten = 14;
        const ex = p2.x - (dx / len) * shorten;
        const ey = p2.y - (dy / len) * shorten;

        this.arrowGroup.appendChild(
          createSvgEl('line', {
            x1: p1.x,
            y1: p1.y,
            x2: ex,
            y2: ey,
            stroke: '#eab308',
            'stroke-width': '8',
            'stroke-linecap': 'round',
            'stroke-opacity': '0.88',
            'marker-end': 'url(#hint-arrowhead)'
          })
        );
      }

      // 3. Pieces
      this.piecesLayer.innerHTML = '';
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const piece = engine.board[r][c];
          if (!piece) continue;
          const info = PIECE_INFO[piece];
          const { dr, dc } = this.toDisplayCoords(r, c);
          const { xPct, yPct } = this.coordToPercent(dr, dc);

          const el = document.createElement('div');
          el.className = `piece ${info.side === RED ? 'red' : 'black'}`;
          if (this.selected && this.selected.r === r && this.selected.c === c) {
            el.classList.add('selected');
          }
          if (this.lastMove && this.lastMove.to.r === r && this.lastMove.to.c === c) {
            el.classList.add('just-moved');
          }
          el.style.left = `${xPct}%`;
          el.style.top = `${yPct}%`;

          const inner = document.createElement('div');
          inner.className = 'piece-inner';
          const charSpan = document.createElement('span');
          charSpan.className = 'piece-char';
          charSpan.textContent = info.name;
          inner.appendChild(charSpan);
          el.appendChild(inner);

          this.piecesLayer.appendChild(el);
        }
      }
    }
  }

  Xiangqi.BoardUI = BoardUI;
})(window);
