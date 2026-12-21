import { ModuleLogger } from './Logger.js';
import { TopState } from './ms/Model.js';
import { ActionAndFeedbackFactory } from './ActionAndFeedbackFactory.js';
export class CompanionDataFactory {
    ms;
    feedbackHandler;
    logger;
    constructor(ms, feedbackHandler, logger) {
        this.ms = ms;
        this.feedbackHandler = feedbackHandler;
        this.logger = logger;
    }
    async build() {
        const actions = await this.buildStaticActions();
        const feedback = {};
        if (this.ms.getAppState().topState == TopState.CONNECTED) {
            let treeNodes = {};
            const tree = await this.ms.getAllDataPaths();
            if (tree.child) {
                treeNodes = tree.child;
            }
            const consoleInfo = await this.ms.getConsoleInfo();
            if (this.ms.getAppState().topState == TopState.CONNECTED) {
                new ActionAndFeedbackFactory(this.ms, consoleInfo, this.feedbackHandler, new ModuleLogger(this.logger.root, 'ActionAndFbkFactory')).build(treeNodes, actions, feedback);
            }
        }
        return { actions: actions, feedback: feedback };
    }
    async buildStaticActions() {
        const actions = {};
        if (!this.ms.isConnected()) {
            return actions;
        }
        const consoles = await this.ms.getAvailableMixers();
        const consoleIdOption = {
            id: 'mixerSelection',
            type: 'dropdown',
            choices: consoles.consoles
                .map((c) => {
                return c.modelEnums.map((model) => {
                    return {
                        id: c.consoleId + '-' + model.id,
                        label: c.manufacturer + ' ' + c.name + ' ' + model.name,
                    };
                });
            })
                .flat(),
            label: 'Console',
            default: '',
        };
        actions.connectMixer = {
            name: 'Connect to Mixer',
            options: [
                consoleIdOption,
                {
                    id: 'host',
                    type: 'textinput',
                    label: 'Console IP/Host',
                },
            ],
            callback: async (event) => {
                const { consoleId } = CompanionDataFactory.parseMixerSelection(event.options.mixerSelection);
                this.ms.connectToMixer(consoleId, event.options.host);
            },
        };
        actions.startOffline = {
            name: 'Start Offline',
            options: [consoleIdOption],
            callback: async (event) => {
                const { consoleId, modelId } = CompanionDataFactory.parseMixerSelection(event.options.mixerSelection);
                this.ms.startOfflineMode(consoleId, modelId);
            },
        };
        return actions;
    }
    static parseMixerSelection(mixerSelection) {
        const items = mixerSelection.split('-', 2);
        return { consoleId: parseInt(items[0]), modelId: parseInt(items[1]) };
    }
}
//# sourceMappingURL=CompanionDataFactory.js.map