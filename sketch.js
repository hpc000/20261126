// --- 背景與關卡設定 ---
const LEVEL_CONFIGS = [
  { level: 1, bgPath: "bg/1.png", spriteFolder: "2", requiredCorrect: 2, label: "第一關" },
  { level: 2, bgPath: "bg/0.png", spriteFolder: "3", requiredCorrect: 2, label: "第二關" },
  { level: 3, bgPath: "bg/4.png", spriteFolder: "4", requiredCorrect: 2, label: "第三關" }
];
const MAX_HP = 5;

let levelBgImages = []; // 依關卡索引存放 bg/1.png, bg/0.png, bg/4.png
let currentLevelIndex = 0; // 0, 1, 2
let levelCorrectCount = 0; // 本關已答對題數
let totalCorrectCount = 0; // 累計答對題數
let totalWrongCount = 0; // 累計答錯題數
let answerHistory = []; // 逐題作答紀錄
let gameStartTime = 0;
let gameEndTime = 0;

let hp = MAX_HP;
let bgOffsetX = 0; // 0 代表背景對齊螢幕左緣；負值代表背景往左捲
let characterX;
let characterYOffset = 0; // 跳躍位移（負值代表往上）
let velocityY = 0;
let isGrounded = true;
let isWalking = false;
let facingDirection = 1;
let touchMoveLeft = false;
let touchMoveRight = false;
let isDeadAnim = false;
let deadAnimStartFrame = 0;
let wrongAnimEndTime = 0;
let wrongAnimStartFrame = 0;
let pendingGameOverTimer = null;

// --- 天使（提示角色）狀態 ---
let angelStopImg = null;
let angelRunImgs = [];
let angelDeadImgs = [];
let angelX = null;
let angelYOffset = 0;

// --- 遊戲流程狀態 ---
let gameState = "lobby"; // "lobby" | "playing" | "gameover" | "victory"
let canvasEl = null;

// --- 提問者（各關 2 / 3 / 4 逐張精靈圖） ---
const CHAR2_STOP_COUNT = 4;
const CHAR2_ACTION_COUNT = 12;
let questionerSprites = []; // [{ stop: p5.Image[], action: p5.Image[] }, ...]

// --- 題庫與測驗狀態 ---
const QUESTION_BANK = [
  { q: "12 + 15 = ?", options: [25, 27, 29, 31], answer: 27, hint: "天使悄悄說：個位 2 + 5 = 7，十位 10 + 10 = 20，合起來就對啦！" },
  { q: "24 + 18 = ?", options: [38, 40, 42, 44], answer: 42, hint: "天使悄悄說：先跳 10 變成 34，再往前跳 8 步就到囉！" },
  { q: "35 + 27 = ?", options: [52, 58, 62, 65], answer: 62, hint: "天使悄悄說：35 加 20 是 55，個位 5 + 7 會進位，記得多加 1 喔！" },
  { q: "48 + 19 = ?", options: [57, 63, 67, 71], answer: 67, hint: "天使悄悄說：把 19 想像成 20 - 1，先加 20 再退回 1 步～" },
  { q: "9 × 6 = ?", options: [48, 52, 54, 63], answer: 54, hint: "天使悄悄說：九九乘法口訣「六九五十四」，你一定行！" },
  { q: "7 × 8 = ?", options: [54, 56, 63, 64], answer: 56, hint: "天使悄悄說：想一想「七八五十六」，答案就在裡面喔！" },
  { q: "84 - 29 = ?", options: [51, 53, 55, 59], answer: 55, hint: "天使悄悄說：先減 30 變成 54，因為多減了 1，再加回 1 吧！" },
  { q: "100 - 37 = ?", options: [53, 63, 67, 73], answer: 63, hint: "天使悄悄說：100 先扣 30 是 70，再扣 7 就剛剛好囉！" },
  { q: "15 × 3 = ?", options: [35, 40, 45, 50], answer: 45, hint: "天使悄悄說：拆成 10×3＝30 跟 5×3＝15，加在一起就完成！" },
  { q: "96 ÷ 4 = ?", options: [22, 24, 26, 28], answer: 24, hint: "天使悄悄說：把 96 分成 80 和 16，各自除以 4 再合起來～" },
  { q: "33 + 46 = ?", options: [69, 75, 79, 82], answer: 79, hint: "天使悄悄說：十位 3 + 4 = 7，個位 3 + 6 = 9，不用進位好開心！" },
  { q: "64 - 28 = ?", options: [32, 34, 36, 38], answer: 36, hint: "天使悄悄說：64 先退 20 到 44，再退 8 步就找到答案啦！" }
];
let usedQuestionIndices = new Set();

let wasChar1Near = false;
let currentQuiz = null;
let optionButtons = [];
let nextQuestionTimer = 0;

