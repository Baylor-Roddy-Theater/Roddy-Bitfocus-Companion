export class ModuleLogger {
    instance;
    tag;
    constructor(instance, tag) {
        this.instance = instance;
        this.tag = '[' + tag + '] ';
    }
    get root() {
        return this.instance;
    }
    error(message) {
        this.instance.log('error', this.tag + message);
    }
    warning(message) {
        this.instance.log('warn', this.tag + message);
    }
    info(message) {
        this.instance.log('info', this.tag + message);
    }
    debug(message) {
        this.instance.log('debug', this.tag + message);
    }
}
//# sourceMappingURL=Logger.js.map