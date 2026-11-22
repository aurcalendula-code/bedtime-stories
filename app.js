const seedStories = [];
let stories = JSON.parse(localStorage.getItem("bedtimeStories") || "null") || seedStories;
let birthdayAudio = localStorage.getItem("birthdayAudio") || "";
const $ = id => document.getElementById(id);
const save = () => localStorage.setItem("bedtimeStories", JSON.stringify(stories));
function showLibrary(){ $("home").classList.add("hidden"); $("library").classList.remove("hidden"); renderStories(); }
$("enterBtn").addEventListener("click", showLibrary);
$("backHome").addEventListener("click", () => { $("library").classList.add("hidden"); $("home").classList.remove("hidden"); });
function renderStories(){
  $("storyCount").textContent = `${stories.length} 个故事`;
  $("emptyHint").classList.toggle("hidden", stories.length > 0);
  $("storyGrid").innerHTML = "";
  stories.forEach((s,i)=>{
    const card=document.createElement("article"); card.className="story-card";
    const cover=document.createElement("div"); cover.className="story-cover";
    if(s.cover){const img=document.createElement("img");img.src=s.cover;cover.append(img)}else cover.textContent="✧";
    const info=document.createElement("div");info.className="story-info";
    const title=document.createElement("h4");title.textContent=s.title;
    const desc=document.createElement("p");desc.textContent=s.description||"今晚，听一个小小的故事。";
    const duration=document.createElement("span");duration.className="duration";duration.textContent=s.duration||"一段睡前时光";
    info.append(title,desc,duration);card.append(cover,info);card.addEventListener("click",()=>openStory(s));$("storyGrid").append(card);
  });
}
function openStory(s){
  $("playerCover").innerHTML="";
  if(s.cover){const img=document.createElement("img");img.src=s.cover;$("playerCover").append(img)}else $("playerCover").textContent="✧";
  $("playerTitle").textContent=s.title;$("playerDescription").textContent=s.description||"";
  $("audioPlayer").src=s.audio||"";$("playerDialog").showModal();
}
$("closePlayer").addEventListener("click",()=>$("playerDialog").close());
$("birthdayPlay").addEventListener("click",()=>{
  if(!birthdayAudio){alert("这份生日惊喜还没有放进来。");return}
  openStory({title:"给你的生日惊喜",description:"只属于你的特别留言。",audio:birthdayAudio});
});
renderStories();

/* Prototype-only admin tools: open the page with ?admin=1.
   Data is stored in this browser only; Supabase will replace this in the live version. */
if(new URLSearchParams(location.search).has("admin")){
  const panel=document.createElement("section");panel.style.cssText="max-width:760px;margin:20px auto;padding:24px;background:#fff;border:1px solid #eadfd3;border-radius:16px";
  panel.innerHTML=`<h2 style="font-family:Georgia">Prototype admin</h2>
  <p style="font-size:13px;color:#88796e">仅用于本地原型测试。当前数据保存在此浏览器，正式版会接入私人登录和云端存储。</p>
  <form id="storyForm" style="display:grid;gap:10px">
    <input name="title" placeholder="故事标题" required>
    <textarea name="description" placeholder="一句话简介"></textarea>
    <input name="duration" placeholder="时长，例如 6 min">
    <label>封面图片 <input name="cover" type="file" accept="image/*"></label>
    <label>故事音频 <input name="audio" type="file" accept="audio/*"></label>
    <button>添加故事</button>
  </form>
  <hr><label>生日祝福音频 <input id="birthdayUpload" type="file" accept="audio/*"></label>
  <div id="adminList"></div>`;
  document.body.append(panel);
  const toDataURL=file=>new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=reject;r.readAsDataURL(file)});
  $("storyForm").addEventListener("submit",async e=>{
    e.preventDefault();const f=e.target;
    const cover=f.cover.files[0]?await toDataURL(f.cover.files[0]):"";
    const audio=f.audio.files[0]?await toDataURL(f.audio.files[0]):"";
    stories.unshift({title:f.title.value,description:f.description.value,duration:f.duration.value,cover,audio});
    try{save();renderStories();f.reset();renderAdmin()}catch(err){alert("文件可能太大，浏览器本地存储容量不足。正式版云端上传会解决这个问题。")}
  });
  $("birthdayUpload").addEventListener("change",async e=>{if(e.target.files[0]){birthdayAudio=await toDataURL(e.target.files[0]);try{localStorage.setItem("birthdayAudio",birthdayAudio);alert("生日音频已保存到本地原型。")}catch(err){alert("文件太大，请在正式版上传。")}}});
  function renderAdmin(){
    $("adminList").innerHTML="<h3>已添加的故事</h3>";
    stories.forEach((s,i)=>{const row=document.createElement("p");row.textContent=s.title+" ";const del=document.createElement("button");del.textContent="删除";del.onclick=()=>{stories.splice(i,1);save();renderStories();renderAdmin()};row.append(del);$("adminList").append(row)});
  }renderAdmin();
}
