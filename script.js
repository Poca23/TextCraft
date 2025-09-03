class TextCraft {
  constructor() {
    this.editor = document.getElementById("editor");
    this.history = [];
    this.historyIndex = -1;
    this.maxHistory = 50;
    this.autoSaveInterval = null;

    this.init();
  }

  init() {
    this.setupEventListeners();
    this.loadDocument();
    this.updateStats();
    this.startAutoSave();
    this.loadRecentDocs();

    // Enregistrement du premier état
    this.saveState();
  }

  setupEventListeners() {
    // Barre d'outils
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

    // Header actions
    document.getElementById("saveBtn").onclick = () => this.saveDocument();
    document.getElementById("shareBtn").onclick = () => this.showShareModal();
    document.getElementById("printBtn").onclick = () => this.printDocument();
    document.getElementById("downloadBtn").onclick = () =>
      this.downloadDocument();
    document.getElementById("pdfBtn").onclick = () => this.showPDFModal();

    // Polices et taille
    document.getElementById("fontSelect").onchange = (e) =>
      this.changeFont(e.target.value);
    document.getElementById("fontSize").onchange = (e) =>
      this.changeFontSize(e.target.value);

    // Éditeur
    this.editor.oninput = () => {
      this.updateStats();
      this.saveState();
    };

    this.editor.onkeydown = (e) => this.handleKeydown(e);

    // Modals
    this.setupModalEvents();

    // Partage
    this.setupShareEvents();

    // Charger document partagé si présent
    this.loadSharedDocument();
  }

  setupModalEvents() {
    // Fermeture des modals
    document.querySelectorAll(".close-btn").forEach((btn) => {
      btn.onclick = () => this.closeModals();
    });

    // Fermeture en cliquant en dehors
    document.querySelectorAll(".modal").forEach((modal) => {
      modal.onclick = (e) => {
        if (e.target === modal) this.closeModals();
      };
    });

    // Échap pour fermer
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") this.closeModals();
    });
  }

  setupShareEvents() {
    document.getElementById("shareLink").onclick = () => this.copyShareLink();
    document.getElementById("shareEmail").onclick = () => this.shareViaEmail();
    document.getElementById("shareGDrive").onclick = () => this.shareToGDrive();
  }

  formatText(command) {
    document.execCommand(command, false, null);
    this.updateToolbarState();
    this.saveState();
  }

  alignText(align) {
    document.execCommand(
      "justify" + align.charAt(0).toUpperCase() + align.slice(1),
      false,
      null
    );
    this.updateToolbarState();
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

  updateToolbarState() {
    // Mise à jour visuelle des boutons actifs
    const commands = {
      boldBtn: "bold",
      italicBtn: "italic",
      underlineBtn: "underline",
    };

    Object.entries(commands).forEach(([btnId, command]) => {
      const btn = document.getElementById(btnId);
      const isActive = document.queryCommandState(command);
      btn.classList.toggle("active", isActive);
    });
  }

  saveState() {
    const state = this.editor.innerHTML;

    // Éviter les doublons consécutifs
    if (this.history[this.historyIndex] === state) return;

    // Supprimer les états futurs si on est au milieu de l'historique
    this.history = this.history.slice(0, this.historyIndex + 1);

    // Ajouter le nouvel état
    this.history.push(state);

    // Limiter la taille de l'historique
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
    // Raccourcis clavier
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
        case "y":
          e.preventDefault();
          this.redo();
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

    // Sauvegarde locale
    localStorage.setItem(
      "textcraft_current",
      JSON.stringify({
        title,
        content,
        timestamp,
      })
    );

    // Ajouter aux documents récents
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
        console.error("Erreur chargement document:", e);
      }
    }
  }

  addToRecent(title, content, timestamp) {
    const recents = JSON.parse(
      localStorage.getItem("textcraft_recents") || "[]"
    );

    // Éviter les doublons
    const existing = recents.findIndex((doc) => doc.title === title);
    if (existing !== -1) {
      recents.splice(existing, 1);
    }

    // Ajouter en début
    recents.unshift({ title, content, timestamp });

    // Limiter à 20
    if (recents.length > 20) {
      recents.splice(20);
    }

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
      <div class="recent-doc" onclick="app.loadRecentDoc('${
        doc.title
      }')" style="cursor: pointer; padding: 0.5rem; border-radius: 4px; margin-bottom: 0.5rem; border: 1px solid #eee;">
        <strong>${doc.title}</strong><br>
        <small style="color: #666;">${new Date(
          doc.timestamp
        ).toLocaleDateString()}</small>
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
    // Auto-sauvegarde toutes les 30 secondes
    this.autoSaveInterval = setInterval(() => {
      this.saveDocument();
    }, 30000);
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

  showPDFModal() {
    const modal = document.getElementById("pdfModal");
    const preview = document.getElementById("pdfPreview");
    const title = document.getElementById("docTitle").value || "Document";

    preview.innerHTML = `
      <div style="background: white; padding: 2cm; margin: 0 auto; max-width: 21cm; box-shadow: 0 4px 8px rgba(0,0,0,0.1);">
        <h1 style="color: #2c3e50; border-bottom: 2px solid #3498db; padding-bottom: 0.5rem;">${title}</h1>
        <div style="margin-top: 1rem; line-height: 1.6;">${
          this.editor.innerHTML
        }</div>
        <hr style="margin-top: 2cm; border: none; border-top: 1px solid #ddd;">
        <p style="text-align: center; color: #7f8c8d; margin-top: 1rem;">
          Généré par TextCraft - ${new Date().toLocaleDateString()}
        </p>
      </div>
    `;

    modal.style.display = "block";

    // Bouton téléchargement PDF
    document.getElementById("downloadPdf").onclick = () => this.generatePDF();
  }

  generatePDF() {
    const title = document.getElementById("docTitle").value || "Document";

    // Création PDF simple via impression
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
        <hr style="margin-top: 2cm; border: none; border-top: 1px solid #ddd;">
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
    const title = document.getElementById("docTitle").value;
    const content = encodeURIComponent(this.editor.innerHTML);
    const url = `${window.location.origin}${
      window.location.pathname
    }?doc=${btoa(title)}&content=${content}`;

    if (navigator.clipboard) {
      navigator.clipboard
        .writeText(url)
        .then(() => {
          this.showToast("Lien copié !", "success");
          this.closeModals();
        })
        .catch(() => {
          this.fallbackCopyToClipboard(url);
        });
    } else {
      this.fallbackCopyToClipboard(url);
    }
  }

  fallbackCopyToClipboard(text) {
    const textArea = document.createElement("textarea");
    textArea.value = text;
    textArea.style.position = "fixed";
    textArea.style.left = "-999999px";
    textArea.style.top = "-999999px";
    document.body.appendChild(textArea);
    textArea.focus();
    textArea.select();

    try {
      document.execCommand("copy");
      this.showToast("Lien copié !", "success");
      this.closeModals();
    } catch (err) {
      this.showToast("Erreur lors de la copie", "error");
    }

    document.body.removeChild(textArea);
  }

  shareViaEmail() {
    const title =
      document.getElementById("docTitle").value || "Document TextCraft";
    const content = this.editor.textContent;

    const subject = encodeURIComponent("Partage de document - " + title);
    const body = encodeURIComponent(
      `Voici le contenu du document "${title}":\n\n${content}\n\nCréé avec TextCraft`
    );

    window.open(`mailto:?subject=${subject}&body=${body}`);
    this.showToast("Client email ouvert !", "success");
    this.closeModals();
  }

  shareToGDrive() {
    // Simulation - nécessiterait l'API Google Drive
    this.showToast("Fonctionnalité Google Drive à venir !", "error");
    this.closeModals();
  }

  loadSharedDocument() {
    const urlParams = new URLSearchParams(window.location.search);
    const docTitle = urlParams.get("doc");
    const content = urlParams.get("content");

    if (docTitle && content) {
      try {
        document.getElementById("docTitle").value = atob(docTitle);
        this.editor.innerHTML = decodeURIComponent(content);
        this.updateStats();
        this.saveState();
        this.showToast("Document partagé chargé !", "success");

        // Nettoyer l'URL
        window.history.replaceState(
          {},
          document.title,
          window.location.pathname
        );
      } catch (e) {
        console.error("Erreur chargement document partagé:", e);
        this.showToast("Erreur lors du chargement", "error");
      }
    }
  }

  closeModals() {
    document.querySelectorAll(".modal").forEach((modal) => {
      modal.style.display = "none";
    });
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

// Service Worker registration
if ("serviceWorker" in navigator) {
  navigator.serviceWorker
    .register("sw.js")
    .then(() => {
      console.log("Service Worker enregistré");
    })
    .catch((error) => {
      console.log("Erreur Service Worker:", error);
    });
}

// Initialisation
let app;
document.addEventListener("DOMContentLoaded", () => {
  app = new TextCraft();
});

// Gestion PWA
window.addEventListener("beforeinstallprompt", (e) => {
  e.userChoice.then((choiceResult) => {
    console.log("Choix installation PWA:", choiceResult.outcome);
  });
});