// --- 特效狀態 ---
let feedbackEffectType = null; // 'firework' | 'lightning' | null
let feedbackEffectEndTime = 0;
let fireworkParticles = [];
let lastFireworkSpawnTime = 0;
let lightningBolts = [];
let lastLightningTime = 0;
let confettiPieces = [];

// --- 角色一素材（依 1.zip 結構） ---
let char1StopImg;
let char1RunImgs = [];
let char1JumpImgs = [];
let char1DeadImgs = [];
const framesPerStep = 8;

function loadNumberedFrames(folder, count) {
  const frames = [];
  for (let i = 0; i < count; i++) {
    frames.push(
      loadImage(
        `${folder}/${i}.png`,
        () => {},
        () => console.warn(`缺少素材：${folder}/${i}.png`)
      )
    );
  }
  return frames;
}

function preload() {
  levelBgImages = LEVEL_CONFIGS.map((cfg) => loadImage(cfg.bgPath));

  char1StopImg = loadImage("1/stop/stop.png");
  char1RunImgs = loadNumberedFrames("1/run", 4);
  char1JumpImgs = loadNumberedFrames("1/jump", 3);
  char1DeadImgs = loadNumberedFrames("1/dead", 3);

  angelStopImg = loadImage(
    "a/stop/ｓｔｏｐ.png",
    () => {},
    () => console.warn("缺少素材：a/stop/ｓｔｏｐ.png")
  );
  angelRunImgs = loadNumberedFrames("a/run", 6);
  angelDeadImgs = loadNumberedFrames("a/dead", 2);

  questionerSprites = LEVEL_CONFIGS.map((cfg) => ({
    stop: loadNumberedFrames(`${cfg.spriteFolder}/stop`, CHAR2_STOP_COUNT),
    action: loadNumberedFrames(`${cfg.spriteFolder}/action`, CHAR2_ACTION_COUNT)
  }));
}

function renderHeartsHUD() {
  const container = document.getElementById("hud-hearts");
  if (!container) return;
  container.innerHTML = "";
  for (let i = 0; i < MAX_HP; i++) {
    const span = document.createElement("span");
    const isFull = i < hp;
    span.className = `heart ${isFull ? "full" : "empty"}`;
    span.textContent = isFull ? "♥" : "♡";
    container.appendChild(span);
  }
}

function updateHUD() {
  const levelEl = document.getElementById("hud-level");
  const progressEl = document.getElementById("hud-progress");
  const cfg = LEVEL_CONFIGS[currentLevelIndex];
  if (levelEl) levelEl.textContent = `第 ${cfg.level} / ${LEVEL_CONFIGS.length} 關`;
  if (progressEl) progressEl.textContent = `本關答對：${levelCorrectCount} / ${cfg.requiredCorrect}`;
  renderHeartsHUD();
}

function clearPendingGameOver() {
  if (pendingGameOverTimer !== null) {
    clearTimeout(pendingGameOverTimer);
    pendingGameOverTimer = null;
  }
}

function resetLevelState(levelIdx) {
  currentLevelIndex = levelIdx;
  levelCorrectCount = 0;
  bgOffsetX = 0;
  characterX = width * 0.2;
  angelX = characterX - 64;
  angelYOffset = 0;
  characterYOffset = 0;
  velocityY = 0;
  isGrounded = true;
  isWalking = false;
  facingDirection = 1;
  touchMoveLeft = false;
  touchMoveRight = false;
  isDeadAnim = false;
  wrongAnimEndTime = 0;
  wasChar1Near = false;
  currentQuiz = null;
  optionButtons = [];
  nextQuestionTimer = 0;
  updateHUD();
}

function resetFullGameState() {
  clearPendingGameOver();
  hp = MAX_HP;
  totalCorrectCount = 0;
  totalWrongCount = 0;
  answerHistory = [];
  usedQuestionIndices.clear();
  feedbackEffectType = null;
  feedbackEffectEndTime = 0;
  wrongAnimEndTime = 0;
  fireworkParticles = [];
  lightningBolts = [];
  confettiPieces = [];
  gameStartTime = millis();
  gameEndTime = 0;
  resetLevelState(0);
}

function hideAllModals() {
  const ids = ["lobby-overlay", "gameover-modal", "victory-modal"];
  ids.forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.classList.add("hidden");
  });
}

function enterLobby() {
  clearPendingGameOver();
  touchMoveLeft = false;
  touchMoveRight = false;
  gameState = "lobby";
  hideAllModals();
  const hudBar = document.getElementById("hud-bar");
  const lobbyOverlay = document.getElementById("lobby-overlay");
  if (hudBar) hudBar.classList.add("hidden");
  if (lobbyOverlay) lobbyOverlay.classList.remove("hidden");
}

