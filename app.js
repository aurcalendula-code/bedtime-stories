(() => {
  const { createClient } = supabase;
  const db = createClient(window.SUPABASE_URL, window.SUPABASE_PUBLISHABLE_KEY);
  const $ = id => document.getElementById(id);
  let stories = [];
  const show = (el, yes=true) => el.classList.toggle("hidden", !yes);
  $("enterBtn").addEventListener("click", async () => {
    $("home").classList.add("hidden"); $("library").classList.remove("hidden");
    await loadStories();
  });
  $("backHome").addEventListener("click", () => {
    $("library").classList.add("hidden"); $("home").classList.remove("hidden");
    $("audioPlayer").pause();
  });
  async function loadStories(){
    $("storyGrid").innerHTML=""; $("loadError").textContent=""; show($("loadError"),false);
    const {data,error}=await db.from("stories").select("id,title,description,duration,cover_path,audio_path,sort_order")
      .eq("is_published",true).order("sort_order",{ascending:true}).order("created_at",{ascending:false});
    if(error){$("loadError").textContent="暂时无法读取故事，请稍后再试。";show($("loadError"));return;}
    stories=data||[]; $("storyCount").textContent=`${stories.length} 个故事`;
    show($("emptyHint"),stories.length===0);
    for(const story of stories) renderStory(story);
  }
  async function signedUrl(path,bucket){
    if(!path)return null;
    const {data,error}=await db.storage.from(bucket).createSignedUrl(path,60*60);
    if(error)throw error; return data.signedUrl;
  }
  async function renderStory(s){
    const card=document.createElement("article");card.className="story-card";
    const cover=document.createElement("div");cover.className="story-cover";cover.textContent="✧";
    if(s.cover_path){try{const {data}=db.storage.from("covers").getPublicUrl(s.cover_path);const img=document.createElement("img");img.src=data.publicUrl;img.alt="";cover.textContent="";cover.append(img)}catch(e){}}
    const info=document.createElement("div");info.className="story-info";
    const title=document.createElement("h4");title.textContent=s.title;
    const desc=document.createElement("p");desc.textContent=s.description||"今晚，听一个小小的故事。";
    const duration=document.createElement("span");duration.className="duration";duration.textContent=s.duration||"一段睡前时光";
    info.append(title,desc,duration);card.append(cover,info);
    card.addEventListener("click",()=>playStory(s));$("storyGrid").append(card);
  }
  async function playStory(s){
    $("playerTitle").textContent=s.title;$("playerDescription").textContent=s.description||"";
    $("playerCover").textContent="✧";$("audioError").textContent="";show($("audioError"),false);
    if(s.cover_path){try{const {data}=db.storage.from("covers").getPublicUrl(s.cover_path);$("playerCover").innerHTML=`<img src="${data.publicUrl}" alt="">`}catch(e){}}
    try{
      const url=await signedUrl(s.audio_path,"story-audio");
      $("audioPlayer").src=url;$("playerDialog").showModal();await $("audioPlayer").play().catch(()=>{});
    }catch(e){$("audioError").textContent="音频暂时无法播放，请稍后再试。";show($("audioError"));$("playerDialog").showModal();}
  }
  $("birthdayPlay").addEventListener("click",async()=>{
    $("playerTitle").textContent="给你的生日惊喜";$("playerDescription").textContent="只属于你的特别留言。";
    $("playerCover").textContent="✦";$("audioError").textContent="";show($("audioError"),false);
    try{const url=await signedUrl("birthday-message.mp3","birthday-audio");$("audioPlayer").src=url;$("playerDialog").showModal();}
    catch(e){$("audioError").textContent="这份惊喜还没有准备好，等生日那天再来听吧。";show($("audioError"));$("playerDialog").showModal();}
  });
  $("closePlayer").addEventListener("click",()=>{$("audioPlayer").pause();$("playerDialog").close()});
})();