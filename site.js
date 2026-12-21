"use strict";

const $ = selector => document.querySelector(selector);
const yen = n => n.toLocaleString("ja-JP") + "円";
const {priceList,finishes,states}=JSON.parse($("#quote-rates").textContent);
const galleries = {
  rim:{part:"bike-unknown", views:["ホイールの正面","リムとスポーク","2本を並べた状態"]},
  bridge:{part:"bridge", views:["トップブリッジの正面","斜めから見た形状","ステムとトップブリッジ"]},
  bracket:{part:"bracket", views:["ブラケットの全体","側面と取付穴","正面から見た形状"]},
  "three-spoke":{part:"bike-unknown", views:["ホイールの全体","2本のスポーク形状","リムの接写"]},
  stand:{part:"stand", views:["スタンドの全体","踏み込みレバーと脚部"]},
  exhaust:{part:"exhaust", views:["パイプの全体","管の開口部","反対側から見た形状"]}
};
const menu = $(".menu-toggle");
const navigation = $("#navigation");
function setMenu(open) {
  menu.setAttribute("aria-expanded",String(open));
  navigation.classList.toggle("open",open);
}
menu.addEventListener("click",()=>setMenu(menu.getAttribute("aria-expanded")!=="true"));
navigation.addEventListener("click",()=>setMenu(false));
document.addEventListener("click",e=>{if(!e.target.closest(".header")) setMenu(false);});
document.addEventListener("keydown",e=>{
  if(e.key==="Escape" && menu.getAttribute("aria-expanded")==="true"){setMenu(false);menu.focus();}
});
matchMedia("(max-width:760px)").addEventListener("change",()=>setMenu(false));

const cards = [...document.querySelectorAll(".case")];
$(".filters").hidden=false;
$(".filters").addEventListener("click",e=>{
  const choice=e.target.closest("button[data-filter]");
  if(!choice) return;
  for(const tab of $(".filters").querySelectorAll("button"))
    tab.setAttribute("aria-pressed",String(tab===choice));
  for(const card of cards)
    card.hidden=choice.dataset.filter!=="all" && choice.dataset.filter!==card.dataset.category;
  $("#filter-status").textContent=cards.filter(c=>!c.hidden).length+"件の施工事例";
});
const dialog=$("#gallery");
let activeCase=null;
let photoIndex=0;
function showPhoto(index){
  const id=activeCase.dataset.id;
  const views=galleries[id].views;
  photoIndex=(index+views.length)%views.length;
  const file="images/"+id+"-"+(photoIndex+1)+".webp";
  $("#gallery-photo").src=globalThis.embeddedGallery?.[file] ?? file;
  $("#gallery-photo").alt=$("#gallery-title").textContent+"。"+views[photoIndex];
  $("#gallery-count").textContent=(photoIndex+1)+" / "+views.length+"　"+views[photoIndex];
}
for(const card of cards) card.addEventListener("click",e=>{
  if(e.ctrlKey || e.metaKey || e.shiftKey || !dialog.showModal) return;
  e.preventDefault(); activeCase=card;
  $("#gallery-title").textContent=card.querySelector("span").firstChild.textContent.trim();
  showPhoto(0); dialog.showModal();
});
$("#close-gallery").addEventListener("click",()=>dialog.close());
dialog.addEventListener("click",e=>{
  if(e.target!==dialog) return;
  const r=dialog.getBoundingClientRect();
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom) dialog.close();
});
$("#prev-photo").addEventListener("click",()=>showPhoto(photoIndex-1));
$("#next-photo").addEventListener("click",()=>showPhoto(photoIndex+1));
dialog.addEventListener("keydown",e=>{
  if(e.key==="ArrowRight") showPhoto(photoIndex+1);
  if(e.key==="ArrowLeft") showPhoto(photoIndex-1);
});