function startGame() {
  resetFullGameState();
  gameState = "playing";
  hideAllModals();
  const hudBar = document.getElementById("hud-bar");
  if (hudBar) hudBar.classList.remove("hidden");
  if (canvasEl) canvasEl.focus();
}

function triggerGameOver() {
  clearPendingGameOver();
  touchMoveLeft = false;
  touchMoveRight = false;
  gameState = "gameover";
  gameEndTime = millis();
  currentQuiz = null;
  optionButtons = [];

  const hudBar = document.getElementById("hud-bar");
  const modal = document.getElementById("gameover-modal");
  const summary = document.getElementById("gameover-summary");

  if (hudBar) hudBar.classList.add("hidden");
  if (summary) {
    summary.innerHTML = `
      <div>停留關卡：<strong>${LEVEL_CONFIGS[currentLevelIndex].label}</strong></div>
      <div>累計答對：<strong>${totalCorrectCount}</strong> 題｜累計答錯：<strong>${totalWrongCount}</strong> 題</div>
    `;
  }
  if (modal) modal.classList.remove("hidden");
}

function spawnConfettiBurst() {
  const colors = ["#ef4444", "#f59e0b", "#10b981", "#3b82f6", "#8b5cf6", "#ec4899"];
  for (let i = 0; i < 160; i++) {
    confettiPieces.push({
      x: random(width),
      y: random(-height * 0.6, 0),
      w: random(8, 15),
      h: random(5, 10),
      vx: random(-2.2, 2.2),
      vy: random(2.5, 6.5),
      angle: random(TWO_PI),
      vAngle: random(-0.15, 0.15),
      color: random(colors)
    });
  }
}

function renderScorePanel() {
  const panel = document.getElementById("score-detail-panel");
  if (!panel) return;

  const totalAnswered = totalCorrectCount + totalWrongCount;
  const accuracy = totalAnswered > 0 ? Math.round((totalCorrectCount / totalAnswered) * 100) : 0;
  const elapsedSec = Math.max(1, Math.round(((gameEndTime || millis()) - gameStartTime) / 1000));

  const rowsHtml = answerHistory
    .map(
      (item, idx) => `
      <tr>
        <td>#${idx + 1}</td>
        <td>第${item.level}關</td>
        <td>${item.question}</td>
        <td>${item.chosen}</td>
        <td class="${item.isCorrect ? "tag-ok" : "tag-bad"}">${item.isCorrect ? "答對" : "答錯"}</td>
      </tr>
    `
    )
    .join("");

  panel.innerHTML = `
    <div><strong>總成績：</strong>答對 ${totalCorrectCount} 題 / 答錯 ${totalWrongCount} 題｜正確率 ${accuracy}%｜剩餘 HP ${hp}/${MAX_HP}｜耗時 ${elapsedSec} 秒</div>
    <table class="score-table">
      <thead>
        <tr>
          <th>#</th>
          <th>關卡</th>
          <th>題目</th>
          <th>作答</th>
          <th>結果</th>
        </tr>
      </thead>
      <tbody>${rowsHtml || "<tr><td colspan='5'>尚無作答紀錄</td></tr>"}</tbody>
    </table>
  `;
}

function triggerVictory() {
  clearPendingGameOver();
  touchMoveLeft = false;
  touchMoveRight = false;
  gameState = "victory";
  gameEndTime = millis();
  currentQuiz = null;
  optionButtons = [];
  spawnConfettiBurst();

  const hudBar = document.getElementById("hud-bar");
  const modal = document.getElementById("victory-modal");
  const panel = document.getElementById("score-detail-panel");

  if (hudBar) hudBar.classList.add("hidden");
  if (panel) panel.classList.add("hidden");
  if (modal) modal.classList.remove("hidden");
}

function bindHoldControl(id, onDown, onUp) {
  const btn = document.getElementById(id);
  if (!btn) return;
  btn.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    onDown();
  });
  btn.addEventListener("pointerup", (e) => {
    e.preventDefault();
    onUp();
  });
  btn.addEventListener("pointercancel", (e) => {
    e.preventDefault();
    onUp();
  });
  btn.addEventListener("pointerleave", (e) => {
    e.preventDefault();
    onUp();
  });
}

function setupLobbyUI() {
  document.getElementById("start-btn")?.addEventListener("click", startGame);
  document.getElementById("back-lobby-btn")?.addEventListener("click", enterLobby);
  document.getElementById("retry-btn")?.addEventListener("click", startGame);
  document.getElementById("gameover-home-btn")?.addEventListener("click", enterLobby);
  document.getElementById("victory-home-btn")?.addEventListener("click", enterLobby);
  document.getElementById("view-score-btn")?.addEventListener("click", () => {
    renderScorePanel();
    document.getElementById("score-detail-panel")?.classList.toggle("hidden");
  });

  bindHoldControl(
    "btn-left",
    () => {
      touchMoveLeft = true;
      facingDirection = -1;
    },
    () => {
      touchMoveLeft = false;
    }
  );
  bindHoldControl(
    "btn-right",
    () => {
      touchMoveRight = true;
      facingDirection = 1;
    },
    () => {
      touchMoveRight = false;
    }
  );
  document.getElementById("btn-jump")?.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    if (gameState === "playing" && !isDeadAnim && isGrounded) {
      isGrounded = false;
      velocityY = -14;
    }
  });
}

