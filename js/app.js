(function (global) {
  'use strict';

  const { RED, BLACK, INITIAL_FEN, PIECE_INFO } = global.Xiangqi.Constants;
  const XiangqiEngine = global.Xiangqi.Engine;
  const Notation = global.Xiangqi.Notation;
  const XiangqiAI = global.Xiangqi.AI;
  const Manuals = global.Xiangqi.Manuals;
  const BoardUI = global.Xiangqi.BoardUI;
  const Sound = global.Xiangqi.Sound;

  const DIFF_LABELS = {
    beginner: '入门',
    easy: '初级',
    medium: '中级',
    hard: '高手'
  };

  class XiangqiApp {
    constructor() {
      this.engine = new XiangqiEngine();
      this.ai = new XiangqiAI();

      this.mode = 'ai'; // 'ai' | 'pvp' | 'manual'
      this.difficulty = 'medium';
      this.playerSide = RED;
      this.flipped = false;

      this.selected = null;
      this.legalTargets = [];
      this.hintInfo = null;
      this.gameOverState = null;

      this.aiThinking = false;
      this.aiToken = 0;

      // Manual / review state
      this.currentManual = null;
      this.manualStep = 0; // 0 .. moves.length
      this.manualMoves = []; // [{ iccs, chinese, comment }]
      this.manualStartFen = INITIAL_FEN;
      this.inVariation = false;
      this.autoPlayTimer = null;

      this.cacheElements();
      this.boardUI = new BoardUI(this.els.boardContainer, {
        onSquareClick: (r, c) => this.handleSquareClick(r, c)
      });

      this.bindEvents();
      this.populateManualSelect();
      this.updateSoundButton();
      this.startMatch();
    }

    cacheElements() {
      const $ = (id) => document.getElementById(id);
      this.els = {
        boardContainer: $('chessboard-container'),
        modeTabs: document.querySelectorAll('.mode-tab'),
        btnEvalToggle: $('btn-eval-toggle'),
        btnSound: $('btn-sound'),
        btnRules: $('btn-rules'),
        evalBarWrap: $('eval-bar-wrap'),
        evalBarBlack: $('eval-bar-black'),
        evalScoreTag: $('eval-score-tag'),

        topPlayerBar: $('top-player-bar'),
        bottomPlayerBar: $('bottom-player-bar'),
        topPlayerSeal: $('top-player-seal'),
        bottomPlayerSeal: $('bottom-player-seal'),
        topPlayerName: $('top-player-name'),
        bottomPlayerName: $('bottom-player-name'),
        topPlayerMeta: $('top-player-meta'),
        bottomPlayerMeta: $('bottom-player-meta'),
        topCaptured: $('top-captured'),
        bottomCaptured: $('bottom-captured'),

        turnPill: $('turn-pill'),
        roundPill: $('round-pill'),
        hintBanner: $('hint-banner'),
        hintText: $('hint-text'),

        panelAi: $('panel-ai'),
        panelPvp: $('panel-pvp'),
        panelManual: $('panel-manual'),
        aiThinkingBadge: $('ai-thinking-badge'),
        diffButtons: document.querySelectorAll('#difficulty-group .seg-btn'),
        sideButtons: document.querySelectorAll('#player-side-group .seg-btn'),

        manualSelect: $('manual-select'),
        btnDeleteManual: $('btn-delete-manual'),
        btnFreeManual: $('btn-free-manual'),
        btnImportExport: $('btn-import-export'),
        btnStepStart: $('btn-step-start'),
        btnStepPrev: $('btn-step-prev'),
        btnAutoPlay: $('btn-auto-play'),
        btnStepNext: $('btn-step-next'),
        btnStepEnd: $('btn-step-end'),
        autoplaySpeed: $('autoplay-speed'),
        variationBanner: $('variation-banner'),
        btnExitVariation: $('btn-exit-variation'),
        commentaryText: $('commentary-text'),

        btnUndo: $('btn-undo'),
        btnHint: $('btn-hint'),
        btnFlip: $('btn-flip'),
        btnRestart: $('btn-restart'),
        btnResign: $('btn-resign'),
        btnSaveManual: $('btn-save-manual'),
        btnOpenExport: $('btn-open-export'),

        moveListScroll: $('move-list-scroll'),
        moveTableBody: $('move-table-body'),
        emptyHistory: $('empty-history'),

        gameoverModal: $('gameover-modal'),
        gameoverSeal: $('gameover-seal'),
        gameoverTitle: $('gameover-title'),
        gameoverReason: $('gameover-reason'),
        gameoverStats: $('gameover-stats'),
        btnGameoverRematch: $('btn-gameover-rematch'),
        btnGameoverReview: $('btn-gameover-review'),
        btnGameoverClose: $('btn-gameover-close'),

        ioModal: $('io-modal'),
        btnIoClose: $('btn-io-close'),
        ioTabs: document.querySelectorAll('.io-tab'),
        ioExportPane: $('io-export-pane'),
        ioImportPane: $('io-import-pane'),
        exportFenInput: $('export-fen-input'),
        exportChineseText: $('export-chinese-text'),
        exportIccsText: $('export-iccs-text'),
        importTitleInput: $('import-title-input'),
        importFenInput: $('import-fen-input'),
        importMovesInput: $('import-moves-input'),
        importError: $('import-error'),
        btnDoImport: $('btn-do-import'),

        rulesModal: $('rules-modal'),
        btnRulesClose: $('btn-rules-close'),
        toast: $('toast')
      };
    }

    bindEvents() {
      this.els.modeTabs.forEach((tab) => {
        tab.addEventListener('click', () => this.switchMode(tab.dataset.mode));
      });

      this.els.diffButtons.forEach((btn) => {
        btn.addEventListener('click', () => {
          this.difficulty = btn.dataset.diff;
          this.els.diffButtons.forEach((b) => b.classList.toggle('active', b === btn));
          this.updatePlayerBars();
          this.showToast(`已切换难度：${DIFF_LABELS[this.difficulty]}`);
        });
      });

      this.els.sideButtons.forEach((btn) => {
        btn.addEventListener('click', () => {
          const nextSide = btn.dataset.side;
          if (this.playerSide === nextSide) return;
          this.playerSide = nextSide;
          this.els.sideButtons.forEach((b) => b.classList.toggle('active', b === btn));
          this.flipped = this.playerSide === BLACK;
          this.boardUI.setFlipped(this.flipped);
          this.startMatch();
        });
      });

      this.els.btnEvalToggle.addEventListener('click', () => {
        const hidden = this.els.evalBarWrap.classList.toggle('hidden');
        this.els.btnEvalToggle.classList.toggle('active', !hidden);
      });

      this.els.btnSound.addEventListener('click', () => {
        Sound.setMuted(!Sound.isMuted());
        this.updateSoundButton();
      });

      this.els.btnRules.addEventListener('click', () => this.els.rulesModal.classList.remove('hidden'));
      this.els.btnRulesClose.addEventListener('click', () => this.els.rulesModal.classList.add('hidden'));
      this.els.rulesModal.addEventListener('click', (e) => {
        if (e.target === this.els.rulesModal) this.els.rulesModal.classList.add('hidden');
      });

      this.els.btnUndo.addEventListener('click', () => this.handleUndo());
      this.els.btnHint.addEventListener('click', () => this.handleHint());
      this.els.btnFlip.addEventListener('click', () => this.toggleFlip());
      this.els.btnRestart.addEventListener('click', () => this.handleRestart());
      this.els.btnResign.addEventListener('click', () => this.handleResign());
      this.els.btnSaveManual.addEventListener('click', () => this.handleSaveCurrentManual());

      // Manual controls
      this.els.manualSelect.addEventListener('change', () => {
        this.loadManual(Manuals.getManualById(this.els.manualSelect.value));
      });
      this.els.btnDeleteManual.addEventListener('click', () => this.deleteCurrentUserManual());
      this.els.btnFreeManual.addEventListener('click', () => this.startFreeManual());
      this.els.btnStepStart.addEventListener('click', () => this.goToManualStep(0));
      this.els.btnStepPrev.addEventListener('click', () => this.stepManual(-1));
      this.els.btnStepNext.addEventListener('click', () => this.stepManual(1));
      this.els.btnStepEnd.addEventListener('click', () => this.goToManualStep(this.manualMoves.length));
      this.els.btnAutoPlay.addEventListener('click', () => this.toggleAutoPlay());
      this.els.btnExitVariation.addEventListener('click', () => this.exitVariation());

      // Modals
      this.els.btnGameoverRematch.addEventListener('click', () => {
        this.els.gameoverModal.classList.add('hidden');
        this.startMatch();
      });
      this.els.btnGameoverReview.addEventListener('click', () => {
        this.els.gameoverModal.classList.add('hidden');
        this.enterReviewFromCurrentGame();
      });
      this.els.btnGameoverClose.addEventListener('click', () => {
        this.els.gameoverModal.classList.add('hidden');
      });

      this.els.btnImportExport.addEventListener('click', () => this.openIoModal('export'));
      this.els.btnOpenExport.addEventListener('click', () => this.openIoModal('export'));
      this.els.btnIoClose.addEventListener('click', () => this.els.ioModal.classList.add('hidden'));
      this.els.ioModal.addEventListener('click', (e) => {
        if (e.target === this.els.ioModal) this.els.ioModal.classList.add('hidden');
      });
      this.els.ioTabs.forEach((tab) => {
        tab.addEventListener('click', () => this.switchIoTab(tab.dataset.iotab));
      });
      document.querySelectorAll('[data-copy]').forEach((btn) => {
        btn.addEventListener('click', () => this.copyElementValue(btn.dataset.copy));
      });
      this.els.btnDoImport.addEventListener('click', () => this.handleImportSubmit());

      // Keyboard shortcuts
      document.addEventListener('keydown', (e) => {
        const tag = (e.target && e.target.tagName) || '';
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
          e.preventDefault();
          this.handleUndo();
        } else if (e.key.toLowerCase() === 'h') {
          this.handleHint();
        } else if (e.key.toLowerCase() === 'f') {
          this.toggleFlip();
        } else if (this.mode === 'manual') {
          if (e.key === 'ArrowLeft') {
            e.preventDefault();
            this.stepManual(-1);
          } else if (e.key === 'ArrowRight') {
            e.preventDefault();
            this.stepManual(1);
          }
        }
      });
    }

    updateSoundButton() {
      this.els.btnSound.textContent = Sound.isMuted() ? '音效：关' : '音效：开';
      this.els.btnSound.classList.toggle('active', !Sound.isMuted());
    }

    showToast(msg) {
      clearTimeout(this.toastTimer);
      this.els.toast.textContent = msg;
      this.els.toast.classList.add('visible');
      this.toastTimer = setTimeout(() => {
        this.els.toast.classList.remove('visible');
      }, 2200);
    }

    cancelAI() {
      this.aiToken++;
      this.aiThinking = false;
      this.els.aiThinkingBadge.classList.add('hidden');
    }

    stopAutoPlay() {
      if (this.autoPlayTimer) {
        clearInterval(this.autoPlayTimer);
        this.autoPlayTimer = null;
      }
      this.els.btnAutoPlay.textContent = '▶ 演播';
    }

    switchMode(nextMode) {
      if (this.mode === nextMode) return;
      this.cancelAI();
      this.stopAutoPlay();
      this.mode = nextMode;

      this.els.modeTabs.forEach((tab) => {
        const active = tab.dataset.mode === nextMode;
        tab.classList.toggle('active', active);
        tab.setAttribute('aria-selected', String(active));
      });

      this.els.panelAi.classList.toggle('hidden', nextMode !== 'ai');
      this.els.panelPvp.classList.toggle('hidden', nextMode !== 'pvp');
      this.els.panelManual.classList.toggle('hidden', nextMode !== 'manual');
      this.els.btnResign.disabled = nextMode === 'manual';

      if (nextMode === 'manual') {
        this.flipped = false;
        this.boardUI.setFlipped(false);
        const firstId = this.els.manualSelect.value || Manuals.BUILTIN_MANUALS[0].id;
        this.loadManual(Manuals.getManualById(firstId));
      } else if (nextMode === 'pvp') {
        this.startMatch();
      } else {
        this.flipped = this.playerSide === BLACK;
        this.boardUI.setFlipped(this.flipped);
        this.startMatch();
      }
    }

    startMatch() {
      this.cancelAI();
      this.stopAutoPlay();
      this.engine.reset();
      this.selected = null;
      this.legalTargets = [];
      this.hintInfo = null;
      this.gameOverState = null;
      this.inVariation = false;
      this.els.gameoverModal.classList.add('hidden');

      this.renderAll();

      if (this.mode === 'ai' && this.engine.turn !== this.playerSide) {
        this.triggerAIMove();
      }
    }

    handleRestart() {
      if (this.mode === 'manual') {
        this.goToManualStep(0);
      } else {
        this.startMatch();
      }
    }

    toggleFlip() {
      this.flipped = !this.flipped;
      this.boardUI.setFlipped(this.flipped);
      this.renderAll();
    }

    handleSquareClick(r, c) {
      if (this.aiThinking) return;
      if (this.gameOverState && this.mode !== 'manual') return;
      if (this.mode === 'ai' && this.engine.turn !== this.playerSide) return;

      this.stopAutoPlay();

      // Check if clicked square is a legal destination for the selected piece
      if (this.selected) {
        const move = this.legalTargets.find((m) => m.toR === r && m.toC === c);
        if (move) {
          this.executePlayerMove(move);
          return;
        }
      }

      const piece = this.engine.getPiece(r, c);
      if (piece && XiangqiEngine.getSide(piece) === this.engine.turn) {
        if (this.selected && this.selected.r === r && this.selected.c === c) {
          this.selected = null;
          this.legalTargets = [];
        } else {
          this.selected = { r, c };
          this.legalTargets = this.engine.getLegalMovesFrom(r, c);
          Sound.playSelect();
        }
        this.renderBoardOnly();
        return;
      }

      if (this.selected) {
        Sound.playIllegal();
        this.selected = null;
        this.legalTargets = [];
        this.renderBoardOnly();
      }
    }

    executePlayerMove(move) {
      const chinese = Notation.moveToChinese(this.engine, move);
      const iccs = Notation.moveToICCS(move);
      const isCapture = Boolean(move.captured);

      this.engine.makeMove(move);
      this.selected = null;
      this.legalTargets = [];
      this.hintInfo = null;

      if (this.mode === 'manual') {
        this.handleManualUserMove(iccs, chinese);
      }

      const status = this.engine.getGameStatus();
      this.playMoveSound(isCapture, status);
      this.renderAll(status);

      if (status.over) {
        if (this.mode !== 'manual') {
          this.onGameOver(status);
        }
        return;
      }

      if (this.mode === 'ai' && this.engine.turn !== this.playerSide) {
        this.triggerAIMove();
      }
    }

    handleManualUserMove(iccs, chinese) {
      // If at end of free manual (or appending to a free manual), extend main line
      if (!this.currentManual || (this.currentManual.isFree && !this.inVariation && this.manualStep === this.manualMoves.length)) {
        this.manualMoves.push({ iccs, chinese, comment: '' });
        this.manualStep = this.manualMoves.length;
      } else if (!this.inVariation && this.manualStep < this.manualMoves.length && this.manualMoves[this.manualStep].iccs === iccs) {
        // User played the exact main-line move
        this.manualStep++;
      } else {
        this.inVariation = true;
        this.els.variationBanner.classList.remove('hidden');
      }
    }

    playMoveSound(isCapture, status) {
      if (status.over) {
        const isWin = status.winner === RED || (this.mode === 'ai' && status.winner === this.playerSide);
        Sound.playGameOver(isWin);
      } else if (status.inCheck) {
        Sound.playCheck();
        this.boardUI.showStamp('将军', 'check');
      } else if (isCapture) {
        Sound.playCapture();
      } else {
        Sound.playMove();
      }
    }

    async triggerAIMove() {
      const token = ++this.aiToken;
      this.aiThinking = true;
      this.els.aiThinkingBadge.classList.remove('hidden');
      this.updatePlayerBars();

      const res = await this.ai.findBestMove(this.engine, this.difficulty, {
        isCancelled: () => token !== this.aiToken
      });

      if (token !== this.aiToken) return;

      this.aiThinking = false;
      this.els.aiThinkingBadge.classList.add('hidden');

      if (!res || !res.move) {
        const status = this.engine.getGameStatus();
        this.renderAll(status);
        if (status.over) this.onGameOver(status);
        return;
      }

      const isCapture = Boolean(res.move.captured);
      this.engine.makeMove(res.move);
      this.selected = null;
      this.legalTargets = [];
      this.hintInfo = null;

      const status = this.engine.getGameStatus();
      this.playMoveSound(isCapture, status);
      this.renderAll(status);

      if (status.over) {
        this.onGameOver(status);
      }
    }

    handleUndo() {
      if (this.mode === 'manual') {
        if (this.inVariation) {
          this.engine.unmakeMove();
          if (this.engine.history.length <= this.manualStep) {
            this.inVariation = false;
            this.els.variationBanner.classList.add('hidden');
          }
          this.selected = null;
          this.legalTargets = [];
          this.hintInfo = null;
          this.renderAll();
        } else {
          this.stepManual(-1);
        }
        return;
      }

      if (this.engine.history.length === 0) {
        this.showToast('当前已是开局，无法悔棋');
        return;
      }

      this.gameOverState = null;
      this.els.gameoverModal.classList.add('hidden');
      this.selected = null;
      this.legalTargets = [];
      this.hintInfo = null;

      if (this.mode === 'ai') {
        const wasThinking = this.aiThinking;
        this.cancelAI();
        if (wasThinking) {
          // Undo player's last move
          this.engine.unmakeMove();
        } else if (this.engine.turn === this.playerSide) {
          if (this.engine.history.length >= 2) {
            this.engine.unmakeMove();
            this.engine.unmakeMove();
          } else {
            this.showToast('尚未轮到我方落子，无法再悔');
            return;
          }
        } else {
          this.engine.unmakeMove();
        }
      } else {
        this.engine.unmakeMove();
      }

      Sound.playSelect();
      this.renderAll();
    }

    async handleHint() {
      if (this.aiThinking) {
        this.showToast('电脑正在思索，请稍候');
        return;
      }
      if (this.gameOverState && this.mode !== 'manual') return;
      if (this.mode === 'ai' && this.engine.turn !== this.playerSide) {
        this.showToast('请等待电脑落子后再使用提示');
        return;
      }

      this.els.btnHint.disabled = true;
      this.els.hintBanner.classList.remove('hidden');
      this.els.hintText.textContent = '正在推演最佳招法…';

      const token = this.aiToken;
      const hint = await this.ai.getHint(this.engine, {
        isCancelled: () => token !== this.aiToken
      });
      this.els.btnHint.disabled = false;

      if (token !== this.aiToken || !hint) {
        this.els.hintBanner.classList.add('hidden');
        return;
      }

      this.hintInfo = hint;
      this.els.hintBanner.classList.remove('hidden');
      this.els.hintText.textContent = `建议：${hint.chinese}（${hint.reason}）`;
      Sound.playSelect();
      this.renderBoardOnly();
    }

    handleResign() {
      if (this.mode === 'manual' || this.gameOverState) return;
      this.cancelAI();
      const loser = this.mode === 'ai' ? this.playerSide : this.engine.turn;
      const winner = XiangqiEngine.oppositeSide(loser);
      const status = {
        over: true,
        winner,
        inCheck: false,
        reason: `${loser === RED ? '红方' : '黑方'}主动认输`,
        type: 'resign'
      };
      Sound.playGameOver(false);
      this.onGameOver(status);
    }

    onGameOver(status) {
      this.gameOverState = status;
      this.aiThinking = false;
      this.els.aiThinkingBadge.classList.add('hidden');

      if (status.winner === RED) {
        this.boardUI.showStamp(status.type === 'checkmate' ? '绝杀' : '红胜', 'red');
        this.els.gameoverSeal.textContent = '红';
        this.els.gameoverSeal.className = 'modal-seal';
        this.els.gameoverTitle.textContent = '红方获胜';
      } else if (status.winner === BLACK) {
        this.boardUI.showStamp(status.type === 'checkmate' ? '绝杀' : '黑胜', 'black');
        this.els.gameoverSeal.textContent = '黑';
        this.els.gameoverSeal.className = 'modal-seal black';
        this.els.gameoverTitle.textContent = '黑方获胜';
      } else {
        this.boardUI.showStamp('和棋', 'draw');
        this.els.gameoverSeal.textContent = '和';
        this.els.gameoverSeal.className = 'modal-seal draw';
        this.els.gameoverTitle.textContent = '双方言和';
      }

      this.els.gameoverReason.textContent = status.reason;
      const totalPlies = this.engine.history.length;
      const rounds = Math.ceil(totalPlies / 2);
      this.els.gameoverStats.textContent = `总计 ${rounds} 回合（${totalPlies} 步）`;
      this.els.gameoverModal.classList.remove('hidden');
      this.updateStatusBar(status);
    }

    /* ============== 打谱模式逻辑 ============== */
    populateManualSelect(selectedId) {
      const all = Manuals.getAllManuals();
      const groups = [
        { key: 'opening', label: '—— 名局布局 ——' },
        { key: 'endgame', label: '—— 杀法残局 ——' },
        { key: 'user', label: '—— 我的棋谱 ——' }
      ];
      this.els.manualSelect.innerHTML = '';
      groups.forEach((g) => {
        const items = all.filter((m) => m.category === g.key);
        if (items.length === 0) return;
        const optgroup = document.createElement('optgroup');
        optgroup.label = g.label;
        items.forEach((m) => {
          const opt = document.createElement('option');
          opt.value = m.id;
          opt.textContent = m.title;
          optgroup.appendChild(opt);
        });
        this.els.manualSelect.appendChild(optgroup);
      });
      if (selectedId) {
        this.els.manualSelect.value = selectedId;
      }
    }

    loadManual(manual) {
      this.stopAutoPlay();
      this.currentManual = manual;
      this.manualStartFen = manual.fen || INITIAL_FEN;
      this.inVariation = false;
      this.els.variationBanner.classList.add('hidden');
      this.els.btnDeleteManual.classList.toggle('hidden', manual.category !== 'user');

      // Precompute Chinese notation for each move
      const tempEngine = new XiangqiEngine(this.manualStartFen);
      this.manualMoves = (manual.moves || []).map((step) => {
        const m = Notation.iccsToLegalMove(tempEngine, step.iccs);
        const chinese = m ? Notation.moveToChinese(tempEngine, m) : step.chinese || step.iccs;
        if (m) tempEngine.makeMove(m);
        return {
          iccs: step.iccs,
          chinese,
          comment: step.comment || ''
        };
      });

      this.goToManualStep(0);
    }

    startFreeManual() {
      this.stopAutoPlay();
      this.currentManual = {
        id: null,
        title: '自由打谱',
        category: 'free',
        isFree: true,
        description: '自由推演模式：可按顺序走子记录棋谱，完成后可点击“存谱”保存。',
        fen: INITIAL_FEN,
        moves: []
      };
      this.manualStartFen = INITIAL_FEN;
      this.manualMoves = [];
      this.manualStep = 0;
      this.inVariation = false;
      this.els.variationBanner.classList.add('hidden');
      this.els.btnDeleteManual.classList.add('hidden');
      this.goToManualStep(0);
      this.showToast('已进入自由打谱模式');
    }

    goToManualStep(step) {
      const clamped = Math.max(0, Math.min(step, this.manualMoves.length));
      this.manualStep = clamped;
      this.inVariation = false;
      this.els.variationBanner.classList.add('hidden');
      this.selected = null;
      this.legalTargets = [];
      this.hintInfo = null;

      this.engine.loadFEN(this.manualStartFen);
      for (let i = 0; i < clamped; i++) {
        const m = Notation.iccsToLegalMove(this.engine, this.manualMoves[i].iccs);
        if (m) this.engine.makeMove(m);
      }

      const status = this.engine.getGameStatus();
      if (clamped > 0) {
        const lastHist = this.engine.history[this.engine.history.length - 1];
        if (status.inCheck) Sound.playCheck();
        else if (lastHist && lastHist.captured) Sound.playCapture();
        else Sound.playMove();
      }
      this.renderAll(status);
    }

    stepManual(delta) {
      if (this.inVariation) {
        this.goToManualStep(this.manualStep);
        return;
      }
      const next = this.manualStep + delta;
      if (next < 0 || next > this.manualMoves.length) {
        this.stopAutoPlay();
        return;
      }
      this.goToManualStep(next);
    }

    exitVariation() {
      this.goToManualStep(this.manualStep);
    }

    toggleAutoPlay() {
      if (this.autoPlayTimer) {
        this.stopAutoPlay();
        return;
      }
      if (this.manualStep >= this.manualMoves.length) {
        this.goToManualStep(0);
      }
      this.els.btnAutoPlay.textContent = '⏸ 暂停';
      const ms = parseInt(this.els.autoplaySpeed.value, 10) || 1000;
      this.autoPlayTimer = setInterval(() => {
        if (this.manualStep >= this.manualMoves.length) {
          this.stopAutoPlay();
          return;
        }
        this.stepManual(1);
      }, ms);
    }

    enterReviewFromCurrentGame() {
      const moves = this.engine.history.map((h) => ({
        iccs: Notation.moveToICCS({
          fromR: h.from.r,
          fromC: h.from.c,
          toR: h.to.r,
          toC: h.to.c
        }),
        comment: ''
      }));
      const reviewManual = {
        id: null,
        title: '本局复盘',
        category: 'free',
        isFree: true,
        description: '来自刚刚结束的对局复盘，可自由前后推演并保存棋谱。',
        fen: INITIAL_FEN,
        moves
      };
      this.switchMode('manual');
      this.loadManual(reviewManual);
      this.goToManualStep(moves.length);
    }

    handleSaveCurrentManual() {
      const moves = this.engine.history.map((h) => ({
        iccs: Notation.moveToICCS({
          fromR: h.from.r,
          fromC: h.from.c,
          toR: h.to.r,
          toC: h.to.c
        }),
        comment: ''
      }));
      if (moves.length === 0) {
        this.showToast('当前尚无着法，无需保存');
        return;
      }
      const defaultName = `对局谱 ${new Date().toLocaleTimeString('zh-CN', { hour12: false })}`;
      const title = global.prompt('请输入保存的棋谱名称：', defaultName);
      if (!title) return;

      const startFen = this.mode === 'manual' ? this.manualStartFen : INITIAL_FEN;
      const saved = Manuals.saveUserManual({
        title,
        fen: startFen,
        moves
      });
      this.populateManualSelect(saved.id);
      this.showToast(`已保存棋谱「${saved.title}」`);
    }

    deleteCurrentUserManual() {
      if (!this.currentManual || this.currentManual.category !== 'user') return;
      Manuals.deleteUserManual(this.currentManual.id);
      this.populateManualSelect();
      const firstId = this.els.manualSelect.value || Manuals.BUILTIN_MANUALS[0].id;
      this.loadManual(Manuals.getManualById(firstId));
      this.showToast('已删除自建棋谱');
    }

    /* ============== 导入导出 ============== */
    openIoModal(tab = 'export') {
      this.switchIoTab(tab);
      this.els.exportFenInput.value = this.engine.toFEN();

      // Build export strings from current history (or active manual)
      const startFen = this.mode === 'manual' ? this.manualStartFen : INITIAL_FEN;
      const temp = new XiangqiEngine(startFen);
      const chinesePairs = [];
      const iccsList = [];
      const sourceMoves =
        this.mode === 'manual' && !this.inVariation
          ? this.manualMoves
          : this.engine.history.map((h) => ({
              iccs: Notation.moveToICCS({
                fromR: h.from.r,
                fromC: h.from.c,
                toR: h.to.r,
                toC: h.to.c
              })
            }));

      for (let i = 0; i < sourceMoves.length; i++) {
        const m = Notation.iccsToLegalMove(temp, sourceMoves[i].iccs);
        if (!m) break;
        const chn = Notation.moveToChinese(temp, m);
        temp.makeMove(m);
        iccsList.push(sourceMoves[i].iccs);
        if (i % 2 === 0) {
          chinesePairs.push(`${Math.floor(i / 2) + 1}. ${chn}`);
        } else {
          chinesePairs[chinesePairs.length - 1] += ` ${chn}`;
        }
      }

      this.els.exportChineseText.value = chinesePairs.join('  ');
      this.els.exportIccsText.value = iccsList.join(' ');
      this.els.importError.classList.add('hidden');
      this.els.ioModal.classList.remove('hidden');
    }

    switchIoTab(tab) {
      this.els.ioTabs.forEach((t) => t.classList.toggle('active', t.dataset.iotab === tab));
      this.els.ioExportPane.classList.toggle('hidden', tab !== 'export');
      this.els.ioImportPane.classList.toggle('hidden', tab !== 'import');
    }

    copyElementValue(elId) {
      const el = document.getElementById(elId);
      if (!el) return;
      const text = el.value;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(() => this.showToast('已复制到剪贴板'));
      } else {
        el.select();
        document.execCommand('copy');
        this.showToast('已复制到剪贴板');
      }
    }

    handleImportSubmit() {
      const title = this.els.importTitleInput.value.trim() || '导入的棋谱';
      const fenStr = this.els.importFenInput.value.trim() || INITIAL_FEN;
      const movesStr = this.els.importMovesInput.value.trim();

      let startEngine;
      try {
        startEngine = new XiangqiEngine(fenStr);
      } catch (err) {
        this.els.importError.textContent = `FEN 格式有误：${err.message}`;
        this.els.importError.classList.remove('hidden');
        return;
      }

      const parsed = Notation.parseMoveSequence(startEngine, movesStr);
      if (!parsed.ok) {
        this.els.importError.textContent = parsed.error;
        this.els.importError.classList.remove('hidden');
        return;
      }

      const saved = Manuals.saveUserManual({
        title,
        fen: fenStr,
        moves: parsed.moves.map((m) => ({ iccs: m.iccs, comment: '' }))
      });

      this.els.ioModal.classList.add('hidden');
      if (this.mode !== 'manual') {
        this.switchMode('manual');
      }
      this.populateManualSelect(saved.id);
      this.loadManual(saved);
      this.showToast(`成功导入棋谱「${saved.title}」`);
    }

    /* ============== 渲染 ============== */
    renderAll(cachedStatus) {
      const status = cachedStatus || this.engine.getGameStatus();
      this.renderBoardOnly(status);
      this.updateStatusBar(status);
      this.updatePlayerBars(status);
      this.updateEvalBar();
      this.renderMoveHistory();
      this.updateCommentary();
    }

    renderBoardOnly(cachedStatus) {
      const status = cachedStatus || this.engine.getGameStatus();
      const lastHist =
        this.engine.history.length > 0
          ? this.engine.history[this.engine.history.length - 1]
          : null;
      const checkKingPos = status.inCheck ? this.engine.findKing(this.engine.turn) : null;

      this.boardUI.setInteractionState({
        selected: this.selected,
        legalTargets: this.legalTargets,
        lastMove: lastHist ? { from: lastHist.from, to: lastHist.to } : null,
        hintMove: this.hintInfo ? this.hintInfo.move : null,
        checkKingPos
      });
      this.boardUI.render(this.engine);
    }

    updateStatusBar(status) {
      if (!this.hintInfo) {
        this.els.hintBanner.classList.add('hidden');
      }
      if (status.over && this.mode !== 'manual') {
        this.els.turnPill.textContent =
          status.winner === RED ? '红方胜' : status.winner === BLACK ? '黑方胜' : '和棋';
        this.els.turnPill.className = 'turn-pill over';
      } else {
        this.els.turnPill.textContent =
          this.engine.turn === RED ? '红方走棋' : '黑方走棋';
        this.els.turnPill.className = `turn-pill ${this.engine.turn === RED ? 'red' : 'black'}`;
        if (status.inCheck) {
          this.els.turnPill.textContent += ' · 将军！';
        }
      }
      this.els.roundPill.textContent = `第 ${this.engine.fullMoveNumber} 回合`;
    }

    updatePlayerBars(status) {
      const topSide = this.flipped ? RED : BLACK;
      const bottomSide = this.flipped ? BLACK : RED;

      const labelForSide = (side) => {
        if (this.mode === 'ai') {
          return side === this.playerSide
            ? `我方玩家（${side === RED ? '执红' : '执黑'}）`
            : `电脑（${DIFF_LABELS[this.difficulty]}）`;
        }
        if (this.mode === 'pvp') {
          return side === RED ? '红方棋手' : '黑方棋手';
        }
        return side === RED ? '红方（先手）' : '黑方（后手）';
      };

      const metaForSide = (side) => {
        if (status && status.over && this.mode !== 'manual') return '对局结束';
        if (this.engine.turn !== side) return '等待对方落子';
        if (this.mode === 'ai' && side !== this.playerSide && this.aiThinking) {
          return '正在深度思索…';
        }
        return '轮到走棋';
      };

      this.els.topPlayerSeal.textContent = topSide === RED ? '红' : '黑';
      this.els.topPlayerSeal.className = `side-seal ${topSide === RED ? 'red' : 'black'}`;
      this.els.topPlayerName.textContent = labelForSide(topSide);
      this.els.topPlayerMeta.textContent = metaForSide(topSide);
      this.els.topPlayerBar.classList.toggle('active-turn', this.engine.turn === topSide);

      this.els.bottomPlayerSeal.textContent = bottomSide === RED ? '红' : '黑';
      this.els.bottomPlayerSeal.className = `side-seal ${bottomSide === RED ? 'red' : 'black'}`;
      this.els.bottomPlayerName.textContent = labelForSide(bottomSide);
      this.els.bottomPlayerMeta.textContent = metaForSide(bottomSide);
      this.els.bottomPlayerBar.classList.toggle('active-turn', this.engine.turn === bottomSide);

      // Captured pieces
      const { capturedByRed, capturedByBlack } = this.engine.getCapturedPieces();
      const renderTray = (trayEl, pieces) => {
        trayEl.innerHTML = '';
        pieces.forEach((p) => {
          const chip = document.createElement('span');
          const info = PIECE_INFO[p];
          chip.className = `captured-chip ${info.side === RED ? 'red' : 'black'}`;
          chip.textContent = info.name;
          trayEl.appendChild(chip);
        });
      };

      renderTray(this.els.topCaptured, topSide === RED ? capturedByRed : capturedByBlack);
      renderTray(this.els.bottomCaptured, bottomSide === RED ? capturedByRed : capturedByBlack);
    }

    updateEvalBar() {
      // Static evaluation from Red's perspective
      const evalFromTurn = XiangqiAI.evaluate(this.engine);
      const redAdv = this.engine.turn === RED ? evalFromTurn : -evalFromTurn;
      const clamped = Math.max(-1200, Math.min(1200, redAdv));
      const redPct = 50 + (clamped / 1200) * 44;
      const blackPct = 100 - redPct;
      this.els.evalBarBlack.style.height = `${blackPct.toFixed(1)}%`;

      if (Math.abs(redAdv) < 35) {
        this.els.evalScoreTag.textContent = '均势';
      } else {
        const prefix = redAdv > 0 ? '红+' : '黑+';
        const pawns = (Math.abs(redAdv) / 100).toFixed(1);
        this.els.evalScoreTag.textContent = `${prefix}${pawns}`;
      }
    }

    renderMoveHistory() {
      const tbody = this.els.moveTableBody;
      tbody.innerHTML = '';

      if (this.mode === 'manual' && !this.inVariation) {
        const moves = this.manualMoves;
        this.els.emptyHistory.classList.toggle('hidden', moves.length > 0);
        for (let i = 0; i < moves.length; i += 2) {
          const tr = document.createElement('tr');
          const roundTd = document.createElement('td');
          roundTd.textContent = `${Math.floor(i / 2) + 1}.`;
          tr.appendChild(roundTd);

          [i, i + 1].forEach((idx) => {
            const td = document.createElement('td');
            if (idx < moves.length) {
              td.className = 'move-cell';
              if (this.manualStep === idx + 1) td.classList.add('active');
              td.textContent = moves[idx].chinese;
              td.addEventListener('click', () => this.goToManualStep(idx + 1));
            }
            tr.appendChild(td);
          });
          tbody.appendChild(tr);
        }
        const activeCell = tbody.querySelector('.move-cell.active');
        if (activeCell) activeCell.scrollIntoView({ block: 'nearest' });
        return;
      }

      // Live game or variation history
      const temp = new XiangqiEngine(this.mode === 'manual' ? this.manualStartFen : INITIAL_FEN);
      const items = this.engine.history.map((h) => {
        const m = { fromR: h.from.r, fromC: h.from.c, toR: h.to.r, toC: h.to.c, piece: h.piece };
        const chn = Notation.moveToChinese(temp, m);
        temp.makeMove(m, true);
        return chn;
      });

      this.els.emptyHistory.classList.toggle('hidden', items.length > 0);
      for (let i = 0; i < items.length; i += 2) {
        const tr = document.createElement('tr');
        const roundTd = document.createElement('td');
        roundTd.textContent = `${Math.floor(i / 2) + 1}.`;
        tr.appendChild(roundTd);

        [i, i + 1].forEach((idx) => {
          const td = document.createElement('td');
          if (idx < items.length) {
            td.className = 'move-cell';
            if (idx === items.length - 1) td.classList.add('active');
            td.textContent = items[idx];
          }
          tr.appendChild(td);
        });
        tbody.appendChild(tr);
      }
      this.els.moveListScroll.scrollTop = this.els.moveListScroll.scrollHeight;
    }

    updateCommentary() {
      if (this.mode !== 'manual') return;
      if (this.inVariation) {
        this.els.commentaryText.textContent = '当前处于变着试下分支中，可继续推演或点击“返回主谱”回到原着法。';
        return;
      }
      if (this.manualStep === 0) {
        this.els.commentaryText.textContent =
          (this.currentManual && this.currentManual.description) ||
          '点击“▶ 演播”或“>”逐步赏析棋谱。';
        return;
      }
      const stepObj = this.manualMoves[this.manualStep - 1];
      this.els.commentaryText.textContent =
        (stepObj && stepObj.comment) ||
        `第 ${this.manualStep} 步：${stepObj ? stepObj.chinese : ''}`;
    }
  }

  global.addEventListener('DOMContentLoaded', () => {
    global.xiangqiApp = new XiangqiApp();
  });
})(window);