const items=$("#estimate-items");
function field(labelText,control,wide=false){
  const label=document.createElement("label");
  label.textContent=labelText;
  if(wide) label.className="wide";
  label.append(control);
  return label;
}
function selectInput(name,choices,selected){
  const select=document.createElement("select");select.name=name;
  for(const choice of choices) select.add(new Option(choice.label,choice.id));
  select.value=selected;
  return select;
}
function addItem(part="bike-large"){
  const item=document.createElement("div");item.className="estimate-item";
  item.innerHTML='<div class="item-head"><h3></h3><button class="remove" type="button">削除</button></div><div class="item-fields"></div><dl class="item-costs"><div><dt>基本料金（1点）</dt><dd data-cost="base"></dd></div><div><dt>色・仕上げ加算（1点）</dt><dd data-cost="finish"></dd></div><div><dt>下地処理</dt><dd data-cost="prep"></dd></div><div class="item-subtotal"><dt></dt><dd data-cost="subtotal"></dd></div></dl>';
  const quantity=document.createElement("input");
  Object.assign(quantity,{name:"qty",type:"number",min:"1",max:"99",step:"1",required:true,value:"1",inputMode:"numeric"});
  const partSelect=selectInput("part",priceList,part);
  for(const [i,option] of [...partSelect.options].entries()){
    const choice=priceList[i];
    option.textContent=choice.label+"　"+(choice.base===null?"個別見積り":yen(choice.base)+"〜");
  }
  const name=document.createElement("input");
  Object.assign(name,{name:"customName",maxLength:100,placeholder:"例：ヘッドライトステー"});
  const fields=item.querySelector(".item-fields");
  fields.append(field("部品",partSelect),field("数量",quantity),field("部品名（必須）",name,true),
    field("色・仕上げ",selectInput("finish",finishes,"black"),true),field("部品の状態",selectInput("state",states,"standard"),true));
  for(const [key,caption,example] of [
    ["frame","車種・フレームの状態・ご希望（任意）","例：SR400のメインフレーム。ネジ穴をマスキングして半艶の黒にしたい。"],
    ["other","寸法・状態・ご希望（任意）","例：約20cmの鉄製部品。取付面を残して塗りたい。"]
  ]){
    const note=document.createElement("textarea");
    Object.assign(note,{name:key+"Note",rows:2,maxLength:600,placeholder:example});
    fields.append(field(caption,note,true));
  }
  items.append(item);
  return item;
}
function calculateRow(item){
  const value=name=>item.querySelector('[name="'+name+'"]').value;
  const part=priceList.find(p=>p.id===value("part")), finish=finishes.find(p=>p.id===value("finish")), state=states.find(p=>p.id===value("state"));
  const qty=Number(value("qty"));
  const valid=Number.isInteger(qty)&&qty>=1&&qty<=99;
  const quoted=part.base===null || finish.percent===null || state.id!=="standard";
  const premium=finish.percent===0?0:part.base!==null&&finish.percent!==null?Math.round(part.base*finish.percent/100):null;
  const customName=part.id==="other"?value("customName").trim():"";
  const needsName=part.id==="other"&&!customName;
  const note=["frame","other"].includes(part.id)?value(part.id+"Note").trim():"";
  return {part,finish,state,qty,valid,quoted,premium,needsName,note,name:customName||part.label,total:valid&&!quoted?(part.base+premium)*qty:null};
}
function quoteLines(row){
  return row.quoted?"個別見積り":yen(row.total)+"〜";
}
function calc(){
  const rows=[...items.children].map(calculateRow);
  const invalid=rows.some(r=>!r.valid);
  const hasQuote=rows.some(r=>r.quoted);
  const hasPriced=rows.some(r=>!r.quoted);
  const sum=rows.reduce((s,r)=>s+(r.total??0),0);
  const amount=invalid?"数量を確認":hasQuote ? (hasPriced?yen(sum)+"〜 ＋ 個別見積り":"個別見積り") : yen(sum)+"〜";
  return {rows,invalid:invalid||rows.some(r=>r.needsName),hasQuote,amount};
}
function itemCosts(r){
  return {
    base:r.part.base===null?"個別見積り":yen(r.part.base),
    finish:r.premium===null?"個別見積り":"＋"+yen(r.premium),
    prep:r.state.id!=="standard"?"個別見積り":r.part.base===null?"見積りに含む":"基本料金に含む",
    subtotal:r.valid?quoteLines(r):"数量を確認"
  };
}
function renderItem(item,r){
  for(const [fieldName,partId] of [["customName","other"],["frameNote","frame"],["otherNote","other"]]){
    const control=item.querySelector('[name="'+fieldName+'"]');
    control.disabled=r.part.id!==partId;
    control.parentElement.hidden=control.disabled;
  }
  const customName=item.querySelector('[name="customName"]');
  customName.required=r.part.id==="other";
  customName.setCustomValidity(r.needsName?"見積もりを希望する部品名を入力してください。":"");
  for(const [key,value] of Object.entries(itemCosts(r))){
    item.querySelector('[data-cost="'+key+'"]').textContent=value;
  }
  item.querySelector(".item-subtotal dt").textContent=r.valid?"小計（税込・"+r.qty+"点）":"小計（税込）";
}
function renderEstimate(){
  const result=calc();
  const list=$("#breakdown");list.replaceChildren();
  result.rows.forEach((r,i)=>{
    const item=items.children[i];
    item.querySelector("h3").textContent="部品 "+(i+1);
    item.querySelector(".remove").hidden=result.rows.length===1;
    item.querySelector(".remove").setAttribute("aria-label","部品 "+(i+1)+"を削除");
    renderItem(item,r);
    const li=document.createElement("li"), detail=document.createElement("span"), sub=document.createElement("small"), cost=document.createElement("b");
    detail.textContent=r.name;
    sub.textContent=r.valid?r.finish.label+"／"+r.state.label+" × "+r.qty:"数量は1〜99の整数で入力";
    cost.textContent=r.valid?quoteLines(r):"—";
    detail.append(sub);li.append(detail,cost);list.append(li);
  });
  $("#total-value").textContent=result.amount;
  $("#use-estimate").setAttribute("aria-disabled",String(result.invalid));
  if(linked) syncEstimate(result);
}
let pristine=true;
items.addEventListener("input",()=>{pristine=false;renderEstimate();});
items.addEventListener("change",()=>{pristine=false;renderEstimate();});
items.addEventListener("click",e=>{
  if(!e.target.closest(".remove")||items.children.length<=1)return;
  e.target.closest(".estimate-item").remove();pristine=false;renderEstimate();$("#add-item").focus();
});
$("#add-item").addEventListener("click",()=>{const row=addItem("bracket");pristine=false;renderEstimate();row.querySelector("select").focus();});
$("#case-quote").addEventListener("click",()=>{
  const part=galleries[activeCase.dataset.id].part;
  dialog.close();
  const item=pristine?items.firstElementChild:addItem(part);
  item.querySelector("select").value=part;
  pristine=false;renderEstimate();location.hash="simulator";item.querySelector("select").focus();
});
const form=$("#consult-form"), partField=form.elements.namedItem("part");
$("#copy-request").disabled=false;
let linked=false, attachedText="", previousPart="";
let exportVersion=0;
const photos=new QuotePhotos($("#photo-groups"),()=>{
  if(linked) syncEstimate(calc());
  else clearFeedback();
});
function showDirectPhotos(){
  photos.sync([{owner:partField,key:"direct",name:partField.value.trim()||"相談したい部品"}]);
}
showDirectPhotos();
$("#photo-section").hidden=false;
addItem();renderEstimate();
function clearFeedback(){
  $("#copy-status").textContent="";
  $("#manual-copy").hidden=true;
  const download=$("#quote-download");
  if(download.hasAttribute("href")) URL.revokeObjectURL(download.href);
  download.removeAttribute("href");download.hidden=true;
  exportVersion++;
  $("#photo-export").hidden=!photos.groups.some(g=>g.files.length);
  $("#save-photos").disabled=$("#copy-request").disabled;
  $(".export-status").textContent="";
  form.dispatchEvent(new Event("quoteupdated"));
}
function photoLines(index){
  const entries=photos.entriesFor(index);
  return entries.length?["添付写真（"+entries.length+"枚）",...entries.map(entry=>"  "+entry.name)].join("\n"):"";
}
function syncEstimate(result){
  partField.readOnly=true;
  partField.value=result.rows.map(r=>r.name+" × "+(r.valid?r.qty:"—")).join("、");
  photos.sync(result.rows.map((r,i)=>({
    owner:items.children[i],key:r.part.id.replace(/^(bike|car)-.*/, "$1-wheel"),name:r.name,numbered:true
  })));
  const sections=result.rows.map((r,i)=>{
    const cost=itemCosts(r);
    return [
      "部品 "+(i+1)+"　"+r.name+" × "+(r.valid?r.qty:"—"),
      "基本料金（1点）　"+cost.base,
      "色・仕上げ（1点）　"+r.finish.label+"　"+cost.finish,
      "下地処理　"+r.state.label+"　"+cost.prep,
      r.note && "依頼内容　"+r.note,
      photoLines(i),
      "税込小計　"+cost.subtotal
    ].filter(Boolean).join("\n");
  });
  attachedText=sections.join("\n\n")+"\n\n税込の参考合計　"+result.amount;
  $("#attached-text").textContent=attachedText;
  $("#attached-warning").hidden=!result.invalid;
  $("#copy-label").textContent="見積もり依頼文をコピー";
  $("#copy-request").disabled=result.invalid;
  $("#attached").hidden=false;
  clearFeedback();
}
$("#use-estimate").addEventListener("click",e=>{
  const result=calc();
  if(result.invalid){e.preventDefault();const field=items.querySelector("input:invalid");field?.focus();field?.reportValidity();return;}
  if(!linked) previousPart=partField.value;
  linked=true;
  syncEstimate(result);
});
$("#detach-estimate").addEventListener("click",()=>{
  $("#copy-label").textContent="相談文をコピー";
  linked=false;attachedText="";partField.readOnly=false;partField.value=previousPart;$("#attached").hidden=true;$("#attached-text").textContent="";$("#copy-request").disabled=false;
  showDirectPhotos();clearFeedback();partField.focus();
});
form.addEventListener("input",e=>{
  if(!linked && e.target===partField) showDirectPhotos();
  clearFeedback();
});
function requestMessage(){
  if(!partField.reportValidity() || (linked && calc().invalid)) return "";
  const car=form.elements.namedItem("vehicle").value.trim(), part=partField.value.trim(), note=form.elements.namedItem("notes").value.trim();
  if(!part){partField.setCustomValidity("部品名と点数を入力してください。");partField.reportValidity();partField.setCustomValidity("");return "";}
  return [linked?"粉体塗装の見積もり依頼":"粉体塗装の相談",car && "車種　"+car,!linked && "部品　"+part,
    linked?attachedText:photoLines(0),note && "希望・状態　"+note].filter(Boolean).join("\n");
}
$("#save-photos").addEventListener("click",async()=>{
  const message=requestMessage();
  if(!message) return;
  clearFeedback();
  const version=exportVersion;
  const button=$("#save-photos"), status=$(".export-status"), download=$("#quote-download");
  const entries=[{name:"見積もり依頼.txt",input:"\uFEFF"+message.replace(/\r?\n/g,"\r\n")},
    ...photos.groups.flatMap((group,i)=>photos.entriesFor(i))];
  button.disabled=true;status.textContent="ZIPを作成しています…";
  try{
    const blob=await downloadZip(entries).blob();
    if(version!==exportVersion) return;
    download.href=URL.createObjectURL(blob);download.hidden=false;download.click();
    status.textContent="保存が始まらない場合は、下のリンクを押してください。";
  }catch{
    if(version===exportVersion) status.textContent="ZIPを作成できませんでした。もう一度お試しください。";
  }finally{
    if(version===exportVersion) button.disabled=false;
  }
});
$("#copy-request").addEventListener("click",async e=>{
  e.preventDefault();clearFeedback();
  const message=requestMessage();
  if(!message) return;
  let copied=false;
  try{if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(message);copied=true;}}catch{}
  if(!copied){
    const box=$("#manual-copy"),area=box.querySelector("textarea");box.hidden=false;area.value=message;area.focus();area.select();
    try{copied=document.execCommand("copy");}catch{}
    if(copied)box.hidden=true;
  }
  $("#copy-status").textContent=copied?"相談文をコピーしました。":"下の相談文を選択してコピーしてください。";
});
