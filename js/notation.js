(function (global) {
  'use strict';

  const Xiangqi = (global.Xiangqi = global.Xiangqi || {});
  const {
    ROWS,
    RED,
    PIECE_INFO,
    RED_FILE_CHARS,
    BLACK_FILE_CHARS,
    RED_NUM_CHARS,
    BLACK_NUM_CHARS
  } = Xiangqi.Constants;

  function moveToICCS(move) {
    const fCol = String.fromCharCode(97 + move.fromC);
    const fRow = String(9 - move.fromR);
    const tCol = String.fromCharCode(97 + move.toC);
    const tRow = String(9 - move.toR);
    return fCol + fRow + tCol + tRow;
  }

  function iccsToCoords(iccs) {
    if (!iccs || typeof iccs !== 'string') return null;
    const clean = iccs.trim().toLowerCase();
    if (!/^[a-i][0-9][a-i][0-9]$/.test(clean)) return null;
    return {
      fromC: clean.charCodeAt(0) - 97,
      fromR: 9 - parseInt(clean[1], 10),
      toC: clean.charCodeAt(2) - 97,
      toR: 9 - parseInt(clean[3], 10)
    };
  }

  function iccsToLegalMove(engine, iccs) {
    const coords = iccsToCoords(iccs);
    if (!coords) return null;
    const legal = engine.generateLegalMoves(engine.turn);
    return (
      legal.find(
        (m) =>
          m.fromR === coords.fromR &&
          m.fromC === coords.fromC &&
          m.toR === coords.toR &&
          m.toC === coords.toC
      ) || null
    );
  }

  function moveToChinese(engine, move) {
    const piece = move.piece || engine.getPiece(move.fromR, move.fromC);
    if (!piece) return '';
    const info = PIECE_INFO[piece];
    const side = info.side;
    const type = info.type;
    const fileChars = side === RED ? RED_FILE_CHARS : BLACK_FILE_CHARS;
    const numChars = side === RED ? RED_NUM_CHARS : BLACK_NUM_CHARS;

    // Find all identical pieces on the same column for disambiguation
    const sameFileRows = [];
    for (let r = 0; r < ROWS; r++) {
      if (engine.board[r][move.fromC] === piece) {
        sameFileRows.push(r);
      }
    }
    // Sort from front (closest to opponent) to back
    sameFileRows.sort((a, b) => (side === RED ? a - b : b - a));

    let prefix = '';
    if (sameFileRows.length === 1) {
      prefix = info.name + fileChars[move.fromC];
    } else if (sameFileRows.length === 2) {
      const idx = sameFileRows.indexOf(move.fromR);
      prefix = (idx === 0 ? '前' : '后') + info.name;
    } else if (sameFileRows.length === 3) {
      const idx = sameFileRows.indexOf(move.fromR);
      const pos = idx === 0 ? '前' : idx === 1 ? '中' : '后';
      prefix = pos + info.name;
    } else {
      const idx = sameFileRows.indexOf(move.fromR);
      prefix = numChars[idx + 1] + info.name;
    }

    let action = '';
    let target = '';
    const dr = move.toR - move.fromR;
    if (dr === 0) {
      action = '平';
      target = fileChars[move.toC];
    } else {
      const isForward = side === RED ? dr < 0 : dr > 0;
      action = isForward ? '进' : '退';
      if (type === 'A' || type === 'B' || type === 'N') {
        target = fileChars[move.toC];
      } else {
        target = numChars[Math.abs(dr)];
      }
    }

    return prefix + action + target;
  }

  function normalizeChineseNotation(str) {
    if (!str) return '';
    const map = {
      '帥': '帅',
      '將': '将',
      '俥': '车',
      '車': '车',
      '傌': '马',
      '馬': '马',
      '砲': '炮',
      '包': '炮',
      '進': '进',
      '後': '后',
      '１': '一',
      '２': '二',
      '３': '三',
      '４': '四',
      '５': '五',
      '６': '六',
      '７': '七',
      '８': '八',
      '９': '九',
      '1': '一',
      '2': '二',
      '3': '三',
      '4': '四',
      '5': '五',
      '6': '六',
      '7': '七',
      '8': '八',
      '9': '九'
    };
    let out = '';
    for (let i = 0; i < str.length; i++) {
      const ch = str[i];
      if (/\s/.test(ch)) continue;
      out += map[ch] || ch;
    }
    return out;
  }

  function parseChineseMove(engine, text) {
    const targetNorm = normalizeChineseNotation(text);
    if (!targetNorm) return null;
    const legal = engine.generateLegalMoves(engine.turn);
    for (let i = 0; i < legal.length; i++) {
      const chn = moveToChinese(engine, legal[i]);
      if (normalizeChineseNotation(chn) === targetNorm) {
        return legal[i];
      }
    }
    return null;
  }

  function parseMoveSequence(startEngine, text) {
    const engine = startEngine.clone();
    const cleaned = (text || '')
      .replace(/\d+\s*[\.．、]/g, ' ')
      .replace(/[，,;；。()（）\[\]【】]/g, ' ')
      .trim();
    if (!cleaned) return { ok: true, moves: [] };

    const tokens = cleaned.split(/\s+/).filter(Boolean);
    const moves = [];
    for (let i = 0; i < tokens.length; i++) {
      const token = tokens[i];
      let move = iccsToLegalMove(engine, token);
      if (!move) {
        move = parseChineseMove(engine, token);
      }
      if (!move) {
        return {
          ok: false,
          error: `第 ${i + 1} 步“${token}”在当前局面下不是合法着法`,
          moves
        };
      }
      const chinese = moveToChinese(engine, move);
      const iccs = moveToICCS(move);
      engine.makeMove(move);
      moves.push({ iccs, chinese, move });
    }
    return { ok: true, moves };
  }

  Xiangqi.Notation = {
    moveToICCS,
    iccsToCoords,
    iccsToLegalMove,
    moveToChinese,
    normalizeChineseNotation,
    parseChineseMove,
    parseMoveSequence
  };
})(window);
