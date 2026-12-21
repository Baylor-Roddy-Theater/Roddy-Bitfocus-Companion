import WebSocket from 'ws';
import { clearTimeout } from 'node:timers';
import { TopState, } from './Model.js';
const APP_STATE = '/app/state';
const VALUE_RESPONSE = '/console/data/get/';
const CONSOLE_INFO = '/console/information';
export class MixingStation {
    ws = null;
    active = false;
    /**
     * Interval for websocket keep-alive
     */
    ping = null;
    /**
     * Holds the current app state
     */
    currentAppState = { state: 'idle', topState: TopState.IDLE };
    /**
     * List of requests which are waiting for a response
     */
    pendingRequests = [];
    logger;
    host;
    port;
    listener;
    valueFormat = 'val';
    constructor(host, port, log, listener) {
        this.host = host;
        this.port = port;
        this.logger = log;
        this.listener = listener;
    }
    isConnected() {
        return this.ws != null && this.ws.readyState == WebSocket.OPEN;
    }
    subscribe(path) {
        this.logger.debug('Subscr: ' + path);
        this.send('/console/data/subscribe', 'POST', { path: path, format: this.valueFormat });
    }
    unsubscribe(path) {
        this.logger.debug('Unsubscr: ' + path);
        this.send('/console/data/unsubscribe', 'POST', { path: path, format: this.valueFormat });
    }
    async getConsoleInfo() {
        const reply = await this.getResponse(CONSOLE_INFO, 'GET', null);
        return reply.body;
    }
    async setValue(path, value, fadeTime) {
        this.send('/console/data/set/' + path + '/' + this.valueFormat, 'POST', { value: value, fade: fadeTime });
    }
    async setValueRelative(path, value, fadeTime) {
        const currentValue = await this.getValue(path);
        if (typeof currentValue.value === 'boolean') {
            await this.setValue(path, value, 0);
            return;
        }
        if (typeof currentValue.value === 'number') {
            await this.setValue(path, currentValue.value + value, fadeTime);
            return;
        }
        this.logger.warning('Unsupported type for set value relative ' + typeof currentValue.value);
    }
    async toggleValue(path) {
        // We don't necessarily have the current state
        const currentValue = await this.getValue(path);
        let newValue = null;
        if (typeof currentValue.value === 'boolean') {
            await this.setValue(path, !currentValue.value, 0);
            return;
        }
        if (typeof currentValue.value === 'number') {
            // We need details about the value range of this parameter
            const def = await this.getValueDefinition(path);
            if (def.value == null) {
                this.logger.warning('Value has no definition ' + path);
                return;
            }
            if (def.value.enums == null) {
                this.logger.warning('Unsupported type for toggle ' + typeof def.value.type);
                return;
            }
            // Find current and toggle
            const enumId = currentValue.value;
            for (let X = 0; X < def.value.enums.length; X++) {
                if (def.value.enums[X].id == enumId) {
                    // Use next enum
                    let targetEnum = X + 1;
                    if (targetEnum >= def.value.enums.length) {
                        targetEnum = 0;
                    }
                    newValue = def.value.enums[targetEnum].id;
                    break;
                }
            }
            await this.setValue(path, newValue, 0);
            return;
        }
        this.logger.warning('Unsupported type for toggle ' + typeof currentValue.value);
    }
    async getValue(path) {
        const msg = await this.getResponse('/console/data/get/' + path + '/' + this.valueFormat, 'GET', null);
        return msg.body;
    }
    async getValueDefinition(path) {
        const msg = await this.getResponse('/console/data/definitions2/' + path, 'GET', null);
        return msg.body;
    }
    async getAllDataPaths() {
        const msg = await this.getResponse('/console/data/paths', 'GET', null);
        return msg.body;
    }
    async getAvailableMixers() {
        const response = await this.getResponse('/app/mixers/available', 'GET', null);
        return response.body;
    }
    getAppState() {
        return this.currentAppState;
    }
    startOfflineMode(consoleId, modelId) {
        this.send('/app/mixers/offline', 'POST', { consoleId: consoleId, modelId: modelId });
    }
    connectToMixer(consoleId, host) {
        this.send('/app/mixers/connect', 'POST', { consoleId: consoleId, ip: host });
    }
    connect() {
        if (this.active) {
            this.disconnect();
        }
        this.logger.debug('Connect to ' + this.host + ':' + this.port);
        this.active = true;
        this.ws = new WebSocket('ws://' + this.host + ':' + this.port);
        this.ws.on('error', (err) => {
            this.onError(err);
        });
        this.ws.on('open', () => {
            this.onConnected();
        });
        this.ws.on('close', (code, reason) => {
            let errMsg = 'Code ' + code;
            if (reason)
                errMsg = reason.toString() + ' ' + errMsg;
            this.onConnectionLost(errMsg);
        });
        this.ws.on('message', (data, isBinary) => {
            if (isBinary)
                return;
            this.onMessage(data);
        });
    }
    disconnect() {
        this.logger.debug('Disconnect from ' + this.host + ':' + this.port);
        this.active = false;
        this.logger.debug('DC Active ' + this.active);
        if (this.ws) {
            this.ws.close();
            this.ws = null;
        }
    }
    onConnected() {
        this.logger.debug('Connected');
        // Request app state
        this.send(APP_STATE, 'GET', null);
        this.listener.onConnected();
        // Start ping
        if (this.ping) {
            clearTimeout(this.ping);
        }
        this.ping = setInterval(() => {
            if (!this.ws)
                return;
            try {
                this.ws.ping();
            }
            catch (_) {
                // Ignore
            }
        }, 1000);
    }
    onConnectionLost(errMsg) {
        this.logger.warning('Connection lost: ' + errMsg);
        this.listener.onConnectionLost(errMsg);
        if (this.ping) {
            clearTimeout(this.ping);
            this.ping = null;
        }
        if (this.active) {
            // Reconnect
            setTimeout(() => {
                if (!this.active) {
                    // Has been deactivated in the meantime
                    return;
                }
                this.logger.debug('Reconnecting...');
                this.connect();
            }, 1000);
        }
    }
    onMessage(data) {
        const message = JSON.parse(data.toString());
        if (message.error) {
            this.logger.warning('Error response: ' + message.path + ': ' + message.error);
            return;
        }
        if (message.path === APP_STATE) {
            const state = message.body;
            this.currentAppState = state;
            this.listener.onAppStateChanged(state);
        }
        if (message.path.startsWith(VALUE_RESPONSE)) {
            const path = message.path.replace(VALUE_RESPONSE, '');
            const value = message.body;
            this.listener.onValueChanged(path, value.value);
        }
        for (let X = 0; X < this.pendingRequests.length; X++) {
            const req = this.pendingRequests[X];
            if (req.path == message.path && req.method == message.method) {
                req.callback(message);
                req.resolved = true;
            }
        }
        this.pendingRequests.filter((r) => r.resolved);
        // this.logger.debug('Received: ' + data)
    }
    onError(err) {
        this.logger.error('WS onError: ' + err);
    }
    /**
     * Sends a message to MS and waits for the response
     */
    // eslint-disable-next-line @typescript-eslint/promise-function-async
    getResponse(path, method, payload) {
        return new Promise((resolve) => {
            this.pendingRequests.push({
                path: path,
                method: method,
                body: payload,
                callback(msg) {
                    resolve(msg);
                },
            });
            this.send(path, method, payload);
        });
    }
    /**
     * Sends a message to MS
     */
    send(path, method, payload) {
        if (!this.isConnected())
            return false;
        const data = { path: path, method: method, body: payload };
        this.ws?.send(JSON.stringify(data), { binary: false, compress: false });
        return true;
    }
}
//# sourceMappingURL=MixingStation.js.map