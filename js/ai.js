(function (global) {
  'use strict';

  const Xiangqi = (global.Xiangqi = global.Xiangqi || {});
  const { ROWS, COLS, RED, BLACK, PIECE_INFO, PST } = Xiangqi.Constants;
  const Notation = Xiangqi.Notation;

  const INF = 100000;
  const MATE_SCORE = 50000;

  // Compact opening book: key = comma-joined ICCS history, value = array of candidate ICCS moves
  const OPENING_BOOK = {
    '': ['h2e2', 'b2e2', 'c3c4', 'g3g4', 'g0e2', 'c0e2'],
    'h2e2': ['h9g7', 'b9c7', 'h7e7', 'b7e7', 'c6c5'],
    'h2e2,h9g7': ['h0g2', 'b0c2', 'i0h0'],
    'h2e2,h9g7,h0g2': ['i9h9', 'b9c7', 'g6g5'],
    'h2e2,h9g7,h0g2,i9h9': ['i0h0', 'c3c4', 'b0c2'],
    'h2e2,h7e7': ['h0g2', 'b0c2'],
    'h2e2,b9c7': ['b0c2', 'h0g2'],
    'b2e2': ['b9c7', 'h9g7', 'b7e7', 'h7e7'],
    'c3c4': ['b7c7', 'h9g7', 'g6g5', 'b9c7'],
    'c3c4,b7c7': ['b2e2', 'b0c2', 'g0e2'],
    'g3g4': ['h7g7', 'b9c7', 'h9g7', 'c6c5'],
    'g0e2': ['b7f7', 'h7d7', 'h9g7', 'c6c5'],
    'c0e2': ['h7d7', 'b7f7', 'b9c7', 'g6g5']
  };

  const DIFFICULTY_CONFIG = {
    beginner: {
      label: '入门',
      maxDepth: 1,
      timeLimitMs: 250,
      useQuiescence: false,
      useBook: false,
      jitter: 90
    },
    easy: {
      label: '初级',
      maxDepth: 2,
      timeLimitMs: 450,
      useQuiescence: true,
      qDepthMax: 2,
      useBook: false,
      jitter: 30
    },
    medium: {
      label: '中级',
      maxDepth: 3,
      timeLimitMs: 950,
      useQuiescence: true,
      qDepthMax: 4,
      useBook: true,
      jitter: 6
    },
    hard: {
      label: '高手',
      maxDepth: 5,
      timeLimitMs: 2200,
      useQuiescence: true,
      qDepthMax: 5,
      useBook: true,
      jitter: 0
    }
  };

  class XiangqiAI {
    constructor() {
      this.tt = new Map();
      this.historyTable = new Map();
      this.killers = Array.from({ length: 32 }, () => [null, null]);
      this.nodes = 0;
      this.deadline = 0;
      this.aborted = false;
      this.isCancelled = null;
      this.useQuiescence = true;
      this.qDepthMax = 4;
    }

    static moveKey(m) {
      return (m.fromR << 12) | (m.fromC << 8) | (m.toR << 4) | m.toC;
    }

    static evaluate(engine) {
      let redScore = 0;
      let blackScore = 0;

      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const p = engine.board[r][c];
          if (!p) continue;
          const info = PIECE_INFO[p];
          const pstTable = PST[info.type];
          if (info.side === RED) {
            redScore += info.value + pstTable[r][c];
          } else {
            blackScore += info.value + pstTable[9 - r][c];
          }
        }
      }

      const diff = redScore - blackScore;
      return engine.turn === RED ? diff : -diff;
    }

    scoreMove(engine, move, ply, ttMoveKey) {
      const key = XiangqiAI.moveKey(move);
      if (key === ttMoveKey) return 2000000;

      if (move.captured) {
        const victimVal = PIECE_INFO[move.captured].value;
        const attackerVal = PIECE_INFO[move.piece].value;
        return 1000000 + victimVal * 10 - attackerVal;
      }

      const k = this.killers[ply];
      if (k) {
        if (k[0] === key) return 800000;
        if (k[1] === key) return 750000;
      }

      return this.historyTable.get(key) || 0;
    }

    orderMoves(engine, moves, ply, ttMoveKey) {
      const scored = new Array(moves.length);
      for (let i = 0; i < moves.length; i++) {
        scored[i] = {
          move: moves[i],
          score: this.scoreMove(engine, moves[i], ply, ttMoveKey)
        };
      }
      scored.sort((a, b) => b.score - a.score);
      return scored.map((s) => s.move);
    }

    async yieldIfNeeded() {
      if (this.isCancelled && this.isCancelled()) {
        this.aborted = true;
        return;
      }
      if (Date.now() >= this.deadline) {
        this.aborted = true;
        return;
      }
      if ((this.nodes & 2047) === 0) {
        await new Promise((r) => setTimeout(r, 0));
        if (this.isCancelled && this.isCancelled()) {
          this.aborted = true;
        }
      }
    }

    async quiescence(engine, alpha, beta, qDepth) {
      this.nodes++;
      if ((this.nodes & 1023) === 0) {
        await this.yieldIfNeeded();
        if (this.aborted) return 0;
      }

      const standPat = XiangqiAI.evaluate(engine);
      if (standPat >= beta) return beta;
      if (alpha < standPat) alpha = standPat;
      if (qDepth >= this.qDepthMax) return alpha;

      const allMoves = engine.generateLegalMoves(engine.turn);
      const captures = allMoves.filter((m) => m.captured);
      if (captures.length === 0) return alpha;

      captures.sort(
        (a, b) =>
          PIECE_INFO[b.captured].value * 10 -
          PIECE_INFO[b.piece].value -
          (PIECE_INFO[a.captured].value * 10 - PIECE_INFO[a.piece].value)
      );

      for (let i = 0; i < captures.length; i++) {
        const m = captures[i];
        // Delta pruning
        if (standPat + PIECE_INFO[m.captured].value + 160 < alpha) continue;
        engine.makeMove(m, true);
        const score = -(await this.quiescence(engine, -beta, -alpha, qDepth + 1));
        engine.unmakeMove();
        if (this.aborted) return 0;
        if (score >= beta) return beta;
        if (score > alpha) alpha = score;
      }
      return alpha;
    }

    async negamax(engine, depth, ply, alpha, beta) {
      if (this.aborted) return 0;
      this.nodes++;
      if ((this.nodes & 1023) === 0) {
        await this.yieldIfNeeded();
        if (this.aborted) return 0;
      }

      // Repetition avoidance inside search tree
      if (ply > 0) {
        const rep = engine.positionCounts.get(engine.getHashKey()) || 0;
        if (rep >= 2) {
          return -30;
        }
      }

      const hashKey = engine.getHashKey();
      const ttEntry = this.tt.get(hashKey);
      const origAlpha = alpha;
      let ttMoveKey = -1;

      if (ttEntry) {
        ttMoveKey = ttEntry.bestMoveKey;
        if (ttEntry.depth >= depth && ply > 0) {
          if (ttEntry.flag === 0) return ttEntry.score;
          if (ttEntry.flag === 1 && ttEntry.score > alpha) alpha = ttEntry.score;
          else if (ttEntry.flag === 2 && ttEntry.score < beta) beta = ttEntry.score;
          if (alpha >= beta) return ttEntry.score;
        }
      }

      if (depth <= 0) {
        if (this.useQuiescence) {
          return await this.quiescence(engine, alpha, beta, 0);
        }
        return XiangqiAI.evaluate(engine);
      }

      const legalMoves = engine.generateLegalMoves(engine.turn);
      if (legalMoves.length === 0) {
        return -MATE_SCORE + ply;
      }

      const ordered = this.orderMoves(engine, legalMoves, ply, ttMoveKey);
      let bestScore = -INF;
      let bestMoveKey = XiangqiAI.moveKey(ordered[0]);

      for (let i = 0; i < ordered.length; i++) {
        const m = ordered[i];
        engine.makeMove(m, true);
        const score = -(await this.negamax(engine, depth - 1, ply + 1, -beta, -alpha));
        engine.unmakeMove();

        if (this.aborted) return 0;

        if (score > bestScore) {
          bestScore = score;
          bestMoveKey = XiangqiAI.moveKey(m);
        }
        if (score > alpha) {
          alpha = score;
        }
        if (alpha >= beta) {
          if (!m.captured && ply < this.killers.length) {
            const mk = XiangqiAI.moveKey(m);
            if (this.killers[ply][0] !== mk) {
              this.killers[ply][1] = this.killers[ply][0];
              this.killers[ply][0] = mk;
            }
            const prevHist = this.historyTable.get(mk) || 0;
            this.historyTable.set(mk, prevHist + depth * depth);
          }
          break;
        }
      }

      if (this.tt.size > 60000) {
        this.tt.clear();
      }
      let flag = 0;
      if (bestScore <= origAlpha) flag = 2;
      else if (bestScore >= beta) flag = 1;
      this.tt.set(hashKey, { depth, score: bestScore, flag, bestMoveKey });

      return bestScore;
    }

    checkOpeningBook(engine) {
      if (engine.history.length > 8) return null;
      const seq = engine.history
        .map((h) =>
          Notation.moveToICCS({
            fromR: h.from.r,
            fromC: h.from.c,
            toR: h.to.r,
            toC: h.to.c
          })
        )
        .join(',');
      const candidates = OPENING_BOOK[seq];
      if (!candidates || candidates.length === 0) return null;
      const legalCandidates = [];
      for (let i = 0; i < candidates.length; i++) {
        const m = Notation.iccsToLegalMove(engine, candidates[i]);
        if (m) legalCandidates.push(m);
      }
      if (legalCandidates.length === 0) return null;
      return legalCandidates[Math.floor(Math.random() * legalCandidates.length)];
    }

    async findBestMove(engine, difficulty = 'medium', options = {}) {
      const cfg = DIFFICULTY_CONFIG[difficulty] || DIFFICULTY_CONFIG.medium;
      const isCancelled = options.isCancelled || (() => false);

      const legalMoves = engine.generateLegalMoves(engine.turn);
      if (legalMoves.length === 0) {
        return { move: null, score: 0, depth: 0, nodes: 0, book: false };
      }

      if (cfg.useBook) {
        const bookMove = this.checkOpeningBook(engine);
        if (bookMove) {
          return { move: bookMove, score: 10, depth: 0, nodes: 1, book: true };
        }
      }

      const workEngine = engine.clone();
      this.nodes = 0;
      this.aborted = false;
      this.isCancelled = isCancelled;
      this.useQuiescence = cfg.useQuiescence;
      this.qDepthMax = cfg.qDepthMax || 4;
      this.deadline = Date.now() + cfg.timeLimitMs;
      this.killers.forEach((k) => {
        k[0] = null;
        k[1] = null;
      });
      if (this.historyTable.size > 8000) this.historyTable.clear();

      let bestMove = legalMoves[0];
      let bestScore = -INF;
      let completedDepth = 0;

      for (let depth = 1; depth <= cfg.maxDepth; depth++) {
        this.aborted = false;
        const rootMoves = this.orderMoves(
          workEngine,
          legalMoves,
          0,
          bestMove ? XiangqiAI.moveKey(bestMove) : -1
        );

        let iterBestMove = rootMoves[0];
        let iterBestScore = -INF;
        let alpha = -INF;
        const beta = INF;

        const scoredMoves = [];
        for (let i = 0; i < rootMoves.length; i++) {
          const m = rootMoves[i];
          workEngine.makeMove(m, true);
          let score = -(await this.negamax(workEngine, depth - 1, 1, -beta, -alpha));
          workEngine.unmakeMove();

          if (this.aborted) break;

          if (cfg.jitter > 0 && depth === cfg.maxDepth) {
            score += Math.round((Math.random() * 2 - 1) * cfg.jitter);
          }

          scoredMoves.push({ move: m, score });
          if (score > iterBestScore) {
            iterBestScore = score;
            iterBestMove = m;
          }
          if (score > alpha) alpha = score;
        }

        if (this.aborted) {
          // If aborted on depth 1 before finishing, pick best scored so far if available
          if (depth === 1 && scoredMoves.length > 0) {
            scoredMoves.sort((a, b) => b.score - a.score);
            bestMove = scoredMoves[0].move;
            bestScore = scoredMoves[0].score;
            completedDepth = 1;
          }
          break;
        }

        bestMove = iterBestMove;
        bestScore = iterBestScore;
        completedDepth = depth;

        if (bestScore >= MATE_SCORE - 50) break;
        await new Promise((r) => setTimeout(r, 0));
        if (isCancelled() || Date.now() >= this.deadline) break;
      }

      return {
        move: bestMove,
        score: bestScore,
        depth: completedDepth,
        nodes: this.nodes,
        book: false
      };
    }

    async getHint(engine, options = {}) {
      const res = await this.findBestMove(engine, 'medium', options);
      if (!res.move) return null;
      const chinese = Notation.moveToChinese(engine, res.move);
      let reason = '稳健推进，兼顾攻防';
      if (res.book) {
        reason = '经典开局定式着法';
      } else if (res.score >= MATE_SCORE - 100) {
        reason = '杀棋良机，直指对方将帅';
      } else if (res.move.captured) {
        reason = `顺势吃${PIECE_INFO[res.move.captured].label}，扩大战果`;
      } else if (res.score >= 150) {
        reason = '占优局面下的强力进攻着法';
      } else if (res.score <= -150) {
        reason = '不利局面下顽强防守与反击';
      }

      return {
        move: res.move,
        score: res.score,
        chinese,
        reason
      };
    }

    static getDifficultyConfig(diff) {
      return DIFFICULTY_CONFIG[diff] || DIFFICULTY_CONFIG.medium;
    }
  }

  Xiangqi.AI = XiangqiAI;
})(window);