function setup() {
  const cnv = createCanvas(windowWidth, windowHeight);
  if (cnv && cnv.elt) {
    canvasEl = cnv.elt;
    canvasEl.setAttribute("tabindex", "0");
    canvasEl.style.touchAction = "none";
  }
  imageMode(CENTER);
  characterX = width * 0.2;
  angelX = characterX - 64;
  frameRate(60);
  renderHeartsHUD();
  setupLobbyUI();
}

function drawQuestionFromBank() {
  if (usedQuestionIndices.size >= QUESTION_BANK.length) {
    usedQuestionIndices.clear();
  }
  const available = [];
  for (let i = 0; i < QUESTION_BANK.length; i++) {
    if (!usedQuestionIndices.has(i)) available.push(i);
  }
  const pickedIdx = random(available);
  usedQuestionIndices.add(pickedIdx);

  const item = QUESTION_BANK[pickedIdx];
  return {
    question: item.q,
    options: shuffle([...item.options]),
    answer: item.answer,
    hint: item.hint,
    selectedIndex: -1,
    isCorrect: null
  };
}

function spawnFireworkBurst(x, y) {
  const colors = [
    [255, 75, 75], [255, 215, 0], [80, 220, 255],
    [130, 255, 130], [255, 110, 230], [255, 150, 50]
  ];
  const baseColor = random(colors);
  for (let i = 0; i < 65; i++) {
    const angle = random(TWO_PI);
    const speed = random(2, 8.5);
    fireworkParticles.push({
      x, y,
      vx: cos(angle) * speed,
      vy: sin(angle) * speed,
      alpha: 255,
      size: random(4, 8),
      color: baseColor
    });
  }
}

function createLightningBolt() {
  const points = [{ x: random(width * 0.15, width * 0.85), y: 0 }];
  let currX = points[0].x;
  let currY = 0;
  while (currY < height * 0.85) {
    currY += random(25, 55);
    currX += random(-45, 45);
    points.push({ x: currX, y: currY });
  }
  return points;
}

function updateAndDrawConfetti() {
  if (confettiPieces.length === 0) return;
  push();
  noStroke();
  for (let i = confettiPieces.length - 1; i >= 0; i--) {
    const c = confettiPieces[i];
    c.x += c.vx + sin(frameCount * 0.05 + i) * 0.6;
    c.y += c.vy;
    c.angle += c.vAngle;

    if (c.y > height + 30) {
      if (gameState === "victory") {
        c.y = random(-80, -10);
        c.x = random(width);
      } else {
        confettiPieces.splice(i, 1);
        continue;
      }
    }

    push();
    translate(c.x, c.y);
    rotate(c.angle);
    fill(c.color);
    rectMode(CENTER);
    rect(0, 0, c.w, c.h);
    pop();
  }
  pop();
}

function updateAndDrawFeedbackEffects() {
  const now = millis();
  const isEffectActive = feedbackEffectType !== null && now < feedbackEffectEndTime;

  if (isEffectActive) {
    if (feedbackEffectType === "firework" && now - lastFireworkSpawnTime > 450) {
      spawnFireworkBurst(random(width * 0.15, width * 0.85), random(height * 0.12, height * 0.48));
      lastFireworkSpawnTime = now;
    } else if (feedbackEffectType === "lightning") {
      if (now - lastLightningTime > 280) {
        lightningBolts = [createLightningBolt(), createLightningBolt()];
        lastLightningTime = now;
      }
      const elapsed = now - lastLightningTime;
      if (elapsed < 120) {
        push();
        noStroke();
        fill(255, 255, 230, map(elapsed, 0, 120, 130, 0));
        rect(0, 0, width, height);
        pop();
      }
      push();
      noFill();
      for (const bolt of lightningBolts) {
        stroke(255, 230, 80, 150);
        strokeWeight(10);
        beginShape();
        for (const pt of bolt) vertex(pt.x, pt.y);
        endShape();
        stroke(255, 255, 255, 240);
        strokeWeight(3.5);
        beginShape();
        for (const pt of bolt) vertex(pt.x, pt.y);
        endShape();
      }
      pop();
    }
  } else if (feedbackEffectType !== null) {
    feedbackEffectType = null;
    lightningBolts = [];
  }

  if (fireworkParticles.length > 0) {
    push();
    noStroke();
    for (let i = fireworkParticles.length - 1; i >= 0; i--) {
      const p = fireworkParticles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.14;
      p.vx *= 0.98;
      p.alpha -= 4.5;
      if (p.alpha <= 0) {
        fireworkParticles.splice(i, 1);
        continue;
      }
      fill(p.color[0], p.color[1], p.color[2], p.alpha);
      circle(p.x, p.y, p.size);
    }
    pop();
  }
}

