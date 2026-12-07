(() => {
  "use strict";

  const random = limit => Math.floor(Math.random() * limit);
  const at = index => "Row " + (Math.floor(index / 5) + 1) + ", column " + (index % 5 + 1);
  const adjacent = (index, size) => [index - size, index + size,
    index % size ? index - 1 : -1, index % size < size - 1 ? index + 1 : -1]
    .filter(neighbor => neighbor >= 0 && neighbor < size * size);

  function layout(container, status, columns, name) {
    container.innerHTML = '<p class="market-status" role="status"></p><div class="puzzle-board" role="group"></div><div class="puzzle-controls controls"></div>';
    container.querySelector("[role=status]").textContent = status;
    const grid = container.querySelector(".puzzle-board");
    grid.style.setProperty("--columns", columns);
    grid.setAttribute("aria-label", name + " board");
    return { grid, controls: container.querySelector(".puzzle-controls") };
  }

  function button(parent, text, label, enabled, action, tone) {
    const item = document.createElement("button");
    item.textContent = text;
    item.setAttribute("aria-label", label);
    item.disabled = !enabled;
    if (tone) item.dataset.tone = tone;
    item.onclick = action;
    parent.append(item);
    return item;
  }

  function toggle(cells, index) {
    for (const cell of [index, ...adjacent(index, 5)]) cells[cell] = !cells[cell];
  }

  const lights = {
    start() {
      const cells = Array(25).fill(false);
      for (let i = 0; i < 12; i++) toggle(cells, random(25));
      if (!cells.some(Boolean)) toggle(cells, 12);
      return { cells, moves: 0 };
    },
    step(state, index) {
      const cells = [...state.cells];
      toggle(cells, index);
      return { cells, moves: state.moves + 1 };
    },
    draw(container, state, canMove, move) {
      const won = !state.cells.some(Boolean);
      const { grid } = layout(container, (won ? "All lights out! " : "") + state.moves + " moves", 5, "Lights Out");
      state.cells.forEach((lit, index) => {
        button(grid, lit ? "✦" : "·", at(index) + (lit ? ", on" : ", off"), canMove && !won, () => move(index), lit ? "lit" : "dim");
      });
    },
  };

  const solved = cells => cells.every((cell, index) => cell === (index + 1) % 16);
  function slide(cells, empty, target) {
    [cells[empty], cells[target]] = [cells[target], cells[empty]];
  }

  const sliding = {
    start() {
      const cells = Array.from({ length: 16 }, (_, index) => (index + 1) % 16);
      let empty = 15;
      let previous = -1;
      for (let i = 0; i < 75; i++) {
        const options = adjacent(empty, 4).filter(index => index !== previous);
        const target = options[random(options.length)];
        slide(cells, empty, target);
        previous = empty;
        empty = target;
      }
      return { cells, moves: 0 };
    },
    step(state, index) {
      const cells = [...state.cells];
      const empty = cells.indexOf(0);
      if (!adjacent(empty, 4).includes(index)) throw new Error("Only tiles next to the gap can slide.");
      slide(cells, empty, index);
      return { cells, moves: state.moves + 1 };
    },
    draw(container, state, canMove, move) {
      const won = solved(state.cells);
      const { grid } = layout(container, (won ? "Puzzle solved! " : "") + state.moves + " moves", 4, "Sliding Tiles");
      const options = adjacent(state.cells.indexOf(0), 4);
      state.cells.forEach((value, index) => button(grid, value || "", value ? "Tile " + value : "Gap",
        canMove && !won && options.includes(index), () => move(index), value ? "wood" : "gap"));
    },
  };

  function clues(secret, guess) {
    let exact = 0;
    const remaining = Array(7).fill(0);
    const unmatched = [];
    for (let i = 0; i < 4; i++) {
      if (secret[i] === guess[i]) exact++;
      else {
        remaining[secret[i]]++;
        unmatched.push(guess[i]);
      }
    }
    let misplaced = 0;
    for (const value of unmatched) if (remaining[value] > 0) {
      remaining[value]--;
      misplaced++;
    }
    return { exact, misplaced };
  }

  const code = {
    start: () => ({ secret: Array.from({ length: 4 }, () => 1 + random(6)), guess: [], attempts: [] }),
    step(state, action) {
      if (action === "erase") return { ...state, guess: state.guess.slice(0, -1) };
      if (action !== "submit") return { ...state, guess: [...state.guess, action] };
      const report = { guess: state.guess, ...clues(state.secret, state.guess) };
      return { ...state, guess: [], attempts: [...state.attempts, report] };
    },
    draw(container, state, canMove, move) {
      const won = state.attempts.at(-1)?.exact === 4;
      const remaining = 10 - state.attempts.length;
      const { grid, controls } = layout(container, won ? "Code cracked!" : remaining ? remaining + " guesses left" :
        "The code was " + state.secret.join(" ") + ".", 4, "Codebreaker");
      for (let index = 0; index < 4; index++) button(grid, state.guess[index] || "·", "Position " + (index + 1) +
        (state.guess[index] ? ", " + state.guess[index] : ", empty"), false, null, "wood");
      for (let digit = 1; digit <= 6; digit++) button(controls, digit, "Add " + digit, canMove && !won && remaining > 0 && state.guess.length < 4, () => move(digit));
      button(controls, "Erase", "Erase", canMove && !won && remaining > 0 && state.guess.length > 0, () => move("erase"));
      button(controls, "Guess", "Submit guess", canMove && !won && remaining > 0 && state.guess.length === 4, () => move("submit"));
      const history = document.createElement("ol");
      for (const attempt of state.attempts) {
        const result = document.createElement("li");
        result.textContent = attempt.guess.join(" ") + " — " + attempt.exact + " exact, " + attempt.misplaced + " misplaced";
        history.append(result);
      }
      container.append(history);
    },
  };

  function around(index) {
    const neighbors = [];
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const row = Math.floor(index / 8) + dy, col = index % 8 + dx;
      if ((dy || dx) && row >= 0 && row < 8 && col >= 0 && col < 8) neighbors.push(row * 8 + col);
    }
    return neighbors;
  }

  function mineCount(mines, index) {
    return around(index).filter(neighbor => mines.includes(neighbor)).length;
  }

  const minefield = {
    start: () => ({ mines: [], seen: [], flags: [], mode: "dig", result: "" }),
    step(state, action) {
      if (action === "mode") return { ...state, mode: state.mode === "dig" ? "flag" : "dig" };
      const next = structuredClone(state);
      if (next.mode === "flag") {
        next.flags = next.flags.includes(action) ? next.flags.filter(flag => flag !== action) : [...next.flags, action];
        return next;
      }
      if (!next.mines.length) {
        const protectedCells = [action, ...around(action)];
        const pool = Array.from({ length: 64 }, (_, index) => index).filter(index => !protectedCells.includes(index));
        for (let i = 0; i < 10; i++) next.mines.push(pool.splice(random(pool.length), 1)[0]);
      }
      if (next.mines.includes(action)) {
        next.result = "A mine exploded.";
        return next;
      }
      const seen = new Set(next.seen);
      const queue = [action];
      while (queue.length) {
        const index = queue.pop();
        if (seen.has(index) || next.flags.includes(index)) continue;
        seen.add(index);
        if (!mineCount(next.mines, index)) queue.push(...around(index));
      }
      next.seen = [...seen];
      if (seen.size === 54) next.result = "Minefield cleared!";
      return next;
    },
    draw(container, state, canMove, move) {
      const { grid, controls } = layout(container, state.result || state.flags.length + " flags · 10 mines", 8, "Minefield");
      button(controls, state.mode === "flag" ? "Mode: Flag" : "Mode: Dig", "Change mode", canMove && !state.result, () => move("mode"));
      for (let index = 0; index < 64; index++) {
        const visible = state.seen.includes(index);
        const flagged = state.flags.includes(index);
        const mine = Boolean(state.result) && state.mines.includes(index);
        const count = visible ? mineCount(state.mines, index) : 0;
        const name = "Row " + (Math.floor(index / 8) + 1) + ", column " + (index % 8 + 1);
        button(grid, mine ? "✹" : flagged ? "⚑" : count || "", name + (mine ? ", mine" : visible ?
          ", " + count + " neighboring mines" : flagged ? ", flagged" : ", hidden"),
          canMove && !state.result && !visible && (state.mode === "flag" || !flagged), () => move(index),
          mine ? "danger" : visible ? "gap" : flagged ? "lit" : "wood");
      }
    },
  };

  const base = [1,2,3,4,3,4,1,2,2,1,4,3,4,3,2,1];
  const givens = [0,3,5,6,8,11,13,14];

  const sudoku = {
    start() {
      const permutation = [1,2,3,4];
      for (let i = permutation.length - 1; i > 0; i--) {
        const j = random(i + 1);
        [permutation[i], permutation[j]] = [permutation[j], permutation[i]];
      }
      const solution = base.map(value => permutation[value - 1]);
      return { solution, cells: solution.map((value, index) => givens.includes(index) ? value : 0), cursor: null };
    },
    step(state, action) {
      if (action.cell !== undefined) return { ...state, cursor: action.cell };
      const cells = [...state.cells];
      cells[state.cursor] = action.value;
      return { ...state, cells };
    },
    draw(container, state, canMove, move) {
      const won = state.cells.every((value, index) => value === state.solution[index]);
      const full = state.cells.every(Boolean);
      const { grid, controls } = layout(container, won ? "Sudoku solved!" : full ? "Check for repeated numbers." :
        (state.cursor === null ? "Select an empty square." : "Choose a number."), 4, "Mini Sudoku");
      grid.classList.add("sudoku-grid");
      state.cells.forEach((value, index) => {
        const label = "Row " + (Math.floor(index / 4) + 1) + ", column " + (index % 4 + 1) +
          (value ? ", " + value : ", empty");
        const fixed = givens.includes(index);
        button(grid, value || "·", label, canMove && !won && !fixed, () => move({ cell: index }),
          state.cursor === index ? "lit" : fixed ? "fixed" : "wood");
      });
      for (let value = 0; value <= 4; value++) button(controls, value || "Erase", value ? "Enter " + value : "Erase",
        canMove && !won && state.cursor !== null, () => move({ value }));
    },
  };

  window.GameOPuzzles = { lights, sliding, code, minefield, sudoku, button, layout };
})();
