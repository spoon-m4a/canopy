"use strict";
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// main.ts
var main_exports = {};
__export(main_exports, {
  default: () => BranchPlugin
});
module.exports = __toCommonJS(main_exports);
var import_obsidian = require("obsidian");
var DEFAULT_SETTINGS = {
  targetFolder: "Branches",
  templateFile: "",
  autoIncrement: true,
  addDatetimeId: false,
  textConfig: {
    commands: {
      createBough: "Graft bough \u{1F333}",
      createBranch: "Extend branch \u{1F33F}",
      newOffshoot: "Sprout offshoot \u{1F331}",
      logBranches: "Refresh canopy \u{1F332}"
    },
    modals: {
      default: "Name this note (ID: {branchId})",
      topLevel: "Graft a bough under the canopy ({branchId})",
      child: "Extend a new branch into the canopy ({branchId})",
      offshoot: "Sprout a new offshoot along the canopy ({branchId})"
    },
    notices: {
      noActiveFile: "No active file found. Please open a note to create a {typeName}.",
      created: "Created branch note: {filename}",
      failed: "Failed to create branch note. See console."
    }
  }
};
var TextInputSuggester = class {
  constructor(inputEl, app, getItems, mapItem, onChoose) {
    this.inputEl = inputEl;
    this.app = app;
    this.getItems = getItems;
    this.mapItem = mapItem;
    this.onChoose = onChoose;
    this.selectedIndex = 0;
    this.items = [];
    this.suggestionsEl = createDiv("suggester");
    this.suggestionsEl.style.position = "absolute";
    this.suggestionsEl.style.zIndex = "9999";
    this.suggestionsEl.style.display = "none";
    document.body.appendChild(this.suggestionsEl);
    inputEl.addEventListener("input", this.onInput.bind(this));
    inputEl.addEventListener("keydown", this.onKeyDown.bind(this));
    document.addEventListener("click", this.onClickOutside.bind(this));
  }
  onInput() {
    const query = this.inputEl.value.toLowerCase();
    this.items = this.getItems().filter(
      (item) => this.mapItem(item).toLowerCase().includes(query)
    );
    this.renderSuggestions();
  }
  renderSuggestions() {
    this.suggestionsEl.empty();
    if (this.items.length === 0) {
      this.suggestionsEl.style.display = "none";
      return;
    }
    this.items.forEach((item, index) => {
      const optionEl = this.suggestionsEl.createDiv("suggester-option");
      optionEl.setText(this.mapItem(item));
      if (index === this.selectedIndex) {
        optionEl.addClass("is-selected");
      }
      optionEl.addEventListener("mousedown", (e) => {
        e.preventDefault();
        this.choose(item);
      });
      this.suggestionsEl.appendChild(optionEl);
    });
    const rect = this.inputEl.getBoundingClientRect();
    this.suggestionsEl.style.left = rect.left + "px";
    this.suggestionsEl.style.top = rect.bottom + "px";
    this.suggestionsEl.style.width = rect.width + "px";
    this.suggestionsEl.style.display = "block";
  }
  onKeyDown(e) {
    if (this.suggestionsEl.style.display === "none") return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      this.selectedIndex = (this.selectedIndex + 1) % this.items.length;
      this.renderSuggestions();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      this.selectedIndex = (this.selectedIndex - 1 + this.items.length) % this.items.length;
      this.renderSuggestions();
    } else if (e.key === "Enter") {
      e.preventDefault();
      const item = this.items[this.selectedIndex];
      if (item) this.choose(item);
    }
  }
  choose(item) {
    this.inputEl.value = this.mapItem(item);
    this.onChoose(item);
    this.close();
  }
  onClickOutside(e) {
    if (!this.suggestionsEl.contains(e.target) && e.target !== this.inputEl) {
      this.close();
    }
  }
  close() {
    this.suggestionsEl.style.display = "none";
    this.items = [];
    this.selectedIndex = 0;
  }
};
var FileSuggest = class extends TextInputSuggester {
  constructor(inputEl, app, onChoose) {
    super(
      inputEl,
      app,
      () => app.vault.getFiles(),
      (file) => file.path,
      onChoose
    );
  }
};
var FolderSuggest = class extends TextInputSuggester {
  constructor(inputEl, app, onChoose) {
    super(
      inputEl,
      app,
      () => app.vault.getAllLoadedFiles().filter((f) => f instanceof import_obsidian.TFolder),
      (folder) => folder.path,
      onChoose
    );
  }
};
var MyPluginSettingTab = class extends import_obsidian.PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
  }
  display() {
    const { containerEl } = this;
    containerEl.empty();
    new import_obsidian.Setting(containerEl).setName("Template File").setDesc("Pick a template file").addText((text) => {
      text.setValue(this.plugin.settings.templateFile);
      new FileSuggest(text.inputEl, this.app, async (file) => {
        this.plugin.settings.templateFile = file.path;
        await this.plugin.saveSettings();
      });
    });
    new import_obsidian.Setting(containerEl).setName("Target Folder").setDesc("Pick a folder for new notes").addText((text) => {
      text.setValue(this.plugin.settings.targetFolder);
      new FolderSuggest(text.inputEl, this.app, async (folder) => {
        this.plugin.settings.targetFolder = folder.path;
        await this.plugin.saveSettings();
      });
    });
  }
};
var TextInputModal = class extends import_obsidian.Modal {
  constructor(app, promptText, onSubmit) {
    super(app);
    this.result = "";
    this.promptText = promptText;
    this.onSubmit = onSubmit;
  }
  onOpen() {
    const { contentEl } = this;
    contentEl.createEl("h2", { text: this.promptText });
    const inputContainer = contentEl.createDiv();
    const textInput = new import_obsidian.TextComponent(inputContainer).setValue(this.result).onChange((value) => this.result = value);
    textInput.inputEl.focus();
    textInput.inputEl.addEventListener("keypress", (e) => {
      if (e.key === "Enter") this.submit();
    });
    const buttonContainer = contentEl.createDiv();
    buttonContainer.style.marginTop = "1rem";
    buttonContainer.style.display = "flex";
    buttonContainer.style.justifyContent = "flex-end";
    buttonContainer.style.gap = "0.5rem";
    new import_obsidian.ButtonComponent(buttonContainer).setButtonText("Cancel").onClick(() => this.close());
    new import_obsidian.ButtonComponent(buttonContainer).setButtonText("Create").setCta().onClick(() => this.submit());
  }
  submit() {
    if (this.result.trim()) this.onSubmit(this.result.trim());
    this.close();
  }
  onClose() {
    this.contentEl.empty();
  }
};
var BranchPlugin = class extends import_obsidian.Plugin {
  async onload() {
    await this.loadSettings();
    this.addSettingTab(new MyPluginSettingTab(this.app, this));
    this.addCommand({
      id: "create-bough",
      name: this.settings.textConfig.commands.createBough,
      callback: () => this.createBranchNote("top-level")
    });
    this.addCommand({
      id: "create-branch",
      name: this.settings.textConfig.commands.createBranch,
      callback: () => this.createBranchNote("child")
    });
    this.addCommand({
      id: "new-offshoot",
      name: this.settings.textConfig.commands.newOffshoot,
      callback: () => this.createBranchNote("offshoot")
    });
    this.addCommand({
      id: "log-branches-to-fixed-note",
      name: this.settings.textConfig.commands.logBranches,
      callback: () => this.logAllBranchesToFixedNote()
    });
    this.addSettingTab(new BranchPluginSettingTab(this.app, this));
    console.log("BranchPlugin loaded!", this.settings);
  }
  async loadSettings() {
    const saved = await this.loadData();
    this.settings = {
      ...DEFAULT_SETTINGS,
      ...saved,
      textConfig: {
        ...DEFAULT_SETTINGS.textConfig,
        ...saved?.textConfig || {}
      }
    };
  }
  async saveSettings() {
    await this.saveData(this.settings);
  }
  // ===============================
  // Branch Note Methods
  // ===============================
  async continueWithNoteCreation(branchId, type) {
    new TextInputModal(
      this.app,
      this.getModalMessage(type, branchId),
      async (noteName) => await this.createNote(branchId, noteName)
    ).open();
  }
  async createBranchNote(type) {
    const activeFile = this.app.workspace.getActiveFile();
    if ((type === "child" || type === "offshoot") && !activeFile) {
      const msg = this.settings.textConfig.notices.noActiveFile.replace("{typeName}", type);
      new import_obsidian.Notice(msg);
      return;
    }
    let branchId;
    if (this.settings.autoIncrement) {
      branchId = await this.getNextBranchId(type, activeFile);
      await this.continueWithNoteCreation(branchId, type);
    } else {
      await this.promptForBranchId((id) => {
        branchId = id;
        this.continueWithNoteCreation(branchId, type);
      });
    }
  }
  getModalMessage(type, branchId) {
    let template = this.settings.textConfig.modals.default;
    switch (type) {
      case "top-level":
        template = this.settings.textConfig.modals.topLevel;
        break;
      case "child":
        template = this.settings.textConfig.modals.child;
        break;
      case "offshoot":
        template = this.settings.textConfig.modals.offshoot;
        break;
    }
    console.log("Modal template used:", template);
    return template.replace("{branchId}", branchId);
  }
  async promptForBranchId(callback) {
    new TextInputModal(this.app, "Enter branch ID:", callback).open();
  }
  async createNote(branchId, noteName, folderPath) {
    const filename = `${branchId} ${noteName}${this.settings.addDatetimeId ? " " + (/* @__PURE__ */ new Date()).toISOString() : ""}.md`;
    const fullPath = folderPath ? `${folderPath}/${filename}` : `${this.settings.targetFolder}/${filename}`;
    try {
      let content = "";
      if (this.settings.templateFile) {
        const template = this.app.vault.getAbstractFileByPath(this.settings.templateFile);
        if (template) content = await this.app.vault.read(template);
      }
      await this.app.vault.create(fullPath, content);
      const msg = this.settings.textConfig.notices.created.replace("{filename}", filename);
      new import_obsidian.Notice(msg);
    } catch (error) {
      console.error("Error creating branch note:", error);
      new import_obsidian.Notice(this.settings.textConfig.notices.failed);
    }
  }
  // ===============================
  // Branch ID Logic
  // ===============================
  extractBranchId(filename) {
    const match = filename.match(/^([0-9]+\.?[a-zA-Z0-9]*)/);
    return match ? match[1] : null;
  }
  async getNextBranchId(type, activeFile) {
    const files = this.app.vault.getFiles();
    const relevantFiles = this.settings.targetFolder ? files.filter((f) => f.path.startsWith(this.settings.targetFolder + "/")) : files;
    if (type === "top-level") {
      return this.getNextTopLevelId(relevantFiles);
    }
    if (!activeFile) return "1a";
    return type === "child" ? this.getNextChildId(activeFile, relevantFiles) : this.getNextOffshootId(activeFile, relevantFiles);
  }
  getNextTopLevelId(relevantFiles) {
    const topLevelIds = relevantFiles.map((f) => this.extractBranchId(f.basename)).filter((id) => id && /^\d+\.$/.test(id)).map((id) => parseInt(id));
    const nextId = topLevelIds.length ? Math.max(...topLevelIds) + 1 : 1;
    return nextId + ".";
  }
  getNextChildId(activeFile, relevantFiles) {
    const parentId = this.extractBranchId(activeFile.basename);
    if (!parentId) return "1a";
    const childIds = relevantFiles.map((f) => this.extractBranchId(f.basename)).filter((id) => id && id.startsWith(parentId) && id !== parentId);
    if (childIds.length === 0) {
      return parentId + "a";
    }
    const childSuffixes = childIds.map((id) => id.slice(parentId.length));
    childSuffixes.sort();
    const lastSuffix = childSuffixes[childSuffixes.length - 1];
    if (/^[a-z]$/.test(lastSuffix)) {
      const nextChar = String.fromCharCode(lastSuffix.charCodeAt(0) + 1);
      return parentId + nextChar;
    } else if (/^[a-z]\d+$/.test(lastSuffix)) {
      const letter = lastSuffix[0];
      const num = parseInt(lastSuffix.slice(1)) + 1;
      return parentId + letter + num;
    }
    return parentId + "a1";
  }
  getNextOffshootId(activeFile, relevantFiles) {
    const currentId = this.extractBranchId(activeFile.basename);
    if (!currentId) return "1a";
    if (currentId.endsWith(".")) {
      const num = parseInt(currentId);
      return num + 1 + ".";
    }
    const lastChar = currentId.slice(-1);
    if (/[a-z]/.test(lastChar)) {
      const nextChar = String.fromCharCode(lastChar.charCodeAt(0) + 1);
      return currentId.slice(0, -1) + nextChar;
    }
    return currentId + "1";
  }
  // ===============================
  // Branch Hierarchy Logging
  // ===============================
  async logAllBranchesToFixedNote() {
    const files = this.app.vault.getFiles();
    const relevantFiles = this.settings.targetFolder ? files.filter((file) => file.path.startsWith(this.settings.targetFolder + "/")) : files;
    if (!relevantFiles.length) return;
    const branchMap = {};
    relevantFiles.forEach((file) => {
      const branchId = this.extractBranchId(file.basename) || "";
      if (branchId) {
        branchMap[branchId] = file.basename.replace(new RegExp(`^${branchId}\\s*`), "");
      }
    });
    const branchIds = Object.keys(branchMap).sort(
      (a, b) => a.localeCompare(b, void 0, { numeric: true, sensitivity: "base" })
    );
    let output = `\`\`\`
// ${this.app.vault.getName()} Branch Map //
`;
    branchIds.forEach((id) => {
      output += `${id} ${branchMap[id]}
`;
    });
    output += "```";
    const existingFile = this.app.vault.getFiles().find((f) => f.basename === "Branch Map");
    try {
      if (existingFile) {
        await this.app.vault.modify(existingFile, output);
      } else {
        await this.app.vault.create("Branch Map.md", output);
      }
      new import_obsidian.Notice("Branch map updated!");
    } catch (error) {
      console.error("Error writing branch map:", error);
      new import_obsidian.Notice("Failed to update branch map. See console.");
    }
  }
};
var BranchPluginSettingTab = class extends import_obsidian.PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
  }
  display() {
    const { containerEl } = this;
    containerEl.empty();
    containerEl.createEl("h2", { text: "Branch Plugin Settings" });
    new import_obsidian.Setting(containerEl).setName("Target Folder").setDesc("Folder where branch notes will be created").addText((text) => text.setPlaceholder("Branches").setValue(this.plugin.settings.targetFolder).onChange(async (value) => {
      this.plugin.settings.targetFolder = value;
      await this.plugin.saveSettings();
    }));
    new import_obsidian.Setting(containerEl).setName("Template File").setDesc("Template file to use for new branch notes").addText((text) => text.setPlaceholder("Templates/branch-template.md").setValue(this.plugin.settings.templateFile).onChange(async (value) => {
      this.plugin.settings.templateFile = value;
      await this.plugin.saveSettings();
    }));
    new import_obsidian.Setting(containerEl).setName("Auto Increment Branch IDs").setDesc("Automatically determine the next branch ID").addToggle((toggle) => toggle.setValue(this.plugin.settings.autoIncrement).onChange(async (value) => {
      this.plugin.settings.autoIncrement = value;
      await this.plugin.saveSettings();
    }));
    new import_obsidian.Setting(containerEl).setName("Add DateTime ID").setDesc("Include a datetime identifier in the filename").addToggle((toggle) => toggle.setValue(this.plugin.settings.addDatetimeId).onChange(async (value) => {
      this.plugin.settings.addDatetimeId = value;
      await this.plugin.saveSettings();
    }));
  }
};
