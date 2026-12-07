(() => {
  "use strict";

  const files = "abcdefgh";
  const diagonals = [[-1,-1], [-1,1], [1,-1], [1,1]];
  const directions = [...diagonals, [-1,0], [1,0], [0,-1], [0,1]];
  const coordinate = index => files[index % 8] + (8 - Math.floor(index / 8));
  const inside = (row, col) => row >= 0 && row < 8 && col >= 0 && col < 8;
  const other = side => side === "dark" ? "light" : "dark";
  const pieceNames = { p: "pawn", n: "knight", b: "bishop", r: "rook", q: "queen", k: "king" };
  const chessGlyphs = { p: "♟", n: "♞", b: "♝", r: "♜", q: "♛", k: "♚" };

  function paint(container, game, status, pieces, moves, move, locked = null, canMove = true) {
    container.innerHTML = '<p class="market-status" role="status"></p><div class="classic-board ' + game +
      '" role="group" aria-label="' + game + ' board"></div><div class="classic-promotion" hidden></div>';
    container.querySelector("[role=status]").textContent = status;
    const board = container.querySelector(".classic-board");
    const promotion = container.querySelector(".classic-promotion");
    const buttons = [];
    let selected = locked;

    function updateSquares() {
      buttons.forEach((button, index) => {
        const selectable = moves.some(option => option.from === index);
        const destination = moves.some(option => option.from === selected && option.to === index);
        button.classList.toggle("selected", index === selected);
        button.classList.toggle("destination", destination);
        button.disabled = !canMove || (!selectable && !destination);
        button.setAttribute("aria-pressed", String(index === selected));
      });
    }

    function choose(index) {
      const candidates = moves.filter(option => option.from === selected && option.to === index);
      if (candidates.length === 1) return move(candidates[0]);
      if (candidates.length > 1) {
        promotion.replaceChildren();
        promotion.hidden = false;
        for (const candidate of candidates) {
          const button = document.createElement("button");
          button.textContent = "Promote to " + pieceNames[candidate.promotion];
          button.onclick = () => move(candidate);
          promotion.append(button);
        }
        promotion.firstElementChild.focus();
        return;
      }
      promotion.hidden = true;
      if (locked === null) selected = index === selected ? null : index;
      updateSquares();
    }

    pieces.forEach((piece, index) => {
      const button = document.createElement("button");
      button.dataset.square = coordinate(index);
      button.dataset.shade = (Math.floor(index / 8) + index % 8) % 2 ? "dark" : "light";
      button.setAttribute("aria-label", coordinate(index) + ", " + (piece?.label || "empty"));
      if (piece) {
        const marker = document.createElement("span");
        marker.className = "classic-piece " + piece.side;
        marker.textContent = piece.mark || "";
        marker.setAttribute("aria-hidden", "true");
        button.append(marker);
      }
      button.onclick = () => choose(index);
      buttons.push(button);
      board.append(button);
    });
    updateSquares();
  }

  function makeChess(state) {
    const chess = new window.GameOChess.Chess();
    for (const move of state.moves) chess.move(move);
    return chess;
  }

  const chess = {
    start: () => ({ moves: [] }),
    step(state, move) {
      const board = makeChess(state);
      if (board.isGameOver()) throw new Error("This match has ended.");
      const { from, to, promotion } = move;
      const legal = { from: coordinate(from), to: coordinate(to), promotion };
      board.move(legal);
      return { moves: [...state.moves, legal] };
    },
    draw(container, state, canMove, move) {
      if (!window.GameOChess) {
        container.textContent = "The chess rules engine could not load.";
        return;
      }
      const board = makeChess(state);
      const side = board.turn() === "w" ? "White" : "Black";
      const status = board.isCheckmate() ? (side === "White" ? "Black" : "White") + " wins by checkmate."
        : board.isStalemate() ? "Draw by stalemate."
        : board.isDraw() ? "Draw."
        : side + " to move" + (board.inCheck() ? " · Check" : "");
      const moves = board.isGameOver() ? [] : board.moves({ verbose: true }).map(option => ({
        from: indexOf(option.from), to: indexOf(option.to), promotion: option.promotion,
      }));
      const pieces = board.board().flat().map(piece => piece && ({
        side: piece.color === "w" ? "light" : "dark", mark: chessGlyphs[piece.type],
        label: (piece.color === "w" ? "white " : "black ") + pieceNames[piece.type],
      }));
      paint(container, "Chess", status, pieces, moves, move, null, canMove);
    },
  };

  function indexOf(square) {
    return (8 - Number(square[1])) * 8 + files.indexOf(square[0]);
  }

  function reversiMoves(cells, side) {
    return cells.flatMap((piece, target) => {
      if (piece) return [];
      const captured = [];
      for (const [dy, dx] of directions) {
        let row = Math.floor(target / 8) + dy;
        let col = target % 8 + dx;
        const line = [];
        while (inside(row, col) && cells[row * 8 + col] === other(side)) {
          line.push(row * 8 + col);
          row += dy;
          col += dx;
        }
        if (inside(row, col) && cells[row * 8 + col] === side) captured.push(...line);
      }
      return captured.length ? [{ from: null, to: target, captured }] : [];
    });
  }

  const reversi = {
    start() {
      const cells = Array(64).fill(null);
      cells[27] = cells[36] = "light";
      cells[28] = cells[35] = "dark";
      return { cells, turn: "dark", done: false };
    },
    step(state, move) {
      const legal = !state.done && reversiMoves(state.cells, state.turn).find(option => option.to === move.to);
      if (!legal) throw new Error("Choose an empty square that captures an opposing disc.");
      const cells = [...state.cells];
      for (const index of [legal.to, ...legal.captured]) cells[index] = state.turn;
      const rival = other(state.turn);
      if (reversiMoves(cells, rival).length) return { cells, turn: rival, done: false };
      const done = !reversiMoves(cells, state.turn).length;
      return { cells, turn: state.turn, done, skipped: !done ? rival : null };
    },
    draw(container, state, canMove, move) {
      const dark = state.cells.filter(piece => piece === "dark").length;
      const light = state.cells.filter(piece => piece === "light").length;
      const status = state.done ? dark === light ? "Draw." : (dark > light ? "Black" : "White") + " wins."
        : (state.turn === "dark" ? "Black" : "White") + " to move." +
          (state.skipped ? " " + (state.skipped === "dark" ? "Black" : "White") + " has no legal move." : "");
      const pieces = state.cells.map(side => side && ({ side, label: side === "dark" ? "black disc" : "white disc" }));
      paint(container, "Reversi", status + " Black " + dark + " · White " + light, pieces,
        state.done ? [] : reversiMoves(state.cells, state.turn), move, null, canMove);
    },
  };

  function draughtsMoves(state) {
    const moves = [];
    const jumps = [];
    state.cells.forEach((piece, from) => {
      if (piece?.side !== state.turn || (state.chain !== null && from !== state.chain)) return;
      const row = Math.floor(from / 8);
      const col = from % 8;
      const forward = piece.side === "dark" ? 1 : -1;
      for (const [dy, dx] of diagonals) {
        if (!piece.king && dy !== forward) continue;
        const adjacent = (row + dy) * 8 + col + dx;
        if (!inside(row + dy, col + dx)) continue;
        if (!state.cells[adjacent]) moves.push({ from, to: adjacent });
        else if (state.cells[adjacent].side !== piece.side && inside(row + 2 * dy, col + 2 * dx)) {
          const to = (row + 2 * dy) * 8 + col + 2 * dx;
          if (!state.cells[to]) jumps.push({ from, to, capture: adjacent });
        }
      }
    });
    return jumps.length || state.chain !== null ? jumps : moves;
  }

  function positionKey(state) {
    return state.turn + ":" + state.cells.map(piece => piece ? (piece.king ? piece.side[0].toUpperCase() : piece.side[0]) : ".").join("");
  }

  const draughts = {
    start() {
      const cells = Array.from({ length: 64 }, (_, index) => {
        const row = Math.floor(index / 8);
        if ((row + index % 8) % 2 === 0 || (row >= 3 && row < 5)) return null;
        return { side: row < 3 ? "dark" : "light", king: false };
      });
      const state = { cells, turn: "dark", chain: null, outcome: "", quiet: 0, history: [] };
      state.history.push(positionKey(state));
      return state;
    },
    step(state, move) {
      const legal = !state.outcome && draughtsMoves(state).find(option => option.from === move.from && option.to === move.to);
      if (!legal) throw new Error("That move is unavailable.");
      const next = structuredClone(state);
      const piece = next.cells[legal.from];
      const crown = !piece.king && Math.floor(legal.to / 8) === (piece.side === "dark" ? 7 : 0);
      next.cells[legal.to] = piece;
      next.cells[legal.from] = null;
      if (legal.capture !== undefined) {
        next.cells[legal.capture] = null;
        next.chain = legal.to;
        if (!crown && draughtsMoves(next).length) return next;
      }
      if (crown) piece.king = true;
      next.chain = null;
      next.turn = other(state.turn);
      next.quiet = legal.capture !== undefined || !piece.king || crown ? 0 : state.quiet + 1;
      const key = positionKey(next);
      next.history = next.quiet ? [...state.history, key] : [key];
      if (!draughtsMoves(next).length) next.outcome = state.turn;
      else if (next.quiet >= 80 || next.history.filter(previous => previous === key).length >= 3) next.outcome = "draw";
      return next;
    },
    draw(container, state, canMove, move) {
      const name = side => side === "dark" ? "Black" : "Ivory";
      const options = state.outcome ? [] : draughtsMoves(state);
      const status = state.outcome ? state.outcome === "draw" ? "Draw." : name(state.outcome) + " wins."
        : name(state.turn) + " to move." + (state.chain !== null ? " Continue the capture."
          : options.some(option => option.capture !== undefined) ? " A capture is required." : "");
      const pieces = state.cells.map(piece => piece && ({
        side: piece.side, mark: piece.king ? "♛" : "", label: name(piece.side) + (piece.king ? " king" : " man"),
      }));
      paint(container, "Draughts", status, pieces, options, move, state.chain, canMove);
    },
  };

  window.GameOClassics = { chess, reversi, draughts };
})();
