export class FeedbackHandler {
    ms;
    logger;
    module;
    feedbackMap = {};
    actionMap = {};
    /**
     * Holds a local cache of all subscribed values mapped to their path
     */
    valueCache = {};
    subscriptions = {};
    /**
     * Listens for value changes on Mixing Station side and notifies
     * companion about those changes
     */
    constructor(ms, module, logger) {
        this.ms = ms;
        this.module = module;
        this.logger = logger;
    }
    mapFeedback(id, path) {
        if (this.feedbackMap[id]) {
            // Might get called multiple times during app initialization
            this.logger.debug('Feedback ' + id + ' already subscribed');
            return;
        }
        this.feedbackMap[id] = { path: path };
        this.subscribeValue(path);
    }
    removeFeedback(id, path) {
        delete this.feedbackMap[id];
        this.unsubscribeValue(path);
    }
    mapAction(id, path) {
        if (this.actionMap[id]) {
            // Might get called multiple times when action definitions are rebuilt
            this.logger.debug('Action ' + id + ' already subscribed');
            return;
        }
        this.actionMap[id] = { path: path };
        this.subscribeValue(path);
    }
    removeAction(id, path) {
        if (!this.actionMap[id]) {
            return;
        }
        delete this.actionMap[id];
        this.unsubscribeValue(path);
    }
    subscribeValue(path) {
        const subscription = this.subscriptions[path];
        if (subscription && subscription.usages > 0) {
            subscription.usages++;
            return;
        }
        // Not yet subscribed
        this.ms.subscribe(path);
        this.subscriptions[path] = { usages: 1 };
        this.updateVariables();
    }
    unsubscribeValue(path) {
        const subscription = this.subscriptions[path];
        if (!subscription) {
            this.logger.warning('No subscription found for ' + path + ' but expected one');
            return;
        }
        subscription.usages--;
        if (subscription.usages == 0) {
            delete this.subscriptions[path];
            this.ms.unsubscribe(path);
            this.updateVariables();
        }
    }
    getValue(path) {
        const value = this.valueCache[path];
        if (typeof value === 'undefined')
            return null;
        return value;
    }
    notifyFeedbacks(path, newValue) {
        this.valueCache[path] = newValue;
        const updates = [];
        for (const id in this.feedbackMap) {
            const entry = this.feedbackMap[id];
            if (entry.path !== path) {
                continue;
            }
            updates.push(id);
        }
        // Update feedback states
        this.module.checkFeedbacksById(...updates);
        // Update companion variable values
        const variableId = this.toVariableId(path);
        this.module.setVariableValues({ [variableId]: newValue });
    }
    /**
     * Updates the available variables based on the current subscriptions
     */
    updateVariables() {
        const variables = [];
        for (const path in this.subscriptions) {
            variables.push({ variableId: this.toVariableId(path), name: 'Mixer: ' + path });
        }
        this.module.setVariableDefinitions(variables);
    }
    toVariableId(path) {
        return 'mixer_' + path.replaceAll('.', '-');
    }
}
//# sourceMappingURL=FeedbackHandler.js.map