function drawLevelDoor(doorX, doorY, doorW, doorH, isUnlocked) {
  push();
  rectMode(CORNER);
  fill(isUnlocked ? "#fbbf24" : "#64748b");
  stroke("#1e293b");
  strokeWeight(3);
  rect(doorX - 6, doorY - 6, doorW + 12, doorH + 6, 12);

  fill(isUnlocked ? "#16a34a" : "#334155");
  rect(doorX, doorY, doorW, doorH, 8);

  noStroke();
  fill("#ffffff");
  textAlign(CENTER, CENTER);
  textSize(16);
  textStyle(BOLD);
  const nextText = currentLevelIndex < LEVEL_CONFIGS.length - 1 ? "下一關門" : "通關之門";
  text(isUnlocked ? `${nextText}\n請走進來` : "需答對 2 題\n才能開啟", doorX + doorW / 2, doorY + doorH / 2);
  pop();
}

function drawMathQuizBox() {
  if (!currentQuiz) return;

  const boxWidth = min(width * 0.88, 460);
  const boxHeight = min(height * 0.56, 330);
  const boxX = width / 2 - boxWidth / 2;
  const boxY = 66;

  push();
  fill(255, 235, 59, 215);
  stroke(245, 158, 11, 230);
  strokeWeight(3);
  rect(boxX, boxY, boxWidth, boxHeight, 16);

  noStroke();
  fill(30, 30, 30);
  textAlign(CENTER, CENTER);
  textSize(20);
  text(`${LEVEL_CONFIGS[currentLevelIndex].label}`, width / 2, boxY + 30);

  textStyle(BOLD);
  textSize(36);
  text(currentQuiz.question, width / 2, boxY + 82);
  textStyle(NORMAL);

  optionButtons = [];
  const paddingX = 20;
  const gapX = 14;
  const gapY = 12;
  const btnWidth = (boxWidth - paddingX * 2 - gapX) / 2;
  const btnHeight = 52;
  const gridStartY = boxY + 125;
  const labels = ["A", "B", "C", "D"];

  for (let i = 0; i < 4; i++) {
    const col = i % 2;
    const row = floor(i / 2);
    const btnX = boxX + paddingX + col * (btnWidth + gapX);
    const btnY = gridStartY + row * (btnHeight + gapY);
    optionButtons.push({ x: btnX, y: btnY, w: btnWidth, h: btnHeight, index: i });

    const hovered = mouseX >= btnX && mouseX <= btnX + btnWidth && mouseY >= btnY && mouseY <= btnY + btnHeight;
    if (currentQuiz.selectedIndex === i) {
      fill(currentQuiz.isCorrect ? "#22c55e" : "#ef4444");
    } else if (hovered && currentQuiz.selectedIndex === -1) {
      fill("#ffffff");
    } else {
      fill("rgba(255,255,255,0.88)");
    }
    stroke("#475569");
    strokeWeight(2);
    rect(btnX, btnY, btnWidth, btnHeight, 10);

    noStroke();
    fill(currentQuiz.selectedIndex === i ? "#ffffff" : "#0f172a");
    textSize(22);
    text(`${labels[i]}. ${currentQuiz.options[i]}`, btnX + btnWidth / 2, btnY + btnHeight / 2);
  }

  if (currentQuiz.selectedIndex !== -1) {
    textSize(19);
    textStyle(BOLD);
    if (currentQuiz.isCorrect) {
      fill("#14532d");
      text("答對了！放煙火慶祝！", width / 2, boxY + boxHeight - 24);
    } else {
      fill("#7f1d1d");
      text(`答錯了！扣 1 顆心（正確答案：${currentQuiz.answer}）`, width / 2, boxY + boxHeight - 24);
    }
    textStyle(NORMAL);
  }
  pop();
}

function getChar1DisplayImg() {
  if (isDeadAnim) {
    const idx = min(char1DeadImgs.length - 1, floor((frameCount - deadAnimStartFrame) / framesPerStep));
    return char1DeadImgs[idx] || char1StopImg;
  }
  if (millis() < wrongAnimEndTime) {
    const idx = min(char1DeadImgs.length - 1, floor((frameCount - wrongAnimStartFrame) / framesPerStep));
    return char1DeadImgs[idx] || char1StopImg;
  }
  if (!isGrounded) {
    const idx = floor(frameCount / framesPerStep) % char1JumpImgs.length;
    return char1JumpImgs[idx] || char1StopImg;
  }
  if (isWalking) {
    const idx = floor(frameCount / framesPerStep) % char1RunImgs.length;
    return char1RunImgs[idx] || char1StopImg;
  }
  return char1StopImg;
}

