(() => {
  "use strict";

  const crystals = [1, 6, 9, 14, 17, 22];
  const portals = { 4: 20, 20: 4 };
  const size = 5;
  const beacon = 12;
  const sigils = ["Ember", "Tide", "Gale", "Stone"];
  const tileSupply = [5, 3, 4];
  const roll = sides => 1 + Math.floor(Math.random() * sides);
  const sites = [
    [10, 13], [29, 11], [46, 17], [68, 10], [86, 16],
    [12, 34], [34, 29], [49, 35], [61, 27], [80, 33],
    [8, 51], [27, 48], [51, 50], [72, 46], [91, 50],
    [16, 67], [33, 70], [48, 67], [63, 66], [81, 69],
    [12, 86], [29, 89], [49, 83], [68, 89], [90, 86],
  ];
  const trails = sites.flatMap(([x, y], index) => {
    const ends = [];
    if (index % size < size - 1) ends.push(sites[index + 1]);
    if (index < sites.length - size) ends.push(sites[index + size]);
    return ends.map(([toX, toY]) => {
      const dx = toX - x;
      const dy = toY - y;
      return '<span class="prism-trail" style="--x:' + x + '%;--y:' + y + '%;--length:' +
        Math.hypot(dx, dy) + '%;--angle:' + Math.atan2(dy, dx) + 'rad"></span>';
    });
  }).join("");

  function start() {
    return {
      positions: [0, 24], scores: [0, 0], sigils: [[], []], hands: [[3, 5], [3, 5]],
      charge: [0, 0], supply: [...tileSupply], turn: 0, phase: "move", remaining: 48, rules: "expedition",
    };
  }

  function targets(state) {
    if (state.phase !== "move") return [];
    const from = state.positions[state.turn];
    const rival = state.positions[1 - state.turn];
    return Array.from({ length: size * size }, (_, index) => index).filter(index => {
      const distance = Math.abs(index % size - from % size) + Math.abs(Math.floor(index / size) - Math.floor(from / size));
      const otherCamp = state.rules === "expedition" && index === (state.turn === 0 ? 24 : 0);
      return (distance === 1 || portals[from] === index) && index !== rival && !otherCamp;
    });
  }

  function awardSigil(state, player) {
    const collection = state.sigils[player];
    const remaining = sigils.filter(sigil => !collection.includes(sigil));
    if (remaining.length) collection.push(remaining[roll(remaining.length) - 1]);
    state.scores[player] = collection.length;
  }

  function endTurn(state) {
    state.turn = 1 - state.turn;
    state.remaining--;
    state.phase = state.remaining ? "move" : "done";
    return state;
  }

  function playExpedition(state, action) {
    const player = state.turn;
    if (["encounter", "reserve", "showdown"].includes(state.phase)) {
      if (action !== "card-0" && action !== "card-1") throw new Error("Choose a tactic card.");
      const index = Number(action.at(-1));
      const reserve = state.phase === "reserve";
      if (reserve && index !== state.reserveCard) throw new Error("Play your remaining tactic.");
      const hand = state.hands[player];
      const showdown = state.phase === "showdown";
      const power = hand[index] + (showdown ? state.charge[player] : 0);
      const rival = showdown ? 4 + roll(5) : roll(6);
      hand[index] = roll(6);
      const won = power > rival;
      state.last = { player, type: showdown ? "final-result" : "encounter-result", power, rival };
      if (showdown) {
        state.charge[player] = 0;
        if (won) {
          state.phase = "done";
          state.winner = player;
          return state;
        }
        state.positions[player] = player === 0 ? 0 : 24;
      } else {
        if (!reserve && power === rival) {
          state.phase = "reserve";
          state.reserveCard = 1 - index;
          state.last.type = "tie";
          return state;
        }
        delete state.reserveCard;
        if (won) awardSigil(state, player);
        else if (power < rival) state.sigils[player].pop();
        state.scores[player] = state.sigils[player].length;
      }
      return endTurn(state);
    }

    const available = targets(state);
    if (action === "pass" && state.phase === "move" && !available.length) {
      state.last = { player, type: "pass" };
      return endTurn(state);
    }
    const tile = Number(action);
    if (!/^(0|[1-9][0-9]?)$/.test(action) || !available.includes(tile)) throw new Error("This move is unavailable.");
    state.positions[player] = tile;
    if (tile === beacon && state.scores[player] === sigils.length) {
      state.last = { player, type: "showdown", tile };
      state.phase = "showdown";
      return state;
    }
    if (tile === 0 || tile === 24 || tile === beacon) {
      state.last = { player, type: "rest", tile };
      return endTurn(state);
    }
    const supply = state.supply?.some(Boolean) ? state.supply : [...tileSupply];
    const reveal = roll(supply[0] + supply[1] + supply[2]);
    const kind = reveal <= supply[0] ? 0 : reveal <= supply[0] + supply[1] ? 1 : 2;
    supply[kind]--;
    state.supply = supply;
    if (kind === 0) {
      awardSigil(state, player);
      state.last = { player, type: "cache", tile };
    } else if (kind === 1) {
      const hand = state.hands[player];
      const weaker = hand[0] <= hand[1] ? 0 : 1;
      hand[weaker] = Math.min(8, hand[weaker] + 2);
      state.charge[player] = Math.min(2, state.charge[player] + 1);
      state.last = { player, type: "supply", tile };
    } else {
      state.last = { player, type: "encounter", tile };
      state.phase = "encounter";
      return state;
    }
    return endTurn(state);
  }

  function step(state, action) {
    if (state.rules === "expedition") return playExpedition(structuredClone(state), action);
    const tile = Number(action);
    const available = targets(state);
    if ((action === "pass" && available.length) ||
        (action !== "pass" && (!/^(0|[1-9][0-9]?)$/.test(action) || !available.includes(tile))) ||
        state.phase === "done") throw new Error("This move is unavailable.");
    const next = structuredClone(state);
    if (action !== "pass") {
      next.positions[next.turn] = tile;
      if (crystals.includes(tile) && !next.taken.includes(tile)) {
        next.taken.push(tile);
        next.scores[next.turn]++;
      }
    }
    const player = next.turn;
    next.turn = 1 - player;
    next.remaining--;
    if (next.rules === "beacon") {
      if (tile === beacon && next.scores[player] >= 3) {
        next.winner = player;
        next.phase = "done";
      } else if (next.remaining === 0) next.phase = "done";
    } else if (next.remaining === 0 || Math.max(...next.scores) >= 4 || next.taken.length === crystals.length) next.phase = "done";
    return next;
  }

  function draw(container, state, canMove, move) {
    const available = targets(state);
    const expedition = state.rules === "expedition";
    const hasBeacon = expedition || state.rules === "beacon";
    const [first, second] = state.scores;
    const winner = state.winner ?? (first === second ? null : first > second ? 0 : 1);
    const task = { move: "choose a trail", encounter: "choose a tactic", reserve: "play your reserve tactic", showdown: "challenge the Sentinel" };
    const status = state.phase === "done" ? winner === null ? "It’s a draw!" : "Player " + (winner + 1) + " wins!"
      : "Player " + (state.turn + 1) + ", " + task[state.phase] + " · " + state.remaining + " turns left";
    const track = expedition ? "sigils" : "crystals";
    container.innerHTML = '<div class="tabletop-console"><p class="market-status" role="status">' + status + '</p>' +
      '<div class="tabletop-scores"><span><b class="player-marker" data-seat="1">1</b> ' + first + ' ' + track + '</span>' +
      '<span><b class="player-marker" data-seat="2">2</b> ' + second + ' ' + track + '</span></div></div>' +
      '<div class="prism-board" role="group" aria-label="Prism Relay trail map"><div class="prism-ink" aria-hidden="true">' +
      '<span class="prism-landmark northwest">Copper Ridge</span><span class="prism-landmark southeast">Moon Basin</span>' +
      '<span class="prism-compass">✥</span>' + trails + '</div><div class="prism-grid"></div></div>' +
      '<p class="tabletop-legend"><span><b>' + (expedition ? "? </b> Mystery tile" : "◆</b> Crystal cache") + '</span><span><b>◉</b> Linked portals</span>' +
      (hasBeacon ? '<span><b>✦</b> Central beacon</span>' : '') + '<span><b>○</b> Available move</span></p>' +
      (expedition ? '<div class="expedition"></div>' : '<p class="muted">Earlier match rules: ' +
        (hasBeacon ? "Collect three crystals and reach the beacon." : "Collect four crystals, or have the most when crystals or turns run out.") + '</p>');
    const board = container.querySelector(".prism-grid");
    for (let index = 0; index < size * size; index++) {
      const button = document.createElement("button");
      const player = state.positions.indexOf(index);
      const crystal = !expedition && crystals.includes(index) && !state.taken.includes(index);
      const portal = Object.hasOwn(portals, index);
      const isBeacon = index === beacon && hasBeacon;
      const camp = index === 0 || index === 24;
      const mystery = expedition && !camp && !portal && !isBeacon;
      const contents = [player >= 0 ? "Player " + (player + 1) : "", crystal ? "Crystal" : "", portal ? "Portal" : "",
        isBeacon ? "Central beacon" : "", camp ? "Starting camp" : "", mystery ? "Mystery tile" : ""].filter(Boolean);
      const piece = document.createElement("span");
      piece.textContent = player >= 0 ? String(player + 1) : crystal ? "◆" : portal ? "◉" : isBeacon ? "✦" : camp ? "⚑" : mystery ? "?" : "";
      piece.setAttribute("aria-hidden", "true");
      button.append(piece);
      button.style.setProperty("--x", sites[index][0] + "%");
      button.style.setProperty("--y", sites[index][1] + "%");
      button.dataset.piece = player >= 0 ? String(player + 1) : crystal ? "crystal" : portal ? "portal" : "empty";
      button.dataset.portal = String(portal);
      button.dataset.mystery = String(mystery);
      button.dataset.landmark = isBeacon ? "beacon" : camp ? "camp" : "";
      const revealed = expedition && state.last?.tile === index ? { cache: "◆", supply: "+", encounter: "!" }[state.last.type] : "";
      if (revealed) {
        const marker = document.createElement("b");
        marker.className = "prism-reveal-marker";
        marker.textContent = revealed;
        marker.setAttribute("aria-hidden", "true");
        button.append(marker);
      }
      button.setAttribute("aria-label", "Trail stop " + (index + 1) +
        (contents.length ? ", " + contents.join(", ") : ""));
      button.disabled = !canMove || !available.includes(index);
      button.onclick = () => move(String(index));
      board.append(button);
    }
    if (expedition) drawExpedition(container.querySelector(".expedition"), state, canMove, move);
    if (canMove && !available.length && state.phase === "move") {
      const button = document.createElement("button");
      button.textContent = "Pass turn";
      button.onclick = () => move("pass");
      container.append(button);
    }
  }

  function drawExpedition(panel, state, canMove, move) {
    const last = state.last;
    const turn = state.turn;
    const pending = ["encounter", "reserve", "showdown"].includes(state.phase);
    const messages = {
      cache: "revealed a sigil cache.",
      supply: "revealed supplies and upgraded their weaker tactic.",
      encounter: "encountered a trail guardian. Pick a tactic to challenge it.",
      showdown: "reached the beacon. Pick a tactic to face the Sentinel. Charge is added to your card.",
      rest: "reached a landmark.",
      pass: "passed their turn.",
    };
    let message = "Move onto a mystery tile to reveal its effect.";
    if (last && messages[last.type]) message = "Player " + (last.player + 1) + " " + messages[last.type];
    else if (last?.type === "tie") message = "Both tactics scored " + last.power + ". Play your remaining tactic to break the tie.";
    else if (last) {
      const totals = "Player " + (last.player + 1) + " scored " + last.power + " against " + last.rival + ". ";
      const result = last.type === "final-result"
        ? last.power > last.rival ? "The Sentinel yielded." : "The Sentinel held. The challenger returned to camp."
        : last.power > last.rival ? "The guardian yielded a sigil." : last.power < last.rival ? "The guardian took a sigil if one was available." : "A draw. Neither side gained a sigil.";
      message = totals + result;
    }
    const tilesLeft = state.supply?.reduce((total, count) => total + count, 0);
    const supplyText = tilesLeft ? tilesLeft + " tiles left in the shared supply" : "The next draw starts a fresh tile supply";
    panel.innerHTML = '<p class="prism-reveal" role="status">' + message + '</p><p class="muted">' + supplyText + '</p><div class="prism-inventory">' +
      state.sigils.map((owned, index) => '<div><strong>Player ' + (index + 1) + '</strong><p>' +
        sigils.map(sigil => '<span class="prism-sigil" data-owned="' + owned.includes(sigil) + '">' +
          (owned.includes(sigil) ? "◆ " : "◇ ") + sigil + '</span>').join(" ") + '</p><span>Charge ' +
        state.charge[index] + ' / 2</span></div>').join("") + '</div><div class="prism-hand" aria-label="Current player’s open tactics"></div>';
    if (state.phase === "done") return;
    const hand = panel.querySelector(".prism-hand");
    state.hands[turn].forEach((value, index) => {
      const button = document.createElement("button");
      button.innerHTML = '<span>Tactic</span><strong>' + value + '</strong>';
      button.setAttribute("aria-label", "Play tactic " + (index + 1) + ", strength " + value);
      button.disabled = !canMove || !pending || (state.phase === "reserve" && index !== state.reserveCard);
      button.onclick = () => move("card-" + index);
      hand.append(button);
    });
  }

  window.GameOPrism = { start, step, draw };
})();
