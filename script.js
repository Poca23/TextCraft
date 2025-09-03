class TextCraft {
  constructor() {
    this.editor = document.getElementById("editor");
    this.currentDoc = "";
    this.history = [];
    this.historyIndex = -1;
    this.autoSaveInterval = null;

    this.init();
  }

  init() {
    this.setupEventListeners();
    this.loadFromStorage();
    this.startAutoSave();
    this.updateStats();
  }

  setupEventListeners() {
    // Formatage texte
    document.getElementById("boldBtn").onclick = () => this.execCommand("bold");
    document.getElementById("italicBtn").onclick = () =>
      this.execCommand("italic");
    document.getElementById("underlineBtn").onclick = () =>
      this.execCommand("underline");

    // Alignement
    document.getElementById("alignLeft").onclick = () =>
      this.execCommand("justifyLeft");
    document.getElementById("alignCenter").onclick = () =>
      this.execCommand("justifyCenter");
    document.getElementById("alignRight").onclick = () =>
      this.execCommand("justifyRight");

    // Police et taille
    document.getElementById("fontSelect").onchange = (e) => {
      this.execCommand("fontName", e.target.value);
    };

    document.getElementById("fontSize").onchange = (e) => {
      this.execCommand("fontSize", e.target.value);
    };

    // Actions principales
    document.getElementById("saveBtn").onclick = () => this.saveDocument();
    document.getElementById("shareBtn").onclick = () => this.showShareModal();
    document.getElementById("printBtn").onclick = () => this.printDocument();
    document.getElementById("downloadBtn").onclick = () =>
      this.downloadDocument();
    document.getElementById("pdfBtn").onclick = () => this.showPDFPreview();

    // Navigation historique
    document.getElementById("undoBtn").onclick = () => this.undo();
    document.getElementById("redoBtn").onclick = () => this.redo();

    // Édition en temps réel
    this.editor.oninput = () => {
      this.updateStats();
      this.saveToHistory();
    };

    // Raccourcis clavier
    document.addEventListener("keydown", (e) => {
      if (e.ctrlKey || e.metaKey) {
        switch (e.key) {
          case "s":
            e.preventDefault();
            this.saveDocument();
            break;
          case "b":
            e.preventDefault();
            this.execCommand("bold");
            break;
          case "i":
            e.preventDefault();
            this.execCommand("italic");
            break;
          case "z":
            e.preventDefault();
            this.undo();
            break;
          case "y":
            e.preventDefault();
            this.redo();
            break;
        }
      }
    });

    // Fermeture modals
    document.querySelectorAll(".close-btn").forEach((btn) => {
      btn.onclick = () => this.closeModals();
    });

    // Partage
    document.getElementById("shareLink").onclick = () => this.copyShareLink();
    document.getElementById("shareEmail").onclick = () => this.shareByEmail();
    document.getElementById("shareGDrive").onclick = () =>
      this.saveToGoogleDrive();
  }

  execCommand(command, value = null) {
    document.execCommand(command, false, value);
    this.editor.focus();
    this.saveToHistory();
  }

  saveToHistory() {
    const content = this.editor.innerHTML;
    if (content !== this.history[this.historyIndex]) {
      this.history = this.history.slice(0, this.historyIndex + 1);
      this.history.push(content);
      this.historyIndex++;

      if (this.history.length > 50) {
        this.history.shift();
        this.historyIndex--;
      }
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

  updateStats() {
    const text = this.editor.textContent;
    const words = text.trim() ? text.trim().split(/\s+/).length : 0;
    const chars = text.length;
    const paragraphs = this.editor.querySelectorAll("p").length || 1;

    document.getElementById("wordCount").textContent = words;
    document.getElementById("charCount").textContent = chars;
    document.getElementById("paraCount").textContent = paragraphs;
  }

  saveDocument() {
    const title =
      document.getElementById("docTitle").value || "Document sans titre";
    const content = this.editor.innerHTML;
    const timestamp = new Date().toLocaleString();

    const docData = {
      title,
      content,
      timestamp,
      id: Date.now().toString(),
    };

    // Sauvegarde locale
    const docs = JSON.parse(localStorage.getItem("textcraft_docs") || "[]");
    const existingIndex = docs.findIndex((doc) => doc.title === title);

    if (existingIndex >= 0) {
      docs[existingIndex] = docData;
    } else {
      docs.unshift(docData);
    }

    if (docs.length > 20) docs.splice(20);

    localStorage.setItem("textcraft_docs", JSON.stringify(docs));
    this.showToast("Document sauvegardé !", "success");
    this.updateRecentDocs();
  }

  loadFromStorage() {
    const saved = localStorage.getItem("textcraft_current");
    if (saved) {
      const data = JSON.parse(saved);
      document.getElementById("docTitle").value = data.title || "";
      this.editor.innerHTML = data.content || "";
      this.updateStats();
    }
    this.updateRecentDocs();
  }

  updateRecentDocs() {
    const docs = JSON.parse(localStorage.getItem("textcraft_docs") || "[]");
    const list = document.getElementById("recentList");

    list.innerHTML = docs
      .slice(0, 5)
      .map(
        (doc) => `
            <div class="recent-item" onclick="app.loadDocument('${doc.id}')">
                <div class="doc-title">${doc.title}</div>
                <div class="doc-date">${doc.timestamp}</div>
            </div>
        `
      )
      .join("");
  }

  loadDocument(id) {
    const docs = JSON.parse(localStorage.getItem("textcraft_docs") || "[]");
    const doc = docs.find((d) => d.id === id);

    if (doc) {
      document.getElementById("docTitle").value = doc.title;
      this.editor.innerHTML = doc.content;
      this.updateStats();
      this.showToast("Document chargé !", "success");
    }
  }

  startAutoSave() {
    this.autoSaveInterval = setInterval(() => {
      const title =
        document.getElementById("docTitle").value || "Document sans titre";
      const content = this.editor.innerHTML;

      localStorage.setItem(
        "textcraft_current",
        JSON.stringify({
          title,
          content,
          timestamp: new Date().toLocaleString(),
        })
      );
    }, 30000); // Auto-save toutes les 30s
  }

  showPDFPreview() {
    const modal = document.getElementById("pdfModal");
    const preview = document.getElementById("pdfPreview");

    // Création aperçu PDF simple
    const content = `
            <div class="pdf-page">
                <div class="pdf-header">
                    <h1>${document.getElementById("docTitle").value}</h1>
                    <hr>
                </div>
                <div class="pdf-content">
                    ${this.editor.innerHTML}
                </div>
                <div class="pdf-footer">
                    Page 1 - ${new Date().toLocaleDateString()}
                </div>
            </div>
        `;

    preview.innerHTML = content;
    modal.style.display = "block";

    document.getElementById("downloadPdf").onclick = () => this.generatePDF();
  }

  generatePDF() {
    const title = document.getElementById("docTitle").value || "document";
    const content = this.editor.textContent;

    // Création PDF simple via impression
    const printWindow = window.open("", "_blank");
    printWindow.document.write(`
            <!DOCTYPE html>
            <html>
            <head>
                <title>${title}</title>
                <style>
                    body { font-family: Arial, sans-serif; margin: 2cm; line-height: 1.6; }
                    h1 { color: #2c3e50; border-bottom: 2px solid #3498db; }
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

  showShareModal() {
    document.getElementById("shareModal").style.display = "block";
  }

  copyShareLink() {
    const url = window.location.href + "#shared=" + btoa(this.editor.innerHTML);
    navigator.clipboard.writeText(url).then(() => {
      this.showToast("Lien copié !", "success");
    });
  }

  shareByEmail() {
    const title = document.getElementById("docTitle").value;
    const content = this.editor.textContent.substring(0, 500) + "...";
    const subject = `Partage de document: ${title}`;
    const body = `Voici le document "${title}":\n\n${content}`;

    window.open(
      `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(
        body
      )}`
    );
  }

  saveToGoogleDrive() {
    // Simulation sauvegarde Google Drive
    this.showToast("Fonctionnalité Google Drive disponible bientôt !", "info");
  }

  printDocument() {
    window.print();
  }

  downloadDocument() {
    const title = document.getElementById("docTitle").value || "document";
    const content = this.editor.textContent;

    const blob = new Blob([content], { type: "text/plain" });
    const url = URL.createObjectURL(blob);

    const a = document.createElement("a");
    a.href = url;
    a.download = `${title}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    this.showToast("Document téléchargé !", "success");
  }

  closeModals() {
    document.querySelectorAll(".modal").forEach((modal) => {
      modal.style.display = "none";
    });
  }

  showToast(message, type = "info") {
    const toast = document.getElementById("toast");
    toast.textContent = message;
    toast.className = `toast show ${type}`;

    setTimeout(() => {
      toast.className = "toast";
    }, 3000);
  }
}

// Initialisation
let app;
document.addEventListener("DOMContentLoaded", () => {
  app = new TextCraft();
});

// Service Worker
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js");
}