function pickValidFrame(frames, stepIndex) {
  if (!frames || frames.length === 0) return null;
  for (let offset = 0; offset < frames.length; offset++) {
    const candidate = frames[(stepIndex + offset) % frames.length];
    if (candidate && candidate.width > 0 && candidate.height > 0) {
      return candidate;
    }
  }
  return null;
}

function getChar2DisplayImg(isNear) {
  const pack = questionerSprites[currentLevelIndex] || questionerSprites[0];
  if (!pack) return null;
  const step = floor(frameCount / framesPerStep);
  if (isNear) {
    return pickValidFrame(pack.action, step) || pickValidFrame(pack.stop, step);
  }
  return pickValidFrame(pack.stop, step) || pickValidFrame(pack.action, step);
}

function getAngelDisplayImg() {
  const step = floor(frameCount / framesPerStep);
  if (isDeadAnim) {
    const idx = min(angelDeadImgs.length - 1, floor((frameCount - deadAnimStartFrame) / framesPerStep));
    return angelDeadImgs[idx] || pickValidFrame(angelDeadImgs, step) || angelStopImg;
  }
  if (millis() < wrongAnimEndTime) {
    const idx = min(angelDeadImgs.length - 1, floor((frameCount - wrongAnimStartFrame) / framesPerStep));
    return angelDeadImgs[idx] || pickValidFrame(angelDeadImgs, step) || angelStopImg;
  }
  if (isWalking || !isGrounded) {
    return pickValidFrame(angelRunImgs, step) || (angelStopImg && angelStopImg.width > 0 ? angelStopImg : null);
  }
  if (angelStopImg && angelStopImg.width > 0) return angelStopImg;
  return pickValidFrame(angelRunImgs, step);
}

function getAngelSpeech(isDoorUnlocked) {
  if (currentQuiz && currentQuiz.hint) {
    return {
      title: "✨ 小天使提示",
      body: currentQuiz.hint
    };
  }
  if (isDoorUnlocked) {
    return {
      title: "✨ 小天使提示",
      body: "太棒啦！完成答題了，快去找出口去下一關吧～"
    };
  }
  return {
    title: "✨ 小天使提示",
    body: "小勇士加油！往前走找怪物一起玩算數吧～"
  };
}

function wrapAngelLines(textStr, maxWidth) {
  const lines = [];
  let current = "";
  for (const ch of String(textStr)) {
    const candidate = current + ch;
    if (textWidth(candidate) > maxWidth && current.length > 0) {
      lines.push(current);
      current = ch;
    } else {
      current = candidate;
    }
  }
  if (current.length > 0) lines.push(current);
  return lines;
}

