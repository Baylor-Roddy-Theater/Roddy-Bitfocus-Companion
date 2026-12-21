import { InstanceBase, InstanceStatus, runEntrypoint } from '@companion-module/base';
import { GetConfigFields } from './config.js';
import { UpgradeScripts } from './upgrades.js';
import { MixingStation } from './ms/MixingStation.js';
import { ModuleLogger } from './Logger.js';
import { CompanionDataFactory } from './CompanionDataFactory.js';
import { TopState } from './ms/Model.js';
import { FeedbackHandler } from './ms/FeedbackHandler.js';
export class ModuleInstance extends InstanceBase {
    config; // Setup in init()
    ms = null;
    feedbackHandler = null;
    logger;
    constructor(internal) {
        super(internal);
        this.logger = new ModuleLogger(this, 'main');
    }
    async init(config) {
        this.config = config;
        await this.updateCompanionDefinitions();
        this.connectToMs();
    }
    // When module gets deleted
    async destroy() {
        this.logger.debug('destroy');
        if (this.ms) {
            this.ms.disconnect();
            this.ms = null;
        }
    }
    async configUpdated(config) {
        this.logger.debug('config updated');
        this.config = config;
        this.ms?.disconnect();
        this.connectToMs();
    }
    onConnected() {
        this.updateStatus(InstanceStatus.Ok);
    }
    onConnectionLost(errMsg) {
        this.updateStatus(InstanceStatus.ConnectionFailure, errMsg);
    }
    onAppStateChanged(state) {
        this.logger.debug('App state changed: ' + state.topState);
        if (state.topState == TopState.CONNECTED || state.topState == TopState.IDLE) {
            // MS is connected to a mixer
            // -> Refresh available actions
            void this.updateCompanionDefinitions().then(() => { });
        }
    }
    onValueChanged(path, newValue) {
        this.feedbackHandler?.notifyFeedbacks(path, newValue);
    }
    connectToMs() {
        this.updateStatus(InstanceStatus.Connecting, this.config.host + ':' + this.config.port);
        this.ms = new MixingStation(this.config.host, this.config.port, new ModuleLogger(this, 'MS'), this);
        this.feedbackHandler = new FeedbackHandler(this.ms, this, new ModuleLogger(this, 'Fdk'));
        this.ms.connect();
    }
    // Return config fields for web config
    getConfigFields() {
        return GetConfigFields();
    }
    async updateCompanionDefinitions() {
        this.logger.debug('Updating actions');
        if (!this.ms || !this.feedbackHandler)
            return;
        const logger = new ModuleLogger(this, 'DataFactory');
        const data = await new CompanionDataFactory(this.ms, this.feedbackHandler, logger).build();
        this.setActionDefinitions(data.actions);
        this.setFeedbackDefinitions(data.feedback);
        // Update any actions and feedbacks used by companion
        this.subscribeActions();
        this.subscribeFeedbacks();
    }
}
runEntrypoint(ModuleInstance, UpgradeScripts);
//# sourceMappingURL=main.js.map