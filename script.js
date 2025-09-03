class TextCraft {
  constructor() {
    this.editor = document.getElementById("editor");
    this.history = [];
    this.historyIndex = -1;
    this.maxHistory = 50;
    this.init();
  }

  init() {
    this.setupEventListeners();
    this.loadDocument();
    this.updateStats();
    this.startAutoSave();
    this.loadRecentDocs();
    this.saveState();
  }

  setupEventListeners() {
    // Toolbar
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

    // Share
    document.getElementById("shareLink").onclick = () => this.copyShareLink();
    document.getElementById("shareEmail").onclick = () => this.shareViaEmail();
    document.getElementById("shareGDrive").onclick = () => this.shareToGDrive();

    // PDF
    document.getElementById("downloadPdf").onclick = () => this.generatePDF();

    // Keyboard shortcuts
    document.addEventListener("keydown", (e) => this.handleKeydown(e));
  }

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
    const timestamp = new Date().toISOString();

    localStorage.setItem(
      "textcraft_current",
      JSON.stringify({
        title,
        content,
        timestamp,
      })
    );

    this.addToRecent(title, content, timestamp);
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

  addToRecent(title, content, timestamp) {
    const recents = JSON.parse(
      localStorage.getItem("textcraft_recents") || "[]"
    );
    const existing = recents.findIndex((doc) => doc.title === title);

    if (existing !== -1) recents.splice(existing, 1);
    recents.unshift({ title, content, timestamp });

    if (recents.length > 20) recents.splice(20);

    localStorage.setItem("textcraft_recents", JSON.stringify(recents));
    this.loadRecentDocs();
  }

  loadRecentDocs() {
    const recents = JSON.parse(
      localStorage.getItem("textcraft_recents") || "[]"
    );
    const container = document.getElementById("recentList");

    if (recents.length === 0) {
      container.innerHTML =
        "<p style='color: #999; font-style: italic;'>Aucun document récent</p>";
      return;
    }

    container.innerHTML = recents
      .slice(0, 5)
      .map(
        (doc) => `
      <div class="recent-doc" onclick="app.loadRecentDoc('${doc.title.replace(
        /'/g,
        "\\'"
      )}')">
        <strong>${doc.title}</strong><br>
        <small>${new Date(doc.timestamp).toLocaleDateString()}</small>
      </div>
    `
      )
      .join("");
  }

  loadRecentDoc(title) {
    const recents = JSON.parse(
      localStorage.getItem("textcraft_recents") || "[]"
    );
    const doc = recents.find((d) => d.title === title);

    if (doc) {
      document.getElementById("docTitle").value = doc.title;
      this.editor.innerHTML = doc.content;
      this.updateStats();
      this.saveState();
      this.showToast("Document chargé !", "success");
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
      .then(() => {
        this.showToast("Lien copié !", "success");
      })
      .catch(() => {
        this.showToast("Erreur copie", "error");
      });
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
