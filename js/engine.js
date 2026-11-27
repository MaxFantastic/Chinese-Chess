(function (global) {
  'use strict';

  const Xiangqi = (global.Xiangqi = global.Xiangqi || {});
  const { ROWS, COLS, RED, BLACK, INITIAL_FEN, PIECE_INFO } = Xiangqi.Constants;

  const PIECE_TYPES = ['K', 'A', 'B', 'R', 'N', 'C', 'P', 'k', 'a', 'b', 'r', 'n', 'c', 'p'];
  const PIECE_INDEX = {};
  PIECE_TYPES.forEach((p, idx) => {
    PIECE_INDEX[p] = idx;
  });

  // Deterministic PRNG (Mulberry32) for Zobrist hashing
  function createRng(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return (t ^ (t >>> 14)) >>> 0;
    };
  }

  const rng = createRng(0x20261127);
  const ZOBRIST_H1 = new Uint32Array(14 * ROWS * COLS);
  const ZOBRIST_H2 = new Uint32Array(14 * ROWS * COLS);
  for (let i = 0; i < ZOBRIST_H1.length; i++) {
    ZOBRIST_H1[i] = rng();
    ZOBRIST_H2[i] = rng();
  }
  const ZOBRIST_TURN_H1 = rng();
  const ZOBRIST_TURN_H2 = rng();

  const ORTHO_DIRS = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1]
  ];

  const DIAG_DIRS = [
    [-1, -1],
    [-1, 1],
    [1, -1],
    [1, 1]
  ];

  const KNIGHT_MOVES = [
    [-2, -1, -1, 0],
    [-2, 1, -1, 0],
    [2, -1, 1, 0],
    [2, 1, 1, 0],
    [-1, -2, 0, -1],
    [1, -2, 0, -1],
    [-1, 2, 0, 1],
    [1, 2, 0, 1]
  ];

  class XiangqiEngine {
    constructor(fen) {
      this.board = Array.from({ length: ROWS }, () => Array(COLS).fill(null));
      this.turn = RED;
      this.halfMoveClock = 0;
      this.fullMoveNumber = 1;
      this.history = [];
      this.hash1 = 0;
      this.hash2 = 0;
      this.positionCounts = new Map();
      this.loadFEN(fen || INITIAL_FEN);
    }

    static getSide(piece) {
      if (!piece) return null;
      return piece === piece.toUpperCase() ? RED : BLACK;
    }

    static oppositeSide(side) {
      return side === RED ? BLACK : RED;
    }

    static inBounds(r, c) {
      return r >= 0 && r < ROWS && c >= 0 && c < COLS;
    }

    static inPalace(r, c, side) {
      if (c < 3 || c > 5) return false;
      return side === RED ? r >= 7 && r <= 9 : r >= 0 && r <= 2;
    }

    static onOwnSide(r, side) {
      return side === RED ? r >= 5 : r <= 4;
    }

    reset() {
      this.loadFEN(INITIAL_FEN);
    }

    loadFEN(fen) {
      const parts = (fen || INITIAL_FEN).trim().split(/\s+/);
      const boardStr = parts[0];
      const rows = boardStr.split('/');
      if (rows.length !== ROWS) {
        throw new Error('无效的 FEN 棋盘行数');
      }

      for (let r = 0; r < ROWS; r++) {
        this.board[r].fill(null);
        let c = 0;
        for (let i = 0; i < rows[r].length; i++) {
          const ch = rows[r][i];
          if (ch >= '1' && ch <= '9') {
            c += parseInt(ch, 10);
          } else if (PIECE_INFO[ch]) {
            if (c >= COLS) throw new Error('无效的 FEN 列数');
            this.board[r][c] = ch;
            c++;
          } else {
            throw new Error(`无效的 FEN 棋子字符: ${ch}`);
          }
        }
        if (c !== COLS) {
          throw new Error(`无效的 FEN 第 ${r} 行宽度`);
        }
      }

      const sideToken = parts[1] || 'w';
      this.turn = sideToken === 'b' ? BLACK : RED;
      this.halfMoveClock = parts[4] ? parseInt(parts[4], 10) || 0 : 0;
      this.fullMoveNumber = parts[5] ? parseInt(parts[5], 10) || 1 : 1;
      this.history = [];
      this.recomputeHash();
      this.positionCounts = new Map();
      this.incrementPositionCount();
    }

    toFEN() {
      const rows = [];
      for (let r = 0; r < ROWS; r++) {
        let rowStr = '';
        let empty = 0;
        for (let c = 0; c < COLS; c++) {
          const p = this.board[r][c];
          if (!p) {
            empty++;
          } else {
            if (empty > 0) {
              rowStr += String(empty);
              empty = 0;
            }
            rowStr += p;
          }
        }
        if (empty > 0) rowStr += String(empty);
        rows.push(rowStr);
      }
      const turnChar = this.turn === RED ? 'w' : 'b';
      return `${rows.join('/')} ${turnChar} - - ${this.halfMoveClock} ${this.fullMoveNumber}`;
    }

    clone() {
      const copy = new XiangqiEngine(this.toFEN());
      copy.history = this.history.map((h) => ({
        from: { ...h.from },
        to: { ...h.to },
        piece: h.piece,
        captured: h.captured,
        prevHalfMove: h.prevHalfMove,
        prevFullMove: h.prevFullMove,
        prevHash1: h.prevHash1,
        prevHash2: h.prevHash2,
        fenBefore: h.fenBefore,
        inCheckAfter: h.inCheckAfter
      }));
      copy.positionCounts = new Map(this.positionCounts);
      return copy;
    }

    recomputeHash() {
      let h1 = 0;
      let h2 = 0;
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const p = this.board[r][c];
          if (p) {
            const idx = (PIECE_INDEX[p] * ROWS + r) * COLS + c;
            h1 = (h1 ^ ZOBRIST_H1[idx]) >>> 0;
            h2 = (h2 ^ ZOBRIST_H2[idx]) >>> 0;
          }
        }
      }
      if (this.turn === BLACK) {
        h1 = (h1 ^ ZOBRIST_TURN_H1) >>> 0;
        h2 = (h2 ^ ZOBRIST_TURN_H2) >>> 0;
      }
      this.hash1 = h1;
      this.hash2 = h2;
    }

    getHashKey() {
      return `${this.hash1.toString(36)}_${this.hash2.toString(36)}`;
    }

    incrementPositionCount() {
      const key = this.getHashKey();
      const prev = this.positionCounts.get(key) || 0;
      this.positionCounts.set(key, prev + 1);
      return prev + 1;
    }

    decrementPositionCount() {
      const key = this.getHashKey();
      const prev = this.positionCounts.get(key) || 0;
      if (prev <= 1) {
        this.positionCounts.delete(key);
      } else {
        this.positionCounts.set(key, prev - 1);
      }
    }

    togglePieceHash(piece, r, c) {
      const idx = (PIECE_INDEX[piece] * ROWS + r) * COLS + c;
      this.hash1 = (this.hash1 ^ ZOBRIST_H1[idx]) >>> 0;
      this.hash2 = (this.hash2 ^ ZOBRIST_H2[idx]) >>> 0;
    }

    getPiece(r, c) {
      if (!XiangqiEngine.inBounds(r, c)) return null;
      return this.board[r][c];
    }

    findKing(side) {
      const target = side === RED ? 'K' : 'k';
      const rStart = side === RED ? 7 : 0;
      const rEnd = side === RED ? 9 : 2;
      for (let r = rStart; r <= rEnd; r++) {
        for (let c = 3; c <= 5; c++) {
          if (this.board[r][c] === target) {
            return { r, c };
          }
        }
      }
      return null;
    }

    isKingsFacing() {
      const redK = this.findKing(RED);
      const blackK = this.findKing(BLACK);
      if (!redK || !blackK) return false;
      if (redK.c !== blackK.c) return false;
      const col = redK.c;
      for (let r = blackK.r + 1; r < redK.r; r++) {
        if (this.board[r][col]) return false;
      }
      return true;
    }

    isInCheck(side) {
      const king = this.findKing(side);
      if (!king) return false;
      if (this.isKingsFacing()) return true;

      const enemy = XiangqiEngine.oppositeSide(side);
      const enemyR = enemy === RED ? 'R' : 'r';
      const enemyC = enemy === RED ? 'C' : 'c';
      const enemyN = enemy === RED ? 'N' : 'n';
      const enemyP = enemy === RED ? 'P' : 'p';

      // 1. Orthogonal rays for Rook (0 blockers) and Cannon (1 blocker)
      for (let d = 0; d < 4; d++) {
        const dr = ORTHO_DIRS[d][0];
        const dc = ORTHO_DIRS[d][1];
        let r = king.r + dr;
        let c = king.c + dc;
        let blockers = 0;
        while (XiangqiEngine.inBounds(r, c)) {
          const p = this.board[r][c];
          if (p) {
            if (blockers === 0) {
              if (p === enemyR) return true;
              blockers = 1;
            } else {
              if (p === enemyC) return true;
              break;
            }
          }
          r += dr;
          c += dc;
        }
      }

      // 2. Knight reverse attack: enemy knight at (kr + dr, kc + dc) attacks king iff its own leg square is empty
      for (let i = 0; i < KNIGHT_MOVES.length; i++) {
        const dr = KNIGHT_MOVES[i][0];
        const dc = KNIGHT_MOVES[i][1];
        const nr = king.r + dr;
        const nc = king.c + dc;
        if (!XiangqiEngine.inBounds(nr, nc)) continue;
        if (this.board[nr][nc] !== enemyN) continue;
        // Leg square adjacent to the knight (halfway along the 2-step axis)
        const legR = Math.abs(dr) === 2 ? king.r + dr / 2 : nr;
        const legC = Math.abs(dc) === 2 ? king.c + dc / 2 : nc;
        if (!this.board[legR][legC]) return true;
      }

      // 3. Pawn reverse attack
      const pawnAttackRow = side === RED ? king.r - 1 : king.r + 1;
      if (XiangqiEngine.inBounds(pawnAttackRow, king.c) && this.board[pawnAttackRow][king.c] === enemyP) {
        return true;
      }
      if (king.c - 1 >= 0 && this.board[king.r][king.c - 1] === enemyP) return true;
      if (king.c + 1 < COLS && this.board[king.r][king.c + 1] === enemyP) return true;

      return false;
    }

    generatePseudoMovesForPiece(r, c) {
      const piece = this.board[r][c];
      if (!piece) return [];
      const side = XiangqiEngine.getSide(piece);
      const type = piece.toUpperCase();
      const moves = [];

      const pushIfValid = (tr, tc) => {
        const target = this.board[tr][tc];
        if (!target || XiangqiEngine.getSide(target) !== side) {
          moves.push({ fromR: r, fromC: c, toR: tr, toC: tc, piece, captured: target });
        }
      };

      if (type === 'K') {
        for (let d = 0; d < 4; d++) {
          const tr = r + ORTHO_DIRS[d][0];
          const tc = c + ORTHO_DIRS[d][1];
          if (XiangqiEngine.inPalace(tr, tc, side)) pushIfValid(tr, tc);
        }
      } else if (type === 'A') {
        for (let d = 0; d < 4; d++) {
          const tr = r + DIAG_DIRS[d][0];
          const tc = c + DIAG_DIRS[d][1];
          if (XiangqiEngine.inPalace(tr, tc, side)) pushIfValid(tr, tc);
        }
      } else if (type === 'B') {
        for (let d = 0; d < 4; d++) {
          const dr = DIAG_DIRS[d][0];
          const dc = DIAG_DIRS[d][1];
          const eyeR = r + dr;
          const eyeC = c + dc;
          const tr = r + 2 * dr;
          const tc = c + 2 * dc;
          if (
            XiangqiEngine.inBounds(tr, tc) &&
            XiangqiEngine.onOwnSide(tr, side) &&
            !this.board[eyeR][eyeC]
          ) {
            pushIfValid(tr, tc);
          }
        }
      } else if (type === 'R') {
        for (let d = 0; d < 4; d++) {
          const dr = ORTHO_DIRS[d][0];
          const dc = ORTHO_DIRS[d][1];
          let tr = r + dr;
          let tc = c + dc;
          while (XiangqiEngine.inBounds(tr, tc)) {
            const target = this.board[tr][tc];
            if (!target) {
              moves.push({ fromR: r, fromC: c, toR: tr, toC: tc, piece, captured: null });
            } else {
              if (XiangqiEngine.getSide(target) !== side) {
                moves.push({ fromR: r, fromC: c, toR: tr, toC: tc, piece, captured: target });
              }
              break;
            }
            tr += dr;
            tc += dc;
          }
        }
      } else if (type === 'N') {
        for (let i = 0; i < KNIGHT_MOVES.length; i++) {
          const [dr, dc, lr, lc] = KNIGHT_MOVES[i];
          const legR = r + lr;
          const legC = c + lc;
          const tr = r + dr;
          const tc = c + dc;
          if (XiangqiEngine.inBounds(tr, tc) && !this.board[legR][legC]) {
            pushIfValid(tr, tc);
          }
        }
      } else if (type === 'C') {
        for (let d = 0; d < 4; d++) {
          const dr = ORTHO_DIRS[d][0];
          const dc = ORTHO_DIRS[d][1];
          let tr = r + dr;
          let tc = c + dc;
          let jumped = false;
          while (XiangqiEngine.inBounds(tr, tc)) {
            const target = this.board[tr][tc];
            if (!jumped) {
              if (!target) {
                moves.push({ fromR: r, fromC: c, toR: tr, toC: tc, piece, captured: null });
              } else {
                jumped = true;
              }
            } else if (target) {
              if (XiangqiEngine.getSide(target) !== side) {
                moves.push({ fromR: r, fromC: c, toR: tr, toC: tc, piece, captured: target });
              }
              break;
            }
            tr += dr;
            tc += dc;
          }
        }
      } else if (type === 'P') {
        const forward = side === RED ? -1 : 1;
        const fr = r + forward;
        if (XiangqiEngine.inBounds(fr, c)) pushIfValid(fr, c);
        if (!XiangqiEngine.onOwnSide(r, side)) {
          if (c - 1 >= 0) pushIfValid(r, c - 1);
          if (c + 1 < COLS) pushIfValid(r, c + 1);
        }
      }

      return moves;
    }

    isMoveLegal(move) {
      const side = XiangqiEngine.getSide(move.piece);
      const { fromR, fromC, toR, toC } = move;
      const captured = this.board[toR][toC];
      this.board[toR][toC] = move.piece;
      this.board[fromR][fromC] = null;
      const illegal = this.isInCheck(side);
      this.board[fromR][fromC] = move.piece;
      this.board[toR][toC] = captured;
      return !illegal;
    }

    generateLegalMoves(side) {
      const activeSide = side || this.turn;
      const legal = [];
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const p = this.board[r][c];
          if (p && XiangqiEngine.getSide(p) === activeSide) {
            const pseudo = this.generatePseudoMovesForPiece(r, c);
            for (let i = 0; i < pseudo.length; i++) {
              if (this.isMoveLegal(pseudo[i])) {
                legal.push(pseudo[i]);
              }
            }
          }
        }
      }
      return legal;
    }

    getLegalMovesFrom(r, c) {
      const p = this.getPiece(r, c);
      if (!p || XiangqiEngine.getSide(p) !== this.turn) return [];
      const pseudo = this.generatePseudoMovesForPiece(r, c);
      return pseudo.filter((m) => this.isMoveLegal(m));
    }

    makeMove(move, skipExtra) {
      const { fromR, fromC, toR, toC } = move;
      const piece = this.board[fromR][fromC];
      const captured = this.board[toR][toC];
      if (!piece) return false;

      const prevHalfMove = this.halfMoveClock;
      const prevFullMove = this.fullMoveNumber;
      const prevHash1 = this.hash1;
      const prevHash2 = this.hash2;
      const fenBefore = skipExtra ? null : this.toFEN();

      this.togglePieceHash(piece, fromR, fromC);
      if (captured) {
        this.togglePieceHash(captured, toR, toC);
      }
      this.togglePieceHash(piece, toR, toC);

      this.board[toR][toC] = piece;
      this.board[fromR][fromC] = null;

      this.hash1 = (this.hash1 ^ ZOBRIST_TURN_H1) >>> 0;
      this.hash2 = (this.hash2 ^ ZOBRIST_TURN_H2) >>> 0;

      if (this.turn === BLACK) {
        this.fullMoveNumber++;
      }
      this.turn = XiangqiEngine.oppositeSide(this.turn);
      this.halfMoveClock = captured ? 0 : this.halfMoveClock + 1;

      this.incrementPositionCount();

      const inCheckAfter = skipExtra ? false : this.isInCheck(this.turn);
      this.history.push({
        from: { r: fromR, c: fromC },
        to: { r: toR, c: toC },
        piece,
        captured,
        prevHalfMove,
        prevFullMove,
        prevHash1,
        prevHash2,
        fenBefore,
        inCheckAfter
      });
      return true;
    }

    unmakeMove() {
      if (this.history.length === 0) return null;
      const entry = this.history.pop();
      this.decrementPositionCount();

      this.board[entry.from.r][entry.from.c] = entry.piece;
      this.board[entry.to.r][entry.to.c] = entry.captured;
      this.turn = XiangqiEngine.getSide(entry.piece);
      this.halfMoveClock = entry.prevHalfMove;
      this.fullMoveNumber = entry.prevFullMove;
      this.hash1 = entry.prevHash1;
      this.hash2 = entry.prevHash2;
      return entry;
    }

    hasSufficientMaterial() {
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const p = this.board[r][c];
          if (!p) continue;
          const t = p.toUpperCase();
          if (t === 'R' || t === 'N' || t === 'C' || t === 'P') {
            return true;
          }
        }
      }
      return false;
    }

    getCapturedPieces() {
      const startCounts = {
        R: 2, N: 2, C: 2, A: 2, B: 2, P: 5,
        r: 2, n: 2, c: 2, a: 2, b: 2, p: 5
      };
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const p = this.board[r][c];
          if (p && startCounts[p] !== undefined) {
            startCounts[p]--;
          }
        }
      }
      const capturedByRed = [];
      const capturedByBlack = [];
      const blackOrder = ['r', 'c', 'n', 'b', 'a', 'p'];
      const redOrder = ['R', 'C', 'N', 'B', 'A', 'P'];
      blackOrder.forEach((p) => {
        for (let i = 0; i < Math.max(0, startCounts[p]); i++) capturedByRed.push(p);
      });
      redOrder.forEach((p) => {
        for (let i = 0; i < Math.max(0, startCounts[p]); i++) capturedByBlack.push(p);
      });
      return { capturedByRed, capturedByBlack };
    }

    getGameStatus() {
      const inCheck = this.isInCheck(this.turn);
      const legalMoves = this.generateLegalMoves(this.turn);

      if (legalMoves.length === 0) {
        const winner = XiangqiEngine.oppositeSide(this.turn);
        return {
          over: true,
          winner,
          inCheck,
          reason: inCheck ? '绝杀（将死）' : '困毙（无子可动）',
          type: inCheck ? 'checkmate' : 'stalemate'
        };
      }

      if (this.halfMoveClock >= 120) {
        return {
          over: true,
          winner: 'draw',
          inCheck,
          reason: '自然限着（60回合无吃子，和棋）',
          type: 'draw'
        };
      }

      if (!this.hasSufficientMaterial()) {
        return {
          over: true,
          winner: 'draw',
          inCheck,
          reason: '双方均无进攻子力，和棋',
          type: 'draw'
        };
      }

      const repCount = this.positionCounts.get(this.getHashKey()) || 0;
      if (repCount >= 3) {
        // If current side is in check on 3rd repetition, the side giving perpetual check violates rule
        if (inCheck) {
          return {
            over: true,
            winner: this.turn,
            inCheck,
            reason: '长将判负（对方长将不变）',
            type: 'perpetual_check'
          };
        }
        return {
          over: true,
          winner: 'draw',
          inCheck,
          reason: '三次重复局面，判和',
          type: 'repetition'
        };
      }

      return {
        over: false,
        winner: null,
        inCheck,
        reason: inCheck ? '将军' : '',
        type: 'ongoing'
      };
    }
  }

  Xiangqi.Engine = XiangqiEngine;
})(window);