function draw() {
  background("#87CEEB");

  const activeBg = levelBgImages[currentLevelIndex] || levelBgImages[0];
  const bgAspect = activeBg && activeBg.height > 0 ? activeBg.width / activeBg.height : 1;
  const singleBgWidth = max(width, height * bgAspect);
  const singleBgHeight = height;

  const minBgOffset = min(0, width - singleBgWidth);
  const maxBgOffset = 0;

  const targetCharHeight = height / 4.2;
  const refImg = char1StopImg || char1RunImgs[0];
  const refAspect = refImg && refImg.height > 0 ? refImg.width / refImg.height : 0.7;
  const characterWidth = targetCharHeight * refAspect;

  if (gameState === "playing" && !isDeadAnim) {
    const movingRight = keyIsDown(RIGHT_ARROW) || keyIsDown(68) || touchMoveRight;
    const movingLeft = keyIsDown(LEFT_ARROW) || keyIsDown(65) || touchMoveLeft;
    const movementStep = constrain(width * 0.0045, 2.5, 9);

    if (movingRight && !movingLeft) {
      isWalking = true;
      facingDirection = 1;
      if (bgOffsetX > minBgOffset) {
        bgOffsetX = max(minBgOffset, bgOffsetX - movementStep);
      } else {
        characterX = min(width - characterWidth / 2, characterX + movementStep);
      }
    } else if (movingLeft && !movingRight) {
      isWalking = true;
      facingDirection = -1;
      if (bgOffsetX < maxBgOffset) {
        bgOffsetX = min(maxBgOffset, bgOffsetX + movementStep);
      } else {
        characterX = max(characterWidth / 2, characterX - movementStep);
      }
    } else {
      isWalking = false;
    }

    if (!isGrounded) {
      characterYOffset += velocityY;
      velocityY += 0.75;
      if (characterYOffset >= 0) {
        characterYOffset = 0;
        velocityY = 0;
        isGrounded = true;
      }
    }
  } else {
    isWalking = false;
  }

  if (activeBg) {
    push();
    imageMode(CORNER);
    image(activeBg, bgOffsetX, 0, singleBgWidth, singleBgHeight);
    pop();
  }

  const levelCfg = LEVEL_CONFIGS[currentLevelIndex];
  const isDoorUnlocked = levelCorrectCount >= levelCfg.requiredCorrect;
  const doorW = 92;
  const doorH = 136;
  const doorX = width - doorW - 28;
  const doorY = height - doorH - 12;
  drawLevelDoor(doorX, doorY, doorW, doorH, isDoorUnlocked);

  const char2X = bgOffsetX + singleBgWidth / 2;
  const isChar1Near = gameState === "playing" && !isDeadAnim && abs(characterX - char2X) < singleBgWidth * 0.16;

  if (isChar1Near && !wasChar1Near && !currentQuiz && !isDoorUnlocked) {
    currentQuiz = drawQuestionFromBank();
  } else if (!isChar1Near && currentQuiz && currentQuiz.selectedIndex === -1) {
    currentQuiz = null;
    optionButtons = [];
  }
  wasChar1Near = isChar1Near;

  if (gameState === "playing" && currentQuiz && currentQuiz.selectedIndex !== -1 && millis() >= nextQuestionTimer) {
    if (currentQuiz.isCorrect && levelCorrectCount >= levelCfg.requiredCorrect) {
      currentQuiz = null;
      optionButtons = [];
    } else if (isChar1Near && !isDoorUnlocked) {
      currentQuiz = drawQuestionFromBank();
    } else {
      currentQuiz = null;
      optionButtons = [];
    }
  }

  const activeChar2Img = getChar2DisplayImg(isChar1Near);
  const char2Aspect = activeChar2Img && activeChar2Img.height > 0 ? activeChar2Img.width / activeChar2Img.height : 0.7;
  const activeChar2W = targetCharHeight * char2Aspect;
  const char2Y = height - targetCharHeight / 2;
  const char2Direction = characterX < char2X ? -1 : 1;

  if (activeChar2Img) {
    push();
    translate(char2X, char2Y);
    scale(char2Direction, 1);
    image(activeChar2Img, 0, 0, activeChar2W, targetCharHeight);
    pop();
  }

  const angelTargetX = constrain(characterX - facingDirection * max(56, characterWidth * 0.82), 38, width - 38);
  if (angelX === null) angelX = angelTargetX;
  angelX = lerp(angelX, angelTargetX, 0.08);
  angelYOffset = sin(frameCount * 0.08) * 8;

  const activeAngelImg = getAngelDisplayImg();
  const angelHeight = targetCharHeight * 0.55;
  const angelAspect = activeAngelImg && activeAngelImg.height > 0 ? activeAngelImg.width / activeAngelImg.height : 0.75;
  const angelWidth = angelHeight * angelAspect;
  const angelY = height - targetCharHeight * 1.25 + angelYOffset;

  if (activeAngelImg && gameState !== "lobby") {
    push();
    translate(angelX, angelY);
    scale(facingDirection, 1);
    image(activeAngelImg, 0, 0, angelWidth, angelHeight);
    pop();

    if (gameState === "playing" && !isDeadAnim && millis() >= wrongAnimEndTime) {
      const speech = getAngelSpeech(isDoorUnlocked);
      push();
      const padX = 16;
      const bubbleW = min(380, max(230, width * 0.36));
      const bodyFontSize = 18;
      const lineHeight = 25;

      textSize(bodyFontSize);
      textStyle(NORMAL);
      const wrappedLines = wrapAngelLines(speech.body, bubbleW - padX * 2);
      const bodyHeight = wrappedLines.length * lineHeight;
      const bubbleH = max(108, 42 + bodyHeight + 14);

      const placeRight = angelX + angelWidth * 0.5 + 22 + bubbleW <= width - 16;
      const bubbleX = placeRight
        ? angelX + angelWidth * 0.5 + 22
        : max(16, angelX - angelWidth * 0.5 - 22 - bubbleW);
      const maxBubbleBottom = height - targetCharHeight * 0.95;
      const bubbleY = constrain(angelY - bubbleH * 0.65, 64, max(64, maxBubbleBottom - bubbleH));

      fill(240, 249, 255, 250);
      stroke("#0284c7");
      strokeWeight(2.5);
      rect(bubbleX, bubbleY, bubbleW, bubbleH, 14);

      fill(240, 249, 255, 250);
      const tipY = constrain(angelY, bubbleY + 20, bubbleY + bubbleH - 20);
      if (placeRight) {
        triangle(bubbleX, tipY - 10, bubbleX, tipY + 10, bubbleX - 13, tipY);
      } else {
        triangle(bubbleX + bubbleW, tipY - 10, bubbleX + bubbleW, tipY + 10, bubbleX + bubbleW + 13, tipY);
      }

      noStroke();
      fill("#0369a1");
      textAlign(LEFT, TOP);
      textSize(16);
      textStyle(BOLD);
      text(speech.title, bubbleX + padX, bubbleY + 12);

      fill("#0f172a");
      textSize(bodyFontSize);
      textStyle(NORMAL);
      let lineY = bubbleY + 38;
      for (const ln of wrappedLines) {
        text(ln, bubbleX + padX, lineY);
        lineY += lineHeight;
      }
      pop();
    }
  }

  const activeChar1Img = getChar1DisplayImg();
  const char1Aspect = activeChar1Img && activeChar1Img.height > 0 ? activeChar1Img.width / activeChar1Img.height : refAspect;
  const activeChar1W = targetCharHeight * char1Aspect;
  const characterY = height - targetCharHeight / 2 + characterYOffset;

  if (activeChar1Img) {
    push();
    translate(characterX, characterY);
    scale(facingDirection, 1);
    image(activeChar1Img, 0, 0, activeChar1W, targetCharHeight);
    pop();
  }

  if (gameState === "playing" && !isDeadAnim && isDoorUnlocked) {
    const reachedDoor = characterX + activeChar1W * 0.35 >= doorX && characterX - activeChar1W * 0.35 <= doorX + doorW;
    if (reachedDoor) {
      if (currentLevelIndex < LEVEL_CONFIGS.length - 1) {
        resetLevelState(currentLevelIndex + 1);
      } else {
        triggerVictory();
      }
      return;
    }
  }

  if (gameState === "playing" && currentQuiz) {
    drawMathQuizBox();
  }

  updateAndDrawFeedbackEffects();
  updateAndDrawConfetti();
}

