import {
    App,
    Plugin,
    PluginSettingTab,
    Setting,
    TFile,
    Notice,
    Modal,
    TextComponent,
    ButtonComponent,
    TFolder
} from "obsidian";

// ===============================
// Settings interface
// ===============================
interface BranchPluginSettings {
    targetFolder: string;
    templateFile: string;
    autoIncrement: boolean;
    addDatetimeId: boolean;
    textConfig: {
        commands: Record<string, string>;
        modals: Record<string, string>;
        notices: Record<string, string>;
    };
}

const DEFAULT_SETTINGS: BranchPluginSettings = {
    targetFolder: "Branches",
    templateFile: "",
    autoIncrement: true,
    addDatetimeId: false,
    textConfig: {
        commands: {
            createBough: "Graft bough 🌳",
            createBranch: "Extend branch 🌿",
            newOffshoot: "Sprout offshoot 🌱",
            logBranches: "Refresh canopy 🌲"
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

/** Generic suggester UI **/
class TextInputSuggester<T> {
    private suggestionsEl: HTMLDivElement;
    private selectedIndex: number = 0;
    private items: T[] = [];

    constructor(
        private inputEl: HTMLInputElement,
        private app: App,
        private getItems: () => T[],
        private mapItem: (item: T) => string,
        private onChoose: (item: T) => void
    ) {
        this.suggestionsEl = createDiv("suggester");
        this.suggestionsEl.style.position = "absolute";
        this.suggestionsEl.style.zIndex = "9999";
        this.suggestionsEl.style.display = "none";

        document.body.appendChild(this.suggestionsEl);

        inputEl.addEventListener("input", this.onInput.bind(this));
        inputEl.addEventListener("keydown", this.onKeyDown.bind(this));
        document.addEventListener("click", this.onClickOutside.bind(this));
    }

    private onInput() {
        const query = this.inputEl.value.toLowerCase();
        this.items = this.getItems().filter(item =>
            this.mapItem(item).toLowerCase().includes(query)
        );

        this.renderSuggestions();
    }

    private renderSuggestions() {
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

    private onKeyDown(e: KeyboardEvent) {
        if (this.suggestionsEl.style.display === "none") return;

        if (e.key === "ArrowDown") {
            e.preventDefault();
            this.selectedIndex = (this.selectedIndex + 1) % this.items.length;
            this.renderSuggestions();
        } else if (e.key === "ArrowUp") {
            e.preventDefault();
            this.selectedIndex =
                (this.selectedIndex - 1 + this.items.length) % this.items.length;
            this.renderSuggestions();
        } else if (e.key === "Enter") {
            e.preventDefault();
            const item = this.items[this.selectedIndex];
            if (item) this.choose(item);
        }
    }

    private choose(item: T) {
        this.inputEl.value = this.mapItem(item);
        this.onChoose(item);
        this.close();
    }

    private onClickOutside(e: MouseEvent) {
        if (
            !this.suggestionsEl.contains(e.target as Node) &&
            e.target !== this.inputEl
        ) {
            this.close();
        }
    }

    private close() {
        this.suggestionsEl.style.display = "none";
        this.items = [];
        this.selectedIndex = 0;
    }
}

/** File suggester **/
class FileSuggest extends TextInputSuggester<TFile> {
    constructor(inputEl: HTMLInputElement, app: App, onChoose: (f: TFile) => void) {
        super(
            inputEl,
            app,
            () => app.vault.getFiles(),
            (file) => file.path,
            onChoose
        );
    }
}

/** Folder suggester **/
class FolderSuggest extends TextInputSuggester<TFolder> {
    constructor(inputEl: HTMLInputElement, app: App, onChoose: (f: TFolder) => void) {
        super(
            inputEl,
            app,
            () =>
                app.vault
                    .getAllLoadedFiles()
                    .filter((f): f is TFolder => f instanceof TFolder),
            (folder) => folder.path,
            onChoose
        );
    }
}

/** Settings tab example **/
class MyPluginSettingTab extends PluginSettingTab {
    plugin: any;

    constructor(app: App, plugin: any) {
        super(app, plugin);
        this.plugin = plugin;
    }

    display(): void {
        const { containerEl } = this;
        containerEl.empty();

        new Setting(containerEl)
            .setName("Template File")
            .setDesc("Pick a template file")
            .addText(text => {
                text.setValue(this.plugin.settings.templateFile);
                new FileSuggest(text.inputEl, this.app, async (file) => {
                    this.plugin.settings.templateFile = file.path;
                    await this.plugin.saveSettings();
                });
            });

        new Setting(containerEl)
            .setName("Target Folder")
            .setDesc("Pick a folder for new notes")
            .addText(text => {
                text.setValue(this.plugin.settings.targetFolder);
                new FolderSuggest(text.inputEl, this.app, async (folder) => {
                    this.plugin.settings.targetFolder = folder.path;
                    await this.plugin.saveSettings();
                });
            });
    }
}

// ===============================
// Text Input Modal
// ===============================
class TextInputModal extends Modal {
    private result: string = "";
    private onSubmit: (result: string) => void;
    private promptText: string;

    constructor(app: App, promptText: string, onSubmit: (result: string) => void) {
        super(app);
        this.promptText = promptText;
        this.onSubmit = onSubmit;
    }

    onOpen() {
        const { contentEl } = this;
        contentEl.createEl("h2", { text: this.promptText });

        const inputContainer = contentEl.createDiv();
        const textInput = new TextComponent(inputContainer)
            .setValue(this.result)
            .onChange(value => this.result = value);

        textInput.inputEl.focus();
        textInput.inputEl.addEventListener("keypress", e => {
            if (e.key === "Enter") this.submit();
        });

        const buttonContainer = contentEl.createDiv();
        buttonContainer.style.marginTop = "1rem";
        buttonContainer.style.display = "flex";
        buttonContainer.style.justifyContent = "flex-end";
        buttonContainer.style.gap = "0.5rem";

        new ButtonComponent(buttonContainer).setButtonText("Cancel").onClick(() => this.close());
        new ButtonComponent(buttonContainer).setButtonText("Create").setCta().onClick(() => this.submit());
    }

    submit() {
        if (this.result.trim()) this.onSubmit(this.result.trim());
        this.close();
    }

    onClose() {
        this.contentEl.empty();
    }
}

// ===============================
// Main Plugin
// ===============================
export default class BranchPlugin extends Plugin {
    settings: BranchPluginSettings;

    async onload() {
        await this.loadSettings();

        this.addSettingTab(new MyPluginSettingTab(this.app, this));

        // ===============================
        // Plugin Commands
        // ===============================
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

        // Add settings tab
        this.addSettingTab(new BranchPluginSettingTab(this.app, this));

        // Debug log
        console.log("BranchPlugin loaded!", this.settings);
    }

    async loadSettings() {
        const saved = await this.loadData();
        this.settings = {
            ...DEFAULT_SETTINGS,
            ...saved,
            textConfig: {
                ...DEFAULT_SETTINGS.textConfig,
                ...(saved?.textConfig || {})
            }
        };
    }

    async saveSettings() {
        await this.saveData(this.settings);
    }

    // ===============================
    // Branch Note Methods
    // ===============================
    private async continueWithNoteCreation(branchId: string, type: "top-level" | "child" | "offshoot") {
        new TextInputModal(
            this.app,
            this.getModalMessage(type, branchId),
            async (noteName) => await this.createNote(branchId, noteName)
        ).open();
    }

    async createBranchNote(type: "top-level" | "child" | "offshoot") {
        const activeFile = this.app.workspace.getActiveFile();

        if ((type === "child" || type === "offshoot") && !activeFile) {
            const msg = this.settings.textConfig.notices.noActiveFile.replace("{typeName}", type);
            new Notice(msg);
            return;
        }

        let branchId: string;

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

    private getModalMessage(type: "top-level" | "child" | "offshoot", branchId: string): string {
        let template = this.settings.textConfig.modals.default;
        switch(type) {
            case "top-level": template = this.settings.textConfig.modals.topLevel; break;
            case "child": template = this.settings.textConfig.modals.child; break;
            case "offshoot": template = this.settings.textConfig.modals.offshoot; break;
        }
        console.log("Modal template used:", template);
        return template.replace("{branchId}", branchId);
    }

    private async promptForBranchId(callback: (id: string) => void) {
        new TextInputModal(this.app, "Enter branch ID:", callback).open();
    }

    private async createNote(branchId: string, noteName: string, folderPath?: string) {
        const filename = `${branchId} ${noteName}${this.settings.addDatetimeId ? " " + new Date().toISOString() : ""}.md`;
        const fullPath = folderPath ? `${folderPath}/${filename}` : `${this.settings.targetFolder}/${filename}`;

        try {
            let content = "";
            if (this.settings.templateFile) {
                const template = this.app.vault.getAbstractFileByPath(this.settings.templateFile) as TFile;
                if (template) content = await this.app.vault.read(template);
            }
            await this.app.vault.create(fullPath, content);
            const msg = this.settings.textConfig.notices.created.replace("{filename}", filename);
            new Notice(msg);
        } catch (error) {
            console.error("Error creating branch note:", error);
            new Notice(this.settings.textConfig.notices.failed);
        }
    }

    // ===============================
    // Branch ID Logic
    // ===============================
    extractBranchId(filename: string): string | null {
        const match = filename.match(/^([0-9]+\.?[a-zA-Z0-9]*)/);
        return match ? match[1] : null;
    }

    private async getNextBranchId(type: "top-level" | "child" | "offshoot", activeFile?: TFile): Promise<string> {
        const files = this.app.vault.getFiles();
        const relevantFiles = this.settings.targetFolder
            ? files.filter(f => f.path.startsWith(this.settings.targetFolder + "/"))
            : files;

        if (type === "top-level") {
            return this.getNextTopLevelId(relevantFiles);
        }

        if (!activeFile) return "1a";

        return type === "child"
            ? this.getNextChildId(activeFile, relevantFiles)
            : this.getNextOffshootId(activeFile, relevantFiles);
    }

    private getNextTopLevelId(relevantFiles: TFile[]): string {
        const topLevelIds = relevantFiles
            .map(f => this.extractBranchId(f.basename))
            .filter(id => id && /^\d+\.$/.test(id))
            .map(id => parseInt(id!));
        
        const nextId = topLevelIds.length ? Math.max(...topLevelIds) + 1 : 1;
        return nextId + ".";
    }

    private getNextChildId(activeFile: TFile, relevantFiles: TFile[]): string {
        const parentId = this.extractBranchId(activeFile.basename);
        if (!parentId) return "1a";

        // Find all direct children of this parent
        const childIds = relevantFiles
            .map(f => this.extractBranchId(f.basename))
            .filter(id => id && id.startsWith(parentId) && id !== parentId);

        if (childIds.length === 0) {
            // First child - add 'a' for Luhmann system
            return parentId + "a";
        }

        // Find the highest child and increment
        const childSuffixes = childIds.map(id => id.slice(parentId.length));
        childSuffixes.sort();
        const lastSuffix = childSuffixes[childSuffixes.length - 1];
        
        if (/^[a-z]$/.test(lastSuffix)) {
            // Single letter, increment it
            const nextChar = String.fromCharCode(lastSuffix.charCodeAt(0) + 1);
            return parentId + nextChar;
        } else if (/^[a-z]\d+$/.test(lastSuffix)) {
            // Letter + number, increment the number
            const letter = lastSuffix[0];
            const num = parseInt(lastSuffix.slice(1)) + 1;
            return parentId + letter + num;
        }
        
        // Fallback
        return parentId + "a1";
    }

    private getNextOffshootId(activeFile: TFile, relevantFiles: TFile[]): string {
        const currentId = this.extractBranchId(activeFile.basename);
        if (!currentId) return "1a";

        // For offshoot, increment at the same level
        if (currentId.endsWith('.')) {
            // Top-level ID like "1." -> "2."
            const num = parseInt(currentId);
            return (num + 1) + '.';
        }

        // For IDs like "1.a" -> "1.b"
        const lastChar = currentId.slice(-1);
        if (/[a-z]/.test(lastChar)) {
            const nextChar = String.fromCharCode(lastChar.charCodeAt(0) + 1);
            return currentId.slice(0, -1) + nextChar;
        }

        // Fallback
        return currentId + "1";
    }

    // ===============================
    // Branch Hierarchy Logging
    // ===============================
    private async logAllBranchesToFixedNote() {
        const files = this.app.vault.getFiles();
        const relevantFiles = this.settings.targetFolder
            ? files.filter(file => file.path.startsWith(this.settings.targetFolder + "/"))
            : files;

        if (!relevantFiles.length) return;

        const branchMap: Record<string, string> = {};
        relevantFiles.forEach(file => {
            const branchId = this.extractBranchId(file.basename) || "";
            if (branchId) {
                branchMap[branchId] = file.basename.replace(new RegExp(`^${branchId}\\s*`), "");
            }
        });

        const branchIds = Object.keys(branchMap).sort((a, b) => 
            a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" })
        );

        let output = `\`\`\`\n// ${this.app.vault.getName()} Branch Map //\n`;
        branchIds.forEach(id => {
            output += `${id} ${branchMap[id]}\n`;
        });
        output += "```";

        const existingFile = this.app.vault.getFiles().find(f => f.basename === "Branch Map");
        try {
            if (existingFile) {
                await this.app.vault.modify(existingFile, output);
            } else {
                await this.app.vault.create("Branch Map.md", output);
            }
            new Notice("Branch map updated!");
        } catch (error) {
            console.error("Error writing branch map:", error);
            new Notice("Failed to update branch map. See console.");
        }
    }
}

// ===============================
// Settings Tab
// ===============================
class BranchPluginSettingTab extends PluginSettingTab {
    plugin: BranchPlugin;

    constructor(app: App, plugin: BranchPlugin) {
        super(app, plugin);
        this.plugin = plugin;
    }

    display(): void {
        const { containerEl } = this;
        containerEl.empty();

        containerEl.createEl("h2", { text: "Branch Plugin Settings" });

        new Setting(containerEl)
            .setName("Target Folder")
            .setDesc("Folder where branch notes will be created")
            .addText(text => text
                .setPlaceholder("Branches")
                .setValue(this.plugin.settings.targetFolder)
                .onChange(async value => {
                    this.plugin.settings.targetFolder = value;
                    await this.plugin.saveSettings();
                }));

        new Setting(containerEl)
            .setName("Template File")
            .setDesc("Template file to use for new branch notes")
            .addText(text => text
                .setPlaceholder("Templates/branch-template.md")
                .setValue(this.plugin.settings.templateFile)
                .onChange(async value => {
                    this.plugin.settings.templateFile = value;
                    await this.plugin.saveSettings();
                }));

        new Setting(containerEl)
            .setName("Auto Increment Branch IDs")
            .setDesc("Automatically determine the next branch ID")
            .addToggle(toggle => toggle
                .setValue(this.plugin.settings.autoIncrement)
                .onChange(async value => {
                    this.plugin.settings.autoIncrement = value;
                    await this.plugin.saveSettings();
                }));

        new Setting(containerEl)
            .setName("Add DateTime ID")
            .setDesc("Include a datetime identifier in the filename")
            .addToggle(toggle => toggle
                .setValue(this.plugin.settings.addDatetimeId)
                .onChange(async value => {
                    this.plugin.settings.addDatetimeId = value;
                    await this.plugin.saveSettings();
                }));
    }
}