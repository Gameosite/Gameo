(() => {
  "use strict";

  const { button, layout } = window.GameOPuzzles;
  const player = seat => "Player " + (seat + 1);
  const status = state => state.winner === -1 ? "Draw." : state.winner !== null ?
    player(state.winner) + " wins!" : player(state.turn) + " to move";
  const start = extra => ({ ...extra, turn: 0, winner: null });

  const nim = {
    start: () => start({ piles: [3, 5, 7] }),
    step(state, action) {
      const [pile, amount] = action.split("-").map(Number);
      const piles = [...state.piles];
      if (state.winner !== null || !/^[0-2]-[1-7]$/.test(action) || amount > piles[pile]) throw new Error("Choose a legal take.");
      piles[pile] -= amount;
      return piles.some(Boolean) ? { ...state, piles, turn: 1 - state.turn } : { ...state, piles, winner: state.turn };
    },
    draw(container, state, canMove, move) {
      const { grid } = layout(container, status(state), 1, "Nim");
      state.piles.forEach((count, pile) => {
        const group = document.createElement("div");
        group.className = "nim-pile";
        group.setAttribute("aria-label", "Pile " + (pile + 1) + ", " + count + " counters");
        grid.append(group);
        if (!count) group.textContent = "Empty pile";
        for (let i = 1; i <= count; i++) button(group, "●", "Take " + i + " from pile " + (pile + 1),
          canMove && state.winner === null, () => move(pile + "-" + i), "wood");
      });
    },
  };

  const dice = {
    start: () => start({ scores: [0, 0], pot: 0, die: 0 }),
    step(state, action) {
      if (state.winner !== null || !["roll", "bank"].includes(action) || (action === "bank" && !state.pot)) throw new Error("This move is unavailable.");
      if (action === "roll") {
        const die = 1 + Math.floor(Math.random() * 6);
        return die === 1 ? { ...state, die, pot: 0, turn: 1 - state.turn } : { ...state, die, pot: state.pot + die };
      }
      const scores = [...state.scores];
      scores[state.turn] += state.pot;
      return scores[state.turn] >= 30 ? { ...state, scores, pot: 0, die: 0, winner: state.turn } :
        { ...state, scores, pot: 0, die: 0, turn: 1 - state.turn };
    },
    draw(container, state, canMove, move) {
      const { grid, controls } = layout(container, status(state) + (state.die === 1 ? " · Rolled a 1 and lost the turn’s points." : ""), 2, "Dice Sprint");
      state.scores.forEach((score, seat) => {
        const meter = document.createElement("div");
        meter.className = "quick-score";
        meter.textContent = player(seat) + " · " + score + " / 30";
        grid.append(meter);
      });
      const score = document.createElement("p");
      score.className = "dice-pot";
      score.textContent = state.die ? "⚀⚁⚂⚃⚄⚅"[state.die - 1] + " · " + state.pot + " unbanked" : state.pot + " unbanked";
      controls.before(score);
      button(controls, "Roll die", "Roll die", canMove && state.winner === null, () => move("roll"));
      button(controls, "Bank points", "Bank points", canMove && state.winner === null && state.pot > 0, () => move("bank"));
    },
  };

  const boxEdges = [[0,2,6,7],[1,3,7,8],[2,4,9,10],[3,5,10,11]];
  const dots = {
    start: () => start({ edges: Array(12).fill(-1), boxes: Array(4).fill(-1) }),
    step(state, action) {
      const index = Number(action);
      if (!/^(?:[0-9]|1[01])$/.test(action) || state.winner !== null || state.edges[index] !== -1) throw new Error("Choose a free edge.");
      const edges = [...state.edges];
      edges[index] = state.turn;
      const boxes = [...state.boxes];
      let gained = false;
      for (const [box, border] of boxEdges.entries()) if (boxes[box] === -1 && border.every(edge => edges[edge] !== -1)) {
        boxes[box] = state.turn;
        gained = true;
      }
      const first = boxes.filter(owner => owner === 0).length;
      const winner = boxes.includes(-1) ? null : first === 2 ? -1 : first > 2 ? 0 : 1;
      return { edges, boxes, turn: gained ? state.turn : 1 - state.turn, winner };
    },
    draw(container, state, canMove, move) {
      const counts = [0, 1].map(seat => state.boxes.filter(owner => owner === seat).length);
      const { grid } = layout(container, status(state) + " · " + counts.join("–") + " boxes", 5, "Dots and Boxes");
      grid.classList.add("dot-grid");
      for (let row = 0; row < 5; row++) for (let col = 0; col < 5; col++) {
        if (row % 2 === 0 && col % 2 === 0) {
          const dot = document.createElement("span");
          dot.className = "dot-pin";
          grid.append(dot);
        } else if (row % 2 && col % 2) {
          const owner = state.boxes[Math.floor(row / 2) * 2 + Math.floor(col / 2)];
          const box = document.createElement("span");
          box.className = "dot-box";
          box.dataset.owner = owner;
          box.textContent = owner === -1 ? "" : owner + 1;
          grid.append(box);
        } else {
          const horizontal = row % 2 === 0;
          const edge = horizontal ? row / 2 * 2 + Math.floor(col / 2) : 6 + Math.floor(row / 2) * 3 + col / 2;
          const owner = state.edges[edge];
          const control = button(grid, "", (horizontal ? "Horizontal" : "Vertical") + " edge at row " +
            (Math.floor(row / 2) + 1) + ", column " + (Math.floor(col / 2) + 1) +
            (owner === -1 ? "" : ", " + player(owner)),
            canMove && owner === -1 && state.winner === null, () => move(String(edge)));
          control.className = horizontal ? "dot-edge horizontal" : "dot-edge vertical";
          control.dataset.owner = owner;
        }
      }
    },
  };

  function lineGame(size, length, name) {
    return {
      start: () => start({ cells: Array(size * size).fill(-1) }),
      step(state, action) {
        const index = Number(action);
        if (!/^(?:0|[1-9][0-9]?)$/.test(action) || state.winner !== null || state.cells[index] !== -1) throw new Error("Choose an empty square.");
        const cells = [...state.cells];
        cells[index] = state.turn;
        const row = Math.floor(index / size), col = index % size;
        const won = [[1,0],[0,1],[1,1],[1,-1]].some(([dy, dx]) => {
          let count = 1;
          for (const sign of [-1, 1]) {
            let y = row + sign * dy, x = col + sign * dx;
            while (y >= 0 && y < size && x >= 0 && x < size && cells[y * size + x] === state.turn) {
              count++;
              y += sign * dy;
              x += sign * dx;
            }
          }
          return count >= length;
        });
        const winner = won ? state.turn : cells.includes(-1) ? null : -1;
        return { cells, turn: 1 - state.turn, winner };
      },
      draw(container, state, canMove, move) {
        const { grid } = layout(container, status(state), size, name);
        grid.classList.add("line-grid");
        state.cells.forEach((owner, index) => button(grid, owner < 0 ? "" : owner === 0 ? "●" : "○",
          "Row " + (Math.floor(index / size) + 1) + ", column " + (index % size + 1) +
          (owner < 0 ? ", empty" : ", " + player(owner)),
          canMove && owner < 0 && state.winner === null, () => move(String(index)), owner < 0 ? "wood" : owner === 0 ? "stone" : "ivory"));
      },
    };
  }

  window.GameOQuickMatches = { nim, dice, dots, five: lineGame(9, 5, "Five in a Row") };
})();
