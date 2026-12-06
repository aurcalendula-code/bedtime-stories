(() => {
  const { createClient }=supabase;
  const db=createClient(window.SUPABASE_URL,window.SUPABASE_PUBLISHABLE_KEY);
  const $=id=>document.getElementById(id), show=(el,yes=true)=>el.classList.toggle("hidden",!yes);
  let currentUser=null;
  const msg=(id,text,ok=false)=>{const el=$(id);el.textContent=text;el.className="form-message "+(ok?"success":"");};
  const safeName=name=>name.normalize("NFKD").replace(/[^a-zA-Z0-9._-]+/g,"-").replace(/^-+|-+$/g,"").slice(0,70)||"upload";
  async function upload(bucket,file){
    const path=`${crypto.randomUUID()}-${safeName(file.name)}`;
    const {error}=await db.storage.from(bucket).upload(path,file,{upsert:false,contentType:file.type||undefined});
    if(error)throw error;return path;
  }
  async function removeFile(bucket,path){if(path)await db.storage.from(bucket).remove([path]);}
  async function refresh(){
    const {data,error}=await db.from("stories").select("*").order("sort_order",{ascending:true}).order("created_at",{ascending:false});
    if(error){msg("storyMessage","读取故事失败："+error.message);return;}
    $("adminStories").innerHTML="";
    (data||[]).forEach((s,index)=>{
      const row=document.createElement("div");row.className="admin-story-row";
      const details=document.createElement("div");const title=document.createElement("strong");title.textContent=s.title;
      const meta=document.createElement("small");meta.textContent=(s.is_published?"已发布":"未发布")+" · "+(s.duration||"未填写时长");
      details.append(title,meta);
      const actions=document.createElement("div");actions.className="row-actions";
      const edit=document.createElement("button");edit.className="quiet-button";edit.textContent="编辑";edit.onclick=()=>editStory(s);
      const up=document.createElement("button");up.className="quiet-button";up.textContent="↑";up.title="上移";up.disabled=index===0;up.onclick=()=>moveStory(data,index,-1);
      const down=document.createElement("button");down.className="quiet-button";down.textContent="↓";down.title="下移";down.disabled=index===data.length-1;down.onclick=()=>moveStory(data,index,1);
      const del=document.createElement("button");del.className="danger-button";del.textContent="删除";del.onclick=()=>deleteStory(s);
      actions.append(up,down,edit,del);row.append(details,actions);$("adminStories").append(row);
    });
    if(!data?.length){const p=document.createElement("p");p.className="muted";p.textContent="还没有故事，录好第一段后就可以上传啦。";$("adminStories").append(p);}
    renderStoryChoices(data||[]);
    await refreshCollections();
  }
  function renderStoryChoices(stories){
    const wrap=$("collectionStoryChoices");wrap.innerHTML="";
    if(!stories.length){const p=document.createElement("p");p.className="muted";p.textContent="请先添加故事。";wrap.append(p);return;}
    stories.forEach(story=>{
      const label=document.createElement("label");label.className="choice-item";
      const cb=document.createElement("input");cb.type="checkbox";cb.value=story.id;cb.name="collectionStory";
      const title=document.createElement("span");title.textContent=story.title+(story.is_published?"":"（未发布）");
      label.append(cb,title);wrap.append(label);
    });
  }
  async function refreshCollections(){
    const {data,error}=await db.from("story_collections").select("*").order("sort_order",{ascending:true}).order("created_at",{ascending:true});
    if(error){msg("collectionMessage","读取合集失败："+error.message);return;}
    const wrap=$("adminCollections");wrap.innerHTML="";
    for(const [index,c] of (data||[]).entries()){
      const row=document.createElement("div");row.className="admin-story-row";
      const details=document.createElement("div");const title=document.createElement("strong");title.textContent=c.title;
      const meta=document.createElement("small");meta.textContent=c.is_published?"已发布到主页":"未发布";details.append(title,meta);
      const actions=document.createElement("div");actions.className="row-actions";
      const edit=document.createElement("button");edit.className="quiet-button";edit.textContent="编辑";edit.onclick=()=>editCollection(c);
      const up=document.createElement("button");up.className="quiet-button";up.textContent="↑";up.disabled=index===0;up.onclick=()=>moveCollection(data,index,-1);
      const down=document.createElement("button");down.className="quiet-button";down.textContent="↓";down.disabled=index===data.length-1;down.onclick=()=>moveCollection(data,index,1);
      const del=document.createElement("button");del.className="danger-button";del.textContent="删除";del.onclick=()=>deleteCollection(c);
      actions.append(up,down,edit,del);row.append(details,actions);wrap.append(row);
    }
    if(!data?.length){const p=document.createElement("p");p.className="muted";p.textContent="还没有合集，创建第一个吧。";wrap.append(p);}
  }
  async function editCollection(c){
    $("collectionId").value=c.id;$("collectionTitle").value=c.title;$("collectionDescription").value=c.description||"";$("collectionPublished").checked=c.is_published;
    const {data,error}=await db.from("story_collection_items").select("story_id").eq("collection_id",c.id);
    if(error){msg("collectionMessage","读取合集故事失败："+error.message);return;}
    const ids=new Set((data||[]).map(x=>x.story_id));
    document.querySelectorAll('input[name="collectionStory"]').forEach(cb=>cb.checked=ids.has(cb.value));
    $("saveCollectionBtn").textContent="保存合集修改";show($("cancelCollectionEdit"));
    $("collectionsPanel").scrollIntoView({behavior:"smooth",block:"start"});
  }
  function resetCollectionForm(){$("collectionForm").reset();$("collectionId").value="";$("collectionPublished").checked=true;$("saveCollectionBtn").textContent="保存合集";show($("cancelCollectionEdit"),false);}
  async function moveCollection(data,index,delta){
    const a=data[index],b=data[index+delta];
    const r1=await db.from("story_collections").update({sort_order:b.sort_order}).eq("id",a.id);
    const r2=await db.from("story_collections").update({sort_order:a.sort_order}).eq("id",b.id);
    if(r1.error||r2.error){msg("collectionMessage","调整合集顺序失败。");return;}await refreshCollections();
  }
  async function deleteCollection(c){
    if(!confirm(`确定删除合集「${c.title}」吗？其中的故事不会被删除。`))return;
    const {error}=await db.from("story_collections").delete().eq("id",c.id);
    if(error){msg("collectionMessage","删除失败："+error.message);return;}
    if(c.cover_path)await removeFile("covers",c.cover_path);
    msg("collectionMessage","合集已删除，故事本身仍会保留。",true);await refreshCollections();
  }
  $("collectionForm").addEventListener("submit",async e=>{
    e.preventDefault();msg("collectionMessage","正在保存合集…");
    const id=$("collectionId").value||null;
    try{
      let oldCover=null;
      if(id){const old=await db.from("story_collections").select("cover_path,sort_order").eq("id",id).single();if(old.error)throw old.error;oldCover=old.data.cover_path;}
      let coverPath=oldCover;
      if($("collectionCover").files[0])coverPath=await upload("covers",$("collectionCover").files[0]);
      const payload={title:$("collectionTitle").value.trim(),description:$("collectionDescription").value.trim(),cover_path:coverPath,is_published:$("collectionPublished").checked,updated_at:new Date().toISOString()};
      let result;
      if(id)result=await db.from("story_collections").update(payload).eq("id",id).select("id").single();
      else {const {count}=await db.from("story_collections").select("*",{count:"exact",head:true});payload.sort_order=count||0;result=await db.from("story_collections").insert(payload).select("id").single();}
      if(result.error)throw result.error;
      const collectionId=result.data.id;
      const del=await db.from("story_collection_items").delete().eq("collection_id",collectionId);if(del.error)throw del.error;
      const selected=[...document.querySelectorAll('input[name="collectionStory"]:checked')].map((cb,index)=>({collection_id:collectionId,story_id:cb.value,sort_order:index}));
      if(selected.length){const ins=await db.from("story_collection_items").insert(selected);if(ins.error)throw ins.error;}
      if($("collectionCover").files[0]&&oldCover)await removeFile("covers",oldCover);
      resetCollectionForm();msg("collectionMessage","合集保存成功！",true);await refreshCollections();
    }catch(err){msg("collectionMessage","保存失败："+(err.message||"请检查权限或文件大小"));}
  });
  $("cancelCollectionEdit").addEventListener("click",resetCollectionForm);
  function editStory(s){
    $("storyId").value=s.id;$("storyName").value=s.title;$("storyDescription").value=s.description||"";
    $("storyDuration").value=s.duration||"";$("storyPublished").checked=s.is_published;
    $("formTitle").textContent="编辑故事";$("saveStoryBtn").textContent="保存修改";show($("cancelEditBtn"));
    window.scrollTo({top:0,behavior:"smooth"});
  }
  function resetForm(){$("storyForm").reset();$("storyId").value="";$("storyPublished").checked=true;$("formTitle").textContent="添加一个新故事";$("saveStoryBtn").textContent="保存故事";show($("cancelEditBtn"),false);}
  async function moveStory(data,index,delta){
    const a=data[index],b=data[index+delta];const ao=a.sort_order,bo=b.sort_order;
    const r1=await db.from("stories").update({sort_order:bo}).eq("id",a.id);
    const r2=await db.from("stories").update({sort_order:ao}).eq("id",b.id);
    if(r1.error||r2.error){msg("storyMessage","调整顺序失败。");return;}await refresh();
  }
  async function deleteStory(s){
    if(!confirm(`确定删除「${s.title}」吗？此操作无法撤销。`))return;
    const {error}=await db.from("stories").delete().eq("id",s.id);
    if(error){msg("storyMessage","删除失败："+error.message);return;}
    await removeFile("covers",s.cover_path);await removeFile("story-audio",s.audio_path);
    msg("storyMessage","故事已删除。",true);await refresh();
  }
  $("loginForm").addEventListener("submit",async e=>{
    e.preventDefault();msg("loginMessage","正在登录…");
    const {data,error}=await db.auth.signInWithPassword({email:$("email").value,password:$("password").value});
    if(error){msg("loginMessage","登录失败，请检查邮箱和密码。");return;}
    currentUser=data.user;show($("loginPanel"),false);show($("dashboard"));await refresh();
  });
  $("logoutBtn").addEventListener("click",async()=>{await db.auth.signOut();currentUser=null;show($("dashboard"),false);show($("loginPanel"));});
  $("cancelEditBtn").addEventListener("click",resetForm);
  $("storyForm").addEventListener("submit",async e=>{
    e.preventDefault();msg("storyMessage","正在保存…");
    const id=$("storyId").value||null;
    try{
      let coverPath=null,audioPath=null;
      if(id){const old=await db.from("stories").select("cover_path,audio_path").eq("id",id).single();if(old.error)throw old.error;coverPath=old.data.cover_path;audioPath=old.data.audio_path;}
      if($("storyCover").files[0]){const old=coverPath;coverPath=await upload("covers",$("storyCover").files[0]);if(old)await removeFile("covers",old);}
      if($("storyAudio").files[0]){const old=audioPath;audioPath=await upload("story-audio",$("storyAudio").files[0]);if(old)await removeFile("story-audio",old);}
      const payload={title:$("storyName").value.trim(),description:$("storyDescription").value.trim(),duration:$("storyDuration").value.trim(),cover_path:coverPath,audio_path:audioPath,is_published:$("storyPublished").checked,updated_at:new Date().toISOString()};
      let result;
      if(id)result=await db.from("stories").update(payload).eq("id",id);
      else {const {count}=await db.from("stories").select("*",{count:"exact",head:true});payload.sort_order=count||0;result=await db.from("stories").insert(payload);}
      if(result.error)throw result.error;
      resetForm();msg("storyMessage","保存成功！",true);await refresh();
    }catch(err){msg("storyMessage","保存失败："+(err.message||"请检查文件大小和存储权限"));}
  });
  $("saveBirthdayBtn").addEventListener("click",async()=>{
    const file=$("birthdayFile").files[0];if(!file){msg("birthdayMessage","请先选择一段音频。");return;}
    try{
      const path="birthday-message.mp3";
      const {error}=await db.storage.from("birthday-audio").upload(path,file,{upsert:true,contentType:file.type||"audio/mpeg"});
      if(error)throw error;msg("birthdayMessage","生日祝福已上传！",true);$("birthdayFile").value="";
    }catch(err){msg("birthdayMessage","上传失败："+err.message);}
  });
  (async()=>{
    const {data}=await db.auth.getSession();
    if(data.session){currentUser=data.session.user;show($("loginPanel"),false);show($("dashboard"));await refresh();}
  })();
})();