function handleQuizClickAt(px, py) {
  if (gameState !== "playing" || isDeadAnim) return;
  if (!currentQuiz || currentQuiz.selectedIndex !== -1) return;

  for (const btn of optionButtons) {
    if (px >= btn.x && px <= btn.x + btn.w && py >= btn.y && py <= btn.y + btn.h) {
      currentQuiz.selectedIndex = btn.index;
      const chosenValue = currentQuiz.options[btn.index];
      const isCorrect = chosenValue === currentQuiz.answer;
      currentQuiz.isCorrect = isCorrect;

      answerHistory.push({
        level: LEVEL_CONFIGS[currentLevelIndex].level,
        question: currentQuiz.question,
        chosen: chosenValue,
        isCorrect
      });

      const now = millis();
      feedbackEffectEndTime = now + 2200;
      nextQuestionTimer = now + 1300;

      if (isCorrect) {
        totalCorrectCount++;
        levelCorrectCount++;
        wrongAnimEndTime = 0;
        feedbackEffectType = "firework";
        lastFireworkSpawnTime = now;
        spawnFireworkBurst(width * 0.3, height * 0.28);
        spawnFireworkBurst(width * 0.7, height * 0.25);
        updateHUD();
      } else {
        totalWrongCount++;
        hp = max(0, hp - 1);
        wrongAnimStartFrame = frameCount;
        wrongAnimEndTime = now + 2200;
        feedbackEffectType = "lightning";
        lastLightningTime = now;
        lightningBolts = [createLightningBolt(), createLightningBolt()];
        updateHUD();

        if (hp <= 0) {
          isDeadAnim = true;
          deadAnimStartFrame = frameCount;
          pendingGameOverTimer = setTimeout(() => {
            if (gameState === "playing") triggerGameOver();
          }, 950);
        }
      }
      break;
    }
  }
}

function mousePressed() {
  if (typeof window !== "undefined" && window.focus) window.focus();
  handleQuizClickAt(mouseX, mouseY);
}

function touchStarted() {
  if (gameState === "playing" && currentQuiz && currentQuiz.selectedIndex === -1 && touches.length > 0) {
    handleQuizClickAt(touches[0].x, touches[0].y);
  }
}

function keyPressed() {
  if (keyCode === ESCAPE && gameState === "playing") {
    enterLobby();
    return false;
  }

  if (gameState !== "playing" || isDeadAnim) return;

  if (keyCode === RIGHT_ARROW || keyCode === 68) {
    isWalking = true;
    facingDirection = 1;
    return false;
  }
  if (keyCode === LEFT_ARROW || keyCode === 65) {
    isWalking = true;
    facingDirection = -1;
    return false;
  }
  if ((keyCode === UP_ARROW || keyCode === 87) && isGrounded) {
    isGrounded = false;
    velocityY = -14;
    return false;
  }
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
  characterX = constrain(characterX, 1, width - 1);
  if (angelX !== null) angelX = constrain(angelX, 38, width - 38);
}