(() => {
  const { createClient } = supabase;
  const db = createClient(window.SUPABASE_URL, window.SUPABASE_PUBLISHABLE_KEY);
  const $ = id => document.getElementById(id);
  let stories = [], collections = [], playbackQueue = [], currentStoryIndex = -1;
  let isStoryPlaying = false, musicWanted = false;
  let sleepTimerEnd = 0, sleepTimerInterval = null;
  const show = (el, yes=true) => el.classList.toggle("hidden", !yes);
  const bgMusic = $("backgroundMusic"), storyPlayer = $("audioPlayer"), musicToggle = $("musicToggle");

  function updateMusicButton() {
    const playing = !bgMusic.paused;
    musicToggle.textContent = playing ? "♫ 背景音乐：开" : "♫ 背景音乐：关";
    musicToggle.setAttribute("aria-pressed", String(playing));
    musicToggle.classList.toggle("is-playing", playing);
    musicToggle.disabled = isStoryPlaying;
    if (isStoryPlaying) musicToggle.textContent = "♫ 故事播放中";
  }
  musicToggle.addEventListener("click", async () => {
    if (isStoryPlaying) return;
    if (!bgMusic.paused) { bgMusic.pause(); musicWanted = false; }
    else { musicWanted = true; try { await bgMusic.play(); } catch (e) { musicWanted = false; alert("背景音乐暂时无法播放。请确认已将 background-music.mp3 上传到网站仓库根目录。"); } }
    updateMusicButton();
  });
  bgMusic.addEventListener("play", updateMusicButton);
  bgMusic.addEventListener("pause", updateMusicButton);
  $("enterBtn").addEventListener("click", async () => { $("home").classList.add("hidden"); $("library").classList.remove("hidden"); await loadLibrary(); });
  $("backHome").addEventListener("click", () => { $("library").classList.add("hidden"); $("home").classList.remove("hidden"); storyPlayer.pause(); });
  $("backCollections").addEventListener("click", () => { show($("collectionDetail"), false); show($("collectionsSection")); });

  async function loadLibrary() {
    $("collectionGrid").innerHTML = ""; $("loadError").textContent = ""; show($("loadError"), false);
    const [storyResult, collectionResult] = await Promise.all([
      db.from("stories").select("id,title,description,duration,cover_path,audio_path,sort_order,created_at").eq("is_published", true).order("sort_order", {ascending:true}).order("created_at", {ascending:false}),
      db.from("story_collections").select("id,title,description,cover_path,sort_order").eq("is_published", true).order("sort_order", {ascending:true}).order("created_at", {ascending:true})
    ]);
    if (storyResult.error || collectionResult.error) { $("loadError").textContent = "暂时无法读取故事，请稍后再试。"; show($("loadError")); return; }
    stories = storyResult.data || []; collections = collectionResult.data || [];
    const {data: links, error: linkError} = await db.from("story_collection_items").select("collection_id,story_id,sort_order");
    if (linkError) { $("loadError").textContent = "暂时无法读取合集内容，请稍后再试。"; show($("loadError")); return; }
    const assigned = new Set((links || []).map(x => x.story_id));
    $("collectionCount").textContent = `${collections.length} 个合集`;
    show($("emptyHint"), collections.length === 0 && stories.length === 0);
    for (const c of collections) renderCollection(c, (links || []).filter(x => x.collection_id === c.id).length);
    const unassigned = stories.filter(s => !assigned.has(s.id));
    if (unassigned.length) {
      const fallback = {id:"__uncategorized__", title:"尚未归类", description:"还没有放进其他合集的故事", cover_path:null};
      renderCollection(fallback, unassigned.length);
    }
    if (!collections.length && stories.length) show($("emptyHint"), false);
    window.__storyCollectionLinks = links || [];
  }

  function renderCollection(c, count) {
    const card = document.createElement("article"); card.className = "collection-card";
    const cover = document.createElement("div"); cover.className = "collection-cover"; cover.textContent = "✧";
    if (c.cover_path) { const {data} = db.storage.from("covers").getPublicUrl(c.cover_path); const img = document.createElement("img"); img.src = data.publicUrl; img.alt = ""; cover.textContent = ""; cover.append(img); }
    const info = document.createElement("div"); info.className = "collection-info";
    const title = document.createElement("h4"); title.textContent = c.title;
    const desc = document.createElement("p"); desc.textContent = c.description || "一组值得慢慢听的故事。";
    const meta = document.createElement("span"); meta.className = "duration"; meta.textContent = `${count} 个故事`;
    info.append(title, desc, meta); card.append(cover, info);
    card.addEventListener("click", () => openCollection(c)); $("collectionGrid").append(card);
  }

  function openCollection(c) {
    show($("collectionsSection"), false); show($("collectionDetail"));
    $("selectedCollectionTitle").textContent = c.title;
    $("selectedCollectionDescription").textContent = c.description || "";
    let list;
    if (c.id === "__uncategorized__") {
      const assigned = new Set((window.__storyCollectionLinks || []).map(x => x.story_id));
      list = stories.filter(s => !assigned.has(s.id));
    } else {
      const order = (window.__storyCollectionLinks || []).filter(x => x.collection_id === c.id).sort((a,b) => a.sort_order - b.sort_order);
      list = order.map(x => stories.find(s => s.id === x.story_id)).filter(Boolean);
    }
    $("storyGrid").innerHTML = ""; $("storyCount").textContent = `${list.length} 个故事`;
    show($("emptyCollectionHint"), list.length === 0);
    playbackQueue = list; list.forEach(s => renderStory(s));
  }

  async function signedUrl(path, bucket) {
    if (!path) return null;
    const {data,error} = await db.storage.from(bucket).createSignedUrl(path, 60*60);
    if (error) throw error; return data.signedUrl;
  }
  function renderStory(s) {
    const card = document.createElement("article"); card.className = "story-card";
    const cover = document.createElement("div"); cover.className = "story-cover"; cover.textContent = "✧";
    if (s.cover_path) { const {data} = db.storage.from("covers").getPublicUrl(s.cover_path); const img = document.createElement("img"); img.src = data.publicUrl; img.alt = ""; cover.textContent = ""; cover.append(img); }
    const info = document.createElement("div"); info.className = "story-info";
    const title = document.createElement("h4"); title.textContent = s.title;
    const desc = document.createElement("p"); desc.textContent = s.description || "今晚，听一个小小的故事。";
    const duration = document.createElement("span"); duration.className = "duration"; duration.textContent = s.duration || "一段睡前时光";
    info.append(title, desc, duration); card.append(cover, info); card.addEventListener("click", () => playStory(s)); $("storyGrid").append(card);
  }
  async function playStory(s) {
    currentStoryIndex = playbackQueue.findIndex(item => item.id === s.id); isStoryPlaying = true; bgMusic.pause(); updateMusicButton();
    $("playerTitle").textContent = s.title; $("playerDescription").textContent = s.description || "";
    $("playerCover").textContent = "✧"; $("audioError").textContent = ""; show($("audioError"), false);
    if (s.cover_path) { const {data} = db.storage.from("covers").getPublicUrl(s.cover_path); $("playerCover").innerHTML = `<img src="${data.publicUrl}" alt="">`; }
    try { const url = await signedUrl(s.audio_path, "story-audio"); storyPlayer.src = url; $("playerDialog").showModal(); await storyPlayer.play(); }
    catch(e) { isStoryPlaying = false; updateMusicButton(); $("audioError").textContent = "音频暂时无法播放，请稍后再试。"; show($("audioError")); $("playerDialog").showModal(); }
  }
  storyPlayer.addEventListener("ended", async () => {
    if (sleepTimerEnd && Date.now() >= sleepTimerEnd) { stopForSleepTimer(); return; }
    if (currentStoryIndex >= 0 && currentStoryIndex < playbackQueue.length - 1) await playStory(playbackQueue[currentStoryIndex + 1]);
    else { isStoryPlaying = false; currentStoryIndex = -1; updateMusicButton(); }
  });
  storyPlayer.addEventListener("pause", () => { if (!storyPlayer.ended && storyPlayer.src && storyPlayer.paused) { isStoryPlaying = false; updateMusicButton(); } });
  $("birthdayPlay").addEventListener("click", async () => {
    isStoryPlaying = true; currentStoryIndex = -1; playbackQueue = []; bgMusic.pause(); updateMusicButton();
    $("playerTitle").textContent = "给你的生日惊喜"; $("playerDescription").textContent = "只属于你的特别留言。";
    $("playerCover").textContent = "✦"; $("audioError").textContent = ""; show($("audioError"), false);
    try { const url = await signedUrl("birthday-message.mp3", "birthday-audio"); storyPlayer.src = url; $("playerDialog").showModal(); await storyPlayer.play(); }
    catch(e) { isStoryPlaying = false; updateMusicButton(); $("audioError").textContent = "这份惊喜还没有准备好，等生日那天再来听吧。"; show($("audioError")); $("playerDialog").showModal(); }
  });
  function renderSleepTimer() {
    const active = sleepTimerEnd > 0;
    $("timerStatus").textContent = active ? "正在倒计时" : "未设置";
    $("cancelTimer").disabled = !active;
    if (!active) { $("timerCountdown").textContent = "--:--"; return; }
    const remaining = Math.max(0, Math.ceil((sleepTimerEnd - Date.now()) / 1000));
    const minutes = String(Math.floor(remaining / 60)).padStart(2, "0");
    const seconds = String(remaining % 60).padStart(2, "0");
    $("timerCountdown").textContent = `${minutes}:${seconds}`;
  }
  function clearSleepTimer() {
    sleepTimerEnd = 0;
    if (sleepTimerInterval) clearInterval(sleepTimerInterval);
    sleepTimerInterval = null;
    renderSleepTimer();
  }
  function stopForSleepTimer() {
    clearSleepTimer();
    storyPlayer.pause();
    bgMusic.pause(); musicWanted = false;
    currentStoryIndex = -1; playbackQueue = []; isStoryPlaying = false;
    updateMusicButton();
    $("timerStatus").textContent = "已结束，晚安 ♡";
  }
  function startSleepTimer(minutes) {
    if (!Number.isInteger(minutes) || minutes < 1 || minutes > 180) {
      alert("请输入 1 到 180 之间的整数分钟。"); return;
    }
    sleepTimerEnd = Date.now() + minutes * 60 * 1000;
    if (sleepTimerInterval) clearInterval(sleepTimerInterval);
    renderSleepTimer();
    sleepTimerInterval = setInterval(() => {
      if (Date.now() >= sleepTimerEnd) stopForSleepTimer();
      else renderSleepTimer();
    }, 1000);
  }
  document.querySelectorAll(".timer-preset").forEach(button => {
    button.addEventListener("click", () => startSleepTimer(Number(button.dataset.minutes)));
  });
  $("customTimerForm").addEventListener("submit", event => {
    event.preventDefault();
    const value = Number($("customTimerMinutes").value);
    if (!Number.isInteger(value) || value < 1 || value > 180) {
      alert("请输入 1 到 180 之间的整数分钟。"); return;
    }
    startSleepTimer(value);
    $("customTimerMinutes").value = "";
  });
  $("cancelTimer").addEventListener("click", clearSleepTimer);
  function closePlayer() { storyPlayer.pause(); storyPlayer.removeAttribute("src"); storyPlayer.load(); isStoryPlaying = false; currentStoryIndex = -1; clearSleepTimer(); $("playerDialog").close(); updateMusicButton(); }
  $("closePlayer").addEventListener("click", closePlayer);
  $("playerDialog").addEventListener("click", e => { if (e.target === $("playerDialog")) closePlayer(); });
})();
