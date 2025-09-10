class TextCraft {
  constructor() {
    this.editor = document.getElementById("editor");
    this.history = [];
    this.historyIndex = -1;
    this.maxHistory = 50;
    this.currentFile = null;
    this.currentFolder = null;
    this.contextItem = null;
    this.touchTimer = null;
    this.fileSystem = {
      files: [],
      folders: [],
      limits: { filePerFolder: 5, filePerSubfolder: 3 },
    };
    this.init();
  }

  init() {
    this.setupEventListeners();
    this.loadFileSystem();
    this.loadDocument();
    this.updateStats();
    this.startAutoSave();
    this.saveState();
  }

  setupEventListeners() {
    // Menu & Navigation
    document.getElementById("menuBtn").onclick = () => this.toggleFileNav();
    document.getElementById("closeNav").onclick = () => this.closeFileNav();

    // File Actions
    document.getElementById("newFile").onclick = () => this.newFile();
    document.getElementById("newFolder").onclick = () => this.showFolderModal();
    document.getElementById("createFolder").onclick = () => this.createFolder();
    document.getElementById("cancelFolder").onclick = () =>
      this.hideFolderModal();

    // Search
    document.getElementById("searchFiles").oninput = (e) =>
      this.searchFiles(e.target.value);

    // Context Menu
    document.addEventListener("click", (e) => this.hideContextMenu());
    document.getElementById("renameItem").onclick = () => this.renameItem();
    document.getElementById("duplicateItem").onclick = () =>
      this.duplicateItem();
    document.getElementById("deleteItem").onclick = () => this.deleteItem();

    // Mobile Touch Events
    document.addEventListener("touchstart", (e) => this.handleTouchStart(e));
    document.addEventListener("touchend", (e) => this.handleTouchEnd(e));

    // Existing toolbar events
    document.getElementById("boldBtn").onclick = () => this.formatText("bold");
    document.getElementById("italicBtn").onclick = () =>
      this.formatText("italic");
    document.getElementById("underlineBtn").onclick = () =>
      this.formatText("underline");
    document.getElementById("alignLeft").onclick = () => this.alignText("left");
    document.getElementById("alignCenter").onclick = () =>
      this.alignText("center");
    document.getElementById("alignRight").onclick = () =>
      this.alignText("right");
    document.getElementById("undoBtn").onclick = () => this.undo();
    document.getElementById("redoBtn").onclick = () => this.redo();

    // Header
    document.getElementById("saveBtn").onclick = () => this.saveDocument();
    document.getElementById("shareBtn").onclick = () => this.showSharePanel();
    document.getElementById("printBtn").onclick = () => this.printDocument();
    document.getElementById("downloadBtn").onclick = () =>
      this.downloadDocument();
    document.getElementById("pdfBtn").onclick = () => this.showPDFPanel();

    // Font controls
    document.getElementById("fontSelect").onchange = (e) =>
      this.changeFont(e.target.value);
    document.getElementById("fontSize").onchange = (e) =>
      this.changeFontSize(e.target.value);

    // Editor
    this.editor.oninput = () => {
      this.updateStats();
      this.saveState();
    };

    // Share & PDF
    document.getElementById("shareLink").onclick = () => this.copyShareLink();
    document.getElementById("shareEmail").onclick = () => this.shareViaEmail();
    document.getElementById("shareGDrive").onclick = () => this.shareToGDrive();
    document.getElementById("downloadPdf").onclick = () => this.generatePDF();

    // Keyboard shortcuts
    document.addEventListener("keydown", (e) => this.handleKeydown(e));
    this.setupDragAndDrop();
  }

  // Mobile Touch Handlers
  handleTouchStart(e) {
    const item = e.target.closest(".file-item, .folder-item");
    if (item) {
      this.touchTimer = setTimeout(() => {
        const rect = item.getBoundingClientRect();
        const fakeEvent = {
          preventDefault: () => {},
          stopPropagation: () => {},
          pageX: rect.left + rect.width / 2,
          pageY: rect.top + rect.height / 2,
        };

        const isFile = item.classList.contains("file-item");
        const id = isFile
          ? item.getAttribute("data-file-id")
          : item.getAttribute("data-folder-id");

        this.showContextMenu(fakeEvent, isFile ? "file" : "folder", id);
      }, 500);
    }
  }

  handleTouchEnd(e) {
    if (this.touchTimer) {
      clearTimeout(this.touchTimer);
      this.touchTimer = null;
    }
  }

  // File System Management
  loadFileSystem() {
    const saved = localStorage.getItem("textcraft_filesystem");
    if (saved) {
      this.fileSystem = { ...this.fileSystem, ...JSON.parse(saved) };
    }
    this.renderFileSystem();
  }

  saveFileSystem() {
    localStorage.setItem(
      "textcraft_filesystem",
      JSON.stringify(this.fileSystem)
    );
    this.renderFileSystem();
  }

  newFile() {
    const id = Date.now().toString();
    const file = {
      id,
      name: "Nouveau fichier",
      content: "<p>Nouveau document...</p>",
      created: new Date().toISOString(),
      folder: this.currentFolder,
    };

    if (this.currentFolder && !this.canAddToFolder(this.currentFolder)) {
      this.showToast("Limite de fichiers atteinte pour ce dossier", "error");
      return;
    }

    this.fileSystem.files.push(file);
    this.saveFileSystem();
    this.openFile(file);
    this.showToast("Nouveau fichier créé", "success");
  }

  showFolderModal() {
    document.getElementById("folderModal").classList.add("show");
    document.getElementById("folderName").focus();
  }

  hideFolderModal() {
    document.getElementById("folderModal").classList.remove("show");
    document.getElementById("folderName").value = "";
  }

  createFolder() {
    const name = document.getElementById("folderName").value.trim();
    if (!name) return;

    const id = Date.now().toString();
    const folder = {
      id,
      name,
      created: new Date().toISOString(),
      parent: this.currentFolder,
      expanded: false,
    };

    this.fileSystem.folders.push(folder);
    this.saveFileSystem();
    this.hideFolderModal();
    this.showToast("Dossier créé", "success");
  }

  openFile(file) {
    this.currentFile = file;
    document.getElementById("docTitle").value = file.name;
    this.editor.innerHTML = file.content;
    this.updateStats();
    this.saveState();
    this.closeFileNav();
    this.updateActiveState();
  }

  openFolder(folder) {
    folder.expanded = !folder.expanded;
    this.saveFileSystem();
  }

  canAddToFolder(folderId) {
    if (!folderId) return true;
    const folder = this.fileSystem.folders.find((f) => f.id === folderId);
    if (!folder) return true;

    const filesInFolder = this.fileSystem.files.filter(
      (f) => f.folder === folderId
    ).length;
    const isSubfolder = folder.parent !== null;
    const limit = isSubfolder
      ? this.fileSystem.limits.filePerSubfolder
      : this.fileSystem.limits.filePerFolder;

    return filesInFolder < limit;
  }

  renderFileSystem() {
    // Files
    const fileList = document.getElementById("fileList");
    const soloFiles = this.fileSystem.files.filter((f) => !f.folder);

    fileList.innerHTML = soloFiles
      .map(
        (file) => `
      <div class="file-item ${
        this.currentFile?.id === file.id ? "active" : ""
      }" 
           data-file-id="${file.id}"
           onclick="app.openFile(${JSON.stringify(file).replace(
             /"/g,
             "&quot;"
           )})"
           oncontextmenu="app.showContextMenu(event, 'file', '${file.id}')">
        <i class="fas fa-file file-icon"></i>
        <div class="file-info">
          <div class="file-name">${file.name}</div>
          <div class="file-date">${new Date(
            file.created
          ).toLocaleDateString()}</div>
        </div>
        <button class="delete-btn mobile-visible" onclick="event.stopPropagation(); app.quickDelete('file', '${
          file.id
        }')">
          <i class="fas fa-trash"></i>
        </button>
      </div>
    `
      )
      .join("");

    // Folders
    const folderList = document.getElementById("folderList");
    const rootFolders = this.fileSystem.folders.filter((f) => !f.parent);

    folderList.innerHTML = rootFolders
      .map((folder) => this.renderFolder(folder))
      .join("");

    // Update counts
    document.getElementById("fileCount").textContent = soloFiles.length;
    document.getElementById("folderCount").textContent = rootFolders.length;
  }

  renderFolder(folder) {
    const subFolders = this.fileSystem.folders.filter(
      (f) => f.parent === folder.id
    );
    const folderFiles = this.fileSystem.files.filter(
      (f) => f.folder === folder.id
    );

    return `
      <div class="folder-item" data-folder-id="${folder.id}">
        <div class="folder-header" onclick="app.openFolder(${JSON.stringify(
          folder
        ).replace(/"/g, "&quot;")})"
             oncontextmenu="app.showContextMenu(event, 'folder', '${
               folder.id
             }')">
          <button class="folder-toggle ${folder.expanded ? "expanded" : ""}">
            <i class="fas fa-chevron-right"></i>
          </button>
          <i class="fas fa-folder folder-icon"></i>
          <div class="folder-name">${folder.name}</div>
          <button class="delete-btn mobile-visible" onclick="event.stopPropagation(); app.quickDelete('folder', '${
            folder.id
          }')">
            <i class="fas fa-trash"></i>
          </button>
        </div>
        <div class="folder-content ${folder.expanded ? "expanded" : ""}">
          ${folderFiles
            .map(
              (file) => `
            <div class="file-item ${
              this.currentFile?.id === file.id ? "active" : ""
            }" 
                 data-file-id="${file.id}"
                 onclick="app.openFile(${JSON.stringify(file).replace(
                   /"/g,
                   "&quot;"
                 )})"
                 oncontextmenu="app.showContextMenu(event, 'file', '${
                   file.id
                 }')">
              <i class="fas fa-file file-icon"></i>
              <div class="file-info">
                <div class="file-name">${file.name}</div>
                <div class="file-date">${new Date(
                  file.created
                ).toLocaleDateString()}</div>
              </div>
              <button class="delete-btn mobile-visible" onclick="event.stopPropagation(); app.quickDelete('file', '${
                file.id
              }')">
                <i class="fas fa-trash"></i>
              </button>
            </div>
          `
            )
            .join("")}
          ${subFolders.map((sub) => this.renderFolder(sub)).join("")}
        </div>
      </div>
    `;
  }

  searchFiles(query) {
    if (!query.trim()) {
      this.renderFileSystem();
      return;
    }

    const matching = this.fileSystem.files.filter(
      (f) =>
        f.name.toLowerCase().includes(query.toLowerCase()) ||
        f.content.toLowerCase().includes(query.toLowerCase())
    );

    const fileList = document.getElementById("fileList");
    fileList.innerHTML = matching
      .map(
        (file) => `
      <div class="file-item ${
        this.currentFile?.id === file.id ? "active" : ""
      }" 
           data-file-id="${file.id}"
           onclick="app.openFile(${JSON.stringify(file).replace(
             /"/g,
             "&quot;"
           )})">
        <i class="fas fa-file file-icon"></i>
        <div class="file-name">${file.name}</div>
      </div>
    `
      )
      .join("");
  }

  showContextMenu(e, type, id) {
    e.preventDefault();
    e.stopPropagation();

    this.contextItem = { type, id };
    const menu = document.getElementById("contextMenu");
    menu.style.display = "block";
    menu.style.left = e.pageX + "px";
    menu.style.top = e.pageY + "px";
  }

  hideContextMenu() {
    document.getElementById("contextMenu").style.display = "none";
  }

  quickDelete(type, id) {
    if (confirm("Supprimer définitivement ?")) {
      this.contextItem = { type, id };
      this.deleteItem();
    }
  }

  renameItem() {
    if (!this.contextItem) return;

    const newName = prompt("Nouveau nom:");
    if (!newName) return;

    if (this.contextItem.type === "file") {
      const file = this.fileSystem.files.find(
        (f) => f.id === this.contextItem.id
      );
      if (file) file.name = newName;
    } else {
      const folder = this.fileSystem.folders.find(
        (f) => f.id === this.contextItem.id
      );
      if (folder) folder.name = newName;
    }

    this.saveFileSystem();
    this.hideContextMenu();
    this.showToast("Renommé", "success");
  }

  duplicateItem() {
    if (!this.contextItem || this.contextItem.type !== "file") return;

    const file = this.fileSystem.files.find(
      (f) => f.id === this.contextItem.id
    );
    if (!file) return;

    const newFile = {
      ...file,
      id: Date.now().toString(),
      name: file.name + " (copie)",
      created: new Date().toISOString(),
    };

    this.fileSystem.files.push(newFile);
    this.saveFileSystem();
    this.hideContextMenu();
    this.showToast("Fichier dupliqué", "success");
  }

  deleteItem() {
    if (!this.contextItem) return;

    if (this.contextItem.type === "file") {
      this.fileSystem.files = this.fileSystem.files.filter(
        (f) => f.id !== this.contextItem.id
      );
    } else {
      // Delete folder and its contents
      const deleteFolder = (folderId) => {
        this.fileSystem.files = this.fileSystem.files.filter(
          (f) => f.folder !== folderId
        );
        const subFolders = this.fileSystem.folders.filter(
          (f) => f.parent === folderId
        );
        subFolders.forEach((sub) => deleteFolder(sub.id));
        this.fileSystem.folders = this.fileSystem.folders.filter(
          (f) => f.id !== folderId
        );
      };
      deleteFolder(this.contextItem.id);
    }

    this.saveFileSystem();
    this.hideContextMenu();
    this.showToast("Supprimé", "success");
  }

  toggleFileNav() {
    document.getElementById("fileNav").classList.add("open");
  }

  closeFileNav() {
    document.getElementById("fileNav").classList.remove("open");
  }

  updateActiveState() {
    document.querySelectorAll(".file-item").forEach((item) => {
      item.classList.remove("active");
    });
    if (this.currentFile) {
      document
        .querySelector(`[data-file-id="${this.currentFile.id}"]`)
        ?.classList.add("active");
    }
  }

  setupDragAndDrop() {
    let draggedElement = null;

    document.addEventListener("dragstart", (e) => {
      if (e.target.closest(".file-item") || e.target.closest(".folder-item")) {
        draggedElement = e.target.closest(".file-item, .folder-item");
        e.dataTransfer.effectAllowed = "move";
      }
    });

    document.addEventListener("dragover", (e) => {
      e.preventDefault();
      e.dataTransfer.dropEffect = "move";
    });

    document.addEventListener("drop", (e) => {
      e.preventDefault();
      draggedElement = null;
    });
  }

  // Existing methods (unchanged)
  formatText(command) {
    document.execCommand(command, false, null);
    this.saveState();
  }

  alignText(align) {
    if (align === "left") document.execCommand("justifyLeft", false, null);
    if (align === "center") document.execCommand("justifyCenter", false, null);
    if (align === "right") document.execCommand("justifyRight", false, null);
    this.saveState();
  }

  changeFont(font) {
    this.editor.style.fontFamily = font;
    this.saveState();
  }

  changeFontSize(size) {
    this.editor.style.fontSize = size;
    this.saveState();
  }

  saveState() {
    const state = this.editor.innerHTML;
    if (this.history[this.historyIndex] === state) return;

    this.history = this.history.slice(0, this.historyIndex + 1);
    this.history.push(state);

    if (this.history.length > this.maxHistory) {
      this.history.shift();
    } else {
      this.historyIndex++;
    }
  }

  undo() {
    if (this.historyIndex > 0) {
      this.historyIndex--;
      this.editor.innerHTML = this.history[this.historyIndex];
      this.updateStats();
    }
  }

  redo() {
    if (this.historyIndex < this.history.length - 1) {
      this.historyIndex++;
      this.editor.innerHTML = this.history[this.historyIndex];
      this.updateStats();
    }
  }

  handleKeydown(e) {
    if (e.ctrlKey || e.metaKey) {
      switch (e.key) {
        case "s":
          e.preventDefault();
          this.saveDocument();
          break;
        case "b":
          e.preventDefault();
          this.formatText("bold");
          break;
        case "i":
          e.preventDefault();
          this.formatText("italic");
          break;
        case "z":
          e.preventDefault();
          if (e.shiftKey) {
            this.redo();
          } else {
            this.undo();
          }
          break;
      }
    }

    if (e.key === "Escape") {
      this.closeFileNav();
    }
  }

  updateStats() {
    const text = this.editor.textContent || "";
    const words = text.trim() ? text.trim().split(/\s+/).length : 0;
    const chars = text.length;
    const paras = this.editor.querySelectorAll("p, div").length || 1;

    document.getElementById("wordCount").textContent = words;
    document.getElementById("charCount").textContent = chars;
    document.getElementById("paraCount").textContent = paras;
  }

  saveDocument() {
    const title =
      document.getElementById("docTitle").value || "Document sans titre";
    const content = this.editor.innerHTML;

    if (this.currentFile) {
      this.currentFile.name = title;
      this.currentFile.content = content;
      this.currentFile.modified = new Date().toISOString();
    } else {
      this.newFile();
      this.currentFile.name = title;
      this.currentFile.content = content;
    }

    this.saveFileSystem();
    this.showToast("Document sauvegardé !", "success");
  }

  loadDocument() {
    const saved = localStorage.getItem("textcraft_current");
    if (saved) {
      try {
        const doc = JSON.parse(saved);
        document.getElementById("docTitle").value = doc.title;
        this.editor.innerHTML = doc.content;
        this.updateStats();
      } catch (e) {
        console.error("Erreur chargement:", e);
      }
    }
  }

  startAutoSave() {
    setInterval(() => this.saveDocument(), 30000);
  }

  downloadDocument() {
    const title = document.getElementById("docTitle").value || "document";
    const content = this.editor.textContent;

    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = window.URL.createObjectURL(blob);

    const a = document.createElement("a");
    a.href = url;
    a.download = title + ".txt";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);

    this.showToast("Document téléchargé !", "success");
  }

  printDocument() {
    window.print();
  }

  showPDFPanel() {
    document.querySelector(".pdf-panel").style.display = "block";
  }

  generatePDF() {
    const title = document.getElementById("docTitle").value || "Document";
    const printWindow = window.open("", "_blank");

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>${title}</title>
        <style>
          body { font-family: Arial, sans-serif; margin: 2cm; line-height: 1.6; }
          h1 { color: #2c3e50; border-bottom: 2px solid #3498db; padding-bottom: 0.5rem; }
          @media print { body { margin: 1cm; } }
        </style>
      </head>
      <body>
        <h1>${title}</h1>
        <div>${this.editor.innerHTML}</div>
        <hr style="margin-top: 2cm;">
        <p style="text-align: center; color: #7f8c8d;">
          Généré par TextCraft - ${new Date().toLocaleDateString()}
        </p>
      </body>
      </html>
    `);

    printWindow.document.close();
    printWindow.print();
    this.showToast("PDF généré !", "success");
  }

  showSharePanel() {
    document.querySelector(".share-panel").style.display = "block";
  }

  copyShareLink() {
    const title = document.getElementById("docTitle").value;
    const content = encodeURIComponent(this.editor.innerHTML);
    const url = `${window.location.origin}${
      window.location.pathname
    }?doc=${btoa(title)}&content=${content}`;

    navigator.clipboard
      .writeText(url)
      .then(() => this.showToast("Lien copié !", "success"))
      .catch(() => this.showToast("Erreur copie", "error"));
  }

  shareViaEmail() {
    const title =
      document.getElementById("docTitle").value || "Document TextCraft";
    const content = this.editor.textContent;

    const subject = encodeURIComponent("Partage de document - " + title);
    const body = encodeURIComponent(
      `Voici le document "${title}":\n\n${content}\n\n-- TextCraft`
    );

    window.open(`mailto:?subject=${subject}&body=${body}`);
    this.showToast("Email ouvert !", "success");
  }

  shareToGDrive() {
    this.showToast("Google Drive - Bientôt disponible !", "info");
  }

  showToast(message, type = "success") {
    const toast = document.getElementById("toast");
    toast.textContent = message;
    toast.className = `toast ${type} show`;

    setTimeout(() => {
      toast.className = "toast";
    }, 3000);
  }
}

// Initialize
let app;
document.addEventListener("DOMContentLoaded", () => {
  app = new TextCraft();
});

// Service Worker
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js").catch(console.error);
}
