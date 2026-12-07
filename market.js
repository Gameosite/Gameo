(() => {
  "use strict";

  const districts = ["Depot", "Bakery", "Market", "Library", "Garden", "Arcade", "Grant",
    "Workshop", "Cinema", "Gallery", "Harbour", "Observatory"];
  const prices = [0, 3, 4, 5, 0, 5, 0, 6, 7, 8, 0, 9];
  const bonuses = [0, 0, 0, 0, 2, 0, 3, 0, 0, 0, 2, 0];
  const turns = 16;

  function start() {
    return {
      players: [{ position: 0, coins: 15 }, { position: 0, coins: 15 }],
      owners: Array(12).fill(-1), turn: 0, remaining: turns, phase: "roll", die: 0, event: "start",
    };
  }

  function step(state, action) {
    if ((state.phase === "roll" && action !== "roll") ||
        (state.phase === "buy" && !["buy", "pass"].includes(action)) || state.phase === "done") {
      throw new Error("This move is unavailable.");
    }
    const next = structuredClone(state);
    const active = next.players[next.turn];
    let finishTurn = true;
    if (action === "roll") {
      next.die = 1 + Math.floor(Math.random() * 6);
      active.position += next.die;
      if (active.position >= districts.length) {
        active.position %= districts.length;
        active.coins += 4;
      }
      const owner = next.owners[active.position];
      const price = prices[active.position];
      next.event = "land";
      if (bonuses[active.position]) {
        active.coins += bonuses[active.position];
        next.event = "bonus";
      } else if (price && owner === -1 && active.coins >= price) {
        next.phase = "buy";
        finishTurn = false;
      } else if (owner >= 0 && owner !== next.turn) {
        const toll = Math.min(active.coins, Math.ceil(price / 2));
        active.coins -= toll;
        next.players[owner].coins += toll;
        next.event = "toll";
      }
    } else if (action === "buy") {
      active.coins -= prices[active.position];
      next.owners[active.position] = next.turn;
      next.event = "buy";
    } else next.event = "pass";
    if (finishTurn) {
      next.remaining--;
      next.turn = 1 - next.turn;
      next.phase = next.remaining ? "roll" : "done";
    }
    return next;
  }

  function score(state, player) {
    return state.players[player].coins + state.owners.reduce((sum, owner, index) =>
      sum + (owner === player ? prices[index] : 0), 0);
  }

  function draw(container, state, canMove, move) {
    const { turn, phase, remaining, players, die, event } = state;
    const actor = phase === "buy" ? turn : 1 - turn;
    const place = players[actor].position;
    const status = phase === "done"
      ? score(state, 0) === score(state, 1) ? "It’s a draw!" : "Player " + (score(state, 0) > score(state, 1) ? "1" : "2") + " wins!"
      : "Player " + (turn + 1) + (phase === "buy" ? " can buy " + districts[players[turn].position] : " to roll") + " · " + remaining + " turns left";
    const events = {
      start: "Roll to get started.",
      land: "landed on", bonus: "collected a bonus at", toll: "paid a toll at", buy: "bought", pass: "passed at",
    };
    const last = event === "start" ? events.start : "Player " + (actor + 1) + " rolled " + die + " and " + events[event] + " " + districts[place] + ".";
    container.innerHTML = '<div class="tabletop-console"><p class="market-status" role="status">' + status + '</p><p class="muted">' + last + '</p>' +
      '<div class="market-scores">' + players.map((player, index) => '<div><strong><b class="player-marker" data-seat="' + (index + 1) + '">' + (index + 1) +
        '</b> Player ' + (index + 1) + '</strong><span>' + player.coins + ' coins · ' + score(state, index) + ' total</span></div>').join("") + '</div></div>' +
      '<div class="market-tray"><ol class="market-board" aria-label="Board in clockwise travel order">' + districts.map((name, index) => {
        const owner = state.owners[index];
        const tokens = players.flatMap((player, token) => player.position === index
          ? ['<b class="market-token" aria-label="Player ' + (token + 1) + '">' + (token + 1) + '</b>'] : []);
        return '<li class="market-square' + (tokens.length ? ' occupied' : '') + '" data-owner="' + owner +
          '" data-district="' + (index === 0 ? 'depot' : bonuses[index] ? 'bonus' : ['shop', 'craft', 'culture'][index % 3]) + '"><strong>' + name +
          '</strong><small>' + (prices[index] ? prices[index] + ' coins' : index === 0 ? '+4 per lap' : '+' + bonuses[index] + ' coins') +
          (owner < 0 ? '' : ' · P' + (owner + 1)) + '</small><span class="market-tokens">' + tokens.join("") + '</span></li>';
      }).join("") + '</ol><div class="market-center" aria-hidden="true"><strong>Market<br>Mile</strong>' +
      '<span class="market-die">' + (die ? "⚀⚁⚂⚃⚄⚅"[die - 1] : "⚄") + '</span><span>Clockwise ↻</span></div></div><div class="controls"></div>';

    const controls = container.querySelector(".controls");
    const actions = phase === "roll" ? [["roll", "Roll die"]] : phase === "buy"
      ? [["buy", "Buy for " + prices[players[turn].position] + " coins"], ["pass", "Pass"]] : [];
    for (const [action, title] of actions) {
      const button = document.createElement("button");
      button.textContent = title;
      button.disabled = !canMove;
      button.onclick = () => move(action);
      controls.append(button);
    }
  }

  window.GameOMarket = { start, step, draw, score };
})();
