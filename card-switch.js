(() => {
  "use strict";

  const suits = { ember: ["Ember", "▲"], tide: ["Tide", "≋"], grove: ["Grove", "✿"], dusk: ["Dusk", "☾"] };
  const cards = Object.keys(suits).flatMap(suit => ["1","2","3","4","5","6","Echo"].flatMap((mark, index) =>
    Array.from({ length: index === 6 ? 1 : 2 }, () => ({ suit, mark }))));
  cards.push(...Array.from({ length: 4 }, () => ({ suit: null, mark: "Shift" })));
  const start = () => ({ phase: "setup" });

  function shuffled(items) {
    const deck = [...items];
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    return deck;
  }

  function deal(names) {
    const deck = shuffled(cards.map((_, id) => id));
    const opening = deck.findIndex(id => /^\d$/.test(cards[id].mark));
    const discard = deck.splice(opening, 1);
    return { phase: "handoff", names, deck, discard, suit: cards[discard[0]].suit, turn: 0,
      hands: names.map(() => deck.splice(0, 6)), note: "The first card is on the table." };
  }

  function advance(state) {
    state.turn = (state.turn + 1) % state.names.length;
    state.phase = "handoff";
    return state;
  }

  function playable(state, id) {
    const card = cards[id];
    return Boolean(card && (card.suit === null || card.suit === state.suit ||
      card.mark === cards[state.discard.at(-1)].mark));
  }

  function step(previous, action) {
    if (previous.phase === "setup" && action.type === "start") {
      if (!Array.isArray(action.names) || action.names.length < 2 || action.names.length > 4) {
        throw new Error("Choose two to four players.");
      }
      return deal(action.names.map((name, index) => name.trim().slice(0, 20) || "Player " + (index + 1)));
    }
    const state = structuredClone(previous);
    if (state.phase === "handoff" && action.type === "show") return { ...state, phase: "play" };
    if (state.phase === "suit" && action.type === "suit" && Object.hasOwn(suits, action.suit)) {
      state.suit = action.suit;
      state.note = "The active colour changed to " + suits[state.suit][0] + ".";
      return advance(state);
    }
    if (state.phase !== "play") throw new Error("This action is unavailable.");
    const hand = state.hands[state.turn];
    if (action.type === "draw") {
      if (!state.deck.length && state.discard.length > 1) {
        const top = state.discard.pop();
        state.deck = shuffled(state.discard);
        state.discard = [top];
      }
      const card = state.deck.pop();
      if (card !== undefined) hand.push(card);
      state.note = card === undefined ? "The draw pile is empty." : "A card was drawn.";
      return advance(state);
    }
    if (action.type !== "play" || !hand.includes(action.id) || !playable(state, action.id)) {
      throw new Error("Choose a card that matches the active colour or mark.");
    }
    const card = cards[action.id];
    hand.splice(hand.indexOf(action.id), 1);
    state.discard.push(action.id);
    if (card.suit) state.suit = card.suit;
    state.note = (card.suit ? suits[card.suit][0] + " " : "") + card.mark + " was played.";
    if (!hand.length) return { ...state, phase: "done", winner: state.turn };
    if (card.mark === "Echo") {
      state.note = "Echo played. Take one more action.";
      return state;
    }
    if (card.mark === "Shift") return { ...state, phase: "suit" };
    return advance(state);
  }

  function drawSetup(container, move) {
    container.innerHTML = '<form class="card-setup"><label>Player count<select name="count">' +
      '<option value="2">2 players</option><option value="3">3 players</option><option value="4">4 players</option>' +
      '</select></label><div class="card-names"></div><button>Deal cards</button></form>';
    const form = container.querySelector("form");
    const fields = form.querySelector(".card-names");
    const drafts = [];
    function updateNames() {
      [...fields.querySelectorAll("input")].forEach((input, index) => { drafts[index] = input.value; });
      fields.replaceChildren();
      for (let index = 0; index < Number(form.elements.count.value); index++) {
        const label = document.createElement("label");
        label.textContent = "Player " + (index + 1) + " name";
        const input = document.createElement("input");
        input.maxLength = 20;
        input.placeholder = "Player " + (index + 1);
        input.autocomplete = "off";
        input.value = drafts[index] || "";
        label.append(input);
        fields.append(label);
      }
    }
    form.elements.count.onchange = updateNames;
    form.onsubmit = event => {
      event.preventDefault();
      move({ type: "start", names: [...fields.querySelectorAll("input")].map(input => input.value) });
    };
    updateNames();
  }

  function control(parent, label, action) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = label;
    button.onclick = action;
    parent.append(button);
    return button;
  }

  function cardFace(id) {
    const card = cards[id];
    const name = card.suit ? suits[card.suit][0] : "";
    const face = document.createElement("span");
    face.className = "switch-card";
    face.dataset.suit = card.suit || "wild";
    const mark = document.createElement("strong");
    mark.textContent = card.mark;
    const label = document.createElement("small");
    label.textContent = card.suit ? suits[card.suit][1] + " " + name : "Change colour";
    face.append(mark, label);
    return { face, label: [name, card.mark].filter(Boolean).join(" ") };
  }

  function draw(container, state, canMove, move) {
    if (state.phase === "setup") {
      drawSetup(container, move);
      return;
    }
    container.innerHTML = '<div class="switch-table"><div class="switch-seats"></div><p class="market-status" role="status"></p>' +
      '<div class="switch-piles"><div class="switch-discard"></div><div class="switch-stock"></div></div>' +
      '<p class="switch-note"></p><div class="switch-actions"></div></div>';
    const seats = container.querySelector(".switch-seats");
    state.names.forEach((name, index) => {
      const chip = document.createElement("span");
      chip.className = "switch-seat";
      if (state.turn === index) chip.dataset.active = "true";
      chip.textContent = name + " · " + state.hands[index].length + (state.hands[index].length === 1 ? " card" : " cards");
      seats.append(chip);
    });
    const name = state.names[state.turn];
    const status = { done: state.names[state.winner] + " wins!", handoff: "Pass the device to " + name,
      play: name + "’s turn", suit: name + ", choose the next colour" };
    container.querySelector("[role=status]").textContent = status[state.phase];
    const discard = cardFace(state.discard.at(-1));
    const discardArea = container.querySelector(".switch-discard");
    discardArea.setAttribute("aria-label", "Top discard: " + discard.label);
    discardArea.append(discard.face);
    container.querySelector(".switch-stock").textContent = state.deck.length + " in the draw pile";
    container.querySelector(".switch-note").textContent = "Active colour: " + suits[state.suit][0] + ". " + state.note;
    const actions = container.querySelector(".switch-actions");
    if (state.phase === "handoff") {
      control(actions, "Show my hand", () => move({ type: "show" })).disabled = !canMove;
    } else if (state.phase === "suit") {
      for (const [suit, [label]] of Object.entries(suits)) {
        const choice = control(actions, label, () => move({ type: "suit", suit }));
        choice.disabled = !canMove;
      }
    } else if (state.phase === "play") {
      const hand = document.createElement("div");
      hand.className = "switch-hand";
      hand.setAttribute("role", "group");
      hand.setAttribute("aria-label", name + "’s hand");
      for (const id of state.hands[state.turn]) {
        const { face, label } = cardFace(id);
        const button = control(hand, "", () => move({ type: "play", id }));
        button.setAttribute("aria-label", "Play " + label);
        button.disabled = !canMove || !playable(state, id);
        button.append(face);
      }
      actions.append(hand);
      control(actions, "Draw and pass", () => move({ type: "draw" })).disabled = !canMove;
    }
  }

  const snapshot = state => state.phase === "play" ? { ...state, phase: "handoff" } : state;
  window.GameOCardSwitch = { start, step, draw, snapshot };
})();
