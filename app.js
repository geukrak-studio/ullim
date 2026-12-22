// ===== 극락 울림의 두뇌 =====
// 시작 버튼 하나로 이 순서대로 안내함 (싱잉볼을 처음 해도 따라만 하면 되게)
//   ① 울리기 + 듣기: 그릇이 울리면 소리가 사라질 때까지 들음
//   ② 숨 쉬기: 동그라미가 커지면 들이쉬고 작아지면 내쉼 (정한 시간 동안)
//   ③ 마무리: 한 번 더 울리고, 소리가 사라질 때까지 머묾
// 그릇은 언제든 눌러서 따로 울릴 수 있음
// 쓰는 법(?)과 소리·호흡 설정(⚙)은 위쪽 버튼을 눌렀을 때만 창으로 열림 → 첫 화면은 단순하게
{
  // 1) 부품 찾기
  const phaseEl = document.getElementById("phase");
  const detailEl = document.getElementById("detail");
  const countEl = document.getElementById("count");
  const circle = document.getElementById("circle");
  const stageWrap = document.querySelector(".stageWrap");
  const bowlBtn = document.getElementById("bowl");
  const startBtn = document.getElementById("startBtn");
  const lenBtns = [...document.querySelectorAll(".len")];
  const bowlOpts = [...document.querySelectorAll(".opt[data-bowl]")];
  const patOpts = [...document.querySelectorAll(".opt[data-pat]")];
  const breathBell = document.getElementById("breathBell");
  const progress = document.getElementById("progress");
  const barFill = document.getElementById("barFill");
  const elapsedEl = document.getElementById("elapsed");
  const totalEl = document.getElementById("total");
  const lengthsEl = document.querySelector(".lengths");
  const helpDlg = document.getElementById("helpDlg");
  const setDlg = document.getElementById("setDlg");

  // 2) 싱잉볼 소리 (소리 파일 없이 코드로 만듦)
  //  싱잉볼 소리의 비밀 3가지
  //   ① 배음이 1 : 2.76 : 5.4 : 8.9 처럼 "어긋난" 비율 → 금속 그릇 특유의 소리
  //   ② 같은 음을 아주 살짝(1Hz 안팎) 다르게 두 개 겹침 → "우웅~ 우웅~" 물결치는 울림
  //   ③ 낮은 음은 길게, 높은 음은 빨리 사라짐 + 법당 같은 잔향
  //  그릇이 클수록 기본 높이(base)가 낮고 오래 울림(long)
  const BOWLS = [
    { base: 131, long: 1.3 },   // 큰 그릇: 깊고 낮게
    { base: 175, long: 1.0 },   // 가운데 그릇: 명상 타이머 종과 같은 높이
    { base: 262, long: 0.75 },  // 작은 그릇: 맑고 높게
  ];
  const MODES = [               // [비율, 크기, 사라지는 시간(초), 물결 속도(Hz)]
    [1.00, 0.45, 20, 0.8],
    [2.76, 0.28, 14, 1.6],
    [5.40, 0.10,  8, 2.3],
    [8.90, 0.04,  4, 3.1],
  ];
  let audio = null;             // 소리 장치 (처음 누를 때 켬: 브라우저는 사용자가 눌러야 소리를 허락함)
  let room = null;              // 잔향 장치
  let bowlKind = 1;             // 고른 그릇 (기본: 가운데)

  // 아이폰 문제: 옆면 무음(진동) 스위치가 켜져 있으면, 코드로 만든 소리(Web Audio)는 아예 안 들림
  //   해결 ① 새 아이폰: "이건 음악처럼 재생하는 소리야"라고 알려 줌 (audioSession = playback)
  //   해결 ② 예전 아이폰: 들리지 않는 조용한 소리 파일을 같이 틀어 두면, 아이폰이 "음악 재생 중"으로 바꿔서 무음 스위치를 무시함
  let silence = null;                   // 조용한 소리 플레이어 (처음 한 번만 만듦)
  function makeSilence() {              // 0.5초짜리 무음 WAV 파일을 코드로 만듦
    const rate = 8000, n = rate / 2, buf = new ArrayBuffer(44 + n), v = new DataView(buf);
    const text = (o, s) => [...s].forEach((ch, i) => v.setUint8(o + i, ch.charCodeAt(0)));
    text(0, "RIFF"); v.setUint32(4, 36 + n, true); text(8, "WAVE"); text(12, "fmt ");
    v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, rate, true); v.setUint32(28, rate, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true);
    text(36, "data"); v.setUint32(40, n, true);
    for (let i = 0; i < n; i++) v.setUint8(44 + i, 128);   // 128 = 소리 없음 (8비트 소리의 가운데 값)
    const el = new Audio(URL.createObjectURL(new Blob([buf], { type: "audio/wav" })));
    el.loop = true;
    el.setAttribute("playsinline", "");
    return el;
  }
  function unlockSound() {
    try {
      if (navigator.audioSession) navigator.audioSession.type = "playback";   // 해결 ①
      if (!silence) silence = makeSilence();
      silence.play().catch(() => {});                                         // 해결 ②
      if (!audio) audio = new (window.AudioContext || window.webkitAudioContext)();
      if (audio.state !== "running") audio.resume();   // 아이폰은 "suspended" 말고 "interrupted"(멈춤)일 때도 있음
    } catch (e) { audio = null; }   // 소리가 안 되는 환경이면 조용히 넘어감
  }
  function makeRoom() {         // 3초짜리 "법당 울림"을 잡음으로 만들어 냄
    const len = audio.sampleRate * 3;
    const buf = audio.createBuffer(2, len, audio.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3;
    }
    const conv = audio.createConvolver();
    conv.buffer = buf;
    const wet = audio.createGain();
    wet.gain.value = 0.35;      // 잔향 양
    conv.connect(wet).connect(audio.destination);
    return conv;
  }
  // n번 그릇을 volume(0~1) 크기로 울림
  function playBowl(n, volume = 1) {
    if (!audio) return;
    if (!room) room = makeRoom();
    const { base, long } = BOWLS[n];
    const now = audio.currentTime;
    const out = audio.createGain();
    out.gain.value = 0.5 * volume;
    out.connect(audio.destination);   // 원래 소리
    out.connect(room);                // + 잔향
    MODES.forEach(([ratio, vol, decay, beat]) => {
      const d = decay * long;
      [-beat / 2, beat / 2].forEach(shift => {          // ② 살짝 다른 두 음
        const osc = audio.createOscillator();
        const gain = audio.createGain();
        osc.frequency.value = base * ratio + shift;     // ① 어긋난 배음
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(vol / 2, now + 0.01);    // 채로 "똥" 치는 순간
        gain.gain.exponentialRampToValueAtTime(0.0001, now + d);   // ③ 천천히 사라짐
        osc.connect(gain).connect(out);
        osc.start(now);
        osc.stop(now + d);
      });
    });
  }
  // 그릇 울리기: 소리 + 그릇 떨림 + 소리 물결 3겹 + 숨 동그라미 반짝
  function ring(volume = 1, n = bowlKind) {
    unlockSound();
    playBowl(n, volume);
    bowlBtn.classList.remove("hit");
    void bowlBtn.offsetWidth;           // 떨림 애니메이션을 처음부터 다시 (연달아 눌러도 매번 떨리게)
    bowlBtn.classList.add("hit");
    // 소리 물결 3겹: 0.7초 간격으로 차례로 퍼짐 (숨 동그라미와 같은 중심)
    for (let i = 0; i < 3; i++) {
      const w = document.createElement("span");
      w.className = "wave";
      w.style.animationDelay = i * 0.7 + "s";
      stageWrap.appendChild(w);
      setTimeout(() => w.remove(), 5000 + i * 700);   // 다 퍼지면 지움
    }
    // 숨 동그라미가 한 번 환해짐
    circle.classList.remove("glow");
    void circle.offsetWidth;
    circle.classList.add("glow");
  }
  bowlBtn.addEventListener("click", () => ring());
  // PC: 스페이스바로 그릇 울리기 (버튼에 포커스가 있을 땐 그 버튼이 눌리니까 건너뜀)
  document.addEventListener("keydown", e => {
    if (e.code === "Space" && e.target === document.body) { e.preventDefault(); ring(); }
  });

  // 3) 고르기: 길이 · 그릇 소리 · 호흡 방법
  let minutes = 3;
  lenBtns.forEach(b => b.addEventListener("click", () => {
    minutes = Number(b.dataset.min);
    lenBtns.forEach(x => x.classList.toggle("on", x === b));
  }));
  bowlOpts.forEach(b => b.addEventListener("click", () => {
    bowlKind = Number(b.dataset.bowl);
    bowlOpts.forEach(x => x.classList.toggle("on", x === b));
    ring();                             // 고르면 바로 미리 듣기
  }));
  // 호흡 방법: [안내 글, 초, 동그라미 크기] 순서대로 되풀이
  const PATTERNS = {
    calm:  [["들이쉬어요", 4, 1], ["내쉬어요", 6, .55]],
    sleep: [["들이쉬어요", 4, 1], ["멈춰요", 7, 1], ["내쉬어요", 8, .55]],
    box:   [["들이쉬어요", 4, 1], ["멈춰요", 4, 1], ["내쉬어요", 4, .55], ["멈춰요", 4, .55]],
  };
  const TIPS = {                        // 숨 쉬는 동안 아래 작은 글씨로 보여 줄 도움말 (짧고 쉽게)
    "들이쉬어요": "코로 천천히",
    "멈춰요": "숨을 잠깐 참아요",
    "내쉬어요": "후~ 길게",
  };
  let pat = "calm";
  patOpts.forEach(b => b.addEventListener("click", () => {
    pat = b.dataset.pat;
    patOpts.forEach(x => x.classList.toggle("on", x === b));
  }));

  // 4) 안내 진행
  //   timers: 지금 걸어 둔 예약들 (그만하기를 누르면 한 번에 취소)
  const LISTEN = 9;                     // 울리고 나서 듣는 시간(초)
  let running = false, timers = [], tick = null;
  let step = 0, cycles = 0, left = 0, endAt = 0;
  let startedAt = 0, totalMs = 0, barLoop = 0;   // 진행 막대용: 시작한 때, 전체 길이, 그리기 예약 번호
  let lastBell = 0;                     // 마지막으로 작은 울림을 낸 때
  let stage = "idle";                   // 지금 단계: "idle" 쉬는 중 / "listen" 듣기 / "breath" 숨 쉬기 / "closing" 마지막 소리

  function later(sec, fn) { timers.push(setTimeout(fn, sec * 1000)); }
  function clearAll() { timers.forEach(clearTimeout); timers = []; clearInterval(tick); tick = null; }
  function say(big, small) { phaseEl.textContent = big; detailEl.textContent = small; }
  function setCircle(scale, sec) {
    circle.style.transitionDuration = sec + "s";
    circle.style.transform = "scale(" + scale + ")";
  }
  function lock(on) {
    stageWrap.classList.toggle("on", on);   // 하는 중에만 숨 동그라미를 또렷하게                   // 하는 중에는 길이·호흡 방법을 못 바꾸게
    [...lenBtns, ...patOpts].forEach(b => (b.disabled = on));
  }

  function start() {
    unlockSound();
    running = true; cycles = 0;
    startedAt = Date.now();
    totalMs = minutes * 60000;
    showProgress(true);
    startBtn.textContent = "그만하기";
    startBtn.classList.replace("main", "stop");
    lock(true);
    // ① 울리기 + 듣기
    stage = "listen";
    say("소리를 들어요", "소리가 사라질 때까지");
    countEl.textContent = "";
    ring();
    setCircle(.8, LISTEN);              // 소리가 퍼지듯 동그라미가 천천히 커짐
    later(LISTEN, () => {
      // ② 숨 쉬기 시작
      stage = "breath";
      lastBell = Date.now();            // 방금 시작 울림이 났으니 1분 뒤부터
      // 숨 쉬기는 "전체 시간 − 마지막 소리 시간"까지 → 마지막 소리까지 합쳐 정한 시간(예: 3분)에 맞게 끝남
      endAt = minutes ? startedAt + totalMs - LISTEN * 1000 : 0;
      step = 0;
      breathStep();
      tick = setInterval(onTick, 1000);
    });
  }
  function breathStep() {
    const steps = PATTERNS[pat];
    if (step === 0) {                   // 한 바퀴의 처음(들숨)에서: 시간이 다 됐으면 마무리로
      if (endAt && Date.now() >= endAt) return closing();
      cycles++;
      // 1분에 한 번만, 들숨이 시작될 때 작은 그릇을 작게 울림 (숨마다 울리면 너무 잦아서 방해됨)
      if (breathBell.checked && Date.now() - lastBell >= 60000) { playBowl(2, 0.3); lastBell = Date.now(); }
    }
    const [label, sec, scale] = steps[step];
    say(label, TIPS[label]);
    setCircle(scale, sec);
    left = sec;
    showCount();
    step = (step + 1) % steps.length;
  }
  function onTick() {                   // 1초마다: 숫자를 줄이고, 0이 되면 다음 단계
    left--;
    if (left > 0) showCount();
    else breathStep();
  }
  function showCount() {                // 숨 초 세기 ("계속"일 때는 몇 번째 숨인지도)
    countEl.textContent = minutes ? String(left) : left + "   ·   " + cycles + "번째 숨";
  }
  // 진행 막대: 음악 플레이어처럼 0:00 ──●── 3:00. 화면이 그려질 때마다 조금씩 채움 (부드럽게)
  function clock(ms) {
    const s = Math.max(0, Math.floor(ms / 1000));
    return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
  }
  function drawBar() {
    const t = Date.now() - startedAt;
    barFill.style.width = Math.min(100, t / totalMs * 100) + "%";
    elapsedEl.textContent = clock(Math.min(t, totalMs));
    barLoop = requestAnimationFrame(drawBar);
  }
  function showProgress(on) {
    cancelAnimationFrame(barLoop);
    progress.hidden = !on || !minutes;  // "계속"은 끝이 없어서 막대 없음
    lengthsEl.hidden = on;              // 하는 중에는 길이 고르기 대신 막대
    if (on && minutes) { totalEl.textContent = clock(totalMs); drawBar(); }
  }
  // ③ 마무리: 한 번 더 울리고 소리가 사라질 때까지 머묾
  function closing() {
    clearAll();
    stage = "closing";
    say("마지막 소리예요", "소리가 사라질 때까지");
    countEl.textContent = "";
    ring();
    setCircle(.8, LISTEN);
    later(LISTEN, () => finish(true));
  }
  function finish(done) {
    clearAll();
    showProgress(false);
    running = false;
    startBtn.textContent = "다시 시작";
    startBtn.classList.replace("stop", "main");
    lock(false);
    setCircle(.6, 1.5);
    stage = "idle";
    say(done ? "잘했어요" : "잠깐 멈췄어요", cycles ? cycles + "번 숨 쉬었어요" : "언제든 다시 시작해요");
    countEl.textContent = "";
  }
  // 5) 위쪽 버튼: ? = 쓰는 법 창, ⚙ = 설정 창. 창 바깥(어두운 곳)을 누르거나 닫기를 누르면 닫힘
  document.getElementById("helpBtn").addEventListener("click", () => helpDlg.showModal());
  document.getElementById("setBtn").addEventListener("click", () => setDlg.showModal());
  [helpDlg, setDlg].forEach(d => {
    d.querySelector(".close").addEventListener("click", () => d.close());
    d.addEventListener("click", e => { if (e.target === d) d.close(); });   // 창 바깥 = 창 자체가 눌린 것
  });
  // 처음 온 사람에게만 쓰는 법을 한 번 저절로 보여 줌
  try {
    if (!localStorage.getItem("ullim-seen")) { helpDlg.showModal(); localStorage.setItem("ullim-seen", "1"); }
  } catch (e) {}

  startBtn.addEventListener("click", () => {
    if (!running) start();
    else if (stage === "closing") finish(true);                      // 마지막 소리 중이면 바로 끝
    else closing();                                                 // 숨 쉬는 중이면 마무리 울림으로
  });

  // 6) 앱으로 만들기
  //   ① 창고지기(서비스 워커) 등록 → 인터넷 없이도 열림. 진짜 인터넷 주소(https)에서만 작동
  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) {
    navigator.serviceWorker.register("sw.js").catch(() => {});   // 안 되는 곳이면 조용히 넘어감
  }
  //   ② 설치 버튼: 브라우저가 "설치할 수 있어요" 신호를 주면 버튼을 보여 주고, 누르면 설치 창을 띄움
  const installBtn = document.getElementById("installBtn");
  let installAsk = null;
  window.addEventListener("beforeinstallprompt", e => {
    e.preventDefault();                 // 브라우저가 알아서 띄우지 않게 하고, 우리 버튼으로
    installAsk = e;
    installBtn.hidden = false;
  });
  installBtn.addEventListener("click", async () => {
    if (!installAsk) return;
    installAsk.prompt();
    await installAsk.userChoice;
    installAsk = null;
    installBtn.hidden = true;
  });
  window.addEventListener("appinstalled", () => (installBtn.hidden = true));
}
