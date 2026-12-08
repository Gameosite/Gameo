(() => {
  "use strict";
  const { layout, button } = window.GameOPuzzles;
  const random = limit => Math.floor(Math.random() * limit);
  const range = count => Array.from({ length: count }, (_, index) => index);
  const orthogonal = [[1,0],[-1,0],[0,1],[0,-1]];
  const diagonal = [[1,1],[1,-1],[-1,1],[-1,-1]];
  const knightSteps = [[1,2],[1,-2],[-1,2],[-1,-2],[2,1],[2,-1],[-2,1],[-2,-1]];
  const doubleSteps = orthogonal.map(([y,x]) => [2*y,2*x]);
  const player = seat => "Player " + (seat + 1);
  const status = state => state.winner === -1 ? "Draw." : state.winner === null ? player(state.turn) + " to move" : player(state.winner) + " wins!";

  function neighbors(index, size, offsets = orthogonal) {
    const row = Math.floor(index / size), col = index % size;
    return offsets.map(([dy,dx]) => [row + dy,col + dx])
      .filter(([y,x]) => y >= 0 && x >= 0 && y < size && x < size).map(([y,x]) => y * size + x);
  }

  function gridView(container, title, message, size, cells, move) {
    const { grid } = layout(container, message, size, title);
    cells.forEach(([mark, detail, enabled, tone], index) => button(grid, mark,
      "Row " + (Math.floor(index / size) + 1) + ", column " + (index % size + 1) + ", " + detail, enabled, () => move(index), tone));
  }

  const knightwalk = {
    start: () => ({ path: [0] }),
    step: (state, index) => ({ path: [...state.path, index] }),
    draw(container, state, canMove, move) {
      const current = state.path.at(-1);
      const options = neighbors(current, 5, knightSteps).filter(index => !state.path.includes(index));
      const end = state.path.length === 25 ? " · Tour complete!" : options.length ? "" : " · No jumps left.";
      gridView(container, "Knight’s Tour", state.path.length + " / 25 visited" + end, 5, range(25).map(index => {
        const number = state.path.indexOf(index) + 1;
        return [index === current ? "♞" : number || "", index === current ? "knight" : number ? "visited" : "unvisited",
          canMove && options.includes(index), options.includes(index) ? "lit" : number ? "gap" : "wood"];
      }), move);
    },
  };

  function pegTargets(cells, from) {
    if (cells[from] !== 1) return [];
    return neighbors(from, 7, doubleSteps).filter(to => cells[to] === 0 && cells[(from + to) / 2] === 1);
  }
  const pegjump = {
    start: () => ({
      cells: range(49).map(index => index === 24 ? 0 :
        (index % 7 >= 2 && index % 7 <= 4) || (index >= 14 && index < 35) ? 1 : -1), selected: null,
    }),
    step(state, index) {
      if (state.cells[index] === 1) return { ...state, selected: index };
      const cells = [...state.cells];
      cells[state.selected] = cells[(state.selected + index) / 2] = 0;
      cells[index] = 1;
      return { cells, selected: null };
    },
    draw(container, state, canMove, move) {
      const { cells, selected } = state;
      const left = cells.filter(value => value === 1).length;
      const targets = pegTargets(cells, selected);
      const options = cells.map((_, index) => pegTargets(cells,index).length > 0);
      gridView(container, "Peg Solitaire", left === 1 ? "One peg left. You win!" : left + " pegs left" +
        (options.some(Boolean) ? "" : " · No jumps left."), 7, cells.map((piece,index) => [piece === 1 ? "●" : "",
        piece === 1 ? "peg" : piece === 0 ? "hole" : "outside board", canMove && (options[index] || targets.includes(index)),
        selected === index || targets.includes(index) ? "lit" : piece === -1 ? "void" : "wood"]), move);
    },
  };

  const words = [["ORCHARD","Fruit trees"],["TURTLE","Animal"],["QUARTZ","Mineral"],["COMET","Astronomy"],["LANTERN","Light source"],["TULIP","Flower"],["BISCUIT","Snack"],["CLARINET","Instrument"]];
  function scramble(offset, round, score) {
    const [answer, hint] = words[(offset + round) % words.length];
    const mixed = [...answer];
    for (let i = mixed.length - 1; i > 0; i--) {
      const j = random(i + 1);
      [mixed[i],mixed[j]] = [mixed[j],mixed[i]];
    }
    if (mixed.join("") === answer) mixed.push(mixed.shift());
    return { offset, round, score, mixed, answer, hint, tries: 0, result: "" };
  }
  const wordmix = {
    start: () => scramble(random(words.length), 0, 0),
    step(state, action) {
      if (action === null) return state.round === 4 ? { ...state, done: true } : scramble(state.offset, state.round + 1, state.score);
      const won = action === state.answer, tries = state.tries + 1;
      return { ...state, tries, score: state.score + Number(won), result: won ? "Correct!" : tries === 3 ? "The word was " + state.answer + "." : "" };
    },
    draw(container, state, canMove, move) {
      const message = state.done ? "Score: " + state.score + " / 5" :
        "Word " + (state.round + 1) + " / 5 · " + (state.result || (3 - state.tries) + " tries left");
      const { grid, controls } = layout(container, message, state.mixed.length, "Word Scramble");
      if (state.done) return;
      for (const letter of state.mixed) button(grid, letter, letter, false, null, "wood");
      const hint = document.createElement("p");
      hint.textContent = "Hint: " + state.hint;
      controls.before(hint);
      if (state.result) {
        const next = state.round === 4 ? "See score" : "Next word";
        button(controls, next, next, canMove, () => move(null));
        return;
      }
      controls.innerHTML = '<form><label>Your word<input name="guess" required maxlength="12" autocomplete="off"></label><button>Check word</button></form>';
      const form = controls.querySelector("form");
      form.onsubmit = event => {
        event.preventDefault();
        const guess = form.elements.guess.value.trim().toUpperCase();
        if (canMove && guess) move(guess);
      };
    },
  };

  const higher = {
    start: () => ({ value: random(9) + 1, streak: 0, result: "", note: "" }),
    step(state, action) {
      const value = random(9) + 1;
      const relation = value === state.value ? "Same" : value > state.value ? "Higher" : "Lower";
      const streak = state.streak + Number(action === relation);
      return { value, streak, result: action !== relation ? "Game over." : streak === 10 ? "Ten correct guesses!" : "",
        note: "The new card was " + relation.toLowerCase() + "." };
    },
    draw(container, state, canMove, move) {
      const { grid, controls } = layout(container, (state.result || "Make your prediction") + " · " + state.streak + " correct", 3, "Higher or Lower");
      button(grid, state.value, "Current card " + state.value, false, null, "wood");
      const note = document.createElement("p");
      note.textContent = state.note;
      controls.before(note);
      for (const option of ["Higher", "Same", "Lower"]) button(controls, option, option, canMove && !state.result, () => move(option));
    },
  };

  const colors = ["Amber","Blue","Green","Pink"];
  const pattern = {
    start: () => ({ sequence: range(3).map(() => random(4)), index: 0, phase: "study" }),
    step(state, action) {
      if (action === "ready") return { ...state, phase: "repeat" };
      if (action !== state.sequence[state.index]) return { ...state, phase: "lost" };
      if (state.index + 1 < state.sequence.length) return { ...state, index: state.index + 1 };
      return state.sequence.length === 10 ? { ...state, phase: "won" } :
        { sequence: [...state.sequence, random(4)], index: 0, phase: "study" };
    },
    draw(container, state, canMove, move) {
      const instructions = { study: "Study the pattern", repeat: "Repeat the pattern", lost: "Pattern missed", won: "Pattern mastered!" };
      const { grid, controls } = layout(container, instructions[state.phase] + " · " + state.sequence.length + " colours", 5, "Pattern Recall");
      if (["study","lost"].includes(state.phase)) {
        grid.setAttribute("aria-label", "Pattern: " + state.sequence.map(index => colors[index]).join(", "));
        state.sequence.forEach(index => button(grid, colors[index][0], colors[index], false, null, "pattern-" + index));
      }
      if (state.phase === "study") button(controls, "Hide pattern", "Hide pattern", canMove, () => move("ready"));
      if (state.phase === "repeat") colors.forEach((color,index) => button(controls,color,color,canMove,() => move(index),"pattern-" + index));
    },
  };

  const maze = {
    start() {
      const floors = [0], stack = [0];
      while (stack.length) {
        const current = stack.at(-1);
        const options = neighbors(current, 7, doubleSteps).filter(index => !floors.includes(index));
        if (!options.length) stack.pop();
        else {
          const target = options[random(options.length)];
          floors.push((current + target) / 2, target);
          stack.push(target);
        }
      }
      return { floors, position: 0, moves: 0 };
    },
    step: (state, position) => ({ ...state, position, moves: state.moves + 1 }),
    draw(container, state, canMove, move) {
      const won = state.position === 48;
      const options = neighbors(state.position, 7);
      gridView(container, "Maze Runner", won ? "Exit reached in " + state.moves + " moves!" : state.moves + " moves · Reach the flag.",
        7, range(49).map(index => {
          const open = state.floors.includes(index), here = state.position === index;
          return [here ? "●" : index === 48 ? "⚑" : "", here ? "you" : index === 48 ? "exit" : open ? "path" : "wall",
            canMove && !won && open && options.includes(index), here || index === 48 ? "lit" : open ? "wood" : "gap"];
        }), move);
    },
  };

  const kingSteps = [...orthogonal,...diagonal];
  function escapeMoves(state, seat) {
    return neighbors(state.positions[seat], 5, kingSteps).filter(index => !state.positions.includes(index) && !state.blocked.includes(index));
  }
  const isolation = {
    start: () => ({ positions: [0,24], blocked: [], turn: 0, winner: null }),
    step(state, index) {
      const positions = [...state.positions], blocked = [...state.blocked, positions[state.turn]];
      positions[state.turn] = index;
      const next = { positions, blocked, turn: 1 - state.turn, winner: null };
      if (!escapeMoves(next,next.turn).length) next.winner = state.turn;
      return next;
    },
    draw(container, state, canMove, move) {
      const options = escapeMoves(state,state.turn);
      gridView(container, "Isolation", status(state), 5, range(25).map(index => {
        const seat = state.positions.indexOf(index), blocked = state.blocked.includes(index);
        return [seat >= 0 ? seat + 1 : "", seat >= 0 ? player(seat) : blocked ? "blocked" : "empty",
          canMove && state.winner === null && options.includes(index), seat >= 0 ? "lit" : blocked ? "gap" : "wood"];
      }), move);
    },
  };

  const lines = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
  function stoneTargets(cells,index) {
    const options = neighbors(index,3);
    if (index === 4) options.push(0,2,6,8);
    else if ([0,2,6,8].includes(index)) options.push(4);
    return options.filter(to => cells[to] === -1);
  }
  const stones = {
    start: () => ({ cells: Array(9).fill(-1), turn: 0, count: 0, selected: null, winner: null }),
    step(state, index) {
      const cells = [...state.cells], { turn, selected } = state;
      if (cells[index] === turn) return { ...state, selected: index };
      if (state.count >= 6) cells[selected] = -1;
      cells[index] = turn;
      const count = state.count + 1;
      const rivalCanMove = count < 6 || cells.some((seat,from) => seat === 1 - turn && stoneTargets(cells,from).length);
      const won = lines.some(line => line.every(square => cells[square] === turn)) || !rivalCanMove;
      return { cells, turn: 1 - turn, count, selected: null, winner: won ? turn : count === 36 ? -1 : null };
    },
    draw(container, state, canMove, move) {
      const { cells, selected, count, turn, winner } = state;
      const options = selected === null ? [] : stoneTargets(cells,selected);
      const prompt = winner !== null ? "" : count < 6 ? " · Place a stone." : " · Select a stone to slide.";
      gridView(container, "Three Stones", status(state) + prompt, 3, cells.map((seat,index) => {
        const enabled = count < 6 ? seat === -1 : options.includes(index) || (seat === turn && stoneTargets(cells,index).length > 0);
        return [seat === 0 ? "●" : seat === 1 ? "○" : "", seat === -1 ? "empty" : player(seat),
          canMove && winner === null && enabled, options.includes(index) || selected === index ? "lit" : "wood"];
      }), move);
    },
  };

  const laststone = {
    start: () => ({ left: 21, turn: 0, winner: null }),
    step(state, take) {
      const left = state.left - take;
      return { left, turn: 1 - state.turn, winner: left === 0 ? 1 - state.turn : null };
    },
    draw(container, state, canMove, move) {
      const { grid, controls } = layout(container, status(state) + " · " + state.left + " stones left", 7, "Last Stone Loses");
      range(state.left).forEach(() => button(grid,"●","Stone",false,null,"wood"));
      for (let take = 1; take <= 3; take++) button(controls,"Take " + take,"Take " + take,
        canMove && state.winner === null && take <= state.left,() => move(take));
    },
  };

  function pawnTargets(cells, turn, index) {
    const direction = turn === 0 ? 1 : -1;
    return neighbors(index,6,[[direction,-1],[direction,0],[direction,1]])
      .filter(target => target % 6 === index % 6 ? cells[target] === -1 : cells[target] !== turn);
  }
  const breakthrough = {
    start: () => ({ cells: range(36).map(index => index < 12 ? 0 : index >= 24 ? 1 : -1), turn: 0, selected: null, winner: null }),
    step(state, index) {
      const cells = [...state.cells];
      if (cells[index] === state.turn) return { ...state, selected: index };
      cells[state.selected] = -1;
      cells[index] = state.turn;
      const turn = 1 - state.turn;
      const reached = Math.floor(index / 6) === (state.turn === 0 ? 5 : 0);
      const rivalCanMove = cells.some((seat,from) => seat === turn && pawnTargets(cells,turn,from).length);
      return { cells, turn, selected: null, winner: reached || !rivalCanMove ? state.turn : null };
    },
    draw(container, state, canMove, move) {
      const { cells, turn, selected, winner } = state;
      const options = selected === null ? [] : pawnTargets(cells,turn,selected);
      gridView(container, "Breakthrough", status(state), 6, cells.map((seat,index) => [
        seat >= 0 ? "♟" : "", seat >= 0 ? player(seat) : "empty",
        canMove && winner === null && (options.includes(index) || (seat === turn && pawnTargets(cells,turn,index).length > 0)),
        options.includes(index) || selected === index ? "lit" : seat === 0 ? "stone" : seat === 1 ? "ivory" : "wood",
      ]), move);
    },
  };

  window.GameOArcadeExtra = { solo: { knightwalk, pegjump, wordmix, higher, pattern, maze }, board: { isolation, stones, laststone, breakthrough } };
})();
