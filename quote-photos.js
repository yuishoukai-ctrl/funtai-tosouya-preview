"use strict";

function cameraFile(file) {
  if (!file.size) return null;
  if (/\.(jpe?g|jfif|png|webp|avif|heic|heif|hif|gif|bmp|tiff?)$/i.test(file.name)) return file;
  const extension = {
    "image/jpeg":"jpg", "image/png":"png", "image/webp":"webp", "image/avif":"avif",
    "image/heic":"heic", "image/heif":"heif", "image/gif":"gif", "image/bmp":"bmp", "image/tiff":"tif"
  }[file.type.toLowerCase()];
  if (!extension || file.name.includes(".")) return null;
  return new File([file], (file.name || "写真") + "." + extension, {type:file.type, lastModified:file.lastModified});
}

// Files belong to a simulator row, even when another row is deleted and numbers shift.
class QuotePhotos {
  constructor(container, onChange) {
    this.container = container;
    this.onChange = onChange;
    this.saved = new WeakMap();
    this.groups = [];
  }

  sync(parts) {
    const next = parts.map((part, index) => {
      let group = this.groups.find(g => g.owner === part.owner && g.key === part.key);
      if (!group) group = this.createGroup(part);
      group.legend.textContent = (parts.length > 1 || part.numbered ? "部品 " + (index + 1) + "　" : "") + part.name;
      return group;
    });
    for (const old of this.groups) {
      if (!next.includes(old)) {
        for (const url of old.urls) URL.revokeObjectURL(url);
        old.node.remove();
      }
    }
    next.forEach((group, index) => {
      const current = this.container.children[index];
      if (current !== group.node) this.container.insertBefore(group.node, current || null);
    });
    this.groups = next;
  }

  createGroup(part) {
    let byPart = this.saved.get(part.owner);
    if (!byPart) this.saved.set(part.owner, byPart = new Map());
    if (!byPart.has(part.key)) byPart.set(part.key, []);
    const node = document.createElement("fieldset");
    node.className = "part-photos";
    node.innerHTML = '<legend></legend><div class="photo-tools"><label class="photo-picker">写真を選ぶ<input type="file" multiple accept="image/*,.heic,.heif,.hif"></label><label class="photo-picker camera-picker">カメラで撮る<input type="file" accept="image/*" capture="environment"></label></div><ul class="photo-list"></ul><p class="photo-status" role="status"></p>';
    const group = { ...part, node, legend: node.querySelector("legend"), files: byPart.get(part.key), urls: new Set() };
    const list = node.querySelector(".photo-list");
    group.files.forEach(file => this.addThumbnail(group, list, file));
    for (const input of node.querySelectorAll("input")) {
      input.addEventListener("change", () => {
        const rejected = [];
        for (const selected of input.files) {
          const file = cameraFile(selected);
          if (!file) {
            rejected.push(selected.name);
            continue;
          }
          group.files.push(file);
          this.addThumbnail(group, list, file);
        }
        input.value = "";
        node.querySelector(".photo-status").textContent = rejected.length
          ? "追加できないファイル：" + rejected.join("、") + "。JPEG・PNG・HEICなどの写真を選んでください。"
          : group.files.length + "枚添付しました。";
        this.onChange();
      });
    }
    return group;
  }

  addThumbnail(group, list, file) {
    const tile = document.createElement("li");
    tile.innerHTML = '<div class="photo-thumb"><img alt=""><span hidden>プレビュー非対応</span></div><span class="photo-name"></span><button class="remove-photo" type="button">削除</button>';
    const img = tile.querySelector("img");
    const url = URL.createObjectURL(file);
    group.urls.add(url);
    img.decoding = "async";
    img.addEventListener("error", () => {
      img.hidden = true;
      img.nextElementSibling.hidden = false;
    });
    img.src = url;
    tile.querySelector(".photo-name").textContent = file.name;
    const remove = tile.querySelector("button");
    remove.setAttribute("aria-label", file.name + "を削除");
    remove.addEventListener("click", () => {
      const index = [...list.children].indexOf(tile);
      group.files.splice(index, 1);
      URL.revokeObjectURL(url);
      group.urls.delete(url);
      tile.remove();
      const focusTarget = list.children[index]?.querySelector("button") || group.node.querySelector("input");
      focusTarget.focus();
      group.node.querySelector(".photo-status").textContent = file.name + "を削除しました。残り" + group.files.length + "枚です。";
      this.onChange();
    });
    list.append(tile);
  }

  entriesFor(index) {
    const prefix = "部品" + String(index + 1).padStart(2, "0") + "/";
    return this.groups[index].files.map((file, i) => {
      const safeName = file.name.replace(/[<>:"/\\|?*\u0000-\u001f\u007f]/g, "_");
      return { name: prefix + String(i + 1).padStart(2, "0") + "_" + safeName, input: file };
    });
  }
}
