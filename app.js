(() => {
  "use strict";
  const main = document.querySelector("main");
  const toast = document.querySelector("#toast");
  const config = window.GAMEO_CONFIG;
  const configured = Boolean(config.supabaseUrl && config.supabasePublishableKey);
  const pages = { online: "Online Games", solo: "Solo Games", board: "Board Games", settings: "Account Settings" };
  const descriptions = { online: "Invite a friend to Tic-Tac-Toe.", solo: "Flip tiles and find all eight pairs.", board: "Play Four in a Row on one device." };
  const art = {
    online: '<i>×</i><i>○</i>',
    solo: '<i>✦</i><i>✦</i>',
    board: '<i></i><i></i><i></i>',
  };
  const games = {
    online: { id: "tic-tac-toe", title: "Tic-Tac-Toe" },
    solo: { id: "memory-match", title: "Memory Match" },
    board: { id: "four-in-a-row", title: "Four in a Row" },
  };
  const tabletop = {
    market: { id: "market-mile", title: "Market Mile", engine: window.GameOMarket,
      artwork: "<i>◆</i><i>✦</i>", summary: "Buy districts and collect tolls in a two-player dice game.",
      rules: "Take turns rolling the die. Buy districts, collect tolls, and finish with the most value in coins and property." },
    prism: { id: "prism-relay", title: "Prism Relay", engine: window.GameOPrism,
      artwork: "<i>✧</i><i>◉</i>", summary: "Reveal mystery tiles, collect four sigils, and challenge the Sentinel.",
      rules: "Follow one trail or take a portal shortcut. Mystery tiles reveal sigils, supplies, or guardians. Collect all four sigils and reach the central beacon to challenge the Sentinel. If turns run out, the larger collection wins." },
    chess: { id: "chess", title: "Chess", engine: window.GameOClassics.chess, localOnly: true,
      artwork: "<i>♞</i><i>♜</i>", summary: "Play a full two-player match on a classic chessboard.",
      rules: "Select a piece, then choose a highlighted square. White moves first. Win by checkmating the opposing king." },
    reversi: { id: "reversi", title: "Reversi", engine: window.GameOClassics.reversi, localOnly: true,
      artwork: "<i></i><i></i>", summary: "Trap opposing discs between yours and flip them.",
      rules: "Black places the first disc. Place a disc to trap at least one opposing disc in a straight line. A player without a legal move passes automatically. The most discs wins." },
    draughts: { id: "draughts", title: "Draughts", engine: window.GameOClassics.draughts, localOnly: true,
      artwork: "<i>♛</i><i></i>", summary: "Play English draughts with compulsory captures.",
      rules: "Black moves first. Move diagonally and jump an opponent’s piece to capture it. Captures are compulsory. Crowned kings can move and capture in either direction." },
    switch: { id: "card-switch", title: "Card Switch", engine: window.GameOCardSwitch, localOnly: true,
      artwork: "<i>▲</i><i>≋</i>", summary: "A colour-matching card game for 2–4 players.",
      rules: "Match the active colour or the mark on the top card. Shift changes the colour. Echo lets you take another action. Draw a card to pass. The first player to empty their hand wins." },
  };
  const extraGames = [
    ["lights", "lights-out", "Lights Out", "✦", "Turn off every light. Each press toggles the tile and its neighbors."],
    ["sliding", "sliding-tiles", "Sliding Tiles", "15", "Slide tiles into the gap until the numbers run from 1 to 15."],
    ["code", "codebreaker", "Codebreaker", "••••", "Guess a four-digit code in ten tries. Digits 1–6 may repeat. Exact clues match a digit and position. Misplaced clues match a digit in another position."],
    ["minefield", "minefield", "Minefield", "✹", "Reveal all safe squares. Numbers count neighboring mines. Switch to Flag mode to mark suspected mines. Your first dig is safe."],
    ["sudoku", "mini-sudoku", "Mini Sudoku", "4", "Fill the board with 1–4. Each row, column, and outlined 2×2 box must contain each number once."],
    ["nim", "nim", "Nim", "●", "On your turn, take any number of counters from one pile. Whoever takes the last counter wins."],
    ["dice", "dice-sprint", "Dice Sprint", "⚄", "Roll to build points, then bank them to end your turn. Roll a 1 and lose your unbanked points. First to bank 30 wins."],
    ["dots", "dots-and-boxes", "Dots and Boxes", "▦", "Draw an edge. Complete a box to claim it and take another turn. Most boxes wins."],
    ["five", "five-in-a-row", "Five in a Row", "◉", "Take turns placing stones. Connect five or more horizontally, vertically, or diagonally to win."],
  ];
  for (const [key, id, title, symbol, rules] of extraGames) {
    const puzzle = Object.hasOwn(window.GameOPuzzles, key);
    tabletop[key] = {
      id, title, rules, summary: rules.split(". ")[0].replace(/\.$/, "") + ".", artwork: "<i>" + symbol + "</i>",
      engine: puzzle ? window.GameOPuzzles[key] : window.GameOQuickMatches[key],
      soloOnly: puzzle, localOnly: puzzle, puzzle,
    };
  }
  const arcadeGames = [
    ["knightwalk", "knights-tour", "Knight’s Tour", "♞", "Visit every square once using chess knight jumps."],
    ["pegjump", "peg-solitaire", "Peg Solitaire", "●", "Jump over pegs horizontally or vertically to remove them. Leave exactly one peg."],
    ["wordmix", "word-scramble", "Word Scramble", "Aa", "Unscramble five words using their clues. You get three tries per word."],
    ["higher", "higher-or-lower", "Higher or Lower", "±", "Predict whether the next number is higher, lower, or the same. Aim for ten correct guesses in a row."],
    ["pattern", "pattern-recall", "Pattern Recall", "◈", "Study the colour sequence, hide it, then repeat it. Finish a ten-colour pattern to win."],
    ["maze", "maze-runner", "Maze Runner", "⚑", "Follow open paths to the flag in a randomly generated maze."],
    ["isolation", "isolation", "Isolation", "▪", "Move one square in any direction. The square you leave becomes blocked. Trap the other player to win."],
    ["stones", "three-stones", "Three Stones", "●", "Place three stones each, then slide them one step along a row, column, or a diagonal through the centre. Make a line of three to win."],
    ["laststone", "last-stone", "Last Stone Loses", "◉", "Take one to three stones each turn. Whoever takes the final stone loses."],
    ["breakthrough", "breakthrough", "Breakthrough", "♟", "Move pawns one step forward or diagonally forward. Capture only on diagonals. Reach the opposite edge to win."],
  ];
  for (const [key, id, title, symbol, rules] of arcadeGames) {
    const solo = window.GameOArcadeExtra.solo[key];
    tabletop[key] = {
      id, title, rules, summary: rules.split(". ")[0].replace(/\.$/, "") + ".", artwork: "<i>" + symbol + "</i>",
      engine: solo || window.GameOArcadeExtra.board[key],
      soloOnly: Boolean(solo), localOnly: key !== "isolation" && key !== "laststone", puzzle: Boolean(solo),
    };
  }
  function availableIn(game, category) {
    if (category === "solo") return Boolean(game.soloOnly);
    if (category === "board") return !game.soloOnly;
    return category === "online" && !game.localOnly;
  }
  const drawer = document.querySelector("#sidebar");
  const menu = document.querySelector("#open-menu");
  const back = document.querySelector("#game-back");
  const tttLines = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
  let db, user, noticeTimeout, pendingEmail, room, polling, busy = false;
  let authMessage = "";
  let displayedRoom;
  let route = "home";
  let gamePage = false;
  let tabletopKey;
  let tabletopStates = {};
  let tabletopRooms = {};
  let memory;
  let four;
  let first = null;
  let second = null;
  let hideTimer;
  let saved = {};
  let writes = Promise.resolve();

  function notify(message) {
    toast.textContent = message;
    toast.getAnimations().forEach(animation => animation.cancel());
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
      toast.animate([{ opacity: 0, transform: "translateY(.5rem)" }, { opacity: 1, transform: "none" }], { duration: 220, easing: "ease-out" });
    }
    clearTimeout(noticeTimeout);
    noticeTimeout = setTimeout(() => { toast.textContent = ""; }, 4200);
  }

  function localKey(id) {
    return "gameo:progress:" + (id || "guest");
  }

  function loadLocal(id) {
    try { return JSON.parse(localStorage.getItem(localKey(id))) || {}; }
    catch { return {}; }
  }

  function resetMemory() {
    const deck = Array.from({ length: 16 }, (_, i) => i % 8);
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    return { deck, matched: [], moves: 0 };
  }

  function resetFour() {
    return { cells: Array(42).fill(""), turn: "A", result: "" };
  }

  function restore() {
    clearTimeout(hideTimer);
    first = second = null;
    memory = saved.solo?.state || resetMemory();
    four = saved.board?.state || resetFour();
    for (const [key, game] of Object.entries(tabletop)) tabletopStates[key] = saved[key]?.state || game.engine.start();
  }

  function persist(game) {
    const id = user?.id;
    const state = tabletopStates[game] || (game === "solo" ? memory : four);
    const snapshot = tabletop[game]?.engine.snapshot;
    const entry = { state: structuredClone(snapshot ? snapshot(state) : state), changed: new Date().toISOString(), pending: Boolean(id) };
    saved[game] = entry;
    storeLocal(id, saved);
    if (id) syncEntry(id, game, entry);
  }

  function storeLocal(id, entries) {
    try { localStorage.setItem(localKey(id), JSON.stringify(entries)); }
    catch { notify("Browser storage is unavailable."); }
  }

  function syncEntry(id, game, entry) {
    writes = writes.then(async () => {
      if (user?.id !== id) return;
      const { error } = await db.rpc("gameo_save", { game, payload: entry.state, changed: entry.changed });
      if (error) {
        notify("Progress saved on this device. Cloud sync will retry when you sign in or reload.");
        return;
      }
      const local = loadLocal(id);
      if (local[game]?.changed === entry.changed) {
        local[game].pending = false;
        storeLocal(id, local);
      }
      if (user?.id === id && saved[game] === entry) entry.pending = false;
    }).catch(() => notify("Cloud sync is unavailable. Progress is saved on this device."));
  }

  function account() {
    const name = user?.user_metadata?.display_name || user?.user_metadata?.full_name || user?.email || "Guest player";
    document.querySelector("#identity").textContent = name;
    document.querySelector(".avatar").textContent = Array.from(name)[0]?.toUpperCase() || "G";
    document.querySelector("#account-status").textContent = user ? "Signed in" : "Playing locally";
  }

  async function setUser(next) {
    const previous = user?.id;
    user = next;
    account();
    if (previous === next?.id) return;
    authMessage = "";
    room = null;
    tabletopRooms = {};
    saved = loadLocal(next?.id);
    restore();
    render();
    if (!next) return;
    const { data, error } = await db.from("gameo_progress").select("game,state,changed").eq("owner", next.id);
    if (user?.id !== next.id) return;
    if (error) notify("Could not load cloud progress.");
    else {
      for (const row of data) {
        const changed = new Date(row.changed).toISOString();
        if (changed <= (saved[row.game]?.changed || "")) continue;
        saved[row.game] = { state: row.state, changed, pending: false };
        if (row.game === "solo") {
          clearTimeout(hideTimer);
          first = second = null;
          memory = row.state;
        } else if (Object.hasOwn(tabletop, row.game)) {
          tabletopStates[row.game] = row.state;
          if (tabletopKey === row.game && route !== "online") drawTabletop();
        } else four = row.state;
        if (route === row.game) drawGame();
      }
      storeLocal(next.id, saved);
    }
    for (const [game, entry] of Object.entries(saved)) {
      if (entry.pending) syncEntry(next.id, game, entry);
    }
  }

  function render() {
    document.querySelectorAll("nav a").forEach(link => {
      if (link.hash === "#" + route) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    });
    clearInterval(polling);
    displayedRoom = null;
    if (route === "home") {
      main.dataset.view = "";
      main.innerHTML = '<section class="hero"><div class="hero-copy"><h1>Play your<br>way.</h1><p>Challenge a friend, sharpen your memory, or share a board.</p><a class="button" href="#solo/memory-match?from=home">Play Memory Match</a></div>' +
        '<div class="hero-art" aria-hidden="true"><b>✦</b><b>×</b><b>○</b></div></section><h2>Game library</h2><div class="cards">' +
        Object.keys(games).map(id => gameTile(id, true)).join("") +
        Object.keys(tabletop).map(key => gameTile(tabletop[key].soloOnly ? "solo" : "board", true, key)).join("") + "</div>";
      return;
    }

    main.dataset.view = gamePage ? route : "";
    main.innerHTML = (gamePage ? '<p class="game-category">' + pages[route] + '</p>' : "") +
      "<h1>" + (tabletopKey ? tabletop[tabletopKey].title : gamePage ? games[route].title : pages[route]) + "</h1>";
    if (route === "settings") {
      showSettings();
    } else if (!gamePage) {
      main.insertAdjacentHTML("beforeend", '<div class="cards">' + gameTile(route) +
        Object.keys(tabletop).filter(key => availableIn(tabletop[key], route))
          .map(key => gameTile(route, false, key)).join("") + "</div>");
    } else if (tabletopKey) {
      showTabletop();
    } else if (route === "online") {
      showOnline();
      if (room) polling = setInterval(refreshRoom, 1500);
    } else {
      const solo = route === "solo";
      main.insertAdjacentHTML("beforeend", '<section class="panel"><p class="muted">' + (solo ? "Flip two tiles at a time to find the matching symbols." :
          "Take turns dropping pieces. Connect four horizontally, vertically, or diagonally.") +
        '</p><div id="play"></div><button class="secondary" id="new-game">New game</button></section>');
      document.querySelector("#new-game").onclick = () => {
        clearTimeout(hideTimer);
        first = second = null;
        if (solo) memory = resetMemory();
        else four = resetFour();
        persist(route);
        drawGame([], "reset");
      };
      drawGame();
    }
  }

  function gameTile(category, fromHome = false, tabletopId) {
    const game = tabletop[tabletopId] || games[category];
    const artwork = game.artwork || art[category];
    const description = game.summary || game.rules || descriptions[category];
    return '<a class="card" href="#' + category + "/" + game.id + (fromHome ? "?from=home" : "") +
      '"><div class="art ' + (tabletopId ? tabletopId + '-art' : category) + (game.puzzle !== undefined ?
        ' expansion-art ' + (game.puzzle ? "puzzle-art" : "match-art") : '') + '" aria-hidden="true">' + artwork +
      '</div><div class="card-copy">' + (fromHome ? '<small>' + pages[category] + '</small>' : "") +
      '<h3>' + game.title + '</h3><p class="muted">' + description + '</p><span class="tile-action" aria-hidden="true">▶</span></div></a>';
  }

  function boardMarkup(columns) {
    return '<p id="turn" aria-live="polite"></p><div class="board-grid" id="grid" style="--columns:' + columns + '"></div>';
  }

  function cell(grid, mark, label, action, effect) {
    const button = document.createElement("button");
    const piece = document.createElement("span");
    piece.textContent = mark;
    piece.setAttribute("aria-hidden", "true");
    button.append(piece);
    if (effect) button.dataset.effect = effect;
    if (mark) button.dataset.mark = mark;
    button.setAttribute("aria-label", label);
    button.classList.toggle("marked", Boolean(mark));
    button.disabled = !action;
    button.onclick = action;
    grid.append(button);
  }

  function drawGame(changed = [], effect, won = false) {
    if (!gamePage || tabletopKey || (route !== "solo" && route !== "board")) return;
    const solo = route === "solo";
    document.querySelector("#play").innerHTML = boardMarkup(solo ? 4 : 7);
    const grid = document.querySelector("#grid");
    const status = document.querySelector("#turn");
    if (effect === "reset") grid.dataset.effect = "reset";
    if (won) status.classList.add("victory");
    if (solo) {
      const symbols = ["◆", "●", "▲", "✦", "■", "♥", "☾", "✿"];
      status.textContent = (memory.matched.length === 16 ? "All pairs found! " : "") + "Moves: " + memory.moves;
      memory.deck.forEach((value, index) => {
        const visible = index === first || index === second || memory.matched.includes(index);
        cell(grid, visible ? symbols[value] : "", "Tile " + (index + 1) + (visible ? ", symbol " + (value + 1) : ", face down"),
          visible || second !== null ? null : () => flip(index), changed.includes(index) ? effect : undefined);
      });
    } else {
      status.textContent = four.result === "draw" ? "Draw!" : four.result ? "Player " + four.result + " wins!" : "Player " + four.turn + " to move";
      four.cells.forEach((mark, index) => {
        const column = index % 7;
        cell(grid, mark === "A" ? "●" : mark === "B" ? "○" : "", "Row " + (Math.floor(index / 7) + 1) + ", column " + (column + 1) +
          (mark ? ", Player " + mark : ", empty"), index < 7 && !mark && !four.result ? () => drop(column) : null,
          changed.includes(index) ? effect : undefined);
      });
    }
  }

  function flip(index) {
    let effect = "flip";
    if (first === null) first = index;
    else {
      second = index;
      memory.moves++;
      if (memory.deck[first] === memory.deck[second]) {
        memory.matched.push(first, second);
        first = second = null;
        effect = "match";
      } else {
        hideTimer = setTimeout(() => {
          const hiddenTiles = [first, second];
          first = second = null;
          if (route === "solo") drawGame(hiddenTiles, "flip");
        }, 650);
      }
      persist("solo");
    }
    const changed = effect === "match" ? memory.matched.slice(-2) : [index];
    drawGame(changed, effect, effect === "match" && memory.matched.length === 16);
  }

  function drop(column) {
    let row = 5;
    while (row >= 0 && four.cells[row * 7 + column]) row--;
    if (row < 0 || four.result) return;
    const mark = four.turn;
    four.cells[row * 7 + column] = mark;
    const won = [[1,0],[0,1],[1,1],[1,-1]].some(([dy, dx]) => {
      let count = 1;
      for (const direction of [-1, 1]) {
        let y = row + dy * direction;
        let x = column + dx * direction;
        while (y >= 0 && y < 6 && x >= 0 && x < 7 && four.cells[y * 7 + x] === mark) {
          count++;
          y += dy * direction;
          x += dx * direction;
        }
      }
      return count >= 4;
    });
    if (won) four.result = mark;
    else if (four.cells.every(Boolean)) four.result = "draw";
    else four.turn = mark === "A" ? "B" : "A";
    persist("board");
    drawGame([row * 7 + column], "drop", won);
  }

  function doAction(handler) {
    return async event => {
      event.preventDefault();
      if (busy) return;
      busy = true;
      const button = event.submitter || (event.currentTarget.tagName === "BUTTON" ? event.currentTarget : null);
      if (button) button.disabled = true;
      try { await handler(event); }
      catch (error) { notify(error.message || "Something went wrong. Please try again."); }
      finally {
        busy = false;
        if (button?.isConnected) button.disabled = false;
        if (route === "online" && room) drawRoom();
      }
    };
  }

  async function call(request) {
    const { data, error } = await request;
    if (error) throw error;
    return data;
  }

  function showSettings() {
    main.insertAdjacentHTML("beforeend", '<section class="panel" id="settings-panel"></section>');
    const panel = document.querySelector("#settings-panel");
    if (!db) {
      panel.innerHTML = '<h3>Sign in</h3><p class="muted"></p>';
      panel.querySelector("p").textContent = configured
        ? authMessage || "Connecting to Supabase…"
        : "Sign-in is available after Supabase is configured. You can play as a guest now.";
      return;
    }
    if (user) {
      panel.innerHTML = '<h3>Your profile</h3><p id="email-current"></p><form id="profile"><label>Display name<input name="name" maxlength="40" required></label><button>Save</button></form><button class="secondary" id="signout">Sign out</button>';
      panel.querySelector("#email-current").textContent = user.email || "";
      const form = panel.querySelector("form");
      form.elements.name.value = user.user_metadata?.display_name || user.user_metadata?.full_name || "";
      form.onsubmit = doAction(async () => {
        const name = form.elements.name.value.trim();
        if (!name) return notify("Enter a display name.");
        await call(db.auth.updateUser({ data: { display_name: name } }));
        notify("Display name saved.");
      });
      panel.querySelector("#signout").onclick = doAction(async () => {
        await writes;
        await call(db.auth.signOut({ scope: "local" }));
      });
      return;
    }
    panel.innerHTML = '<h3>Sign in</h3><p class="muted">Save your progress to your account and play online with friends.</p><button class="secondary" id="google">Continue with Google</button>' +
      '<form id="email-form"><label>Email address<input type="email" name="email" autocomplete="email" required></label><button>Send sign-in code</button></form>' +
      '<form id="code-form" hidden><label>One-time code<input name="code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]+" required></label><button>Verify code</button></form><p id="auth-message" role="status"></p>';
    const emailForm = panel.querySelector("#email-form");
    const codeForm = panel.querySelector("#code-form");
    const message = panel.querySelector("#auth-message");
    message.textContent = authMessage;
    if (pendingEmail) {
      codeForm.hidden = false;
      emailForm.elements.email.value = pendingEmail;
      message.textContent = "Enter the code sent to " + pendingEmail + ".";
    }
    emailForm.onsubmit = doAction(async () => {
      const email = emailForm.elements.email.value.trim();
      await call(db.auth.signInWithOtp({ email }));
      pendingEmail = email;
      codeForm.hidden = false;
      message.textContent = "Enter the code sent to " + email + ".";
      codeForm.elements.code.focus();
    });
    codeForm.onsubmit = doAction(async () => {
      await call(db.auth.verifyOtp({ email: pendingEmail, token: codeForm.elements.code.value.trim(), type: "email" }));
      pendingEmail = null;
    });
    panel.querySelector("#google").onclick = doAction(async () => {
      const redirectTo = location.origin + location.pathname;
      await call(db.auth.signInWithOAuth({ provider: "google", options: { redirectTo } }));
    });
  }

  function showOnline() {
    main.insertAdjacentHTML("beforeend", '<section class="panel"><div id="online-play"></div></section>');
    const play = document.querySelector("#online-play");
    if (!user) {
      play.innerHTML = '<p class="muted">Sign in to create a private room or join a friend.</p><a class="button" href="#settings">Sign in</a>';
    } else if (room) {
      play.innerHTML = '<p>Room code <strong id="room-code"></strong></p>' + boardMarkup(3) +
        '<div class="controls"><button class="secondary" id="leave">Back to rooms</button><button id="rematch" hidden>Play again</button></div>';
      play.querySelector("#leave").onclick = () => { room = null; render(); };
      play.querySelector("#rematch").onclick = doAction(async () => {
        room = await call(db.rpc("gameo_rematch", { room_code: room.code }));
      });
      drawRoom();
    } else {
      play.innerHTML = '<p class="muted">Share your room code with a signed-in friend.</p><button id="create-room">Create room</button>' +
        '<form><label>Room code<input name="code" autocomplete="off" maxlength="12" required></label><button class="secondary">Join room</button></form>';
      play.querySelector("#create-room").onclick = doAction(async () => {
        room = await call(db.rpc("gameo_create_room"));
        if (route === "online" && gamePage) render();
      });
      const form = play.querySelector("form");
      form.onsubmit = doAction(async () => {
        const code = form.elements.code.value.trim().toLowerCase();
        room = await call(db.rpc("gameo_join_room", { room_code: code }));
        if (route === "online" && gamePage) render();
      });
    }
  }

  function drawRoom() {
    if (route !== "online" || !room || !document.querySelector("#room-code")) return;
    const grid = document.querySelector("#grid");
    const mark = room.host === user.id ? "X" : "O";
    const winner = tttLines.find(([a,b,c]) => room.cells[a] && room.cells[a] === room.cells[b] && room.cells[a] === room.cells[c]);
    const draw = room.cells.every(Boolean);
    const canMove = room.guest && !winner && !draw && room.turn === mark;
    document.querySelector("#room-code").textContent = room.code;
    document.querySelector("#rematch").hidden = !room.guest || (!winner && !draw);
    const status = document.querySelector("#turn");
    status.textContent = !room.guest ? "Waiting for a friend to join." :
      "You are " + mark + ". " + (winner ? room.cells[winner[0]] + " wins!" : draw ? "Draw!" : canMove ? "Your turn." : "Friend’s turn.");
    const sameRoom = displayedRoom?.code === room.code;
    const changed = sameRoom && room.version !== displayedRoom.version;
    status.classList.toggle("victory", Boolean(changed && winner));
    grid.dataset.effect = changed && displayedRoom.cells.some(Boolean) && !room.cells.some(Boolean) ? "reset" : "";
    grid.replaceChildren();
    room.cells.forEach((value, index) => {
      cell(grid, value, "Square " + (index + 1) + (value ? ", " + value : ", empty"), canMove && !value ? doAction(async () => {
        room = await call(db.rpc("gameo_move", { room_code: room.code, square: index, expected_version: room.version }));
      }) : null, changed && value && value !== displayedRoom.cells[index] ? "stamp" : undefined);
    });
    displayedRoom = room;
  }

  async function refreshRoom() {
    if (!room || busy) return;
    const code = room.code;
    const { data, error } = await db.from("gameo_rooms").select("*").eq("code", code).single();
    if (error || busy || route !== "online" || !gamePage || room?.code !== code || data.version <= room.version) return;
    room = data;
    drawRoom();
  }

  function showTabletop() {
    const key = tabletopKey;
    const game = tabletop[key];
    const match = tabletopRooms[key];
    const online = route === "online";
    main.insertAdjacentHTML("beforeend", '<section class="panel market-panel"><p class="muted">' + game.rules + '</p>' +
      (game.localOnly ? "" : '<a class="button secondary" href="#' + (online ? "board" : "online") + '/' + game.id + '">' +
      (online ? "Play on this device" : "Play online") + '</a>') + '<div id="market-lobby"></div><div id="market-play"></div></section>');
    const lobby = document.querySelector("#market-lobby");
    if (!online) {
      lobby.innerHTML = '<p><button class="secondary" id="market-reset">' + (game.soloOnly ? "New puzzle" : "New local game") + '</button></p>';
      lobby.querySelector("button").onclick = () => {
        tabletopStates[key] = game.engine.start();
        persist(key);
        drawTabletop();
      };
    } else if (!user) {
      lobby.innerHTML = '<p><a class="button" href="#settings">Sign in to play online</a></p>';
    } else if (!match) {
      lobby.innerHTML = '<p>Share your room code with a signed-in friend.</p><button id="market-create">Create room</button>' +
        '<form><label>Room code<input name="code" maxlength="12" autocomplete="off" required></label><button class="secondary">Join room</button></form>';
      const open = async request => {
        const accountId = user.id;
        const result = await call(request);
        if (user?.id !== accountId) return;
        tabletopRooms[key] = result;
        if (route === "online" && tabletopKey === key) render();
      };
      lobby.querySelector("button").onclick = doAction(() => open(db.rpc("gameo_tabletop_create", { game_kind: key })));
      const form = lobby.querySelector("form");
      form.onsubmit = doAction(() => open(db.rpc("gameo_tabletop_join", { game_kind: key, room_code: form.elements.code.value.trim().toLowerCase() })));
    } else {
      lobby.innerHTML = '<p>Room code <strong></strong></p><p id="market-seat"></p><button class="secondary">Back to rooms</button>';
      lobby.querySelector("strong").textContent = match.code;
      lobby.querySelector("button").onclick = () => { delete tabletopRooms[key]; render(); };
      polling = setInterval(async () => {
        if (busy || !tabletopRooms[key]) return;
        const code = tabletopRooms[key].code;
        const { data, error } = await db.from("gameo_tabletop_rooms").select("*").eq("code", code).single();
        const current = tabletopRooms[key];
        if (!error && !busy && route === "online" && tabletopKey === key && current?.code === code && data.version > current.version) {
          tabletopRooms[key] = data;
          drawTabletop();
        }
      }, 1500);
    }
    drawTabletop();
  }

  function drawTabletop() {
    const key = tabletopKey;
    const game = tabletop[key];
    const play = document.querySelector("#market-play");
    if (!play) return;
    if (route !== "online") {
      game.engine.draw(play, tabletopStates[key], true, action => {
        tabletopStates[key] = game.engine.step(tabletopStates[key], action);
        persist(key);
        drawTabletop();
        play.querySelector("button:not(:disabled)")?.focus();
      });
      return;
    }
    const match = tabletopRooms[key];
    if (!match || !user) return;
    const seat = match.host === user.id ? 0 : 1;
    document.querySelector("#market-seat").textContent = match.guest ? "You are Player " + (seat + 1) : "Waiting for a friend to join.";
    game.engine.draw(play, match.state, Boolean(match.guest && match.state.turn === seat), action => {
      if (busy) return;
      busy = true;
      const code = match.code;
      call(db.rpc("gameo_tabletop_move", { room_code: code, action: String(action), expected_version: match.version }))
        .then(result => {
          if (tabletopRooms[key]?.code !== code) return;
          tabletopRooms[key] = result;
          if (route === "online" && tabletopKey === key) drawTabletop();
        })
        .catch(error => notify(error.message))
        .finally(() => { busy = false; });
    });
  }

  function navigate() {
    const requested = location.hash.slice(1);
    if (requested === "main") return;
    const [path, query] = requested.split("?");
    const [category, game] = path.split("/");
    route = Object.hasOwn(pages, category) ? category : "home";
    tabletopKey = Object.keys(tabletop).find(key => tabletop[key].id === game && availableIn(tabletop[key], route));
    gamePage = Boolean(tabletopKey || (Object.hasOwn(games, route) && games[route].id === game));
    back.hidden = !gamePage;
    back.href = new URLSearchParams(query).get("from") === "home" ? "#home" : "#" + route;
    if (drawer.open) drawer.close();
    render();
  }

  async function connect() {
    if (!configured) return;
    try {
      const { createClient } = await import("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm");
      const client = createClient(config.supabaseUrl, config.supabasePublishableKey, { auth: { flowType: "pkce" } });
      const { data, error } = await client.auth.getSession();
      db = client;
      authMessage = error?.message || "";
      client.auth.onAuthStateChange((_event, session) => {
        setTimeout(() => setUser(session?.user).catch(error => notify(error.message)), 0);
      });
      await setUser(data.session?.user);
      if (route === "settings") render();
    } catch (error) {
      authMessage = "Could not connect to Supabase. " + error.message;
      if (route === "settings") render();
    }
  }

  saved = loadLocal();
  restore();
  menu.onclick = () => {
    drawer.showModal();
    menu.setAttribute("aria-expanded", "true");
  };
  document.querySelector("#close-menu").onclick = () => drawer.close();
  drawer.addEventListener("close", () => menu.setAttribute("aria-expanded", "false"));
  drawer.addEventListener("click", event => {
    if (event.target.closest("a")) drawer.close();
    else if (event.target === drawer) {
      const bounds = drawer.getBoundingClientRect();
      if (event.clientX < bounds.left || event.clientX > bounds.right ||
          event.clientY < bounds.top || event.clientY > bounds.bottom) drawer.close();
    }
  });
  window.addEventListener("hashchange", () => {
    navigate();
    if (location.hash !== "#main") {
      main.focus({ preventScroll: true });
      window.scrollTo(0, 0);
    }
  });
  navigate();
  connect();
})();
