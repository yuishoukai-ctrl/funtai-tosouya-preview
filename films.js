"use strict";
(() => {
  const player = document.getElementById("film-dialog");
  const stage = document.getElementById("film-stage");
  const original = document.getElementById("film-original");
  const section = document.getElementById("videos");
  const list = document.getElementById("film-list");
  const caseLink = document.getElementById("case-films");
  const caseGallery = document.getElementById("gallery");

  function post(platform, raw) {
    if (typeof raw !== "string" || !raw) return null;
    let url;
    try { url = new URL(raw); } catch { return null; }
    if (url.protocol !== "https:" || url.username || url.password || url.port) return null;
    const host = url.hostname, path = url.pathname;
    if (platform === "TikTok" && /^(www\.|m\.)?tiktok\.com$/.test(host)) {
      const full = /^\/(?:@[\w.-]+\/video|share\/video)\/(\d{10,22})\/?$/.exec(path);
      if (full) return {platform, url:url.origin + path, embed:"https://www.tiktok.com/player/v1/" + full[1] + "?controls=1&autoplay=0"};
      if (/^\/t\/[\w-]+\/?$/.test(path)) return {platform, url:url.origin + path};
    }
    if (platform === "TikTok" && /^(vt|vm)\.tiktok\.com$/.test(host) && /^\/[\w-]+\/?$/.test(path))
      return {platform, url:url.origin + path};
    if (platform === "Instagram" && /^(www\.)?instagram\.com$/.test(host)) {
      const full = /^\/(reel|p)\/([\w-]+)\/?$/.exec(path);
      if (full) {
        const permalink = "https://www.instagram.com/" + full[1] + "/" + full[2] + "/";
        return {platform, url:permalink, embed:permalink + "embed/"};
      }
      if (/^\/share\/(?:reel\/)?[\w-]+\/?$/.test(path)) return {platform, url:url.origin + path};
    }
    return null;
  }

  function openFilm(event, title, source) {
    if (!player.showModal || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    document.getElementById("film-title").textContent = title;
    original.hidden = !source;
    if (source) {
      const frame = document.createElement("iframe");
      frame.title = title + "（" + source.platform + "）";
      frame.allow = "fullscreen; picture-in-picture; encrypted-media";
      frame.allowFullscreen = true;
      frame.referrerPolicy = "strict-origin-when-cross-origin";
      frame.src = source.embed;
      stage.replaceChildren(frame);
      original.href = source.url;
      original.textContent = source.platform + "で元の投稿を見る ↗";
    } else {
      const video = document.createElement("video");
      video.controls = true;
      video.playsInline = true;
      video.setAttribute("aria-label",title);
      video.src = event.currentTarget.href;
      stage.replaceChildren(video);
      video.play().catch(() => {});
    }
    player.showModal();
  }

  document.getElementById("play-archive").addEventListener("click",event =>
    openFilm(event,"シボレー3100　倉庫からガレージへ",null));
  document.getElementById("close-film").addEventListener("click",() => player.close());
  player.addEventListener("close",() => {
    const video = stage.querySelector("video");
    if (video) { video.pause(); video.removeAttribute("src"); video.load(); }
    stage.replaceChildren();
    original.removeAttribute("href");
    original.hidden = true;
  });

  function updateCaseLink() {
    const match = [...list.children].find(card => card.dataset.case === activeCase?.dataset.id);
    caseLink.hidden = !match;
    if (match) caseLink.hash = match.id;
  }
  new MutationObserver(updateCaseLink).observe(caseGallery,{attributes:true,attributeFilter:["open"]});
  caseLink.addEventListener("click",event => {
    const card = document.getElementById(caseLink.hash.slice(1));
    if (!card) return;
    event.preventDefault();
    caseGallery.close();
    location.hash = card.id;
    card.querySelector("a").focus({preventScroll:true});
  });

  function display(entries) {
    if (!Array.isArray(entries)) return;
    for (const entry of entries) {
      if (!entry || typeof entry.title !== "string" || !entry.title.trim()) continue;
      const sources = [post("TikTok",entry.tiktok),post("Instagram",entry.instagram)].filter(Boolean);
      if (!sources.length) continue;
      const card = document.createElement("article");
      card.id = "work-film-" + (list.children.length + 1);
      const example = cards.find(c => c.dataset.id === entry.case);
      if (example) {
        card.dataset.case = entry.case;
        const preview = example.querySelector("img").cloneNode(false);
        preview.alt = "";
        card.append(preview);
      }
      const content = document.createElement("div"), title = document.createElement("h3");
      title.textContent = entry.title;
      content.append(title);
      const links = document.createElement("div");
      links.className = "film-actions";
      for (const source of sources) {
        const link = document.createElement("a");
        link.className = "film-link";
        link.href = source.url; link.target = "_blank"; link.rel = "noopener noreferrer";
        link.textContent = source.embed ? "▶ " + source.platform + "を再生" : source.platform + "で見る ↗";
        if (source.embed) link.addEventListener("click",event => openFilm(event,entry.title,source));
        links.append(link);
      }
      content.append(links);card.append(content);list.append(card);
    }
    section.hidden = !list.children.length;
    updateCaseLink();
    if (!section.hidden && location.hash === "#videos") section.scrollIntoView();
  }

  if (Array.isArray(globalThis.embeddedVideos)) display(globalThis.embeddedVideos);
  else if (/^https?:$/.test(location.protocol))
    fetch("videos.json",{cache:"no-cache"}).then(r => r.ok ? r.json() : []).then(display).catch(() => {});
})();
